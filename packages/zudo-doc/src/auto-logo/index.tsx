/** @jsxRuntime automatic */
// auto-logo — deterministic generated fallback logo for the home hero.
//
// A fresh scaffold ships no `/img/logo.svg`, which used to leave the hero's
// mask block rendering against a missing asset. When `settings.logo` is
// `"auto"` (the default), `HomePageView` renders this component instead: a
// "decorated plate" SVG — plate + thin inner frame + diagonal corner rays +
// centered disc + a Zudo Icons glyph (rounded family, one of 16 subjects in
// glyphs.ts) — chosen purely from the site name.
// Same seed always produces the same logo; no stored asset, no client JS.
//
// Color contract: the plate fills `var(--color-bg)` so the tile interior is
// the page background, and the frame lines, corner rays, and center disc are
// drawn in `currentColor` (give the element `text-fg`); the glyph is then
// knocked back out of the disc with `var(--color-bg)`. Both tokens are
// theme-driven, so the logo adapts to light/dark automatically and light
// mode is the exact inverse of dark. The visual recipe is the
// `plate-rays-icon` variant picked from the design prototype (cclogs
// `auto-logo-gen`).
//
// Plate geometry lives in ./shapes.ts and glyph geometry is converted by
// ./glyph-geometry.ts, both as plain data shared with the dependency-free
// string builders (./standalone.ts, ./icon.ts) so the renderers cannot drift.

import { h } from "@takazudo/zfb/zudo-react";
import type { Description } from "@takazudo/zfb/zudo-react";
import type { JSX } from "@takazudo/zfb/zudo-react/jsx-runtime";
import {
  W,
  H,
  PLATE_SHAPE,
  INNER_FRAME_SHAPE,
  RAY_SHAPES,
  DISC_SHAPE,
  GLYPH_TRANSFORM,
  pickGlyphName,
  type ShapePrimitive,
} from "./shapes.js";
import { buildGlyphGroup } from "./glyph-geometry.js";

export { pickGlyphName };
export { renderAutoLogoStandaloneSvg } from "./standalone.js";
export { renderAutoLogoIconSvg } from "./icon.js";

/** Props for {@link AutoLogo}. */
export interface AutoLogoProps {
  /** Deterministic seed — pass `settings.siteName`. */
  seed: string;
  /** Class list for the root `<svg>` (sizing/color, e.g. `w-[320px] text-fg`). */
  class?: string;
}

function renderShape({ el, attrs, children }: ShapePrimitive, key?: number): Description {
  const props = key !== undefined ? { ...attrs, key } : attrs;
  return children ? h(el, props, ...children.map((child, i) => renderShape(child, i))) : h(el, props);
}

/**
 * Generated "decorated plate" logo — plate + frame + corner rays + disc +
 * seeded Zudo Icons glyph. Server-rendered, deterministic per seed.
 */
export function AutoLogo({ seed, class: className }: AutoLogoProps): JSX.Element {
  const glyphName = pickGlyphName(seed);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} fill="currentColor" class={className} data-auto-logo={glyphName} aria-hidden="true">
      {renderShape(PLATE_SHAPE)}
      {renderShape(INNER_FRAME_SHAPE)}
      {RAY_SHAPES.map((ray, i) => renderShape(ray, i))}
      {renderShape(DISC_SHAPE)}
      {renderShape(buildGlyphGroup(glyphName, GLYPH_TRANSFORM))}
    </svg>
  );
}
