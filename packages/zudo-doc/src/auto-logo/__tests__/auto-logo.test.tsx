/** @jsxRuntime automatic */
import { describe, it, expect } from "vitest";
import { renderSsr as render } from "../../__tests__/helpers/zudo-react.js";
import { AutoLogo, pickGlyphName } from "../index.js";
import {
  CX,
  CY,
  DISC_R,
  GLYPH_SCALE,
  GLYPH_SCALE_FACTOR,
  GLYPH_TRANSFORM,
  PLATE_SHAPE,
  INNER_FRAME_SHAPE,
  RAY_SHAPES,
  DISC_SHAPE,
} from "../shapes.js";

// The two color-role tokens of the shapes.ts color contract (#3108):
// ink paints the frame, rays, and disc; knockout paints the plate and glyph.
const INK = "currentColor";
const KO = "var(--color-bg)";

function escapeRe(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

describe("AutoLogo", () => {
  it("is deterministic — same seed renders identical markup", () => {
    const a = render(<AutoLogo seed="zudo-doc" />);
    const b = render(<AutoLogo seed="zudo-doc" />);
    expect(a).toBe(b);
  });

  it("marks the root with the selected Zudo Icons subject", () => {
    expect(render(<AutoLogo seed="zudo-doc" />)).toContain('data-auto-logo="layers"');
    expect(render(<AutoLogo seed="ドキュメント" />)).toContain('data-auto-logo="layers"');
    expect(render(<AutoLogo seed="📚 Docs" />)).toContain('data-auto-logo="rocket"');
  });

  it("different seeds can produce different glyphs (sanity over a name pool)", () => {
    const names = ["zudo-doc", "acme-docs", "hyperfab", "notes-garden", "quickref", "moon-kit"];
    const glyphs = new Set(names.map((n) => pickGlyphName(n)));
    expect(glyphs.size).toBeGreaterThan(1);
  });

  it("renders the decorated-plate structure: plate, frame, 4 corner rays, disc, glyph", () => {
    const html = render(<AutoLogo seed="zudo-doc" />);
    expect(html).toContain('viewBox="0 0 200 105"');
    // both color roles resolve through theme tokens, never a hardcoded color
    expect(html).toContain(INK);
    expect(html).toContain(KO);
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,6}\b/);
    // 4 corner rays
    expect(html.match(/<line[^>]*stroke-width="1.4"/g)).toHaveLength(4);
    // disc
    expect(html).toContain(`r="34"`);
    // decorative: hidden from AT
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain(`data-auto-logo="${pickGlyphName("zudo-doc")}"`);
  });

  // Serialization-level counterpart to the data-level role assertions below —
  // proves the attrs actually reach the rendered markup.
  it("paints the plate with the knockout token and the frame/rays/disc with ink", () => {
    const html = render(<AutoLogo seed="zudo-doc" />);

    // full-bleed plate rect (200×105) — page background, NOT ink
    expect(html).toMatch(new RegExp(`<rect[^>]*width="200"[^>]*height="105"[^>]*fill="${escapeRe(KO)}"`));
    // inset frame rect (188×93) — ink stroke, no fill
    expect(html).toMatch(new RegExp(`<rect[^>]*width="188"[^>]*fill="none"[^>]*stroke="${escapeRe(INK)}"`));
    // all 4 corner rays — ink stroke
    expect(html.match(new RegExp(`<line[^>]*stroke="${escapeRe(INK)}"[^>]*stroke-width="1.4"`, "g"))).toHaveLength(4);
    // centered disc — ink fill
    expect(html).toMatch(new RegExp(`<circle[^>]*r="34"[^>]*fill="${escapeRe(INK)}"`));
  });

  it("knocks the seeded glyph out of the ink disc (no ink inside the glyph group)", () => {
    const html = render(<AutoLogo seed="zudo-doc" />);
    const glyphGroup = /<g transform="[^"]*">([\s\S]*)<\/g>/.exec(html)?.[1];
    expect(glyphGroup, "glyph <g> should be present in the rendered output").toBeTruthy();
    expect(glyphGroup).toContain(KO);
    // `var(--color-bg)` does not contain the substring "currentColor", so this
    // is a real assertion that no glyph primitive is painted in ink.
    expect(glyphGroup).not.toContain(INK);
  });

  it("passes the class prop through to the root svg", () => {
    const html = render(<AutoLogo seed="x" class="w-[320px] text-fg" />);
    expect(html).toContain('class="w-[320px] text-fg"');
  });
});

describe("shapes.ts color contract", () => {
  it("plate is the knockout; frame, rays, and disc are ink", () => {
    expect(PLATE_SHAPE.attrs["fill"]).toBe(KO);
    expect(INNER_FRAME_SHAPE.attrs["fill"]).toBe("none");
    expect(INNER_FRAME_SHAPE.attrs["stroke"]).toBe(INK);
    expect(RAY_SHAPES).toHaveLength(4);
    for (const [i, ray] of RAY_SHAPES.entries()) {
      expect(ray.attrs["stroke"], `RAY_SHAPES[${i}].stroke`).toBe(INK);
    }
    expect(DISC_SHAPE.attrs["fill"]).toBe(INK);
  });
});

describe("rect plate glyph placement", () => {
  it("centers the 24×24 source box on the disc with one uniform scale", () => {
    expect(GLYPH_SCALE).toBeCloseTo((DISC_R * 2 * GLYPH_SCALE_FACTOR) / 24, 12);
    const match = /^translate\(([-\d.]+), ([-\d.]+)\) scale\(([-\d.]+)\)$/.exec(GLYPH_TRANSFORM);
    expect(match, "glyph transform should be one translate + one uniform scale").not.toBeNull();
    const [, tx, ty, scale] = match!.map(Number);
    expect(scale).toBeCloseTo(GLYPH_SCALE, 12);
    // box center (12, 12) lands on the disc center
    expect(tx! + 12 * scale!).toBeCloseTo(CX, 9);
    expect(ty! + 12 * scale!).toBeCloseTo(CY, 9);
  });

  it("keeps the whole 24×24 box corner inside the disc", () => {
    expect(Math.hypot(12, 12) * GLYPH_SCALE).toBeLessThan(DISC_R);
  });

  it("renders the transformed glyph group in the live SVG", () => {
    const html = render(<AutoLogo seed="zudo-doc" />);
    expect(html).toContain(`<g transform="${GLYPH_TRANSFORM}">`);
    // the retired 100×100 glyph box scale (68 / 100 × 1.05)
    expect(html).not.toContain("scale(0.714");
  });
});

