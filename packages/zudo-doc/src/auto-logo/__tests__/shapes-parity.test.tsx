/** @jsxRuntime automatic */
import { describe, it, expect } from "vitest";
import { renderSsr as render } from "../../__tests__/helpers/zudo-react.js";
import { AutoLogo } from "../index.js";
import { renderAutoLogoStandaloneSvg } from "../standalone.js";
import { renderAutoLogoIconSvg } from "../icon.js";
import { buildGlyphGroup } from "../glyph-geometry.js";
import { GLYPH_NAMES } from "../glyphs.js";
import {
  PLATE_SHAPE,
  INNER_FRAME_SHAPE,
  RAY_SHAPES,
  DISC_SHAPE,
  GLYPH_TRANSFORM,
  pickGlyphName,
  type ShapePrimitive,
} from "../shapes.js";

// Geometry-parity: prove `AutoLogo` (JSX) and `renderAutoLogoStandaloneSvg`
// (string builder) both draw exactly the primitives declared in shapes.ts
// plus the converted glyph tree — by counting element types against each
// renderer's output, not by diffing the renderers against each other (that
// would only prove they match one another, not that either reflects the
// shared data).

const EL_TYPES = ["g", "path", "line", "circle", "rect"] as const;

function countTags(html: string, el: (typeof EL_TYPES)[number]): number {
  const re = new RegExp(`<${el}[ />]`, "g");
  return html.match(re)?.length ?? 0;
}

function flatten(shapes: ShapePrimitive[]): ShapePrimitive[] {
  return shapes.flatMap((s) => [s, ...flatten(s.children ?? [])]);
}

function countByEl(shapes: ShapePrimitive[], el: (typeof EL_TYPES)[number]): number {
  return flatten(shapes).filter((s) => s.el === el).length;
}

function pathData(svg: string): string[] {
  return [...svg.matchAll(/<path[^>]* d="([^"]*)"/g)].map((m) => m[1]!);
}

function glyphTransforms(svg: string): string[] {
  return [...svg.matchAll(/<g[^>]* transform="([^"]*)"/g)].map((m) => m[1]!).slice(1);
}

describe("AutoLogo and renderAutoLogoStandaloneSvg consume the same shared data", () => {
  // one seed per subject, so every glyph tree is exercised
  const seeds = new Map<string, string>();
  for (let i = 0; i < 200 && seeds.size < GLYPH_NAMES.length; i++) {
    const seed = `seed-${i}`;
    if (!seeds.has(pickGlyphName(seed))) seeds.set(pickGlyphName(seed), seed);
  }

  it("the probe pool covers all 16 subjects", () => {
    expect(seeds.size).toBe(16);
  });

  it.each([...seeds])("%s: AutoLogo's tag counts match the shared shapes exactly", (name, seed) => {
    const all = [PLATE_SHAPE, INNER_FRAME_SHAPE, ...RAY_SHAPES, DISC_SHAPE, buildGlyphGroup(pickGlyphName(seed), GLYPH_TRANSFORM)];
    const html = render(<AutoLogo seed={seed} />);
    for (const el of EL_TYPES) {
      expect(countTags(html, el), `${name} <${el}> count`).toBe(countByEl(all, el));
    }
  });

  it.each([...seeds])(
    "%s: standalone tag counts match the shared shapes (+1 rect for the masked visible layer)",
    (name, seed) => {
      const all = [PLATE_SHAPE, INNER_FRAME_SHAPE, ...RAY_SHAPES, DISC_SHAPE, buildGlyphGroup(pickGlyphName(seed), GLYPH_TRANSFORM)];
      const svg = renderAutoLogoStandaloneSvg(seed);
      for (const el of EL_TYPES) {
        const extra = el === "rect" ? 1 : 0; // the single solid rect the mask is applied to
        expect(countTags(svg, el), `${name} <${el}> count`).toBe(countByEl(all, el) + extra);
      }
    },
  );

  it.each([...seeds])("%s: live, standalone and icon agree on subject and glyph geometry", (name, seed) => {
    const live = render(<AutoLogo seed={seed} />);
    const standalone = renderAutoLogoStandaloneSvg(seed);
    const icon = renderAutoLogoIconSvg(seed);
    for (const out of [live, standalone, icon]) expect(out).toContain(`data-auto-logo="${name}"`);
    expect(pathData(standalone)).toEqual(pathData(live));
    expect(pathData(icon)).toEqual(pathData(live));
    // nested glyph-local transforms are identical; only the outer placement
    // differs between the rect and square plates
    expect(glyphTransforms(standalone)).toEqual(glyphTransforms(live));
    expect(glyphTransforms(icon)).toEqual(glyphTransforms(live));
  });

  it("RAY_SHAPES always has exactly 4 corner rays (both renderers depend on this)", () => {
    expect(RAY_SHAPES).toHaveLength(4);
  });
});
