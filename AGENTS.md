# repo notes

## fontasy studio (frontend)

- use the shared document shell for the landing and app shell so navigation and page framing stay consistent without coupling typography tools to public-page content.

tanstack start app in `src/`. `bun run dev` / `vite dev`; the font pipeline is
client-side (`src/lib/font-engine.ts`, opentype.js).

## backend/fontbridge

a separate backend-only service that bridges the whole fontasy family (this repo's
studio, the fabric editor export, the figma plugins in `kqrla/fontasy` and
`kqrla/fontasy_fork`, svg lettering from `kqrla/fontasy-mask`, and raw scans) and
compiles static styles plus a variable font.

things worth knowing before touching it:

- it is intentionally a **backend only**: nothing listens on port 3000, so the
  preview panel stays on its loading screen. the api is on host port 8000 —
  `https://8000-$BASE44_PUBLIC_HOST_SUFFIX/docs`.
- run it with `docker compose -f docker-compose.base44.yml up -d`. dependencies
  install into the `fontbridge_py` volume on start and re-install when
  `backend/requirements.txt` changes; builds land in `fontbridge_data` (`/data/<id>`).
- `woff2` output needs the `brotli` package (it is in requirements.txt); without it
  fontTools raises at save time.
- variable fonts only work because every master is derived from one quadratic
  skeleton (same point counts). emboldening offsets points along normals and then
  translates by the same amount to keep side bearings; if you change that, check
  `tests/test_build.py::test_master_glyph_structure_is_compatible` first.
- tests (host has no python runtime): `docker run --rm -v "$PWD/backend:/app" -w /app
  python:3.12-slim sh -c 'pip install -q -r requirements-dev.txt && python -m pytest'`
  — 37 tests, ~2s, no network.
- `backend/scripts/publish_orphan_branch.sh` lifts `backend/` into an orphan branch
  with the backend at its root and the compose mount rewritten.
