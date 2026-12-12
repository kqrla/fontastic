import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// people can bring their own vision model key. every provider listed speaks the
// openai-compatible chat format, so one request shape covers all of them.
const BYOK_ENDPOINTS = {
  openai: "https://api.openai.com/v1/chat/completions",
  gemini: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
  openrouter: "https://openrouter.ai/api/v1/chat/completions",
} as const;

const analyzeInputSchema = z.object({
  imageUrl: z.string().url().max(4000),
  byok: z
    .object({
      provider: z.enum(["openai", "gemini", "openrouter"]),
      apiKey: z.string().min(8).max(400),
      model: z.string().min(1).max(120),
    })
    .optional(),
});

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
  .inputValidator((data) => analyzeInputSchema.parse(data))
  .handler(async ({ data }): Promise<AnalysisResult> => {
    // the person's own key is used only for this request and never stored on the server
    const byok = data.byok;
    const key = byok ? byok.apiKey : process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("vision model is not configured");
    const endpoint = byok ? BYOK_ENDPOINTS[byok.provider] : "https://ai.gateway.lovable.dev/v1/chat/completions";
    const model = byok ? byok.model : "google/gemini-3.8-flash";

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
        response_format: { type: "json_object" },
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      console.error("vision model error", res.status, text.slice(0, 300));
      if (byok && (res.status === 401 || res.status === 403)) throw new Error("your api key was rejected by the provider.");
      if (res.status === 429) throw new Error("rate limited, please try again in a moment.");
      if (res.status === 402) throw new Error("ai credits exhausted. add credits or use your own key.");
      throw new Error(byok ? "your vision model could not read this image." : "the vision model could not read this image.");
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