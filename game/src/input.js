// Keyboard, mouse and multi-touch input. Menus are clickable; races use
// arrows/WASD, Space to drift, and on-screen touch buttons on small screens.

export function makeInput(canvas) {
  const keys = new Set();
  const touches = new Map();
  const clicks = [];
  let mouseX = 0, mouseY = 0;

  const toGame = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left) / rect.width * 1280,
      y: (clientY - rect.top) / rect.height * 720,
    };
  };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  canvas.addEventListener('mousemove', (e) => { const p = toGame(e.clientX, e.clientY); mouseX = p.x; mouseY = p.y; });
  canvas.addEventListener('click', (e) => { const p = toGame(e.clientX, e.clientY); clicks.push(p); });
  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) touches.set(t.identifier, toGame(t.clientX, t.clientY));
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) touches.set(t.identifier, toGame(t.clientX, t.clientY));
  }, { passive: false });
  const endTouch = (e) => { for (const t of e.changedTouches) touches.delete(t.identifier); };
  canvas.addEventListener('touchend', endTouch);
  canvas.addEventListener('touchcancel', endTouch);

  const touchButtons = [
    { id: 'left', x: 36, y: 560, w: 92, h: 92, label: '◀' },
    { id: 'right', x: 144, y: 560, w: 92, h: 92, label: '▶' },
    { id: 'drift', x: 1020, y: 560, w: 92, h: 92, label: 'DRIFT' },
    { id: 'brake', x: 1128, y: 560, w: 92, h: 92, label: 'BRAKE' },
    { id: 'gas', x: 1128, y: 452, w: 92, h: 92, label: 'GAS' },
  ];

  function touchHeld(id) {
    const b = touchButtons.find((q) => q.id === id);
    for (const p of touches.values()) {
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) return true;
    }
    return false;
  }

  return {
    keys, clicks, touchButtons,
    get mouse() { return { x: mouseX, y: mouseY }; },
    pressed(code) { return keys.has(code); },
    consumeClicks() { const c = clicks.slice(); clicks.length = 0; return c; },
    playerInput() {
      let throttle = 0, steer = 0;
      if (keys.has('ArrowUp') || keys.has('KeyW') || touchHeld('gas')) throttle = 1;
      if (keys.has('ArrowDown') || keys.has('KeyS') || touchHeld('brake')) throttle = -1;
      if (keys.has('ArrowLeft') || keys.has('KeyA') || touchHeld('left')) steer -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD') || touchHeld('right')) steer += 1;
      const handbrake = keys.has('Space') || keys.has('ShiftLeft') || touchHeld('drift');
      return { throttle, steer, handbrake };
    },
  };
}
