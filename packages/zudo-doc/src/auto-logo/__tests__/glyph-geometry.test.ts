import { describe, it, expect } from "vitest";
import braces from "@takazudo/zudo-icons/styles/rounded/icons/braces";
import compass from "@takazudo/zudo-icons/styles/rounded/icons/compass";
import components from "@takazudo/zudo-icons/styles/rounded/icons/components";
import rocket from "@takazudo/zudo-icons/styles/rounded/icons/rocket";
import type { VectorNode } from "../../category-icons/icon-types.js";
import { GLYPH_LEAVES, GLYPH_NAMES } from "../glyphs.js";
import { buildGlyphGroup, leafToShapes, serializePathData, serializeTransforms } from "../glyph-geometry.js";
import { INK, KO, GLYPH_TRANSFORM, type ShapePrimitive } from "../shapes.js";

// The one Leaf -> ShapePrimitive traversal shared by all three renderers
// (#4958): geometry must be the installed package's, with every paint
// mapped to the knockout token.

function flatten(shapes: ShapePrimitive[]): ShapePrimitive[] {
  return shapes.flatMap((s) => [s, ...flatten(s.children ?? [])]);
}

function flattenNodes(nodes: readonly VectorNode[]): VectorNode[] {
  return nodes.flatMap((n) => [n, ...(n.kind === "g" ? flattenNodes(n.children) : [])]);
}

describe("serializers", () => {
  it("serializes path commands in order with their arguments", () => {
    expect(
      serializePathData([
        ["M", 2, 5.6],
        ["a", 9.8, 9.8, 0, 1, 0, 19.6, 0],
        ["z"],
      ]),
    ).toBe("M 2 5.6 a 9.8 9.8 0 1 0 19.6 0 z");
  });

  it("serializes ordered transforms", () => {
    expect(
      serializeTransforms([
        ["translate", 24, 0],
        ["scale", -1, 1],
      ]),
    ).toBe("translate(24 0) scale(-1 1)");
  });
});

describe("leafToShapes", () => {
  it("emits the installed leaf's own path data", () => {
    const shapes = leafToShapes(compass);
    const ring = compass.nodes[0]!;
    if (ring.kind !== "path") throw new Error("compass ring should be a path");
    expect(shapes[0]!.el).toBe("path");
    expect(shapes[0]!.attrs["d"]).toBe(serializePathData(ring.d));
    expect(shapes[0]!.attrs["d"]).toBe(ring.d.map((c) => c.join(" ")).join(" "));
  });

  it("keeps stroke width, caps and joins on stroke paths, painted as knockout", () => {
    expect(leafToShapes(compass)[0]!.attrs).toMatchObject({
      fill: "none",
      stroke: KO,
      "stroke-width": 2,
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
    });
  });

  it("keeps fill-rule on filled paths, painted as knockout", () => {
    const needle = leafToShapes(compass)[1]!;
    expect(needle.attrs).toMatchObject({ fill: KO, "fill-rule": "evenodd" });
    expect(needle.attrs["stroke"]).toBeUndefined();
  });

  it("keeps nested groups with their ordered transforms", () => {
    const group = leafToShapes(braces)[1]!;
    expect(group.el).toBe("g");
    expect(group.attrs["transform"]).toBe("translate(24 0) scale(-1 1)");
    expect(group.children).toHaveLength(1);
    expect(group.children![0]!.el).toBe("path");
  });

  it("keeps rotate transforms, rect geometry and rx", () => {
    const shapes = leafToShapes(components);
    expect(shapes[0]).toEqual({
      el: "rect",
      attrs: { x: 2.7, y: 2.6, width: 7.1, height: 7.1, rx: 2.05, fill: "none", stroke: KO, "stroke-width": 2 },
    });
    expect(shapes[3]!.attrs["transform"]).toBe("rotate(45 17.5 6.1)");
    expect(shapes[3]!.children![0]!.attrs["rx"]).toBe(1.9);
  });

  it("keeps opacity and circle geometry", () => {
    const dot = leafToShapes(rocket)[1]!;
    expect(dot).toEqual({ el: "circle", attrs: { cx: 14, cy: 10, r: 1.55, fill: KO, opacity: 1 } });
  });

  it.each(GLYPH_NAMES)("%s: mirrors the leaf node-for-node and paints only the knockout", (name) => {
    const leaf = GLYPH_LEAVES[name];
    const nodes = flattenNodes(leaf.nodes);
    const shapes = flatten(leafToShapes(leaf));
    expect(shapes.map((s) => s.el)).toEqual(nodes.map((n) => n.kind));

    let painted = 0;
    for (const [i, shape] of shapes.entries()) {
      const node = nodes[i]!;
      if (node.kind === "path") expect(shape.attrs["d"]).toBe(serializePathData(node.d));
      for (const attr of ["fill", "stroke"] as const) {
        const value = shape.attrs[attr];
        if (value === undefined || value === "none") continue;
        expect(value, `${name}[${i}].${attr}`).toBe(KO);
        painted++;
      }
      expect(Object.values(shape.attrs)).not.toContain(INK);
    }
    expect(painted).toBeGreaterThan(0);
  });
});

describe("buildGlyphGroup", () => {
  it("wraps the subject geometry in the plate's glyph transform", () => {
    const group = buildGlyphGroup("braces", GLYPH_TRANSFORM);
    expect(group).toEqual({ el: "g", attrs: { transform: GLYPH_TRANSFORM }, children: leafToShapes(braces) });
  });
});
