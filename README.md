# Donkeytype

Donkeytype is a typing game where every correctly typed character moves a rally car along a 3D gravel stage. Chase your personal best in solo mode or share a room link and race up to four friends on the same track.

**[Play Donkeytype](https://donkeytype-fawn.vercel.app/)**

![Rally car sliding through a gravel corner at dusk with the passage running along the bottom in large white lettering, above the typing stats and speed](docs/screenshots/solo-race.jpg)

[How to play](#how-to-play) · [How it works](#how-it-works) · [Stack and hosting](#stack-and-hosting) · [Tests](#tests)

## How to play

Type the line at the bottom of the screen. It slides under a fixed red caret as you go, and the word you are typing grows until you finish it. The numbers below it show net words per minute, accuracy, stage progress, and your speed. Stage tape unrolls along the bottom edge as you near the finish, and the line under **Nitro** fills as nitro charges. A typo advances the cursor, so you can keep typing, but every character must match the passage to finish. Correcting a typo restores progress while the original mistake still counts against accuracy. If you reach the end with typos left, the game tells you how many and outlines the first one.

### Solo and ghost runs

Start typing as soon as the page loads. After you finish, the game saves your fastest run for that passage in the current browser. Press **Enter** for a new race with a different passage. Every passage comes up once before any repeats. Press **Esc** to retry the same passage and race its ghost, which replays the timing of your saved keystrokes. Each restart also generates a new stage, so you can retry the same text on a different layout.

### Nitro, drifting, and time of day

Six seconds of typing without a mistake fires nitro. It lasts until you make a typo or pause for a second and a half. Your rally car also slides through corners and throws up dust. Both are visual, so your position always comes from what you have typed. The sky and lighting follow the clock on your device through the day, and the evening look stays until sunrise. Add `?hour=18` to the address to preview another hour, from `0` to `24`.

| Key | Action |
| --- | --- |
| Backspace | Delete one character |
| Ctrl + Backspace | Delete the previous typed word |
| Enter | Start a new solo race, or start a round from the multiplayer lobby or results. Press twice during a solo race |
| Esc | Retry the current passage in solo. Press twice during a race |

### Multiplayer

1. From the main page, enter a display name and choose **Create room**, or enter an existing room code and choose **Join room**. The server issues each code, so only people with your code or invite link can join.
2. In the lobby, choose **Copy invite link** and send it to your friends. They are asked for a name before joining, and the browser remembers it. The lobby shows everyone who has joined.
3. Choose **Start** and begin typing after the three-second countdown. Everyone gets the same passage and stage.
4. Check the results for finish order, time, net WPM, and accuracy. Choose **Race again** for a new passage and stage.

![Evening race with rally cars sliding through a corner and live standings for five drivers at the top left](docs/screenshots/multiplayer-race.jpg)

| Room lobby | Race results |
| --- | --- |
| ![Lobby showing the room code, five drivers, and the invite and start buttons](docs/screenshots/multiplayer-lobby.jpg) | ![Results table showing finish times, WPM, and accuracy for five drivers](docs/screenshots/race-results.jpg) |

## How it works

### From a keystroke to a moving car

The [typing engine](src/engine/typingEngine.js) takes a key and a timestamp and returns the next typing state. That state tracks correct characters, mistakes, timing, and a keystroke log. The [typing view](src/ui/typingView.js) reads it to update the passage and stats. [The game loop](src/main.js) reads two numbers from the typing side, progress and nitro, each from `0` to `1`. It passes them to the 3D scene. Progress places the car, and nitro only drives effects.

For example, typing 42 correct characters in a 140-character passage puts the car 30% through the stage. Deleting a correct character lowers that progress. The renderer eases the car toward the new position, so movement stays smooth between keystrokes.

### Stages and ghost replay

The [circuit generator](src/scene/circuit.js) uses a seed to lay out a closed Three.js curve with straights, chicanes, Esses, or hairpins. The same seed produces the same circuit for every player in a multiplayer round. The car follows the curve and faces the direction of travel, while the chase camera follows behind it.

The [replay module](src/engine/replay.js) turns a saved solo keystroke log into a timeline of progress. When you take another shot at that passage, the ghost reads from the timeline using your current elapsed time. That lets the same recorded run race against you on a newly generated stage.

### Accounts

Signing in with Google or GitHub is optional, and it carries your driver name to other devices. [Supabase](https://supabase.com/) handles sign-in and stores the name. The key in the web page is public, so [rules in the database](supabase/schema.sql) limit each player to their own row. When a signed-in player finishes a multiplayer race, the server saves the result to their account. Browsers can't write results, so nobody can make one up. The [privacy page](public/privacy.html) lists what is kept.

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
| Vanilla JavaScript, HTML, and CSS | Run the browser typing engine, input handling, menus, and race display. |
| [Vite](https://vite.dev/) and [npm](https://docs.npmjs.com/) | Install the frontend dependencies, run the development server, and build the static site into `dist/`. |
| [Three.js](https://threejs.org/) and WebGL | Render the stages, cars, lighting, and chase camera in the browser. |
| [Vercel](https://vercel.com/docs/frameworks/frontend/vite) | Serves the built frontend over HTTPS from the repo root. |
| [FastAPI](https://fastapi.tiangolo.com/) and [Uvicorn](https://uvicorn.dev/) | Run the Python WebSocket app and keep track of active rooms, countdowns, progress, and results. |
| [Render](https://render.com/docs/websocket) | Keeps the Python app reachable by browsers and provides its public secure WebSocket address. |
| [Supabase](https://supabase.com/) | Runs optional sign-in and stores driver names and multiplayer results. |
| [Google Fonts](https://fonts.google.com/) | Serves Overpass, a typeface based on road signs. System fonts take over if it is unreachable. |
| Browser `localStorage` | Saves your name, solo personal bests, and the keystroke logs that power their ghosts. |
| Node.js test runner and [pytest](https://docs.pytest.org/) | Run the JavaScript and Python test suites, including shared checks for typing behavior. |

### Production configuration

**Vercel** uses the Vite preset with the repository root as its root directory, `npm run build` as the build command, and `dist` as the output directory. Set `VITE_WS_URL` to the Render service's public `wss://` address before building. Use only the origin, such as `wss://example.onrender.com`. The browser adds `/ws/new` to create a room or `/ws/<room-code>` to join one. To turn on sign-in, also set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` as described in [Setting up accounts](supabase/README.md).

**Render** uses a Python web service rooted at `server/`. The build command is `pip install -r requirements.txt`. The start command uses the port Render provides.

```sh
uvicorn main:app --host 0.0.0.0 --port $PORT --workers 1
```

To save multiplayer results, also set `SUPABASE_URL` and `SUPABASE_SECRET_KEY` as described in [Setting up accounts](supabase/README.md).

One worker keeps room state in one process. Rooms are stored in memory and disappear when the service restarts. On the [free Render tier](https://render.com/docs/free), the first multiplayer join after a period of inactivity can take about a minute while the server wakes up. If the game shows **Disconnected**, give it a moment and use **Reload**. Solo play runs in the browser and is available independently.

## Tests

- Run `npm test` from the repo root for the typing engine, replay, smoothing, circuit generation, accounts, and multiplayer UI state.
- Run `python -m pytest` from `server/` with its virtual environment active for server rooms, WebSocket behavior, and keystroke limits.
- Run `npm run build` from the repo root to produce the deployable site.

Both typing engines run against the same [shared test vectors](shared/engine-vectors.json) to check that the browser and server agree on how keystrokes affect progress and stats.
