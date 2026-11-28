// Little bursts of colour: chips of a broken block, dust of a placed one, sparks of a sun shard,
// and rings thrown out by a flip. Positions are in tiles, so they ride the camera for free.
import { BLOCKS } from './config.js';

const MAX = 420;

export function createParticles() {
  const list = [];

  function add(p) {
    if (list.length >= MAX) list.shift();
    list.push(p);
  }

  /** Chips of the mined block, thrown away from its middle. */
  function digBurst(x, y, id) {
    const colors = BLOCKS[id].colors;
    const palette = [colors.light ?? colors.base, colors.base, colors.dark ?? colors.base, colors.glow ?? colors.base];
    for (let i = 0; i < 7; i += 1) {
      add({
        x: x + 0.2 + Math.random() * 0.6,
        y: y + 0.2 + Math.random() * 0.6,
        vx: (Math.random() - 0.5) * 5,
        vy: (Math.random() - 0.5) * 5,
        life: 0.45 + Math.random() * 0.35,
        size: 0.07 + Math.random() * 0.1,
        color: palette[Math.floor(Math.random() * palette.length)],
        drag: 3,
        gravity: 22,
      });
    }
  }

  /** A puff where a block was set down. */
  function placeBurst(x, y, id) {
    const colors = BLOCKS[id].colors;
    for (let i = 0; i < 5; i += 1) {
      add({
        x: x + 0.5 + (Math.random() - 0.5) * 0.7,
        y: y + 0.5 + (Math.random() - 0.5) * 0.7,
        vx: (Math.random() - 0.5) * 2,
        vy: (Math.random() - 0.5) * 2,
        life: 0.3 + Math.random() * 0.25,
        size: 0.1 + Math.random() * 0.12,
        color: colors.light ?? colors.base,
        drag: 5,
        gravity: 0,
      });
    }
  }

  /** Gold sparks climbing off a collected sun shard. */
  function shardBurst(x, y) {
    for (let i = 0; i < 26; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1 + Math.random() * 7;
      add({
        x: x + 0.5,
        y: y + 0.5,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.6 + Math.random() * 0.7,
        size: 0.08 + Math.random() * 0.14,
        color: Math.random() < 0.5 ? '#fff3bd' : '#ffcf63',
        drag: 1.6,
        gravity: 0,
        glow: true,
      });
    }
  }

  /** A wide ring of light thrown out by a gravity flip, on the side the runner falls toward. */
  function flipBurst(x, y, gdir) {
    for (let i = 0; i < 34; i += 1) {
      const angle = (i / 34) * Math.PI * 2;
      const speed = 3 + Math.random() * 5;
      add({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed + gdir * 3,
        life: 0.45 + Math.random() * 0.4,
        size: 0.08 + Math.random() * 0.1,
        color: i % 3 === 0 ? '#9ff0ff' : '#cfe6ff',
        drag: 2.4,
        gravity: 0,
        glow: true,
      });
    }
  }

  function update(dt) {
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const p = list[i];
      p.life -= dt;
      if (p.life <= 0) {
        list.splice(i, 1);
        continue;
      }
      p.vx -= p.vx * p.drag * dt;
      p.vy -= p.vy * p.drag * dt;
      p.vy += (p.gravity ?? 20) * dt * 0.12;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  function clear() {
    list.length = 0;
  }

  return { list, add, digBurst, placeBurst, shardBurst, flipBurst, update, clear };
}
