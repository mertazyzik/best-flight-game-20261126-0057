// The HUD: glass-panel readouts over the 3D view — altitude, speed, heading,
// throttle, fuel, integrity, the rally clock, and a live attitude ball.
// All DOM; the 3D canvas stays clean underneath.

import { readouts } from './flight.js';
import { RING_COUNT } from './config.js';

let el = {};
let attitudeCtx = null;
let compassCtx = null;
let messageTimer = null;

export function initHUD() {
  const $ = (id) => document.getElementById(id);
  el = {
    alt: $('hud-alt'), spd: $('hud-spd'), hdg: $('hud-hdg'),
    thr: $('hud-thr-fill'), thrVal: $('hud-thr-val'),
    fuel: $('hud-fuel-fill'), fuelVal: $('hud-fuel-val'),
    integ: $('hud-int-fill'), integVal: $('hud-int-val'),
    time: $('hud-time'), score: $('hud-score'),
    ringDots: $('hud-rings'), ringDist: $('hud-ring-dist'),
    msg: $('hud-message'), msgSub: $('hud-message-sub'),
    view: $('hud-view'),
    menu: $('screen-menu'), end: $('screen-end'),
    endTitle: $('end-title'), endStats: $('end-stats'),
    pause: $('screen-pause'),
    warn: $('hud-warn'),
    attitude: $('hud-attitude'), compass: $('hud-compass'),
  };
  attitudeCtx = el.attitude.getContext('2d');
  compassCtx = el.compass.getContext('2d');
  // Ring progress dots, one per gate.
  el.ringDots.innerHTML = '';
  for (let i = 0; i < RING_COUNT; i++) {
    const dot = document.createElement('span');
    dot.className = 'ring-dot';
    dot.textContent = String(i + 1);
    el.ringDots.appendChild(dot);
  }
}

function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function updateHUD(flight, rings, score, viewMode) {
  const r = readouts(flight);
  el.alt.textContent = r.altitudeFt.toLocaleString('en-US');
  el.spd.textContent = r.speedKts;
  el.hdg.textContent = String(r.headingDeg).padStart(3, '0') + '°';
  el.thr.style.width = r.throttlePct + '%';
  el.thrVal.textContent = r.throttlePct + '%';
  el.fuel.style.width = r.fuelPct + '%';
  el.fuelVal.textContent = r.fuelPct + '%';
  el.fuel.classList.toggle('low', r.fuelPct < 25);
  el.integ.style.width = r.integrityPct + '%';
  el.integVal.textContent = r.integrityPct + '%';
  el.integ.classList.toggle('low', r.integrityPct < 35);
  el.time.textContent = fmtTime(r.timeSec);
  el.score.textContent = score.toLocaleString('en-US');
  el.view.textContent = viewMode === 'cockpit' ? 'COCKPIT' : 'CHASE';

  const dots = el.ringDots.children;
  for (let i = 0; i < dots.length; i++) {
    dots[i].classList.toggle('done', i < rings.passed);
    dots[i].classList.toggle('next', i === rings.next && !rings.done);
  }
  el.ringDist.textContent = rings.done
    ? 'ALL GATES CLEAR — LAND ON THE RUNWAY'
    : `GATE ${rings.next + 1}/${RING_COUNT}`;

  // Warnings the pilot cannot miss.
  let warn = '';
  if (flight.engineOut) warn = 'ENGINE OUT — GLIDE TO THE RUNWAY OR DITCH IN THE LAGOON';
  else if (r.fuelPct < 20 && !flight.grounded) warn = 'LOW FUEL — HEAD FOR THE RUNWAY';
  else if (flight.grounded && flight.onRunway) warn = 'ON THE RUNWAY — REFUELLING';
  else if (flight.grounded) warn = 'ON THE WATER — THROTTLE UP TO TAKE OFF';
  el.warn.textContent = warn;
  el.warn.style.display = warn ? 'block' : 'none';

  drawAttitude(flight);
  drawCompass(r.headingDeg);
}

function drawAttitude(flight) {
  const ctx = attitudeCtx;
  const w = 150;
  const h = 150;
  const cx = w / 2;
  const cy = h / 2;
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 66, 0, Math.PI * 2);
  ctx.clip();
  // Sky and ground, rotated by bank and shifted by pitch.
  ctx.translate(cx, cy);
  ctx.rotate(-flight.roll);
  const pitchPx = Math.max(-50, Math.min(50, flight.pitch * 90));
  ctx.translate(0, pitchPx);
  ctx.fillStyle = '#3a6ea8';
  ctx.fillRect(-90, -140, 180, 140);
  ctx.fillStyle = '#7a5a34';
  ctx.fillRect(-90, 0, 180, 140);
  ctx.fillStyle = '#fff3e0';
  ctx.fillRect(-90, -2, 180, 4);
  ctx.restore();
  // Fixed aircraft symbol and bezel.
  ctx.strokeStyle = '#ffc857';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 66, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 26, cy);
  ctx.lineTo(cx - 8, cy);
  ctx.moveTo(cx + 8, cy);
  ctx.lineTo(cx + 26, cy);
  ctx.moveTo(cx, cy - 4);
  ctx.lineTo(cx, cy + 4);
  ctx.stroke();
  ctx.fillStyle = '#ffc857';
  ctx.beginPath();
  ctx.arc(cx, cy, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawCompass(headingDeg) {
  const ctx = compassCtx;
  const w = 360;
  const h = 40;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(11, 21, 38, 0.55)';
  ctx.fillRect(0, 0, w, h);
  const pxPerDeg = 2.2;
  const centre = w / 2;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let d = -40; d <= 40; d += 5) {
    let deg = Math.round(headingDeg + d);
    deg = ((deg % 360) + 360) % 360;
    const x = centre + d * pxPerDeg;
    const major = deg % 30 === 0;
    ctx.strokeStyle = major ? '#ffc857' : 'rgba(255, 243, 224, 0.5)';
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x, major ? 8 : 14);
    ctx.lineTo(x, 22);
    ctx.stroke();
    if (major) {
      const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[deg] || String(deg).padStart(3, '0');
      ctx.fillStyle = '#fff3e0';
      ctx.fillText(label, x, 36);
    }
  }
  // Centre caret.
  ctx.fillStyle = '#ffc857';
  ctx.beginPath();
  ctx.moveTo(centre - 7, 0);
  ctx.lineTo(centre + 7, 0);
  ctx.lineTo(centre, 8);
  ctx.closePath();
  ctx.fill();
}

export function flashMessage(text, sub = '') {
  el.msg.textContent = text;
  el.msgSub.textContent = sub;
  el.msg.parentElement.classList.add('show');
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => el.msg.parentElement.classList.remove('show'), 2400);
}

export function showMenu() {
  el.menu.classList.remove('hidden');
  el.end.classList.add('hidden');
  el.pause.classList.add('hidden');
}

export function showPause(show) {
  el.pause.classList.toggle('hidden', !show);
}

export function showEnd(title, statsLines) {
  el.endTitle.textContent = title;
  el.endStats.innerHTML = statsLines.map((s) => `<div>${s}</div>`).join('');
  el.end.classList.remove('hidden');
  el.menu.classList.add('hidden');
}

export function hideScreens() {
  el.menu.classList.add('hidden');
  el.end.classList.add('hidden');
  el.pause.classList.add('hidden');
}
