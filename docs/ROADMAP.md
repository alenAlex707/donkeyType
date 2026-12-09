# Roadmap

[AGENTS.md](../AGENTS.md) records the official phase status. The completed-phase
criteria below describe shipped behavior. The upcoming criteria translate the
existing phase titles into observable checks, with further details left to the
phase prompts. See [STATUS.md](STATUS.md) for recorded verification.

## Completed phases

| Phase | Acceptance criteria | Implementation commits |
| --- | --- | --- |
| 0–1 · Scaffold and Three.js basics | Vite serves the project and builds it for production. The Three.js canvas renders continuously and resizes with the viewport. The spinning cube was the original scene. | `b6bc6ea`, `03ac7e6` |
| 2 · Track, car, chase camera | A car follows and faces along a closed track, with a smooth chase camera. Timer-driven progress was the phase 2 input and was replaced in phase 4. | `dc7eb11`, `1aad9f6`, `b9b1368` |
| 3 · Typing engine and view | The browser marks pending, correct, and wrong characters, supports Backspace, and derives WPM and accuracy from typing state. | `7208630`, `4dcc3e8`, `08f0b42` |
| 4 · Typing-driven car and speed effects | Correct typing drives car progress. Completion requires every character to be correct. Progress smoothing and the camera's speed-driven FOV and shake use elapsed time. | `0ff581a`, `1e31e02`, `bf5f765`, `3c1d216` |
| 5 · Replay and ghost | Accepted keystrokes are logged with timestamps and can reproduce a progress timeline. The fastest completed run for the same passage is stored locally and played back as a ghost on restart. | `1bf83e3`, `ed54480`, `f53440e` |
| 6a · Multiplayer server | JavaScript and Python pass the shared engine vectors. The server manages room membership, starts the countdown, timestamps race input, broadcasts progress, and publishes ordered results after completion or timeout. | `fd953bd`, `3b42c4b`, `bcb39b4`, `70e8af7` |
| 6b · Client networking and opponent cars | Clients can join a room by URL and send keystrokes during a race. Local typing moves the local car immediately. Server snapshots drive separate, interpolated opponent cars. Solo mode remains available. | `4a9c7d0`, `e38c70e`, `bc8f604`, `d0a088e` |

## Upcoming phases

### 6c · Lobby UI, countdown, and results

- The lobby shows the current players and gives joined players a clear way to
  start a race.
- Clients display the server's countdown and enable typing when the server
  enters the racing state.
- The results view shows server-provided finish order and times, identifies
  unfinished players, and makes the existing rematch action discoverable.

Phase 6b already added a basic status panel, roster and standings, countdown,
finish times with DNF markers, and Enter to start or rematch in
`d0a088e`. [STATUS.md](STATUS.md) records that baseline. Phase 6c remains open
in AGENTS.md, which leaves the additional UI scope unspecified.

### 7 · Polish

| Planned area | Acceptance criterion from the phase scope |
| --- | --- |
| Matchmaking | Players can be matched into races. |
| Ratings | Players have ratings. |
| Anti-cheat | The implemented anti-cheat checks can be verified against the server-authoritative race flow. |
| Leaderboards | Players can view leaderboard standings. |
| Themes | Players can use different themes. |

AGENTS.md lists the planned areas and leaves the matching policy, rating
rules, anti-cheat checks, leaderboard scope, and available themes unspecified.
