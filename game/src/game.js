// The rules of FLIPSTEAD: a run's state (shards, score, lives, which way gravity points), the
// title/play/pause/win/lost screens, mining and placing against the block grid, the flip, the
// hazards of void and ember flows, and the six-shard goal.
import {
  BLOCKS, FLIP_COOLDOWN, LAVA, LIFE_BONUS, LIVES, PLAYER, RESPAWN_MERCY, SHARD, SHARDS,
  STARTING_PACK, TILE, VIEW, WORLD,
} from './config.js';
import { createCamera } from './camera.js';
import { createParticles } from './particles.js';
import { createPlayer } from './player.js';
import { createWorld } from './world.js';

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_PAUSED = 'paused';
export const MODE_WON = 'won';
export const MODE_LOST = 'lost';

export function createGame(random, audio) {
  const world = createWorld(random);
  const player = createPlayer(world);
  const cameraRig = createCamera();
  const camera = cameraRig.cam;
  const particles = createParticles();
  const spawnX = Math.floor(world.width * 0.5);

  const run = {
    mode: MODE_TITLE,
    gdir: 1,
    shards: 0,
    score: 0,
    lives: LIVES,
    mined: 0,
    placed: 0,
    time: 0,
    slot: 0,
    pack: {},
    message: '',
    messageKind: 'info',
    messageTimer: 0,
    flipCd: 0,
    mineCd: 0,
    placeCd: 0,
    mercy: 0,
    flash: 0,
    cause: '',
    goalPulse: 0,
    gained: 0,
    gainedTimer: 0,
  };

  function toast(text, kind = 'info') {
    run.message = text;
    run.messageKind = kind;
    run.messageTimer = 2.6;
  }

  function reset() {
    world.generate();
    run.mode = MODE_TITLE;
    run.gdir = 1;
    run.shards = 0;
    run.score = 0;
    run.lives = LIVES;
    run.mined = 0;
    run.placed = 0;
    run.time = 0;
    run.slot = 0;
    run.pack = { ...STARTING_PACK };
    run.message = '';
    run.messageTimer = 0;
    run.flipCd = 0;
    run.mineCd = 0;
    run.placeCd = 0;
    run.mercy = 0;
    run.flash = 0;
    run.cause = '';
    run.goalPulse = 0;
    run.gained = 0;
    run.gainedTimer = 0;
    particles.clear();
    camera.zoom = 1;
    player.spawn(spawnX, 1);
    cameraRig.snap(player);
  }

  function startRun() {
    reset();
    run.mode = MODE_PLAY;
    cameraRig.snap(player);
    toast('SIX SUN SHARDS — SOME ONLY REACHABLE UPSIDE DOWN');
  }

  function addScore(points) {
    run.score += points;
    run.gained = points;
    run.gainedTimer = 0.9;
  }

  /** Mine the cell under the aim; returns the block mined (or 0). */
  function digAt(x, y) {
    const id = world.dig(x, y);
    if (!id) return 0;
    run.mined += 1;
    particles.digBurst(x, y, id);
    if (id === SHARD) {
      run.shards += 1;
      addScore(BLOCKS[id].points);
      particles.shardBurst(x, y);
      cameraRig.kick(6);
      run.flash = 0.25;
      audio?.shard?.();
      if (run.shards >= SHARDS) win();
      else toast(`SUN SHARD ${run.shards} OF ${SHARDS}`, 'shard');
    } else {
      const drop = BLOCKS[id].drop;
      run.pack[drop] = (run.pack[drop] ?? 0) + 1;
      addScore(BLOCKS[id].points);
      audio?.dig?.();
    }
    return id;
  }

  /** Place block `id` in an empty, supported cell; returns whether a block went down. */
  function placeAt(x, y, id, free = false) {
    if (!free) {
      if ((run.pack[id] ?? 0) <= 0) return false;
      if (!player.reaches(x, y) || player.overlaps(x, y)) return false;
    }
    if (!world.place(x, y, id)) return false;
    if (!free) run.pack[id] -= 1;
    run.placed += 1;
    addScore(BLOCKS[id].points);
    particles.placeBurst(x, y, id);
    audio?.place?.();
    return true;
  }

  function win() {
    if (run.mode === MODE_WON) return;
    run.mode = MODE_WON;
    addScore(run.lives * LIFE_BONUS);
    player.body.vx = 0;
    audio?.win?.();
  }

  function loseLife(cause) {
    if (run.mode !== MODE_PLAY || run.mercy > 0) return;
    run.lives -= 1;
    run.cause = cause;
    cameraRig.kick(10);
    run.flash = 0.4;
    audio?.hurt?.();
    if (run.lives <= 0) {
      run.mode = MODE_LOST;
      run.lives = 0;
      audio?.lose?.();
    } else {
      respawn();
      toast(`${cause} — BACK TO THE RIDGE`, 'danger');
    }
  }

  function respawn() {
    run.gdir = 1;
    run.mercy = RESPAWN_MERCY;
    player.spawn(spawnX, 1);
    cameraRig.snap(player);
  }

  /** Turn gravity over: the runner falls up to the sky island's underside. */
  function flip() {
    if (run.mode !== MODE_PLAY || run.flipCd > 0) return false;
    run.gdir *= -1;
    player.body.gdir = run.gdir;
    player.body.vy = 0;
    run.flipCd = FLIP_COOLDOWN;
    run.flash = 0.3;
    cameraRig.kick(8);
    const px = player.body.x + PLAYER.width / 2;
    const py = player.body.y + PLAYER.height / 2;
    particles.flipBurst(px, py, run.gdir);
    audio?.flip?.();
    toast(run.gdir < 0 ? 'GRAVITY FLIPPED — YOU FALL UP' : 'GRAVITY RESTORED — YOU FALL DOWN', 'flip');
    return true;
  }

  /** The cell the pointer is over, from a point in view pixels. */
  function cellAt(sx, sy) {
    const wx = camera.cx + (sx - VIEW.width / 2) / camera.zoom;
    const wy = camera.cy + (sy - VIEW.height / 2) / camera.zoom;
    return { x: Math.floor(wx / TILE), y: Math.floor(wy / TILE) };
  }

  /** True when the body touches an ember flow or has left the world. */
  function hazard() {
    const b = player.body;
    if (b.x < -0.2 || b.x + PLAYER.width > world.width + 0.2 || b.y < -1.2 || b.y > world.height + 0.4) return 'THE VOID TOOK YOU';
    const x0 = Math.floor(b.x + 0.1);
    const x1 = Math.floor(b.x + PLAYER.width - 0.1);
    const y0 = Math.floor(b.y + 0.1);
    const y1 = Math.floor(b.y + PLAYER.height - 0.1);
    for (let cy = y0; cy <= y1; cy += 1) for (let cx = x0; cx <= x1; cx += 1) {
      if (world.get(cx, cy) === LAVA) return 'THE EMBER FLOW BURNED YOU';
    }
    return '';
  }

  /** Advance the run one fixed step on `controls` (move, jump, aim, dig, place, slot). */
  function step(dt, controls) {
    if (run.flipCd > 0) run.flipCd = Math.max(0, run.flipCd - dt);
    if (run.flash > 0) run.flash = Math.max(0, run.flash - dt * 2.4);
    if (run.goalPulse > 0) run.goalPulse = Math.max(0, run.goalPulse - dt);
    if (run.gainedTimer > 0) run.gainedTimer = Math.max(0, run.gainedTimer - dt);
    if (run.messageTimer > 0) run.messageTimer = Math.max(0, run.messageTimer - dt);
    if (run.mode !== MODE_PLAY) return;

    run.time += dt;
    if (run.mercy > 0) run.mercy = Math.max(0, run.mercy - dt);
    if (controls.slot >= 0) run.slot = controls.slot;

    const wasOnGround = player.body.onGround;
    player.update(dt, controls.move ?? 0, Boolean(controls.jump));
    if (!wasOnGround && player.body.onGround && Math.abs(player.body.vy) < 1) audio?.jump?.();

    if (controls.dig) {
      run.mineCd -= dt;
      if (run.mineCd <= 0) {
        const cell = cellAt(controls.mouse.x, controls.mouse.y);
        if (player.reaches(cell.x, cell.y) && !player.overlaps(cell.x, cell.y)) {
          if (digAt(cell.x, cell.y)) run.mineCd = PLAYER.mineEvery;
          else run.mineCd = PLAYER.mineEvery * 0.6;
        }
      }
    } else run.mineCd = 0;

    if (controls.place) {
      run.placeCd -= dt;
      if (run.placeCd <= 0) {
        const cell = cellAt(controls.mouse.x, controls.mouse.y);
        if (placeAt(cell.x, cell.y, controls.slot >= 0 ? controls.slot : run.slot)) run.placeCd = PLAYER.placeEvery;
        else run.placeCd = PLAYER.placeEvery * 0.5;
      }
    } else run.placeCd = 0;

    const danger = hazard();
    if (danger) loseLife(danger);

    particles.update(dt);
    cameraRig.update(dt, player);
  }

  reset();
  return {
    run, world, player, camera, cameraRig, particles, step, reset, startRun, digAt, placeAt, flip,
    cellAt, loseLife, toast, spawnX, muted: () => audio?.isMuted?.() ?? false,
  };
}
