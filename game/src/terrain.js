// The archipelago: one analytic height function (mesh and collisions agree),
// plus every static thing standing on it — town, lighthouse, palms, volcano.

import * as THREE from 'three';
import { CONFIG } from './config.js';
import { mulberry32, hashNoise } from './random.js';

// Height in metres at world (x, z). Sea level is 0; beaches sit just above it.
export function terrainHeight(x, z) {
  let h = 0;
  for (const isl of CONFIG.islands) {
    const dx = x - isl.x;
    const dz = z - isl.z;
    const d2 = dx * dx + dz * dz;
    const r = isl.radius;
    const fall = Math.exp(-d2 / (r * r * 0.55));
    let bump = isl.peak * fall;
    // Rolling hills on top of the smooth bump.
    bump += isl.peak * isl.hill * fall * 0.5 * (hashNoise(Math.floor(x / 90), Math.floor(z / 90), CONFIG.seed) * 0.5 + 0.5);
    if (isl.crater) {
      // A volcano dips in the middle: a crater rim instead of a peak.
      const dc = Math.sqrt(d2) / r;
      bump *= 0.55 + 0.45 * Math.min(1, dc * 2.2);
      if (dc < 0.16) bump *= 0.45;
    }
    h += bump;
  }
  // The runway is a flat table with a smooth apron: the strip itself is
  // exactly its elevation, blending back to the island over 170 m, and the
  // ground around it is capped so no cliff forms.
  const rw = CONFIG.runway;
  const dx = Math.max(0, Math.abs(x - rw.x) - rw.length / 2) / 170;
  const dz = Math.max(0, Math.abs(z - rw.z) - rw.width / 2) / 170;
  const near = Math.max(0, 1 - Math.max(dx, dz));
  const flat = near * near * (3 - 2 * near);
  h = h * (1 - flat) + rw.elevation * flat;
  const cap = rw.elevation + 34 * Math.max(dx, dz);
  if (near > 0) h = Math.min(h, cap);
  return h;
}

// Colour the terrain by height: sand at the waterline, grass above, rock high.
function terrainColor(x, z, h, out) {
  if (h < 2.5) return out.setHex(CONFIG.colors.sand);
  if (h < 5) return out.setHex(CONFIG.colors.sand).lerp(new THREE.Color(CONFIG.colors.grass), (h - 2.5) / 2.5);
  if (h < 120) {
    const t = (h - 5) / 115;
    return out.setHex(CONFIG.colors.grass).lerp(new THREE.Color(CONFIG.colors.grassDark), t * 0.45);
  }
  return out.setHex(CONFIG.colors.grassDark).lerp(new THREE.Color(CONFIG.colors.rock), Math.min(1, (h - 120) / 140));
}

export function buildTerrain(scene) {
  const group = new THREE.Group();
  const size = CONFIG.worldSize;
  const seg = 190;

  // Heightfield mesh, vertex-coloured, one draw call for all islands.
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = terrainHeight(x, z);
    pos.setY(i, h);
    terrainColor(x, z, h, c);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const land = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  land.name = 'terrain';
  group.add(land);

  // The sea: a big flat sheet just under the beaches, slightly transparent.
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(size * 2.4, size * 2.4),
    new THREE.MeshPhongMaterial({
      color: CONFIG.colors.sea, specular: 0xffd9a0, shininess: 90,
      transparent: true, opacity: 0.94,
    }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = CONFIG.seaLevel + 0.4;
  sea.name = 'sea';
  group.add(sea);

  // Foam rings where each island meets the water.
  const foamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 });
  for (const isl of CONFIG.islands) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(isl.radius * 0.82, isl.radius * 0.98, 48), foamMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(isl.x, CONFIG.seaLevel + 0.6, isl.z);
    group.add(ring);
  }

  buildRunway(group);
  buildTown(group);
  buildLighthouse(group);
  buildPalms(group);
  buildVolcanoSmoke(group);

  scene.add(group);
  return group;
}

function buildRunway(group) {
  const rw = CONFIG.runway;
  const y = rw.elevation + 0.3;
  const strip = new THREE.Mesh(
    new THREE.BoxGeometry(rw.length, 1.2, rw.width),
    new THREE.MeshLambertMaterial({ color: 0x3d434e }),
  );
  strip.position.set(rw.x, y, rw.z);
  strip.name = 'runway';
  group.add(strip);

  // Centreline dashes, threshold bars and edge lines, just above the asphalt.
  const paint = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const s of [-1, 1]) {
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(rw.length - 30, 2.5), paint);
    edge.rotation.x = -Math.PI / 2;
    edge.position.set(rw.x, y + 0.7, rw.z + s * (rw.width / 2 - 4));
    group.add(edge);
  }
  for (let dx = -rw.length / 2 + 40; dx < rw.length / 2 - 20; dx += 60) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(28, 3), paint);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(rw.x + dx, y + 0.7, rw.z);
    group.add(dash);
  }
  for (const s of [-1, 1]) {
    for (let k = -2; k <= 2; k++) {
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(8, 22), paint);
      bar.rotation.x = -Math.PI / 2;
      bar.position.set(rw.x + s * (rw.length / 2 - 22), y + 0.7, rw.z + k * 9);
      group.add(bar);
    }
  }
  // Edge lights: small amber posts along both sides.
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xffc857 });
  for (let dx = -rw.length / 2 + 20; dx <= rw.length / 2 - 20; dx += 56) {
    for (const s of [-1, 1]) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(1.6, 8, 6), lightMat);
      lamp.position.set(rw.x + dx, y + 1.6, rw.z + s * (rw.width / 2 - 2));
      group.add(lamp);
    }
  }
}

function buildTown(group) {
  const rng = mulberry32(CONFIG.seed + 7);
  const t = CONFIG.town;
  const wallColors = [0xfff3e0, 0xffd9a0, 0xffb38a, 0xffe8c9, 0xf7ede2];
  const roofColors = [0xc65d3b, 0x8a4b2d, 0xd9825f, 0x6b4a3a];
  for (let i = 0; i < t.count; i++) {
    const x = t.x + (rng() - 0.5) * t.spread;
    const z = t.z + (rng() - 0.5) * t.spread * 0.8;
    const h = terrainHeight(x, z);
    if (h < 4) continue; // keep houses out of the surf
    const w = 12 + rng() * 14;
    const d = 12 + rng() * 14;
    const ht = 9 + rng() * 14;
    const house = new THREE.Group();
    const walls = new THREE.Mesh(
      new THREE.BoxGeometry(w, ht, d),
      new THREE.MeshLambertMaterial({ color: wallColors[Math.floor(rng() * wallColors.length)] }),
    );
    walls.position.y = ht / 2;
    house.add(walls);
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(w, d) * 0.75, 5 + rng() * 3, 4),
      new THREE.MeshLambertMaterial({ color: roofColors[Math.floor(rng() * roofColors.length)] }),
    );
    roof.position.y = ht + 2.5;
    roof.rotation.y = Math.PI / 4;
    house.add(roof);
    // Warm lit windows: tiny emissive panes on the seaward face.
    const win = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 2.8),
      new THREE.MeshBasicMaterial({ color: 0xffd27a }),
    );
    win.position.set(0, ht * 0.55, d / 2 + 0.1);
    house.add(win);
    house.position.set(x, h - 0.5, z);
    house.rotation.y = rng() * Math.PI;
    group.add(house);
  }
  // The town church: white walls, a spire, the tallest thing on the shore.
  const cx = t.x - 40;
  const cz = t.z - 60;
  const ch = terrainHeight(cx, cz);
  const church = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(22, 18, 30), new THREE.MeshLambertMaterial({ color: 0xfff8ee }));
  body.position.y = 9;
  church.add(body);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(7, 22, 4), new THREE.MeshLambertMaterial({ color: 0xc65d3b }));
  spire.position.set(0, 29, -8);
  spire.rotation.y = Math.PI / 4;
  church.add(spire);
  church.position.set(cx, ch - 0.5, cz);
  group.add(church);
}

let lighthouseBeam = null;
export function buildLighthouse(group) {
  const l = CONFIG.lighthouse;
  const h = terrainHeight(l.x, l.z);
  const tower = new THREE.Group();
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(7, 10, 42, 12),
    new THREE.MeshLambertMaterial({ color: 0xfff3e0 }),
  );
  shaft.position.y = 21;
  tower.add(shaft);
  // Red bands around the tower.
  for (const by of [12, 30]) {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(7.6, 8.6, 5, 12),
      new THREE.MeshLambertMaterial({ color: 0xd94f3d }),
    );
    band.position.y = by;
    tower.add(band);
  }
  const lampRoom = new THREE.Mesh(
    new THREE.CylinderGeometry(6, 6, 7, 12),
    new THREE.MeshLambertMaterial({ color: 0x2b2f36 }),
  );
  lampRoom.position.y = 45;
  tower.add(lampRoom);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(3.4, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffe9a8 }));
  lamp.position.y = 45;
  tower.add(lamp);
  // A translucent beam cone that sweeps the sea (animated in main.js).
  lighthouseBeam = new THREE.Mesh(
    new THREE.ConeGeometry(9, 260, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }),
  );
  lighthouseBeam.rotation.z = Math.PI / 2;
  lighthouseBeam.position.set(130, 45, 0);
  tower.add(lighthouseBeam);
  tower.position.set(l.x, h - 0.5, l.z);
  group.add(tower);
}

export function updateLighthouse(time) {
  if (lighthouseBeam) lighthouseBeam.rotation.y = time * 0.35;
}

function buildPalms(group) {
  const rng = mulberry32(CONFIG.seed + 21);
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x8a6b4a });
  const frondMat = new THREE.MeshLambertMaterial({ color: 0x2f9e5f, side: THREE.DoubleSide });
  let placed = 0;
  let guard = 0;
  while (placed < 70 && guard++ < 900) {
    const isl = CONFIG.islands[Math.floor(rng() * 3)]; // palms on the three green islands
    const a = rng() * Math.PI * 2;
    const r = isl.radius * (0.55 + rng() * 0.35);
    const x = isl.x + Math.cos(a) * r;
    const z = isl.z + Math.sin(a) * r;
    const h = terrainHeight(x, z);
    if (h < 3 || h > 60) continue;
    const palm = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.5, 13, 6), trunkMat);
    trunk.position.y = 6.5;
    trunk.rotation.z = (rng() - 0.5) * 0.25;
    palm.add(trunk);
    for (let f = 0; f < 6; f++) {
      const frond = new THREE.Mesh(new THREE.ConeGeometry(2.2, 11, 4), frondMat);
      frond.position.y = 13.5;
      frond.rotation.z = Math.PI / 2.4;
      frond.rotation.y = (f / 6) * Math.PI * 2;
      frond.translateY(2.5);
      palm.add(frond);
    }
    palm.position.set(x, h - 0.5, z);
    palm.rotation.y = rng() * Math.PI * 2;
    group.add(palm);
    placed++;
  }
}

function buildVolcanoSmoke(group) {
  // A dark plume column above the volcano crater, made of stacked puffs.
  const v = CONFIG.islands.find((i) => i.crater);
  const smokeMat = new THREE.MeshLambertMaterial({ color: 0x5a5348, transparent: true, opacity: 0.55 });
  for (let i = 0; i < 6; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(16 + i * 5, 10, 8), smokeMat);
    puff.position.set(v.x + i * 6, v.peak + 18 + i * 16, v.z - i * 4);
    puff.scale.y = 0.7;
    group.add(puff);
  }
  // Lava glow in the crater.
  const lava = new THREE.Mesh(
    new THREE.CircleGeometry(26, 20),
    new THREE.MeshBasicMaterial({ color: 0xff5a1f }),
  );
  lava.rotation.x = -Math.PI / 2;
  lava.position.set(v.x, v.peak * 0.62, v.z);
  group.add(lava);
}
