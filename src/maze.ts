// Maze logic for the route game (route.ts). Pure, no DOM, so tests can import it.
// The maze is a grid of tiles: tile (x, y) is a corridor (open = 1) or a wall. Cells sit on the odd
// tiles (2cx+1, 2cy+1) and passages are carved on the tiles between them, so there is exactly one
// route between any two cells (recursive backtracker).

export interface Maze {
  cols: number;
  rows: number;
  w: number;
  h: number;
  open: Uint8Array;
}

export type Tile = [number, number];

export function generateMaze(cols: number, rows: number, rand: () => number): Maze {
  const w = 2 * cols + 1;
  const h = 2 * rows + 1;
  const open = new Uint8Array(w * h);
  const visited = new Uint8Array(cols * rows);
  const stack: Tile[] = [[0, 0]];
  visited[0] = 1;
  open[w + 1] = 1;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const next: Tile[] = [];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && !visited[ny * cols + nx]) next.push([nx, ny]);
    }
    if (!next.length) {
      stack.pop();
      continue;
    }
    const [nx, ny] = next[Math.floor(rand() * next.length)];
    visited[ny * cols + nx] = 1;
    open[(2 * ny + 1) * w + 2 * nx + 1] = 1;
    open[(cy + ny + 1) * w + cx + nx + 1] = 1; // the wall tile between the two cells
    stack.push([nx, ny]);
  }
  return { cols, rows, w, h, open };
}

export const isOpen = (m: Maze, x: number, y: number) => x >= 0 && y >= 0 && x < m.w && y < m.h && m.open[y * m.w + x] === 1;

/** The two cities sit in opposite corner cells. Utrecht bottom left, Amersfoort top right (as on the real map). */
export function cities(m: Maze): { utrecht: Tile; amersfoort: Tile } {
  return { utrecht: [1, m.h - 2], amersfoort: [m.w - 2, 1] };
}

/** Shortest route between two open tiles (4-connected), including both ends. */
export function solve(m: Maze, from: Tile, to: Tile): Tile[] | null {
  const prev = new Int32Array(m.w * m.h).fill(-1);
  const start = from[1] * m.w + from[0];
  const goal = to[1] * m.w + to[0];
  prev[start] = start;
  const queue = [start];
  for (let i = 0; i < queue.length && prev[goal] < 0; i++) {
    const cur = queue[i];
    const x = cur % m.w;
    const y = (cur - x) / m.w;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!isOpen(m, x + dx, y + dy)) continue;
      const n = (y + dy) * m.w + x + dx;
      if (prev[n] < 0) {
        prev[n] = cur;
        queue.push(n);
      }
    }
  }
  if (prev[goal] < 0) return null;
  const route: Tile[] = [];
  for (let c = goal; c !== start; c = prev[c]) route.push([c % m.w, Math.floor(c / m.w)]);
  route.push(from);
  return route.reverse();
}
