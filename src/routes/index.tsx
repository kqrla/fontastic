import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Download, Grid3x3, Languages, Layers, PenTool, Shapes, Wand2, Asterisk, SlidersHorizontal, ArrowUpRight } from "lucide-react";
import { DocumentShell } from "@/components/layout/document-shell";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "fontasy | your personal type foundry" },
    { name: "description", content: "draw, collect, and export your own fonts. a browser studio for lettering, dingbats, and unicode symbols." },
    { property: "og:title", content: "fontasy | your personal type foundry" },
    { property: "og:description", content: "one letter at a time. a personal studio for making typefaces and symbol fonts." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Landing,
});

const studioFeatures = [
  { icon: PenTool, title: "glyph editor", description: "draw a letter, trace an image, or reshape your vector nodes.", to: "/editor" },
  { icon: Wand2, title: "imprint", description: "start with lettering from a page, a logo, a sign, or a screenshot.", to: "/imprint" },
  { icon: Grid3x3, title: "glyph inventory", description: "collect characters and see which pieces of your alphabet are still missing.", to: "/glyphs" },
  { icon: Layers, title: "families & styles", description: "a place for regular, bold, italic, and all your different lettering moods.", to: "/fonts" },
  { icon: Languages, title: "multilingual", description: "make room for scripts, accents, and letters beyond the basic latin alphabet.", to: "/languages" },
  { icon: Download, title: "export anywhere", description: "take your work with you as .ttf, .otf, .woff, or .woff2.", to: "/export" },
  { icon: Shapes, title: "dingbat / webding / wingding", description: "design pictograms, ornamental marks, and webding- or wingding-style symbol collections.", to: "/glyphs" },
  { icon: SlidersHorizontal, title: "variable fonts", description: "blend weight, width, and slant along smooth axes in a single font file.", to: "/export" },
  { icon: Asterisk, title: "unicode symbols", description: "give arrows, mathematical marks, currency, and other symbols their own unicode character.", to: "/glyphs" },
] as const;

function Landing() {
  return (
    <DocumentShell>
      <div className="grid grid-cols-2 border-b border-primary/40 sm:grid-cols-4">
        {[{ label: "document", value: "the studio" }, { label: "type", value: "font creation" }, { label: "medium", value: "your browser" }, { label: "pace", value: "one letter at a time" }].map((field) => <div key={field.label} className="border-r border-primary/40 px-5 py-3 last:border-r-0"><div className="document-label">{field.label}</div><div className="mt-1 text-xs">{field.value}</div></div>)}
      </div>
      <section className="landing-cover">
        <div className="landing-cover-wash" />
        <div className="relative px-5 py-10 sm:px-10 sm:py-12">
          <p className="document-label text-primary">a personal type foundry</p>
          <h1 className="mt-3 font-serif text-7xl leading-none text-primary sm:text-8xl">fontasy</h1>
          <p className="mt-5 font-serif text-4xl leading-tight sm:text-5xl">draw a letter.<br />grow a <span className="font-hand">font.</span></p>
          <p className="mt-5 max-w-md text-base leading-relaxed">a sketchbook for drawing, tracing, and collecting letters. made in your browser. taken anywhere.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild><Link to="/fonts">open the studio <ArrowRight /></Link></Button>
            <Button asChild variant="outline"><Link to="/imprint">try imprint <Wand2 /></Link></Button>
          </div>
        </div>
      </section>
      <div className="document-strip">01 / a little introduction</div>
      <section className="grid border-b border-primary/40 md:grid-cols-2">
        <p className="px-5 py-7 font-serif text-2xl leading-relaxed sm:px-8 md:border-r md:border-primary/40">not a scary type-design tool.<br />your own collection of letters.</p>
        <p className="px-5 py-7 text-sm leading-relaxed text-muted-foreground sm:px-8">start with a sketch, a scan, or one letter you love. shape it in the editor, give it a place in your alphabet, and export a font that belongs to you.</p>
      </section>
      <section>
        <div className="document-strip">02 / the toolkit</div>
        <div className="border-b border-primary/40 px-5 py-7 sm:px-8"><h2 className="font-serif text-4xl text-primary">everything we need</h2><p className="mt-2 text-sm text-muted-foreground">letters, symbols, and the tools to bring them together.</p></div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4">
          {studioFeatures.map((feature, index) => <Link key={feature.title} to={feature.to} className="document-feature group flex min-h-56 flex-col border-b border-primary/40 p-5 hover:bg-accent/20 sm:border-r"><div className="flex items-center justify-between"><span className="document-label">0{index + 1}</span><feature.icon size={20} strokeWidth={1.4} className="text-primary" /></div><h3 className="mt-7 font-serif text-2xl">{feature.title}</h3><p className="mt-3 text-sm leading-relaxed text-muted-foreground">{feature.description}</p><ArrowUpRight size={16} className="mt-4 text-primary" /></Link>)}
        </div>
      </section>
      <div className="document-strip">03 / start with what you have</div>
      <section className="grid border-b border-primary/40 bg-mint/20 md:grid-cols-[1.4fr_1fr]">
        <div className="px-5 py-8 sm:px-8"><span className="document-label">imprint</span><h2 className="mt-3 font-serif text-4xl">a font can begin<br />anywhere.</h2><p className="mt-4 max-w-md text-sm leading-relaxed text-muted-foreground">a notebook page, a printed label, a poster, or a screenshot. bring lettering into imprint and explore the characters and style it detects.</p><Button asChild variant="outline" className="mt-6"><Link to="/imprint">bring your lettering <ArrowRight /></Link></Button></div>
        <div className="grid grid-cols-4 border-t border-primary/40 md:border-l md:border-t-0">{"abcdefghijkl".split("").map((letter) => <div key={letter} className="grid min-h-20 place-items-center border-b border-r border-primary/30 font-hand text-5xl">{letter}</div>)}</div>
      </section>
      <div className="document-strip">04 / the first page</div>
      <section className="flex flex-wrap items-center justify-between gap-6 bg-blush/20 px-5 py-9 sm:px-8"><div><h2 className="font-serif text-3xl">a space for your next alphabet.</h2><p className="mt-2 text-sm text-muted-foreground">no install. no rush. just your letters.</p></div><Button asChild><Link to="/account/demo">take a look around <ArrowRight /></Link></Button></section>
    </DocumentShell>
  );
}
