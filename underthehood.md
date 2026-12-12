# under the hood

## shared document layout
the document shell owns the metadata header, page navigation, theme and account controls, studio menu, and footer. the landing page uses it directly; studio pages keep the existing app shell interface. this changes the framing without changing editor state or the font pipeline.

## folder layout
```
src/
  assets/            generated hero artwork
  components/        app shell, sidebar, sidebar state
  lib/
    font-store.ts    zustand store for fonts, glyphs, active selection
    font-engine.ts   opentype.js compiler + download helper
  routes/            file-based routes (index, fonts, glyphs, editor, export, ...)
  styles.css         design system
public/
  fonts/             tiempos-light.woff2
```

we group by domain rather than file type. the editor, store and engine live next to each other in `lib/` because they are one logical thing: the font creation pipeline.

## data flow

```
user draws strokes in editor
        |
        v
strokes (canvas pixels) ----save----> font-store.updateGlyphPath
                                              |
                                              v
                                  font.glyphs[ch].path  (svg-ish d string in 1000 upm, y-up)
                                              |
                                              v
                                  font-engine.buildFont(project)
                                              |
                                              v
                                  opentype.js Font instance
                                              |
                                              v
                                  toArrayBuffer() -> Blob -> download
```

key decision: the editor saves into the same 1000 upm coordinate system the engine expects, so building a font never needs a second translation pass. the only conversion is canvas-pixels-to-font-units (`scale = 1000 / CANVAS`) and a y-axis flip.

## sidebar overlay vs push
we explicitly chose an overlay sidebar (slides over content, blurs background) rather than a push layout. this keeps the main canvas perfectly stable while navigating, which matters for tactile creative work.

## why all lowercase
the product voice is intentionally calm and informal. lowercase is enforced visually (text content) but not as a css transform, so screen readers still get the literal copy.

## why no shadcn defaults
shadcn components ship with sharp corners and corporate borders. we either skip them or rewrap them in `paper-card` / `pencil-border` utilities. nothing in the ui uses the default rounded-md / shadow-sm look.
