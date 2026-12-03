// Tjeerd (cello) and Noortje (bassoon) on two canvases, playing the Bridal Chorus duet with floating
// notes. Used by the home page (click a musician) and by the route game (when you win).

import { play, unlockAudio, type Playback, type Voice } from './audio';
import { createPlayer, noteColor, NOTE_ORIGIN, SPRITE_W, SPRITE_H, type FloatingNote, type Kind } from './musicians';
import { DUET_BPM, duet } from './tunes';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Actor {
  kind: Kind;
  canvas: HTMLCanvasElement;
  draw: ReturnType<typeof createPlayer>['draw'];
  playing: boolean;
  notes: FloatingNote[];
}

export interface Stage {
  /** Starts the duet (restarts it if it is already playing). */
  play(): void;
  stop(): void;
  /** Re-reads `room` and resizes the sprites. */
  resize(): void;
}

/** `room()` is the CSS width each sprite may take; it is rounded down to whole device pixels per sprite pixel. */
export function createStage(noortjeCanvas: HTMLCanvasElement, tjeerdCanvas: HTMLCanvasElement, room: () => number): Stage {
  const make = (canvas: HTMLCanvasElement, kind: Kind): Actor => ({ kind, canvas, draw: createPlayer(canvas, kind).draw, playing: false, notes: [] });
  const noortje = make(noortjeCanvas, 'noortje');
  const tjeerd = make(tjeerdCanvas, 'tjeerd');
  const actors = [noortje, tjeerd];
  let playback: Playback | undefined;

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const device = Math.max(2, Math.floor((room() * dpr) / SPRITE_W));
    for (const a of actors) {
      a.canvas.style.width = `${(SPRITE_W * device) / dpr}px`;
      a.canvas.style.height = `${(SPRITE_H * device) / dpr}px`;
    }
  }
  resize();
  window.addEventListener('resize', resize);

  function emit(voice: Voice) {
    const a = voice === 'cello' ? tjeerd : noortje;
    const [x, y] = NOTE_ORIGIN[a.kind];
    a.notes.push({ x: x + Math.random() * 6 - 3, y: y + 8, age: 0, color: noteColor() });
  }

  const redraw = () => actors.forEach((a) => a.draw(performance.now() / 1000, a.playing, []));

  function stop() {
    playback?.stop();
    playback = undefined;
    actors.forEach((a) => (a.playing = false));
    if (reduceMotion) redraw();
  }

  function playDuet() {
    unlockAudio();
    playback?.stop();
    actors.forEach((a) => (a.playing = true));
    const current = play(duet, DUET_BPM, reduceMotion ? undefined : emit);
    playback = current;
    void current.done.then(() => {
      if (playback === current) actors.forEach((a) => (a.playing = false));
      if (reduceMotion) redraw();
    });
    if (reduceMotion) redraw();
  }

  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    for (const a of actors) {
      a.notes.forEach((n) => (n.age += dt));
      a.notes = a.notes.filter((n) => n.age < 2.2);
      if (a.canvas.offsetParent !== null) a.draw(now / 1000, a.playing, a.notes);
    }
    requestAnimationFrame(frame);
  };
  if (reduceMotion) redraw();
  else requestAnimationFrame(frame);

  return { play: playDuet, stop, resize };
}
