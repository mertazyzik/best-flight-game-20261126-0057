// Coral Archipelago Rally — tuning, world layout and the ring course.
// One file, one job: every number the rest of the game agrees on lives here.

export const CONFIG = {
  seed: 20261126,
  worldSize: 6000, // playable square, metres; origin is the main island
  seaLevel: 0,
  gravity: 9.8,

  // --- aircraft ("Merpati S-1" seaplane, arcade flight model) ---
  plane: {
    minSpeed: 20, // m/s — below this the wing stalls and the nose drops
    maxSpeed: 74, // m/s at full throttle, level flight
    cruiseSpeed: 46,
    accel: 9, // m/s^2 towards the throttle's target speed
    pitchRate: 0.85, // rad/s at full stick
    rollRate: 1.9, // rad/s at full stick
    maxPitch: 0.55, // rad, climb/descent clamp
    maxRoll: 1.1, // rad
    turnFactor: 0.55, // heading rate per radian of bank, scaled by speed
    fuelCapacity: 100,
    fuelBurnBase: 0.08, // per second
    fuelBurnThrottle: 0.42, // per second at full throttle
    integrity: 100,
    hardLandingVy: 6, // m/s descent that damages the airframe
    crashVy: 9, // m/s descent that ends the flight
    crashSpeedTerrain: 34, // m/s into terrain that ends the flight
  },

  // --- islands: gaussian bumps the terrain height function sums ---
  // peak is the height in metres; the town and runway sit on the main island.
  islands: [
    { name: 'merpati', x: 0, z: 0, radius: 950, peak: 105, hill: 0.35 },
    { name: 'volcano', x: -1550, z: -1450, radius: 620, peak: 265, hill: 0.5, crater: true },
    { name: 'palm', x: 1450, z: -950, radius: 470, peak: 48, hill: 0.25 },
    { name: 'rock-north', x: 1900, z: 950, radius: 260, peak: 64, hill: 0.6 },
    { name: 'rock-south', x: -950, z: 1650, radius: 310, peak: 72, hill: 0.55 },
    { name: 'rock-east', x: 700, z: 1900, radius: 210, peak: 42, hill: 0.5 },
  ],

  // --- runway: flat strip on the main island's south beach, facing the sea ---
  runway: {
    x: 0, z: 780, // centre
    length: 560, width: 48, // along x
    elevation: 4,
    headingDeg: 90, // east-west, land heading west (270) or east (90)
  },

  // --- town on the main island, south shore near the runway ---
  town: { x: -260, z: 330, count: 42, spread: 260 },
  lighthouse: { x: 620, z: 640 },

  // --- ring rally: 8 gates around the archipelago, flown in order ---
  // The course stays over water and low ground: east over the lagoon, up
  // past Palm Island, across the north sea, around the volcano, back down
  // the west coast and home to the beach strip from the south.
  rings: [
    { x: 950, z: -50, y: 100, r: 26 },
    { x: 1450, z: -950, y: 130, r: 26 },
    { x: 1450, z: -1450, y: 150, r: 26 },
    { x: -350, z: -1500, y: 175, r: 26 },
    { x: -1550, z: -1150, y: 240, r: 26 },
    { x: -1250, z: 650, y: 130, r: 26 },
    { x: -650, z: 1450, y: 110, r: 26 },
    { x: 500, z: 1150, y: 90, r: 26 },
  ],

  // --- golden-hour palette ---
  colors: {
    skyTop: 0x2e4a7a,
    skyHorizon: 0xff9a56,
    sun: 0xffd27a,
    fog: 0xf7b267,
    sea: 0x1d6f8f,
    seaDeep: 0x155a75,
    sand: 0xf2d8a7,
    grass: 0x57a773,
    grassDark: 0x2f7d4f,
    rock: 0x8a7d6b,
    planeCoral: 0xff6b4a,
    planeCream: 0xfff3e0,
    ringNext: 0xffc857,
    ringDone: 0x57d98a,
    runway: 0x2b2f36,
  },
};

// Ring order is the course order; the rally ends back at the runway.
export const RING_COUNT = CONFIG.rings.length;
