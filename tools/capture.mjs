// Capture the four game screenshots with headless Chromium over the DevTools protocol, after
// serving game/ with the kit's own static server. Plain Node, no packages: Node's global fetch and
// WebSocket talk to Chrome directly.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const PORT = 8123;
const DEBUG_PORT = 9333;
const CHROME = process.env.CHROME_PATH ?? join(homedir(), '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome');
const SHOTS = [
  { name: '1-cover.jpg', shot: 'cover', seed: 7 },
  { name: '2-mining.jpg', shot: 'mining', seed: 7 },
  { name: '3-flipped.jpg', shot: 'flipped', seed: 7 },
  { name: '4-goal.jpg', shot: 'goal', seed: 7 },
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForJson(url, attempts = 60) {
  for (let i = 0; i < attempts; i += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) return await response.json();
    } catch {
      // Chrome is still starting.
    }
    await sleep(200);
  }
  throw new Error(`no answer from ${url}`);
}

async function main() {
  mkdirSync('screenshots', { recursive: true });
  const server = spawn('node', ['serve.ts', '--port', String(PORT)], { stdio: ['ignore', 'pipe', 'pipe'] });
  server.stdout.on('data', (chunk) => process.stdout.write(`serve: ${chunk}`));
  const chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
    '--force-device-scale-factor=1', '--window-size=1280,720',
    `--remote-debugging-port=${DEBUG_PORT}`, '--user-data-dir=/tmp/flipstead-chrome',
    'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });

  try {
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
    socket.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      if (message.id && pending.has(message.id)) {
        pending.get(message.id)(message);
        pending.delete(message.id);
      } else if (message.method === 'Runtime.exceptionThrown') {
        errors.push(message.params.exceptionDetails.text + ' ' + (message.params.exceptionDetails.exception?.description ?? ''));
      } else if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
        errors.push(message.params.args.map((arg) => arg.value ?? arg.description).join(' '));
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

    await send('Runtime.enable');
    await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

    for (const item of SHOTS) {
      await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/?shot=${item.shot}&seed=${item.seed}` });
      let ready = false;
      for (let i = 0; i < 100 && !ready; i += 1) {
        await sleep(100);
        ready = await evaluate('window.__shotReady === true');
      }
      if (!ready) throw new Error(`scene ${item.shot} never became ready`);
      await sleep(150);
      const reply = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88, fromSurface: true });
      const bytes = Buffer.from(reply.result.data, 'base64');
      writeFileSync(join('screenshots', item.name), bytes);
      console.log(`${item.name} ${bytes.length} bytes`);
    }

    console.log(errors.length ? `page errors: ${JSON.stringify(errors)}` : 'page errors: none');
    socket.close();
  } finally {
    chrome.kill('SIGKILL');
    server.kill('SIGKILL');
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
