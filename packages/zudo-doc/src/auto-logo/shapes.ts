// auto-logo/shapes.ts — shared plate shape data and the ShapePrimitive tree
// for the AutoLogo component (index.tsx) and the dependency-free standalone
// SVG string builders (standalone.ts, and the square icon path via
// shapes-square.ts + icon.ts). Plain data only — no JSX, no zudo-react — so
// every consumer renders the exact same geometry from a single source and
// cannot drift (issue #3048). Glyph geometry comes from Zudo Icons
// (glyphs.ts) and is converted by glyph-geometry.ts (issue #4958).
//
// Color contract: colors are carried as the same two string tokens the JSX
// component always used — "currentColor" for ink (frame, rays, disc) and
// "var(--color-bg)" for knockouts (plate + glyph). The tile interior is the
// page background, over which ink paints the thin frame, the 4 corner rays,
// and the center disc; the glyph is then knocked back out of that disc
// (issue #3108 — matches the takazudomodular model). `AutoLogo` spreads
// these attrs verbatim (they resolve correctly in a live, styled SVG);
// `standalone.ts` substitutes both tokens with concrete luminance-mask
// colors and `icon.ts` with concrete paint hexes when serializing (no
// `var(`/`currentColor` can reach an ejected or icon file, since only these
// two tokens are ever used as color values here).

/** One SVG primitive as plain data: element name, attributes and, for a
 *  `g`, its ordered children. */
export interface ShapePrimitive {
  el: "g" | "path" | "line" | "circle" | "rect";
  attrs: Record<string, string | number>;
  children?: ShapePrimitive[];
}

// Plate geometry (viewBox units). 200:105 matches the hero slot's
// 1200:630 aspect so the plate fills the logo area edge-to-edge.
export const W = 200;
export const H = 105;
export const INSET = 6;
export const CX = W / 2;
export const CY = H / 2;
export const DISC_R = 34;

/** Ink color token — the element's own color (see the color contract above). */
export const INK = "currentColor";

/** Knockout color token — page background (see the color contract above). */
export const KO = "var(--color-bg)";

/** Side length of the Zudo Icons source viewBox (`0 0 24 24`). */
export const GLYPH_VIEWBOX_SIZE = 24;

/**
 * Glyph optical size: the 24×24 source box spans this fraction of the disc
 * diameter. At 0.66 the farthest painted point of any of the 16 subjects
 * (terminal's window corner, 14.7 source units from the box center,
 * stroke included) lands at ~0.81 of the disc radius, and the box corners
 * themselves at ~0.93 — so no glyph touches the disc edge.
 */
export const GLYPH_SCALE_FACTOR = 0.66;

/** Inputs for {@link buildPlateShapes}. */
export interface PlateParams {
  w: number;
  h: number;
  inset: number;
  discR: number;
}

/** One plate composition (everything except the glyph shape data) as built
 *  by {@link buildPlateShapes}. */
export interface PlateShapes {
  /** Full-bleed plate rect, filled with the page background so the tile
   *  interior reads as the page itself (opaque, not `fill: "none"`, so it
   *  also covers a textured page background). */
  plate: ShapePrimitive;
  /** Thin inner frame stroke, drawn in ink over the plate. */
  innerFrame: ShapePrimitive;
  /** 4 diagonal corner rays in ink, each stopping just short of the disc. */
  rays: ShapePrimitive[];
  /** Centered ink disc — the glyph is knocked back out of it. */
  disc: ShapePrimitive;
  /** Uniform scale that maps the 24×24 glyph box onto
   *  `GLYPH_SCALE_FACTOR` of the disc diameter. */
  glyphScale: number;
  /** Transform that centers the scaled 24×24 glyph box on the disc. */
  glyphTransform: string;
}

/**
 * Build the "decorated plate" composition — plate, inset frame, 4 corner
 * rays, center disc, glyph transform — for any plate size. The 200×105 rect
 * logo constants below and the square icon recomposition
 * (`shapes-square.ts`, epic #3285) are both built from this one function so
 * their geometry cannot drift.
 */
export function buildPlateShapes({ w, h, inset, discR }: PlateParams): PlateShapes {
  const cx = w / 2;
  const cy = h / 2;

  const plate: ShapePrimitive = {
    el: "rect",
    attrs: { x: 0, y: 0, width: w, height: h, fill: KO },
  };

  const innerFrame: ShapePrimitive = {
    el: "rect",
    attrs: {
      x: inset,
      y: inset,
      width: w - inset * 2,
      height: h - inset * 2,
      fill: "none",
      stroke: INK,
      "stroke-width": 1.6,
    },
  };

  const rays: ShapePrimitive[] = (
    [
      [inset, inset],
      [w - inset, inset],
      [inset, h - inset],
      [w - inset, h - inset],
    ] as Array<[number, number]>
  ).map(([x, y]) => {
    const dx = cx - x;
    const dy = cy - y;
    const len = Math.hypot(dx, dy);
    const stop = (len - discR - 7) / len;
    return {
      el: "line",
      attrs: { x1: x, y1: y, x2: x + dx * stop, y2: y + dy * stop, stroke: INK, "stroke-width": 1.4 },
    } satisfies ShapePrimitive;
  });

  const disc: ShapePrimitive = {
    el: "circle",
    attrs: { cx, cy, r: discR, fill: INK },
  };

  const glyphScale = (discR * 2 * GLYPH_SCALE_FACTOR) / GLYPH_VIEWBOX_SIZE;
  const half = (GLYPH_VIEWBOX_SIZE / 2) * glyphScale;
  const glyphTransform = `translate(${cx - half}, ${cy - half}) scale(${glyphScale})`;

  return { plate, innerFrame, rays, disc, glyphScale, glyphTransform };
}

const RECT_PLATE_SHAPES = buildPlateShapes({ w: W, h: H, inset: INSET, discR: DISC_R });

export const PLATE_SHAPE: ShapePrimitive = RECT_PLATE_SHAPES.plate;
export const INNER_FRAME_SHAPE: ShapePrimitive = RECT_PLATE_SHAPES.innerFrame;
export const RAY_SHAPES: ShapePrimitive[] = RECT_PLATE_SHAPES.rays;
export const DISC_SHAPE: ShapePrimitive = RECT_PLATE_SHAPES.disc;
export const GLYPH_SCALE = RECT_PLATE_SHAPES.glyphScale;
export const GLYPH_TRANSFORM = RECT_PLATE_SHAPES.glyphTransform;

export { GLYPH_NAMES, pickGlyphName, type GlyphName } from "./glyphs.js";
