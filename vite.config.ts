import { readdirSync } from 'node:fs';
import { defineConfig } from 'vite';

// Every .html file in the repo root is built as a page, so a new page needs no config.
const pages = readdirSync('.').filter((f) => f.endsWith('.html'));

export default defineConfig({
  // Relative, so the build works both at tjoortje.nl and at <owner>.github.io/tjoortje.nl.
  // Consequence: pages must live in the repo root (no subfolders).
  base: './',
  build: { rollupOptions: { input: pages } },
});
