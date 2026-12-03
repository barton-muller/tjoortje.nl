// Route game on the yearbook page: find the way between Amersfoort and Utrecht. A top-down map
// with a maze of roads through forest, fields and lakes; hold the mouse (or a finger) down on
// one city and draw a line to the other. Reach it and Tjeerd and Noortje appear and play the duet.
// Maze logic is in maze.ts; the line is a polyline in pixel-buffer coordinates, only ever extended
// through corridor pixels, so it cannot cross a wall.

import { unlockAudio } from './audio';
import { cities, generateMaze, isOpen, type Maze, type Tile } from './maze';
import { rgb } from './pixel';
import { mulberry } from './random';
import { createStage } from './stage';

const COLS = 7;
const ROWS = 9;
const TILE = 8;
const STEP = 0.5; // buffer pixels per sample while following the pointer
const MARGIN = 1; // the line keeps this far from walls

const FOREST = ['#2f6b3a', '#245a30', '#3f8a48'].map(rgb);
const FIELD = ['#c9c46a', '#b8b35a'].map(rgb);
const LAKE = ['#4aa0c8', '#8fd0e8'].map(rgb);
const ROAD = rgb('#efe1b4');
const ROAD_EDGE = rgb('#b79b5e');
const PLAZA = rgb('#d8d4e0');
const BLOCK = rgb('#8d8da0');
const ROOFS = ['#c4452f', '#a8523f', '#d9647f'].map(rgb);
const HOUSE_WALL = rgb('#f1e3bd');
const HOUSE_WINDOW = rgb('#3a2c4a');
const LABEL = rgb('#fff8e0');
const LABEL_EDGE = rgb('#1c2a22');
const LINE = rgb('#ff4f8b');
const LINE_SHADOW = rgb('#7a1d45');
const LINE_BLOCKED = rgb('#ff2a2a');
const HEAD = rgb('#ffffff');

const GLYPHS: Record<string, string[]> = {
  A: ['.X.', 'X.X', 'XXX', 'X.X', 'X.X'],
  C: ['.XX', 'X..', 'X..', 'X..', '.XX'],
  E: ['XXX', 'X..', 'XX.', 'X..', 'XXX'],
  F: ['XXX', 'X..', 'XX.', 'X..', 'X..'],
  H: ['X.X', 'X.X', 'XXX', 'X.X', 'X.X'],
  M: ['X.X', 'XXX', 'XXX', 'X.X', 'X.X'],
  O: ['XXX', 'X.X', 'X.X', 'X.X', 'XXX'],
  R: ['XX.', 'X.X', 'XX.', 'X.X', 'X.X'],
  S: ['.XX', 'X..', '.X.', '..X', 'XX.'],
  T: ['XXX', '.X.', '.X.', '.X.', '.X.'],
  U: ['X.X', 'X.X', 'X.X', 'X.X', 'XXX'],
};

const map = document.getElementById('route-map') as HTMLCanvasElement | null;
const box = document.getElementById('route');
const win = document.getElementById('route-win');
const status = document.getElementById('route-status');
const again = document.getElementById('route-new');
const noortjeCanvas = document.querySelector<HTMLCanvasElement>('#route-noortje canvas');
const tjeerdCanvas = document.querySelector<HTMLCanvasElement>('#route-tjeerd canvas');
const noortjeButton = document.getElementById('route-noortje');
const tjeerdButton = document.getElementById('route-tjeerd');

if (map && box && win && status && again && noortjeCanvas && tjeerdCanvas && noortjeButton && tjeerdButton) {
  start(map, box, win, status, again, noortjeCanvas, tjeerdCanvas, [noortjeButton, tjeerdButton]);
}

function start(
  canvas: HTMLCanvasElement,
  box: HTMLElement,
  winLayer: HTMLElement,
  status: HTMLElement,
  again: HTMLElement,
  noortjeCanvas: HTMLCanvasElement,
  tjeerdCanvas: HTMLCanvasElement,
  musicians: HTMLElement[],
) {
  const ctx = canvas.getContext('2d')!;
  const stage = createStage(noortjeCanvas, tjeerdCanvas, () => canvas.clientWidth * 0.4);
  for (const b of musicians) b.addEventListener('click', () => stage.play());

  let maze: Maze;
  let bufW = 0;
  let bufH = 0;
  let img: ImageData;
  let px: Uint32Array;
  let bg: Uint32Array;
  let path: [number, number][] = [];
  let goal: Tile | null = null;
  let drawing = false;
  let won = false;
  let blockedUntil = 0;

  const set = (x: number, y: number, c: number) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < bufW && y < bufH) px[y * bufW + x] = c;
  };
  const rect = (x: number, y: number, w: number, h: number, c: number) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, c);
  };
  const hash = (x: number, y: number) => {
    let n = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(seed, 2246822519);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) % 1000;
  };

  let seed = 0;

  function terrain(tx: number, ty: number) {
    const x0 = tx * TILE;
    const y0 = ty * TILE;
    const region = hash(tx >> 1, ty >> 1);
    const edge = tx === 0 || ty === 0 || tx === maze.w - 1 || ty === maze.h - 1;
    if (!edge && region % 9 === 0) {
      for (let j = 0; j < TILE; j++) rect(x0, y0 + j, TILE, 1, FIELD[(ty * TILE + j) & 1 ? 1 : 0]);
    } else if (!edge && region % 9 === 1) {
      rect(x0, y0, TILE, TILE, LAKE[0]);
      for (let i = 0; i < 3; i++) set(x0 + (hash(tx, ty + i) % TILE), y0 + ((i * 3 + 1) % TILE), LAKE[1]);
    } else {
      for (let j = 0; j < TILE; j++) {
        for (let i = 0; i < TILE; i++) {
          const n = hash(x0 + i, y0 + j) % 100;
          set(x0 + i, y0 + j, n < 8 ? FOREST[2] : n < 22 ? FOREST[1] : FOREST[0]);
        }
      }
      for (let k = 0; k < 2; k++) {
        const cx = x0 + 1 + (hash(tx * 7 + k, ty) % (TILE - 3));
        const cy = y0 + 1 + (hash(tx, ty * 7 + k) % (TILE - 3));
        rect(cx, cy, 3, 3, FOREST[1]);
        rect(cx, cy, 2, 2, FOREST[2]);
      }
    }
  }

  function corridor(tx: number, ty: number) {
    const x0 = tx * TILE;
    const y0 = ty * TILE;
    rect(x0, y0, TILE, TILE, ROAD);
    if (!isOpen(maze, tx, ty - 1)) rect(x0, y0, TILE, 1, ROAD_EDGE);
    if (!isOpen(maze, tx, ty + 1)) rect(x0, y0 + TILE - 1, TILE, 1, ROAD_EDGE);
    if (!isOpen(maze, tx - 1, ty)) rect(x0, y0, 1, TILE, ROAD_EDGE);
    if (!isOpen(maze, tx + 1, ty)) rect(x0 + TILE - 1, y0, 1, TILE, ROAD_EDGE);
  }

  // A tile of little houses: four 4x4 quarters with a red roof, cream walls and a window.
  function houses(tx: number, ty: number, rand: () => number) {
    rect(tx * TILE, ty * TILE, TILE, TILE, BLOCK);
    for (let q = 0; q < 4; q++) {
      const x = tx * TILE + (q & 1) * 4;
      const y = ty * TILE + (q >> 1) * 4;
      rect(x, y, 4, 2, ROOFS[Math.floor(rand() * ROOFS.length)]);
      rect(x, y + 2, 4, 2, HOUSE_WALL);
      set(x + 1, y + 3, HOUSE_WINDOW);
    }
  }

  function text(label: string, x: number, y: number) {
    const draw = (ox: number, oy: number, c: number) => {
      let cx = x + ox;
      for (const ch of label) {
        GLYPHS[ch].forEach((row, j) => [...row].forEach((v, i) => v === 'X' && set(cx + i, y + oy + j, c)));
        cx += 4;
      }
    };
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) draw(dx, dy, LABEL_EDGE);
    draw(0, 0, LABEL);
  }

  function city(plaza: Tile, side: Tile[], rand: () => number) {
    rect(plaza[0] * TILE, plaza[1] * TILE, TILE, TILE, PLAZA);
    rect(plaza[0] * TILE + 2, plaza[1] * TILE + 2, 4, 4, ROAD);
    for (const [tx, ty] of side) houses(tx, ty, rand);
  }

  function paint() {
    const rand = mulberry(seed);
    for (let ty = 0; ty < maze.h; ty++) {
      for (let tx = 0; tx < maze.w; tx++) {
        if (isOpen(maze, tx, ty)) corridor(tx, ty);
        else terrain(tx, ty);
      }
    }
    const { utrecht, amersfoort } = cities(maze);
    city(utrecht, [[0, maze.h - 2], [1, maze.h - 1], [0, maze.h - 1]], rand);
    city(amersfoort, [[maze.w - 1, 1], [maze.w - 2, 0], [maze.w - 1, 0]], rand);
    text('UTRECHT', 2 * TILE + 3, (maze.h - 1) * TILE + 2);
    text('AMERSFOORT', (maze.w - 2) * TILE - 3 - (10 * 4 - 1), 2);
    bg = px.slice();
  }

  function render() {
    px.set(bg);
    const blocked = performance.now() < blockedUntil;
    const color = blocked ? LINE_BLOCKED : LINE;
    for (const [x, y] of path) rect(Math.round(x), Math.round(y), 2, 2, LINE_SHADOW);
    for (const [x, y] of path) rect(Math.round(x) - 1, Math.round(y) - 1, 2, 2, color);
    if (path.length && !won) {
      const [x, y] = path[path.length - 1];
      rect(Math.round(x) - 1, Math.round(y) - 1, 2, 2, HEAD);
    }
    ctx.putImageData(img, 0, 0);
  }

  const clear = (x: number, y: number) =>
    [-MARGIN, MARGIN].every((dx) => [-MARGIN, MARGIN].every((dy) => isOpen(maze, Math.floor((x + dx) / TILE), Math.floor((y + dy) / TILE))));
  const tileOf = (x: number, y: number): Tile => [Math.floor(x / TILE), Math.floor(y / TILE)];
  const center = (t: Tile): [number, number] => [t[0] * TILE + TILE / 2, t[1] * TILE + TILE / 2];

  function resize() {
    const avail = (box.parentElement ?? box).clientWidth;
    if (!avail) return;
    const dpr = window.devicePixelRatio || 1;
    const byWidth = Math.floor((avail * dpr) / bufW);
    const byHeight = Math.floor((window.innerHeight * 0.9 * dpr) / bufH);
    const device = Math.max(2, Math.min(byWidth, byHeight));
    canvas.style.width = `${(bufW * device) / dpr}px`;
    canvas.style.height = `${(bufH * device) / dpr}px`;
    stage.resize();
  }

  function newMaze(s: number) {
    seed = s;
    maze = generateMaze(COLS, ROWS, mulberry(seed));
    bufW = maze.w * TILE;
    bufH = maze.h * TILE;
    canvas.width = bufW;
    canvas.height = bufH;
    img = ctx.createImageData(bufW, bufH);
    px = new Uint32Array(img.data.buffer);
    path = [];
    goal = null;
    drawing = false;
    won = false;
    winLayer.hidden = true;
    stage.stop();
    status.textContent = 'Houd de muis (of je vinger) ingedrukt op Utrecht of Amersfoort en teken de route naar de andere stad.';
    paint();
    resize();
    render();
  }

  const point = (e: PointerEvent): [number, number] => {
    const r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * bufW, ((e.clientY - r.top) / r.height) * bufH];
  };

  function finish() {
    won = true;
    drawing = false;
    status.textContent = 'Gelukt! Je hebt de weg gevonden. Tjeerd en Noortje spelen voor je.';
    winLayer.hidden = false;
    stage.play();
  }

  // Extends the line towards (tx, ty) in small steps. Slides along a wall when the straight step is blocked.
  function follow(tx: number, ty: number) {
    let [x, y] = path[path.length - 1];
    for (let i = 0; i < 600 && !won; i++) {
      const dx = tx - x;
      const dy = ty - y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.01) return;
      const s = Math.min(STEP, dist);
      const sx = (dx / dist) * s;
      const sy = (dy / dist) * s;
      let nx = x + sx;
      let ny = y + sy;
      if (!clear(nx, ny)) {
        if (Math.abs(sx) > 1e-6 && clear(x + sx, y)) [nx, ny] = [x + sx, y];
        else if (Math.abs(sy) > 1e-6 && clear(x, y + sy)) [nx, ny] = [x, y + sy];
        else {
          if (dist > 3) blockedUntil = performance.now() + 160;
          return;
        }
      }
      x = nx;
      y = ny;
      // moving back over the own line takes it back
      const last = path.length - 1;
      let back = -1;
      for (let k = 0; k < last - 8; k++) {
        if (Math.hypot(path[k][0] - x, path[k][1] - y) < 1.2) {
          back = k;
          break;
        }
      }
      if (back >= 0) path.length = back + 1;
      else if (Math.hypot(path[last][0] - x, path[last][1] - y) >= 1) path.push([x, y]);
      const t = tileOf(x, y);
      if (goal && t[0] === goal[0] && t[1] === goal[1]) return finish();
    }
  }

  canvas.addEventListener('pointerdown', (e) => {
    unlockAudio();
    if (won) return;
    const [x, y] = point(e);
    const { utrecht, amersfoort } = cities(maze);
    const head = path.length ? path[path.length - 1] : null;
    if (head && Math.hypot(head[0] - x, head[1] - y) < TILE * 1.5) {
      drawing = true; // carry on from where the line ended
    } else {
      for (const [from, to] of [[utrecht, amersfoort], [amersfoort, utrecht]] as const) {
        const c = center(from);
        if (Math.hypot(c[0] - x, c[1] - y) < TILE * 1.2) {
          path = [c];
          goal = to;
          drawing = true;
        }
      }
    }
    if (!drawing) return;
    canvas.setPointerCapture(e.pointerId);
    e.preventDefault();
    follow(x, y);
    render();
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!drawing) return;
    const [x, y] = point(e);
    follow(x, y);
    render();
    if (performance.now() < blockedUntil) setTimeout(render, 180);
  });

  const release = () => {
    unlockAudio();
    drawing = false;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  again.addEventListener('click', () => newMaze(Math.floor(Math.random() * 2 ** 31)));
  window.addEventListener('resize', () => {
    resize();
    render();
  });

  const fixed = Number(new URLSearchParams(location.search).get('maze'));
  newMaze(Number.isInteger(fixed) && fixed > 0 ? fixed : Math.floor(Math.random() * 2 ** 31));
}
