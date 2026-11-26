// Screenshot staging: fixed, good-looking flight poses chosen by ?shot=,
// so every screenshot is a real render of the game in a strong moment.
// The autopilot then holds the pose steady while the shot is taken.

import { CONFIG } from './config.js';
import { terrainHeight } from './terrain.js';

// name -> { flight pose, view, rings already passed, clock, score }
export const SHOTS = {
  cover: {
    view: 'chase',
    pos: { x: 250, y: 110, z: -80 },
    headingDeg: 92, pitch: 0.02, roll: 0.02, speed: 46, throttle: 0.66,
    passed: 0, time: 84, score: 0, fuel: 82,
  },
  cockpit: {
    view: 'cockpit',
    pos: { x: 300, y: 110, z: 50 },
    headingDeg: 81, pitch: 0.0, roll: 0, speed: 46, throttle: 0.7,
    passed: 0, time: 95, score: 0, fuel: 85,
  },
  landing: {
    view: 'chase',
    pos: { x: 60, y: 35, z: 1000 },
    headingDeg: 347, pitch: -0.06, roll: 0, speed: 36, throttle: 0.3,
    passed: 8, time: 318, score: 800, fuel: 34,
  },
  ring: {
    view: 'chase',
    pos: { x: -50, y: 178, z: -1250 },
    headingDeg: 310, pitch: 0.03, roll: 0.02, speed: 52, throttle: 0.78,
    passed: 3, time: 236, score: 300, fuel: 58,
  },
};

export function applyShot(game, name) {
  const shot = SHOTS[name];
  if (!shot) return false;
  const f = game.flight;
  f.pos.x = shot.pos.x;
  f.pos.y = shot.pos.y;
  f.pos.z = shot.pos.z;
  f.heading = (shot.headingDeg * Math.PI) / 180;
  f.pitch = shot.pitch;
  f.roll = shot.roll;
  f.speed = shot.speed;
  f.throttle = shot.throttle;
  f.fuel = shot.fuel;
  f.integrity = 100;
  f.time = shot.time;
  f.grounded = false;
  f.onRunway = false;
  f.engineOut = false;
  game.score = shot.score;
  game.viewMode = shot.view;
  // Rings: mark the staged ones as passed so the HUD and the world agree.
  for (let i = 0; i < shot.passed; i++) {
    const mesh = game.rings.meshes[i];
    mesh.material.color.setHex(CONFIG.colors.ringDone);
    mesh.material.opacity = 0.45;
  }
  game.rings.passed = shot.passed;
  game.rings.next = Math.min(shot.passed, CONFIG.rings.length - 1);
  game.rings.done = shot.passed >= CONFIG.rings.length;
  if (!game.rings.done) {
    game.rings.meshes[game.rings.next].material.color.setHex(CONFIG.colors.ringNext);
  }
  game.autopilot = true;
  return true;
}

// Hold straight and level towards the next gate (or down the final approach
// once the gates are done): the pose never drifts while a shot is taken.
export function autopilotStick(game) {
  const f = game.flight;
  let targetHeading = f.heading;
  let targetPitch = 0;
  if (!game.rings.done) {
    const ring = CONFIG.rings[game.rings.next];
    // Climb out straight ahead until there is room to turn: the runway
    // faces the island's rising slope, so turn only once above it — and
    // only on the way out (before the first gate), never mid-rally or on
    // the final approach, both of which pass near the strip too.
    const rw = CONFIG.runway;
    const nearStrip = Math.hypot(f.pos.x - rw.x, f.pos.z - rw.z) < 900;
    if (!f.grounded && f.pos.y < 120 && nearStrip && game.rings.passed === 0) {
      targetPitch = 0.3;
    } else {
      targetHeading = Math.atan2(ring.x - f.pos.x, -(ring.z - f.pos.z));
      // Climb to the gate's height, and never below the ground here or
      // ahead plus a safety margin — the gate itself is the altitude to fly.
      const ground = terrainHeight(f.pos.x, f.pos.z);
      const aheadX = f.pos.x + Math.sin(f.heading) * 160;
      const aheadZ = f.pos.z - Math.cos(f.heading) * 160;
      const groundAhead = terrainHeight(aheadX, aheadZ);
      const targetAlt = Math.max(ring.y, ground + 25, groundAhead + 25);
      targetPitch = Math.max(-0.15, Math.min(0.35, (targetAlt - f.pos.y) * 0.004));
    }
  } else {
    targetPitch = -0.04; // gentle descent down the final approach
  }
  let diff = targetHeading - f.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return {
    pitch: Math.max(-0.4, Math.min(0.4, (targetPitch - f.pitch) * 1.2)),
    roll: Math.max(-0.45, Math.min(0.45, diff * 1.4 - f.roll * 0.8)),
    throttle: 0,
    brake: false,
  };
}
