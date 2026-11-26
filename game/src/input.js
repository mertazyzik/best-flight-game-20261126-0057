// Keyboard and mouse: the stick. Arrows/WASD fly, Shift/Ctrl work the
// throttle, the mouse steers by where it points on the screen.

export function createInput() {
  const keys = new Set();
  const state = {
    keys,
    mouseX: 0, // -1 (left) .. 1 (right) from screen centre
    mouseY: 0, // -1 (top) .. 1 (bottom)
    mouseActive: false,
    pressed: new Set(), // keys pressed since last consume
  };

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    keys.add(e.code);
    state.pressed.add(e.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  window.addEventListener('mousemove', (e) => {
    state.mouseX = (e.clientX / window.innerWidth) * 2 - 1;
    state.mouseY = (e.clientY / window.innerHeight) * 2 - 1;
    state.mouseActive = true;
  });
  window.addEventListener('mousedown', () => { state.mouseActive = true; });
  return state;
}

export function consumePressed(input, code) {
  if (input.pressed.has(code)) {
    input.pressed.delete(code);
    return true;
  }
  return false;
}

// Combine keys and mouse into one stick position per frame.
export function readStick(input) {
  let pitch = 0;
  let roll = 0;
  let throttle = 0;
  if (input.keys.has('ArrowUp')) pitch += 1;
  if (input.keys.has('ArrowDown')) pitch -= 1;
  if (input.keys.has('ArrowLeft') || input.keys.has('KeyA')) roll -= 1;
  if (input.keys.has('ArrowRight') || input.keys.has('KeyD')) roll += 1;
  if (input.keys.has('ShiftLeft') || input.keys.has('ShiftRight') || input.keys.has('KeyW')) throttle += 1;
  if (input.keys.has('ControlLeft') || input.keys.has('ControlRight') || input.keys.has('KeyS')) throttle -= 1;
  // The mouse steers gently: hold the pointer off-centre to bank and pitch.
  if (input.mouseActive) {
    const dead = 0.08;
    const mx = Math.abs(input.mouseX) > dead ? input.mouseX : 0;
    const my = Math.abs(input.mouseY) > dead ? input.mouseY : 0;
    roll += mx * 0.9;
    pitch -= my * 0.7;
  }
  return {
    pitch: Math.max(-1, Math.min(1, pitch)),
    roll: Math.max(-1, Math.min(1, roll)),
    throttle: Math.max(-1, Math.min(1, throttle * 0.55)),
    brake: input.keys.has('KeyB') || input.keys.has('Space'),
  };
}
