// Arcade flight model: throttle, pitch, roll, coordinated turns, stall,
// terrain and water contact, fuel burn and damage. Pure numbers in, events out.

import { CONFIG } from './config.js';
import { terrainHeight } from './terrain.js';

export function createFlightState() {
  const rw = CONFIG.runway;
  return {
    // Parked on the runway, nose east, ready for the rally.
    pos: { x: -180, y: terrainHeight(-180, rw.z) + 3, z: rw.z },
    heading: Math.PI / 2, // east, down the strip
    pitch: 0,
    roll: 0,
    speed: 0,
    throttle: 0,
    fuel: CONFIG.plane.fuelCapacity,
    integrity: CONFIG.plane.integrity,
    grounded: true,
    onRunway: true,
    engineOut: false,
    vy: 0,
    time: 0,
  };
}

// input: { pitch: -1..1 (up positive), roll: -1..1 (right positive),
//          throttle: -1..1 (change per second), brake: bool }
// Returns a list of events that happened this step.
export function updateFlight(s, input, dt) {
  const p = CONFIG.plane;
  const events = [];
  s.time += dt;

  // --- throttle and speed ---
  if (!s.engineOut) {
    s.throttle = Math.max(0, Math.min(1, s.throttle + input.throttle * dt));
  } else {
    s.throttle = 0;
  }
  const targetSpeed = s.grounded ? s.throttle * 38 : p.minSpeed + s.throttle * (p.maxSpeed - p.minSpeed);
  const rate = s.grounded ? p.accel * 1.4 : p.accel;
  s.speed += Math.max(-rate * dt * 1.6, Math.min(rate * dt, targetSpeed - s.speed));
  if (input.brake) s.speed = Math.max(0, s.speed - 22 * dt);

  // --- attitude ---
  s.pitch += input.pitch * p.pitchRate * dt;
  s.roll += input.roll * p.rollRate * dt;
  if (Math.abs(input.roll) < 0.05) s.roll *= Math.max(0, 1 - 1.4 * dt); // wings level themselves
  if (Math.abs(input.pitch) < 0.05) s.pitch *= Math.max(0, 1 - 0.9 * dt);
  s.pitch = Math.max(-p.maxPitch, Math.min(p.maxPitch, s.pitch));
  s.roll = Math.max(-p.maxRoll, Math.min(p.maxRoll, s.roll));

  // --- stall: too slow and the nose drops no matter what the stick says ---
  const stalled = !s.grounded && s.speed < p.minSpeed + 3;
  if (stalled) {
    s.pitch = Math.max(-0.3, s.pitch - 0.5 * dt);
    events.push({ type: 'stall' });
  }

  // --- coordinated turn: bank rolls the heading around ---
  if (!s.grounded) {
    s.heading += s.roll * p.turnFactor * (0.4 + (s.speed / p.maxSpeed)) * dt;
  }

  // --- move ---
  const fx = Math.sin(s.heading);
  const fz = -Math.cos(s.heading);
  const horiz = Math.cos(s.pitch) * s.speed;
  s.pos.x += fx * horiz * dt;
  s.pos.z += fz * horiz * dt;
  s.vy = Math.sin(s.pitch) * s.speed - (stalled ? 6 : 0);
  s.pos.y += s.vy * dt;

  // --- soft world edge: steer home instead of flying off the map ---
  const edge = CONFIG.worldSize / 2 + 700;
  if (Math.abs(s.pos.x) > edge || Math.abs(s.pos.z) > edge) {
    const home = Math.atan2(-s.pos.x, s.pos.z); // heading back to the origin
    let diff = home - s.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    s.heading += Math.max(-0.6 * dt, Math.min(0.6 * dt, diff));
    events.push({ type: 'edge' });
  }

  // --- fuel ---
  if (!s.grounded && !s.engineOut) {
    s.fuel -= (p.fuelBurnBase + p.fuelBurnThrottle * s.throttle) * dt;
    if (s.fuel <= 0) {
      s.fuel = 0;
      s.engineOut = true;
      events.push({ type: 'fuel-empty' });
    }
  }

  // --- ground and water contact ---
  const ground = terrainHeight(s.pos.x, s.pos.z);
  const clearance = s.pos.y - ground;
  const rw = CONFIG.runway;
  const overRunway =
    Math.abs(s.pos.x - rw.x) < rw.length / 2 && Math.abs(s.pos.z - rw.z) < rw.width / 2 + 4;
  const overWater = ground < 1;

  if (clearance <= 2.2 && !s.grounded) {
    const descent = -s.vy;
    if (overRunway && descent <= p.crashVy && s.speed <= 58) {
      s.grounded = true;
      s.onRunway = true;
      s.pos.y = rw.elevation + 3;
      s.pitch = 0;
      s.roll *= 0.3;
      events.push({ type: 'landed-runway' });
    } else if (overWater && descent <= 5 && s.speed <= 40) {
      s.grounded = true;
      s.onRunway = false;
      s.pos.y = 2.6;
      s.pitch = 0;
      s.roll *= 0.3;
      events.push({ type: 'landed-water' });
    } else if (descent <= p.crashVy && s.speed <= p.crashSpeedTerrain && !overWater) {
      // A rough hillside touchdown: the airframe takes it, barely.
      s.integrity -= 25;
      s.pos.y = ground + 2.2;
      s.vy = 2;
      s.speed *= 0.55;
      s.pitch = 0.08;
      events.push({ type: 'damage', amount: 25 });
      if (s.integrity <= 0) events.push({ type: 'crash', why: 'airframe gave out after a hard impact' });
    } else {
      events.push({
        type: 'crash',
        why: overWater ? 'ditched hard in the lagoon' : 'flew into the island',
      });
    }
  }

  // --- parked on the ground: refuel and repair on the runway ---
  if (s.grounded) {
    s.pos.y = s.onRunway ? rw.elevation + 3 : 2.6;
    if (s.onRunway) {
      s.fuel = Math.min(p.fuelCapacity, s.fuel + 25 * dt);
      s.integrity = Math.min(p.integrity, s.integrity + 10 * dt);
      if (s.engineOut && s.fuel > 25) {
        s.engineOut = false;
        events.push({ type: 'refuelled' });
      }
    }
    // Take off again once there is enough speed and the nose comes up.
    if (s.speed > 26 && s.pitch > 0.05) {
      s.grounded = false;
      s.onRunway = false;
      events.push({ type: 'takeoff' });
    }
    // Out of fuel and sitting on the water: rescued, rally over.
    if (s.engineOut && !s.onRunway && s.fuel <= 0) {
      events.push({ type: 'stranded' });
    }
  }

  // Keep the numbers sane for the HUD.
  s.pos.y = Math.max(2, s.pos.y);
  return events;
}

// Readouts for the HUD, in the units pilots use.
export function readouts(s) {
  const headingDeg = ((s.heading * 180) / Math.PI % 360 + 360) % 360;
  return {
    altitudeFt: Math.max(0, Math.round((s.pos.y - CONFIG.seaLevel) * 3.28084)),
    speedKts: Math.round(s.speed * 1.94384),
    headingDeg: Math.round(headingDeg),
    throttlePct: Math.round(s.throttle * 100),
    fuelPct: Math.round((s.fuel / CONFIG.plane.fuelCapacity) * 100),
    integrityPct: Math.round(s.integrity),
    timeSec: s.time,
  };
}
