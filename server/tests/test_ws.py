from threading import Event

import pytest
from fastapi import WebSocketDisconnect
from fastapi.testclient import TestClient

import main
from keystroke_limit import BURST_CAPACITY, KEYSTROKES_PER_SECOND
from room import MAX_PLAYERS, Passage, Player


def receive_until(socket, predicate):
    for _ in range(100):
        message = socket.receive_json()
        if predicate(message):
            return message
    raise AssertionError("Expected WebSocket message did not arrive")


def assert_refused(socket, reason):
    assert socket.receive_json() == {"type": "refused", "reason": reason}
    with pytest.raises(WebSocketDisconnect) as closed:
        socket.receive_json()
    assert closed.value.code == 1008


def state_with(status):
    return lambda message: message["type"] == "roomState" and message["status"] == status


@pytest.fixture
def emptied(monkeypatch):
    """Set once a room's last player has fully left."""
    event = Event()
    disconnect = main.disconnect

    async def observe_disconnect(live, player_id):
        await disconnect(live, player_id)
        if not live.room.players:
            event.set()

    monkeypatch.setattr(main, "disconnect", observe_disconnect)
    return event


def test_two_clients_race_on_the_server_clock(monkeypatch, emptied):
    clock = [10_000]
    monkeypatch.setattr(main, "now_ms", lambda: clock[0])
    monkeypatch.setattr(main.random, "getrandbits", lambda bits: 42)
    # Keep the fixed-time transport trace within one allowed keystroke burst.
    monkeypatch.setattr(main, "PASSAGES", (Passage("test-cat", "cat"),))
    with TestClient(main.app) as client, client.websocket_connect("/ws/new") as first:
        first.send_text("{malformed")
        first.send_bytes(b"unexpected binary frame")
        first.send_json({"type": "other"})
        first.send_json({"type": "join", "name": "Ada"})
        welcome = first.receive_json()
        assert welcome["type"] == "welcome"
        first_id = welcome["playerId"]
        code = welcome["roomCode"]
        lobby = receive_until(first, state_with("lobby"))
        assert lobby["players"] == [{"id": first_id, "name": "Ada"}]
        assert lobby["passage"] is None

        with client.websocket_connect(f"/ws/{code}") as second:
            second.send_json({"type": "join", "name": "Grace"})
            welcome = second.receive_json()
            assert welcome["type"] == "welcome"
            second_id = welcome["playerId"]
            assert welcome["roomCode"] == code
            assert second_id != first_id
            joined = receive_until(second, state_with("lobby"))
            assert [player["id"] for player in joined["players"]] == [first_id, second_id]

            second.send_json({"type": "start"})
            countdown = receive_until(first, state_with("countdown"))
            assert countdown == receive_until(second, state_with("countdown"))
            assert countdown["countdownMs"] == 3_000
            assert countdown["trackSeed"] == 42
            text = countdown["passage"]["text"]
            assert countdown["passage"]["id"]

            clock[0] = 13_000
            racing = receive_until(first, state_with("racing"))
            assert racing["countdownMs"] == 0 and racing["trackSeed"] == 42
            assert racing == receive_until(second, state_with("racing"))
            empty = receive_until(first, lambda message: message["type"] == "snapshot")
            assert empty["t"] == 0
            assert [player["progress"] for player in empty["players"]] == [0, 0]

            first.send_text("[malformed")
            first.send_json({"type": "key", "key": text[:2]})
            first.send_json({"type": "key", "key": text[0], "timestamp": 10**12, "progress": 1, "netWpm": 9999})
            snapshot = receive_until(first, lambda message: (
                message["type"] == "snapshot" and message["players"][0]["progress"] > 0
            ))
            assert snapshot["players"][0] == {
                "id": first_id, "name": "Ada", "progress": 1 / len(text),
                "finished": False, "rateLimited": False, "netWpm": 0, "accuracy": 1,
            }

            clock[0] = 14_000
            for key in text[1:]:
                first.send_json({"type": "key", "key": key, "timestamp": -5})
            completed = receive_until(first, lambda message: (
                message["type"] == "snapshot" and message["players"][0]["finished"]
            ))
            assert completed["t"] == 1_000
            assert completed["players"][0]["netWpm"] == pytest.approx((len(text) / 5) * 60)

            clock[0] = 15_000
            for key in text:
                second.send_json({"type": "key", "key": key})
            result = receive_until(first, lambda message: message["type"] == "finished")
            assert result == receive_until(second, lambda message: message["type"] == "finished")
            assert [row["id"] for row in result["results"]] == [first_id, second_id]
            assert [row["finishTime"] for row in result["results"]] == [1_000, 2_000]

            text = "a" * (BURST_CAPACITY + 1)
            monkeypatch.setattr(main, "PASSAGES", (Passage("test-limit", text),))
            first.send_json({"type": "start"})
            rematch = receive_until(first, state_with("countdown"))
            assert rematch["trackSeed"] == 43
            assert rematch == receive_until(second, state_with("countdown"))
            clock[0] += 3_000
            receive_until(first, state_with("racing"))
            receive_until(second, state_with("racing"))

            for key in text:
                first.send_json({"type": "key", "key": key})
            notice = receive_until(first, lambda message: message["type"] == "rateLimited")
            progress = BURST_CAPACITY / len(text)
            assert notice == {"type": "rateLimited", "progress": progress}
            peer_update = receive_until(second, lambda message: message["type"] == "rateLimited" or (
                message["type"] == "snapshot" and message["players"][0]["rateLimited"]
            ))
            assert peer_update["type"] == "snapshot"

            for key in text[:-1]:
                second.send_json({"type": "key", "key": key})
            receive_until(second, lambda message: (
                message["type"] == "snapshot" and message["players"][1]["progress"] == progress
            ))
            clock[0] += 1_000 / KEYSTROKES_PER_SECOND
            second.send_json({"type": "key", "key": text[-1]})
            result = receive_until(first, lambda message: message["type"] == "finished")
            assert result == receive_until(second, lambda message: message["type"] == "finished")
            winner, limited = result["results"]
            assert winner["id"] == second_id and winner["finished"]
            assert limited["id"] == first_id and limited["rateLimited"] and limited["finishTime"] is None

            # Let the endpoint handle the close before TestClient cancels its task.
            second.close()
            remaining = receive_until(first, lambda message: state_with("finished")(message) and len(message["players"]) == 1)
            assert remaining["players"] == [{"id": first_id, "name": "Ada"}]

        first.close()
        assert emptied.wait(timeout=2)
    # The empty room waits in its lobby for a refresh, then expires.
    live = main.rooms[code]
    assert live.room.status == "lobby" and live.task is None
    main.expire_room(live)
    assert code not in main.rooms


@pytest.mark.parametrize("code", ["TEST", "AAAAAAAA", "NEW"])
def test_an_unissued_code_is_refused_and_creates_nothing(code):
    before = set(main.rooms)
    with TestClient(main.app) as client, client.websocket_connect(f"/ws/{code}") as socket:
        socket.send_json({"type": "join", "name": "Mallory"})
        assert_refused(socket, "This room doesn't exist or has closed.")
    assert set(main.rooms) == before


def test_a_full_room_refuses_another_driver():
    live = main.create_room()
    for number in range(MAX_PLAYERS):
        live.room.join(Player(str(number), f"Driver {number}"))
    with TestClient(main.app) as client, client.websocket_connect(f"/ws/{live.room.code}") as socket:
        socket.send_json({"type": "join", "name": "Sixth"})
        assert_refused(socket, "This room is full or already racing.")
    assert len(live.room.players) == MAX_PLAYERS
    main.rooms.pop(live.room.code)


def test_a_room_can_be_rejoined_after_a_refresh(emptied):
    with TestClient(main.app) as client:
        with client.websocket_connect("/ws/new") as host:
            host.send_json({"type": "join", "name": "Ada"})
            code = host.receive_json()["roomCode"]
            host.close()
            assert emptied.wait(timeout=2)
            emptied.clear()
        with client.websocket_connect(f"/ws/{code}") as host:
            host.send_json({"type": "join", "name": "Ada"})
            assert host.receive_json()["roomCode"] == code
            live = main.rooms[code]
            assert live.expiry is None
            main.expire_room(live)
            assert code in main.rooms
            host.close()
            assert emptied.wait(timeout=2)
    main.rooms.pop(code)


def test_a_room_plays_every_passage_before_repeating():
    pick = main.passage_picker()
    played = [pick() for _ in range(3 * len(main.PASSAGES))]
    size = len(main.PASSAGES)
    for start in range(0, len(played), size):
        assert set(played[start:start + size]) == set(main.PASSAGES)
    assert all(current != following for current, following in zip(played, played[1:]))


def test_issued_codes_are_long_and_distinct():
    codes = {main.create_room().room.code for _ in range(200)}
    assert len(codes) == 200
    assert all(len(code) == main.CODE_LENGTH and set(code) <= set(main.CODE_ALPHABET) for code in codes)
    for code in codes:
        del main.rooms[code]


class FakeStore:
    def __init__(self):
        self.saved = []

    async def find_user(self, token):
        return {"ada-pass": "ada"}.get(token)

    async def save(self, user_id, result):
        self.saved.append((user_id, result))

    async def close(self):
        pass


def test_only_signed_in_finishers_are_saved(monkeypatch, emptied):
    clock = [10_000]
    store = FakeStore()
    monkeypatch.setattr(main, "now_ms", lambda: clock[0])
    monkeypatch.setattr(main, "PASSAGES", (Passage("test-cat", "cat"),))
    monkeypatch.setattr(main, "store_from_environment", lambda: store)
    joins = [
        {"name": "Ada", "token": "ada-pass"},
        {"name": "Ada", "token": "forged"},
        {"name": "Ada"},
    ]
    with TestClient(main.app) as client, client.websocket_connect("/ws/new") as signed_in:
        signed_in.send_json({"type": "join", **joins[0]})
        code = signed_in.receive_json()["roomCode"]
        with (
            client.websocket_connect(f"/ws/{code}") as forger,
            client.websocket_connect(f"/ws/{code}") as guest,
        ):
            for socket, join in zip((forger, guest), joins[1:]):
                socket.send_json({"type": "join", **join})
                assert socket.receive_json()["type"] == "welcome"
            signed_in.send_json({"type": "start"})
            receive_until(signed_in, state_with("countdown"))
            clock[0] = 13_000
            receive_until(signed_in, state_with("racing"))
            for socket in (signed_in, forger, guest):
                for key in "cat":
                    socket.send_json({"type": "key", "key": key})
            # Keys after the line must not save the race again.
            signed_in.send_json({"type": "key", "key": "t"})
            finished = receive_until(signed_in, lambda message: message["type"] == "finished")
            assert "ada-pass" not in str(finished) and "token" not in str(finished)
            guest.close()
            forger.close()
            signed_in.close()
            assert emptied.wait(timeout=2)
    main.expire_room(main.rooms[code])
    [(user_id, result)] = store.saved
    assert user_id == "ada"
    assert result["passage_id"] == "test-cat" and result["drivers"] == 3
