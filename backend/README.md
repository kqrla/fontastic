# fontbridge

a backend for the fontasy family. it takes glyphs from any of the four tools,
puts them in one metric system, and compiles a whole font family: static styles
(regular / medium / semibold / bold, upright and italic) **and** a real variable
font with a `wght` axis, as ttf / otf / woff / woff2.

everything that can be deterministic is: no model is involved in tracing,
spacing, emboldening, slanting or compiling. a vision model is optional and only
ever proposes a raster sheet, which then goes through the same deterministic
tracer.

```
  fontasy studio (this repo)  ─┐
  fabric editor export        ─┤   adapters        geometry        compiler
  fontasy / fontasy_fork      ─┼─► raw glyphs ─► normalize ─► build ─► ttf
  (figma plugin payload)      ─┤   (font units     (UPM 1000,      (masters,   otf
  fontasy-mask (svg letters)  ─┤    or pixels)      y-up,         gvar)       woff
  scans / photos / video      ─┘                    baselines)                woff2
```

## the bridge

| source | adapter | what it reads |
| --- | --- | --- |
| this repo's studio store, and the fabric editor export | `editor` | `{glyphs: {char: {path, width}}}` or `{glyphs: [{character, svgPath}]}`, font units |
| fontasy + fontasy_fork figma plugin | `plugin` | `{sections: [{type, chars: [{label, vectorPath, bounds}]}]}`, bbox-local pixels |
| fontasy-mask, illustrator, figma svg export | `svg` | one svg per letter (`A.svg`, `u0041.svg`) or a zip of them |
| practice sheets, photos, video frames | `scan` | png / jpg / webp / avif / gif / multi-page; traced server-side |
| anything already vectorised | `glyphs` | `[{label, path, unicode?, advance?, space, row?}]` |

`scan` is a server-side port of the plugin pipeline: grayscale → gaussian blur →
otsu (plateau-centred) → gap bridging → 4-connected components → fragment merge →
row grouping → case classification → moore boundary trace → counter detection →
douglas-peucker → catmull-rom → cubic beziers. each detected row gets its own
baseline, so a sheet with several lines stays on several lines.

## deterministic build

1. **normalize** — every group (font units or image pixels) is measured, scaled so
   cap height hits 700 units, aligned on its baseline, and given side bearings.
2. **skeleton** — each outline is converted cubic → quadratic exactly once.
3. **masters** — weight offsets every point along its normal (topology preserved),
   italic shears it, and the left side bearing is kept constant, so
   `wght 400` and `wght 700` have identical point counts.
4. **variable font** — fontTools `varLib` interpolates those compatible masters
   into `fvar` + `gvar` + `STAT`.
5. **statics** — instanced from that same variable font, then named by RIBBI rules
   (`Family`, `Family SemiBold`, `Family Bold Italic`, …) and written as ttf, otf
   (CFF), woff and woff2.

because the statics are instances of the variable font, they can never drift from
it, and bold is a real interpolation rather than a separate drawing.

## run it

```sh
docker compose -f docker-compose.base44.yml up -d
curl -s localhost:8000/health
```

there is no user-facing page in this project, so nothing listens on port 3000 and
the preview panel stays on its loading screen. open the api instead:

- docs (swagger): `https://8000-$BASE44_PUBLIC_HOST_SUFFIX/docs`
- health: `https://8000-$BASE44_PUBLIC_HOST_SUFFIX/health`

## api

| method | path | what it does |
| --- | --- | --- |
| GET | `/health` | status, version, whether vision is configured |
| GET | `/api/v1/capabilities` | sources, formats, styles, axes, limits |
| POST | `/api/v1/build` | build a family from any mix of sources |
| POST | `/api/v1/build/from-scan` | upload images, trace them, build in one call |
| POST | `/api/v1/scan` | trace only, returns glyph paths + rows |
| POST | `/api/v1/complete/vision` | optional: ask a vision model for missing letters |
| GET | `/api/v1/builds` | recent builds |
| GET | `/api/v1/builds/{id}` | manifest (files, sha256, metrics, coverage) |
| GET | `/api/v1/builds/{id}/files/{name}` | download an artifact |
| GET | `/api/v1/builds/{id}/specimen.svg` | outline specimen of the compiled font |
| GET | `/api/v1/builds/{id}/preview.png` | freetype render (`?text=`, `?size=`, `?style=`) |
| GET | `/api/v1/builds/{id}/preview-sheet.png` | multi-line freetype specimen |
| GET | `/api/v1/builds/{id}/weights.png` | weight ramp rendered from the variable font |

### build from the studio / editor

```sh
curl -s -X POST localhost:8000/api/v1/build \
  -H 'content-type: application/json' \
  --data @examples/build-request.json
```

### build from a scanned sheet

```sh
curl -s -X POST localhost:8000/api/v1/build/from-scan \
  -F 'files=@sheet.png' \
  -F 'options={"row_types":["caps","lower"]}' \
  -F 'family=my hand' \
  -F 'formats=ttf,woff2'
```

scan options: `threshold` (null = otsu), `invert`, `blur_sigma`, `dilate_radius`,
`epsilon`, `min_area_ratio`, `max_area_ratio`, `mode` (`alphabetic` / `dingbat` /
`bead`), `row_types`, `max_side`.

### build from the figma plugin

post the plugin message body straight through:

```sh
curl -s -X POST localhost:8000/api/v1/build \
  -H 'content-type: application/json' \
  --data '{"family":"from figma","sources":[{"kind":"plugin","document":'"$(cat payload.json)"'}]}'
```

## optional vision completion

deterministic completion needs no model:

- `derive: true` composes precomposed latin letters from a drawn base + combining
  mark (`unicodedata` decides the pairs), and copies obvious twins (`O` → `0`,
  `l` → `1`, `S` → `5`, `Z` → `2`, `B` → `8`, `g` → `9`) when the target is missing.

the vision pass is off until it is configured. it renders the drawn glyphs to a
reference sheet, asks an openai-compatible image endpoint for a lettering sheet in
that style, then traces the result with the same deterministic pipeline:

```sh
FONTBRIDGE_VISION_BASE_URL=https://api.openai.com/v1
FONTBRIDGE_VISION_API_KEY=...
FONTBRIDGE_VISION_IMAGE_MODEL=gpt-image-1
```

`POST /api/v1/complete/vision` answers `501` with a clear message while it is
unconfigured. it is a proposal, not a guarantee: the returned outlines still have
to be looked at.

## tests

```sh
docker run --rm -v "$PWD/backend:/app" -w /app python:3.12-slim \
  sh -c 'pip install -q -r requirements-dev.txt && python -m pytest'
```

36 tests cover geometry, the trace pipeline, every adapter, the compiler and the
api. the compiler tests open the finished binaries, check `fvar`/`gvar`/CFF, shape
text with harfbuzz and render with freetype, so a green run means the files are
real fonts.

## limits (on purpose)

- no kerning table yet; advances come from ink width + side bearings.
- bold is a normal-offset interpolation, not a separately drawn master. it is
  stable and cheap, and it can look slightly rounded on very tight corners.
- bead mode traces the raster like everything else; there is no sbix/colr bitmap
  font output.
- one family per build; no designspace upload.

## layout

```
backend/
  fontbridge/
    geometry.py     outlines, winding, quadratic conversion, emboldening, shear
    trace.py        the deterministic raster pipeline
    metrics.py      normalisation, baselines, vertical metrics
    builder.py      masters, variable font, statics, formats, naming
    completion.py   deterministic derivation + optional vision pass
    specimen.py     svg specimen from the compiled binary
    preview.py      freetype renders
    rasterize.py    outline rasteriser (specimens, vision reference)
    pipeline.py     sources -> family -> manifest
    store.py        build registry on disk
    adapters/       editor, plugin, svg, scan, glyphs
    main.py         fastapi app
  tests/
  examples/
```

## spinning this out as an orphan branch

this backend lives in `backend/` so it can be lifted into a branch of its own
without the frontend:

```sh
sh backend/scripts/publish_orphan_branch.sh fontbridge-backend
```

that creates an orphan branch whose root **is** this directory, rewrites the
compose mount accordingly, and commits. run it deliberately: it clears the working
tree of the branch it creates.
