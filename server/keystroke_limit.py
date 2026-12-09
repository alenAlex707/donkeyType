from dataclasses import dataclass, field


KEYSTROKES_PER_SECOND = 25
BURST_CAPACITY = 16


@dataclass
class KeystrokeBudget:
    updated_at_ms: float
    tokens: float = field(default=BURST_CAPACITY, init=False)

    def allow(self, now_ms: float) -> bool:
        timestamp = max(now_ms, self.updated_at_ms)
        elapsed_ms = timestamp - self.updated_at_ms
        available = min(BURST_CAPACITY, self.tokens + elapsed_ms * KEYSTROKES_PER_SECOND / 1_000)
        if available < 1:
            # Keep the last accepted timestamp so rejected keys never delay the refill.
            return False

        self.tokens = available - 1
        self.updated_at_ms = timestamp
        return True
