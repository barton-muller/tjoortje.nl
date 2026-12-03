// The two musicians of the home page, drawn procedurally into a 56x72 pixel canvas (scaled up
// with CSS). Tjeerd (cello) and Noortje (bassoon), after the photos: Tjeerd bald with a stubble
// beard and a grey-green jacket, Noortje with her light brown hair pulled back and a teal flowery top.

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
export const NOTE_ORIGIN: Record<Kind, [number, number]> = { tjeerd: [41, 12], noortje: [41, 14] };

// ---------------------------------------------------------------- Tjeerd, cello

function tjeerd(g: G, t: number, playing: boolean) {
  const sway = playing ? Math.round(Math.sin(t * 2.4)) : 0;
  const bow = playing ? Math.sin(t * 3.2) * 4 : 0;
  const bob = playing ? Math.round(Math.sin(t * 4.8) * 0.6) : 0;

  ellipse(g, 24, 62, 20, 3, 'rgba(0,0,0,.18)');

  // legs
  const trouser = '#3b4057';
  rect(g, 9, 41, 12, 6, trouser);
  rect(g, 28, 41, 12, 6, trouser);
  rect(g, 9, 46, 7, 14, trouser);
  rect(g, 33, 46, 7, 14, trouser);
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

  // cello body (in front of the torso), neck rising next to his head
  ellipse(g, 24, 45, 7, 6, '#7a3f10');
  ellipse(g, 24, 53, 10, 9, '#7a3f10');
  ellipse(g, 24, 45, 6, 5, '#b9692a');
  ellipse(g, 24, 53, 9, 8, '#b9692a');
  rect(g, 19, 47, 11, 2, '#a85d22'); // waist shade
  rect(g, 20, 48, 1, 5, INK);
  rect(g, 28, 48, 1, 5, INK);
  rect(g, 21, 51, 7, 1, '#f0dcb0'); // bridge
  rect(g, 23, 57, 3, 3, INK); // tailpiece
  line(g, 25, 40, 34, 9, '#2a1a10', 2); // fingerboard
  line(g, 26, 40, 35, 9, '#cdb98a'); // string
  rect(g, 33, 4, 5, 4, '#7a3f10'); // scroll
  rect(g, 34, 5, 3, 2, '#b9692a');

  // head
  g.save();
  g.translate(0, bob);
  rect(g, 21, 19, 5, 4, SKIN_SHADE);
  ellipse(g, 23.5, 12, 7.5, 8.5, SKIN);
  rect(g, 15, 11, 2, 4, SKIN_SHADE); // ear
  rect(g, 30, 11, 2, 4, SKIN_SHADE);
  rect(g, 16, 8, 2, 5, '#8a7262'); // short hair at the sides
  rect(g, 29, 8, 2, 5, '#8a7262');
  rect(g, 21, 5, 4, 1, '#fbe0c8'); // shine on the bald head
  ellipse(g, 23.5, 12.5, 7, 7.5, '#a08a79', (_x, y) => y >= 15); // stubble
  rect(g, 20, 15, 7, 1, '#7a6252'); // moustache
  rect(g, 21, 17, 5, 1, '#fff');
  rect(g, 22, 18, 3, 1, '#e08a7a');
  rect(g, 19, 9, 3, 1, '#6e5848');
  rect(g, 25, 9, 3, 1, '#6e5848');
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

  // bow arm, hand and bow
  const hx = 12 + bow;
  line(g, 17, 25, 11, 34, '#8c9b8a', 3);
  line(g, 11, 34, hx + 1, 44, '#8c9b8a', 3);
  rect(g, hx, 43, 3, 4, SKIN);
  rect(g, hx, 45, 30, 1, '#5a3a1a'); // stick
  rect(g, hx + 2, 46, 28, 1, '#f3ead2'); // hair
  g.restore();
}

// ---------------------------------------------------------------- Noortje, bassoon

const FLOWERS: [number, number][] = [[18, 26], [21, 28], [25, 25], [28, 28], [19, 32], [23, 34], [27, 33], [30, 31], [20, 38], [25, 39], [29, 37]];

function noortje(g: G, t: number, playing: boolean) {
  const sway = playing ? Math.sin(t * 2.2) * 1.2 : 0;
  const bob = playing ? Math.round(Math.sin(t * 4.4) * 0.6) : 0;

  ellipse(g, 24, 62, 18, 3, 'rgba(0,0,0,.18)');

  // legs
  rect(g, 18, 42, 6, 18, '#ebe6da');
  rect(g, 25, 42, 6, 18, '#ebe6da');
  rect(g, 16, 59, 8, 4, '#5a4a3a');
  rect(g, 25, 59, 8, 4, '#5a4a3a');

  g.save();
  g.translate(Math.round(sway), 0);

  // bassoon: boot, long joint, bell and bocal (behind her arms)
  const wood = '#8b4a24';
  const wood2 = '#b0683a';
  rect(g, 33, 52, 9, 10, wood); // boot
  rect(g, 34, 53, 3, 8, wood2);
  rect(g, 33, 20, 4, 33, wood); // long joint
  rect(g, 34, 21, 1, 31, wood2);
  rect(g, 38, 16, 3, 40, wood); // bell joint
  rect(g, 39, 17, 1, 38, wood2);
  rect(g, 37, 13, 5, 3, '#6a3818'); // bell
  rect(g, 38, 13, 3, 1, INK);
  line(g, 35, 20, 33, 15, '#c9ccd6'); // bocal
  line(g, 33, 15, 28, 13, '#c9ccd6');
  line(g, 28, 13, 26, 15, '#c9ccd6');
  const keyPhase = playing ? Math.floor(t * 9) : 0;
  [24, 28, 31, 35, 39, 43, 47].forEach((y, i) => rect(g, 36, y, 2, 1, (i + keyPhase) % 3 === 0 ? '#fff' : '#9aa0b4'));
  line(g, 31, 22, 35, 47, '#4a4f60'); // strap

  // torso: teal flowery top
  rect(g, 16, 22, 17, 22, '#2a98ad');
  rect(g, 15, 23, 19, 4, '#2a98ad');
  for (const [x, y] of FLOWERS) {
    rect(g, x, y, 2, 2, '#1d6788');
    rect(g, x + 1, y + 1, 1, 1, '#134a63');
  }
  rect(g, 21, 21, 6, 2, SKIN_SHADE);
  // necklace with pendant
  line(g, 21, 22, 24, 29, '#d6dae6');
  line(g, 27, 22, 24, 29, '#d6dae6');
  rect(g, 24, 29, 1, 2, '#fff');

  // arms and hands on the bassoon
  line(g, 15, 25, 19, 34, SKIN, 2);
  line(g, 19, 34, 35, 40, SKIN, 2);
  line(g, 33, 25, 36, 29, SKIN, 2);
  rect(g, 35, 28, 3, 3, SKIN);
  rect(g, 34, 39, 3, 3, SKIN);
  rect(g, 14, 24, 4, 5, '#2a98ad'); // sleeves
  rect(g, 31, 24, 4, 4, '#2a98ad');

  // head
  g.save();
  g.translate(0, bob);
  rect(g, 21, 19, 5, 4, SKIN_SHADE);
  ellipse(g, 24, 11, 7.5, 9, '#8a6a47'); // hair, pulled back
  ellipse(g, 24, 13, 6.5, 7.5, SKIN);
  rect(g, 19, 6, 11, 2, '#8a6a47'); // hairline
  rect(g, 17, 9, 3, 1, '#8a6a47');
  rect(g, 28, 9, 3, 1, '#8a6a47');
  rect(g, 18, 12, 1, 2, SKIN_SHADE); // ear
  rect(g, 18, 14, 1, 2, '#e9b94a'); // earring
  rect(g, 20, 9, 3, 1, '#7a5c3e');
  rect(g, 26, 9, 3, 1, '#7a5c3e');
  if (playing && Math.floor(t * 1.2) % 3 === 0) {
    rect(g, 20, 11, 3, 1, INK);
    rect(g, 26, 11, 3, 1, INK);
  } else {
    rect(g, 20, 11, 3, 2, '#5b8fc7');
    rect(g, 26, 11, 3, 2, '#5b8fc7');
    rect(g, 21, 11, 1, 2, INK);
    rect(g, 27, 11, 1, 2, INK);
  }
  rect(g, 24, 13, 1, 1, SKIN_SHADE);
  rect(g, 23, 16, playing ? 3 : 4, 1, playing ? INK : '#c0584a'); // mouth (reed when playing)
  rect(g, 22, 17, 5, 1, SKIN_SHADE);
  g.restore();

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
