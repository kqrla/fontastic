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

type ByokInput = { apiKey: string; baseUrl?: string; model?: string };

export const analyzeHandwriting = createServerFn({ method: "POST" })
  .inputValidator((data: { imageUrl: string; byok?: ByokInput }) => data)
  .handler(async ({ data }): Promise<AnalysisResult> => {
    const byokKey = data.byok?.apiKey?.trim();
    const key = byokKey || process.env.LOVABLE_API_KEY;
    if (!key) {
      throw new Error(
        "No vision model key configured. Add your own key under “bring your own model” on the imprint studio.",
      );
    }

    const endpoint = byokKey
      ? `${(data.byok?.baseUrl?.trim() || "https://api.openai.com/v1").replace(/\/+$/, "")}/chat/completions`
      : "https://ai.gateway.lovable.dev/v1/chat/completions";
    const model = byokKey
      ? data.byok?.model?.trim() || "gpt-4o-mini"
      : "google/gemini-2.5-flash";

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

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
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
        // only the gateway is known to support this; other providers rely on the prompt
        ...(byokKey ? {} : { response_format: { type: "json_object" } }),
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      if (res.status === 429) throw new Error("Rate limited, please try again in a moment.");
      if (res.status === 402) throw new Error("AI credits exhausted. Add credits in your workspace.");
      if (res.status === 401 || res.status === 403) {
        throw new Error("That model key was rejected. Check it under “bring your own model”.");
      }
      throw new Error(`vision model error ${res.status}: ${text.slice(0, 200)}`);
    }

    const payload = await res.json();
    const content: string = payload?.choices?.[0]?.message?.content ?? "";
    try {
      const cleaned = content.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
      const parsed = JSON.parse(cleaned);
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