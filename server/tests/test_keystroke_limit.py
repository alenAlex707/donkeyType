from keystroke_limit import BURST_CAPACITY, KEYSTROKES_PER_SECOND, KeystrokeBudget


def test_allows_normal_typing_throughout_a_race():
    budget = KeystrokeBudget(3_000)

    assert all(budget.allow(now_ms) for now_ms in range(3_000, 123_000, 75))


def test_allows_a_short_burst_and_caps_refill_after_idle():
    budget = KeystrokeBudget(3_000)

    assert all(budget.allow(3_100) for _ in range(BURST_CAPACITY))
    assert not budget.allow(3_100)
    assert all(budget.allow(9_000) for _ in range(BURST_CAPACITY))
    assert not budget.allow(9_000)


def test_rejected_keys_do_not_delay_refill():
    budget = KeystrokeBudget(3_000)
    refill_ms = 1_000 / KEYSTROKES_PER_SECOND

    assert all(budget.allow(3_000) for _ in range(BURST_CAPACITY))
    assert not budget.allow(3_000 + refill_ms / 2)
    assert budget.allow(3_000 + refill_ms)
    assert not budget.allow(3_000 + refill_ms)


def test_sustained_input_cannot_exceed_burst_plus_refill():
    budget = KeystrokeBudget(3_000)

    accepted = sum(budget.allow(now_ms) for now_ms in range(3_000, 4_001))

    assert accepted == BURST_CAPACITY + KEYSTROKES_PER_SECOND
