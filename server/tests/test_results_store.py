import asyncio
import json

import httpx
import pytest

import results_store
from results_store import ResultsStore


@pytest.fixture(autouse=True)
def no_retry_delay(monkeypatch):
    monkeypatch.setattr(results_store, "RETRY_DELAYS_SECONDS", (0, 0))


def run(answers, work):
    """Run `work` on a store whose Supabase gives these answers, and return its result and the requests."""
    requests = []
    remaining = list(answers)

    def answer(request):
        requests.append(request)
        reply = remaining.pop(0)
        if isinstance(reply, Exception):
            raise reply
        return reply

    async def use_store():
        store = ResultsStore("https://db.test/", "secret", httpx.MockTransport(answer))
        try:
            return await work(store)
        finally:
            await store.close()

    return asyncio.run(use_store()), requests


def test_a_valid_token_gives_its_player():
    user, [request] = run([httpx.Response(200, json={"id": "ada"})], lambda store: store.find_user("pass"))
    assert user == "ada"
    assert request.url == "https://db.test/auth/v1/user"
    assert request.headers["authorization"] == "Bearer pass"


def test_a_rejected_token_is_a_guest_and_is_not_retried():
    user, requests = run([httpx.Response(403)], lambda store: store.find_user("expired"))
    assert user is None
    assert len(requests) == 1


@pytest.mark.parametrize("token", [None, 7, {}, "", "é", "x" * 8_193])
def test_a_malformed_token_never_reaches_supabase(token):
    assert run([], lambda store: store.find_user(token)) == (None, [])


def test_a_save_is_retried_and_skips_duplicates():
    answers = [httpx.ConnectError("offline"), httpx.Response(503), httpx.Response(201)]
    _, requests = run(answers, lambda store: store.save("ada", {"race_id": "race", "place": 1}))
    assert len(requests) == 3
    request = requests[-1]
    assert request.url.path == "/rest/v1/race_results"
    assert request.url.params["on_conflict"] == "user_id,race_id"
    assert "resolution=ignore-duplicates" in request.headers["prefer"]
    assert request.headers["apikey"] == "secret"
    assert json.loads(request.content) == {"user_id": "ada", "race_id": "race", "place": 1}


def test_a_failed_save_gives_up_without_logging_secrets(caplog):
    run([httpx.Response(500)] * 3, lambda store: store.save("ada", {}))
    assert "status 500" in caplog.text
    assert "secret" not in caplog.text and "ada" not in caplog.text


@pytest.mark.parametrize("missing", ["SUPABASE_URL", "SUPABASE_SECRET_KEY"])
def test_nothing_is_saved_without_both_settings(monkeypatch, missing):
    monkeypatch.setenv("SUPABASE_URL", "https://db.test")
    monkeypatch.setenv("SUPABASE_SECRET_KEY", "secret")
    monkeypatch.delenv(missing)
    assert results_store.store_from_environment() is None
