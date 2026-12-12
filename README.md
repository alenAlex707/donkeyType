# Donkeytype

[Play Donkeytype](https://donkeytype-fawn.vercel.app/)

Donkeytype is a browser typing game where your progress through a passage drives an open-wheel car around a 3D circuit. Each round generates a new layout with long straights, chicanes, Esses, or a hairpin. Solo runs track typing speed and accuracy, and your personal best can race alongside you as a ghost car on the current circuit.

Multiplayer lets you share a room code and race friends on the same generated circuit. Each rematch gets a new layout.

Use Ctrl+Backspace to delete the previous typed word.

The browser client is built with vanilla JavaScript, Vite, and Three.js. A FastAPI WebSocket server tracks multiplayer races and calculates results from players’ keystrokes.
