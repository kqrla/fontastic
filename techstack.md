# tech stack

## framework
tanstack start v1 on top of react 19 and vite 7. file-based routing in `src/routes/`. server-capable but the entire font pipeline is currently client-side.

## state
zustand. small, ergonomic, no boilerplate. one store for font projects and one for sidebar visibility.

## styling
tailwind v4 via `src/styles.css`. all design tokens are oklch custom properties (paper, ink, pencil, blush, lavender, mint, peach, butter). custom utilities for `paper-card`, `pencil-border`, marker fills and the active-link marker swipe.

## typography
- `tiempos-light.woff2` for the serif voice (self-hosted from `/public/fonts`)
- `caveat` from google fonts for handwritten headings
- `inter` for body / ui text

## icons
lucide-react everywhere. no emojis, ever.

## animation
framer-motion for the sidebar overlay, hero entrance, and small floating reveals.

## font engine
opentype.js. the editor stores strokes as canvas-space polylines, the engine offsets them by a pen width into a closed filled outline, scales canvas pixels to a 1000-upm design box and flips y so the result matches opentype's baseline.

## why this stack
- tanstack start gives modern routing and server functions without locking us into next.js
- vite keeps the dev loop instant
- zustand avoids the ceremony of redux for a creative tool with many tiny pieces of state
- opentype.js is the only mature pure-js path to real .ttf output without a backend
