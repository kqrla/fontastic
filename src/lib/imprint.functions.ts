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

    const system = `You are a handwriting analysis engine for a font extraction tool.
Analyze the handwriting sample and return STRICT JSON of the form:
{
  "summary": string,
  "style": { "slant": string, "weight": string, "roundness": string, "spacing": string, "mood": string },
  "glyphsFound": number,
  "characters": [ { "char": "A", "status": "extracted"|"generated"|"missing", "samples": number, "confidence": number, "note": string } ]
}
Include every uppercase A-Z, lowercase a-z, and 0-9. For characters not visible in the sample but inferrable from related strokes, mark status "generated". For characters with no usable basis, mark "missing".`;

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
              { type: "text", text: "Analyze this handwriting sample and return the JSON." },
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