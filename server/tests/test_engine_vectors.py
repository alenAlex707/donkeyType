import json
from pathlib import Path

import pytest

from engine import Engine, get_accuracy, get_net_wpm, get_progress, get_raw_wpm, handle_key


VECTOR_PATH = Path(__file__).resolve().parents[2] / "shared" / "engine-vectors.json"
VECTORS = json.loads(VECTOR_PATH.read_text(encoding="utf-8"))


@pytest.mark.parametrize("vector", VECTORS, ids=[vector["name"] for vector in VECTORS])
def test_shared_engine_vector(vector):
    state = Engine(vector["text"])
    for event in vector["events"]:
        handle_key(state, event["key"], event["timestamp"])

    assert {
        "cursor": state.cursor,
        "typed": "".join(state.typed),
        "finished": state.finished,
        "progress": get_progress(state),
        "totalKeystrokes": state.total_keystrokes,
        "correctKeystrokes": state.correct_keystrokes,
    } == vector["expected"]


def test_stats_use_passed_time_and_freeze_on_finish():
    state = Engine("cat")
    assert get_net_wpm(state, 59_000) == get_raw_wpm(state, 59_000) == 0
    assert get_accuracy(state) == 1

    handle_key(state, "c", 0)
    assert get_net_wpm(state, 0) == 0
    handle_key(state, "x", 1_000)
    assert get_net_wpm(state, 60_000) == 0.2
    assert get_raw_wpm(state, 60_000) == 0.4
    handle_key(state, "Backspace", 2_000)
    assert get_raw_wpm(state, 60_000) == 0.2
    handle_key(state, "a", 3_000)
    handle_key(state, "t", 60_000)

    assert state.start_time == 0
    assert state.finish_time == 60_000
    assert state.log[2] == {"key": "Backspace", "timestamp": 2_000}
    assert get_accuracy(state) == 3 / 4
    assert get_net_wpm(state, 120_000) == get_raw_wpm(state, 120_000) == 0.6
