/**
 * 3/4 view drawing for the mine. Each cell is 16 px wide and 12 px deep on screen.
 * A solid block shows its top face lifted 8 px plus an 8 px front face, so walls have height.
 * Draw order: all floors first, then row by row (blocks, then the things standing in that row),
 * so a block in a lower row hides the feet of anything behind it.
 */
import type { MineDef, MinePalette, Mineral } from "../../data/mines";
import { T, type Tile } from "./mineMap";

export const TW = 16;
export const TD = 12;
export const WALL = 8;

/** Stable per-cell pseudo random number 0..n-1, for texture speckles. */
export const hash = (c: number, r: number, k: number, n: number) =>
  ((((c * 73856093) ^ (r * 19349663) ^ (k * 83492791)) >>> 0) % n);

export function drawFloor(x: CanvasRenderingContext2D, sx: number, sy: number, c: number, r: number, pal: MinePalette, shadowAbove: boolean): void {
  x.fillStyle = (c + r) % 2 ? pal.floor : pal.floorDark;
  x.fillRect(sx, sy, TW, TD);
  x.fillStyle = pal.speck;
  for (let k = 0; k < 3; k++) x.fillRect(sx + hash(c, r, k, 15), sy + hash(c, r, k + 7, 11), 1, 1);
  if (shadowAbove) {
    // Contact shadow under the wall behind
    x.fillStyle = "rgba(0,0,0,.45)";
    x.fillRect(sx, sy, TW, 3);
  }
}

export function drawPad(x: CanvasRenderingContext2D, sx: number, sy: number, c: number, pal: MinePalette): void {
  x.fillStyle = pal.pad;
  for (let i = 0; i < TW; i += 4) x.fillRect(sx + i + ((c % 2) * 2), sy + TD - 3, 2, 2);
  x.fillRect(sx, sy + 1, TW, 1);
}

function faceColors(t: Tile, pal: MinePalette): [string, string] {
  switch (t) {
    case T.DIRT: return [pal.dirtTop, pal.dirtFront];
    case T.BASALT: return [pal.basaltTop, pal.basaltFront];
    case T.BEDROCK: return [pal.bedrockTop, pal.bedrockFront];
    default: return [pal.rockTop, pal.rockFront];
  }
}

export function drawBlock(
  x: CanvasRenderingContext2D, sx: number, sy: number, c: number, r: number, t: Tile,
  def: MineDef, damage: number, time: number,
): void {
  const pal = def.palette;
  const [top, front] = faceColors(t, pal);
  const ty = sy - WALL;
  // top face
  x.fillStyle = top;
  x.fillRect(sx, ty, TW, TD);
  // front face with a lit edge
  x.fillStyle = front;
  x.fillRect(sx, ty + TD, TW, WALL);
  x.fillStyle = "rgba(255,255,255,.12)";
  x.fillRect(sx, ty, TW, 1);
  x.fillStyle = "rgba(0,0,0,.25)";
  x.fillRect(sx, ty + TD, TW, 1);

  // texture
  x.fillStyle = "rgba(0,0,0,.22)";
  for (let k = 0; k < (t === T.DIRT ? 5 : 3); k++) x.fillRect(sx + hash(c, r, k, 14) + 1, ty + hash(c, r, k + 3, 10) + 1, t === T.DIRT ? 1 : 2, 1);
  if (t === T.BASALT) {
    x.fillStyle = "rgba(160,180,255,.18)";
    x.fillRect(sx + 3, ty + 4, 6, 1);
    x.fillRect(sx + 9, ty + 8, 4, 1);
  }
  if (t === T.BEDROCK) {
    x.fillStyle = "rgba(255,255,255,.05)";
    x.fillRect(sx + 2, ty + 2, 12, 8);
  }

  // ore crystals
  if (t === T.ORE_COMMON || t === T.ORE_RARE) {
    const m: Mineral = t === T.ORE_RARE ? def.rare : def.common;
    const n = t === T.ORE_RARE ? 3 : 4;
    for (let k = 0; k < n; k++) {
      const gx = sx + 2 + hash(c, r, k + 11, 11), gy = ty + 2 + hash(c, r, k + 17, 7);
      x.fillStyle = m.color;
      x.fillRect(gx, gy, 2, 2);
      // crystals also show on the front face
      if (k < 2) x.fillRect(sx + 3 + hash(c, r, k + 23, 9), ty + TD + 2 + hash(c, r, k, 4), 2, 1);
    }
    if (Math.floor(time * 2 + hash(c, r, 5, 10)) % 7 === 0) {
      x.fillStyle = m.glint;
      x.fillRect(sx + 2 + hash(c, r, 11, 11), ty + 2 + hash(c, r, 17, 7), 1, 1);
    }
  }

  // cracks while drilling
  if (damage > 0) {
    x.fillStyle = "rgba(0,0,0,.6)";
    const steps = Math.ceil(damage * 6);
    let px = sx + 8, py = ty + 6;
    for (let i = 0; i < steps; i++) {
      px += (hash(c, r, i + 31, 5) - 2);
      py += (hash(c, r, i + 41, 3) - 1);
      x.fillRect(px, py, 2, 1);
      x.fillRect(sx + 16 - (px - sx), py + 1, 1, 1);
    }
  }
}

const ASTRO: string[] = [
  "..WWW..",
  ".WVVVW.",
  ".WVVVW.",
  "..WWW..",
  "BWWWWWB",
  "BWWOWWB",
  ".WWWWW.",
  ".WW.WW.",
  ".WW.WW.",
  ".DD.DD.",
];
const ASTRO_COLORS: Record<string, string> = { W: "#e8e4d6", V: "#6fe3ff", B: "#8a8fab", O: "#ffb347", D: "#4a4e66" };

/** Astronaut: feet at (fx, fy). facing.dy < 0 shows the backpack instead of the visor. */
export function drawAstronaut(
  x: CanvasRenderingContext2D, fx: number, fy: number, facing: { dx: number; dy: number },
  walkPhase: number, drilling: boolean, time: number,
): void {
  // shadow
  x.fillStyle = "rgba(0,0,0,.45)";
  x.fillRect(fx - 4, fy - 1, 8, 2);
  const ox = Math.round(fx - 3.5), oy = Math.round(fy - 10 - (walkPhase > 0.5 ? 1 : 0));
  const back = facing.dy < 0;
  for (let r = 0; r < ASTRO.length; r++) {
    for (let c = 0; c < 7; c++) {
      let ch = ASTRO[r][c];
      if (ch === ".") continue;
      if (back && ch === "V") ch = "B";
      // walking: alternate which leg is lifted
      if (r >= 7 && walkPhase > 0 && ((c < 3) === walkPhase > 0.5) && r === 9) continue;
      x.fillStyle = ASTRO_COLORS[ch];
      x.fillRect(ox + c, oy + r, 1, 1);
    }
  }
  // drill arm
  const hx = fx + facing.dx * 5, hy = fy - 5 + facing.dy * 3;
  x.fillStyle = "#8a8fab";
  x.fillRect(Math.round(hx) - 1, Math.round(hy) - 1, 2, 2);
  if (drilling && Math.floor(time * 20) % 2) {
    x.fillStyle = "#ffb347";
    x.fillRect(Math.round(hx + facing.dx * 2), Math.round(hy + facing.dy * 2), 1, 1);
  }
}

export function drawBomb(x: CanvasRenderingContext2D, cx: number, fy: number, fuse: number, time: number): void {
  x.fillStyle = "rgba(0,0,0,.45)";
  x.fillRect(cx - 3, fy - 1, 6, 2);
  x.fillStyle = "#2b2e3f";
  x.fillRect(cx - 3, fy - 7, 6, 6);
  x.fillRect(cx - 2, fy - 8, 4, 8);
  x.fillStyle = "#4a4e66";
  x.fillRect(cx - 2, fy - 6, 1, 2);
  const fast = fuse < 0.8;
  if (Math.floor(time * (fast ? 16 : 6)) % 2) {
    x.fillStyle = fast ? "#ff6b4a" : "#ffb347";
    x.fillRect(cx + 1, fy - 10, 2, 2);
  }
}

export function drawPickup(x: CanvasRenderingContext2D, cx: number, fy: number, m: Mineral, time: number): void {
  const bob = Math.round(Math.sin(time * 4 + cx) * 1);
  x.fillStyle = "rgba(0,0,0,.4)";
  x.fillRect(cx - 2, fy - 1, 4, 1);
  x.fillStyle = m.color;
  x.fillRect(cx - 2, fy - 6 + bob, 4, 3);
  x.fillRect(cx - 1, fy - 7 + bob, 2, 5);
  x.fillStyle = m.glint;
  x.fillRect(cx - 1, fy - 6 + bob, 1, 1);
}
