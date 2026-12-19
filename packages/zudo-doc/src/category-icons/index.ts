import { isDrawable, isFamily } from "@takazudo/zudo-icons/validate";
import type { Drawable, Family, Leaf } from "./icon-types.js";
import { normalizeIslandData } from "../chrome/island-data.js";
import { toRouteSlug } from "../slug/index.js";

export type CategoryIcons = false | {
  readonly style: Family;
  /** Also draw mapped icons before header navigation labels. @default false */
  readonly headerNav?: boolean;
  readonly bySlug: Readonly<Record<string, Drawable>>;
};

/** Only this sparse lookup travels to islands. Never attach it to persisted nodes. */
export type CategoryIconLookup = {
  readonly style: Family;
  readonly bySlug: Readonly<Record<string, Drawable>>;
  readonly base?: string;
};

/** Server-side candidates. Project against the native forest before selecting a view. */
export interface PreparedCategoryIcons extends CategoryIconLookup {
  readonly leaves: readonly Leaf[];
  /** Server-only opt-in; settings drop `categoryIcons` once a bank is prepared. */
  readonly headerNav?: true;
}

export function isCategorySlug(slug: string): boolean {
  return slug.length > 0 && slug.trim() === slug && !/[\/\\?#\s\x00-\x1f]/.test(slug)
    && ![".", "..", "constructor", "__proto__", "prototype"].includes(slug)
    && !/^__(link|category)__/.test(slug);
}

type Node = { slug: string; children: readonly Node[] };
type Source = { id: string; data: { slug?: string } };

/** A direct host may provide an older bank. Explicit settings always win. */
export function normalizeCategoryIcons(
  input?: PreparedCategoryIcons,
  settings?: CategoryIcons,
): PreparedCategoryIcons | undefined {
  if (settings === false || !input) return;
  const bank = normalizeIslandData(input);
  if (!isFamily(bank.style) || !Array.isArray(bank.leaves)) return;
  const view = settings === undefined ? bank : normalizeIslandData(settings);
  const { headerNav: _, ...rest } = bank;
  return selectCategoryIcons(view.headerNav === true ? { ...rest, headerNav: true } : rest, view);
}

/** Bind to the unmodified locale/version source, before custom grouping or scoping. */
export function resolveCategoryIcons(
  prepared: PreparedCategoryIcons | undefined,
  docs: readonly Source[],
  nativeRoots: readonly Node[],
): PreparedCategoryIcons | undefined {
  const bank = normalizeCategoryIcons(prepared);
  if (!bank) return;
  const indexes = new Set(docs.filter(doc => doc.id.endsWith("/index"))
    .map(doc => doc.data.slug ?? toRouteSlug(doc.id)));
  const eligible = nativeRoots.filter(node => node.children.length || indexes.has(node.slug));
  const lookup = projectCategoryIcons({ style: bank.style, bySlug: bank.bySlug }, eligible);
  if (!lookup) return;
  return selectCategoryIcons(bank, lookup);
}

/** Deduplicate the document's definitions across one or more projected island lookups. */
export function selectCategoryIcons(
  bank: PreparedCategoryIcons,
  ...views: (CategoryIconLookup | undefined)[]
): PreparedCategoryIcons | undefined {
  const leaves = new Map<Drawable, Leaf>();
  const bySlug: Record<string, Drawable> = {};
  for (const view of views) {
    if (!view || !isFamily(view.style) || view.style !== bank.style ||
      !view.bySlug || typeof view.bySlug !== "object" || Array.isArray(view.bySlug)) continue;
    for (const [slug, id] of Object.entries(view.bySlug)) {
      if (!isCategorySlug(slug) || !isDrawable(id) || bank.bySlug?.[slug] !== id) continue;
      const leaf = bank.leaves.find(item => item?.family === view.style && item.id === id);
      if (!leaf || !Array.isArray(leaf.nodes) || !leaf.nodes.length ||
        !Array.isArray(leaf.viewBox) || leaf.viewBox.join(" ") !== "0 0 24 24") continue;
      leaves.set(id, leaf);
      bySlug[slug] = id;
    }
  }
  if (leaves.size) return {
    style: bank.style, bySlug, leaves: [...leaves.values()],
    ...(bank.headerNav === true ? { headerNav: true as const } : {}),
  };
}

/** Pass visible roots for home/MDX. Sidebars also need off-screen focus ancestors. */
export function projectCategoryIcons(
  input: CategoryIconLookup | undefined,
  roots: readonly Node[],
  recursive = false,
): CategoryIconLookup | undefined {
  if (input === undefined) return;
  const lookup = normalizeIslandData(input);
  if (!lookup) return;
  const { style, bySlug } = lookup;
  if (!isFamily(style) || !bySlug || typeof bySlug !== "object" || Array.isArray(bySlug)) return;
  const selected: Record<string, Drawable> = {};
  function visit(node: Node) {
    const id = bySlug[node.slug];
    if (isCategorySlug(node.slug) && isDrawable(id)) selected[node.slug] = id;
    if (recursive) node.children.forEach(visit);
  }
  roots.forEach(visit);
  if (Object.keys(selected).length) return { style, bySlug: selected, ...(lookup.base ? { base: lookup.base } : {}) };
}

/** Stable same-origin resource keys, independent of display labels and URLs. */
export function categoryAssetKey(style: Family, id: Drawable): string {
  return `${style}/${id}.svg`;
}

/** Include focusable ancestors even when the initial sidebar scope hides them. */
export function categoryAssetList(icons?: CategoryIconLookup): string | undefined {
  if (!icons || !isFamily(icons.style)) return;
  const ids = new Set(Object.values(icons.bySlug ?? {}).filter(isDrawable));
  if (ids.size) return [...ids].map(id => categoryAssetKey(icons.style, id)).join(" ");
}

export function categoryMarkerHref(icons: CategoryIconLookup | undefined, slug: string): string | undefined {
  const id = icons?.bySlug?.[slug];
  if (!icons || !isCategorySlug(slug) || !isFamily(icons.style) || !isDrawable(id)) return;
  const base = icons.base ?? "";
  if (typeof base !== "string" || (base && !/^\/(?!\/)[^?#\\\s\x00-\x1f]*$/.test(base))) return;
  return `${base.replace(/\/+$/, "")}/_zd/category-icons/${categoryAssetKey(icons.style, id)}#glyph`;
}

/**
 * Header entries resolve only through their own exact `categoryMatch`, against
 * the eligible canonical lookup. `"!"`, unmapped matches and the opt-out yield
 * nothing, so callers render the label alone.
 */
export function headerNavCategoryIcons(
  bank: PreparedCategoryIcons | undefined,
  categoryMatches: readonly (string | undefined)[],
  base?: string,
): CategoryIconLookup | undefined {
  if (bank?.headerNav !== true) return;
  return projectCategoryIcons(categoryIconLookup(bank, base),
    categoryMatches.filter((slug): slug is string => typeof slug === "string" && slug !== "!")
      .map(slug => ({ slug, children: [] })));
}

/** Drop the prepared server geometry before crossing the island boundary. */
export function categoryIconLookup(
  bank: PreparedCategoryIcons | undefined,
  base?: string,
): CategoryIconLookup | undefined {
  if (bank) return { style: bank.style, bySlug: bank.bySlug, ...(base ? { base } : {}) };
}
