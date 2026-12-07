/** @jsxRuntime automatic */
// category-nav — factory for the MDX <CategoryNav> wrapper component
// (epic #2344, S8).
//
// The host's `pages/lib/_category-nav.tsx` previously imported host singletons
// (`@/utils/docs`, `@/config/i18n`, and the host-bound `resolveNavSource`)
// directly. This factory receives those as injected dependencies so the logic
// lives in the package while the host stub keeps the singleton imports.
//
// Data-resolution steps performed before forwarding to the package-owned CategoryNav component:
//   1. Load docs for the active locale (or defaultLocale when not passed).
//   2. Build the nav tree with buildNavTree().
//   3. Find the target category node via findNode().
//   4. Filter to children with hasPage === true.
//   5. Forward the resolved children to the CategoryNav renderer.
//
// All data access is synchronous (ADR-004 zfb content snapshot contract).
// The `lang` prop is injected by createMdxComponents() in
// pages/_mdx-components.ts so locale routes get locale-aware nav data.

import type { JSX } from "@takazudo/zfb/zudo-react/jsx-runtime";
import { CategoryNav as CategoryNavView } from "../nav-indexing/index.js";
import type { NavNode } from "../nav-indexing/types.js";
import { remapVersionedHrefs } from "../nav-data-prep/index.js";
import type { SectionCue } from "../section-cue/types.js";

export type { SectionCue };

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Minimal nav node shape required by the category-nav factory. */
export interface CategoryNavNode {
  /**
   * Content slug — used by remapVersionedHrefs to rebuild a versioned href.
   *
   * Optional — `./category-nav` is a documented frozen-1.0 public subpath
   * (`packages/zudo-doc/CLAUDE.md`/`API.md`), so a pre-#3218 caller whose
   * `buildNavTree`/`findNode` implementations emit the older slug-less node
   * shape must keep compiling. A node without a slug cannot be rebuilt into
   * its versioned form, so `remapVersionedHrefs` leaves its href untouched.
   */
  slug?: string;
  label: string;
  description?: string;
  href?: string;
  hasPage: boolean;
  children: CategoryNavNode[];
  sectionCue?: SectionCue;
}

/** Minimal nav source needed by the category-nav factory. */
export interface CategoryNavSource {
  navDocs: unknown[];
  categoryMeta: Map<string, unknown>;
}

/** Props for the CategoryNavWrapper component. */
export interface CategoryNavWrapperProps {
  /**
   * Slug of the category whose immediate children should be listed, e.g.
   * "getting-started" or "guides/layout-demos".
   */
  category?: string;
  /**
   * Explicit list of top-level category slugs to render as cards. Use this
   * when the target categories are not children of a single parent node in
   * the nav tree (e.g. "claude-md", "claude-skills" are top-level siblings
   * of "claude", not children). Each slug is resolved to its nav node; nodes
   * not found in the tree are silently skipped.
   *
   * A `category_no_page` category has no route of its own, so its card links to
   * the first routed descendant page (via firstRoutedHref); categories with no
   * reachable page are skipped rather than emitting a dead link.
   */
  categories?: string[];
  /**
   * Active locale. Injected via createMdxComponents() closure.
   * Defaults to defaultLocale when not provided.
   */
  lang?: string;
  /**
   * Active version slug for a `/v/{version}` route. Injected via
   * createMdxComponents() closure alongside `lang` (#3218). When set, the nav
   * source resolves the version's doc collection and emitted hrefs are
   * remapped to their versioned form; omitted (latest/unversioned pages)
   * leaves behavior unchanged.
   */
  currentVersion?: string;
  /** Optional extra CSS classes forwarded to the <nav> element. */
  class?: string;
  /**
   * Canonical slug of the page that renders the cards. Omitted callers keep
   * the previous card markup, with no cross-section cue.
   */
  currentSlug?: string;
}

/** Injected dependencies for {@link createCategoryNavWrapper}. */
export interface CategoryNavDeps {
  /** Default locale code (e.g. `"en"`). */
  defaultLocale: string;
  /**
   * Resolve the identity-stable nav source for an EN/locale context.
   * Host passes `resolveNavSource` from its route context.
   */
  resolveNavSource: (
    lang: string,
    currentVersion: string | undefined,
    options?: { applyDefaultLocaleOnlyFilter?: boolean; keepUnlisted?: boolean },
  ) => CategoryNavSource;
  /**
   * Build the nav tree for a locale.
   * Host passes `buildNavTree` from `@/utils/docs`.
   */
  buildNavTree: (
    docs: unknown[],
    locale: string,
    categoryMeta: Map<string, unknown>,
  ) => CategoryNavNode[];
  /**
   * Find a node by slug in the nav tree.
   * Host passes `findNode` from `@/utils/docs`.
   */
  findNode: (tree: CategoryNavNode[], slug: string) => CategoryNavNode | undefined;
  /**
   * Recursively find the first href in a node's subtree.
   * Host passes `firstRoutedHref` from `@/utils/docs`.
   */
  firstRoutedHref: (node: CategoryNavNode) => string | undefined;
  /**
   * Build a versioned docs URL: `versionedDocsUrl(slug, versionSlug, lang)`.
   * Host passes `ctx.versionedDocsUrl`. Used to remap the resolved tree's
   * hrefs into their versioned form when `currentVersion` is set (#3218) —
   * mirrors the sidebar's `buildSidebarNodes` two-step in `chrome/derive.tsx`.
   *
   * Optional — `./category-nav` is a documented frozen-1.0 public subpath
   * (`packages/zudo-doc/CLAUDE.md`/`API.md`), so a pre-#3218 caller that hand-
   * constructs `CategoryNavDeps` without this field must keep compiling.
   * Omitting it while passing `currentVersion` leaves hrefs unversioned (a
   * loud dev warning is emitted) rather than throwing.
   */
  versionedDocsUrl?: (slug: string, versionSlug: string, lang: string) => string;
  /**
   * Optional cross-section decision. Absent deps keep every card plain.
   * The destination slug is the document the card actually opens.
   */
  crossSection?: (
    currentSlug: string | undefined,
    destinationSlug: string,
    locale: string,
  ) => SectionCue | undefined;
}

/**
 * Create the `CategoryNavWrapper` component bound to the host's nav source
 * and tree-building dependencies.
 *
 * Supports two modes:
 * - `category`: resolves immediate children of a single category node.
 * - `categories`: resolves an explicit list of top-level slugs as cards.
 *   Use this when the target categories are siblings in the nav tree rather
 *   than children of a common parent (e.g. claude-md / claude-skills are
 *   top-level peers of claude, not children of it). A noPage category card
 *   links to its first routed descendant page (it has no route of its own).
 *
 * Returns null when no visible children are resolved.
 */
export function createCategoryNavWrapper(
  deps: CategoryNavDeps,
): (props: CategoryNavWrapperProps) => JSX.Element | null {
  const { defaultLocale, resolveNavSource, buildNavTree, findNode, firstRoutedHref, versionedDocsUrl, crossSection } =
    deps;

  function firstRoutedNode(node: CategoryNavNode): CategoryNavNode | undefined {
    for (const child of node.children) {
      if (child.hasPage && child.href) return child;
      const nested = firstRoutedNode(child);
      if (nested) return nested;
    }
    return undefined;
  }

  function cueFor(slug: string | undefined, locale: string, currentSlug: string | undefined): SectionCue | undefined {
    if (!slug || !crossSection) return undefined;
    return crossSection(currentSlug, slug, locale);
  }

  function CategoryNavWrapper({
    category,
    categories,
    lang = defaultLocale,
    currentVersion,
    currentSlug,
    class: className,
  }: CategoryNavWrapperProps): JSX.Element | null {
    const locale = lang;

    // No defaultLocaleOnly filter — category cards intentionally show all EN
    // pages even if they match defaultLocaleOnlyPrefixes (the option signature in
    // resolveNavSource keeps this variant from colliding with the sidebar's).
    const { navDocs, categoryMeta } = resolveNavSource(locale, currentVersion, {
      keepUnlisted: true,
    });
    const rawTree = buildNavTree(navDocs, locale, categoryMeta);
    // Two-step version threading mirroring buildSidebarNodes (chrome/derive.tsx):
    // version-scoped data source above, then remap the resolved hrefs into
    // their versioned form (#3218). Unversioned pages: tree === rawTree.
    let tree = rawTree;
    if (currentVersion) {
      if (versionedDocsUrl) {
        tree = remapVersionedHrefs(rawTree, currentVersion, locale, versionedDocsUrl);
      } else {
        // versionedDocsUrl is optional (back-compat for pre-#3218 CategoryNavDeps
        // callers, see the field's doc comment) — silently leaving hrefs
        // unversioned would hide the misconfiguration, so warn loudly.
        console.warn(
          "[zudo-doc] CategoryNavWrapper: currentVersion is set but CategoryNavDeps.versionedDocsUrl " +
            "was not provided — nav card hrefs will NOT be remapped into the version.",
        );
      }
    }

    let children: NavNode[];

    if (categories !== undefined) {
      // Explicit slug list mode: resolve each slug to its nav node and build a
      // card for it. A `category_no_page` category has no route of its own
      // (collectAutoIndexNodes skips noPage nodes), so its card links to the
      // first routed descendant page; categories with no reachable page are
      // skipped rather than emitting a dead link.
      children = categories
        .map((slug): NavNode | null => {
          const node = findNode(tree, slug);
          if (!node) return null;
          const href = node.href ?? firstRoutedHref(node);
          if (!href) return null;
          const destination = node.hasPage && node.href ? node : firstRoutedNode(node);
          const cue = cueFor(destination?.slug, locale, currentSlug);
          return {
            label: node.label,
            href,
            hasPage: true,
            children: [],
            ...(destination?.slug ? { slug: destination.slug } : {}),
            ...(node.description !== undefined
              ? { description: node.description }
              : {}),
            ...(cue ? { sectionCue: cue } : {}),
          };
        })
        .filter((n): n is NavNode => n !== null);
    } else if (category !== undefined) {
      const categoryNode = findNode(tree, category);
      children = (categoryNode?.children.filter((c) => c.hasPage) ?? []).map((child) => {
        const cue = cueFor(child.slug, locale, currentSlug);
        return cue ? { ...child, sectionCue: cue } : child;
      }) as NavNode[];
    } else {
      return null;
    }

    if (children.length === 0) return null;

    return (
      <CategoryNavView
        children={children}
        {...(className !== undefined ? { class: className } : {})}
      />
    );
  }

  return CategoryNavWrapper;
}
