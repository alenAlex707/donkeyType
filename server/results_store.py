import asyncio
import logging
import os

import httpx


RETRY_DELAYS_SECONDS = (1, 4)
MAX_TOKEN_LENGTH = 8_192
logger = logging.getLogger(__name__)


class ResultsStore:
    """The race server's only link to Supabase."""

    def __init__(self, url: str, secret_key: str, transport: httpx.AsyncBaseTransport | None = None) -> None:
        # One client for the whole server, because setting one up is slow enough to stall a race.
        self._client = httpx.AsyncClient(
            base_url=url, headers={"apikey": secret_key}, timeout=10, transport=transport,
        )

    async def find_user(self, token: object) -> str | None:
        # The token comes from a client, so only Supabase's answer says whose it is.
        if not isinstance(token, str) or not token.isascii() or not 0 < len(token) <= MAX_TOKEN_LENGTH:
            return None
        response = await self._send("GET", "/auth/v1/user", headers={"Authorization": f"Bearer {token}"})
        return response.json()["id"] if response is not None else None

    async def save(self, user_id: str, result: dict) -> None:
        await self._send(
            "POST", "/rest/v1/race_results",
            params={"on_conflict": "user_id,race_id"},
            # A retry may follow a save that worked but whose reply was lost.
            headers={"Prefer": "resolution=ignore-duplicates,return=minimal"},
            json={"user_id": user_id, **result},
        )

    async def close(self) -> None:
        await self._client.aclose()

    async def _send(self, method: str, path: str, **options) -> httpx.Response | None:
        for delay in (*RETRY_DELAYS_SECONDS, None):
            try:
                response = await self._client.request(method, path, **options)
                if response.is_success:
                    return response
                problem = f"status {response.status_code}"
                # Supabase understood and said no, so asking again won't help.
                if response.status_code < 500:
                    break
            except httpx.TransportError as error:
                problem = type(error).__name__
            if delay is not None:
                await asyncio.sleep(delay)
        logger.warning("Supabase %s %s failed: %s", method, path, problem)
        return None


def store_from_environment() -> ResultsStore | None:
    url = os.environ.get("SUPABASE_URL")
    secret_key = os.environ.get("SUPABASE_SECRET_KEY")
    # Without these settings the server runs races as before and saves nothing.
    return ResultsStore(url, secret_key) if url and secret_key else None
