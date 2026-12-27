import asyncio
import json
import random
import secrets
import time
from collections.abc import AsyncIterator, Callable, Coroutine
from contextlib import asynccontextmanager
from dataclasses import asdict, dataclass, field
from pathlib import Path
from uuid import uuid4

from fastapi import FastAPI, WebSocket, WebSocketDisconnect

from results_store import ResultsStore, store_from_environment
from room import Passage, Player, Room


TICK_SECONDS = 0.05
NEW_ROOM = "new"
CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
CODE_LENGTH = 8
EMPTY_ROOM_SECONDS = 120
# asyncio only keeps weak references, so tasks nobody else holds could vanish midway.
background_tasks: set[asyncio.Task] = set()


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    app.state.store = store_from_environment()
    yield
    # Let the last results reach the database before the server goes away.
    await asyncio.gather(*background_tasks, return_exceptions=True)
    if app.state.store is not None:
        await app.state.store.close()


app = FastAPI(lifespan=lifespan)


def run_in_background(work: Coroutine) -> asyncio.Task:
    task = asyncio.create_task(work)
    background_tasks.add(task)
    task.add_done_callback(background_tasks.discard)
    return task


async def save_result(store: ResultsStore, finding_user: asyncio.Task, result: dict) -> None:
    user_id = await finding_user
    if user_id is not None:
        await store.save(user_id, result)


def load_passages() -> tuple[Passage, ...]:
    data = Path(__file__).with_name("passages.json").read_text(encoding="utf-8")
    return tuple(Passage(**passage) for passage in json.loads(data))


PASSAGES = load_passages()


@dataclass
class LiveRoom:
    room: Room
    sockets: dict[str, WebSocket] = field(default_factory=dict)
    lock: asyncio.Lock = field(default_factory=asyncio.Lock)
    task: asyncio.Task | None = None
    expiry: asyncio.TimerHandle | None = None


rooms: dict[str, LiveRoom] = {}


def now_ms() -> float:
    return time.monotonic() * 1_000


def passage_picker() -> Callable[[], Passage]:
    # Deal from a shuffled deck so a room sees every passage before any repeats.
    deck: list[Passage] = []
    last: Passage | None = None

    def pick() -> Passage:
        nonlocal last
        if not deck:
            deck.extend(random.sample(PASSAGES, len(PASSAGES)))
            if len(deck) > 1 and deck[-1] == last:
                deck.reverse()
        last = deck.pop()
        return last

    return pick


def fresh_room(code: str) -> Room:
    return Room(code, passage_picker())


def create_room() -> LiveRoom:
    # The code is the only key to a room, so it must come from a secure source and
    # be long enough that guessing one is hopeless.
    while True:
        code = "".join(secrets.choice(CODE_ALPHABET) for _ in range(CODE_LENGTH))
        if code not in rooms:
            rooms[code] = LiveRoom(fresh_room(code))
            return rooms[code]


def expire_room(live: LiveRoom) -> None:
    if not live.sockets and rooms.get(live.room.code) is live:
        del rooms[live.room.code]


def room_state(room: Room, timestamp: float) -> dict:
    return {
        "type": "roomState",
        "status": room.status,
        "players": [{"id": player.id, "name": player.name} for player in room.players.values()],
        "passage": asdict(room.passage) if room.passage is not None else None,
        "trackSeed": room.track_seed,
        "countdownMs": room.remaining_countdown_ms(timestamp),
    }


async def broadcast(live: LiveRoom, payload: dict) -> None:
    # A socket can disappear between ticks. Its endpoint handles removing the player.
    encoded = json.dumps(payload)
    await asyncio.gather(*(socket.send_text(encoded) for socket in live.sockets.values()), return_exceptions=True)


async def run_room(live: LiveRoom) -> None:
    room = live.room
    loop = asyncio.get_running_loop()
    next_tick = loop.time() + TICK_SECONDS
    while True:
        await asyncio.sleep(max(0, next_tick - loop.time()))
        # Serialize broadcasts with membership changes so newer states arrive last.
        async with live.lock:
            timestamp = now_ms()
            previous_status = room.status
            room.tick(timestamp)
            if room.status != previous_status:
                await broadcast(live, room_state(room, timestamp))
                if room.status == "finished":
                    await broadcast(live, {"type": "finished", "results": room.results(timestamp)})
            if room.status == "racing":
                await broadcast(live, room.snapshot_message(timestamp))

        # Schedule against a deadline so timer rounding and send time don't accumulate.
        next_tick += TICK_SECONDS
        if next_tick <= loop.time():
            next_tick = loop.time() + TICK_SECONDS


async def disconnect(live: LiveRoom, player_id: str) -> None:
    async with live.lock:
        live.room.leave(player_id)
        live.sockets.pop(player_id, None)
        if live.sockets:
            await broadcast(live, room_state(live.room, now_ms()))
            return
        # Keep the code valid for a while so refreshing the page doesn't break an invite.
        task, live.task = live.task, None
        live.room = fresh_room(live.room.code)
        live.expiry = asyncio.get_running_loop().call_later(EMPTY_ROOM_SECONDS, expire_room, live)

    if task is not None:
        task.cancel()
        await asyncio.gather(task, return_exceptions=True)


async def refuse(socket: WebSocket, reason: str) -> None:
    # A host's proxy can hold back the close itself, so the reason goes first as a message.
    await socket.send_json({"type": "refused", "reason": reason})
    await socket.close(code=1008)


def read_message(text: str | None) -> dict:
    if text is None:
        return {}
    try:
        message = json.loads(text)
    except (ValueError, RecursionError):
        return {}
    return message if isinstance(message, dict) else {}


@app.websocket("/ws/{room_code}")
async def race_socket(socket: WebSocket, room_code: str) -> None:
    await socket.accept()
    store = app.state.store
    finding_user = None
    live = None
    player_id = uuid4().hex
    try:
        while True:
            frame = await socket.receive()
            if frame["type"] == "websocket.disconnect":
                break
            message = read_message(frame.get("text"))
            kind = message.get("type")

            if live is None:
                name = message.get("name")
                if kind != "join" or not isinstance(name, str) or not name.strip():
                    continue
                player = Player(player_id, name.strip())
                while live is None:
                    # Never create a room from a client's code, or any URL would open one.
                    candidate = create_room() if room_code == NEW_ROOM else rooms.get(room_code)
                    if candidate is None:
                        await refuse(socket, "This room doesn't exist or has closed.")
                        return
                    async with candidate.lock:
                        if rooms.get(candidate.room.code) is not candidate:
                            continue  # The room expired while this join waited for the lock.
                        if not candidate.room.join(player):
                            await refuse(socket, "This room is full or already racing.")
                            return
                        live = candidate
                        live.sockets[player_id] = socket
                        if live.expiry is not None:
                            live.expiry.cancel()
                            live.expiry = None
                        if live.task is None:
                            live.task = asyncio.create_task(run_room(live))
                        await socket.send_json({
                            "type": "welcome", "playerId": player_id, "roomCode": live.room.code,
                        })
                        await broadcast(live, room_state(live.room, now_ms()))
                if store is not None and message.get("token") is not None:
                    # Runs beside the race, so a slow answer never holds anyone up.
                    finding_user = run_in_background(store.find_user(message["token"]))
            elif kind == "start" or kind == "key":
                async with live.lock:
                    timestamp = now_ms()
                    if kind == "key":
                        already_finished = player.finished
                        limited_progress = live.room.handle_key(player_id, message.get("key"), timestamp)
                        if limited_progress is not None:
                            await socket.send_json({"type": "rateLimited", "progress": limited_progress})
                        if finding_user is not None and player.finished and not already_finished:
                            run_in_background(save_result(store, finding_user, live.room.finished_result(player)))
                    else:
                        seed = random.getrandbits(32)
                        if seed == live.room.track_seed:
                            seed ^= 1
                        if live.room.start(timestamp, seed):
                            await broadcast(live, room_state(live.room, timestamp))
    except WebSocketDisconnect:
        pass
    finally:
        if live is not None:
            await disconnect(live, player_id)
