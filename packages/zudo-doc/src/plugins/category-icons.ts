import type { Leaf, Selection } from "../category-icons/icon-types.js";
import type { CategoryIcons, PreparedCategoryIcons } from "../category-icons/index.js";
import { normalizeIslandData } from "../chrome/island-data.js";

// Node-only conditional export. Keep the resolver and its dynamic loader table
// external to the config evaluator, browser helpers and emitted site bundles.
export async function prepareCategoryIcons(
  config?: CategoryIcons,
): Promise<PreparedCategoryIcons | undefined> {
  if (!config) return;
  const ids = [...new Set(Object.values(config.bySlug))].sort();
  if (!ids.length) return;
  const api: { resolve(input: Selection): Promise<readonly Leaf[]> } =
    await import(import.meta.resolve("@takazudo/zudo-icons/build"));
  const leaves = normalizeIslandData(await api.resolve({ enabled: true, family: config.style, ids }));
  if (!Array.isArray(leaves) || leaves.length !== ids.length ||
    ids.some(id => !leaves.some(leaf => leaf?.family === config.style && leaf.id === id &&
      Array.isArray(leaf.nodes) && leaf.nodes.length &&
      Array.isArray(leaf.viewBox) && leaf.viewBox.join(" ") === "0 0 24 24"))) {
    throw new TypeError("Invalid resolved categoryIcons");
  }
  return { style: config.style, bySlug: config.bySlug, leaves, ...(config.headerNav === true ? { headerNav: true } : {}) };
}
