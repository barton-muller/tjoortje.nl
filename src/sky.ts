// Backdrop of every page except the home page: the same dusk sky as the home scene (dusk.ts) with
// twinkling stars and string lights, and a dark silhouette of Utrecht along the bottom edge.
// Drawn into a low-resolution pixel buffer scaled up with CSS (see docs/pixel-art.md).

import '@fontsource/press-start-2p';
import './style.css';
import { drawBulbs, layStrings, pack, paintSky, unpack, type Bulb } from './dusk';
import { pixelScale, rgb } from './pixel';
import { mulberry } from './random';

const SILHOUETTE = [rgb('#2b2250'), rgb('#352a5c')];
const WINDOW_LIT = rgb('#ffd36a');
const STAR = rgb('#fff8e0');

const canvas = document.getElementById('sky') as HTMLCanvasElement | null;
if (canvas) start(canvas);

function start(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w = 0;
  let h = 0;
  let img: ImageData;
  let px: Uint32Array;
  let bg: Uint32Array;
  let bulbs: Bulb[] = [];
  let stars: { x: number; y: number; phase: number }[] = [];

  const set = (x: number, y: number, c: number) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < w && y < h) px[y * w + x] = c;
  };
  const blend = (x: number, y: number, c: number, a: number) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const [r0, g0, b0] = unpack(px[y * w + x]);
    const [r1, g1, b1] = unpack(c);
    px[y * w + x] = pack(Math.round(r0 + (r1 - r0) * a), Math.round(g0 + (g1 - g0) * a), Math.round(b0 + (b1 - b0) * a));
  };

  // Gabled canal houses and a church tower, darker than the sky, a few lit windows.
  function silhouette(rand: () => number) {
    const base = h - 1;
    const tower = Math.round(w * 0.16);
    let x = -3;
    while (x < w) {
      const bw = 6 + Math.floor(rand() * 6);
      const bh = 10 + Math.floor(rand() * 12);
      const c = SILHOUETTE[Math.floor(rand() * 2)];
      for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) set(x + i, base - j, c);
      for (let step = 0; step < Math.floor(bw / 2); step++) for (let i = step; i < bw - step; i++) set(x + i, base - bh - step, c); // stepped gable
      for (let j = 3; j < bh - 2; j += 4) for (let i = 1; i < bw - 1; i += 3) if (rand() < 0.4) set(x + i, base - j, WINDOW_LIT);
      x += bw;
    }
    const th = Math.min(60, Math.round(h * 0.2));
    for (let j = 0; j < th; j++) for (let i = 0; i < 7; i++) set(tower + i, base - j, SILHOUETTE[0]);
    for (let j = 0; j < 8; j++) for (let i = 1; i < 6; i++) set(tower + i, base - th - j, SILHOUETTE[0]);
    set(tower + 3, base - th - 9, SILHOUETTE[0]);
    set(tower + 3, base - th + 10, WINDOW_LIT);
  }

  function resize() {
    if (!window.innerWidth || !window.innerHeight) return; // some browsers report 0x0 right after load
    const scale = pixelScale().scale;
    w = Math.ceil(window.innerWidth / scale);
    h = Math.ceil(window.innerHeight / scale);
    canvas.width = w;
    canvas.height = h;
    canvas.style.width = `${w * scale}px`;
    canvas.style.height = `${h * scale}px`;
    img = ctx.createImageData(w, h);
    px = new Uint32Array(img.data.buffer);
    const rand = mulberry(11);
    paintSky(px, w, h);
    silhouette(rand);
    bulbs = layStrings(set, w, h * 0.7, rand);
    stars = Array.from({ length: Math.round(w / 8) }, () => ({ x: Math.floor(rand() * w), y: Math.floor(rand() * h * 0.45), phase: rand() * 6.28 }));
    bg = px.slice();
    draw(0);
  }

  function draw(t: number) {
    px.set(bg);
    for (const s of stars) if (Math.sin(t * 1.5 + s.phase) > 0.2) blend(s.x, s.y, STAR, 0.9);
    drawBulbs(set, blend, bulbs, t);
    ctx.putImageData(img, 0, 0);
  }

  function frame(now: number) {
    draw(now / 1000);
    requestAnimationFrame(frame);
  }

  window.addEventListener('resize', resize);
  resize();
  if (!reduceMotion) requestAnimationFrame(frame);
}
