// The block grid of FLIPSTEAD: generation from a seed (a rolling ground island, an upside-down
// sky island with hanging trees, amber veins, ember pools, and six sun shards split between the
// two), cell reads and writes, mining and placing, and the shard list the HUD counts.
import {
  AIR, AMBER, BARK, BEDROCK, BLOCKS, CANOPY, DIRT, GRASS, GROUND_SURFACE, LAVA, SHARD, SHARDS,
  SKY_UNDERSIDE, STONE, WORLD,
} from './config.js';

export function createWorld(random) {
  const w = WORLD.width;
  const h = WORLD.height;
  const cells = new Uint8Array(w * h);
  const state = { shards: [], ground: new Int16Array(w), sky: new Int16Array(w), skyTop: new Int16Array(w), seedMix: 0 };

  const index = (x, y) => y * w + x;
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const get = (x, y) => (inside(x, y) ? cells[index(x, y)] : AIR);
  const set = (x, y, id) => {
    if (inside(x, y)) cells[index(x, y)] = id;
  };
  const solid = (x, y) => BLOCKS[get(x, y)].solid;

  /** A slow random walk, used for both islands' silhouettes. */
  function ridge(base, span, spread, step) {
    let level = base;
    const out = new Int16Array(w);
    for (let x = 0; x < w; x += 1) {
      level += (random() - 0.5) * step;
      level = Math.max(base - span, Math.min(base + span, level));
      out[x] = Math.round(level);
    }
    return out;
  }

  /** Fill one column of a floating island: turf on both faces, soil under it, slate in the middle. */
  function fillIslandColumn(x, top, bottom) {
    for (let y = top; y <= bottom; y += 1) {
      const rim = y === top || y === bottom;
      const crust = y <= top + 2 || y >= bottom - 2;
      if (rim) set(x, y, GRASS);
      else if (crust) set(x, y, DIRT);
      else set(x, y, STONE);
    }
  }

  /** A leafy blob around (cx, cy); `reach` tiles from the middle, thinned at the edges. */
  function leafBlob(cx, cy, reach) {
    for (let dy = -reach; dy <= reach; dy += 1) {
      for (let dx = -reach; dx <= reach; dx += 1) {
        const d = Math.hypot(dx, dy * 1.15);
        if (d > reach + 0.35) continue;
        if (d > reach - 0.8 && random() < 0.45) continue;
        if (get(cx + dx, cy + dy) === AIR) set(cx + dx, cy + dy, CANOPY);
      }
    }
  }

  function generate() {
    cells.fill(AIR);
    state.shards.length = 0;
    state.seedMix = Math.floor(random() * 1e6);

    // --- the ground island -------------------------------------------------------------
    const ground = ridge(GROUND_SURFACE, 4, 5, 1.4);
    state.sky.fill(0);
    state.ground.fill(0);
    for (let x = 2; x < w - 2; x += 1) {
      state.ground[x] = ground[x];
      const edge = Math.min(x - 2, w - 3 - x, 9) / 9;
      const bottom = h - 1 - Math.round((1 - edge) * 5);
      for (let y = ground[x]; y <= bottom; y += 1) {
        const depth = y - ground[x];
        set(x, y, depth === 0 ? GRASS : depth < 5 ? DIRT : STONE);
      }
      set(x, bottom, BEDROCK);
    }
    // Amber veins in the slate, and small hollows to find.
    for (let vein = 0; vein < 18; vein += 1) {
      const cx = 8 + Math.floor(random() * (w - 16));
      const cy = state.ground[cx] + 5 + Math.floor(random() * (h - state.ground[cx] - 9));
      for (let i = 0; i < 5; i += 1) {
        const x = cx + Math.floor((random() - 0.5) * 5);
        const y = cy + Math.floor((random() - 0.5) * 4);
        if (get(x, y) === STONE) set(x, y, AMBER);
      }
    }
    for (let hollow = 0; hollow < 8; hollow += 1) {
      const cx = 12 + Math.floor(random() * (w - 24));
      const cy = state.ground[cx] + 8 + Math.floor(random() * 8);
      const rx = 2 + Math.floor(random() * 4);
      const ry = 1 + Math.floor(random() * 3);
      for (let dy = -ry; dy <= ry; dy += 1) for (let dx = -rx; dx <= rx; dx += 1) {
        if ((dx / rx) ** 2 + (dy / ry) ** 2 <= 1) set(cx + dx, cy + dy, AIR);
      }
    }
    // Ember pools near the bottom of the ground island.
    for (let pool = 0; pool < 7; pool += 1) {
      const cx = 10 + Math.floor(random() * (w - 20));
      const width = 3 + Math.floor(random() * 4);
      const surfaceRow = h - 4 - Math.floor(random() * 2);
      for (let dx = -width; dx <= width; dx += 1) {
        for (let dy = 0; dy < 3; dy += 1) {
          if (get(cx + dx, surfaceRow + dy) !== AIR) set(cx + dx, surfaceRow + dy, LAVA);
        }
      }
    }
    // Ground trees, rooted in the turf.
    for (let tree = 0; tree < 10; tree += 1) {
      const x = 6 + Math.floor(random() * (w - 12));
      if (get(x, state.ground[x]) !== GRASS) continue;
      const trunk = 3 + Math.floor(random() * 3);
      for (let i = 1; i <= trunk; i += 1) set(x, state.ground[x] - i, BARK);
      leafBlob(x, state.ground[x] - trunk - 1, 2 + Math.floor(random() * 2));
    }

    // --- the sky island, upside down ---------------------------------------------------
    const sky = ridge(SKY_UNDERSIDE, 3, 5, 1.6);
    for (let x = 8; x < w - 8; x += 1) {
      const edge = Math.min(x - 8, w - 9 - x, 12) / 12;
      state.sky[x] = sky[x];
      const thickness = 4 + Math.round(edge * 3 + random() * 4);
      const top = sky[x] - thickness;
      state.skyTop[x] = top;
      fillIslandColumn(x, top, sky[x]);
    }
    // Hanging trees: a bark trunk growing down from the underside into the void.
    for (let tree = 0; tree < 12; tree += 1) {
      const x = 14 + Math.floor(random() * (w - 28));
      const base = state.sky[x];
      if (get(x, base) !== GRASS) continue;
      const trunk = 4 + Math.floor(random() * 4);
      for (let i = 1; i <= trunk; i += 1) if (get(x, base + i) === AIR) set(x, base + i, BARK);
      leafBlob(x, base + trunk + 1, 2 + Math.floor(random() * 2));
    }
    // Amber in the sky island's slate.
    for (let vein = 0; vein < 8; vein += 1) {
      const cx = 14 + Math.floor(random() * (w - 28));
      const cy = state.sky[cx] - 2 - Math.floor(random() * 5);
      for (let i = 0; i < 3; i += 1) {
        const x = cx + Math.floor((random() - 0.5) * 4);
        const y = cy + Math.floor((random() - 0.5) * 3);
        if (get(x, y) === STONE) set(x, y, AMBER);
      }
    }

    // --- stepping stones in the void, so a flip has somewhere to land --------------------
    for (let rock = 0; rock < 5; rock += 1) {
      const cx = 18 + Math.floor(random() * (w - 36));
      const cy = 31 + Math.floor(random() * 9);
      const width = 2 + Math.floor(random() * 3);
      for (let dx = -width; dx <= width; dx += 1) {
        const taper = Math.abs(dx) === width ? 1 : 0;
        for (let dy = 0; dy < 2 - taper; dy += 1) set(cx + dx, cy + dy, dy === 0 ? GRASS : STONE);
      }
      if (random() < 0.6) { set(cx, cy - 1, BARK); leafBlob(cx, cy - 2, 1); }
    }

    // --- the six sun shards: three buried below, three grown into the sky island's rock ----
    for (let i = 0; i < SHARDS; i += 1) {
      if (i < 3) {
        const x = 18 + Math.floor(((i + 0.5) / 3) * (w - 36) + (random() - 0.5) * 8);
        const y = state.ground[x] + 7 + Math.floor(random() * (h - state.ground[x] - 11));
        const guards = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
        for (const [dx, dy] of guards) if (get(x + dx, y + dy) === AIR) set(x + dx, y + dy, STONE);
        set(x, y, SHARD);
        state.shards.push({ x, y, inSky: false, taken: false });
      } else {
        const x = 20 + Math.floor(((i - 2.5) / 3) * (w - 40) + (random() - 0.5) * 8);
        const y = state.sky[x] - 2 - Math.floor(random() * 2);
        for (let dy = 0; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) if (get(x + dx, y + dy) === AIR) set(x + dx, y + dy, STONE);
        set(x, y, SHARD);
        state.shards.push({ x, y, inSky: true, taken: false });
      }
    }
  }

  /** Mine the cell; returns the block that was there, or AIR when nothing could be mined. */
  function dig(x, y) {
    const id = get(x, y);
    if (!inside(x, y) || !BLOCKS[id].mine) return AIR;
    set(x, y, AIR);
    for (const shard of state.shards) if (!shard.taken && shard.x === x && shard.y === y) shard.taken = true;
    return id;
  }

  /** Place `id` in an empty cell that touches another block; false when the cell is taken or adrift. */
  function place(x, y, id) {
    if (!inside(x, y) || get(x, y) !== AIR) return false;
    const touches = get(x - 1, y) !== AIR || get(x + 1, y) !== AIR || get(x, y - 1) !== AIR || get(x, y + 1) !== AIR;
    if (!touches) return false;
    set(x, y, id);
    return true;
  }

  /** The ground island's surface row for column x, or the bottom of the world off its edge. */
  function groundTopAt(x) {
    return state.ground[x] > 0 ? state.ground[x] : h - 1;
  }

  /** The sky island's underside row for column x. */
  function skyBottomAt(x) {
    return state.sky[x] > 0 ? state.sky[x] : SKY_UNDERSIDE;
  }

  generate();
  return { state, get, set, solid, dig, place, groundTopAt, skyBottomAt, generate, width: w, height: h };
}
