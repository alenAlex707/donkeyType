# Donkeytype

Donkeytype is a typing game where every correctly typed character moves an open-wheel car around a 3D circuit. Chase your personal best in solo mode or share a room link and race up to four friends on the same track.

**[Play Donkeytype](https://donkeytype-fawn.vercel.app/)**

![Solo race with the passage and circuit map above the track, and a translucent blue ghost car ahead of the player](docs/screenshots/solo-race.jpg)

[How to play](#how-to-play) · [How it works](#how-it-works) · [Stack and hosting](#stack-and-hosting) · [Run locally](#run-locally) · [Tests](#tests)

## How to play

Type the passage shown above the track. The dashboard displays net words per minute, accuracy, and lap progress. A typo advances the cursor, so you can keep typing, but every character must match the passage to finish. Correcting a typo restores progress while the original mistake still counts against accuracy.

### Solo and ghost laps

Start typing as soon as the page loads. After you finish, the game saves your fastest run for that passage in the current browser. Press **Enter** to try the same passage again and race its ghost, which replays the timing of your saved keystrokes. Press **Esc** for a different passage. Each solo restart also generates a new circuit, so you can retry the same text on a different layout.

| Key | Action |
| --- | --- |
| Backspace | Delete one character |
| Ctrl + Backspace | Delete the previous typed word |
| Enter | Restart the current passage in solo, or start a round from the multiplayer lobby or results |
| Esc | Load a different passage in solo |

### Multiplayer

1. From the main page, enter a display name and choose **Create room**, or enter an existing room code and choose **Join room**.
2. In the lobby, choose **Copy invite link** and send it to your friends. The lobby shows everyone who has joined.
3. Choose **Start** and begin typing after the three-second countdown. Everyone gets the same passage and circuit.
4. Check the results for finish order, time, net WPM, and accuracy. Choose **Race again** to generate another circuit for the group.

![Live multiplayer race with two cars on the circuit and progress for both drivers in the bottom standings bar](docs/screenshots/multiplayer-race.jpg)

| Room lobby | Race results |
| --- | --- |
| ![Lobby showing the room code, two drivers, and the invite and start buttons](docs/screenshots/multiplayer-lobby.jpg) | ![Results table showing both drivers' finish times, WPM, and accuracy](docs/screenshots/race-results.jpg) |

## How it works

### From a keystroke to a moving car

The [typing engine](src/engine/typingEngine.js) takes a key and a timestamp and returns the next typing state. That state tracks correct characters, mistakes, timing, and a keystroke log. The [typing view](src/ui/typingView.js) reads it to update the passage and dashboard. [The game loop](src/main.js) reads one number from the typing side, progress from `0` to `1`, and smooths it before passing it to the 3D scene.

For example, typing 42 correct characters in a 140-character passage puts the car 30% through the lap. Deleting a correct character lowers that progress. The renderer eases the car toward the new position, so movement stays smooth between keystrokes.

### Circuits and ghost replay

The [circuit generator](src/scene/circuit.js) uses a seed to lay out a closed Three.js curve with straights, chicanes, Esses, or hairpins. The same seed produces the same circuit for every player in a multiplayer round. The car follows the curve and faces the direction of travel, while the chase camera follows behind it.

The [replay module](src/engine/replay.js) turns a saved solo keystroke log into a timeline of progress. When you take another shot at that passage, the ghost reads from the timeline using your current elapsed time. That lets the same recorded run race against you on a newly generated circuit.

### Why multiplayer needs a server

```mermaid
flowchart LR
    V["Vercel<br/>Built Vite frontend"] -->|HTTPS| A["Player A browser"]
    V -->|HTTPS| B["Player B browser"]
    A <-->|WSS| R["Render<br/>FastAPI + Uvicorn"]
    B <-->|WSS| R
```

1. The browser applies your keystroke locally so your car responds immediately.
2. It sends the key over the room's WebSocket. The server timestamps it and runs its own [Python typing engine](server/engine.py) to determine your official progress and results.
3. The server broadcasts snapshots about every 50 ms during a race. The browser [interpolates](src/net/interpolation.js) between recent snapshots when drawing opponents, keeping their movement smooth when messages arrive unevenly.
4. The server ranks the finishers and sends the final results. A race has a 120-second time limit, and drivers still typing when time runs out receive a DNF.

The [server README](server/README.md) documents the exact message fields, room lifecycle, and keystroke rate limit.

## Stack and hosting

| Technology or service | Role |
| --- | --- |
| [GitHub](https://github.com/alenAlex707/donkeyType) | Hosts the source repository used for deployment. |
| Vanilla JavaScript, HTML, and CSS | Run the browser typing engine, input handling, menus, and race dashboard. |
| [Vite](https://vite.dev/) and [npm](https://docs.npmjs.com/) | Install the frontend dependencies, run the development server, and build the static site into `dist/`. |
| [Three.js](https://threejs.org/) and WebGL | Render the circuits, cars, lighting, and chase camera in the browser. |
| [Vercel](https://vercel.com/docs/frameworks/frontend/vite) | Serves the built frontend over HTTPS from the repo root. |
| [FastAPI](https://fastapi.tiangolo.com/) and [Uvicorn](https://uvicorn.dev/) | Run the Python WebSocket app and keep track of active rooms, countdowns, progress, and results. |
| [Render](https://render.com/docs/websocket) | Keeps the Python app reachable by browsers and provides its public secure WebSocket address. |
| Browser `localStorage` | Saves solo personal bests and the keystroke logs that power their ghosts. |
| Node.js test runner and [pytest](https://docs.pytest.org/) | Run the JavaScript and Python test suites, including shared checks for typing behavior. |

### Production configuration

**Vercel** uses the Vite preset with the repository root as its root directory, `npm run build` as the build command, and `dist` as the output directory. Set `VITE_WS_URL` to the Render service's public `wss://` address before building. Use only the origin, such as `wss://example.onrender.com`. The browser adds `/ws/<room-code>` when it joins a room.

**Render** uses a Python web service rooted at `server/`. The build command is `pip install -r requirements.txt`. The start command uses the port Render provides.

```sh
uvicorn main:app --host 0.0.0.0 --port $PORT --workers 1
```

One worker keeps room state in one process. Rooms are stored in memory and disappear when the service restarts. On the [free Render tier](https://render.com/docs/free), the first multiplayer join after a period of inactivity can take about a minute while the server wakes up. If the game shows **Disconnected**, give it a moment and use **Reload**. Solo play runs in the browser and is available independently.

## Run locally

### 1. Start the frontend

Use Node.js 22.12 or later. From a terminal:

```sh
git clone https://github.com/alenAlex707/donkeyType.git
cd donkeyType
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173/). You can play solo now.

### 2. Start the multiplayer server

In a second terminal, from the repository root, run the commands for your system.

**Windows PowerShell**

```powershell
Set-Location server
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000
```

**macOS or Linux**

```sh
cd server
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m uvicorn main:app --reload --port 8000
```

The frontend defaults to a WebSocket on port `8000` of the same hostname for local development. Create a room, then open its invite link in another browser window and use a different name to test multiplayer locally.

## Tests

- Run `npm test` from the repo root for the typing engine, replay, smoothing, circuit generation, and multiplayer UI state.
- Run `python -m pytest` from `server/` with its virtual environment active for server rooms, WebSocket behavior, and keystroke limits.
- Run `npm run build` from the repo root to produce the deployable site.

Both typing engines run against the same [shared test vectors](shared/engine-vectors.json) to check that the browser and server agree on how keystrokes affect progress and stats.

## Repository map

```text
src/
  engine/           Typing rules, passages, and ghost replay
  net/              WebSocket client and opponent interpolation
  scene/            Three.js cars, circuits, camera, and effects
  storage/          Browser storage for solo bests
  ui/               Typing dashboard and multiplayer screens
  main.js           Game loop and module wiring
server/             FastAPI app, room logic, and server tests
shared/             Test vectors for the JavaScript and Python engines
docs/screenshots/   Gameplay captures used in this README
```
