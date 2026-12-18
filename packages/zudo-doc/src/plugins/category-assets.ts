import { parse, type DefaultTreeAdapterMap } from "parse5";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Leaf, VectorNode } from "../category-icons/icon-types.js";
import type { ZfbBuildHookContext, ZfbDevMiddlewareContext } from "@takazudo/zfb/plugins";
import { categoryAssetKey, type CategoryIcons } from "../category-icons/index.js";
import { prepareCategoryIcons } from "./category-icons.js";
import { getBasePrefix } from "./plugin-utils.js";

// Only the pinned resolver's structured geometry reaches this writer. No user
// path, text, style or URL is interpolated. Inherit the host link's color.
function shape(node: VectorNode): string {
  const opacity = node.opacity === undefined ? "" : ` opacity="${node.opacity}"`;
  if (node.kind === "g") {
    const transforms = node.transform?.map(([name, ...values]) =>
      `${name}(${values.join(" ")})`).join(" ");
    return `<g${transforms ? ` transform="${transforms}"` : ""}${opacity}>${node.children.map(shape).join("")}</g>`;
  }
  const paint = "stroke" in node
    ? `fill="none" stroke="currentColor" stroke-width="${node["stroke-width"]}"`
    : 'fill="currentColor"';
  if (node.kind === "circle") {
    return `<circle cx="${node.cx}" cy="${node.cy}" r="${node.r}" ${paint}${opacity}/>`;
  }
  if (node.kind === "rect") {
    return `<rect x="${node.x}" y="${node.y}" width="${node.width}" height="${node.height}" rx="${node.rx}" ${paint}${opacity}/>`;
  }
  const path = node.d.map(command => command.join(" ")).join(" ");
  const detail = "stroke" in node
    ? `stroke-linecap="${node["stroke-linecap"]}" stroke-linejoin="${node["stroke-linejoin"]}"`
    : 'fill-rule="evenodd"';
  return `<path d="${path}" ${paint} ${detail}${opacity}/>`;
}

function svg(leaf: Leaf): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><g id="glyph">${leaf.nodes.map(shape).join("")}</g></svg>\n`;
}

async function assets(ctx: ZfbBuildHookContext | ZfbDevMiddlewareContext) {
  const { settings } = ctx.options as { settings?: { categoryIcons?: CategoryIcons; base?: string } };
  const bank = await prepareCategoryIcons(settings?.categoryIcons);
  if (!bank) return;
  const files = new Map(bank.leaves.map(leaf => [categoryAssetKey(leaf.family, leaf.id), leaf]));
  return { files, base: getBasePrefix(settings?.base) };
}

function declaredAssets(html: string): Set<string> {
  const keys = new Set<string>();
  if (!html.includes("data-zd-category-assets")) return keys;
  function visit(node: DefaultTreeAdapterMap["node"]) {
    if ("tagName" in node) {
      if (node.tagName === "pre" || node.tagName === "code") return;
      if (node.tagName === "nav") {
        const list = node.attrs.find(attr => attr.name === "data-zd-category-assets");
        for (const key of list?.value.split(" ") ?? []) keys.add(key);
      }
    }
    if ("childNodes" in node) node.childNodes.forEach(visit);
  }
  visit(parse(html));
  return keys;
}

// Independent host shells and repeated islands share one static file per ID.
// Read only the nav declarations, never trust HTML for filesystem paths.
export async function emitCategoryAssets(ctx: ZfbBuildHookContext) {
  const result = await assets(ctx);
  if (!result) return;
  const { files } = result;
  for (const file of readdirSync(ctx.outDir, { recursive: true, withFileTypes: true })) {
    if (!file.isFile() || !file.name.endsWith(".html")) continue;
    const html = readFileSync(join(file.parentPath, file.name), "utf8");
    for (const key of declaredAssets(html)) {
      const leaf = files.get(key);
      if (!leaf) continue;
      const path = join(ctx.outDir, "_zd", "category-icons", categoryAssetKey(leaf.family, leaf.id));
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, svg(leaf));
      files.delete(key);
      if (!files.size) return;
    }
  }
}

export async function serveCategoryAssets(ctx: ZfbDevMiddlewareContext) {
  const result = await assets(ctx);
  if (!result) return;
  const prefix = result.base + "/_zd/category-icons/";
  ctx.register(prefix, async request => {
    const path = request.url.split("?")[0]!;
    if (!path.startsWith(prefix)) return;
    const leaf = result.files.get(path.slice(prefix.length));
    if (leaf) return { status: 200, headers: { "content-type": "image/svg+xml" }, body: svg(leaf) };
  });
}
