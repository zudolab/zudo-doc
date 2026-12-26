/**
 * Framework-agnostic sidebar tree builder.
 *
 * Takes a flat list of content collection entries and emits a recursive
 * `SidebarNode[]` that mirrors the filesystem layout — directories become
 * category nodes, files become leaves. The shape is deliberately
 * decoupled from astro:content so the same builder works against zfb's
 * `content.list()` output, in-memory fixtures, etc.
 *
 * Ported from src/utils/docs.ts in the legacy zudo-doc Astro project.
 */

import { encodeDocSlug } from "../slug/index.js";
import type {
  BuildHref,
  BuildSidebarTreeOptions,
  CategoryMeta,
  CollectionEntryLike,
  SidebarFrontmatter,
  SidebarNode,
} from "./types.js";

/** Convert a zfb content slug into the canonical docs route slug. */
function toRouteSlug(slug: string): string {
  if (slug === "index") return "";
  return slug.replace(/\/index$/, "");
}

/** kebab-case → Title Case, used as the fallback label for directory-only nodes. */
function toTitleCase(str: string): string {
  return str
    .split("-")
    .map((word) => (word.length === 0 ? word : word[0]!.toUpperCase() + word.slice(1)))
    .join(" ");
}

/**
 * Default href builder — produces `/[locale]/docs/<slug>/`. Most projects
 * inject their own to honour `base`, `trailingSlash`, etc.; this exists
 * mostly so the builder is usable from a unit test with no extra wiring.
 */
const defaultBuildHref: BuildHref = (slug, locale) => {
  const prefix = locale ? `/${locale}/docs/` : "/docs/";
  return slug ? `${prefix}${encodeDocSlug(slug)}/` : prefix;
};

/** Default visibility predicate — drops `unlisted` and `standalone` docs. */
function defaultIsNavVisible(
  entry: CollectionEntryLike<SidebarFrontmatter>,
): boolean {
  return !entry.data.unlisted && !entry.data.standalone;
}

/** Internal mutable node used while assembling the tree. */
interface BuildNode<T extends SidebarFrontmatter> {
  segment: string;
  fullPath: string;
  doc?: CollectionEntryLike<T>;
  children: Map<string, BuildNode<T>>;
}

/**
 * Build a recursive sidebar tree from `entries`. Visibility filtering is
 * applied first; the resulting structure mirrors the filesystem.
 *
 * - Multi-segment slugs (e.g. `getting-started/intro`) walk the tree creating
 *   intermediate category nodes as needed.
 * - A trailing `/index` represents a category index page and is stripped from
 *   the canonical route slug.
 * - Sibling order is determined by `sidebar_position` then alphabetical
 *   slug, with the parent's `sortOrder` (from `_category_.json`) flipping
 *   the comparator when set to `"desc"`.
 */
export function buildSidebarTree<
  T extends SidebarFrontmatter = SidebarFrontmatter,
>(
  entries: CollectionEntryLike<T>[],
  locale: string,
  options: BuildSidebarTreeOptions = {},
): SidebarNode[] {
  const {
    categoryMeta,
    buildHref = defaultBuildHref,
    isNavVisible = defaultIsNavVisible,
  } = options;

  const root: BuildNode<T> = {
    segment: "",
    fullPath: "",
    children: new Map(),
  };

  for (const entry of entries) {
    if (!isNavVisible(entry)) continue;

    const slug = entry.data.slug ?? toRouteSlug(entry.id);
    if (!slug) continue;

    const parts = slug.split("/");
    if (parts.length <= 1) {
      // Category index — single segment.
      const segment = slug;
      let node = root.children.get(segment);
      if (!node) {
        node = { segment, fullPath: segment, children: new Map() };
        root.children.set(segment, node);
      }
      node.doc = entry;
    } else {
      // Multi-segment: walk creating intermediates as needed.
      let current = root;
      for (let i = 0; i < parts.length; i++) {
        const segment = parts[i]!;
        const fullPath = parts.slice(0, i + 1).join("/");
        let next = current.children.get(segment);
        if (!next) {
          next = { segment, fullPath, children: new Map() };
          current.children.set(segment, next);
        }
        if (i === parts.length - 1) {
          next.doc = entry;
        }
        current = next;
      }
    }
  }

  return toSidebarNodes(root, locale, buildHref, categoryMeta);
}

function toSidebarNodes<T extends SidebarFrontmatter>(
  parent: BuildNode<T>,
  locale: string,
  buildHref: BuildHref,
  categoryMeta?: Map<string, CategoryMeta>,
  parentSortOrder?: "asc" | "desc",
): SidebarNode[] {
  const nodes: SidebarNode[] = [];
  const sortPositions = new WeakMap<SidebarNode, number>();

  for (const child of parent.children.values()) {
    const doc = child.doc;
    const meta = categoryMeta?.get(child.fullPath);
    // Frontmatter wins over the `_category_.json` sidecar when both exist.
    const noPage = doc?.data.category_no_page ?? meta?.noPage;
    const sortOrder = doc?.data.category_sort_order ?? meta?.sortOrder ?? "asc";
    const children = toSidebarNodes(
      child,
      locale,
      buildHref,
      categoryMeta,
      sortOrder,
    );

    // A `category_no_page` index.mdx carries metadata only — it must behave
    // exactly like a `_category_.json` `noPage` category, which has no backing
    // file at all (doc undefined → hasPage false). Forcing hasPage false here
    // keeps the node a non-linked category header AND drops it from
    // flattenSidebarTree (prev/next), so the excluded route never appears as a
    // pagination target.
    const hasPage = !!doc && noPage !== true;
    const isCategory = !hasPage && children.length > 0;

    const label =
      doc?.data.sidebar_label ??
      doc?.data.title ??
      meta?.label ??
      toTitleCase(child.segment);

    const description = doc?.data.description ?? meta?.description;
    const positionRaw = doc?.data.sidebar_position ?? meta?.position;
    // 999 mirrors the legacy fallback so tied entries sort alphabetically.
    const position = positionRaw ?? 999;

    const href = noPage
      ? undefined
      : doc || children.length > 0
        ? buildHref(child.fullPath, locale)
        : undefined;

    const hasSortOrder =
      doc?.data.category_sort_order !== undefined || meta?.sortOrder !== undefined;

    nodes.push({
      type: isCategory ? "category" : "doc",
      id: child.fullPath,
      label,
      ...(description !== undefined ? { description } : {}),
      ...(doc?.data.cover !== undefined ? { cover: doc.data.cover } : {}),
      ...(positionRaw !== undefined ? { sidebar_position: positionRaw } : {}),
      ...(href !== undefined ? { href } : {}),
      hasPage,
      ...(hasSortOrder ? { sortOrder } : {}),
      ...(meta?.collapsed !== undefined ? { collapsed: meta.collapsed } : {}),
      ...(doc?.data.category_shape !== undefined
        ? { shape: doc.data.category_shape }
        : {}),
      ...(doc?.data.note_tray_dated !== undefined
        ? { noteTrayDated: doc.data.note_tray_dated }
        : {}),
      ...(doc?.data.note_tray_sidebar !== undefined
        ? { noteTraySidebar: doc.data.note_tray_sidebar }
        : {}),
      ...(doc?.data.date !== undefined ? { date: doc.data.date } : {}),
      ...(doc?.data.updated !== undefined ? { updated: doc.data.updated } : {}),
      children,
    });

    // Keep the sort-only value outside the transportable node object.
    sortPositions.set(nodes[nodes.length - 1]!, position);
  }

  const order = parentSortOrder ?? "asc";
  nodes.sort((a, b) => {
    const aPos = sortPositions.get(a)!;
    const bPos = sortPositions.get(b)!;
    const posCompare = aPos - bPos;
    if (posCompare !== 0) return order === "desc" ? -posCompare : posCompare;
    const slugCompare = a.id.localeCompare(b.id);
    return order === "desc" ? -slugCompare : slugCompare;
  });

  // Rank is derived from the ascending comparator, independent of display
  // direction. A descending list therefore displays N ... 1.
  for (let index = 0; index < nodes.length; index++) {
    nodes[index]!.rank = order === "desc" ? nodes.length - index : index + 1;
  }

  return nodes;
}

/**
 * Find a node by id (path slug) anywhere in the tree. Useful for sidebar
 * config layers that resolve named doc references and for the breadcrumb
 * builder. Exported alongside `buildSidebarTree` because both downstream
 * topics (sub-tasks 4 and 5) need it.
 */
export function findSidebarNode(
  nodes: SidebarNode[],
  id: string,
): SidebarNode | undefined {
  for (const node of nodes) {
    if (node.id === id) return node;
    const found = findSidebarNode(node.children, id);
    if (found) return found;
  }
  return undefined;
}

/**
 * Depth-first flatten — only nodes with a backing page are emitted, in
 * traversal order. Mirrors the legacy `flattenTree` used for prev/next
 * navigation.
 */
export function flattenSidebarTree(nodes: SidebarNode[]): SidebarNode[] {
  const acc: SidebarNode[] = [];
  flattenInto(nodes, acc);
  return acc;
}

function flattenInto(nodes: SidebarNode[], acc: SidebarNode[]): void {
  for (const node of nodes) {
    if (node.hasPage) acc.push(node);
    flattenInto(node.children, acc);
  }
}
