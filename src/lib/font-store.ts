import { create } from "zustand";

export type FontCategory =
  | "handwritten"
  | "serif"
  | "sans-serif"
  | "calligraphy"
  | "display"
  | "dingbat"
  | "experimental";

export interface GlyphData {
  unicode: number;
  char: string;
  // svg path commands in a 1000x1000 design box
  path: string | null;
  width: number;
  // optional reference image (data url) for tracing in the editor
  image?: string | null;
  notes?: string;
}

export interface FontProject {
  id: string;
  name: string;
  description: string;
  category: FontCategory;
  subcategory?: string;
  tags: string[];
  designer: string;
  version: string;
  previewSentence: string;
  multilingual: boolean;
  alternates: number;
  styles: string[];
  lastEdited: number;
  glyphs: Record<string, GlyphData>;
}

const seedLatin = (): Record<string, GlyphData> => {
  const out: Record<string, GlyphData> = {};
  const ranges: [number, number][] = [
    [0x41, 0x5a], // A-Z
    [0x61, 0x7a], // a-z
    [0x30, 0x39], // 0-9
  ];
  for (const [s, e] of ranges) {
    for (let i = s; i <= e; i++) {
      const ch = String.fromCharCode(i);
      out[ch] = { unicode: i, char: ch, path: null, width: 600 };
    }
  }
  // a few punctuation
  for (const ch of [".", ",", "!", "?", "'", ":", ";", "-", "&"]) {
    out[ch] = { unicode: ch.charCodeAt(0), char: ch, path: null, width: 400 };
  }
  return out;
};

const sample = (): FontProject[] => [
  {
    id: "f-notebook",
    name: "notebook serif",
    description: "a soft editorial serif for long-form reading and quiet notes.",
    category: "serif",
    subcategory: "book serif",
    tags: ["editorial", "reading", "print"],
    designer: "you",
    version: "0.3",
    previewSentence: "the quiet pages remember everything.",
    multilingual: true,
    alternates: 4,
    styles: ["regular", "italic", "bold"],
    lastEdited: Date.now() - 1000 * 60 * 60 * 12,
    glyphs: seedLatin(),
  },
  {
    id: "f-margin",
    name: "margin scribble",
    description: "handwritten notes from the side of a textbook.",
    category: "handwritten",
    subcategory: "notetaking",
    tags: ["journal", "casual", "messy"],
    designer: "you",
    version: "0.1",
    previewSentence: "small thoughts in the margin.",
    multilingual: false,
    alternates: 12,
    styles: ["regular"],
    lastEdited: Date.now() - 1000 * 60 * 60 * 48,
    glyphs: seedLatin(),
  },
  {
    id: "f-bloom",
    name: "bloom display",
    description: "tall, romantic display face for poster covers and zines.",
    category: "display",
    subcategory: "posters",
    tags: ["logos", "branding", "poster"],
    designer: "you",
    version: "0.2",
    previewSentence: "everything blooms eventually.",
    multilingual: false,
    alternates: 2,
    styles: ["regular", "bold"],
    lastEdited: Date.now() - 1000 * 60 * 60 * 200,
    glyphs: seedLatin(),
  },
];

interface FontStore {
  fonts: FontProject[];
  activeFontId: string;
  activeGlyph: string;
  setActiveFont: (id: string) => void;
  setActiveGlyph: (ch: string) => void;
  updateGlyphPath: (fontId: string, ch: string, path: string) => void;
  setGlyphImage: (fontId: string, ch: string, image: string | null) => void;
  createFont: (name: string, category: FontCategory) => string;
}

export const useFontStore = create<FontStore>((set, get) => ({
  fonts: sample(),
  activeFontId: "f-notebook",
  activeGlyph: "A",
  setActiveFont: (id) => set({ activeFontId: id }),
  setActiveGlyph: (ch) => set({ activeGlyph: ch }),
  updateGlyphPath: (fontId, ch, path) =>
    set((s) => ({
      fonts: s.fonts.map((f) =>
        f.id !== fontId
          ? f
          : {
              ...f,
              lastEdited: Date.now(),
              glyphs: {
                ...f.glyphs,
                [ch]: { ...f.glyphs[ch], path },
              },
            },
      ),
    })),
  setGlyphImage: (fontId, ch, image) =>
    set((s) => ({
      fonts: s.fonts.map((f) =>
        f.id !== fontId
          ? f
          : {
              ...f,
              glyphs: {
                ...f.glyphs,
                [ch]: { ...f.glyphs[ch], image },
              },
            },
      ),
    })),
  createFont: (name, category) => {
    const id = `f-${Date.now()}`;
    const project: FontProject = {
      id,
      name,
      description: "a brand new font, waiting to grow.",
      category,
      tags: [],
      designer: "you",
      version: "0.1",
      previewSentence: "the beginning of something.",
      multilingual: false,
      alternates: 0,
      styles: ["regular"],
      lastEdited: Date.now(),
      glyphs: seedLatin(),
    };
    set({ fonts: [project, ...get().fonts], activeFontId: id });
    return id;
  },
}));

export const completion = (f: FontProject): number => {
  const total = Object.keys(f.glyphs).length;
  const done = Object.values(f.glyphs).filter((g) => g.path).length;
  return total === 0 ? 0 : Math.round((done / total) * 100);
};