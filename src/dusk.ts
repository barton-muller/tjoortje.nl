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

// The Domtoren after the real one: a broad base and a middle stage with blind pointed arches (clock
// in the middle one), each closed by a gallery, then a narrower open lantern with two tall lancets,
// corner pinnacles, a slate spire and a cross. Warm sandstone. Drawn in a 103-unit design (x centred,
// y up from the base) scaled to `height`. `fade` (0..1) mixes every colour towards the night purple
// for a darker, farther-away tower.
export function drawDomtoren(rect: Rect, cx: number, baseY: number, height: number, fade = 0) {
  const night = unpack(rgb('#2b2250'));
  const tone = (hex: string) => {
    const [r, g, b] = unpack(rgb(hex));
    return pack(...([r, g, b].map((v, i) => Math.round(v + (night[i] - v) * fade)) as [number, number, number]));
  };
  const f = height / 103;
  const X = (dx: number) => Math.round(cx + dx * f);
  const Yy = (dy: number) => Math.round(baseY - dy * f);
  const box = (dx: number, dy: number, bw: number, bh: number, c: number) => {
    const x0 = X(dx);
    const y1 = Yy(dy);
    const y0 = Yy(dy + bh);
    rect(x0, y0, Math.max(1, X(dx + bw) - x0), Math.max(1, y1 - y0), c);
  };
  const stone = tone('#b98a5c');
  const light = tone('#d9a974');
  const shade = tone('#8a5d40');
  const dark = tone('#3a2a2e');
  const slate = tone('#59656e');
  const gold = tone('#e0b84a');
  // a pointed-arch recess: dark body with a narrower top
  const lancet = (left: number, w: number, y0: number, y1: number, c = dark) => {
    box(left, y0, w, y1 - y0 - 3, c);
    box(left + (w >= 3 ? 1 : 0.5), y1 - 3, w >= 3 ? w - 2 : 1, 3, c);
  };
  // a stage: sides lit on the left and shaded on the right, with a light cornice on top
  const stage = (half: number, y0: number, y1: number) => {
    box(-half, y0, half * 2, y1 - y0, stone);
    box(-half, y0, 2, y1 - y0, light);
    box(half - 2, y0, 2, y1 - y0, shade);
    box(-half - 0.5, y1 - 2, half * 2 + 1, 2, light);
    box(-half - 0.5, y1 - 2, half * 2 + 1, 1, shade);
  };

  box(-13, 0, 26, 2, shade); // plinth
  stage(12, 2, 31); // base
  lancet(-8, 3, 9, 28);
  lancet(-1.5, 3, 4, 28); // entrance and the tall middle bay
  lancet(5, 3, 9, 28);
  box(-2.5, 4, 5, 1, shade);
  stage(11, 31, 62); // middle stage
  lancet(-8, 3, 36, 59);
  lancet(5, 3, 36, 59);
  lancet(-2, 4, 36, 59);
  box(-2.5, 43, 5, 5, tone('#f0e8cc')); // clock
  box(0, 44, 1, 3, dark);
  box(-1, 45, 2, 1, dark);
  for (const px of [-11.5, 10.5]) box(px, 62, 1.5, 4, light); // gallery pinnacles
  for (const px of [-6, 5]) box(px, 62, 1, 2, light);
  box(-8, 62, 16, 33, stone); // lantern
  box(-8, 62, 2, 33, light);
  box(6, 62, 2, 33, shade);
  lancet(-4.5, 3, 66, 92);
  lancet(1.5, 3, 66, 92);
  box(-1, 66, 2, 26, shade); // pier between the two lancets
  box(-9, 93, 18, 2, light); // top gallery
  box(-9, 93, 18, 1, shade);
  for (const px of [-9, 7.5]) box(px, 95, 1.5, 5, light); // corner pinnacles
  for (let i = 0; i < 7; i++) box(-5 + i * 0.7, 95 + i, 10 - i * 1.4, 1, slate); // spire
  box(-0.5, 102, 1, 6, gold); // cross
  box(-1.5, 105, 3, 1, gold);
}
