// The aircraft: "Merpati S-1", a coral-and-cream seaplane built from
// primitives — fuselage, high wing, floats, tail and a spinning prop.

import * as THREE from 'three';
import { CONFIG } from './config.js';

export function buildPlane() {
  const coral = new THREE.MeshLambertMaterial({ color: CONFIG.colors.planeCoral });
  const cream = new THREE.MeshLambertMaterial({ color: CONFIG.colors.planeCream });
  const dark = new THREE.MeshLambertMaterial({ color: 0x2b2f36 });
  const glass = new THREE.MeshPhongMaterial({ color: 0x9fd8e8, shininess: 120, specular: 0xffffff, transparent: true, opacity: 0.32, depthWrite: false });

  const plane = new THREE.Group();
  plane.name = 'merpati-s1';

  // Fuselage: a rounded body tapering to the tail.
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 0.7, 7.2, 12), coral);
  body.rotation.x = Math.PI / 2;
  plane.add(body);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1.5, 12, 10), coral);
  nose.position.z = -3.6;
  nose.scale.set(1, 1, 1.4);
  plane.add(nose);
  // Belly stripe in cream.
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(1.52, 0.72, 7.0, 12, 1, true, 0, Math.PI), cream);
  stripe.rotation.x = Math.PI / 2;
  stripe.rotation.z = Math.PI;
  stripe.position.y = -0.12;
  plane.add(stripe);

  // Windscreen and side windows, lit glass.
  const screen = new THREE.Mesh(new THREE.SphereGeometry(1.25, 12, 8), glass);
  screen.position.set(0, 0.75, -2.4);
  screen.scale.set(1, 0.7, 1.1);
  plane.add(screen);
  for (const s of [-1, 1]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.8), glass);
    win.position.set(s * 1.42, 0.55, -1.2);
    win.rotation.y = s * Math.PI / 2;
    plane.add(win);
  }

  // High wing with coral tips.
  const wing = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.32, 2.4), cream);
  wing.position.set(0, 1.15, -0.4);
  plane.add(wing);
  for (const s of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.34, 2.4), coral);
    tip.position.set(s * 6.4, 1.15, -0.4);
    plane.add(tip);
  }

  // Tail: horizontal stabiliser and a tall coral fin.
  const stab = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.24, 1.6), cream);
  stab.position.set(0, 0.35, 3.4);
  plane.add(stab);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.4, 1.9), coral);
  fin.position.set(0, 1.3, 3.5);
  plane.add(fin);

  // Twin floats on struts — she can land on the lagoon.
  for (const s of [-1, 1]) {
    const float = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.45, 4.6, 8), cream);
    float.rotation.x = Math.PI / 2;
    float.position.set(s * 1.7, -1.7, -0.3);
    plane.add(float);
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.1, 0.5), dark);
    strut.position.set(s * 1.7, -1.0, -0.3);
    plane.add(strut);
  }

  // Propeller: hub, spinner and two blades (the blades spin in update).
  const prop = new THREE.Group();
  prop.position.set(0, 0, -4.7);
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.0, 10), cream);
  spinner.rotation.x = -Math.PI / 2;
  prop.add(spinner);
  const blades = new THREE.Group();
  for (const a of [0, Math.PI]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.34, 3.4, 0.12), dark);
    blade.rotation.z = a;
    blades.add(blade);
  }
  prop.add(blades);
  plane.add(prop);

  // Navigation lights: red port, green starboard, white tail.
  const navLights = [];
  for (const [x, color] of [[-6.9, 0xff3b30], [6.9, 0x35d05a]]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color }));
    lamp.position.set(x, 1.15, -0.4);
    plane.add(lamp);
    navLights.push(lamp);
  }

  return { group: plane, prop: blades, navLights };
}

// Spin the prop with speed, and bank the control surfaces a touch.
export function updatePlaneVisual(plane, flight, dt) {
  plane.prop.rotation.z += dt * (6 + flight.throttle * 34);
}
