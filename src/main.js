import { buildTimeline, progressAt } from './engine/replay.js';
import { connect, roomUrl } from './net/client.js';
import {
  createClockSync, createTrack as createOpponentTrack, pushSnapshot, sampleAt, serverNow, updateClockSync,
} from './net/interpolation.js';
import { createCar, updateCar } from './scene/car.js';
import { updateChaseCamera } from './scene/chaseCamera.js';
import { generateCircuit } from './scene/circuit.js';
import { setGridSignal } from './scene/circuitDetails.js';
import { attachNameTag, disposeNameTag } from './scene/nameTag.js';
import { setupScene } from './scene/sceneSetup.js';
import { smoothTowards } from './scene/smoothing.js';
import { createSpeedEffects } from './scene/speedEffects.js';
import { createTrack, disposeMeshes } from './scene/track.js';
import { tuning } from './scene/tuning.js';
import { loadBestRun, saveRunIfBetter } from './storage/runStore.js';
import { mountCircuitHud } from './ui/circuitHud.js';
import { mountRaceStatus } from './ui/raceStatus.js';
import { leaveRoom, mountRoomEntry } from './ui/roomEntry.js';
import { getScreen } from './ui/screens.js';
import { getCurrentProgress, getRaceStartTime, mountTypingView } from './ui/typingView.js';

const params = new URLSearchParams(location.search);
const room = params.get('room');
const { scene, camera, renderer } = setupScene(document.querySelector('canvas'));
const speedEffects = createSpeedEffects(camera);
const circuitHud = mountCircuitHud();

let trackSeed;
let circuit;
let trackMesh;

let displayedProgress = 0;
let ghostProgress = 0;
let ghostTimeline;
let resetPending = false;
let previousTime;

const car = createCar();
const ghost = room === null ? createCar({ color: 0x79ddff, ghost: true }) : null;
scene.add(car);
if (ghost) scene.add(ghost);

function useCircuit(seed) {
  if (trackSeed === seed) return;
  if (trackMesh) {
    scene.remove(trackMesh);
    disposeMeshes(trackMesh);
  }

  trackSeed = seed;
  circuit = generateCircuit(seed);
  circuitHud.setCircuit(circuit.getSpacedPoints(90).map(({ x, z }) => [x, z]));
  trackMesh = createTrack(circuit);
  scene.add(trackMesh);
  resetPending = true;
}

function advanceProgress(current, target, delta) {
  const next = smoothTowards(current, target, tuning.progressRate, delta);

  // Settle exactly at the target instead of moving by smaller steps forever.
  return Math.abs(target - next) < tuning.progressEpsilon ? target : next;
}

function resetRace({ id, text }) {
  const [seed] = crypto.getRandomValues(new Uint32Array(1));
  useCircuit(seed === trackSeed ? (seed ^ 1) >>> 0 : seed);
  setGridSignal(trackMesh, 'racing');
  const bestRun = loadBestRun(id);
  ghostTimeline = bestRun?.text === text ? buildTimeline(text, bestRun.log) : [];
  ghost.visible = ghostTimeline.at(-1)?.progress === 1;
  resetPending = true;
  return ghost.visible ? bestRun : null;
}

function finishRace({ id, text }, run) {
  const saved = saveRunIfBetter(id, run);
  const bestRun = saved ? run : loadBestRun(id);
  return { saved, bestRun: bestRun?.text === text ? bestRun : null };
}

function mountMultiplayer(roomCode) {
  const lanes = [0, -1.65, 1.65, -3.30, 3.30];
  const colors = [0x56d9ff, 0xf778d0, 0x9bdd55, 0xb8a2ff, 0xffdf65];
  const roster = new Map();
  let localId;
  let localFinished = false;
  let rateLimitedProgress = null;
  let status;
  let passageId;
  let clockSync = createClockSync();
  let latestSnapshotTime = -1;
  let client;
  let leaving = false;

  // Narrow the cars so all five lanes fit inside the painted track edges.
  car.scale.x = 0.84;
  function startRace() {
    if (status === 'lobby' || status === 'finished') client.start();
  }

  const view = mountTypingView({
    onStart: startRace,
    onKey: (key) => client.key(key),
    onLocalFinish: () => {
      localFinished = true;
      view.setInputLocked(true);
      raceView.showScreen(getScreen({ mode: 'multi', status, localFinished }), performance.now());
    },
  });
  const raceView = mountRaceStatus(view.panel, {
    roomCode,
    onStart: startRace,
    onLeave: () => {
      leaving = true;
      client.close();
      leaveRoom();
    },
  });

  function updateRoster(players) {
    const present = new Set(players.map(({ id }) => id));
    for (const [id, entry] of roster) {
      if (present.has(id)) continue;
      disposeNameTag(entry.tag);
      if (entry.car) {
        scene.remove(entry.car);
        disposeMeshes(entry.car);
      }
      roster.delete(id);
    }

    const taken = new Set([...roster.values()].map(({ lane }) => lane));
    for (const { id, name } of players) {
      if (roster.has(id)) continue;
      const lane = lanes.findIndex((_, index) => !taken.has(index));
      if (lane === -1) break;
      taken.add(lane);
      const opponent = id === localId ? null : createCar({ color: colors[lane] });
      if (opponent) {
        opponent.scale.x = car.scale.x;
        scene.add(opponent);
      }
      const tag = attachNameTag(opponent ?? car, opponent ? name : `${name} (you)`);
      roster.set(id, {
        name, lane, car: opponent, tag, track: createOpponentTrack(), progress: 0, finished: false, rateLimited: false,
      });
    }
  }

  function onRoomState({ status: nextStatus, players, passage, countdownMs, trackSeed: raceSeed }) {
    const receivedAt = performance.now();
    updateRoster(players);
    if (passage && (passage.id !== passageId || (nextStatus === 'countdown' && status !== 'countdown'))) {
      if (raceSeed !== null && raceSeed !== undefined) useCircuit(raceSeed);
      passageId = passage.id;
      localFinished = false;
      rateLimitedProgress = null;
      raceView.setRateLimited(false);
      view.setPassage(passage.text);
      resetPending = true;
      clockSync = createClockSync();
      latestSnapshotTime = -1;
      for (const entry of roster.values()) {
        entry.track = createOpponentTrack();
        entry.progress = 0;
        entry.finished = false;
        entry.rateLimited = false;
      }
    }

    status = nextStatus;
    setGridSignal(trackMesh, status);
    const localDone = localFinished || rateLimitedProgress !== null;
    view.setInputLocked(status !== 'racing' || localDone);
    // The results table needs the separate, authoritative finished message.
    if (status === 'finished') return;
    if (status === 'lobby') raceView.showPlayers(players);
    else raceView.showStandings(roster.values());
    raceView.showScreen(getScreen({ mode: 'multi', status, localFinished: localDone }), receivedAt, countdownMs);
  }

  function onSnapshot({ t, players }) {
    if (status !== 'racing' || t <= latestSnapshotTime) return;
    latestSnapshotTime = t;
    updateClockSync(clockSync, performance.now(), t);
    for (const { id, progress, finished, rateLimited } of players) {
      const entry = roster.get(id);
      if (!entry) continue;
      entry.progress = progress;
      entry.finished = finished;
      entry.rateLimited = rateLimited;
      if (entry.car) pushSnapshot(entry.track, t, progress);
    }
    raceView.showStandings(roster.values());
  }

  function onRateLimited({ progress }) {
    rateLimitedProgress = progress;
    view.setInputLocked(true);
    raceView.setRateLimited(true);
    raceView.showScreen(getScreen({ mode: 'multi', status, localFinished: true }), performance.now());
  }

  function onFinished({ results }) {
    // The room can finish before another snapshot carries the final keystroke.
    const finalTime = Math.max(serverNow(clockSync, performance.now()), latestSnapshotTime + 1);
    for (const { id, progress } of results) {
      const entry = roster.get(id);
      if (entry?.car) pushSnapshot(entry.track, finalTime, progress);
    }
    raceView.showResults(results, localId);
    raceView.showScreen(getScreen({ mode: 'multi', status, localFinished }), performance.now());
  }

  const name = params.get('name')?.trim() || `Player-${Math.random().toString(36).slice(2, 6).padEnd(4, '0')}`;
  if (!roomCode) {
    raceView.showConnection('A room code is required');
  } else {
    raceView.showConnection('Connecting…');
    try {
      client = connect(roomUrl(roomCode), {
        onOpen: () => client.join(name),
        onWelcome: ({ playerId }) => { localId = playerId; },
        onRoomState,
        onSnapshot,
        onRateLimited,
        onFinished,
        onClose: ({ reason }) => {
          if (leaving) return;
          status = undefined;
          view.setInputLocked(true);
          updateRoster([]);
          raceView.showConnection('Disconnected', reason, true);
        },
      });
    } catch {
      raceView.showConnection('Invalid WebSocket URL');
    }
  }

  return {
    get rateLimitedProgress() {
      return rateLimitedProgress;
    },
    get localOffset() {
      return lanes[roster.get(localId)?.lane] ?? 0;
    },
    draw(now) {
      raceView.updateClock(now);
      const renderTime = serverNow(clockSync, now) - tuning.opponentInterpolationDelayMs;
      for (const entry of roster.values()) {
        if (entry.car) updateCar(entry.car, circuit, sampleAt(entry.track, renderTime), lanes[entry.lane]);
      }
    },
  };
}

if (room !== null) useCircuit(0);
const multiplayer = room === null ? null : mountMultiplayer(room);
if (!multiplayer) {
  mountTypingView({ onReset: resetRace, onFinish: finishRace });
  mountRoomEntry();
}

function frame(time) {
  const deltaSeconds = (time - (previousTime ?? time)) / 1000;
  previousTime = time;

  const targetProgress = multiplayer?.rateLimitedProgress ?? getCurrentProgress();
  const reset = resetPending;
  resetPending = false;

  displayedProgress = reset ? 0 : advanceProgress(displayedProgress, targetProgress, deltaSeconds);
  circuitHud.draw(displayedProgress);
  updateCar(car, circuit, displayedProgress, multiplayer?.localOffset);
  multiplayer?.draw(time);

  if (reset) ghostProgress = 0;
  if (ghost?.visible) {
    const startTime = getRaceStartTime();
    const target = startTime === null ? 0 : progressAt(ghostTimeline, time - startTime);
    if (!reset) ghostProgress = advanceProgress(ghostProgress, target, deltaSeconds);
    updateCar(ghost, circuit, ghostProgress, tuning.ghostLateralOffset);
  }

  updateChaseCamera(camera, car, reset ? Infinity : deltaSeconds);
  speedEffects.apply(displayedProgress, deltaSeconds);

  renderer.render(scene, camera);
  speedEffects.clearShake();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
