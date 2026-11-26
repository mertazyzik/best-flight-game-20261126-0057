// The ring rally: eight glowing gates flown in order, then back to the runway.

import * as THREE from 'three';
import { CONFIG, RING_COUNT } from './config.js';

export function createRings(scene) {
  const group = new THREE.Group();
  group.name = 'rings';
  const meshes = CONFIG.rings.map((ring, i) => {
    const geo = new THREE.TorusGeometry(ring.r, 2.2, 10, 40);
    const mat = new THREE.MeshBasicMaterial({ color: CONFIG.colors.ringNext, transparent: true, opacity: 0.9 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(ring.x, ring.y, ring.z);
    // Face the gate at the pilot: rings stand upright, turned to the course.
    const next = CONFIG.rings[(i + 1) % RING_COUNT];
    mesh.lookAt(next.x, next.y, next.z);
    mesh.userData.index = i;
    group.add(mesh);
    // A small beacon light on top of each gate.
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(2.4, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    beacon.position.set(ring.x, ring.y + ring.r + 4, ring.z);
    group.add(beacon);
    return mesh;
  });
  scene.add(group);
  return { group, meshes, next: 0, passed: 0, done: false };
}

// Call every frame with the aircraft position. Returns 'ring' when the next
// gate is flown through, with the new count.
export function updateRings(rings, pos) {
  if (rings.done) return null;
  const ring = CONFIG.rings[rings.next];
  const dx = pos.x - ring.x;
  const dy = pos.y - ring.y;
  const dz = pos.z - ring.z;
  const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (dist < ring.r - 3) {
    const mesh = rings.meshes[rings.next];
    mesh.material.color.setHex(CONFIG.colors.ringDone);
    mesh.material.opacity = 0.45;
    rings.passed++;
    rings.next++;
    if (rings.next >= RING_COUNT) {
      rings.done = true;
      return { type: 'ring', passed: rings.passed, done: true };
    }
    rings.meshes[rings.next].material.color.setHex(CONFIG.colors.ringNext);
    return { type: 'ring', passed: rings.passed, done: false };
  }
  return null;
}

export function nextRingInfo(rings, pos) {
  if (rings.done) return { dist: 0, index: RING_COUNT };
  const ring = CONFIG.rings[rings.next];
  const dx = ring.x - pos.x;
  const dy = ring.y - pos.y;
  const dz = ring.z - pos.z;
  return { dist: Math.round(Math.sqrt(dx * dx + dy * dy + dz * dz)), index: rings.next };
}

// Pulse the next gate so the pilot can find it from anywhere.
export function updateRingPulse(rings, time) {
  if (rings.done) return;
  const mesh = rings.meshes[rings.next];
  const s = 1 + Math.sin(time * 3) * 0.05;
  mesh.scale.set(s, s, s);
}
