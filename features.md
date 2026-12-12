# features

## document layout
- compact metadata header, visible page links, and full studio menu
- numbered, ruled sections inspired by prixie's document layout
- shared structure across the landing page and studio, retaining fontasy's typography and pastel accents

## symbol font coverage
- everything we need includes dingbat, webding-style, and wingding-style symbol collections
- unicode symbols cover arrows, mathematical marks, currency, and other character mappings
- these feature descriptions do not bundle proprietary webdings or wingdings fonts

## fonts library
- bento-card library of every font project
- categories (handwritten, serif, sans, calligraphy, display, dingbat, experimental)
- search, filter, sort by completion / glyph count / alphabetical
- per-font preview, tag chips, multilingual + alternate badges, completion bar

## glyph inventory
- tabbed grid for uppercase, lowercase, numbers, punctuation
- unicode label on every tile, dashed placeholder for missing glyphs
- search by glyph or unicode code

## glyph editor
- pencil-paper canvas with baseline, x-height, cap and descender guides
- pen, eraser, undo, redo, clear
- inspector with advance width, bearings, slant, alternates strip
- saves to a vector path that the font engine can compile

## font engine
- runs entirely in the browser using opentype.js
- converts editor strokes (canvas pixels, y-down) into proper font units (1000 upm, y-up)
- emits a real .ttf binary that can be downloaded and installed

## export center
- one click download for .ttf, .otf, .woff, .woff2
- generated css `@font-face` embed snippet
- metadata panel (family, designer, version, license)

## multilingual / languages
- script packs for latin, greek, cyrillic, arabic, devanagari, kana, hangul, hebrew, thai
- per-script enable toggle and completion bar

## templates
- printable practice sheets, drag-drop upload, camera import, single-glyph import
- intentionally supports slow, progressive font creation

## inspo board
- kanban columns (notetaking, signature, calligraphy, logos, dingbats, unfinished)
- soft cards with previews and progress

## kerning lab
- live preview with preset phrases
- sliders for size, tracking, line height
- per-font preview using either the serif or hand family

## sidebar shell
- slide-out left sidebar with blurred dark overlay
- pastel marker swipe highlights the active section
- bottom area holds account, billing, faq, support
