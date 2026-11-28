// Every tuning number and every block kind of FLIPSTEAD in one place: the size of the drawing
// surface, the two islands' world, the player's body, the goal, and each block's look and rules.
// Tiles are the unit of length; seconds the unit of time.

/** The fixed simulation step, in seconds. */
export const STEP = 1 / 60;
/** The drawing surface in pixels; the canvas is scaled to the window by the page. */
export const VIEW = { width: 1280, height: 720 };
/** One tile on screen, in pixels, at camera zoom 1. */
export const TILE = 32;
/** The world, in tiles: wide enough to walk, tall enough to hold two islands and the void between. */
export const WORLD = { width: 168, height: 76 };
/** The ground island's surface, and the sky island's underside, in tile rows. */
export const GROUND_SURFACE = 56;
export const SKY_UNDERSIDE = 20;

/** The goal: sun shards hidden on both islands. */
export const SHARDS = 6;
/** Lives before the run ends, and seconds of mercy after a respawn. */
export const LIVES = 3;
export const RESPAWN_MERCY = 1.4;
/** How long a gravity flip takes to become ready again, in seconds. */
export const FLIP_COOLDOWN = 0.55;

export const AIR = 0;
export const GRASS = 1;
export const DIRT = 2;
export const STONE = 3;
export const AMBER = 4;
export const BARK = 5;
export const CANOPY = 6;
export const SHARD = 7;
export const LAVA = 8;
export const BEDROCK = 9;
export const LANTERN = 10;

/**
 * Every block kind: its name, whether it stops the player, whether it can be mined and what it
 * drops, how many points it is worth, and the flat colours its tile texture is painted from.
 */
export const BLOCKS = [];
BLOCKS[AIR] = { name: 'Air', solid: false, mine: false, drop: AIR, points: 0, colors: {} };
BLOCKS[GRASS] = {
  name: 'Turf', solid: true, mine: true, drop: DIRT, points: 5,
  colors: { base: '#5a4230', soil: '#6b4a2f', top: '#5aa64c', blade: '#7fce62' },
};
BLOCKS[DIRT] = { name: 'Soil', solid: true, mine: true, drop: DIRT, points: 5, colors: { base: '#6b4a2f', light: '#845c3b', dark: '#513723' } };
BLOCKS[STONE] = { name: 'Slate', solid: true, mine: true, drop: STONE, points: 8, colors: { base: '#5f6774', light: '#79828f', dark: '#454c57' } };
BLOCKS[AMBER] = { name: 'Amber ore', solid: true, mine: true, drop: AMBER, points: 60, colors: { base: '#5f6774', light: '#c58434', dark: '#8a5a22', glow: '#ffc46b' } };
BLOCKS[BARK] = { name: 'Bark', solid: true, mine: true, drop: BARK, points: 10, colors: { base: '#60412c', light: '#7d573a', dark: '#432c1e' } };
BLOCKS[CANOPY] = { name: 'Canopy', solid: true, mine: true, drop: CANOPY, points: 6, colors: { base: '#33704a', light: '#4f9a63', dark: '#235033' } };
BLOCKS[SHARD] = { name: 'Sun shard', solid: true, mine: true, drop: SHARD, points: 500, colors: { base: '#4a5260', light: '#ffe9a4', dark: '#c99a3f', glow: '#fff4c8' } };
BLOCKS[LAVA] = { name: 'Ember flow', solid: false, mine: false, drop: AIR, points: 0, colors: { base: '#e2571f', light: '#ffb24a', dark: '#a12f14' } };
BLOCKS[BEDROCK] = { name: 'Rootstone', solid: true, mine: false, drop: AIR, points: 0, colors: { base: '#2b303c', light: '#3b4250', dark: '#1b1f27' } };
BLOCKS[LANTERN] = { name: 'Lantern stone', solid: true, mine: true, drop: LANTERN, points: 12, colors: { base: '#3d4657', light: '#ffd883', dark: '#7a5a2a', glow: '#ffdf9b' } };

/** The five blocks the hotbar can place, in slot order (keys 1 to 5). */
export const HOTBAR = [DIRT, STONE, BARK, CANOPY, LANTERN];
/** What the pack starts with, so a fresh run can build at once. */
export const STARTING_PACK = { [DIRT]: 24, [STONE]: 12, [BARK]: 0, [CANOPY]: 0, [LANTERN]: 2 };

/** The runner's body and movement, in tiles and seconds. */
export const PLAYER = {
  width: 0.72,
  height: 1.55,
  speed: 8.2,
  jump: 12.6,
  gravity: 36,
  terminal: 27,
  reach: 5.5,
  mineEvery: 0.085,
  placeEvery: 0.12,
};
/** The best score kept between visits. */
export const BEST_KEY = 'flipstead-best';
/** How many points the run's remaining lives are worth at the end. */
export const LIFE_BONUS = 250;
