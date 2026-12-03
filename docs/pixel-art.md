# Pixel-art style

Goal: the look of afvalcafe.github.io (a living pixel-art pond; `afvalcafe/afvalcafe.github.io`, `src/pond.ts`, `src/rafts.ts`, `src/background.ts`, `src/game.ts` for ideas), adapted for a wedding. The current art (`src/scene.ts` for the home page, `src/sky.ts` behind the other pages, `src/route.ts` for the map game) shows the technique; the afvalcafe pond is the reference for the water look.

## Technique

1. A `<canvas>` is sized in **canvas pixels**, e.g. `ceil(innerWidth / scale)`. The pixel buffer is a `Uint32Array` over `ImageData`; set pixels, `putImageData` once per frame.
2. CSS scales it up: `image-rendering: pixelated`, `position: fixed`, CSS size = `w * scale`.
3. `scale` comes from `pixelScale()` in `src/pixel.ts`: a whole number of *device* pixels per canvas pixel (accounting for devicePixelRatio). Fractional scales make edges shimmer. Phones get larger pixels than desktops so the scene stays readable.
4. `--px` (CSS variable, one canvas pixel) lets DOM elements (borders, photo frames, sprites) use whole canvas pixels: `border: calc(var(--px) * 2) solid`.
5. Colours: `rgb('#rrggbb')` returns the packed value for the buffer. Keep a small, named palette per scene.

## Sprites

Small pixel maps can be string arrays in code (see `GLYPHS` in `route.ts`). Bigger art: PNGs in `public/sprites/`, loaded once into an `Image`, drawn into the buffer or via `ctx.drawImage` with `imageSmoothingEnabled = false` and integer coordinates. Name files in Dutch or English, but keep identifiers in code English. Export art at 1:1 (the sprite's own pixels are canvas pixels).

## Do and don't

- Do: hard edges, 2–4 px borders, dithering, limited palette, `Math.round` all coordinates before drawing.
- Don't: blur, soft shadows, gradients, rounded corners, anti-aliased scaling, CSS transitions that interpolate pixel elements.
- Mobile first: check 360 px wide. No horizontal scroll. Touch via `pointerdown`.
- Motion: respect `prefers-reduced-motion` (see `sky.ts`: one still frame). Pause work when the tab is hidden (`requestAnimationFrame` does it for free).
- Text stays real DOM text (accessible, selectable), over the canvas. The canvas is `aria-hidden`.
- The canvas sits behind `main` (`z-index`), so only the area outside the card receives pointer events. If the canvas should be interactive under the content, set `pointer-events: none` on `main` and re-enable it on the interactive children (afvalcafe does this).

## Games

Each game is its own page and module, drawn with the same buffer technique and `pixelScale()`. Keep state/update functions free of DOM so they can be tested without a browser; the render step and input handlers are thin. Persisting scores goes through `store.ts` and is *not* tamper-proof (see `docs/backend.md`).
