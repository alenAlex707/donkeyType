# AGENTS.md

## Project
Browser typing-race game: Monkeytype-style typing, with a 3D rally race in Three.js
where typing progress drives the car. Multiplayer comes later via a FastAPI
WebSocket server (server is the authority).

## Stack
- Vanilla JavaScript (ES modules), Vite, `three`
- No React, no react-three-fiber, no other 3D wrappers
- `@supabase/supabase-js` for sign-in and the database
- No new dependencies without asking first

## Architecture rules
1. The typing engine (`src/engine/`) and the 3D scene (`src/scene/`) are separate.
   - `src/scene/` never imports from `src/engine/`, and vice versa.
   - They communicate only through `progress` and `nitro` (numbers from 0 to 1),
     wired together in `src/main.js`. Nitro and drifting are visual only and
     never change `progress`.
2. The engine never imports Three.js.
3. Input handling is decoupled from rendering: keystroke handlers record events
   with timestamps; the render loop only reads state.
4. Only `src/account/` and `server/results_store.py` talk to Supabase, and only the
   server writes race results. Secret keys never go in the repository or the web page,
   and the game must keep working for guests.
5. Use delta time for anything time-based. Nothing may depend on frame rate.

## Code style
- The owner is learning Three.js and will read this code. Add short comments
  explaining WHY, not what.
- Small functions, one responsibility per file.
- No unused code, no speculative features, no placeholder abstractions.

## Server rules
- Python code lives in `server/`.
- Only the server creates rooms and room codes. Never open a room from a code
  that a client supplies.
- `server/passages.json` and `src/engine/passages.js` hold the same passages.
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
- Update the phase list in AGENTS.md inside the final feature commit of the
  phase, not in a separate docs commit.
- Prompts do not list commit messages. Write clear one-line messages in the
  style "feat: ...", "test: ...", "fix: ...", "docs: ...".
- After every commit, including standalone documentation changes, run
  `git push`. If it fails, stop and report the exact error. Never use --force.
- The report must list the commits made and the push result.
- When finished: stop, then report the file tree, deviations from the prompt,
  and any problems noticed.

## Mentoring and phase approval

The project owner is the technical decision-maker. The agent serves as the
owner's technical mentor and implementation agent.

### Before implementing a phase
- Explain the problem the phase solves and the underlying technical concepts.
- Discuss alternative approaches and their trade-offs.
- Explain how the proposed changes fit the existing architecture.
- Use simple analogies and examples that trace what happens step by step.
- Wait for the owner's explicit approval of the plan before implementing it.

### During implementation
- Follow the approved plan.
- Get the owner's approval before making any architectural decision outside the
  approved plan.
- Keep changes scoped to the current phase.
- Preserve the existing testing and Git workflow.

### After implementation
- Walk through the important code changes and reference the actual files and
  functions involved.
- Explain the data flow step by step.
- Explain potential edge cases and limitations.
- Suggest experiments the owner can run to understand the implementation better.

## Build phases
0-1. Scaffold + Three.js basics (done)
2. Closed-curve track, car, chase camera (timer-driven progress) (done)
3. Typing engine: passage, per-character state, backspace, WPM, accuracy (done)
4. Connect engine progress to car, smoothed speed, FOV/shake effects (done)
5. Keystroke logging, replay, ghost car (done)
6a. Multiplayer server (done)
6b. Client networking and opponent cars (done)
6c. Lobby UI, countdown, and results (done)
7. Polish: matchmaking, ratings, anti-cheat, leaderboards, themes (server keystroke rate limiting, player feedback, open-wheel visuals, F1-inspired seeded circuits, responsive race UI, visual nitro and drifting, day and evening lighting, server-issued room codes, redesigned UI, panel-free road-sign UI with a sliding passage line and a growing current word, name prompt, typo guidance and restart confirmation, the switch from Formula One to rally, optional sign-in with synced driver names, and saved multiplayer results done)
