from collections.abc import Callable
from dataclasses import dataclass, field
from math import ceil
from typing import Literal
from uuid import uuid4

from engine import Engine, get_accuracy, get_net_wpm, get_progress, handle_key, is_typing_key
from keystroke_limit import KeystrokeBudget


MAX_PLAYERS = 5
COUNTDOWN_MS = 3_000
RACE_LIMIT_MS = 120_000


@dataclass(frozen=True)
class Passage:
    id: str
    text: str


@dataclass
class Player:
    id: str
    name: str
    engine: Engine | None = None
    key_budget: KeystrokeBudget | None = field(default=None, init=False)
    rate_limited_at_ms: float | None = field(default=None, init=False)
    place: int | None = field(default=None, init=False)

    @property
    def finished(self) -> bool:
        return self.engine is not None and self.engine.finished

    @property
    def finish_time(self) -> float | None:
        return self.engine.finish_time if self.engine is not None else None


@dataclass
class Room:
    code: str
    pick_passage: Callable[[], Passage]
    players: dict[str, Player] = field(default_factory=dict, init=False)
    status: Literal["lobby", "countdown", "racing", "finished"] = field(default="lobby", init=False)
    passage: Passage | None = field(default=None, init=False)
    track_seed: int | None = field(default=None, init=False)
    race_id: str | None = field(default=None, init=False)
    # Counted here because players who leave drop out of `players` mid-race.
    driver_count: int = field(default=0, init=False)
    finish_count: int = field(default=0, init=False)
    race_start_ms: float | None = field(default=None, init=False)
    finished_at_ms: float | None = field(default=None, init=False)

    def join(self, player: Player) -> bool:
        if self.status != "lobby" or len(self.players) >= MAX_PLAYERS or player.id in self.players:
            return False
        self.players[player.id] = player
        return True

    def leave(self, player_id: str) -> None:
        self.players.pop(player_id, None)

    def start(self, now_ms: float, track_seed: int) -> bool:
        if self.status not in {"lobby", "finished"} or not self.players:
            return False
        self.passage = self.pick_passage()
        self.track_seed = track_seed
        self.race_id = str(uuid4())
        self.driver_count = len(self.players)
        self.finish_count = 0
        self.race_start_ms = now_ms + COUNTDOWN_MS
        self.finished_at_ms = None
        for player in self.players.values():
            player.engine = Engine(self.passage.text)
            player.key_budget = KeystrokeBudget(self.race_start_ms)
            player.rate_limited_at_ms = None
            player.place = None
        self.status = "countdown"
        return True

    def remaining_countdown_ms(self, now_ms: float) -> int:
        if self.status != "countdown" or self.race_start_ms is None:
            return 0
        return max(0, ceil(self.race_start_ms - now_ms))

    def tick(self, now_ms: float) -> None:
        if self.race_start_ms is None or now_ms < self.race_start_ms:
            return
        if self.status == "countdown":
            self.status = "racing"
        if self.status != "racing":
            return

        deadline = self.race_start_ms + RACE_LIMIT_MS
        if now_ms >= deadline:
            self.finished_at_ms = deadline
        elif self.players and all(
            player.finished or player.rate_limited_at_ms is not None for player in self.players.values()
        ):
            self.finished_at_ms = now_ms

        if self.finished_at_ms is not None:
            self.status = "finished"

    def handle_key(self, player_id: str, key: object, now_ms: float) -> float | None:
        if self.status != "racing" or self.race_start_ms is None:
            return None
        # Enforce the cutoff even between transport ticks.
        if not self.race_start_ms <= now_ms < self.race_start_ms + RACE_LIMIT_MS:
            return None
        player = self.players.get(player_id)
        if player is None or player.engine is None or player.finished or player.key_budget is None:
            return None
        if player.rate_limited_at_ms is not None:
            return None
        if not isinstance(key, str) or not is_typing_key(key):
            return None
        # Limit input before it can affect authoritative progress or finish time.
        if player.key_budget.allow(now_ms):
            handle_key(player.engine, key, now_ms)
            if player.finished:
                self.finish_count += 1
                player.place = self.finish_count
            return None
        player.rate_limited_at_ms = now_ms
        return get_progress(player.engine)

    def finished_result(self, player: Player) -> dict:
        # Final as soon as the player crosses the line, whatever the others still do.
        return {
            "race_id": self.race_id,
            "passage_id": self.passage.id,
            "finish_ms": round(player.finish_time - self.race_start_ms),
            "net_wpm": get_net_wpm(player.engine, player.finish_time),
            "accuracy": get_accuracy(player.engine),
            "place": player.place,
            "drivers": self.driver_count,
        }

    def snapshot(self, now_ms: float) -> list[dict]:
        stats_time = self.finished_at_ms if self.finished_at_ms is not None else now_ms
        scores = []
        for player in self.players.values():
            state = player.engine
            rate_limited_at = player.rate_limited_at_ms
            player_stats_time = rate_limited_at if rate_limited_at is not None else stats_time
            scores.append({
                "id": player.id,
                "name": player.name,
                "progress": get_progress(state) if state is not None else 0.0,
                "finished": player.finished,
                "rateLimited": rate_limited_at is not None,
                "netWpm": get_net_wpm(state, player_stats_time) if state is not None else 0.0,
                "accuracy": get_accuracy(state) if state is not None else 1.0,
            })
        return scores

    def snapshot_message(self, now_ms: float) -> dict:
        elapsed = 0 if self.race_start_ms is None else max(0, now_ms - self.race_start_ms)
        return {"type": "snapshot", "t": elapsed, "players": self.snapshot(now_ms)}

    def results(self, now_ms: float) -> list[dict]:
        start = self.race_start_ms
        scores = self.snapshot(now_ms)
        for score in scores:
            finish = self.players[score["id"]].finish_time
            score["finishTime"] = finish - start if finish is not None and start is not None else None
        return sorted(scores, key=lambda score: (
            score["finishTime"] is None,
            score["finishTime"] if score["finishTime"] is not None else 0,
        ))
