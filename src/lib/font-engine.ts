/**
 * font engine - turns project glyph svg paths into a real .ttf/.otf in browser.
 * uses opentype.js. paths are authored in a 1000-unit design box (y-up after flip).
 */
import * as opentype from "opentype.js";
import type { FontProject } from "./font-store";

const UPM = 1000;

function svgPathToOpentype(d: string): opentype.Path {
  // accept simple M/L/C/Z subset that the editor produces.
  // we expect coordinates already in font-units, y-up.
  const p = new opentype.Path();
  const tokens = d.match(/[MLCZ][^MLCZ]*/gi) ?? [];
  let cx = 0;
  let cy = 0;
  for (const t of tokens) {
    const cmd = t[0];
    const nums = t
      .slice(1)
      .trim()
      .split(/[\s,]+/)
      .filter(Boolean)
      .map(Number);
    if (cmd === "M") {
      p.moveTo(nums[0], nums[1]);
      cx = nums[0]; cy = nums[1];
    } else if (cmd === "L") {
      p.lineTo(nums[0], nums[1]);
      cx = nums[0]; cy = nums[1];
    } else if (cmd === "C") {
      p.curveTo(nums[0], nums[1], nums[2], nums[3], nums[4], nums[5]);
      cx = nums[4]; cy = nums[5];
    } else if (cmd.toUpperCase() === "Z") {
      p.close();
    }
  }
  return p;
}

export function buildFont(project: FontProject): opentype.Font {
  const notdef = new opentype.Glyph({
    name: ".notdef",
    unicode: 0,
    advanceWidth: 600,
    path: new opentype.Path(),
  });

  const glyphs: opentype.Glyph[] = [notdef];

  // space
  glyphs.push(
    new opentype.Glyph({
      name: "space",
      unicode: 32,
      advanceWidth: 300,
      path: new opentype.Path(),
    }),
  );

  for (const [ch, g] of Object.entries(project.glyphs)) {
    const path = g.path ? svgPathToOpentype(g.path) : new opentype.Path();
    glyphs.push(
      new opentype.Glyph({
        name: `uni${g.unicode.toString(16).padStart(4, "0").toUpperCase()}`,
        unicode: g.unicode,
        advanceWidth: g.width ?? 600,
        path,
      }),
    );
  }

  return new opentype.Font({
    familyName: project.name || "fontasy",
    styleName: project.styles[0] ?? "Regular",
    unitsPerEm: UPM,
    ascender: 800,
    descender: -200,
    glyphs,
  });
}

export function downloadFont(project: FontProject, ext: "ttf" | "otf" = "ttf") {
  const font = buildFont(project);
  const buffer = font.toArrayBuffer();
  const blob = new Blob([buffer], { type: "font/ttf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${project.name.replace(/\s+/g, "-")}.${ext}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}