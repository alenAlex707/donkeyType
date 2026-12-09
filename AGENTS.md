# AGENTS.md

## Project
Browser typing-race game: Monkeytype-style typing, with a 3D car race in Three.js
where typing progress drives the car. Multiplayer uses an authoritative FastAPI
WebSocket server.

## Stack
- Vanilla JavaScript (ES modules), Vite, `three`
- No React, no react-three-fiber, no other 3D wrappers
- No new dependencies without asking first

## Architecture rules
1. The typing engine (`src/engine/`) and the 3D scene (`src/scene/`) are separate.
   - `src/scene/` never imports from `src/engine/`, and vice versa.
   - They communicate only through `progress` (a number from 0 to 1), wired
     together in `src/main.js`.
2. The engine never imports Three.js.
3. Input handling is decoupled from rendering: keystroke handlers record events
   with timestamps; the render loop only reads state.
4. Use delta time for anything time-based. Nothing may depend on frame rate.

## Code style
- The owner is learning Three.js and will read this code. Add short comments
  explaining WHY, not what.
- Small functions, one responsibility per file.
- No unused code, no speculative features, no placeholder abstractions.

## Server rules
- Python code lives in `server/`.
- The server is authoritative. Clients send keystrokes only. The server stamps
  them with its own clock and never trusts client progress, timestamps, or WPM.
- The Python engine must behave identically to `src/engine/typingEngine.js`.
  Both engines are tested against `shared/engine-vectors.json`.

## Workflow
- Work on exactly the phase named in the prompt. Do not start the next phase.
- Read existing files and match their structure before writing new code.
- Commit at working checkpoints: one commit per logical unit (for example, a
  tested pure module, or a feature that wires modules together). Aim for 2 to 3
  commits per phase.
- In the final feature commit of each phase, update the phase list in AGENTS.md
  and review [the roadmap](docs/ROADMAP.md),
  [architecture](docs/ARCHITECTURE.md), and [status](docs/STATUS.md) against the
  implementation and Git history. Update the documents in that commit wherever
  phase status, acceptance criteria, architecture, verification results, known
  limitations, deviations, or open decisions have changed.
- Prompts do not list commit messages. Write clear one-line messages in the
  style "feat: ...", "test: ...", "fix: ...", "docs: ...".
- After the last commit of a phase, run `git push`. If it fails, stop and report
  the exact error. Never use --force.
- The report must list the commits made and the push result.
- When finished: stop, then report the file tree, deviations from the prompt,
  and any problems noticed.

## Build phases
0-1. Scaffold + Three.js basics (done)
2. Closed-curve track, car, chase camera (timer-driven progress) (done)
3. Typing engine: passage, per-character state, backspace, WPM, accuracy (done)
4. Connect engine progress to car, smoothed speed, FOV/shake effects (done)
5. Keystroke logging, replay, ghost car (done)
6a. Multiplayer server (done)
6b. Client networking and opponent cars (done)
6c. Lobby UI, countdown, and results
7. Polish: matchmaking, ratings, anti-cheat, leaderboards, themes
