/** Mine grid: tile types, drill times and procedural generation. */
import { rng } from "../../core/util";

export const T = {
  FLOOR: 0,
  DIRT: 1,
  ROCK: 2,
  BASALT: 3,
  BEDROCK: 4,
  ORE_COMMON: 5,
  ORE_RARE: 6,
} as const;
export type Tile = (typeof T)[keyof typeof T];

export const COLS = 26;
export const ROWS = 30;

/** Seconds to drill through with the basic drill (tier 1). Infinity = too hard. */
const BASE_DRILL: Record<Tile, number> = {
  [T.FLOOR]: 0,
  [T.DIRT]: 0.22,
  [T.ROCK]: 0.8,
  [T.BASALT]: Infinity,
  [T.BEDROCK]: Infinity,
  [T.ORE_COMMON]: 0.6,
  [T.ORE_RARE]: 0.75,
};

/** Drill time for a tile with the given drill tier (2 = diamond drill: cuts basalt, 30 % faster). */
export function drillTime(t: Tile, tier: number): number {
  if (tier < 2) return BASE_DRILL[t];
  if (t === T.BASALT) return 1.5;
  return t === T.DIRT ? BASE_DRILL[t] : BASE_DRILL[t] * 0.7;
}

/** Bombs break everything except bedrock, and basalt only with a strong enough bomb. */
export const bombBreaks = (t: Tile, breaksBasalt: boolean) =>
  t === T.DIRT || t === T.ROCK || t === T.ORE_COMMON || t === T.ORE_RARE || (breaksBasalt && t === T.BASALT);
export const isOre = (t: Tile) => t === T.ORE_COMMON || t === T.ORE_RARE;

export interface MineMap {
  tiles: Uint8Array;
  /** Remaining toughness per cell: 1 = untouched, 0 = drilled through */
  hp: Float32Array;
  pad: { c1: number; c2: number; r: number };
  spawn: { c: number; r: number };
}

export const idx = (c: number, r: number) => r * COLS + c;
export const inside = (c: number, r: number) => c >= 0 && r >= 0 && c < COLS && r < ROWS;

export function generateMine(seed: number): MineMap {
  const R = rng(seed);
  const tiles = new Uint8Array(COLS * ROWS);
  const set = (c: number, r: number, t: Tile) => {
    if (c > 0 && r > 0 && c < COLS - 1 && r < ROWS - 1) tiles[idx(c, r)] = t;
  };

  // Ground: loose regolith near the surface, solid rock deeper down
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const border = c === 0 || r === 0 || c === COLS - 1 || r === ROWS - 1;
      const depth = r / ROWS;
      tiles[idx(c, r)] = border ? T.BEDROCK : R() < 0.75 - depth * 0.7 ? T.DIRT : T.ROCK;
    }
  }

  // Random walk that paints a tile type
  const walk = (c: number, r: number, len: number, t: Tile, minRow = 1) => {
    for (let i = 0; i < len; i++) {
      if (r >= minRow) set(c, r, t);
      const d = (R() * 4) | 0;
      c += d === 0 ? 1 : d === 1 ? -1 : 0;
      r += d === 2 ? 1 : d === 3 ? -1 : 0;
      c = Math.max(1, Math.min(COLS - 2, c));
      r = Math.max(minRow, Math.min(ROWS - 2, r));
    }
  };
  const randRow = (from: number) => from + ((R() * (ROWS - 2 - from)) | 0);
  const randCol = () => 2 + ((R() * (COLS - 4)) | 0);

  // Small caves
  for (let i = 0; i < 6; i++) walk(randCol(), randRow(7), 6 + ((R() * 10) | 0), T.FLOOR, 6);
  // Basalt blobs: obstacles you must go around for now
  for (let i = 0; i < 5; i++) walk(randCol(), randRow(10), 3 + ((R() * 4) | 0), T.BASALT, 8);
  // Common ore veins
  for (let i = 0; i < 14; i++) walk(randCol(), randRow(5), 2 + ((R() * 4) | 0), T.ORE_COMMON, 5);
  // Rare ore, deeper
  for (let i = 0; i < 6; i++) walk(randCol(), randRow(Math.floor(ROWS * 0.45)), 2 + ((R() * 3) | 0), T.ORE_RARE, 10);

  // Geodes: rare ore sealed in a basalt shell. Visible, but out of reach until a better drill exists.
  for (let g = 0; g < 3; g++) {
    const gc = 3 + ((R() * (COLS - 6)) | 0);
    const gr = Math.floor(ROWS * 0.55) + ((R() * (ROWS * 0.45 - 4)) | 0);
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const ring = Math.max(Math.abs(dc), Math.abs(dr));
        set(gc + dc, gr + dr, ring === 2 ? T.BASALT : T.ORE_RARE);
      }
    }
  }

  // Crater at the surface where the lander stands
  const craterRows: [number, number, number][] = [[1, 10, 15], [2, 8, 17], [3, 8, 17], [4, 9, 16]];
  for (const [r, c1, c2] of craterRows) for (let c = c1; c <= c2; c++) set(c, r, T.FLOOR);
  // Short shaft down from the crater so the first move is obvious
  for (let r = 5; r <= 6; r++) { set(12, r, T.DIRT); set(13, r, T.DIRT); }

  const hp = new Float32Array(COLS * ROWS);
  for (let i = 0; i < tiles.length; i++) hp[i] = tiles[i] === T.FLOOR ? 0 : 1;
  return { tiles, hp, pad: { c1: 11, c2: 14, r: 3 }, spawn: { c: 12, r: 3 } };
}
