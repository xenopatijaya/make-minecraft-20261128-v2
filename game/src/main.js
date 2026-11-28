// Boot and the one loop: input is read every frame, the run advances in fixed 1/60 s steps and the
// renderer paints the world, the overlay and the aim bracket. Title, play, paused, won and lost.
//
// ?seed=N fixes the world. ?shot=cover|mining|flipped|goal (with &seed=N) stages that scene instead
// of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createAudio } from './audio.js';
import { createGame, MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';
import { drawScreen } from './hud.js';
import { createInput } from './input.js';
import { createRandom } from './random.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const audio = createAudio();
const game = createGame(createRandom(seed), audio);
const renderer = createRenderer(canvas);
// Handy for the maker's own checks and for the screenshot tooling.
window.__flipstead = game;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function keepBest(score) {
  if (score <= readBest()) return;
  try {
    window.localStorage.setItem(BEST_KEY, String(Math.floor(score)));
  } catch {
    // Private mode or blocked storage: the best then lasts this visit only.
  }
}

/** Draw the world, then the overlay for the current mode. */
function paint(best, pulse, titleOptions, aim) {
  renderer.drawWorldFrame(game);
  if (game.run.mode === MODE_PLAY && aim) renderer.drawAim(game, aim);
  drawScreen(ctx, game, best, pulse, titleOptions);
}

function runShot(name) {
  const staged = stageShot(name, game);
  const best = staged.best ?? 0;
  let painted = 0;
  function frame() {
    paint(best, 0.4, staged.titleOptions, staged.mouse);
    painted += 1;
    if (painted < 2) requestAnimationFrame(frame);
    else window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}

function runGame() {
  const input = createInput(canvas);
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let clock = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    clock += MAX_FRAME;
    const actions = input.takeActions();
    const { run } = game;

    if (actions.mute) audio.toggleMute();
    if (actions.flip) game.flip();
    if (actions.restart && run.mode !== MODE_TITLE) {
      game.startRun();
      input.mouse.dig = false;
      input.mouse.place = false;
    } else if (actions.pause) {
      if (run.mode === MODE_PLAY) run.mode = MODE_PAUSED;
      else if (run.mode === MODE_PAUSED) run.mode = MODE_PLAY;
    }
    if (actions.confirm && (run.mode === MODE_TITLE || run.mode === MODE_WON || run.mode === MODE_LOST)) {
      audio.ensure();
      game.startRun();
      input.mouse.dig = false;
      input.mouse.place = false;
    }

    while (accumulator >= STEP) {
      const before = run.mode;
      game.step(STEP, {
        move: input.move(),
        jump: input.jump(),
        slot: input.takeSlot(),
        dig: input.mouse.dig,
        place: input.mouse.place,
        mouse: input.selectedPoint(),
      });
      if (before === MODE_PLAY && run.mode === MODE_WON) {
        keepBest(run.score);
        best = readBest();
      }
      accumulator -= STEP;
    }

    paint(best, clock, { overlay: true }, input.mouse);
  }

  // The first gesture unlocks WebAudio.
  window.addEventListener('pointerdown', () => audio.ensure(), { once: true });
  window.addEventListener('keydown', () => audio.ensure(), { once: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.run.mode === MODE_PLAY) game.run.mode = MODE_PAUSED;
  });
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
