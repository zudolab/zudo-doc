import { describe, it, expect } from "vitest";
import bookOpen from "@takazudo/zudo-icons/styles/rounded/icons/book-open";
import terminal from "@takazudo/zudo-icons/styles/rounded/icons/terminal";
import { GLYPH_FAMILY, GLYPH_LEAVES, GLYPH_NAMES, hashString, pickGlyphName } from "../glyphs.js";
import * as shapesModule from "../shapes.js";

// Subject selection contract (#4958): a fixed, ordered list of 16 rounded
// Zudo Icons subjects indexed by FNV-1a over the seed.

const SUBJECTS = [
  "book-open",
  "bookmark",
  "braces",
  "circuit",
  "code",
  "compass",
  "components",
  "cube",
  "file-text",
  "globe",
  "layers",
  "lightbulb",
  "message",
  "rocket",
  "terminal",
  "tree",
];

describe("generated-logo subject list", () => {
  it("is exactly the 16 curated subjects, in selection order", () => {
    expect([...GLYPH_NAMES]).toEqual(SUBJECTS);
  });

  it("maps every subject to its rounded-family leaf with a 24×24 viewBox", () => {
    expect(Object.keys(GLYPH_LEAVES).sort()).toEqual([...SUBJECTS].sort());
    for (const name of GLYPH_NAMES) {
      const leaf = GLYPH_LEAVES[name];
      expect(leaf.family, `${name} family`).toBe(GLYPH_FAMILY);
      expect(leaf.family).toBe("rounded");
      expect(leaf.id, `${name} id`).toBe(name);
      expect(leaf.viewBox).toEqual([0, 0, 24, 24]);
      expect(leaf.nodes.length, `${name} nodes`).toBeGreaterThan(0);
    }
  });

  it("uses the installed package's leaf objects, not copies", () => {
    expect(GLYPH_LEAVES["book-open"]).toBe(bookOpen);
    expect(GLYPH_LEAVES.terminal).toBe(terminal);
  });

  it("no longer carries the hand-authored glyph set", () => {
    for (const old of ["book", "doc", "bulb", "chat"]) {
      expect(GLYPH_NAMES as readonly string[], `old glyph ${old}`).not.toContain(old);
    }
    expect("GLYPH_SHAPES" in shapesModule).toBe(false);
  });
});

describe("pickGlyphName", () => {
  it("keeps the FNV-1a 32-bit hash", () => {
    expect(hashString("")).toBe(2166136261);
    expect(hashString("zudo-doc")).toBe(3839011978);
    expect(hashString("ドキュメント")).toBe(3577132970);
    expect(hashString("📚 Docs")).toBe(1062725773);
  });

  it("is deterministic across repeated calls", () => {
    for (const seed of ["zudo-doc", "ドキュメント", "📚 Docs", ""]) {
      const first = pickGlyphName(seed);
      for (let i = 0; i < 5; i++) expect(pickGlyphName(seed)).toBe(first);
    }
  });

  // Pinned selections. A change here changes the generated mark of an
  // existing site, so it must be a deliberate, documented breaking change.
  it.each([
    ["zudo-doc", "layers"],
    ["zudo-doc Showcase", "tree"],
    ["Test Site", "code"],
    ["Another Site", "cube"],
    ["acme-docs", "bookmark"],
    ["hyperfab", "braces"],
    ["moon-kit", "globe"],
    ["ドキュメント", "layers"],
    ["技術メモ", "cube"],
    ["📚 Docs", "rocket"],
    ["Café Notes", "globe"],
    ["Ünïcödé", "components"],
  ])("%j -> %s", (seed, expected) => {
    expect(pickGlyphName(seed)).toBe(expected);
  });

  it("reaches every one of the 16 subjects", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200 && seen.size < SUBJECTS.length; i++) seen.add(pickGlyphName(`seed-${i}`));
    expect([...seen].sort()).toEqual([...SUBJECTS].sort());
  });
});
