from dataclasses import dataclass, field
from unicodedata import category


@dataclass
class Engine:
    text: str
    typed: list[str] = field(default_factory=list, init=False)
    cursor: int = field(default=0, init=False)
    start_time: float | None = field(default=None, init=False)
    finished: bool = field(init=False)
    finish_time: float | None = field(default=None, init=False)
    total_keystrokes: int = field(default=0, init=False)
    correct_keystrokes: int = field(default=0, init=False)
    log: list[dict] = field(default_factory=list, init=False)
    _target: str = field(init=False, repr=False)

    def __post_init__(self) -> None:
        # JavaScript indexes strings by UTF-16 code unit, including for astral text.
        encoded = self.text.encode("utf-16-le", errors="surrogatepass")
        self._target = "".join(chr(low | high << 8) for low, high in zip(encoded[::2], encoded[1::2]))
        self.finished = not self._target


def is_typing_key(key: object) -> bool:
    return isinstance(key, str) and (
        key in {"Backspace", "Ctrl+Backspace"}
        or (len(key) == 1 and ord(key) <= 0xFFFF and category(key) not in {"Cc", "Cf", "Cs", "Zl", "Zp"})
    )


def _previous_word(typed: list[str], cursor: int) -> int:
    while cursor > 0 and category(typed[cursor - 1]) == "Zs":
        cursor -= 1
    while cursor > 0 and category(typed[cursor - 1]) != "Zs":
        cursor -= 1
    return cursor


def handle_key(state: Engine, key: str, timestamp: float) -> None:
    if state.finished or not is_typing_key(key):
        return

    if key in {"Backspace", "Ctrl+Backspace"}:
        if state.cursor == 0:
            return
        cursor = state.cursor - 1 if key == "Backspace" else _previous_word(state.typed, state.cursor)
        del state.typed[cursor:]
        state.cursor = cursor
    else:
        if state.cursor == len(state._target):
            return
        if state.start_time is None:
            state.start_time = timestamp
        state.typed.append(key)
        state.total_keystrokes += 1
        state.correct_keystrokes += key == state._target[state.cursor]
        state.cursor += 1
        if state.cursor == len(state._target) and _correct_chars(state) == state.cursor:
            state.finished = True
            state.finish_time = timestamp

    # Backspace belongs in the replay log but does not change attempt counts.
    state.log.append({"key": key, "timestamp": timestamp})


def _correct_chars(state: Engine) -> int:
    return sum(typed == expected for typed, expected in zip(state.typed, state._target))


def get_progress(state: Engine) -> float:
    return _correct_chars(state) / len(state._target) if state._target else 1.0


def _words_per_minute(state: Engine, now_ms: float, char_count: int) -> float:
    if state.start_time is None:
        return 0.0
    end = state.finish_time if state.finish_time is not None else now_ms
    minutes = (end - state.start_time) / 60_000
    return (char_count / 5) / minutes if minutes > 0 else 0.0


def get_net_wpm(state: Engine, now_ms: float) -> float:
    return _words_per_minute(state, now_ms, _correct_chars(state))


def get_raw_wpm(state: Engine, now_ms: float) -> float:
    return _words_per_minute(state, now_ms, len(state.typed))


def get_accuracy(state: Engine) -> float:
    return state.correct_keystrokes / state.total_keystrokes if state.total_keystrokes else 1.0
