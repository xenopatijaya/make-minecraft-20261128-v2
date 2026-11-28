// Keyboard and mouse: held keys walk and jump, the pointer aims, the left button mines and the
// right builds; 1 to 5 pick a hotbar slot, F flips gravity, M mutes, P pauses and R restarts.
// One-shot presses are queued as actions and taken once by the loop.
import { HOTBAR, VIEW } from './config.js';

export function createInput(canvas) {
  const held = new Set();
  const mouse = { x: VIEW.width / 2, y: VIEW.height / 2, dig: false, place: false, onCanvas: false };
  const actions = { confirm: false, pause: false, restart: false, flip: false, mute: false };
  let slot = -1;

  function mapPointer(event) {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    mouse.x = ((event.clientX - box.left) / box.width) * VIEW.width;
    mouse.y = ((event.clientY - box.top) / box.height) * VIEW.height;
    mouse.onCanvas = mouse.x >= 0 && mouse.y >= 0 && mouse.x <= VIEW.width && mouse.y <= VIEW.height;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) {
      held.add(event.code);
      return;
    }
    if (/^Digit[1-5]$/.test(event.code)) slot = Number(event.code.slice(5)) - 1;
    if (event.code === 'KeyF') actions.flip = true;
    if (event.code === 'KeyR') actions.restart = true;
    if (event.code === 'KeyM') actions.mute = true;
    if (['KeyP', 'Escape'].includes(event.code)) actions.pause = true;
    if (['Space', 'Enter', 'NumpadEnter'].includes(event.code)) actions.confirm = true;
    held.add(event.code);
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => {
    held.clear();
    mouse.dig = false;
    mouse.place = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('pointermove', mapPointer);
  canvas.addEventListener('pointerdown', (event) => {
    mapPointer(event);
    if (event.button === 0) mouse.dig = true;
    if (event.button === 2) mouse.place = true;
    actions.confirm = true;
    canvas.setPointerCapture?.(event.pointerId);
  });
  window.addEventListener('pointerup', (event) => {
    if (event.button === 0) mouse.dig = false;
    if (event.button === 2) mouse.place = false;
  });
  window.addEventListener('pointercancel', () => {
    mouse.dig = false;
    mouse.place = false;
  });

  return {
    mouse,
    move() {
      const left = held.has('KeyA') || held.has('ArrowLeft');
      const right = held.has('KeyD') || held.has('ArrowRight');
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    jump() {
      return held.has('KeyW') || held.has('ArrowUp') || held.has('Space');
    },
    takeSlot() {
      const taken = slot;
      slot = -1;
      return taken;
    },
    takeActions() {
      const taken = { ...actions };
      actions.confirm = false;
      actions.pause = false;
      actions.restart = false;
      actions.flip = false;
      actions.mute = false;
      return taken;
    },
    selectedPoint() {
      return { x: mouse.x, y: mouse.y };
    },
    slots: HOTBAR.length,
  };
}
