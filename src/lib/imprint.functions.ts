import { createServerFn } from "@tanstack/react-start";

type CharStatus = "extracted" | "generated" | "missing";
interface CharEntry {
  char: string;
  status: CharStatus;
  samples?: number;
  confidence?: number;
  note?: string;
}
interface AnalysisResult {
  summary: string;
  style: {
    slant: string;
    weight: string;
    roundness: string;
    spacing: string;
    mood: string;
  };
  glyphsFound: number;
  characters: CharEntry[];
}

const ALPHABET = [
  ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  ..."abcdefghijklmnopqrstuvwxyz",
  ..."0123456789",
];

function fallbackResult(reason: string): AnalysisResult {
  return {
    summary: reason,
    style: { slant: "unknown", weight: "unknown", roundness: "unknown", spacing: "unknown", mood: "unknown" },
    glyphsFound: 0,
    characters: ALPHABET.map((c) => ({ char: c, status: "missing" as const })),
  };
}

export const analyzeHandwriting = createServerFn({ method: "POST" })
  .inputValidator((data: { imageUrl: string }) => data)
  .handler(async ({ data }): Promise<AnalysisResult> => {
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("LOVABLE_API_KEY missing");

    const system = `You are a lettering analysis engine for a font extraction tool.
The input image may contain ANY kind of lettering: handwriting, a printed
book page, a logo, a screenshot of a typeface, a sign, a poster, graffiti,
calligraphy, hand-drawn type, or a partial alphabet. Your job is to read the
visible glyphs, infer the underlying style (proportions, slant, weight,
contrast, terminals, spacing, mood) and report which characters are present,
which can be reconstructed from the visible style, and which are missing.
Return STRICT JSON of the form:
{
  "summary": string,
  "style": { "slant": string, "weight": string, "roundness": string, "spacing": string, "mood": string },
  "glyphsFound": number,
  "characters": [ { "char": "A", "status": "extracted"|"generated"|"missing", "samples": number, "confidence": number, "note": string } ]
}
Include every uppercase A-Z, lowercase a-z, and 0-9. Mark "extracted" when
the glyph is clearly visible in the source, "generated" when it can be
confidently reconstructed from the style of the visible glyphs, and
"missing" when there is no reliable basis to infer it.`;

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: system },
          {
            role: "user",
            content: [
              { type: "text", text: "Analyze the lettering, typography, or handwriting in this image and return the JSON. Treat any visible text style as the target font to complete." },
              { type: "image_url", image_url: { url: data.imageUrl } },
            ],
          },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      if (res.status === 429) throw new Error("Rate limited, please try again in a moment.");
      if (res.status === 402) throw new Error("AI credits exhausted. Add credits in your workspace.");
      throw new Error(`AI gateway error ${res.status}: ${text.slice(0, 200)}`);
    }

    const payload = await res.json();
    const content: string = payload?.choices?.[0]?.message?.content ?? "";
    try {
      const parsed = JSON.parse(content);
      const known = new Map<string, CharEntry>();
      for (const c of parsed.characters ?? []) {
        if (typeof c?.char === "string") known.set(c.char, c);
      }
      const characters = ALPHABET.map(
        (ch) => known.get(ch) ?? { char: ch, status: "missing" as const },
      );
      return {
        summary: parsed.summary ?? "Handwriting analyzed.",
        style: parsed.style ?? fallbackResult("").style,
        glyphsFound: parsed.glyphsFound ?? characters.filter((c) => c.status === "extracted").length,
        characters,
      };
    } catch {
      return fallbackResult("Could not parse model output, returning empty inventory.");
    }
  });