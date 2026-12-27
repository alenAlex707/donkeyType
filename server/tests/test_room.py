import pytest

from keystroke_limit import BURST_CAPACITY, KEYSTROKES_PER_SECOND
from room import Passage, Player, Room


@pytest.fixture
def room():
    return Room("test", lambda: Passage("cat", "cat"))


def put_on_track(room, *players):
    for player in players:
        assert room.join(player)
    assert room.start(0, 42)
    room.tick(3_000)


def test_room_capacity_and_disconnect(room):
    for index in range(5):
        assert room.join(Player(str(index), f"Player {index}"))
    assert not room.join(Player("extra", "Extra"))
    assert not room.join(Player("0", "Duplicate"))
    room.leave("0")
    assert room.join(Player("extra", "Extra"))
    assert len(room.players) == 5


def test_solo_start_countdown_and_key_gating(room):
    assert not room.start(0, 42)
    player = Player("a", "A")
    assert room.join(player)
    room.handle_key("a", "c", 50)
    assert player.engine is None

    assert room.start(100, 42)
    assert room.status == "countdown"
    assert room.passage == Passage("cat", "cat")
    assert room.remaining_countdown_ms(100) == 3_000
    assert not room.start(200, 43)
    assert room.track_seed == 42
    assert not room.join(Player("late", "Late"))
    room.tick(3_099)
    room.handle_key("a", "c", 3_099)
    assert room.status == "countdown"
    assert room.remaining_countdown_ms(3_099) == 1
    assert player.engine.log == []

    room.tick(3_100)
    assert room.status == "racing"
    assert room.remaining_countdown_ms(3_100) == 0
    assert not room.start(3_100, 43)


def test_key_validation_and_snapshot_use_server_time(room):
    player = Player("a", "A")
    put_on_track(room, player)
    for invalid in ["abc", "Enter", "\n", "", 0, {}, None]:
        room.handle_key("a", invalid, 3_100)
    room.handle_key("missing", "c", 3_100)
    assert player.engine.log == []

    room.handle_key("a", "c", 3_200)
    room.handle_key("a", "x", 3_450)
    assert player.engine.log == [{"key": "c", "timestamp": 3_200}, {"key": "x", "timestamp": 3_450}]
    assert room.snapshot(63_200) == [{
        "id": "a", "name": "A", "progress": 1 / 3, "finished": False,
        "rateLimited": False, "netWpm": 0.2, "accuracy": 0.5,
    }]


def test_finishes_when_everyone_finishes_and_restarts(room):
    first = Player("a", "A")
    second = Player("b", "B")
    put_on_track(room, first, second)

    for index, key in enumerate("cat"):
        room.handle_key("b", key, 3_100 + index)
    room.tick(3_103)
    assert room.status == "racing"
    assert second.finished and second.finish_time == 3_102

    for index, key in enumerate("cat"):
        room.handle_key("a", key, 3_200 + index)
    room.tick(3_203)
    assert room.status == "finished"
    assert [row["id"] for row in room.results(3_204)] == ["b", "a"]
    assert [row["finishTime"] for row in room.results(3_204)] == [102, 202]

    old_budget = first.key_budget
    assert room.start(3_300, 43)
    assert room.status == "countdown"
    assert room.finished_at_ms is None
    assert first.key_budget is not old_budget
    assert all(not player.finished and player.engine.log == [] for player in room.players.values())


def test_timeout_rejects_late_keys_and_puts_unfinished_players_last(room):
    unfinished = Player("a", "A")
    winner = Player("b", "B")
    put_on_track(room, unfinished, winner)
    room.handle_key("a", "c", 3_000)
    room.handle_key("a", "a", 3_001)
    for index, key in enumerate("cat"):
        room.handle_key("b", key, 3_100 + index)
    room.tick(122_999)
    assert room.status == "racing"
    room.handle_key("a", "t", 123_000)
    room.tick(123_010)

    assert room.status == "finished"
    assert room.finished_at_ms == 123_000
    assert unfinished.engine.cursor == 2
    assert room.snapshot(123_010) == room.snapshot(150_000)
    assert [row["finishTime"] for row in room.results(150_000)] == [102, None]


def test_snapshot_message_time_is_relative_to_the_injected_race_start(room):
    put_on_track(room, Player("a", "A"))
    assert room.snapshot_message(3_000) == {
        "type": "snapshot", "t": 0, "players": room.snapshot(3_000),
    }
    assert room.snapshot_message(3_147.5)["t"] == 147.5


def test_over_budget_keys_leave_engine_untouched_and_do_not_affect_other_players():
    text = "a" * (BURST_CAPACITY + 2)
    room = Room("test", lambda: Passage("long", text))
    fast = Player("a", "A")
    peer = Player("b", "B")
    put_on_track(room, fast, peer)

    for _ in range(BURST_CAPACITY):
        assert room.handle_key(fast.id, "a", 3_000) is None
    assert room.handle_key(fast.id, "a", 3_001) == BURST_CAPACITY / len(text)
    assert room.handle_key(fast.id, "Backspace", 3_001) is None
    room.handle_key(peer.id, "a", 3_000)

    assert fast.engine.cursor == len(fast.engine.log) == BURST_CAPACITY
    assert fast.engine.total_keystrokes == BURST_CAPACITY
    assert not fast.finished
    assert peer.engine.cursor == 1
    stopped = room.snapshot(3_001)[0]
    assert stopped["rateLimited"] and stopped["progress"] == BURST_CAPACITY / len(text)

    next_token_ms = 3_000 + 1_000 / KEYSTROKES_PER_SECOND
    room.handle_key(fast.id, "Backspace", next_token_ms)
    room.handle_key(fast.id, "a", next_token_ms)

    assert fast.engine.cursor == BURST_CAPACITY
    assert room.snapshot(next_token_ms)[0] == stopped
    room.tick(next_token_ms)
    assert room.status == "racing"

    for index in range(1, len(text)):
        room.handle_key(peer.id, "a", 3_000 + index * 50)
    room.tick(4_000)
    assert room.status == "finished"
    winner, limited = room.results(4_000)
    assert winner["id"] == peer.id and winner["finishTime"] is not None
    assert limited["id"] == fast.id and limited["finishTime"] is None and limited["rateLimited"]

    assert room.start(4_100, 43)
    room.tick(7_100)
    assert room.handle_key(fast.id, "a", 7_100) is None
    assert fast.engine.cursor == 1 and not room.snapshot(7_100)[0]["rateLimited"]


def test_invalid_keys_do_not_spend_the_typing_budget(room):
    player = Player("a", "A")
    put_on_track(room, player)
    for _ in range(BURST_CAPACITY + 1):
        room.handle_key(player.id, "Enter", 3_000)
    for key in "cat":
        room.handle_key(player.id, key, 3_000)

    assert player.finished
    assert len(player.engine.log) == 3


def test_a_finish_is_final_even_after_others_leave(room):
    players = [Player(name, name) for name in "abc"]
    put_on_track(room, *players)
    for key in "cat":
        room.handle_key("a", key, 4_000)
    room.leave("a")
    for key, time in zip("cat", (4_000, 5_000, 6_000)):
        room.handle_key("b", key, time)
    room.leave("c")

    result = room.finished_result(players[1])
    assert result == {
        "race_id": room.race_id, "passage_id": "cat", "finish_ms": 3_000,
        "net_wpm": pytest.approx(18), "accuracy": 1, "place": 2, "drivers": 3,
    }

    room.tick(6_000)
    assert room.start(7_000, 43)
    assert room.race_id != result["race_id"]
    assert players[1].place is None and room.driver_count == 1
