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

## Tests

Run `pytest` from `server/` with the virtual environment active. Run `npm test`
from the repository root to check the JavaScript engine against the same shared
vectors.

## WebSocket protocol

Connect to `ws://127.0.0.1:8000/ws/{room_code}`. A room holds up to five players
and is deleted when its last player disconnects.

| Client message | Behavior |
| --- | --- |
| `{"type":"join","name":"Ada"}` | Join the lobby and receive `welcome` with your `playerId`. |
| `{"type":"start"}` | Start a 3-second countdown. Any joined player can start from the lobby or start a rematch after the result. |
| `{"type":"key","key":"a"}` | Send a single printable character or `Backspace`. The server timestamps it and updates the player's engine during the race. |

`roomState` contains the status, joined players, passage, and remaining countdown
in milliseconds. During a race, `snapshot` carries each player's progress and
stats about every 50 ms. The race ends when everyone finishes or after 120
seconds. The `finished` message lists results in finish order, with unfinished
players last. A result's `finishTime` is milliseconds since the race began, or
`null` for an unfinished player.
