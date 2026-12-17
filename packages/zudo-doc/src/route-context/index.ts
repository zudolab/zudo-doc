import { normalizeCategoryIcons, resolveCategoryIcons } from "../category-icons/index.js";
// route-context — public `createRouteContext(payload, corpus)` builder (epic
// Collapse Wiring Shells #2420, CTX #2423; promoted from `routes/_context.ts`).
//
// Rebuilds the FULL runtime route context from the SERIALIZABLE payload
// (`settings`, `translations`, `tagVocabulary`, `colorSchemes`) by calling the
// already-importable package factories — never raw host functions, never `@/`
// aliases.
//
// CONTENT: the context reads docs through an explicit `DocsCorpus` loaded from
// the zfb `ContentView` a page receives as `ctx.content` (see
// `../docs-corpus`). Pages normally use `createRouteContextLoader(payload)`,
// which loads the corpus from the view and reuses one context per identical
// docs corpus (see `sameDocsCorpus`); `createRouteContext` itself is synchronous and takes the corpus
// (or any `{ stableDocs }` bridge, e.g. a test fixture) directly.
//
// This builder is NOT in the preset eval graph (preset.ts does not import it).

import type { ContentView, StaticPropsContext } from "@takazudo/zfb/content";
import type {
  RouteContext,
  RouteContextPayload,
  TagInfo,
  FactoryI18n,
} from "../factory-context/index.js";
import type { LocaleConfig, Settings } from "../settings.js";
import { defaultTranslations } from "../i18n-defaults/index.js";
import { makeUrlHelpers } from "../url-helpers/index.js";
import { extractHeadings as extractHeadingsBase } from "../extract-headings/index.js";
import { toRouteSlug, toSlugParams } from "../slug/index.js";
import { createTagResolver, tagPagePath } from "../tag-helpers/index.js";
import type { TagView } from "../tag-helpers/index.js";
import {
  getCategoryOrder as getCategoryOrderBase,
  getNavSectionForSlug as getNavSectionForSlugBase,
  getNavSubtree as getNavSubtreeBase,
} from "../nav-scope/index.js";
import {
  createNavSourceDocs,
  type NavSourceDocsContext,
} from "../nav-source-docs/index.js";
import {
  createDocRouteEntries,
  type DocRouteEntriesContext,
} from "../doc-route-entries/index.js";
import {
  createRouteEnumerators,
  type RouteEnumeratorsContext,
} from "../route-enumerators/index.js";
import type {
  DocNavNode,
  DocPageEntry,
  DocRouteProps,
  HeadingItem,
  PreparedDocEntry,
} from "../doc-page-props/index.js";
import { selectTocHeadings } from "../extract-headings/index.js";
import {
  loadDocsCorpus,
  sameDocsCorpus,
  type DocsBridge,
  type DocsCorpus,
} from "../docs-corpus/index.js";
import {
  isNavVisible,
  buildNavTree,
  buildBreadcrumbs,
  collectAutoIndexNodes,
  groupSatelliteNodes,
  findNode,
  firstRoutedHref,
} from "../site-schema/nav-tree.js";

export type {
  RouteContext,
  RouteContextPayload,
  TagInfo,
} from "../factory-context/index.js";

export type { DocsBridge, DocsCorpus } from "../docs-corpus/index.js";
export { docsCollectionNames, loadDocsCorpus } from "../docs-corpus/index.js";

/**
 * The docs source a route context reads: identity-stable, draft-filtered
 * entries per collection name. A loaded {@link DocsCorpus} satisfies it.
 */
export interface RouteContextDocs {
  readonly stableDocs: DocsBridge;
}

/**
 * Reconstruct the full runtime route context from the serializable payload and
 * one docs corpus. Every memoized closure inside (`createNavSourceDocs` /
 * `createDocRouteEntries` / `createRouteEnumerators`) is scoped to the
 * returned context, so build one context per docs corpus — which
 * {@link createRouteContextLoader} does.
 */
export function createRouteContext<S extends Settings = Settings>(
  payload: RouteContextPayload<S>,
  docs: RouteContextDocs,
): RouteContext<S> {
  const assetManifest = payload.assetManifest ?? null;
  const settings = payload.settings;
  const categoryIcons = normalizeCategoryIcons(payload.categoryIcons, settings.categoryIcons);
  const translations = payload.translations;
  // Normal payload builders merge project translations over the package table;
  // retain the package table as a final compatibility fallback for direct/raw
  // payloads that omit the English locale entirely.
  const packageEnglish = defaultTranslations.en ?? {};
  const tagVocabulary = payload.tagVocabulary;
  const colorSchemes = payload.colorSchemes;
  // Normalize an omitted registry to null (→ feature inert). The payload field
  // is optional (added after the shape shipped); a `packageOwnedRoutes: false`
  // host that predates it would otherwise pass `undefined`, which slips past
  // head-with-defaults' `!== null` inert-guard and throws
  // `themePackVersionMap(undefined)` at SSR. ADR Decision 2: omit = inert.
  const themePackRegistry = payload.themePackRegistry ?? null;
  const stableDocs: DocsBridge = docs.stableDocs;

  // ── i18n ────────────────────────────────────────────────────────────────
  const defaultLocale: string = settings.defaultLocale;
  const locales: readonly string[] = [
    defaultLocale,
    ...Object.keys(settings.locales),
  ];

  function getLocaleConfig(
    locale: string,
  ): LocaleConfig | undefined {
    return (settings.locales as Record<string, LocaleConfig | undefined>)[locale];
  }

  function getLocaleLabel(locale: string): string {
    if (locale === defaultLocale) return defaultLocale.toUpperCase();
    return getLocaleConfig(locale)?.label ?? locale.toUpperCase();
  }

  function t(key: string, locale: string = defaultLocale): string {
    return (
      translations[locale]?.[key] ??
      translations[defaultLocale]?.[key] ??
      translations.en?.[key] ??
      packageEnglish[key] ??
      key
    );
  }

  const i18n: FactoryI18n = { defaultLocale, locales, getLocaleLabel, t };

  // ── URL helpers ───────────────────────────────────────────────────────────
  const urlHelpers = makeUrlHelpers(settings, i18n);
  const { withBase, docsUrl, versionedDocsUrl, navHref, isDefaultLocaleOnlyPath } =
    urlHelpers;

  // ── nav-scope (parameterized by settings.headerNav) ──────────────────────
  function getCategoryOrder(): string[] {
    return getCategoryOrderBase(settings.headerNav);
  }
  function getNavSectionForSlug(slug: string): string | undefined {
    return getNavSectionForSlugBase(slug, settings.headerNav);
  }
  function getNavSubtree(
    tree: DocNavNode[],
    categoryMatch?: string,
  ): DocNavNode[] {
    return getNavSubtreeBase(tree, categoryMatch, settings.headerNav);
  }

  // ── extract-headings (bound to the settings depth window) ────────────────
  function extractHeadings(body: string): HeadingItem[] {
    return extractHeadingsBase(body, {
      tocMinDepth: settings.tocMinDepth,
      tocMaxDepth: settings.tocMaxDepth,
    });
  }

  // ── tags (#4852): one resolver for identity, labels, groups and hrefs ────
  // Vocabulary metadata is available whenever `settings.tagVocabulary` is on,
  // independent of governance; governance only decides membership.
  const tags = createTagResolver({
    vocabulary: settings.tagVocabulary ? tagVocabulary : false,
    governance: settings.tagGovernance,
  });

  function resolveTagBound(raw: string) {
    return tags.resolve(raw);
  }

  function tagHref(id: string, locale: string): string {
    return withBase(tagPagePath(id, locale, defaultLocale));
  }

  function tagView(id: string, locale: string): TagView {
    return { id, label: tags.label(id, locale), href: tagHref(id, locale) };
  }

  function collectTags(
    entries: ReadonlyArray<{
      id: string;
      data: { slug?: string; title?: string; description?: string; tags?: string[] };
    }>,
    slugFn: (entryId: string, data: { slug?: string }) => string,
  ): Map<string, TagInfo> {
    const tagMap = new Map<string, TagInfo>();
    for (const entry of entries) {
      const ids = tags.resolvePageTags(entry.data.tags ?? [], `the frontmatter of "${entry.id}"`);
      const slug = slugFn(entry.id, entry.data);
      for (const id of ids) {
        let info = tagMap.get(id);
        if (!info) {
          info = { id, count: 0, docs: [] };
          tagMap.set(id, info);
        }
        info.count++;
        info.docs.push({
          slug,
          title: entry.data.title ?? "",
          description: entry.data.description,
        });
      }
    }
    return tagMap;
  }

  // ── Base context ──────────────────────────────────────────────────────────
  // The unified context the data factories now DERIVE their bag from (FACTORIES
  // #2424). It carries settings + i18n + URL helpers + the pure nav/slug helpers
  // — everything the three data factories read EXCEPT the nav-source resolvers,
  // which are assembled onto it before the route enumerators run. The factory
  // results are then spread onto this same object so the returned RouteContext
  // is byte-for-byte the previous shape (same function instances, same memo
  // closures, same array identities).
  const base = {
    settings,
    colorSchemes,
    themePackRegistry,
    assetManifest,
    homeIntros: payload.homeIntros ?? {},
    ...(categoryIcons ? {
      resolveCategoryIcons: (...args: Parameters<typeof buildNavTree>) =>
        resolveCategoryIcons(categoryIcons, args[0], buildNavTree(...args)),
    } : {}),
    i18n,
    defaultLocale,
    locales,
    getLocaleConfig,
    getLocaleLabel,
    t,
    urlHelpers,
    ...urlHelpers,
    getCategoryOrder,
    getNavSectionForSlug,
    getNavSubtree,
    extractHeadings,
    tags,
    resolveTagBound,
    tagHref,
    tagView,
    collectTags,
    buildNavTree,
    groupSatelliteNodes,
    findNode,
    firstRoutedHref,
    collectAutoIndexNodes,
    isNavVisible,
    stableDocs,
    toRouteSlug,
    toSlugParams,
  };

  // ── nav-source resolver ───────────────────────────────────────────────────
  // Derives docsDir/getVersions off settings + imports loadCategoryMeta itself.
  const navSourceDocs = createNavSourceDocs(base as unknown as NavSourceDocsContext);

  // ── doc-route-entries ─────────────────────────────────────────────────────
  // Binds the 4-arg buildNavTree → docsUrl + the package buildBreadcrumbs itself.
  const docRouteEntries = createDocRouteEntries(base as unknown as DocRouteEntriesContext);

  // ── route-enumerators ─────────────────────────────────────────────────────
  // Needs the nav-source resolvers, so it sees the context WITH them assembled.
  const baseWithNav = { ...base, ...navSourceDocs };
  const routeEnumerators = createRouteEnumerators(
    baseWithNav as unknown as RouteEnumeratorsContext,
  );

  return {
    ...baseWithNav,
    ...docRouteEntries,
    ...routeEnumerators,
  } as unknown as RouteContext<S>;
}

/** How many docs corpora a route-context loader keeps contexts for. */
const LOADER_CONTEXTS = 4;

/**
 * Create a loader that returns the route context for a page's content view:
 * `const routeCtx = await loadRouteContext(ctx.content)`. The docs corpus is
 * re-listed from the view on every call (so the dev content observer records
 * the page's collection reads), and a context is reused only for a view whose
 * corpus is identical: same revision, same docs collection names and the same
 * listed arrays (`sameDocsCorpus`). Views over one provider generation (the
 * build snapshot, an uncommitted memory provider) therefore share a context and
 * keep its memos warm, while independent providers that happen to report the
 * same revision string never do. The loader keeps the four most recently used
 * contexts.
 *
 * zfb's native `createHostRuntimeProvider` (which the `zfb dev` server uses)
 * opens a new generation on every view, so its lists are new arrays each time and the loader rebuilds the
 * context. Nothing in the public content API proves two such generations hold
 * the same data, so that miss is intentional.
 */
export function createRouteContextLoader<S extends Settings = Settings>(
  payload: RouteContextPayload<S>,
): (content: ContentView) => Promise<RouteContext<S>> {
  const entries: { corpus: DocsCorpus; routeCtx: RouteContext<S> }[] = [];
  return async (content) => {
    const corpus = await loadDocsCorpus(content, payload.settings);
    const index = entries.findIndex((entry) => sameDocsCorpus(entry.corpus, corpus));
    if (index !== -1) {
      const [hit] = entries.splice(index, 1);
      entries.push(hit!);
      return hit!.routeCtx;
    }
    const routeCtx = createRouteContext(payload, corpus);
    entries.push({ corpus, routeCtx });
    if (entries.length > LOADER_CONTEXTS) entries.shift();
    return routeCtx;
  };
}

/** TOC depth settings `prepareDocPage` applies to the prepared headings. */
export interface DocPageTocSettings {
  readonly tocMinDepth?: number;
  readonly tocMaxDepth?: number;
}

/** Props a doc route's `getStaticProps` adds for an entry page. */
export interface PreparedDocPageProps {
  prepared: PreparedDocEntry;
  headings: HeadingItem[];
}

/**
 * Context `getDocPageStaticProps` reads.
 *
 * A zfb `StaticPropsContext` is assignable, so a doc route can keep passing
 * the context `getStaticProps` receives. `{ content, props }` is also
 * accepted when `props` is the `DocRouteProps` value that route's `paths()`
 * returned (the entry variant or the auto-index variant). An alias route can
 * pass that item through with no cast.
 *
 * `DocRouteProps` is an interface union and declares no string index
 * signature, so it is not assignable to zfb's
 * `Readonly<Record<string, unknown>>` props field. The union below is the
 * whole compatibility fix: both call shapes typecheck, and route preparation
 * is unchanged.
 */
export type DocPageStaticPropsContext = {
  readonly content: ContentView;
  readonly props: DocRouteProps | StaticPropsContext["props"];
};

/**
 * The doc routes' `getStaticProps` step: prepares the matched entry's document
 * through the request's view and derives its TOC headings from the compiler's
 * heading list. Auto-index pages have no document and add nothing.
 *
 * ```ts
 * export const getStaticProps = (ctx: StaticPropsContext) =>
 *   getDocPageStaticProps(ctx, settings);
 *
 * const item = (await docsPaths({ content })).find(
 *   (entry) => entry.params.slug.length === 0,
 * );
 * if (item) {
 *   await getDocPageStaticProps({ content, props: item.props }, settings);
 * }
 * ```
 */
export async function getDocPageStaticProps(
  ctx: DocPageStaticPropsContext,
  toc: DocPageTocSettings,
): Promise<{ props: PreparedDocPageProps | Record<string, never> }> {
  // `paths()` props are DocRouteProps at the route boundary. zfb stores them
  // on StaticPropsContext as a string-indexed record, which those interfaces
  // are not assignable to in either direction. The read is the same as before.
  const props = ctx.props as unknown as DocRouteProps;
  if (props.kind !== "entry") return { props: {} };
  const prepared = await ctx.content.prepare<DocPageEntry["data"]>(props.entry.ref);
  return {
    props: {
      prepared,
      headings: selectTocHeadings(prepared.headings, toc),
    },
  };
}
