// auto-logo/glyphs.ts — the curated subject list for the generated logo
// (issue #4958). Every glyph is a rounded-family Zudo Icons leaf imported
// statically per icon, so the import graph reaches only these 16 icon
// modules — never the zudo-icons registry, build or metadata entries.
//
// Plain data only — no JSX, no node:* — shared by the live component
// (index.tsx) and the two string renderers (standalone.ts, icon.ts).
//
// Declarations: everything exported here is typed with the local
// icon-types.ts mirror, so the emitted .d.ts never imports
// `@takazudo/zudo-icons` (#4934).

import bookOpen from "@takazudo/zudo-icons/styles/rounded/icons/book-open";
import bookmark from "@takazudo/zudo-icons/styles/rounded/icons/bookmark";
import braces from "@takazudo/zudo-icons/styles/rounded/icons/braces";
import circuit from "@takazudo/zudo-icons/styles/rounded/icons/circuit";
import code from "@takazudo/zudo-icons/styles/rounded/icons/code";
import compass from "@takazudo/zudo-icons/styles/rounded/icons/compass";
import components from "@takazudo/zudo-icons/styles/rounded/icons/components";
import cube from "@takazudo/zudo-icons/styles/rounded/icons/cube";
import fileText from "@takazudo/zudo-icons/styles/rounded/icons/file-text";
import globe from "@takazudo/zudo-icons/styles/rounded/icons/globe";
import layers from "@takazudo/zudo-icons/styles/rounded/icons/layers";
import lightbulb from "@takazudo/zudo-icons/styles/rounded/icons/lightbulb";
import message from "@takazudo/zudo-icons/styles/rounded/icons/message";
import rocket from "@takazudo/zudo-icons/styles/rounded/icons/rocket";
import terminal from "@takazudo/zudo-icons/styles/rounded/icons/terminal";
import tree from "@takazudo/zudo-icons/styles/rounded/icons/tree";
import type { Leaf } from "../category-icons/icon-types.js";

/**
 * The 16 generated-logo subjects, in selection order. `pickGlyphName`
 * indexes this list, so reordering, adding or removing an entry changes
 * which subject an existing `siteName` gets.
 */
export const GLYPH_NAMES = [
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
] as const;

/** One generated-logo subject id. */
export type GlyphName = (typeof GLYPH_NAMES)[number];

/** Zudo Icons family every subject is drawn from. */
export const GLYPH_FAMILY = "rounded";

/** Rounded-family leaf per subject. */
export const GLYPH_LEAVES: Readonly<Record<GlyphName, Leaf>> = {
  "book-open": bookOpen,
  bookmark,
  braces,
  circuit,
  code,
  compass,
  components,
  cube,
  "file-text": fileText,
  globe,
  layers,
  lightbulb,
  message,
  rocket,
  terminal,
  tree,
};

/** FNV-1a 32-bit hash over UTF-16 code units — the deterministic seed source. */
export function hashString(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministic subject id for a seed (pass `settings.siteName`). */
export function pickGlyphName(seed: string): GlyphName {
  return GLYPH_NAMES[hashString(seed) % GLYPH_NAMES.length]!;
}
