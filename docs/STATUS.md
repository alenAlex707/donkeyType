# Project status

Phase **6b** is the last completed phase in [AGENTS.md](../AGENTS.md).
Phase **6c · Lobby UI, countdown, and results** is next. This snapshot covers
the application at `1fff9c9`, including the phase 6b completion marker in
`ff15748`.

## Completed implementation

- Solo play has a Three.js race scene, per-character typing feedback,
  Backspace, live WPM and accuracy, typing-driven car motion, and a
  same-passage best-run ghost backed by browser local storage.
- Multiplayer has URL-based room entry, a FastAPI WebSocket server with
  server-timed typing and race results, immediate local car prediction, and
  interpolated opponent cars. Both typing engines use shared fixtures for
  behavioral parity.
- The multiplayer client delivered in `d0a088e` already includes a basic
  room-status panel and player list, countdown, live standings, ordered finish
  times and DNF markers, and Enter to start or rematch.

## Verification

Checks run on 2026-12-09 against the application at `1fff9c9`.

| Check | Result |
| --- | --- |
| `npm.cmd test` from the repository root | 34 passed, covering the typing engine, shared vectors, replay, smoothing, and snapshot interpolation and clock sync. |
| `server\.venv\Scripts\python.exe -m pytest server` from the repository root | 21 passed, covering the Python engine, shared vectors, room logic, and a two-client WebSocket race. Starlette emitted one deprecation warning about using `httpx` with its test client. |
| `npm.cmd run build` from the repository root | Build succeeded. Vite warned about a minified JavaScript chunk over 500 kB. The emitted chunk was 548.52 kB before gzip. |

This verification covered automated tests and the production build. Browser
interaction and multi-tab play were outside this verification run.

## Known bugs and limitations

- The local multiplayer car and typing stats are based on local prediction.
  The client does not reconcile its typing engine or local car to server
  progress, so these displays can diverge from the official standings.
- The room server only accepts new players in the lobby. The client reports a
  disconnect and locks input, with no automatic reconnection.
- Multiplayer rooms and results are held in server memory. Rooms are deleted
  when the last player leaves. Solo bests are stored only in the current
  browser's local storage.
- Typing is driven by keydown events. The browser ignores composing events,
  and both engines accept printable single UTF-16 code units plus Backspace,
  leaving astral characters unsupported as typing input.

## Deviations and unresolved decisions

- The phase 6b client shipped parts of the UI named for phase 6c. The phase 6c
  title in AGENTS.md leaves the remaining UI requirements unspecified.
- Phase 6a and 6b were marked complete in `80492c6` and `ff15748`, both
  documentation commits. The current rule to update phase status in the final
  feature commit was introduced later in `1fff9c9`.
- Phase 7 remains at the feature-list level. See [ROADMAP.md](ROADMAP.md) for
  the recorded scope.
