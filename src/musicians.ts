// The two musicians of the home page, drawn procedurally into a 56x72 pixel canvas (scaled up
// with CSS). Tjeerd (cello) and Noortje (bassoon), after the photos: Tjeerd bald with brown hair at
// the sides, a stubble beard and a grey-green jacket; Noortje with her light brown hair pulled back
// (the bassoon's bocal goes into her mouth), a teal flowery top under an oversized blazer and wide trousers.

export type Kind = 'tjeerd' | 'noortje';
export const SPRITE_W = 56;
export const SPRITE_H = 72;

type G = CanvasRenderingContext2D;

const INK = '#1c2a22';
const SKIN = '#f2c9a5';
const SKIN_SHADE = '#d9a583';

const rect = (g: G, x: number, y: number, w: number, h: number, c: string) => {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), w, h);
};

function ellipse(g: G, cx: number, cy: number, rx: number, ry: number, c: string, clip?: (x: number, y: number) => boolean) {
  g.fillStyle = c;
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1 && (!clip || clip(x, y))) g.fillRect(x, y, 1, 1);
    }
  }
}

function line(g: G, x0: number, y0: number, x1: number, y1: number, c: string, w = 1) {
  g.fillStyle = c;
  x0 = Math.round(x0);
  y0 = Math.round(y0);
  x1 = Math.round(x1);
  y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    g.fillRect(x0, y0, w, w);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y0 += sy;
    }
  }
}

const NOTE = ['..XX.', '..X.X', '..X..', '..X..', 'XXX..', 'XXX..'];
const NOTE_COLORS = ['#e0457b', '#2f7fd0', '#f2b134', '#3fa35b'];

export interface FloatingNote {
  x: number;
  y: number;
  age: number;
  color: string;
}

function drawNotes(g: G, notes: FloatingNote[]) {
  for (const n of notes) {
    if (n.age > 1.6 && Math.floor(n.age * 12) % 2) continue;
    NOTE.forEach((row, ry) => [...row].forEach((ch, rx) => ch === 'X' && rect(g, n.x + rx, n.y - n.age * 12 + ry, 1, 1, n.color)));
  }
}

export const noteColor = () => NOTE_COLORS[Math.floor(Math.random() * NOTE_COLORS.length)];
// Where a note leaves the instrument.
export const NOTE_ORIGIN: Record<Kind, [number, number]> = { tjeerd: [38, 2], noortje: [40, 8] };

// ---------------------------------------------------------------- Tjeerd, cello

const HAIR = '#5e4128';
const BEARD = '#8a6a50';

function cello(g: G) {
  // body: upper and lower bout (the waist appears where they meet), dark rim first
  ellipse(g, 24, 46, 7.5, 6.5, '#5f2d0c');
  ellipse(g, 24, 54.5, 11, 9, '#5f2d0c');
  ellipse(g, 24, 46, 6.5, 5.5, '#c97a30');
  ellipse(g, 24, 54.5, 10, 8, '#c97a30');
  ellipse(g, 21, 52, 3.5, 5, '#df9548'); // highlight
  rect(g, 29, 50, 4, 8, '#b0651f'); // shade on the right
  // f-holes
  for (const [x, dir] of [[20, 1], [28, -1]] as const) {
    rect(g, x, 50, 1, 7, INK);
    rect(g, x + dir, 50, 1, 1, INK);
    rect(g, x - dir, 56, 1, 1, INK);
  }
  rect(g, 21, 53, 7, 1, '#f0d9a0'); // bridge
  rect(g, 21, 54, 1, 1, '#f0d9a0');
  rect(g, 27, 54, 1, 1, '#f0d9a0');
  line(g, 24, 54, 24, 58, '#d8c7a0'); // string ends
  rect(g, 22, 58, 5, 3, INK); // tailpiece
  rect(g, 23, 61, 3, 1, INK);
  // neck with fingerboard, strings, pegbox and scroll
  line(g, 25, 42, 34, 9, '#2a1a10', 3);
  line(g, 25, 42, 34, 9, '#9c8a66'); // strings
  rect(g, 32, 4, 5, 6, '#5a2e0e');
  rect(g, 31, 5, 1, 2, '#c9a56a'); // pegs
  rect(g, 37, 6, 1, 2, '#c9a56a');
  rect(g, 33, 1, 4, 3, '#7a3f10'); // scroll
  rect(g, 34, 2, 2, 1, '#2a1006');
}

function tjeerd(g: G, t: number, playing: boolean) {
  const sway = playing ? Math.round(Math.sin(t * 2.4)) : 0;
  const bow = playing ? Math.sin(t * 3.2) * 4 : 0;
  const bob = playing ? Math.round(Math.sin(t * 4.8) * 0.6) : 0;

  ellipse(g, 24, 62, 21, 3, 'rgba(10,60,10,.35)');

  // chair
  const wood = '#8b5a2b';
  rect(g, 9, 27, 2, 18, '#5d3a1a');
  rect(g, 37, 27, 2, 18, '#5d3a1a');
  rect(g, 9, 27, 30, 2, '#5d3a1a');
  rect(g, 7, 43, 34, 3, wood);
  rect(g, 9, 46, 2, 14, '#5d3a1a');
  rect(g, 37, 46, 2, 14, '#5d3a1a');

  // legs
  const trouser = '#3b4057';
  rect(g, 10, 40, 13, 6, trouser);
  rect(g, 26, 40, 13, 6, trouser);
  rect(g, 9, 45, 7, 14, trouser);
  rect(g, 33, 45, 7, 14, trouser);
  rect(g, 6, 59, 11, 4, '#4a3426');
  rect(g, 32, 59, 11, 4, '#4a3426');

  g.save();
  g.translate(sway, 0);

  // torso: grey-green jacket, white dotted shirt
  rect(g, 15, 21, 20, 22, '#8c9b8a');
  rect(g, 14, 22, 22, 3, '#8c9b8a');
  rect(g, 21, 21, 8, 17, '#f6f5ef');
  for (const [x, y] of [[22, 24], [25, 23], [27, 26], [23, 28], [26, 30], [22, 32], [25, 34], [27, 36]]) rect(g, x, y, 1, 1, '#7d8697');
  line(g, 21, 22, 18, 36, '#6f7e6d');
  line(g, 28, 22, 31, 36, '#6f7e6d');
  rect(g, 20, 20, 3, 2, '#f6f5ef');
  rect(g, 27, 20, 3, 2, '#f6f5ef');

  cello(g);

  // head
  g.save();
  g.translate(0, bob);
  rect(g, 21, 19, 5, 4, SKIN_SHADE);
  ellipse(g, 23.5, 12, 7.5, 8.5, SKIN);
  rect(g, 15, 11, 2, 4, SKIN_SHADE); // ear
  rect(g, 30, 11, 2, 4, SKIN_SHADE);
  rect(g, 16, 7, 2, 6, HAIR); // short brown hair at the sides and back
  rect(g, 29, 7, 2, 6, HAIR);
  rect(g, 17, 5, 1, 3, HAIR);
  rect(g, 29, 5, 1, 3, HAIR);
  rect(g, 21, 5, 4, 1, '#fbe0c8'); // shine on the bald head
  ellipse(g, 23.5, 12.5, 7, 7.5, BEARD, (_x, y) => y >= 15); // stubble
  rect(g, 20, 15, 7, 1, '#5e4430'); // moustache
  rect(g, 21, 17, 5, 1, '#fff');
  rect(g, 22, 18, 3, 1, '#d98a7a');
  rect(g, 19, 9, 3, 1, HAIR);
  rect(g, 25, 9, 3, 1, HAIR);
  if (playing && Math.floor(t * 1.4) % 3) {
    rect(g, 19, 11, 3, 1, INK); // eyes closed while playing
    rect(g, 25, 11, 3, 1, INK);
  } else {
    rect(g, 20, 11, 2, 2, '#3a3228');
    rect(g, 26, 11, 2, 2, '#3a3228');
  }
  rect(g, 23, 13, 2, 1, SKIN_SHADE);
  g.restore();

  // left hand on the fingerboard
  line(g, 33, 25, 37, 31, '#8c9b8a', 3);
  line(g, 37, 31, 34, 20, '#8c9b8a', 3);
  rect(g, 33, 17, 3, 3, SKIN);
  rect(g, 36, 18, 1, 2, SKIN);

  // bow arm, hand and bow
  const hx = 12 + bow;
  line(g, 17, 25, 11, 34, '#8c9b8a', 3);
  line(g, 11, 34, hx + 1, 44, '#8c9b8a', 3);
  rect(g, hx, 43, 3, 4, SKIN);
  rect(g, hx, 45, 30, 1, '#5a3a1a'); // stick
  rect(g, hx - 1, 44, 3, 3, '#2a1a10'); // frog
  rect(g, hx + 2, 46, 28, 1, '#f3ead2'); // hair
  g.restore();
}

// ---------------------------------------------------------------- Noortje, bassoon

const FLOWERS: [number, number][] = [[20, 26], [24, 25], [27, 28], [21, 31], [25, 33], [28, 35], [22, 38], [26, 40]];
const BLAZER = '#c8a07a';
const BLAZER_SHADE = '#a98258';
const TROUSER = '#efe9dc';

function noortje(g: G, t: number, playing: boolean) {
  const sway = playing ? Math.sin(t * 2.2) * 1.2 : 0;
  const bob = playing ? Math.round(Math.sin(t * 4.4) * 0.6) : 0;

  ellipse(g, 24, 62, 19, 3, 'rgba(10,60,10,.35)');

  // wide-leg trousers and white sneakers
  for (let y = 42; y < 59; y++) {
    const lw = 7 + Math.round(((y - 42) * 3) / 16);
    rect(g, 24 - lw, y, lw, 1, TROUSER);
    rect(g, 26, y, lw, 1, TROUSER);
  }
  rect(g, 19, 45, 1, 14, '#d9d1bd');
  rect(g, 30, 45, 1, 14, '#d9d1bd');
  rect(g, 17, 42, 15, 2, TROUSER);
  rect(g, 17, 42, 15, 1, '#3a3a3a'); // belt
  rect(g, 24, 42, 2, 1, '#e0b84a');
  rect(g, 13, 58, 10, 4, '#f7f7f7');
  rect(g, 26, 58, 10, 4, '#f7f7f7');
  rect(g, 13, 62, 10, 1, '#c9c2b4');
  rect(g, 26, 62, 10, 1, '#c9c2b4');
  rect(g, 20, 59, 2, 1, '#c9c2b4');
  rect(g, 33, 59, 2, 1, '#c9c2b4');

  g.save();
  g.translate(Math.round(sway), 0);

  // teal flowery top under an open, oversized camel blazer
  rect(g, 19, 23, 11, 21, '#2a98ad');
  for (const [x, y] of FLOWERS) {
    rect(g, x, y, 2, 2, '#1d6788');
    rect(g, x + 1, y + 1, 1, 1, '#134a63');
  }
  rect(g, 21, 21, 6, 2, SKIN_SHADE);
  rect(g, 13, 22, 24, 3, BLAZER); // wide shoulders
  rect(g, 14, 25, 7, 21, BLAZER);
  rect(g, 28, 25, 7, 21, BLAZER);
  rect(g, 14, 44, 7, 2, BLAZER_SHADE);
  rect(g, 28, 44, 7, 2, BLAZER_SHADE);
  line(g, 21, 23, 23, 34, BLAZER_SHADE, 2); // lapels
  line(g, 28, 23, 26, 34, BLAZER_SHADE, 2);
  line(g, 21, 22, 24, 29, '#d6dae6'); // necklace
  line(g, 27, 22, 24, 29, '#d6dae6');
  rect(g, 24, 29, 1, 2, '#fff');

  // bassoon: boot, long joint, bell joint (in front of her)
  const wood = '#8b4a24';
  const wood2 = '#b0683a';
  rect(g, 33, 52, 9, 10, wood);
  rect(g, 34, 53, 3, 8, wood2);
  rect(g, 33, 20, 4, 33, wood);
  rect(g, 34, 21, 1, 31, wood2);
  rect(g, 38, 16, 3, 40, wood);
  rect(g, 39, 17, 1, 38, wood2);
  rect(g, 37, 13, 5, 3, '#6a3818');
  rect(g, 38, 13, 3, 1, INK);
  const keyPhase = playing ? Math.floor(t * 9) : 0;
  [24, 28, 31, 35, 39, 43, 47].forEach((y, i) => rect(g, 36, y, 2, 1, (i + keyPhase) % 3 === 0 ? '#fff' : '#9aa0b4'));
  line(g, 31, 22, 35, 47, '#4a4f60'); // strap

  // blazer sleeves, hands on the keys
  line(g, 14, 25, 17, 35, BLAZER, 3);
  line(g, 17, 35, 34, 40, BLAZER, 3);
  line(g, 33, 25, 36, 29, BLAZER, 3);
  rect(g, 34, 28, 3, 3, SKIN);
  rect(g, 34, 39, 3, 3, SKIN);

  // head
  g.save();
  g.translate(0, bob);
  rect(g, 21, 19, 5, 4, SKIN_SHADE);
  ellipse(g, 24, 11, 7.5, 9, '#8a6a47'); // hair, pulled back
  rect(g, 14, 6, 3, 7, '#8a6a47'); // high ponytail
  ellipse(g, 24, 13, 6.5, 7.5, SKIN);
  rect(g, 19, 6, 11, 2, '#8a6a47');
  rect(g, 17, 9, 3, 1, '#8a6a47');
  rect(g, 28, 9, 3, 1, '#8a6a47');
  rect(g, 18, 12, 1, 2, SKIN_SHADE); // ear
  rect(g, 17, 14, 2, 3, '#e9b94a'); // hoop earring
  rect(g, 18, 15, 1, 1, SKIN);
  rect(g, 20, 9, 3, 1, '#7a5c3e');
  rect(g, 26, 9, 3, 1, '#7a5c3e');
  if (playing) {
    rect(g, 20, 11, 3, 1, INK);
    rect(g, 26, 11, 3, 1, INK);
    rect(g, 19, 14, 2, 3, '#f6b8a0'); // puffed cheeks
    rect(g, 28, 14, 2, 3, '#f6b8a0');
  } else {
    rect(g, 20, 11, 3, 2, '#5b8fc7');
    rect(g, 26, 11, 3, 2, '#5b8fc7');
    rect(g, 21, 11, 1, 2, INK);
    rect(g, 27, 11, 1, 2, INK);
  }
  rect(g, 24, 13, 1, 1, SKIN_SHADE);
  rect(g, 23, 16, playing ? 6 : 4, 1, playing ? '#b0463a' : '#c0584a'); // lips round the reed
  rect(g, 22, 17, 5, 1, SKIN_SHADE);
  g.restore();

  // bocal: from the top of the wing joint into her mouth, with the reed between her lips
  line(g, 35, 20, 31, 16, '#c9ccd6');
  line(g, 35, 19, 31, 15, '#eef0f6');
  rect(g, 27, 15, 5, 2, '#d8b45a');
  rect(g, 26, 15, 1, 2, '#8a6a2a');

  g.restore();
}

export interface Player {
  draw(t: number, playing: boolean, notes: FloatingNote[]): void;
}

export function createPlayer(canvas: HTMLCanvasElement, kind: Kind): Player {
  canvas.width = SPRITE_W;
  canvas.height = SPRITE_H;
  const g = canvas.getContext('2d')!;
  return {
    draw(t, playing, notes) {
      g.clearRect(0, 0, SPRITE_W, SPRITE_H);
      g.save();
      g.translate(4, 8);
      (kind === 'tjeerd' ? tjeerd : noortje)(g, t, playing);
      g.restore();
      drawNotes(g, notes);
    },
  };
}
