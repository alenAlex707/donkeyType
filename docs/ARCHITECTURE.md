# Architecture

Donkeytype is a vanilla JavaScript browser game built with Vite and Three.js.
Solo play runs entirely in the browser. Multiplayer uses the same browser
scene and an authoritative FastAPI WebSocket server.

## Runtime modules

| Module | Responsibility |
| --- | --- |
| [`src/main.js`](../src/main.js) | Selects solo or multiplayer mode, wires the typing view to the scene, and owns the 3D animation loop, ghost playback, and multiplayer car roster. |
| [`src/engine/`](../src/engine/) | Provides browser passages, typing state and metrics, and replay timeline logic. The typing engine takes state, a key, and an explicit timestamp. |
| [`src/ui/`](../src/ui/) | Handles keyboard events, renders typing state in the DOM, and shows multiplayer room status, standings, and results. |
| [`src/scene/`](../src/scene/) | Owns the Three.js canvas, track, cars, chase camera, and speed effects. It takes numeric progress to place cars along the track. |
| [`src/storage/runStore.js`](../src/storage/runStore.js) | Validates, compares, and stores solo best runs in browser local storage. |
| [`src/net/`](../src/net/) | Builds the WebSocket URL, sends protocol messages, validates incoming message shapes, and interpolates opponent progress against an estimate of server race time. |
| [`server/`](../server/) | `main.py` owns sockets, the monotonic clock, and room tasks. `room.py` owns the race lifecycle and scoring. `engine.py` applies keys to each player's typing state. |
| [`shared/engine-vectors.json`](../shared/engine-vectors.json) | Defines cases exercised by both typing engine test suites. |

## Data flow

### Solo

1. The typing view chooses a local passage. A keydown handler passes the key
   and `performance.now()` to the engine. Accepted keys update the engine and
   its replay log. The DOM animation loop reads state for character styles,
   WPM, accuracy, and progress.
2. The 3D loop in `main.js` reads progress from the typing view, smooths it using
   the frame delta, and passes it to the scene. The car follows the track at
   that fraction of its length. The chase camera follows the car, and speed
   effects use the change in displayed progress per second.
3. On completion, the typing view passes the run log and elapsed time to
   `main.js` for best-run storage. On reset, `main.js` loads the best run for the
   passage ID, checks that its text still matches, and replays its log through
   the engine. The scene receives ghost progress sampled at the current run's
   elapsed time. Enter restarts the current passage. Escape selects a different
   passage.

### Multiplayer

1. A browser URL with `?room=<code>&name=<name>` selects multiplayer. The name
   is optional. By default the client connects to
   `ws://<page-host>:8000/ws/<code>`. `VITE_WS_URL` can override the endpoint.
   The browser sends `join` on connection and `start` when a joined player
   presses Enter in the lobby or after results.
2. The server assigns player IDs and selects a shared passage when the race
   starts. It broadcasts the roster and phase in `roomState`. Rooms hold up to
   five players and accept joins during the lobby. The lifecycle runs from
   lobby through a three-second countdown and racing to finished. The browser
   shows the countdown and unlocks typing on the server's racing state.
3. Each accepted local typing action updates the local prediction immediately
   and sends a `key` message containing the key. The server timestamps and
   applies the keystroke using its own clock and engine. The room finishes when
   all remaining players finish or after 120 seconds.
4. During the race, the server broadcasts snapshots about every 50 ms. The
   client estimates server race time from snapshot arrival times and
   interpolates each opponent's progress with a 100 ms render delay. The local
   car and typing stats use local prediction. Live standings and final results
   use server messages. The [server README](../server/README.md) describes the
   message fields.

## Technical decisions and constraints

- Engine and scene modules have no imports from one another. The engine is free
  of Three.js, and `main.js` passes normalized progress from 0 to 1 across the
  boundary. That keeps typing logic testable independently of the renderer.
- The input handler timestamps and applies accepted keys. Animation loops read
  the resulting state and update the display. Exponential smoothing preserves
  the response when a frame is split into smaller steps. Camera shake samples
  at a fixed cadence so it does not speed up on faster displays.
- The closed Catmull–Rom curve is sampled by arc length. Equal progress steps
  cover approximately equal distances around the track, and tangent-relative
  offsets keep the cars alongside each other through turns.
- Replay uses the same engine as live typing so a ghost reproduces corrections
  as well as forward progress. Best runs are scoped to a passage ID and
  matching text so a passage edit cannot reuse an old performance.
- The server owns race time, progress, WPM, and results. Client race input
  consists of keystrokes. JavaScript and Python implement the same typing
  rules, including UTF-16 code-unit indexing, and both test against the shared
  vectors. The Python room logic accepts explicit times so tests can advance
  races deterministically.
- FastAPI keeps rooms in process and serializes each room's membership changes,
  incoming race events, and broadcasts under its room lock. The last
  disconnect removes the room and cancels its tick task.
- Project constraints include vanilla ES modules, no React or Three.js
  wrappers, and approval before adding dependencies. See
  [AGENTS.md](../AGENTS.md).
