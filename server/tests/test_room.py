import pytest

from room import Passage, Player, Room


@pytest.fixture
def room():
    return Room("test", lambda: Passage("cat", "cat"))


def put_on_track(room, *players):
    for player in players:
        assert room.join(player)
    assert room.start(0)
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
    assert not room.start(0)
    player = Player("a", "A")
    assert room.join(player)
    room.handle_key("a", "c", 50)
    assert player.engine is None

    assert room.start(100)
    assert room.status == "countdown"
    assert room.passage == Passage("cat", "cat")
    assert room.remaining_countdown_ms(100) == 3_000
    assert not room.start(200)
    assert not room.join(Player("late", "Late"))
    room.tick(3_099)
    room.handle_key("a", "c", 3_099)
    assert room.status == "countdown"
    assert room.remaining_countdown_ms(3_099) == 1
    assert player.engine.log == []

    room.tick(3_100)
    assert room.status == "racing"
    assert room.remaining_countdown_ms(3_100) == 0
    assert not room.start(3_100)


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
        "id": "a", "name": "A", "progress": 1 / 3, "finished": False, "netWpm": 0.2, "accuracy": 0.5,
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

    assert room.start(3_300)
    assert room.status == "countdown"
    assert room.finished_at_ms is None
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
