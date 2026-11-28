// Drawing the world: a dusk sky with parallax clouds and far-off drifting rocks, the block grid
// painted tile by tile (each kind its own texture), sun shards and lanterns glowing, the runner
// with its scarf and visor, mining chips, the aim bracket, and the flip's white flash.
import {
  AIR, AMBER, BARK, BEDROCK, BLOCKS, CANOPY, DIRT, GRASS, LANTERN, LAVA, PLAYER, SHARD, TILE,
  VIEW,
} from './config.js';
import { cellNoise } from './random.js';

const SKIN = '#f3e4cd';
const SUIT = '#efe2cd';
const SCARF = '#e0663c';
const VISOR = '#1f3a4d';

/** Rounded rectangle path helper. */
function roundRect(g, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + radius, y);
  g.arcTo(x + w, y, x + w, y + h, radius);
  g.arcTo(x + w, y + h, x, y + h, radius);
  g.arcTo(x, y + h, x, y, radius);
  g.arcTo(x, y, x + w, y, radius);
  g.closePath();
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const g = canvas.getContext('2d');

  function screenX(worldPx, cam) {
    return (worldPx - cam.cx) * cam.zoom + VIEW.width / 2 + cam.driftX;
  }
  function screenY(worldPx, cam) {
    return (worldPx - cam.cy) * cam.zoom + VIEW.height / 2 + cam.driftY;
  }

  /** The dusk sky behind everything, with a low sun and slow cloud bands. */
  function drawSky(game) {
    const cam = game.camera;
    const sky = g.createLinearGradient(0, 0, 0, VIEW.height);
    sky.addColorStop(0, '#101c33');
    sky.addColorStop(0.34, '#25465f');
    sky.addColorStop(0.62, '#5b7f83');
    sky.addColorStop(0.82, '#d9965c');
    sky.addColorStop(1, '#f0b06a');
    g.fillStyle = sky;
    g.fillRect(0, 0, VIEW.width, VIEW.height);

    // Stars only survive near the top of the sky.
    g.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 70; i += 1) {
      const x = ((i * 137.5 + 40) % 1.35 - 0.1) * VIEW.width - (cam.cx * 0.02) % VIEW.width;
      const y = ((i * 53.7) % 1) * VIEW.height * 0.42 - (cam.cy * 0.02) % 40;
      const size = i % 7 === 0 ? 2 : 1;
      g.globalAlpha = Math.max(0, 0.55 - y / (VIEW.height * 0.55));
      g.fillRect(x, y, size, size);
    }
    g.globalAlpha = 1;

    // The sun, huge and low, glowing through the haze.
    const sunX = VIEW.width * 0.72 - cam.cx * 0.02;
    const sunY = VIEW.height * 0.64 - cam.cy * 0.03;
    const halo = g.createRadialGradient(sunX, sunY, 8, sunX, sunY, 300);
    halo.addColorStop(0, 'rgba(255,224,164,0.85)');
    halo.addColorStop(0.34, 'rgba(255,183,110,0.32)');
    halo.addColorStop(1, 'rgba(255,160,90,0)');
    g.fillStyle = halo;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    g.fillStyle = '#ffe6b4';
    g.beginPath();
    g.arc(sunX, sunY, 58, 0, Math.PI * 2);
    g.fill();

    // Two layers of soft clouds, drifting at different speeds.
    const bands = [
      { speed: 0.05, alpha: 0.16, y: 0.3, count: 7, scale: 1.5 },
      { speed: 0.11, alpha: 0.2, y: 0.48, count: 5, scale: 0.95 },
    ];
    for (const band of bands) {
      g.fillStyle = `rgba(244,214,196,${band.alpha})`;
      for (let i = 0; i < band.count; i += 1) {
        const baseX = ((i * 317 + band.y * 900) % (VIEW.width + 500)) - 250 - cam.cx * band.speed;
        const x = ((baseX % (VIEW.width + 500)) + VIEW.width + 500) % (VIEW.width + 500) - 250;
        const y = VIEW.height * band.y + Math.sin(i * 1.7) * 26 - cam.cy * band.speed * 0.4;
        g.beginPath();
        g.ellipse(x, y, 190 * band.scale, 26 * band.scale, 0, 0, Math.PI * 2);
        g.ellipse(x + 110 * band.scale, y + 10, 120 * band.scale, 18 * band.scale, 0, 0, Math.PI * 2);
        g.fill();
      }
    }

    // Far-off broken islands drifting in the haze, to sell the height.
    const rocks = [
      { x: 0.08, y: 0.22, w: 190, h: 46, depth: 0.18 },
      { x: 0.55, y: 0.12, w: 130, h: 34, depth: 0.26 },
      { x: 0.86, y: 0.4, w: 240, h: 52, depth: 0.14 },
      { x: 0.3, y: 0.72, w: 300, h: 40, depth: 0.1 },
    ];
    for (const rock of rocks) {
      const x = rock.x * VIEW.width - (cam.cx * rock.depth) % (VIEW.width * 1.4);
      const y = rock.y * VIEW.height - cam.cy * rock.depth * 0.4;
      g.fillStyle = 'rgba(20,34,50,0.28)';
      g.beginPath();
      g.moveTo(x - rock.w / 2, y);
      g.lineTo(x - rock.w * 0.3, y - rock.h);
      g.lineTo(x + rock.w * 0.1, y - rock.h * 0.7);
      g.lineTo(x + rock.w * 0.45, y - rock.h * 0.95);
      g.lineTo(x + rock.w / 2, y);
      g.closePath();
      g.fill();
    }
  }

  /** Speckled base of a stone-like tile. */
  function speckles(x, y, px, py, size, colors, salt) {
    for (let i = 0; i < 4; i += 1) {
      const n1 = cellNoise(x, y, salt + i);
      const n2 = cellNoise(x, y, salt + i + 31);
      g.fillStyle = i % 2 === 0 ? colors.light ?? colors.base : colors.dark ?? colors.base;
      g.globalAlpha = 0.35 + n1 * 0.35;
      g.fillRect(px + n1 * size * 0.8, py + n2 * size * 0.8, size * (0.1 + n2 * 0.14), size * (0.1 + n1 * 0.14));
    }
    g.globalAlpha = 1;
  }

  /** One tile of one block kind, textured to match its name. */
  function drawBlock(game, id, x, y, px, py, size) {
    const def = BLOCKS[id];
    const c = def.colors;
    const detail = size >= 10;

    if (id === GRASS) {
      g.fillStyle = c.soil;
      g.fillRect(px, py, size, size);
      const facingDown = game.world.get(x, y + 1) === AIR;
      const band = size * 0.3;
      g.fillStyle = c.top;
      if (facingDown) g.fillRect(px, py + size - band, size, band);
      else g.fillRect(px, py, size, band);
      if (detail) {
        g.fillStyle = c.blade;
        for (let i = 0; i < 4; i += 1) {
          const bx = px + ((i + cellNoise(x, y, i)) / 4) * size;
          const h = size * (0.16 + cellNoise(x, y, i + 9) * 0.18);
          g.fillRect(bx, facingDown ? py + size - band - h : py + band - size * 0.02, size * 0.07, h);
        }
        speckles(x, y, px, py + band, size, c, 3);
      }
      return;
    }
    if (id === BARK) {
      g.fillStyle = c.base;
      g.fillRect(px, py, size, size);
      if (detail) {
        for (let i = 0; i < 3; i += 1) {
          const n = cellNoise(x, y, i + 5);
          g.fillStyle = i % 2 ? c.light : c.dark;
          g.globalAlpha = 0.6;
          g.fillRect(px + size * (0.12 + n * 0.6), py + size * 0.04, size * 0.08, size * 0.92);
        }
        g.globalAlpha = 1;
      }
      return;
    }
    if (id === CANOPY) {
      g.fillStyle = c.dark;
      g.fillRect(px, py, size, size);
      if (detail) {
        for (let i = 0; i < 3; i += 1) {
          const n1 = cellNoise(x, y, i + 40);
          const n2 = cellNoise(x, y, i + 70);
          g.fillStyle = i === 0 ? c.base : i === 1 ? c.light : c.base;
          g.beginPath();
          g.arc(px + size * (0.25 + n1 * 0.5), py + size * (0.25 + n2 * 0.5), size * (0.24 + n1 * 0.12), 0, Math.PI * 2);
          g.fill();
        }
      } else {
        g.fillStyle = c.base;
        g.fillRect(px, py, size, size);
      }
      return;
    }
    if (id === SHARD) {
      g.fillStyle = '#4a5260';
      g.fillRect(px, py, size, size);
      const pulse = 0.82 + Math.sin((game.run.time + x * 0.7 + y) * 3) * 0.18;
      g.save();
      g.globalCompositeOperation = 'lighter';
      const glow = g.createRadialGradient(px + size / 2, py + size / 2, size * 0.05, px + size / 2, py + size / 2, size * 1.5 * pulse);
      glow.addColorStop(0, 'rgba(255,238,168,0.85)');
      glow.addColorStop(0.4, 'rgba(255,196,88,0.28)');
      glow.addColorStop(1, 'rgba(255,180,60,0)');
      g.fillStyle = glow;
      g.fillRect(px - size, py - size, size * 3, size * 3);
      g.restore();
      g.fillStyle = '#fff3c4';
      g.beginPath();
      g.moveTo(px + size / 2, py + size * 0.1);
      g.lineTo(px + size * 0.86, py + size * 0.46);
      g.lineTo(px + size / 2, py + size * 0.9);
      g.lineTo(px + size * 0.14, py + size * 0.46);
      g.closePath();
      g.fill();
      g.fillStyle = 'rgba(214,148,44,0.85)';
      g.beginPath();
      g.moveTo(px + size / 2, py + size * 0.1);
      g.lineTo(px + size * 0.5, py + size * 0.9);
      g.lineTo(px + size * 0.14, py + size * 0.46);
      g.closePath();
      g.fill();
      return;
    }
    if (id === LANTERN) {
      g.fillStyle = c.dark;
      g.fillRect(px, py, size, size);
      g.fillStyle = '#2c3442';
      g.fillRect(px + size * 0.14, py + size * 0.14, size * 0.72, size * 0.72);
      g.save();
      g.globalCompositeOperation = 'lighter';
      const glow = g.createRadialGradient(px + size / 2, py + size / 2, 1, px + size / 2, py + size / 2, size * 1.3);
      glow.addColorStop(0, 'rgba(255,214,130,0.75)');
      glow.addColorStop(1, 'rgba(255,180,80,0)');
      g.fillStyle = glow;
      g.fillRect(px - size, py - size, size * 3, size * 3);
      g.restore();
      g.fillStyle = '#ffd88c';
      g.fillRect(px + size * 0.28, py + size * 0.28, size * 0.44, size * 0.44);
      return;
    }
    if (id === LAVA) {
      const wave = Math.sin(game.run.time * 1.8 + x * 0.7) * size * 0.06;
      const lava = g.createLinearGradient(px, py, px, py + size);
      lava.addColorStop(0, c.light);
      lava.addColorStop(0.5, c.base);
      lava.addColorStop(1, c.dark);
      g.fillStyle = lava;
      g.fillRect(px, py, size, size);
      if (detail) {
        for (let i = 0; i < 3; i += 1) {
          const n1 = cellNoise(x, y, i + 3);
          const n2 = cellNoise(x, y, i + 17);
          g.fillStyle = i === 0 ? 'rgba(255,244,196,0.8)' : i === 1 ? 'rgba(255,196,96,0.65)' : 'rgba(169,48,20,0.6)';
          g.beginPath();
          g.ellipse(px + size * (0.2 + n1 * 0.6), py + size * (0.16 + n2 * 0.5) + wave, size * (0.12 + n2 * 0.1), size * 0.07, 0, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = 'rgba(255,238,178,0.75)';
        g.fillRect(px, py + size * 0.16 + wave, size, Math.max(1, size * 0.07));
      }
      return;
    }
    if (id === AMBER) {
      g.fillStyle = c.base;
      g.fillRect(px, py, size, size);
      if (detail) speckles(x, y, px, py, size, c, 11);
      for (let i = 0; i < 3; i += 1) {
        const n1 = cellNoise(x, y, i + 20);
        const n2 = cellNoise(x, y, i + 60);
        g.fillStyle = i === 0 ? c.light : c.dark;
        g.beginPath();
        g.arc(px + size * (0.2 + n1 * 0.6), py + size * (0.2 + n2 * 0.6), size * (0.09 + n1 * 0.08), 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = c.glow;
      g.globalAlpha = 0.85;
      g.fillRect(px + size * 0.44, py + size * 0.4, size * 0.13, size * 0.13);
      g.globalAlpha = 1;
      return;
    }
    if (id === BEDROCK) {
      g.fillStyle = c.base;
      g.fillRect(px, py, size, size);
      if (detail) speckles(x, y, px, py, size, c, 21);
      return;
    }
    // Soil, slate and anything else: a speckled flat tile, lit on top and darker at the foot.
    g.fillStyle = c.base;
    g.fillRect(px, py, size, size);
    if (detail) {
      const tint = cellNoise(x, y, 77);
      if (tint > 0.62) {
        g.fillStyle = 'rgba(255,255,255,0.045)';
        g.fillRect(px, py, size, size);
      } else if (tint < 0.36) {
        g.fillStyle = 'rgba(0,0,0,0.07)';
        g.fillRect(px, py, size, size);
      }
      speckles(x, y, px, py, size, c, 31);
      if (id === DIRT) {
        for (let i = 0; i < 2; i += 1) {
          const n1 = cellNoise(x, y, i + 90);
          const n2 = cellNoise(x, y, i + 120);
          g.fillStyle = i === 0 ? c.dark : c.light;
          g.globalAlpha = 0.55;
          g.beginPath();
          g.arc(px + size * (0.2 + n1 * 0.6), py + size * (0.2 + n2 * 0.6), size * (0.05 + n1 * 0.05), 0, Math.PI * 2);
          g.fill();
        }
        g.globalAlpha = 1;
      } else {
        g.fillStyle = c.light ?? c.base;
        g.globalAlpha = 0.24;
        g.fillRect(px, py, size, Math.max(1, size * 0.075));
        g.globalAlpha = 1;
        g.fillStyle = c.dark ?? c.base;
        g.globalAlpha = 0.28;
        g.fillRect(px, py + size - Math.max(1, size * 0.065), size, Math.max(1, size * 0.065));
        g.globalAlpha = 1;
      }
    }
  }

  /** The dark rock behind every tunnel: the island mass reads as mass even where it is hollow. */
  function drawCaveBackdrop(game) {
    const cam = game.camera;
    const size = TILE * cam.zoom;
    const x0 = Math.max(0, Math.floor((cam.cx - VIEW.width / (2 * cam.zoom)) / TILE) - 1);
    const x1 = Math.min(game.world.width - 1, Math.ceil((cam.cx + VIEW.width / (2 * cam.zoom)) / TILE) + 1);
    const state = game.world.state;
    for (let x = x0; x <= x1; x += 1) {
      const px = screenX(x * TILE, cam);
      const groundRow = state.ground[x];
      if (groundRow > 0) {
        const top = screenY(groundRow * TILE, cam);
        const bottom = screenY(game.world.height * TILE, cam) + 2;
        if (bottom > top && top < VIEW.height) {
          const split = top + (bottom - top) * 0.34;
          g.fillStyle = '#2b2226';
          g.fillRect(px, top, size + 1, Math.max(0, Math.min(bottom, split) - top));
          g.fillStyle = '#1b161c';
          g.fillRect(px, Math.max(top, split), size + 1, Math.max(0, bottom - Math.max(top, split)));
          g.fillStyle = 'rgba(255,255,255,0.03)';
          g.fillRect(px + cellNoise(x, 0, 5) * size, top + cellNoise(x, 0, 9) * (bottom - top), size * 0.4, size * 0.2);
        }
      }
      const skyTop = state.skyTop[x];
      const skyRow = state.sky[x];
      if (skyRow > 0 && skyTop > 0) {
        const top = screenY(skyTop * TILE, cam);
        const bottom = screenY((skyRow + 1) * TILE, cam);
        if (bottom > top && bottom > 0 && top < VIEW.height) {
          const split = top + (bottom - top) * 0.62;
          g.fillStyle = '#332b38';
          g.fillRect(px, top, size + 1, Math.max(0, split - top));
          g.fillStyle = '#1d1924';
          g.fillRect(px, split, size + 1, Math.max(0, bottom - split));
          g.fillStyle = 'rgba(255,255,255,0.03)';
          g.fillRect(px + cellNoise(x, 0, 11) * size, top + cellNoise(x, 0, 13) * (bottom - top), size * 0.4, size * 0.2);
        }
      }
    }
  }

  /** How deep into its island a cell sits, so buried blocks darken with depth. */
  function cellDepth(game, x, y) {
    const state = game.world.state;
    const gRow = state.ground[x];
    if (gRow > 0 && y > gRow) return y - gRow;
    const sRow = state.sky[x];
    if (sRow > 0 && y < sRow) return sRow - y;
    return 0;
  }

  /** Every visible tile, drawn from the camera's top-left corner outward. */
  function drawWorld(game) {
    drawCaveBackdrop(game);
    const cam = game.camera;
    const size = TILE * cam.zoom;
    const x0 = Math.max(0, Math.floor((cam.cx - VIEW.width / (2 * cam.zoom)) / TILE) - 1);
    const x1 = Math.min(game.world.width - 1, Math.ceil((cam.cx + VIEW.width / (2 * cam.zoom)) / TILE) + 1);
    const y0 = Math.max(0, Math.floor((cam.cy - VIEW.height / (2 * cam.zoom)) / TILE) - 1);
    const y1 = Math.min(game.world.height - 1, Math.ceil((cam.cy + VIEW.height / (2 * cam.zoom)) / TILE) + 1);
    for (let y = y0; y <= y1; y += 1) {
      const py = screenY(y * TILE, cam);
      for (let x = x0; x <= x1; x += 1) {
        const id = game.world.get(x, y);
        if (id === AIR) continue;
        const px = screenX(x * TILE, cam);
        drawBlock(game, id, x, y, px, py, size + 0.5);
        const depth = cellDepth(game, x, y);
        if (depth > 2 && size >= 12) {
          g.fillStyle = `rgba(6,8,16,${Math.min(0.4, (depth - 2) * 0.045)})`;
          g.fillRect(px, py, size + 0.5, size + 0.5);
        }
      }
    }
  }

  /** The aim bracket on the cell under the mouse, when it is within reach. */
  function drawAim(game, mouse) {
    const cell = game.cellAt(mouse.x, mouse.y);
    if (!game.player.reaches(cell.x, cell.y)) return;
    const cam = game.camera;
    const size = TILE * cam.zoom;
    const px = screenX(cell.x * TILE, cam);
    const py = screenY(cell.y * TILE, cam);
    const arm = Math.max(5, size * 0.3);
    g.strokeStyle = 'rgba(255,255,255,0.92)';
    g.lineWidth = Math.max(2, size * 0.07);
    g.beginPath();
    g.moveTo(px, py + arm); g.lineTo(px, py); g.lineTo(px + arm, py);
    g.moveTo(px + size - arm, py); g.lineTo(px + size, py); g.lineTo(px + size, py + arm);
    g.moveTo(px + size, py + size - arm); g.lineTo(px + size, py + size); g.lineTo(px + size - arm, py + size);
    g.moveTo(px + arm, py + size); g.lineTo(px, py + size); g.lineTo(px, py + size - arm);
    g.stroke();
  }

  /** The runner: boots, suit, scarf and a lit visor, drawn feet-first along its gravity. */
  function drawPlayer(game) {
    const body = game.player.body;
    const cam = game.camera;
    const scale = TILE * cam.zoom;
    const cx = screenX((body.x + PLAYER.width / 2) * TILE, cam);
    const cy = screenY((body.y + PLAYER.height / 2) * TILE, cam);
    const walk = Math.sin(body.walkTime * 13) * (body.onGround ? 1 : 0.2);
    g.save();
    g.translate(cx, cy);
    g.scale(cam.zoom, cam.zoom * (body.gdir > 0 ? 1 : -1));

    // Shadowy backpack behind the body.
    g.fillStyle = '#b9522f';
    roundRect(g, -PLAYER.width * TILE * 0.78, -TILE * 0.22, TILE * 0.22, TILE * 0.5, 3);
    g.fill();

    // Legs.
    g.fillStyle = '#3c4a5c';
    roundRect(g, -TILE * 0.2 + walk * 3, TILE * 0.22, TILE * 0.18, TILE * 0.32, 3);
    g.fill();
    roundRect(g, TILE * 0.02 - walk * 3, TILE * 0.22, TILE * 0.18, TILE * 0.32, 3);
    g.fill();
    g.fillStyle = '#26303d';
    g.fillRect(-TILE * 0.22 + walk * 3, TILE * 0.5, TILE * 0.22, TILE * 0.1);
    g.fillRect(TILE * 0.0 - walk * 3, TILE * 0.5, TILE * 0.22, TILE * 0.1);

    // Torso and scarf.
    g.fillStyle = SUIT;
    roundRect(g, -PLAYER.width * TILE * 0.42, -TILE * 0.24, PLAYER.width * TILE * 0.84, TILE * 0.48, TILE * 0.12);
    g.fill();
    g.fillStyle = SCARF;
    g.fillRect(-PLAYER.width * TILE * 0.46, -TILE * 0.26, PLAYER.width * TILE * 0.92, TILE * 0.12);
    g.beginPath();
    g.moveTo(-PLAYER.width * TILE * 0.4, -TILE * 0.2);
    g.lineTo(-PLAYER.width * TILE * 0.95 - body.facing * TILE * 0.3, -TILE * 0.05 + walk * 2);
    g.lineTo(-PLAYER.width * TILE * 0.42, TILE * 0.04);
    g.closePath();
    g.globalAlpha = 0.9;
    g.fill();
    g.globalAlpha = 1;

    // Head with a visor, turned the way the runner faces.
    g.fillStyle = SKIN;
    g.beginPath();
    g.arc(0, -TILE * 0.44, TILE * 0.26, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = VISOR;
    g.beginPath();
    g.ellipse(body.facing * TILE * 0.05, -TILE * 0.44, TILE * 0.19, TILE * 0.15, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#8fe9ff';
    g.beginPath();
    g.ellipse(body.facing * TILE * 0.09, -TILE * 0.48, TILE * 0.06, TILE * 0.04, 0, 0, Math.PI * 2);
    g.fill();
    // Helmet lamp.
    g.fillStyle = '#ffd889';
    g.fillRect(body.facing * TILE * 0.22 - 2, -TILE * 0.6, 4, 4);
    g.restore();

    // The lamp's warm light, so a run underground still shows its surroundings.
    const reach = TILE * cam.zoom * 2.9;
    g.save();
    g.globalCompositeOperation = 'lighter';
    const lamp = g.createRadialGradient(cx, cy, 2, cx, cy, reach);
    lamp.addColorStop(0, 'rgba(255,220,150,0.22)');
    lamp.addColorStop(0.5, 'rgba(255,196,120,0.07)');
    lamp.addColorStop(1, 'rgba(255,180,100,0)');
    g.fillStyle = lamp;
    g.fillRect(cx - reach, cy - reach, reach * 2, reach * 2);
    g.restore();
  }

  /** Chips and sparks, each a soft square in its block's colour. */
  function drawParticles(game) {
    const cam = game.camera;
    const size = TILE * cam.zoom;
    for (const p of game.particles.list) {
      const px = screenX(p.x * TILE, cam);
      const py = screenY(p.y * TILE, cam);
      const s = Math.max(1.5, p.size * size);
      g.globalAlpha = Math.max(0, Math.min(1, p.life * 1.8));
      g.fillStyle = p.color;
      if (p.glow) {
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.beginPath();
        g.arc(px, py, s, 0, Math.PI * 2);
        g.fill();
        g.restore();
      } else g.fillRect(px - s / 2, py - s / 2, s, s);
    }
    g.globalAlpha = 1;
  }

  /** A soft dark frame and the flip's white flash. */
  function drawVignette(game) {
    const vignette = g.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.36, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.92);
    vignette.addColorStop(0, 'rgba(6,10,20,0)');
    vignette.addColorStop(1, 'rgba(4,8,16,0.45)');
    g.fillStyle = vignette;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    if (game.run.flash > 0) {
      g.fillStyle = `rgba(214,242,255,${Math.min(0.5, game.run.flash * 0.7)})`;
      g.fillRect(0, 0, VIEW.width, VIEW.height);
    }
  }

  /** Paint one frame of the world; the HUD and the screens are the hud module's job. */
  function drawWorldFrame(game) {
    drawSky(game);
    drawWorld(game);
    drawParticles(game);
    drawPlayer(game);
    drawVignette(game);
  }

  return { drawWorldFrame, drawAim, screenX, screenY, roundRect };
}
