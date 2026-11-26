// Sky, sun, clouds and light: the golden-hour look the whole game sits in.

import * as THREE from 'three';
import { CONFIG } from './config.js';
import { mulberry32 } from './random.js';

let clouds = [];
let sunMesh = null;

export function buildSky(scene) {
  // Gradient dome: dusk blue overhead, warm orange at the horizon.
  const geo = new THREE.SphereGeometry(5200, 24, 16);
  const top = new THREE.Color(CONFIG.colors.skyTop);
  const horizon = new THREE.Color(CONFIG.colors.skyHorizon);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const t = Math.max(0, pos.getY(i) / 5200); // 0 at horizon, 1 at zenith
    c.copy(horizon).lerp(top, Math.pow(t, 0.65));
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const dome = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false }));
  dome.name = 'sky-dome';
  scene.add(dome);

  // Warm haze so distant islands melt into the horizon.
  scene.fog = new THREE.Fog(CONFIG.colors.fog, 900, 4800);

  // Low sun in the west, the light everything warm comes from.
  const sunLight = new THREE.DirectionalLight(0xffc98a, 2.4);
  sunLight.position.set(-2600, 700, -900);
  scene.add(sunLight);
  const ambient = new THREE.HemisphereLight(0x8fa3c7, 0x3d6b52, 1.15);
  scene.add(ambient);

  // The sun disc itself, a glowing sprite on the horizon.
  const sunCanvas = document.createElement('canvas');
  sunCanvas.width = 256;
  sunCanvas.height = 256;
  const ctx = sunCanvas.getContext('2d');
  const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 128);
  grad.addColorStop(0, 'rgba(255, 236, 180, 1)');
  grad.addColorStop(0.25, 'rgba(255, 205, 110, 0.9)');
  grad.addColorStop(0.6, 'rgba(255, 150, 80, 0.35)');
  grad.addColorStop(1, 'rgba(255, 150, 80, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const sunTex = new THREE.CanvasTexture(sunCanvas);
  sunMesh = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, fog: false, depthWrite: false }));
  sunMesh.scale.set(900, 900, 1);
  sunMesh.position.set(-4200, 420, -1500);
  scene.add(sunMesh);

  // Drifting cloud puffs: clusters of flattened white spheres, kept high
  // and offshore so they never sit in a flight path or a camera.
  const rng = mulberry32(CONFIG.seed + 33);
  const cloudMat = new THREE.MeshLambertMaterial({ color: 0xfff2df, transparent: true, opacity: 0.92 });
  clouds = [];
  for (let i = 0; i < 26; i++) {
    const puff = new THREE.Group();
    const n = 3 + Math.floor(rng() * 3);
    for (let k = 0; k < n; k++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(26 + rng() * 30, 10, 8), cloudMat);
      s.position.set((rng() - 0.5) * 110, (rng() - 0.5) * 16, (rng() - 0.5) * 60);
      s.scale.y = 0.45;
      puff.add(s);
    }
    const a = rng() * Math.PI * 2;
    const r = 1300 + rng() * 2000;
    puff.position.set(Math.cos(a) * r, 430 + rng() * 260, Math.sin(a) * r);
    puff.userData.drift = 1.5 + rng() * 2.5;
    scene.add(puff);
    clouds.push(puff);
  }
}

export function updateSky(dt) {
  for (const puff of clouds) {
    puff.position.x += puff.userData.drift * dt;
    if (puff.position.x > 3200) puff.position.x = -3200;
  }
}
