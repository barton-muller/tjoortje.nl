// Size of one canvas pixel. Every canvas pixel is a whole number of device pixels wide, otherwise
// edges shimmer and sprites flicker. Shared by everything that draws pixel art (pond, future games),
// so DOM elements and canvases line up on the same grid.
export function pixelScale(cssW = window.innerWidth, dpr = window.devicePixelRatio || 1) {
  const min = Math.round(2 * dpr);
  const max = Math.round(6 * dpr);
  const deviceScale = Math.min(max, Math.max(min, Math.round(Math.max(2, cssW / 360) * dpr)));
  return { deviceScale, scale: deviceScale / dpr }; // scale = CSS pixels per canvas pixel
}

// '#rrggbb' -> 0xAABBGGRR, the byte order of a Uint32Array over ImageData (little-endian).
export function rgb(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return (0xff000000 | ((n & 0xff) << 16) | (n & 0xff00) | (n >> 16)) >>> 0;
}

// --px: one canvas pixel in CSS, so DOM sizes can be whole pixels too (calc(var(--px) * 4)).
const apply = () => document.documentElement.style.setProperty('--px', `${pixelScale().scale}px`);
apply();
window.addEventListener('resize', apply);
