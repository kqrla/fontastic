# port.md - run fontasy locally

fontasy is a tanstack start project. you need bun (or npm / pnpm).

## install
```
bun install
```

## environment
no env vars are required for the default in-memory experience. when you connect a backend you will add:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server only)

## develop
```
bun run dev
```
opens the vite dev server with hmr.

## build
```
bun run build
```
outputs the production bundle.

## preview the production build
```
bun run start
```

## file conventions
- routes live in `src/routes/`. file names map to urls (`fonts.tsx` -> `/fonts`).
- the font engine and store live in `src/lib/`.
- design tokens are in `src/styles.css`. never write raw colors in components.

## deploying
the template targets edge runtimes (cloudflare workers). any vite-compatible host will work for a static export. for the font engine no server is required, font generation runs in the browser.
