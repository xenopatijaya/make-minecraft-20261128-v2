// The camera: it trails the runner with a soft easing, looks a little further in the direction
// gravity pulls so a flip shows where you are about to land, shakes when the world turns over,
// and holds a zoom so a screenshot can frame both islands at once.
import { PLAYER, TILE, VIEW, WORLD } from './config.js';

export function createCamera() {
  const cam = { cx: 0, cy: 0, zoom: 1, shake: 0, shakeTime: 0, driftX: 0, driftY: 0 };

  function targetFor(player) {
    const body = player.body;
    return {
      x: body.x * TILE + (PLAYER.width * TILE) / 2,
      y: body.y * TILE + (PLAYER.height * TILE) / 2 + body.gdir * 34,
    };
  }

  function clampAxis(value, half, size) {
    if (size <= half * 2) return size / 2;
    return Math.max(half, Math.min(size - half, value));
  }

  /** Follow the runner for one step. */
  function update(dt, player) {
    const wanted = targetFor(player);
    const ease = 1 - Math.exp(-9 * dt);
    cam.cx += (wanted.x - cam.cx) * ease;
    cam.cy += (wanted.y - cam.cy) * ease;
    const halfX = VIEW.width / (2 * cam.zoom);
    const halfY = VIEW.height / (2 * cam.zoom);
    cam.cx = clampAxis(cam.cx, halfX, WORLD.width * TILE);
    cam.cy = clampAxis(cam.cy, halfY, WORLD.height * TILE);
    if (cam.shakeTime > 0) {
      cam.shakeTime = Math.max(0, cam.shakeTime - dt);
      const amount = cam.shake * (cam.shakeTime / 0.4);
      cam.driftX = (Math.random() - 0.5) * 2 * amount;
      cam.driftY = (Math.random() - 0.5) * 2 * amount;
    } else {
      cam.driftX = 0;
      cam.driftY = 0;
    }
  }

  /** Jump straight to the runner (a fresh run, a respawn, a staged screenshot). */
  function snap(player) {
    const wanted = targetFor(player);
    cam.cx = clampAxis(wanted.x, VIEW.width / (2 * cam.zoom), WORLD.width * TILE);
    cam.cy = clampAxis(wanted.y, VIEW.height / (2 * cam.zoom), WORLD.height * TILE);
    cam.shakeTime = 0;
    cam.driftX = 0;
    cam.driftY = 0;
  }

  function kick(amount) {
    cam.shake = amount;
    cam.shakeTime = 0.4;
  }

  return { cam, update, snap, kick };
}
