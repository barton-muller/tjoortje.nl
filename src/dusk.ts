// The dusk sky shared by every page: dithered sunset bands and criss-crossing twinkling string
// lights. The home scene (scene.ts) and the backdrop of the other pages (sky.ts) both use it.

import { rgb } from './pixel';

export const SKY = ['#241f55', '#3a2d7a', '#6a3a8e', '#a34a8f', '#d9647f', '#f2926a', '#f8c277'].map(rgb);
const BULBS = ['#ffd35a', '#ff6b6b', '#7be07b', '#6bb7ff', '#ff9ed2', '#ffb347'].map(rgb);
const WIRE = rgb('#14122e');

export const unpack = (c: number): [number, number, number] => [c & 255, (c >> 8) & 255, (c >> 16) & 255];
export const pack = (r: number, g: number, b: number) => (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;

export interface Bulb {
  x: number;
  y: number;
  color: number;
  phase: number;
}

export type Rect = (x: number, y: number, w: number, h: number, c: number) => void;
export type Setter = (x: number, y: number, c: number) => void;
export type Blender = (x: number, y: number, c: number, a: number) => void;

/** Fills rows 0..height of a w-wide buffer with the dithered sunset gradient. */
export function paintSky(px: Uint32Array, w: number, height: number) {
  const bayer = [0, 2, 3, 1];
  for (let y = 0; y < height; y++) {
    const t = Math.min(1, y / Math.max(1, height - 6)) * (SKY.length - 1);
    const lo = Math.floor(t);
    const frac = t - lo;
    for (let x = 0; x < w; x++) {
      const up = frac > bayer[(y & 1) * 2 + (x & 1)] / 4 + 0.125;
      px[y * w + x] = SKY[Math.min(SKY.length - 1, lo + (up ? 1 : 0))];
    }
  }
}

/** Draws the wires of the string lights and returns their bulbs (drawn per frame by drawBulbs). */
export function layStrings(set: Setter, w: number, skyH: number, rand: () => number): Bulb[] {
  const bulbs: Bulb[] = [];
  // endpoints as fractions of width and sky height, crossing each other
  const strings: [number, number, number, number, number][] = [
    [-0.04, 0.06, 1.04, 0.42, 0.14],
    [-0.04, 0.42, 1.04, 0.1, 0.14],
    [-0.04, 0.0, 0.62, 0.55, 0.12],
    [0.38, 0.0, 1.04, 0.62, 0.12],
    [-0.04, 0.3, 0.7, 0.04, 0.1],
    [0.3, 0.12, 1.04, 0.3, 0.12],
    [-0.04, 0.58, 0.55, 0.16, 0.1],
  ];
  const gap = w < 260 ? 7 : 8;
  for (const [fx0, fy0, fx1, fy1, sagFactor] of strings) {
    const x0 = fx0 * w;
    const y0 = fy0 * skyH;
    const x1 = fx1 * w;
    const y1 = fy1 * skyH;
    const len = Math.hypot(x1 - x0, y1 - y0);
    const sag = len * sagFactor;
    const n = Math.max(2, Math.round(len / gap));
    let prev: [number, number] | null = null;
    for (let i = 0; i <= n * 4; i++) {
      const t = i / (n * 4);
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t + 4 * sag * t * (1 - t);
      if (prev) {
        const steps = Math.max(Math.abs(x - prev[0]), Math.abs(y - prev[1]));
        for (let s = 0; s <= steps; s++) set(prev[0] + ((x - prev[0]) * s) / (steps || 1), prev[1] + ((y - prev[1]) * s) / (steps || 1), WIRE);
      }
      prev = [x, y];
      if (i % 4 === 2) bulbs.push({ x, y: y + 2, color: BULBS[Math.floor(rand() * BULBS.length)], phase: rand() * 6.28 });
    }
  }
  return bulbs;
}

/** Twinkling bulbs: lit ones get a soft glow, dim ones a darker colour. */
export function drawBulbs(set: Setter, blend: Blender, bulbs: Bulb[], t: number) {
  for (const b of bulbs) {
    const glow = 0.5 + 0.5 * Math.sin(t * 1.8 + b.phase);
    const [r, g, bl] = unpack(b.color);
    const color = glow > 0.35 ? b.color : pack(Math.round(r * 0.6), Math.round(g * 0.6), Math.round(bl * 0.6));
    if (glow > 0.35) {
      for (const [dx, dy] of [[-1, 0], [2, 0], [0, -1], [1, -1], [0, 2], [1, 2], [-1, 1], [2, 1]]) blend(b.x + dx, b.y + dy, b.color, 0.22 + 0.2 * glow);
    }
    set(b.x, b.y, color);
    set(b.x + 1, b.y, color);
    set(b.x, b.y + 1, color);
    set(b.x + 1, b.y + 1, color);
  }
}

// The Domtoren: stone shaft, belfry with clock, open lantern, little crown. Drawn in an 87-unit design
// scaled to `height`. `fade` (0..1) mixes every colour towards the night purple for a darker, farther-away tower.
export function drawDomtoren(rect: Rect, cx: number, baseY: number, height: number, fade = 0) {
  const night = unpack(rgb('#2b2250'));
  const tone = (hex: string) => {
    const [r, g, b] = unpack(rgb(hex));
    return pack(...([r, g, b].map((v, i) => Math.round(v + (night[i] - v) * fade)) as [number, number, number]));
  };
  const f = height / 87;
  const X = (dx: number) => Math.round(cx + dx * f);
  const Yy = (dy: number) => Math.round(baseY - dy * f);
  const box = (dx: number, dy: number, bw: number, bh: number, c: number) => {
    const x0 = X(dx);
    const y1 = Yy(dy);
    const y0 = Yy(dy + bh);
    rect(x0, y0, Math.max(1, X(dx + bw) - x0), Math.max(1, y1 - y0), c);
  };
  const stone = tone('#a89883');
  const stoneLight = tone('#c2b39d');
  const stoneShade = tone('#857665');
  const dark = tone('#463a40');
  box(-8, 0, 16, 3, stoneShade); // plinth
  box(-7, 3, 14, 44, stone); // shaft
  box(-7, 3, 3, 44, stoneLight);
  box(4, 3, 3, 44, stoneShade);
  for (const y of [12, 26]) {
    box(-3, y, 2, 8, dark); // tall narrow windows
    box(1, y, 2, 8, dark);
  }
  for (const y of [20, 36, 46]) box(-7, y, 14, 1, stoneShade); // string courses
  box(-6, 47, 12, 15, stone); // belfry
  box(-6, 47, 3, 15, stoneLight);
  box(3, 47, 3, 15, stoneShade);
  box(-2, 52, 4, 4, tone('#f0e8cc')); // clock
  box(0, 53, 1, 2, dark);
  box(-5, 62, 10, 1, stoneShade);
  box(-5, 63, 10, 17 - 1, stone); // lantern: pillars with dark gaps
  box(-4, 64, 2, 13, dark);
  box(2, 64, 2, 13, dark);
  box(-1, 64, 2, 13, tone('#5a4a52'));
  box(-6, 79, 12, 1, stoneShade); // cornice
  for (let i = 0; i < 6; i++) box(-3 + i * 0.5, 80 + i, 6 - i, 1, tone('#59656e')); // crown
  box(0, 86, 1, 3, tone('#e0b84a')); // vane
}
