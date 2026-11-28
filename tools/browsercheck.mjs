// A browser playtest: drives the real page in headless Chromium over the DevTools protocol —
// start the run, walk, mine with a click, flip gravity, restart — and records every network
// request and page error. Run with `node tools/browsercheck.mjs`.
import { spawn } from 'node:child_process';
import { homedir } from 'node:os';
import { join } from 'node:path';

const PORT = 8124;
const DEBUG_PORT = 9334;
const CHROME = process.env.CHROME_PATH ?? join(homedir(), '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const server = spawn('node', ['serve.ts', '--port', String(PORT)], { stdio: 'ignore' });
const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
  '--window-size=1280,720', `--remote-debugging-port=${DEBUG_PORT}`,
  '--user-data-dir=/tmp/flipstead-chrome-check', 'about:blank',
], { stdio: 'ignore' });

let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
}

async function waitForJson(url, attempts = 80) {
  for (let i = 0; i < attempts; i += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) return await response.json();
    } catch {
      // not up yet
    }
    await sleep(200);
  }
  throw new Error(`no answer from ${url}`);
}

async function main() {
  const targets = await waitForJson(`http://127.0.0.1:${DEBUG_PORT}/json/list`);
  const page = targets.find((target) => target.type === 'page');
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });

  let nextId = 1;
  const pending = new Map();
  const errors = [];
  const requests = [];
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      pending.get(message.id)(message);
      pending.delete(message.id);
    } else if (message.method === 'Runtime.exceptionThrown') {
      errors.push(message.params.exceptionDetails.text);
    } else if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
      errors.push(message.params.args.map((arg) => arg.value ?? arg.description).join(' '));
    } else if (message.method === 'Network.requestWillBeSent') {
      requests.push(message.params.request.url);
    }
  });
  const send = (method, params = {}) => new Promise((resolve) => {
    const id = nextId;
    nextId += 1;
    pending.set(id, resolve);
    socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const reply = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    return reply.result?.result?.value;
  };
  const key = async (code, keyValue, vk) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: keyValue, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
    await sleep(60);
    await send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: keyValue, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
  };
  const state = () => evaluate(`(() => { const g = window.__flipstead; const b = g.player.body; return { mode: g.run.mode, gdir: g.run.gdir, x: b.x, y: b.y, mined: g.run.mined, shards: g.run.shards, lives: g.run.lives, onGround: b.onGround, score: g.run.score }; })()`);

  await send('Runtime.enable');
  await send('Network.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/?seed=7` });
  for (let i = 0; i < 60 && !(await evaluate('Boolean(window.__flipstead)')); i += 1) await sleep(100);
  await sleep(300);

  check('the page boots to the title screen', (await state()).mode === 'title');
  await key('Space', ' ', 32);
  await sleep(250);
  const started = await state();
  check('space starts a run', started.mode === 'play', `mode=${started.mode}`);

  await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyD', key: 'd', windowsVirtualKeyCode: 68, nativeVirtualKeyCode: 68 });
  await sleep(500);
  await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyD', key: 'd', windowsVirtualKeyCode: 68, nativeVirtualKeyCode: 68 });
  await sleep(400);
  const walked = await state();
  check('holding D walks right', walked.x > started.x + 1, `dx=${(walked.x - started.x).toFixed(2)}`);

  // Hold the left button next to the runner to mine a block.
  const beforeMine = await state();
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 760, y: 430 });
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 760, y: 430, button: 'left', clickCount: 1 });
  await sleep(450);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 760, y: 430, button: 'left', clickCount: 1 });
  await sleep(200);
  const mined = await state();
  check('holding the left button mines blocks', mined.mined > beforeMine.mined, `mined ${beforeMine.mined} -> ${mined.mined}`);

  await key('KeyF', 'f', 70);
  await sleep(2600);
  const flipped = await state();
  check('F flips gravity and the runner lands upside down', flipped.gdir === -1 && flipped.y < 30 && flipped.onGround,
    `gdir=${flipped.gdir} y=${flipped.y.toFixed(1)} onGround=${flipped.onGround}`);

  await key('KeyR', 'r', 82);
  await sleep(300);
  const restarted = await state();
  check('R restarts the run', restarted.mode === 'play' && restarted.gdir === 1 && restarted.mined === 0 && restarted.y > 30,
    `mode=${restarted.mode} gdir=${restarted.gdir} mined=${restarted.mined}`);

  check('no page errors', errors.length === 0, errors.join(' | '));
  const foreign = requests.filter((url) => !url.startsWith(`http://127.0.0.1:${PORT}/`) && !url.startsWith('data:'));
  check('no request leaves the game files', foreign.length === 0, foreign.join(' | '));
  console.log(`requests seen: ${requests.length}, all local: ${requests.every((url) => url.startsWith(`http://127.0.0.1:${PORT}/`))}`);
  console.log(failures === 0 ? '\nall browser checks passed' : `\n${failures} browser check(s) failed`);
  socket.close();
}

main()
  .catch((error) => {
    console.error(error);
    failures += 1;
  })
  .finally(() => {
    chrome.kill('SIGKILL');
    server.kill('SIGKILL');
    process.exitCode = failures ? 1 : 0;
  });
