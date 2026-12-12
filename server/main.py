import asyncio
import json
import random
import time
from dataclasses import asdict, dataclass, field
from pathlib import Path
from uuid import uuid4

from fastapi import FastAPI, WebSocket, WebSocketDisconnect

from room import Passage, Player, Room


TICK_SECONDS = 0.05
app = FastAPI()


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


rooms: dict[str, LiveRoom] = {}


def now_ms() -> float:
    return time.monotonic() * 1_000


def get_room(code: str) -> LiveRoom:
    if code not in rooms:
        rooms[code] = LiveRoom(Room(code, lambda: random.choice(PASSAGES)))
    return rooms[code]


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
        del rooms[live.room.code]
        task = live.task

    if task is not None:
        task.cancel()
        await asyncio.gather(task, return_exceptions=True)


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
                    candidate = get_room(room_code)
                    async with candidate.lock:
                        if rooms.get(room_code) is not candidate:
                            continue  # The last member left while this join waited for the lock.
                        if not candidate.room.join(player):
                            await socket.close(code=1008, reason="Room is full or outside the lobby")
                            return
                        live = candidate
                        live.sockets[player_id] = socket
                        if live.task is None:
                            live.task = asyncio.create_task(run_room(live))
                        await socket.send_json({"type": "welcome", "playerId": player_id})
                        await broadcast(live, room_state(live.room, now_ms()))
            elif kind == "start" or kind == "key":
                async with live.lock:
                    timestamp = now_ms()
                    if kind == "key":
                        limited_progress = live.room.handle_key(player_id, message.get("key"), timestamp)
                        if limited_progress is not None:
                            await socket.send_json({"type": "rateLimited", "progress": limited_progress})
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
