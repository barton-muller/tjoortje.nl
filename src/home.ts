// Home page: menu buttons between the two musicians, on a green hill in front of Utrecht (scene.ts).
// Click Noortje (bassoon) or Tjeerd (cello): either one starts the duet.

import '@fontsource/press-start-2p';
import './style.css';
import { startScene } from './scene';
import { PAGES } from './site';
import { createStage } from './stage';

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

const noortje = document.getElementById('noortje') as HTMLButtonElement | null;
const tjeerd = document.getElementById('tjeerd') as HTMLButtonElement | null;
const noortjeCanvas = noortje?.querySelector('canvas');
const tjeerdCanvas = tjeerd?.querySelector('canvas');

if (noortje && tjeerd && noortjeCanvas && tjeerdCanvas) {
  const stage = createStage(noortjeCanvas, tjeerdCanvas, () =>
    window.innerWidth < 720 ? (window.innerWidth - 48) / 2 : Math.min(380, window.innerWidth * 0.27),
  );
  const scene = document.getElementById('scene') as HTMLCanvasElement | null;
  const world = document.getElementById('world');
  if (scene && world) startScene(scene, world, [noortje, tjeerd]);
  noortje.addEventListener('click', () => stage.play());
  tjeerd.addEventListener('click', () => stage.play());
}
