// Coral Archipelago Rally — the game loop: states, camera, events, scoring.
// Wires terrain, sky, plane, flight model, rings, HUD, audio and input together.

import * as THREE from 'three';
import { CONFIG } from './config.js';
import { buildTerrain, updateLighthouse } from './terrain.js';
import { buildSky, updateSky } from './sky.js';
import { buildPlane, updatePlaneVisual } from './plane.js';
import { createFlightState, updateFlight, readouts } from './flight.js';
import { createRings, updateRings, updateRingPulse } from './rings.js';
import { createInput, readStick, consumePressed } from './input.js';
import { createAudio } from './audio.js';
import { initHUD, updateHUD, flashMessage, showMenu, showPause, showEnd, hideScreens } from './hud.js';
import { applyShot, autopilotStick } from './shots.js';

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');

const game = {
  state: 'menu', // menu | flying | paused | won | lost
  viewMode: 'chase',
  score: 0,
  autopilot: false,
  flight: createFlightState(),
  rings: null,
  plane: null,
  audio: createAudio(),
  input: createInput(),
};
window.__game = game;

let renderer;
let scene;
let camera;
let chasePos = new THREE.Vector3();
let chaseLook = new THREE.Vector3();

function setup() {
  const canvas = document.getElementById('game');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 12000);
  camera.position.set(-40, 26, 90);
  game.debug = { renderer, scene, camera };

  buildSky(scene);
  buildTerrain(scene);
  game.rings = createRings(scene);
  game.plane = buildPlane();
  scene.add(game.plane.group);

  initHUD();
  document.getElementById('fly-btn').addEventListener('click', startFlying);
  document.getElementById('again-btn').addEventListener('click', restart);
  window.addEventListener('resize', onResize);
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Enter' && game.state === 'menu') startFlying();
    if ((e.code === 'KeyR') && (game.state === 'won' || game.state === 'lost')) restart();
  });

  // Screenshot mode: skip the menu, pose the plane, hold it with autopilot.
  if (shotName && applyShot(game, shotName)) {
    hideScreens();
    game.state = 'flying';
    document.body.classList.add('shot');
    if (game.viewMode === 'cockpit') document.body.classList.add('cockpit');
  } else {
    showMenu();
  }
  window.__ready = true;
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function startFlying() {
  game.audio.unlock();
  hideScreens();
  game.state = 'flying';
  flashMessage('CORAL ARCHIPELAGO RALLY', 'Fly the gates in order, then land on the runway');
}

function restart() {
  game.flight = createFlightState();
  scene.remove(game.rings.group);
  game.rings = createRings(scene);
  game.score = 0;
  game.state = 'flying';
  game.viewMode = 'chase';
  document.body.classList.remove('cockpit');
  hideScreens();
  flashMessage('RALLY RESTARTED', 'Throttle up and lift off the runway');
}

function resetPlaneTransform() {
  const f = game.flight;
  const g = game.plane.group;
  g.position.set(f.pos.x, f.pos.y, f.pos.z);
  g.rotation.order = 'YXZ';
  g.rotation.y = -f.heading;
  g.rotation.x = f.pitch;
  g.rotation.z = -f.roll;
}

function updateCamera(dt) {
  const f = game.flight;
  const fx = Math.sin(f.heading);
  const fz = -Math.cos(f.heading);
  if (game.state === 'menu') {
    // Slow orbit around the parked seaplane on the runway.
    const t = performance.now() * 0.00012;
    const cx = CONFIG.runway.x + Math.cos(t) * 85;
    const cz = CONFIG.runway.z + Math.sin(t) * 85;
    camera.position.lerp(new THREE.Vector3(cx, 34, cz), Math.min(1, dt * 2));
    camera.lookAt(CONFIG.runway.x, 12, CONFIG.runway.z);
    return;
  }
  if (game.viewMode === 'cockpit') {
    // Over-the-shoulder cockpit view: close behind and to the side, looking
    // down the nose at the world ahead — the aircraft stays in frame and
    // the instrument panel sits along the bottom edge.
    const rx = Math.cos(f.heading);
    const rz = Math.sin(f.heading);
    camera.position.set(
      f.pos.x - fx * 7 + rx * 3.2,
      f.pos.y + 2.8,
      f.pos.z - fz * 7 + rz * 3.2,
    );
    camera.lookAt(f.pos.x + fx * 110, f.pos.y + Math.sin(f.pitch) * 50 - 4, f.pos.z + fz * 110);
    camera.rotation.z = -f.roll * 0.55;
    return;
  }
  // Chase camera: behind, above and a touch to the side, smoothed so it
  // never fights the pilot — a three-quarter view of the aircraft.
  const rx = Math.cos(f.heading);
  const rz = Math.sin(f.heading);
  const tx = f.pos.x - fx * 22 + rx * 7 + Math.sin(f.roll) * 4;
  const tz = f.pos.z - fz * 22 + rz * 7;
  const ty = f.pos.y + 7;
  chasePos.lerp(new THREE.Vector3(tx, ty, tz), Math.min(1, dt * 4.5));
  camera.position.copy(chasePos);
  chaseLook.lerp(new THREE.Vector3(f.pos.x + fx * 34, f.pos.y + 2, f.pos.z + fz * 34), Math.min(1, dt * 6));
  camera.lookAt(chaseLook);
}

function handleEvents(events) {
  for (const e of events) {
    if (e.type === 'ring') {
      game.score += 100;
      game.audio.chime();
      flashMessage(`GATE ${e.passed} CLEAR`, e.done ? 'All gates — land on the runway!' : `${8 - e.passed} gates to go`);
    } else if (e.type === 'landed-runway') {
      game.audio.thud();
      if (game.rings.done) {
        winRally();
      } else {
        game.score += 50;
        flashMessage('TOUCHDOWN', 'Refuelling — throttle up to take off again');
      }
    } else if (e.type === 'landed-water') {
      game.audio.thud();
      flashMessage('SPLASHDOWN', 'Floating — throttle up to take off again');
    } else if (e.type === 'takeoff') {
      flashMessage('AIRBORNE', 'Fly the next gate');
    } else if (e.type === 'damage') {
      game.audio.thud();
      flashMessage('HARD IMPACT', 'Airframe damaged — land on the runway to repair');
    } else if (e.type === 'fuel-empty') {
      flashMessage('FUEL EMPTY', 'Engine out — glide to the runway or ditch');
    } else if (e.type === 'refuelled') {
      flashMessage('REFUELLED', 'Engine running again');
    } else if (e.type === 'crash') {
      loseRally(e.why || 'crashed');
    } else if (e.type === 'stranded') {
      loseRally('out of fuel, adrift in the lagoon — the rescue boat is on its way');
    }
  }
}

function winRally() {
  if (game.state !== 'flying') return;
  const f = game.flight;
  const fuelBonus = Math.round(f.fuel * 2);
  const timeBonus = Math.max(0, 600 - Math.floor(f.time));
  game.score += 500 + fuelBonus + timeBonus;
  game.state = 'won';
  game.audio.win();
  showEnd('RALLY COMPLETE', [
    `Score — ${game.score.toLocaleString('en-US')} pts`,
    `Time — ${Math.floor(f.time / 60)}:${String(Math.floor(f.time % 60)).padStart(2, '0')}`,
    `Fuel left — ${Math.round(f.fuel)}%  ·  Airframe — ${Math.round(f.integrity)}%`,
    'All eight gates, then a runway landing. The Merpati flies again tomorrow.',
  ]);
}

function loseRally(why) {
  if (game.state !== 'flying') return;
  game.state = 'lost';
  game.audio.crash();
  showEnd('FLIGHT OVER', [
    why.charAt(0).toUpperCase() + why.slice(1) + '.',
    `Gates cleared — ${game.rings.passed}/8  ·  Score — ${game.score.toLocaleString('en-US')} pts`,
    'Press R or the button below to fly the rally again.',
  ]);
}

let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  const input = game.input;
  if (consumePressed(input, 'KeyC') && game.state === 'flying') {
    game.viewMode = game.viewMode === 'cockpit' ? 'chase' : 'cockpit';
    document.body.classList.toggle('cockpit', game.viewMode === 'cockpit');
  }
  if (consumePressed(input, 'KeyM')) {
    const muted = game.audio.toggleMute();
    flashMessage(muted ? 'SOUND OFF' : 'SOUND ON');
  }
  if (consumePressed(input, 'KeyP') || consumePressed(input, 'Escape')) {
    if (game.state === 'flying') {
      game.state = 'paused';
      showPause(true);
    } else if (game.state === 'paused') {
      game.state = 'flying';
      showPause(false);
    }
  }
  if (consumePressed(input, 'KeyR') && game.state === 'flying') restart();

  if (game.state === 'flying') {
    const stick = game.autopilot ? autopilotStick(game) : readStick(input);
    const events = updateFlight(game.flight, stick, dt);
    const ringEvent = updateRings(game.rings, game.flight.pos);
    if (ringEvent) events.push(ringEvent);
    handleEvents(events);
    updateHUD(game.flight, game.rings, game.score, game.viewMode);
    const r = readouts(game.flight);
    game.audio.setFlight(game.flight.throttle, game.flight.speed / CONFIG.plane.maxSpeed, !game.flight.grounded);
  }

  updateSky(dt);
  updateLighthouse(now / 1000);
  updateRingPulse(game.rings, now / 1000);
  updatePlaneVisual(game.plane, game.flight, dt);
  resetPlaneTransform();
  updateCamera(dt);
  renderer.render(scene, camera);
}

try {
  setup();
  resetPlaneTransform();
  requestAnimationFrame(loop);
} catch (err) {
  window.__error = String(err && err.stack || err);
  document.getElementById('load-error').textContent = window.__error;
  document.getElementById('load-error').style.display = 'block';
  console.error(err);
}
