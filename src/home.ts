// Home page: menu buttons between the two musicians, on a green hill in front of Utrecht (scene.ts). Click Noortje (bassoon) or Tjeerd (cello)
// for a tune; click both within a second for the duet.

import '@fontsource/press-start-2p';
import './style.css';
import { play, type Playback, type Voice } from './audio';
import { createPlayer, noteColor, NOTE_ORIGIN, SPRITE_H, SPRITE_W, type FloatingNote, type Kind } from './musicians';
import { startScene } from './scene';
import { PAGES } from './site';
import { BASSOON_BPM, bassoonSolo, CELLO_BPM, celloSolo, DUET_BPM, duet } from './tunes';

const DUET_WINDOW_MS = 1000;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const menu = document.getElementById('menu');
if (menu) {
  for (const p of PAGES) {
    const a = document.createElement('a');
    a.className = 'pixel-button';
    a.href = p.href;
    a.textContent = p.label;
    menu.append(a);
  }
}

interface Actor {
  kind: Kind;
  voice: Voice;
  button: HTMLButtonElement;
  canvas: HTMLCanvasElement;
  draw: ReturnType<typeof createPlayer>['draw'];
  playing: boolean;
  notes: FloatingNote[];
  lastClick: number;
}

function actor(id: string, kind: Kind, voice: Voice): Actor | null {
  const button = document.getElementById(id) as HTMLButtonElement | null;
  const canvas = button?.querySelector('canvas');
  if (!button || !canvas) return null;
  return { kind, voice, button, canvas, draw: createPlayer(canvas, kind).draw, playing: false, notes: [], lastClick: -Infinity };
}

const noortje = actor('noortje', 'noortje', 'bassoon');
const tjeerd = actor('tjeerd', 'tjeerd', 'cello');

if (noortje && tjeerd) {
  const actors = [noortje, tjeerd];
  let playback: Playback | undefined;

  // Whole device pixels per sprite pixel, so the pixel art stays crisp. As big as the layout allows.
  function size() {
    const dpr = window.devicePixelRatio || 1;
    const room = window.innerWidth < 720 ? (window.innerWidth - 48) / 2 : Math.min(380, window.innerWidth * 0.27);
    const device = Math.max(2, Math.floor((room * dpr) / SPRITE_W));
    for (const a of actors) {
      a.canvas.style.width = `${(SPRITE_W * device) / dpr}px`;
      a.canvas.style.height = `${(SPRITE_H * device) / dpr}px`;
    }
  }
  size();
  window.addEventListener('resize', size);
  const scene = document.getElementById('scene') as HTMLCanvasElement | null;
  const world = document.getElementById('world');
  if (scene && world) startScene(scene, world, [noortje.button, tjeerd.button]);

  function emit(voice: Voice) {
    const a = voice === 'cello' ? tjeerd! : noortje!;
    const [x, y] = NOTE_ORIGIN[a.kind];
    a.notes.push({ x: x + Math.random() * 6 - 3, y: y + 8, age: 0, color: noteColor() });
  }

  function start(parts: Parameters<typeof play>[0], bpm: number, who: Actor[]) {
    playback?.stop();
    actors.forEach((a) => (a.playing = false));
    who.forEach((a) => (a.playing = true));
    const current = play(parts, bpm, reduceMotion ? undefined : emit);
    playback = current;
    void current.done.then(() => {
      if (playback === current) actors.forEach((a) => (a.playing = false));
    });
  }

  function click(me: Actor, other: Actor) {
    const now = performance.now();
    me.lastClick = now;
    if (now - other.lastClick <= DUET_WINDOW_MS) {
      other.lastClick = -Infinity;
      me.lastClick = -Infinity;
      start(duet, DUET_BPM, actors);
    } else if (me === noortje) {
      start([bassoonSolo], BASSOON_BPM, [me]);
    } else {
      start([celloSolo], CELLO_BPM, [me]);
    }
  }

  noortje.button.addEventListener('click', () => click(noortje, tjeerd));
  tjeerd.button.addEventListener('click', () => click(tjeerd, noortje));

  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    for (const a of actors) {
      a.notes.forEach((n) => (n.age += dt));
      a.notes = a.notes.filter((n) => n.age < 2.2);
      a.draw(now / 1000, a.playing, a.notes);
    }
    if (!reduceMotion) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  if (reduceMotion) {
    // no animation loop: redraw when the state changes
    const redraw = () => actors.forEach((a) => a.draw(performance.now() / 1000, a.playing, []));
    [noortje.button, tjeerd.button].forEach((b) => b.addEventListener('click', () => setTimeout(redraw, 50)));
  }
}
