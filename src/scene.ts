// Background of the home page, drawn into a low-resolution pixel buffer (like pond.ts): a cosy
// evening in Utrecht. From back to front: dusk sky with criss-crossing string lights, the Domtoren
// and canal houses, a road with a grey car (with a Spanish, Irish or Italian flag in turn), a quay
// wall and canal with a little boat, and the green hill the musicians stand on.
//
// The picture is anchored to the musicians (their feet define where the hill is), so call
// `layout()` again whenever the page layout changes (done here with a ResizeObserver).

import { pixelScale, rgb } from './pixel';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const SKY = ['#241f55', '#3a2d7a', '#6a3a8e', '#a34a8f', '#d9647f', '#f2926a', '#f8c277'].map(rgb);
const SKYLINE = rgb('#352a5c');
const BRICKS = ['#a8523f', '#b5624a', '#c4745a', '#d9c29a', '#e3cf9a', '#c98d4a', '#8d9bb0', '#9a4a3a'].map(rgb);
const ROOF = rgb('#4a3a58');
const WINDOW_DARK = rgb('#3a2c4a');
const WINDOW_LIT = rgb('#ffd36a');
const ASPHALT = rgb('#55556a');
const KERB = rgb('#8d8da0');
const QUAY = rgb('#98523f');
const QUAY_LINE = rgb('#7a3f31');
const QUAY_TOP = rgb('#c2ae90');
const WATER = [rgb('#3f6f93'), rgb('#386585'), rgb('#315a78')];
const GRASS = { rim: rgb('#a8e86e'), light: rgb('#86cc55'), base: rgb('#5fae48'), dark: rgb('#4e9a3c'), deep: rgb('#438a35') };
const FLOWERS = ['#ffffff', '#fff0a0', '#ff9ec0', '#c9a8ff'].map(rgb);
const BULBS = ['#ffd35a', '#ff6b6b', '#7be07b', '#6bb7ff', '#ff9ed2', '#ffb347'].map(rgb);
const WIRE = rgb('#14122e');

function mulberry(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const unpack = (c: number): [number, number, number] => [c & 255, (c >> 8) & 255, (c >> 16) & 255];
const pack = (r: number, g: number, b: number) => (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;

interface Bulb {
  x: number;
  y: number;
  color: number;
  phase: number;
}

interface Flag {
  w: number;
  h: number;
  at(x: number, y: number): number;
}

const R = rgb('#c60b1e');
const Y = rgb('#ffc400');
const G = rgb('#009246');
const W = rgb('#f4f4f0');
const O = rgb('#ff883e');
const IT = rgb('#ce2b37');
const FLAGS: Flag[] = [
  { w: 9, h: 6, at: (_x, y) => (y < 2 || y >= 4 ? R : Y) }, // Spain
  { w: 9, h: 6, at: (x) => (x < 3 ? G : x < 6 ? W : O) }, // Ireland
  { w: 9, h: 6, at: (x) => (x < 3 ? G : x < 6 ? W : IT) }, // Italy
];

export function startScene(canvas: HTMLCanvasElement, world: HTMLElement, players: HTMLElement[]) {
  const ctx = canvas.getContext('2d')!;
  let w = 0;
  let h = 0;
  let img: ImageData;
  let px: Uint32Array;
  let bg: Uint32Array;
  let scale = 3;
  let roadY = 0;
  let waterY = 0;
  let waterH = 0;
  let bulbs: Bulb[] = [];
  let stars: { x: number; y: number; phase: number }[] = [];
  let skyH = 0;
  let carX = -40;
  let flagIndex = 0;
  let boatX = 0;

  const set = (x: number, y: number, c: number) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < w && y < h) px[y * w + x] = c;
  };
  const rect = (x: number, y: number, rw: number, rh: number, c: number) => {
    for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) set(x + i, y + j, c);
  };
  const blend = (x: number, y: number, c: number, a: number) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const [r0, g0, b0] = unpack(px[y * w + x]);
    const [r1, g1, b1] = unpack(c);
    px[y * w + x] = pack(Math.round(r0 + (r1 - r0) * a), Math.round(g0 + (g1 - g0) * a), Math.round(b0 + (b1 - b0) * a));
  };

  // ------------------------------------------------------------------ static layers

  function sky() {
    const bayer = [0, 2, 3, 1];
    for (let y = 0; y < roadY; y++) {
      const t = Math.min(1, y / Math.max(1, roadY - 6)) * (SKY.length - 1);
      const lo = Math.floor(t);
      const frac = t - lo;
      for (let x = 0; x < w; x++) {
        const up = frac > bayer[(y & 1) * 2 + (x & 1)] / 4 + 0.125;
        px[y * w + x] = SKY[Math.min(SKY.length - 1, lo + (up ? 1 : 0))];
      }
    }
  }

  function skyline(rand: () => number) {
    let x = -4;
    while (x < w) {
      const bw = 5 + Math.floor(rand() * 7);
      const bh = 8 + Math.floor(rand() * 10);
      rect(x, roadY - 22 - bh + 14, bw, bh + 10, SKYLINE);
      if (rand() < 0.3) rect(x + Math.floor(bw / 2), roadY - 22 - bh + 11, 1, 3, SKYLINE); // little spire
      x += bw;
    }
  }

  // The Domtoren: stone shaft, belfry with clock, open lantern, little crown. Drawn in an 87-unit design, scaled by f.
  function domtoren(cx: number, baseY: number, height: number) {
    const f = height / 87;
    const X = (dx: number) => Math.round(cx + dx * f);
    const Yy = (dy: number) => Math.round(baseY - dy * f);
    const box = (dx: number, dy: number, bw: number, bh: number, c: number) => {
      const x0 = X(dx);
      const y1 = Yy(dy);
      const y0 = Yy(dy + bh);
      rect(x0, y0, Math.max(1, X(dx + bw) - x0), Math.max(1, y1 - y0), c);
    };
    const stone = rgb('#a89883');
    const stoneLight = rgb('#c2b39d');
    const stoneShade = rgb('#857665');
    const dark = rgb('#463a40');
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
    box(-2, 52, 4, 4, rgb('#f0e8cc')); // clock
    box(0, 53, 1, 2, dark);
    box(-5, 62, 10, 1, stoneShade);
    box(-5, 63, 10, 17 - 1, stone); // lantern: pillars with dark gaps
    box(-4, 64, 2, 13, dark);
    box(2, 64, 2, 13, dark);
    box(-1, 64, 2, 13, rgb('#5a4a52'));
    box(-6, 79, 12, 1, stoneShade); // cornice
    for (let i = 0; i < 6; i++) box(-3 + i * 0.5, 80 + i, 6 - i, 1, rgb('#59656e')); // crown
    box(0, 86, 1, 3, rgb('#e0b84a')); // vane
  }

  function houses(rand: () => number) {
    let x = -2;
    const base = roadY;
    while (x < w + 4) {
      const bw = 6 + Math.floor(rand() * 4);
      const bh = 14 + Math.floor(rand() * 10);
      const c = BRICKS[Math.floor(rand() * BRICKS.length)];
      const top = base - bh;
      rect(x, top, bw, bh, c);
      // stepped gable
      const kind = Math.floor(rand() * 3);
      if (kind === 0) {
        rect(x + 1, top - 1, bw - 2, 1, c);
        rect(x + 2, top - 2, bw - 4, 1, c);
        rect(x + Math.floor(bw / 2) - 1, top - 3, 2, 1, c);
      } else if (kind === 1) {
        rect(x, top - 1, bw, 1, ROOF);
        rect(x + 1, top - 2, bw - 2, 1, ROOF);
        rect(x + 2, top - 3, bw - 4, 1, ROOF);
      } else {
        rect(x + 1, top - 1, bw - 2, 1, c);
        rect(x + Math.floor(bw / 2) - 1, top - 2, 2, 1, c);
      }
      for (let wy = top + 3; wy < base - 3; wy += 5) {
        for (let wx = x + 1; wx + 1 < x + bw; wx += 3) {
          const lit = rand() < 0.45;
          rect(wx, wy, 2, 3, lit ? WINDOW_LIT : WINDOW_DARK);
          if (lit) set(wx, wy + 3, rgb('#c88a30'));
        }
      }
      x += bw + (rand() < 0.2 ? 1 : 0);
    }
    // a few trees along the quay
    for (let i = 0; i < Math.max(3, Math.round(w / 90)); i++) {
      const tx = Math.floor(rand() * w);
      rect(tx, base - 8, 1, 6, rgb('#4a3322'));
      for (let dy = -5; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (dx * dx + dy * dy * 1.3 <= 19) set(tx + dx, base - 12 + dy, (dx + dy) & 1 ? rgb('#2f6b3a') : rgb('#3a7d44'));
    }
  }

  function road() {
    rect(0, roadY, w, 8, ASPHALT);
    rect(0, roadY, w, 1, KERB);
    for (let x = 0; x < w; x += 12) rect(x, roadY + 4, 5, 1, rgb('#d8d2a0'));
  }

  function quayAndWater(rand: () => number) {
    const qy = roadY + 8;
    rect(0, qy, w, 14, QUAY);
    rect(0, qy, w, 1, QUAY_TOP);
    for (let y = qy + 2; y < qy + 14; y += 3) {
      rect(0, y, w, 1, QUAY_LINE);
      for (let x = ((y / 3) | 0) % 2 ? 2 : 0; x < w; x += 5) set(x, y - 1, QUAY_LINE);
    }
    // werf cellars: dark arches, some with a warm light
    for (let x = 6; x < w; x += 22) {
      const lit = rand() < 0.5;
      rect(x, qy + 5, 6, 9, lit ? rgb('#c98a3a') : rgb('#2a1a22'));
      rect(x + 1, qy + 3, 4, 2, lit ? rgb('#c98a3a') : rgb('#2a1a22'));
      rect(x + 2, qy + 2, 2, 1, lit ? rgb('#c98a3a') : rgb('#2a1a22'));
      if (lit) rect(x + 2, qy + 7, 2, 5, rgb('#ffd36a'));
    }
    waterY = qy + 14;
    for (let y = waterY; y < waterY + waterH; y++) {
      for (let x = 0; x < w; x++) px[y * w + x] = WATER[Math.min(2, Math.floor(((y - waterY) / waterH) * 3))];
    }
  }

  function hill(hillY: (x: number) => number, rand: () => number) {
    for (let x = 0; x < w; x++) {
      const top = Math.round(hillY(x));
      for (let y = Math.max(0, top); y < h; y++) {
        const d = y - top;
        const band = ((y - top) >> 3) % 3;
        px[y * w + x] = d < 1 ? GRASS.rim : d < 3 ? GRASS.light : band === 0 ? GRASS.base : band === 1 ? ((x + y) & 1 ? GRASS.base : GRASS.dark) : GRASS.dark;
      }
    }
    const area = w * h;
    for (let i = 0; i < area / 110; i++) {
      const x = Math.floor(rand() * w);
      const y = Math.floor(hillY(x)) + 4 + Math.floor(rand() * (h - hillY(x)));
      if (y >= h) continue;
      set(x, y, GRASS.deep);
      set(x + 1, y, GRASS.deep);
      set(x, y - 1, GRASS.light);
    }
    for (let i = 0; i < area / 260; i++) {
      const x = Math.floor(rand() * w);
      const y = Math.floor(hillY(x)) + 5 + Math.floor(rand() * Math.max(1, h - hillY(x) - 5));
      if (y >= h - 1) continue;
      const c = FLOWERS[Math.floor(rand() * FLOWERS.length)];
      set(x, y, c);
      set(x - 1, y, c);
      set(x + 1, y, c);
      set(x, y - 1, c);
      set(x, y + 1, c);
      set(x, y, rgb('#f2b134'));
    }
  }

  function lightStrings(rand: () => number) {
    bulbs = [];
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
          // wire: connect with a thin dark line
          const steps = Math.max(Math.abs(x - prev[0]), Math.abs(y - prev[1]));
          for (let s = 0; s <= steps; s++) set(prev[0] + ((x - prev[0]) * s) / (steps || 1), prev[1] + ((y - prev[1]) * s) / (steps || 1), WIRE);
        }
        prev = [x, y];
        if (i % 4 === 2) bulbs.push({ x, y: y + 2, color: BULBS[Math.floor(rand() * BULBS.length)], phase: rand() * 6.28 });
      }
    }
  }

  function layout() {
    const cssW = world.clientWidth;
    const cssH = world.offsetHeight;
    if (!cssW || !cssH) return;
    scale = pixelScale().scale;
    w = Math.ceil(cssW / scale);
    h = Math.ceil(cssH / scale);
    canvas.width = w;
    canvas.height = h;
    canvas.style.width = `${w * scale}px`;
    canvas.style.height = `${h * scale}px`;
    img = ctx.createImageData(w, h);
    px = new Uint32Array(img.data.buffer);

    const worldBox = world.getBoundingClientRect();
    const boxes = players.map((p) => p.getBoundingClientRect());
    const feet = Math.max(...boxes.map((b) => b.bottom)) - worldBox.top;
    const playerX = boxes.map((b) => (b.left + b.width / 2 - worldBox.left) / scale);
    const cx = w / 2;
    const k = Math.min(26, Math.max(10, w * 0.045));
    const n = Math.abs(playerX[0] - cx) / (w / 2);
    const standY = feet / scale - 5; // grass shows around their feet
    const crest = standY - k * n * n;
    const hillY = (x: number) => crest + k * ((x - cx) / (w / 2)) ** 2;

    waterH = 14;
    roadY = Math.round(standY - waterH - 14 - 8 + 4);
    skyH = Math.max(20, roadY - 24);

    const rand = mulberry(7);
    sky();
    skyline(rand);
    const towerX = cssW < 720 ? w * 0.5 : w * 0.15;
    domtoren(towerX, roadY - 6, Math.min(88, Math.max(36, roadY * 0.62)));
    houses(rand);
    road();
    quayAndWater(rand);
    lightStrings(rand);
    hill(hillY, rand);
    stars = Array.from({ length: Math.round(w / 12) }, () => ({ x: Math.floor(rand() * w), y: Math.floor(rand() * skyH * 0.5), phase: rand() * 6.28 }));
    bg = px.slice();
    boatX = w * 0.3;
    draw(0);
  }

  // ------------------------------------------------------------------ dynamic layers

  function drawCar(x: number, t: number) {
    const y = roadY + 1;
    const body = rgb('#9aa1ad');
    const lower = rgb('#6f7684');
    const glass = rgb('#bfe3f5');
    const xi = Math.round(x);
    rect(xi + 1, y + 4, 24, 4, body); // body
    rect(xi, y + 5, 26, 3, body);
    rect(xi + 2, y + 7, 22, 1, lower);
    rect(xi + 6, y, 12, 4, rgb('#8c93a0')); // cabin
    rect(xi + 5, y + 1, 1, 3, rgb('#8c93a0'));
    rect(xi + 18, y + 1, 2, 3, rgb('#8c93a0'));
    rect(xi + 7, y + 1, 4, 3, glass);
    rect(xi + 12, y + 1, 5, 3, glass);
    rect(xi + 11, y + 1, 1, 3, rgb('#8c93a0'));
    rect(xi + 25, y + 5, 1, 2, rgb('#ffe27a')); // headlight
    rect(xi, y + 5, 1, 2, rgb('#d9453a')); // tail light
    for (const wx of [5, 19]) {
      rect(xi + wx - 1, y + 7, 4, 3, rgb('#1c1c24'));
      set(xi + wx + ((Math.floor(t * 14) % 2) ? 0 : 1), y + 8, rgb('#cfd3da'));
    }
    // flag on a pole, fluttering backwards
    rect(xi + 9, y - 8, 1, 8, rgb('#d8d8d8'));
    const flag = FLAGS[flagIndex % FLAGS.length];
    for (let fx = 0; fx < flag.w; fx++) {
      const wave = Math.round(Math.sin(t * 9 - fx * 0.8) * (0.3 + fx * 0.12));
      for (let fy = 0; fy < flag.h; fy++) set(xi + 9 - 1 - fx, y - 8 + fy + wave, flag.at(flag.w - 1 - fx, fy));
    }
  }

  function drawBoat(x: number, t: number) {
    const y = waterY + 3 + Math.round(Math.sin(t * 1.4));
    const xi = Math.round(x);
    const widths = [24, 22, 18, 13];
    widths.forEach((bw, i) => rect(xi + Math.floor((24 - bw) / 2), y + i, bw, 1, i === 1 ? rgb('#efe9d6') : rgb('#7b4a2a')));
    rect(xi + 4, y - 5, 1, 5, rgb('#4a2f1a')); // canopy poles
    rect(xi + 19, y - 5, 1, 5, rgb('#4a2f1a'));
    rect(xi + 2, y - 7, 21, 2, rgb('#efe9d6')); // canopy
    for (let cx = 3; cx < 22; cx += 4) rect(xi + cx, y - 7, 2, 2, rgb('#cf4a3c'));
    const skin = [rgb('#f2c9a5'), rgb('#d9a583'), rgb('#f6d3b0')];
    [7, 11, 15].forEach((px0, i) => {
      rect(xi + px0, y - 2, 2, 2, skin[i]);
      rect(xi + px0, y, 2, 1, [rgb('#cf4a3c'), rgb('#2f7fd0'), rgb('#f2b134')][i]);
    });
    for (let i = 0; i < 14; i++) blend(xi + 4 + i, y + 4 + (i & 1), rgb('#1e3f58'), 0.5); // reflection
  }

  function draw(t: number) {
    px.set(bg);

    for (const s of stars) if (Math.sin(t * 1.5 + s.phase) > 0.2) blend(s.x, s.y, rgb('#fff8e0'), 0.9);

    // water sparkles (warm, reflecting the lights)
    for (let i = 0; i < w / 5; i++) {
      const x = (i * 53 + Math.floor(t * 2 + i * 3) * 7) % w;
      const y = waterY + ((i * 7) % waterH);
      if (Math.sin(t * 2.2 + i * 1.7) > 0.55) set(x, y, i % 3 ? rgb('#ffe9a8') : rgb('#cfe9f5'));
    }

    drawBoat(boatX, t);
    drawCar(carX, t);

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
    ctx.putImageData(img, 0, 0);
  }

  let last = performance.now();
  function frame(now: number) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    carX += dt * 22;
    if (carX > w + 10) {
      carX = -34;
      flagIndex++;
    }
    boatX += dt * 4;
    if (boatX > w + 10) boatX = -30;
    draw(now / 1000);
    requestAnimationFrame(frame);
  }

  layout();
  new ResizeObserver(layout).observe(world);
  for (const p of players) new ResizeObserver(layout).observe(p);
  if (!reduceMotion) {
    carX = -34;
    requestAnimationFrame(frame);
  } else {
    carX = w * 0.55;
    draw(0);
  }
}
