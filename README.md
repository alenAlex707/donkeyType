# Donkeytype

Donkeytype is a browser typing game where completing a passage drives a car around a 3D track. Practice solo against a replay of your best run, or race up to four other players in a shared room. The client uses vanilla JavaScript, Vite, and Three.js. Multiplayer runs on a FastAPI WebSocket server.

## Play solo

Install Node.js 24 LTS, then run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite (usually <http://localhost:5173/>) and begin typing. The game shows your words per minute, accuracy, and progress. Use `Backspace` to correct mistakes, `Enter` to retry the same passage, and `Esc` to switch passages. Once you finish a passage, your best run for that passage is saved in your browser and appears as a ghost car on retries.

## Play multiplayer locally

Install Python 3 and follow the [server setup instructions](server/README.md) to start FastAPI on port `8000`. Keep Vite running in a separate terminal.

1. Open <http://localhost:5173/?room=demo&name=Ada> in one tab and <http://localhost:5173/?room=demo&name=Lin> in another. Use the port printed by Vite if it differs. The `room` value must match across tabs. The `name` parameter is optional.
2. Press `Enter` in either tab to start the countdown, then type when the race begins.
3. Check the results after the race and press `Enter` to start a rematch.

The browser sends keystrokes to the server, which timestamps them and calculates multiplayer progress and results. The [server README](server/README.md#websocket-protocol) documents the WebSocket messages.

## Development

Run `npm test` from the repository root for the JavaScript tests. With the server's virtual environment active, run `python -m pytest` from `server/` for the Python tests. Run `npm run build` from the root to generate the production client in `dist/`.

| Path | Purpose |
| --- | --- |
| `src/main.js` | Connects typing progress, multiplayer state, and the 3D scene |
| `src/engine/` | Typing rules, scoring, and replay |
| `src/scene/` | Three.js track, cars, camera, and speed effects |
| `src/ui/` | Passage display, typing stats, and race status |
| `src/net/` | WebSocket client and opponent movement interpolation |
| `src/storage/` | Browser storage for personal bests |
| `server/` | FastAPI WebSocket server, race rooms, and Python typing engine |
| `shared/engine-vectors.json` | Test cases shared by the JavaScript and Python typing engines |
