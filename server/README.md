# Donkeytype WebSocket server

From the repository root, set up and start the server with PowerShell.

```powershell
cd server
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

On macOS or Linux, use the same commands with `python3 -m venv .venv` and
`source .venv/bin/activate` for the virtual environment steps.

## Saving results

The server saves results only when `SUPABASE_URL` and `SUPABASE_SECRET_KEY` are set.
[Setting up accounts](../supabase/README.md) explains where to find them. Locally, put
them in `server/.env`, which Git ignores, and start the server with that file:

```powershell
uvicorn main:app --reload --port 8000 --env-file .env
```

## Tests

Run `pytest` from `server/` with the virtual environment active. Run `npm test`
from the repository root to check the JavaScript engine against the same shared
vectors.

## WebSocket protocol

Connect to `ws://127.0.0.1:8000/ws/{room_code}`. Use `new` as the room
code to have the server create a room and issue its code. Any other code must be
one the server issued, or the join is refused. A code is eight random characters, and
knowing it is what lets a player in. A room holds up to five players and is
deleted two minutes after its last player disconnects.

| Client message | Behavior |
| --- | --- |
| `{"type":"join","name":"Ada"}` | Join the lobby and receive `welcome` with your `playerId`. |
| `{"type":"join","name":"Ada","token":"..."}` | The same, for a signed-in player. The server asks Supabase whose token it is. If it's valid, each race they finish is saved to their account. If not, they race as a guest. |
| `{"type":"start"}` | Start a 3-second countdown. Any joined player can start from the lobby or start a rematch after the result. |
| `{"type":"key","key":"a"}` | Send a single printable character, `Backspace`, or `Ctrl+Backspace` for word deletion. The server timestamps it and updates the player's engine during the race. |

The server sends the following messages.

| Type | JSON fields |
| --- | --- |
| `welcome` | `{ type, playerId, roomCode }` |
| `refused` | `{ type, reason }`, sent when a room is unknown, full, or racing. The socket then closes with code `1008`. |
| `roomState` | `{ type, status, players: [{ id, name }], passage, trackSeed, countdownMs }` |
| `snapshot` | `{ type, t, players: [{ id, name, progress, finished, rateLimited, netWpm, accuracy }] }` |
| `rateLimited` | `{ type, progress }`, sent once to the affected player with their last accepted progress. |
| `finished` | `{ type, results: [{ id, name, progress, finished, rateLimited, netWpm, accuracy, finishTime }] }` |

`status` is `lobby`, `countdown`, `racing`, or `finished`. `passage` is `null`
or `{ id, text }`, and `countdownMs` is the remaining countdown in milliseconds.
`trackSeed` is `null` in the lobby and a shared unsigned 32-bit integer for the
round. A rematch gets a new seed, which changes the layout in both browsers.
During the race, snapshots arrive about every 50 ms. `t` is the server's elapsed
race time in milliseconds. The race ends when everyone finishes or is rate
limited, or after 120 seconds. Results are in finish order, with unfinished and
rate-limited attempts after ranked finishes.
`finishTime` is milliseconds since the race began, or `null` for an unfinished player.

## Keystroke rate limit

Each player starts a race with a budget of 16 keystrokes. The server refills it
at 25 keystrokes per second up to that cap. A printable key, `Backspace`, or
`Ctrl+Backspace` each spends one token. The first over-budget input ends that player's attempt.
The server freezes their progress and stats for the round and sends the
`rateLimited` notice. The player remains in the room and can race again with
a fresh budget. The server uses its own timestamps throughout.
