import { createAccount } from './account/account.js';
import { supabase } from './account/supabaseClient.js';
import { syncDriverName } from './account/syncDriverName.js';
import { buildTimeline, progressAt } from './engine/replay.js';
import { connect, roomUrl } from './net/client.js';
import {
  createClockSync, createTrack as createOpponentTrack, pushSnapshot, sampleAt, serverNow, updateClockSync,
} from './net/interpolation.js';
import { createCar, updateCar } from './scene/car.js';
import { createCarEffects } from './scene/carEffects.js';
import { animateCar } from './scene/carMotion.js';
import { updateChaseCamera } from './scene/chaseCamera.js';
import { generateCircuit } from './scene/circuit.js';
import { setGridSignal } from './scene/circuitDetails.js';
import { attachNameTag, disposeNameTag } from './scene/nameTag.js';
import { daylightAt, hourOf } from './scene/daylight.js';
import { setupScene } from './scene/sceneSetup.js';
import { setLamps } from './scene/scenery.js';
import { smoothTowards, springTowards } from './scene/smoothing.js';
import { createSpeedEffects } from './scene/speedEffects.js';
import { createSpeedLines } from './scene/speedLines.js';
import { createTrack, disposeMeshes } from './scene/track.js';
import { tuning } from './scene/tuning.js';
import { loadName, saveName } from './storage/driverName.js';
import { loadBestRun, saveRunIfBetter } from './storage/runStore.js';
import { mountAccountMenu } from './ui/accountMenu.js';
import { mountCircuitHud } from './ui/circuitHud.js';
import { askForName } from './ui/namePrompt.js';
import { mountRaceHud } from './ui/raceHud.js';
import { mountRaceStatus } from './ui/raceStatus.js';
import { leaveRoom, mountRoomEntry, newRoom, showRoomInUrl } from './ui/roomEntry.js';
import { getScreen } from './ui/screens.js';
import { mountSoloResults } from './ui/soloResults.js';
import {
  getCurrentNitroCharge, getCurrentProgress, getRaceStartTime, mountTypingView,
} from './ui/typingView.js';

const params = new URLSearchParams(location.search);
const room = params.get('room');
const account = supabase && createAccount(supabase);
const { scene, camera, render, setDaylight } = setupScene(document.querySelector('canvas'));
const speedEffects = createSpeedEffects(camera);
const updateSpeedLines = createSpeedLines(camera);
const circuitHud = mountCircuitHud();
const drawRaceHud = mountRaceHud();
const soloResults = room === null ? mountSoloResults({
  onNext: () => soloView.startNewRace(),
  onRetry: () => soloView.retryRace(),
}) : null;
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');

let soloView;
let trackSeed;
let circuit;
let trackMesh;

const atGrid = { position: 0, velocity: 0 };
let playerMotion = atGrid;
let ghostMotion = atGrid;
let nitro = 0;
let celebrated = false;
let ghostTimeline;
let resetPending = false;
let previousTime;

const car = createCar();
const ghost = room === null ? createCar({ color: 0x79ddff, ghost: true }) : null;
scene.add(car);
if (ghost) scene.add(ghost);
const carEffects = createCarEffects(scene, car);

function matchLightToClock() {
  // Rebuilding the reflections takes a moment, so only relight between rounds.
  // Adding ?hour=18 to the address previews another time of day.
  const chosen = parseFloat(params.get('hour'));
  const daylight = daylightAt(Number.isFinite(chosen) ? chosen : hourOf(new Date()));
  setDaylight(daylight);
  setLamps(trackMesh, daylight.lamps);
  carEffects.setDaylight(daylight);
}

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
  matchLightToClock();
  resetPending = true;
}

function advanceMotion(motion, target, delta) {
  const next = springTowards(motion, target, tuning.progressRate, delta);

  // Settle exactly at the target instead of moving by smaller steps forever.
  const settled = Math.abs(target - next.position) < tuning.progressEpsilon &&
    Math.abs(next.velocity) < tuning.progressEpsilon;
  if (settled) return { position: target, velocity: 0 };
  // Quick deletions near the line could carry the car past either end of the lap.
  return { ...next, position: Math.min(1, Math.max(0, next.position)) };
}

function resetRace({ id, text }) {
  const [seed] = crypto.getRandomValues(new Uint32Array(1));
  useCircuit(seed === trackSeed ? (seed ^ 1) >>> 0 : seed);
  setGridSignal(trackMesh, 'racing');
  const bestRun = loadBestRun(id);
  ghostTimeline = bestRun?.text === text ? buildTimeline(text, bestRun.log) : [];
  ghost.visible = ghostTimeline.at(-1)?.progress === 1;
  soloResults.hide();
  resetPending = true;
  return ghost.visible ? bestRun : null;
}

function finishRace({ id, text }, run, accuracy) {
  const previous = loadBestRun(id);
  soloResults.show(run, accuracy, previous?.text === text ? previous : null);
  const saved = saveRunIfBetter(id, run);
  const bestRun = saved ? run : loadBestRun(id);
  return { saved, bestRun: bestRun?.text === text ? bestRun : null };
}

function mountMultiplayer(roomCode) {
  const lanes = [0, -1.65, 1.65, -3.30, 3.30];
  const colors = [0x56d9ff, 0xf778d0, 0x9bdd55, 0xb8a2ff, 0xffdf65];
  const laneFit = 0.88;
  const localColor = '#e4261f'; // Every player sees their own car in red.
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

  // Narrow the cars so all five fit side by side. Scaling the body, inside the
  // drift rotation, keeps them from skewing as they slide.
  car.userData.body.scale.x = laneFit;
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
        opponent.userData.body.scale.x = laneFit;
        scene.add(opponent);
      }
      const tag = attachNameTag(opponent ?? car, opponent ? name : `${name} (you)`);
      roster.set(id, {
        name,
        lane,
        local: id === localId,
        color: id === localId ? localColor : `#${colors[lane].toString(16).padStart(6, '0')}`,
        car: opponent,
        tag,
        track: createOpponentTrack(),
        progress: 0,
        finished: false,
        rateLimited: false,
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
    // On track your own label would cover the cars ahead, and the camera already follows you.
    const ownTag = roster.get(localId)?.tag;
    if (ownTag) ownTag.visible = status !== 'racing';
    const localDone = localFinished || rateLimitedProgress !== null;
    view.setInputLocked(status !== 'racing' || localDone);
    // The results table needs the separate, authoritative finished message.
    if (status === 'finished') return;
    if (status === 'lobby') raceView.showPlayers([...roster.values()]);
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
    raceView.showResults(results, localId, (id) => roster.get(id)?.color ?? 'transparent');
    raceView.showScreen(getScreen({ mode: 'multi', status, localFinished }), performance.now());
  }

  function joinRoom(name) {
    // Losing this only means the account keeps its older name, so it must not hold up the race.
    if (account) syncDriverName(account, { chosenHere: true }).catch(console.warn);
    // The server uses this to save results. Give up on a slow answer rather than block the room.
    const token = account && Promise.race([
      account.getAccessToken(), new Promise((resolve) => setTimeout(resolve, 3000, null)),
    ]);
    raceView.showConnection(roomCode === newRoom ? 'Creating room…' : 'Joining room…');
    try {
      client = connect(roomUrl(roomCode), {
        onOpen: async () => client.join(name, await token),
        onWelcome: ({ playerId, roomCode: issuedCode }) => {
          localId = playerId;
          raceView.setRoomCode(issuedCode);
          showRoomInUrl(issuedCode);
        },
        onRefused: ({ reason }) => {
          // The close that follows isn't a lost connection, so it must not replace the reason.
          leaving = true;
          client.close();
          raceView.showConnection('Can’t join this room', reason, true);
        },
        onRoomState,
        onSnapshot,
        onRateLimited,
        onFinished,
        onClose: () => {
          if (leaving) return;
          status = undefined;
          view.setInputLocked(true);
          updateRoster([]);
          raceView.showConnection('Disconnected', '', true);
        },
      });
    } catch {
      raceView.showConnection('Invalid WebSocket URL');
    }
  }

  const knownName = params.get('name')?.trim() || loadName();
  if (!roomCode) {
    raceView.showConnection('A room code is required');
  } else if (knownName) {
    joinRoom(knownName);
  } else {
    // Invite links carry no name, so ask before friends show up as strangers.
    view.panel.hidden = true;
    askForName((name) => {
      saveName(name);
      joinRoom(name);
    });
  }

  return {
    get rateLimitedProgress() {
      return rateLimitedProgress;
    },
    get localOffset() {
      return lanes[roster.get(localId)?.lane] ?? 0;
    },
    draw(now, delta) {
      raceView.updateClock(now);
      const renderTime = serverNow(clockSync, now) - tuning.opponentInterpolationDelayMs;
      for (const entry of roster.values()) {
        if (!entry.car) continue;
        updateCar(entry.car, circuit, sampleAt(entry.track, renderTime), lanes[entry.lane]);
        animateCar(entry.car, delta);
      }
    },
  };
}

if (room !== null) useCircuit(0);
const multiplayer = room === null ? null : mountMultiplayer(room);
if (!multiplayer) {
  soloView = mountTypingView({ onReset: resetRace, onFinish: finishRace });
  const roomEntry = mountRoomEntry();
  if (account) mountAccount(roomEntry);
}

function mountAccount(roomEntry) {
  const menu = mountAccountMenu(account);
  account.onUserChange((user) => {
    menu.setUser(user);
    if (user) syncDriverName(account, { chosenHere: false }).then(roomEntry.showName).catch(console.warn);
  });
  account.signInFailed().then((failed) => {
    if (!failed) return;
    // Clear the failed attempt from the address, or a refresh would report it again.
    history.replaceState(null, '', location.pathname);
    menu.showSignInFailed();
  });
}

function frame(time) {
  const deltaSeconds = (time - (previousTime ?? time)) / 1000;
  previousTime = time;

  const targetProgress = multiplayer?.rateLimitedProgress ?? getCurrentProgress();
  const reset = resetPending;
  resetPending = false;

  const nitroCharge = getCurrentNitroCharge(time);
  playerMotion = reset ? atGrid : advanceMotion(playerMotion, targetProgress, deltaSeconds);
  // Ease nitro in and out so the flames and the camera don't snap.
  nitro = reset ? 0 : smoothTowards(nitro, nitroCharge === 1 ? 1 : 0, tuning.nitroRate, deltaSeconds);

  circuitHud.draw(playerMotion.position);
  drawRaceHud(Math.abs(playerMotion.velocity) * tuning.displaySpeedScale, nitroCharge);
  updateCar(car, circuit, playerMotion.position, multiplayer?.localOffset);
  animateCar(car, deltaSeconds);
  multiplayer?.draw(time, deltaSeconds);

  if (reset) ghostMotion = atGrid;
  if (ghost?.visible) {
    const startTime = getRaceStartTime();
    const target = startTime === null ? 0 : progressAt(ghostTimeline, time - startTime);
    if (!reset) ghostMotion = advanceMotion(ghostMotion, target, deltaSeconds);
    updateCar(ghost, circuit, ghostMotion.position, tuning.ghostLateralOffset);
    animateCar(ghost, deltaSeconds);
  }

  const reducedMotion = motionPreference.matches;
  if (reset) {
    carEffects.clear();
    celebrated = false;
  }
  // Wait for the car itself, which trails the last keystroke, to reach the line.
  if (!celebrated && targetProgress === 1 && playerMotion.position > 0.985) {
    celebrated = true;
    if (!reducedMotion) carEffects.celebrate();
  }
  carEffects.update(deltaSeconds, nitro);
  updateSpeedLines(deltaSeconds, reducedMotion ? 0 : nitro);

  updateChaseCamera(camera, car, reset ? Infinity : deltaSeconds);
  speedEffects.apply(playerMotion.position, deltaSeconds, nitro, reducedMotion);

  render(car.position, nitro, deltaSeconds);
  speedEffects.clearShake();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
