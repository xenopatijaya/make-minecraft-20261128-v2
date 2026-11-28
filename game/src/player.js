// The runner: a small body that walks, jumps and falls through the block grid, stopped by solid
// cells on each axis in turn. Its gravity points down or up, so "falling" and "jumping" both
// follow the flip; the reach test says which cell the mouse may mine or build in.
import { PLAYER } from './config.js';

export function createPlayer(world) {
  const body = { x: 0, y: 0, vx: 0, vy: 0, onGround: false, facing: 1, walkTime: 0, gdir: 1 };

  /** Stand in column `x`, feet on the ground island, or head against the sky island when flipped. */
  function spawn(x, gdir = 1) {
    body.gdir = gdir;
    body.vx = 0;
    body.vy = 0;
    body.facing = 1;
    body.walkTime = 0;
    body.x = x + 0.5 - PLAYER.width / 2;
    body.y = gdir > 0 ? world.groundTopAt(x) - PLAYER.height - 0.01 : world.skyBottomAt(x) + 1.001;
  }

  function blocked(x, y) {
    const x0 = Math.floor(x);
    const x1 = Math.floor(x + PLAYER.width - 1e-4);
    const y0 = Math.floor(y);
    const y1 = Math.floor(y + PLAYER.height - 1e-4);
    for (let cy = y0; cy <= y1; cy += 1) for (let cx = x0; cx <= x1; cx += 1) if (world.solid(cx, cy)) return true;
    return false;
  }

  /** Advance one step: `move` is -1, 0 or 1 and `jump` is held or not. */
  function update(dt, move, jump) {
    const gdir = body.gdir;
    body.vx = move * PLAYER.speed;
    if (move !== 0) {
      body.facing = move;
      body.walkTime += dt;
    } else body.walkTime = 0;

    if (jump && body.onGround) body.vy = -PLAYER.jump * gdir;
    body.vy += PLAYER.gravity * gdir * dt;
    if (body.vy * gdir > PLAYER.terminal) body.vy = PLAYER.terminal * gdir;

    const nx = body.x + body.vx * dt;
    if (!blocked(nx, body.y)) body.x = nx;
    else body.vx = 0;

    const ny = body.y + body.vy * dt;
    body.onGround = false;
    if (!blocked(body.x, ny)) body.y = ny;
    else {
      if (body.vy * gdir > 0) {
        body.y = gdir > 0 ? Math.floor(ny + PLAYER.height) - PLAYER.height - 0.001 : Math.floor(ny) + 1.001;
        body.onGround = true;
      } else {
        body.y = gdir > 0 ? Math.floor(ny) + 1.001 : Math.ceil(ny + PLAYER.height) - PLAYER.height - 0.001;
      }
      body.vy = 0;
    }
    // A block placed or broken around the body: ease it out rather than leaving it stuck.
    if (blocked(body.x, body.y)) body.y += gdir > 0 ? -0.5 : 0.5;
  }

  /** Whether a cell is within reach of the middle of the body. */
  function reaches(cx, cy) {
    const mx = body.x + PLAYER.width / 2;
    const my = body.y + PLAYER.height / 2;
    return Math.hypot(cx + 0.5 - mx, cy + 0.5 - my) <= PLAYER.reach;
  }

  /** Whether a cell overlaps the body (never build inside yourself). */
  function overlaps(cx, cy) {
    return cx + 1 > body.x && cx < body.x + PLAYER.width && cy + 1 > body.y && cy < body.y + PLAYER.height;
  }

  return { body, spawn, update, reaches, overlaps, blocked };
}
