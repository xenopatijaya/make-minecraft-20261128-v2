// The four screenshot scenes behind ?shot=cover|mining|flipped|goal. Each builds a fresh world from
// the seed and stages it with the game's own blocks, player and camera, so what the screenshot
// shows is what the game draws: a vista of both islands with the title, a mined-out cavern with
// amber and a sun shard over an ember pool, a build hanging from the sky island's underside while
// gravity is flipped, and the win screen over both islands.
import {
  AIR, AMBER, BARK, CANOPY, DIRT, LAVA, LANTERN, PLAYER, SHARD, SHARDS, STONE, TILE, VIEW,
} from './config.js';
import { MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';
import { cellNoise } from './random.js';

/** Put the runner's feet (or, flipped, head) against the solid row `row` at column `cellX`. */
function standOn(game, cellX, row, gdir) {
  const body = game.player.body;
  body.gdir = gdir;
  body.vx = 0;
  body.vy = 0;
  body.facing = gdir > 0 ? 1 : -1;
  body.onGround = true;
  body.walkTime = 0;
  body.x = cellX + 0.5 - PLAYER.width / 2;
  body.y = gdir > 0 ? row - PLAYER.height - 0.001 : row + 1.001;
  game.run.gdir = gdir;
}

/** Fill a rectangle of the grid (inclusive) with one block kind. */
function box(game, x0, y0, x1, y1, id) {
  for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) game.world.set(x, y, id);
}

/** A view-space point at the middle of a cell, for the aim bracket. */
function aimAt(game, cellX, cellY) {
  const cam = game.camera;
  return {
    x: (cellX * TILE + TILE / 2 - cam.cx) * cam.zoom + VIEW.width / 2,
    y: (cellY * TILE + TILE / 2 - cam.cy) * cam.zoom + VIEW.height / 2,
  };
}

/** Look at the middle of the gap between the islands, at a chosen zoom. */
function frameGap(game, zoom, row) {
  game.camera.zoom = zoom;
  game.camera.cx = (game.world.width * TILE) / 2;
  game.camera.cy = row * TILE;
  game.camera.shakeTime = 0;
  game.camera.driftX = 0;
  game.camera.driftY = 0;
}

/** The title cover: both islands, the runner hanging under the sky island, the title in the void. */
function stageCover(game) {
  const run = game.run;
  const world = game.world;
  const x = Math.floor(world.width * 0.5) + 18;
  const skyRow = world.skyBottomAt(x);
  run.mode = MODE_TITLE;
  game.particles.clear();

  // A sun shard still glowing in the sky island's underside.
  world.set(x + 3, skyRow, SHARD);
  // A work-in-progress bridge of stone and lanterns hanging off the island.
  for (let i = 1; i <= 9; i += 1) world.set(x - 3, skyRow + i, i % 4 === 0 ? LANTERN : STONE);
  box(game, x - 5, skyRow + 9, x - 2, skyRow + 9, BARK);
  world.set(x - 5, skyRow + 10, LANTERN);
  world.set(x - 2, skyRow + 5, BARK);
  world.set(x - 2, skyRow + 6, CANOPY);

  standOn(game, x, skyRow, -1);
  game.particles.flipBurst(x + 0.4, skyRow + 1.4, -1);
  game.particles.shardBurst(x + 3.4, skyRow + 0.4);

  frameGap(game, 0.42, 36);
  return { mouse: { x: VIEW.width / 2, y: VIEW.height / 2 }, titleOptions: { overlay: false }, best: 4820 };
}

/** The mining scene: a cavern under the ground island, amber and a sun shard in its wall. */
function stageMining(game) {
  const run = game.run;
  const world = game.world;
  const x0 = Math.floor(world.width * 0.42);
  const surf = world.groundTopAt(x0);
  run.mode = MODE_PLAY;
  game.particles.clear();

  // A shaft down from daylight, and a wide room under it.
  box(game, x0, surf - 1, x0 + 1, surf + 4, AIR);
  box(game, x0 - 10, surf + 5, x0 + 2, surf + 10, AIR);
  // Break the room's straight edges with a jagged ceiling and a few fallen slabs.
  for (let x = x0 - 10; x <= x0 + 2; x += 1) {
    if (cellNoise(x, 3, 41) > 0.62) world.set(x, surf + 5, cellNoise(x, 3, 42) > 0.5 ? STONE : DIRT);
    if (cellNoise(x, 3, 43) > 0.82) world.set(x, surf + 6, STONE);
    if (cellNoise(x, 3, 44) > 0.78) world.set(x, surf + 10, STONE);
  }
  box(game, x0 - 10, surf + 11, x0 + 2, surf + 11, STONE);
  // A pocket of ember flow sunk into the floor, left of the runner.
  box(game, x0 - 9, surf + 11, x0 - 5, surf + 12, LAVA);
  box(game, x0 - 4, surf + 11, x0 - 4, surf + 11, STONE);
  // Amber glinting in the right wall and the ceiling.
  world.set(x0 + 3, surf + 6, AMBER);
  world.set(x0 + 4, surf + 7, AMBER);
  world.set(x0 + 5, surf + 6, AMBER);
  world.set(x0 - 7, surf + 5, AMBER);
  // A sun shard in the wall, within reach.
  world.set(x0 + 3, surf + 8, SHARD);
  // A stair and a lantern the runner placed.
  world.set(x0 - 1, surf + 10, DIRT);
  world.set(x0 - 2, surf + 10, STONE);
  world.set(x0 - 2, surf + 9, STONE);
  world.set(x0 - 4, surf + 9, LANTERN);
  world.set(x0 - 5, surf + 9, STONE);

  standOn(game, x0, surf + 11, 1);
  game.camera.zoom = 1;
  game.cameraRig.snap(game.player);
  game.particles.digBurst(x0 + 3, surf + 6, AMBER);
  game.particles.digBurst(x0 - 1, surf + 10, DIRT);
  game.particles.placeBurst(x0 - 4, surf + 9, LANTERN);

  run.shards = 2;
  run.score = 3120;
  run.mined = 54;
  run.placed = 11;
  run.time = 112;
  run.lives = 3;
  run.slot = 4;
  run.pack = { [DIRT]: 18, [STONE]: 7, [BARK]: 4, [CANOPY]: 0, [LANTERN]: 1 };
  run.message = 'AMBER ORE +60';
  run.messageKind = 'info';
  run.messageTimer = 2.1;
  return { mouse: aimAt(game, x0 + 3, surf + 8), best: 4820 };
}

/** The flipped scene: standing on the sky island's underside, building a lantern bridge into the void. */
function stageFlipped(game) {
  const run = game.run;
  const world = game.world;
  const x1 = Math.floor(world.width * 0.46);
  const skyRow = world.skyBottomAt(x1);
  run.mode = MODE_PLAY;
  game.particles.clear();

  // A sun shard still grown into the island's underside, within reach of a flipped runner.
  world.set(x1 + 3, skyRow, SHARD);
  world.set(x1 - 5, skyRow, AMBER);

  // The bridge: stone and lanterns laid from the ledge out into the void.
  for (let i = 1; i <= 9; i += 1) world.set(x1 - 3, skyRow + i, i % 4 === 0 ? LANTERN : STONE);
  box(game, x1 - 7, skyRow + 9, x1 - 3, skyRow + 9, BARK);
  world.set(x1 - 7, skyRow + 10, LANTERN);
  world.set(x1 - 2, skyRow + 4, BARK);
  world.set(x1 - 2, skyRow + 5, BARK);

  // A hanging tree beside the build, roots in the sky island.
  for (let i = 1; i <= 5; i += 1) world.set(x1 + 7, skyRow - 1 + i, BARK);
  box(game, x1 + 5, skyRow + 6, x1 + 9, skyRow + 7, CANOPY);
  world.set(x1 + 6, skyRow + 8, CANOPY);
  world.set(x1 + 8, skyRow + 8, CANOPY);

  standOn(game, x1, skyRow, -1);
  game.camera.zoom = 0.8;
  game.cameraRig.snap(game.player);
  game.particles.placeBurst(x1 - 3, skyRow + 2, STONE);
  game.particles.placeBurst(x1 - 3, skyRow + 4, LANTERN);
  game.particles.flipBurst(x1 + 0.4, skyRow + 1.4, -1);

  run.shards = 3;
  run.score = 4180;
  run.mined = 49;
  run.placed = 23;
  run.time = 176;
  run.lives = 2;
  run.slot = 1;
  run.pack = { [DIRT]: 9, [STONE]: 14, [BARK]: 3, [CANOPY]: 6, [LANTERN]: 2 };
  run.message = 'GRAVITY FLIPPED — YOU FALL UP';
  run.messageKind = 'flip';
  run.messageTimer = 2.3;
  return { mouse: aimAt(game, x1 - 3, skyRow + 5), best: 4820 };
}

/** The goal scene: all six sun shards brought home, the win screen over both islands. */
function stageGoal(game) {
  const run = game.run;
  const world = game.world;
  const x = Math.floor(world.width * 0.5);
  run.mode = MODE_WON;
  run.shards = SHARDS;
  run.score = 7265;
  run.mined = 74;
  run.placed = 33;
  run.time = 268;
  run.lives = 2;
  run.gdir = 1;
  run.message = '';
  run.messageTimer = 0;
  game.particles.clear();

  // A celebratory arch of lanterns and greenery built on both sides of the ridge.
  const skyRow = world.skyBottomAt(x);
  for (let i = 1; i <= 6; i += 1) world.set(x - 7, skyRow + i, i === 6 ? LANTERN : STONE);
  for (let i = 1; i <= 3; i += 1) world.set(x + 7, skyRow + i, CANOPY);

  standOn(game, x, world.groundTopAt(x), 1);
  frameGap(game, 0.42, 38);
  game.particles.shardBurst(x + 0.4, world.groundTopAt(x) - 1.2);
  game.particles.shardBurst(x - 1.4, world.groundTopAt(x) - 1.6);
  return { mouse: { x: VIEW.width / 2, y: VIEW.height / 2 }, best: 7265 };
}

/**
 * Stage the named scene on `game` (any other name is the cover), returning the pointer position to
 * draw the aim bracket at, the best score the screen shows, and title-screen options.
 */
export function stageShot(name, game) {
  game.reset();
  if (name === 'mining') return stageMining(game);
  if (name === 'flipped') return stageFlipped(game);
  if (name === 'goal') return stageGoal(game);
  return stageCover(game);
}
