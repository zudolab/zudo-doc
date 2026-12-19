// auto-logo/glyph-geometry.ts — the one pure traversal from a Zudo Icons
// leaf to the ShapePrimitive tree every auto-logo renderer draws
// (issue #4958). No JSX, no node:*, no zfb runtime.
//
// Every paint (`ink` / `spot` / `hue`; the rounded family only uses `ink`)
// becomes the knockout token, so the glyph reads as a hole punched through
// the ink disc. The string renderers substitute the token like any other
// shape's color.

import type { Leaf, VectorNode } from "../category-icons/icon-types.js";
import { GLYPH_LEAVES, type GlyphName } from "./glyphs.js";
import { KO, type ShapePrimitive } from "./shapes.js";

type Command = Extract<VectorNode, { kind: "path" }>["d"][number];
type Transform = NonNullable<Extract<VectorNode, { kind: "g" }>["transform"]>[number];

/** Serialize path command tuples to an SVG `d` string. */
export function serializePathData(commands: readonly Command[]): string {
  return commands.map((command) => command.join(" ")).join(" ");
}

/** Serialize an ordered transform list to an SVG `transform` string. */
export function serializeTransforms(transforms: readonly Transform[]): string {
  return transforms.map(([name, ...values]) => `${name}(${values.join(" ")})`).join(" ");
}

function nodeToShape(node: VectorNode): ShapePrimitive {
  const opacity: Record<string, number> = node.opacity === undefined ? {} : { opacity: node.opacity };

  if (node.kind === "g") {
    const attrs: Record<string, string | number> = { ...opacity };
    if (node.transform && node.transform.length > 0) attrs["transform"] = serializeTransforms(node.transform);
    return { el: "g", attrs, children: node.children.map(nodeToShape) };
  }

  const paint: Record<string, string | number> =
    "stroke" in node ? { fill: "none", stroke: KO, "stroke-width": node["stroke-width"] } : { fill: KO };

  if (node.kind === "circle") {
    return { el: "circle", attrs: { cx: node.cx, cy: node.cy, r: node.r, ...paint, ...opacity } };
  }
  if (node.kind === "rect") {
    return {
      el: "rect",
      attrs: { x: node.x, y: node.y, width: node.width, height: node.height, rx: node.rx, ...paint, ...opacity },
    };
  }
  const detail: Record<string, string> =
    "stroke" in node
      ? { "stroke-linecap": node["stroke-linecap"], "stroke-linejoin": node["stroke-linejoin"] }
      : { "fill-rule": node["fill-rule"] };
  return { el: "path", attrs: { d: serializePathData(node.d), ...paint, ...detail, ...opacity } };
}

/** Convert a leaf's nodes, in source order, to knockout-painted primitives. */
export function leafToShapes(leaf: Leaf): ShapePrimitive[] {
  return leaf.nodes.map(nodeToShape);
}

/** The positioned glyph group for one subject: a `g` carrying the plate's
 *  glyph transform around the subject's converted geometry. */
export function buildGlyphGroup(name: GlyphName, glyphTransform: string): ShapePrimitive {
  return { el: "g", attrs: { transform: glyphTransform }, children: leafToShapes(GLYPH_LEAVES[name]) };
}
