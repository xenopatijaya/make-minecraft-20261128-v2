// A headless playtest of FLIPSTEAD's rules: it drives the same simulation the browser runs, with
// no canvas and no audio, and checks the loop a player goes through — spawn, walk, mine, build,
// flip to the sky island, fall back, lose a life in the void and in an ember flow, win with six
// shards and restart. Run with `node tools/playtest.mjs`.
import { STEP, DIRT, LAVA, SHARDS, PLAYER, WORLD } from '../game/src/config.js';
import { createGame, MODE_PLAY, MODE_WON } from '../game/src/game.js';
import { createRandom } from '../game/src/random.js';

let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
}

function play(game, seconds, controls = {}) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    game.step(STEP, { move: 0, jump: false, slot: -1, dig: false, place: false, mouse: { x: 640, y: 360 }, ...controls });
  }
}

const game = createGame(createRandom(7), null);
const { run, player, world } = game;

check('starts on the title screen', run.mode === 'title');
game.startRun();
check('a run starts in play', run.mode === MODE_PLAY);
check('three lives, six shards to find', run.lives === 3 && run.shards === 0);
check('spawns above the ground island, not the sky island',
  player.body.y > 30 && player.body.y < WORLD.height,
  `y=${player.body.y.toFixed(2)} ground=${world.groundTopAt(game.spawnX)}`);

const spawnY = player.body.y;
play(game, 0.5);
check('rests on the ground', player.body.onGround && Math.abs(player.body.y - spawnY) < 0.1,
  `onGround=${player.body.onGround} dy=${(player.body.y - spawnY).toFixed(3)}`);

const startX = player.body.x;
play(game, 0.7, { move: 1 });
check('walks right', player.body.x > startX + 2, `dx=${(player.body.x - startX).toFixed(2)}`);
play(game, 1.2);
check('walking ends on solid ground', player.body.onGround);

// Mine the block under the feet and check the pack and score move.
const feetX = Math.floor(player.body.x + PLAYER.width / 2);
const feetY = Math.floor(player.body.y + PLAYER.height + 0.2);
const beforeMined = run.mined;
const dug = game.digAt(feetX, feetY);
check('mining a block counts it and drops it in the pack',
  dug !== 0 && run.mined === beforeMined + 1 && (run.pack[DIRT] ?? 0) > 0,
  `dug=${dug} mined=${run.mined} dirt=${run.pack[DIRT]}`);
check('a dug block scores', run.score > 0, `score=${run.score}`);

// Build a block back into a free cell beside the runner, supported by the ground below.
play(game, 0.6);
const placeX = feetX + 2;
const placeY = world.groundTopAt(placeX) - 1;
const placed = world.get(placeX, placeY) === 0 && game.placeAt(placeX, placeY, DIRT);
check('placing a block spends the pack and scores', placed && run.placed === 1, `placed=${run.placed} score=${run.score}`);
check('a placed block is really in the grid', world.get(placeX, placeY) === DIRT);

// Flip: gravity up, drift to the sky island's underside and land there.
play(game, 1.0);
check('flip turns gravity over', game.flip() && run.gdir === -1);
play(game, 2.6);
const ceiling = world.skyBottomAt(Math.floor(player.body.x + PLAYER.width / 2));
check('the runner lands on the sky island underside',
  player.body.gdir === -1 && player.body.onGround && Math.abs(player.body.y - (ceiling + 1)) < 0.05,
  `y=${player.body.y.toFixed(2)} expected=${ceiling + 1} onGround=${player.body.onGround}`);

// Flip back and fall home.
game.run.flipCd = 0;
game.flip();
play(game, 3.2);
check('flipping back brings the runner down to the ground island',
  run.gdir === 1 && player.body.onGround && player.body.y > 30,
  `y=${player.body.y.toFixed(2)}`);

// Mining a sun shard raises the counter.
const shard = world.state.shards[0];
const beforeShards = run.shards;
game.digAt(shard.x, shard.y);
check('a sun shard raises the shard count', run.shards === beforeShards + 1, `${run.shards}/${SHARDS}`);

// Void: stepping out of the world costs a life and respawns you.
const livesBefore = run.lives;
player.body.y = -4;
game.step(STEP, { move: 0, jump: false, slot: -1, dig: false, place: false, mouse: { x: 640, y: 360 } });
check('the void costs a life and respawns', run.lives === livesBefore - 1 && player.body.y > 30,
  `lives=${run.lives} y=${player.body.y.toFixed(2)}`);

// Ember flow: stand in lava, lose another life.
run.mercy = 0;
const lavaX = (() => {
  for (let x = 0; x < world.width; x += 1) for (let y = WORLD.height - 6; y < WORLD.height; y += 1) if (world.get(x, y) === LAVA) return { x, y };
  return null;
})();
check('the world hides ember flows', Boolean(lavaX));
if (lavaX) {
  player.body.x = lavaX.x + 0.1;
  player.body.y = lavaX.y + 0.05;
  game.step(STEP, { move: 0, jump: false, slot: -1, dig: false, place: false, mouse: { x: 640, y: 360 } });
  check('an ember flow costs a life', run.lives === livesBefore - 2, `lives=${run.lives}`);
}

// Win: collect the rest of the shards.
for (const s of world.state.shards) if (!s.taken) game.digAt(s.x, s.y);
check('six shards win the run', run.mode === MODE_WON && run.shards === SHARDS, `mode=${run.mode} shards=${run.shards}`);
check('the win adds a life bonus', run.score > 3000, `score=${run.score}`);

game.startRun();
check('a restart clears the run', run.mode === MODE_PLAY && run.shards === 0 && run.lives === 3 && run.mined === 0);
check('positions stay finite', Number.isFinite(player.body.x) && Number.isFinite(player.body.y));

console.log(failures === 0 ? '\nall playtest checks passed' : `\n${failures} playtest check(s) failed`);
process.exitCode = failures ? 1 : 0;
