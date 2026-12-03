// Pixel-art pond: the whole picture is drawn into a small pixel buffer and scaled up with CSS
// (image-rendering: pixelated). Lily pads drift, click the water for a ripple and a heart.
// Placeholder-level art: replace freely, but keep the technique (see docs/pixel-art.md).

import '@fontsource/press-start-2p';
import './style.css';
import { pixelScale, rgb } from './pixel';

const WATER = [rgb('#3b8bb0'), rgb('#4599bd')];
const GLINT = rgb('#8fd0e8');
const PAD = { edge: rgb('#2f6b2a'), body: rgb('#519a3a'), shine: rgb('#86c452') };
const RIPPLE = rgb('#cfeefa');
const HEART = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
const HEART_COLORS = [rgb('#e0457b'), rgb('#ff7aa8')];
const HEART_SECONDS = 4;
const RIPPLE_SECONDS = 1.6;

interface Pad { x: number; y: number; r: number; vx: number; vy: number }
interface Heart { x: number; y: number; age: number }
interface Ripple { x: number; y: number; age: number }

const canvas = document.getElementById('pond') as HTMLCanvasElement | null;
if (canvas) start(canvas);

function start(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w = 0;
  let h = 0;
  let scale = 1;
  let img: ImageData;
  let px: Uint32Array;
  let pads: Pad[] = [];
  const hearts: Heart[] = [];
  const ripples: Ripple[] = [];

  function resize() {
    if (!window.innerWidth || !window.innerHeight) return; // some browsers report 0x0 right after load
    scale = pixelScale().scale;
    w = Math.ceil(window.innerWidth / scale);
    h = Math.ceil(window.innerHeight / scale);
    canvas.width = w;
    canvas.height = h;
    canvas.style.width = `${w * scale}px`;
    canvas.style.height = `${h * scale}px`;
    img = ctx.createImageData(w, h);
    px = new Uint32Array(img.data.buffer);
    pads = Array.from({ length: Math.max(4, Math.round((w * h) / 1800)) }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 5 + Math.floor(Math.random() * 4),
      vx: (Math.random() - 0.5) * 3,
      vy: (Math.random() - 0.5) * 3,
    }));
    draw(0);
  }

  const set = (x: number, y: number, c: number) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < w && y < h) px[y * w + x] = c;
  };

  function drawPad(p: Pad) {
    const r2 = p.r * p.r;
    for (let dy = -p.r; dy <= p.r; dy++) {
      for (let dx = -p.r; dx <= p.r; dx++) {
        const d = dx * dx + dy * dy;
        if (d > r2 || (dx > 1 && Math.abs(dy) <= 1)) continue; // notch on the right
        const c = d > (p.r - 1) * (p.r - 1) ? PAD.edge : d < r2 / 4 && dx < 0 && dy < 0 ? PAD.shine : PAD.body;
        set(p.x + dx, p.y + dy, c);
      }
    }
  }

  function drawHeart(hr: Heart) {
    const fade = hr.age / HEART_SECONDS;
    if (fade > 0.75 && Math.floor(hr.age * 10) % 2) return; // blink out
    HEART.forEach((row, ry) =>
      [...row].forEach((ch, rx) => ch === 'X' && set(hr.x - 3 + rx, hr.y - 3 + ry, HEART_COLORS[rx + ry < 3 && rx < 3 ? 1 : 0])),
    );
  }

  function drawRipple(rp: Ripple) {
    const r = (rp.age / RIPPLE_SECONDS) * 14;
    for (let a = 0; a < 64; a++) {
      const t = (a / 64) * Math.PI * 2;
      set(rp.x + Math.cos(t) * r, rp.y + Math.sin(t) * r * 0.6, RIPPLE);
    }
  }

  function draw(t: number) {
    const wave = Math.floor(t * 2);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const glint = ((x >> 1) * 7 + y * 3 + wave * 5) % 53 === 0;
        px[y * w + x] = glint ? GLINT : WATER[(x + y) & 1 && y % 3 === 0 ? 1 : 0];
      }
    }
    ripples.forEach(drawRipple);
    pads.forEach(drawPad);
    hearts.forEach(drawHeart);
    ctx.putImageData(img, 0, 0);
  }

  function update(dt: number) {
    for (const p of pads) {
      p.x = (p.x + p.vx * dt + w + p.r * 2) % (w + p.r * 2);
      p.y = (p.y + p.vy * dt + h + p.r * 2) % (h + p.r * 2);
    }
    for (const hr of hearts) {
      hr.age += dt;
      hr.y -= 6 * dt;
      hr.x += Math.sin(hr.age * 3) * 4 * dt;
    }
    for (const rp of ripples) rp.age += dt;
    const alive = <T extends { age: number }>(list: T[], max: number) => {
      for (let i = list.length - 1; i >= 0; i--) if (list[i].age > max) list.splice(i, 1);
    };
    alive(hearts, HEART_SECONDS);
    alive(ripples, RIPPLE_SECONDS);
  }

  let last = performance.now();
  function frame(now: number) {
    update(Math.min(0.1, (now - last) / 1000));
    last = now;
    draw(now / 1000);
    requestAnimationFrame(frame);
  }

  window.addEventListener('resize', resize);
  resize();
  if (reduceMotion) return; // one still frame, no animation or click effects

  canvas.addEventListener('pointerdown', (e) => {
    const x = e.clientX / scale;
    const y = e.clientY / scale;
    ripples.push({ x, y, age: 0 });
    hearts.push({ x, y, age: 0 });
  });
  requestAnimationFrame(frame);
}
