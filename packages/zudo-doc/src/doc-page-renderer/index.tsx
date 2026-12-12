/** @jsxRuntime automatic */
// doc-page-renderer — factory for the shared page renderer for all 4 doc routes
// (epic #2344, S7).
//
// The host's `pages/lib/_doc-page-renderer.tsx` previously imported host
// singletons (`@/config/settings`, `@/config/i18n`, `@/utils/base`,
// `@/utils/docs`, `@/utils/nav-scope`, `@takazudo/zudo-doc/slug`). This factory receives
// all host-bound dependencies as injected context so the logic lives in the
// package while the host stub keeps the singleton imports.
//
// Route-specific behavior is parameterized:
//   - `version` present → versioned chrome: versioned canonical URL, version
//     banner, version-aware switcher, auto-index child hrefs kept as the
//     pre-remapped versioned hrefs from paths() (#1916 #2), and doc history
//     hidden until versioned history is supported (#1916 #5).
//   - `version` absent → latest chrome: docsUrl canonical, child hrefs fall
//     back to the nav node's own docsUrl, doc history rendered for listed
//     entries via `docHistoryContentDir`.

import type { Child, Description } from "@takazudo/zfb/zudo-react";
import type { JSX } from "@takazudo/zfb/zudo-react/jsx-runtime";
import type { DocPageBaseProps, DocNavNode, DocPageEntry } from "../doc-page-props/index.js";
import type { VersionBannerLabels } from "../i18n-version/index.js";
import type { ChromeContext } from "../factory-context/index.js";
import type { Settings } from "../settings.js";
import { DEFAULT_SETTINGS } from "../settings-defaults.js";
import { agentPageKey } from "../agent-docs/identity.js";
import { createDocPageShell } from "../doc-page-shell/index.js";
import type { CopyMarkdownSource } from "../copy-markdown/index.js";
import { createDocContentHeader } from "../doc-content-header/index.js";
import { createDocMetainfoArea } from "../doc-metainfo-area/index.js";
import { createDocHistoryArea, createResolveDocUtilities, DocHistoryBoundary, type DocHistoryAreaProps, type DocUtilities } from "../doc-history-area/index.js";
import {
  deriveMdxComponents,
  deriveInlineVersionSwitcher,
  deriveGetUnavailableVersions,
} from "../chrome/derive.js";
import { assertChromeContext } from "../chrome/assert-chrome-context.js";
import { isRootAbsoluteSitePath } from "../config-assertions/index.js";

export type { DocPageBaseProps };

/**
 * Version config shape — structural subset of the host's `VersionConfig`.
 * Defined here so the package does not import the host `@/` alias.
 */
export interface RenderDocPageVersionConfig {
  /** Version slug, e.g. "1.0". */
  slug: string;
  /** Banner type drives the VersionBanner element (`false` = no banner). */
  banner?: "unmaintained" | "unreleased" | false;
}

export interface RenderDocPageOptions {
  /** Active locale — drives nav wrappers, labels, and URL building. */
  locale: string;
  /** Version config when rendering a versioned route; undefined = latest. */
  version?: RenderDocPageVersionConfig;
  /** True when this page falls back to the base EN collection (locale
   *  routes). Drives the fallback notice + history-area hint. */
  isFallback?: boolean;
  /**
   * Content directory for the doc-history view-source link (e.g. the active
   * locale's dir, or the base docsDir for EN/fallback pages). Latest routes
   * pass it; versioned routes omit it — doc history is hidden on versioned
   * pages regardless (#1916 #5).
   */
  docHistoryContentDir?: string;
}

/** Dependencies injected by the host stub. */
export interface DocPageRendererDeps {
  /** Build a docs URL: `docsUrl(slug, lang?)` → base-prefixed path. */
  docsUrl: (slug: string, lang?: string) => string;
  /** Build a versioned docs URL: `versionedDocsUrl(slug, versionSlug, lang?)`. */
  versionedDocsUrl: (slug: string, versionSlug: string, lang?: string) => string;
  /** Build an absolute URL: `absoluteUrl(path)` → siteUrl-prefixed. */
  absoluteUrl: (path: string) => string | undefined;
  /** Determine the nav section (categoryMatch) for a slug. */
  getNavSectionForSlug: (slug: string) => string | undefined;
  /** Convert a content entry slug to a canonical route slug. */
  toRouteSlug: (id: string) => string;
  /**
   * Build locale-aware MDX components bag.
   * Host passes `createMdxComponents` (from `pages/_mdx-components.ts`).
   * `currentVersion` (#3218) threads the active `/v/{version}` slug into the
   * nav wrappers so their data and hrefs resolve within the version. The
   * current slug lets NoteTrayIndex infer its containing tray.
   */
  createMdxComponents: (
    locale: string,
    currentVersion: string | undefined,
    currentSlug: string,
  ) => Record<string, unknown>;
  /** Translate a UI string key for a locale. */
  t: (key: string, locale: string) => string;
  /**
   * Build an inline version switcher VNode for the breadcrumb rightSlot.
   * Host passes `buildInlineVersionSwitcher` from `pages/lib/_inline-version-switcher.tsx`.
   */
  buildInlineVersionSwitcher: (
    slug: string,
    locale: string,
    currentVersion?: string,
  ) => JSX.Element | undefined;
  /**
   * The `DocPageShell` component (host-side factory result from
   * `@takazudo/zudo-doc/doc-page-shell`).
   */
  DocPageShell: (props: {
    kind: "entry" | "autoIndex";
    locale: string;
    slug: string;
    title: string;
    description?: string;
    canonical?: string;
    ogImage?: string;
    alternateLinks?: ReadonlyArray<{
      rel: string;
      href: string;
      type?: string;
      title?: string;
    }>;
    localeAlternates?: ReadonlyArray<{ hreflang: string; href: string }>;
    breadcrumbs: Array<{ label: string; href?: string }>;
    prev: DocNavNode | null;
    next: DocNavNode | null;
    headings: Array<{ depth: number; slug: string; text: string }>;
    navSection: string | undefined;
    sidebarPersistKey: string | undefined;
    hideSidebar?: boolean;
    hideToc?: boolean;
    /**
     * Resolved desktop TOC-column reservation
     * (`page.reserve_toc_space ?? project.reserveTocSpace ?? true`).
     * The shell turns this into geometry only when the page has no real TOC.
     */
    reserveTocSpace?: boolean;
    contentWide?: boolean;
    currentPath: string;
    currentVersion?: string;
    versionSwitcher: JSX.Element | undefined;
    /**
     * This page's unavailable-version slugs, straight from
     * `getUnavailableVersions(slug, locale)` (`../version-availability`) —
     * see `DocPageShellProps.unavailableVersions` (`../doc-page-shell`) for
     * the full absent/empty/populated contract this rides through to the
     * emitted `data-doc-unavailable-versions` attribute.
     */
    unavailableVersions?: ReadonlySet<string>;
    versionBanner?: "unmaintained" | "unreleased";
    versionBannerLatestUrl?: string;
    versionBannerLabels?: VersionBannerLabels;
    autoIndexLabel?: string;
    autoIndexChildren?: DocNavNode[];
    metainfoSlot?: Child;
    contentHeaderSlot?: Child;
    contentSlot?: Child;
    docHistorySlot?: Child;
  }) => JSX.Element;
  /**
   * The `DocContentHeader` component (host-side factory result).
   */
  DocContentHeader: (props: {
    entry: DocPageEntry;
    slug: string;
    locale: string;
    isFallback?: boolean;
    version?: string;
    copyMarkdownSource?: CopyMarkdownSource;
    utilities?: DocUtilities | null;
  }) => JSX.Element;
  /**
   * The `DocMetainfoArea` component (host-side factory result).
   */
  DocMetainfoArea: (props: {
    slug: string;
    locale: string;
    isFallback?: boolean;
  }) => JSX.Element | null;
  /**
   * The `DocHistoryArea` component (host-side factory result).
   */
  DocHistoryArea: (props: {
    slug: string;
    locale: string;
    entrySlug?: string;
    sourceFileExt?: ".mdx" | ".md";
    contentDir?: string;
    isFallback?: boolean;
  }) => Description | null;
}

/**
 * Create a `renderDocPage` function from the unified {@link ChromeContext}
 * (epic Collapse Wiring Shells #2420, FACTORIES #2424 — breaking signature).
 *
 * Reads the URL/nav/slug/i18n helpers off the context; rebuilds the locale-aware
 * MDX components factory + inline version-switcher from the shared derive helpers
 * (the MDX nav wrappers prefer `ctx.components`, content overrides come from
 * `ctx.hostBindings.mdxExtras`); and rebuilds DocPageShell / DocContentHeader /
 * DocMetainfoArea / DocHistoryArea from the SAME context.
 */
export function createRenderDocPage<S extends Settings = Settings>(
  ctx: ChromeContext<S>,
): (props: DocPageBaseProps, opts: RenderDocPageOptions) => JSX.Element {
  assertChromeContext(ctx, "createRenderDocPage");
  const docsUrl = ctx.docsUrl;
  const versionedDocsUrl = ctx.versionedDocsUrl;
  const absoluteUrl = ctx.absoluteUrl;
  const getNavSectionForSlug = ctx.getNavSectionForSlug;
  const toRouteSlug = ctx.toRouteSlug;
  const createMdxComponents = deriveMdxComponents(ctx).createMdxComponentsBound as (
    locale: string,
    currentVersion?: string,
    currentSlug?: string,
  ) => Record<string, unknown>;
  const t = ctx.t;
  // Derived ONCE here (rather than letting `deriveInlineVersionSwitcher`
  // derive its own) and threaded into it below, so the inline switcher and
  // the client-payload emission (epic #3242, #3243) share the SAME
  // `createGetUnavailableVersions` cache instead of each rebuilding the
  // per-(locale, version) nav-source / auto-index tree independently.
  const getUnavailableVersions = deriveGetUnavailableVersions(ctx);
  const buildInlineVersionSwitcher = deriveInlineVersionSwitcher(
    ctx,
    getUnavailableVersions,
  ) as DocPageRendererDeps["buildInlineVersionSwitcher"];
  const DocPageShell = createDocPageShell(ctx) as DocPageRendererDeps["DocPageShell"];
  const DocContentHeader = createDocContentHeader(
    ctx,
  ) as DocPageRendererDeps["DocContentHeader"];
  const DocMetainfoArea = createDocMetainfoArea(ctx);
  const DocHistoryArea = createDocHistoryArea(ctx);
  const resolveUtilities = createResolveDocUtilities(ctx);

  function renderDocPage(
    props: DocPageBaseProps,
    opts: RenderDocPageOptions,
  ): JSX.Element {
    const { breadcrumbs, prev, next } = props;
    const headings = props.kind === "entry" ? props.headings : [];
    const { locale, version, isFallback } = opts;

    const slug = props.kind === "autoIndex"
      ? props.autoIndex.slug
      : (props.entry.data.slug ?? toRouteSlug(props.entry.id));

    const title = props.kind === "autoIndex" ? props.autoIndex.label : props.entry.data.title;
    const description = props.kind === "autoIndex" ? props.autoIndex.description : props.entry.data.description;

    // Locale-aware components bag — creates nav wrappers bound to the active
    // locale, version, and current slug so nav components query the right
    // collection, remap hrefs into the version, and infer page-local context.
    const components = createMdxComponents(locale, version?.slug, slug);

    // Resolve child hrefs for auto-index pages. Versioned routes: child cards
    // already carry versioned hrefs from paths() (#1916 #2) — just filter to
    // renderable nodes. Latest routes: keep the nav node's own docsUrl href
    // (fallback for a noPage parent without an href).
    const autoIndexChildren = props.kind === "autoIndex"
      ? version
        ? props.autoIndex.children.filter((c: DocNavNode) => c.hasPage || c.children.length > 0)
        : props.autoIndex.children
            .filter((c: DocNavNode) => c.hasPage || c.children.length > 0)
            .map((c: DocNavNode) => ({
              ...c,
              href: c.href ?? docsUrl(c.slug, locale),
            }))
      : [];

    // Version banner: drives the `<VersionBanner>` element inside
    // DocLayoutWithDefaults when `version.banner` is "unmaintained" or
    // "unreleased". The banner links out to the latest version of the
    // current page (slug-preserving — strips the /v/{version}/ prefix,
    // keeps the /{locale}/ locale prefix).
    const versionBannerType = version?.banner ? version.banner : undefined;
    const versionBannerLatestUrl = versionBannerType
      ? docsUrl(slug, locale)
      : undefined;
    const versionBannerLabels: VersionBannerLabels | undefined = versionBannerType
      ? {
          message:
            versionBannerType === "unmaintained"
              ? t("version.banner.unmaintained", locale)
              : t("version.banner.unreleased", locale),
          latestLink: t("version.banner.latestLink", locale),
        }
      : undefined;

    // Canonical URL — base-prefixed page path, absolutized against siteUrl.
    // Versioned pages use the versioned URL as canonical.
    const currentPath = version
      ? versionedDocsUrl(slug, version.slug, locale)
      : docsUrl(slug, locale);
    const canonical = absoluteUrl(currentPath);

    // Persist key: locale + nav-section so the sidebar DOM node is reused
    // across same-locale + same-section navigations only. No sanitizer needed —
    // both lang (BCP-47 locale string) and navSection (filesystem-derived
    // kebab-case slug) come from controlled, trusted sources.
    const navSection = getNavSectionForSlug(slug);
    const entryData = props.kind === "entry"
      ? (props.entry.data as Record<string, unknown>)
      : undefined;
    const standalone = entryData?.standalone as boolean | undefined;
    // Pre-1.0 scaffold derivation: standalone implies hide_sidebar + hide_toc.
    const hideSidebar = entryData
      ? ((entryData.hide_sidebar as boolean | undefined) || standalone)
      : undefined;
    const hideToc = entryData
      ? ((entryData.hide_toc as boolean | undefined) || standalone)
      : undefined;
    // Authored entries (including an authored category index.mdx) may set
    // `reserve_toc_space`. A generated category index is `kind: "autoIndex"`
    // and has no entry frontmatter, so it inherits the project setting.
    // Explicit false is preserved; a page `true` wins over a project `false`.
    const pageReserveTocSpace =
      typeof entryData?.reserve_toc_space === "boolean"
        ? entryData.reserve_toc_space
        : undefined;
    const reserveTocSpace =
      pageReserveTocSpace ?? ctx.settings.reserveTocSpace ?? true;
    // `wide` frontmatter opts the content band into the full-width layout.
    // It stays independent of TOC-column reservation.
    const contentWide = entryData
      ? (entryData.wide as boolean | undefined)
      : undefined;
    const sidebarPersistKey = hideSidebar
      ? undefined
      : `sidebar-${locale}-${navSection ?? "default"}`;

    const agentMarkdownUrl =
      ctx.settings.agentExport === true &&
      !version &&
      !isFallback &&
      props.kind === "entry" &&
      !Boolean(
        entryData?.draft ||
          entryData?.unlisted ||
          entryData?.search_exclude ||
          entryData?.category_no_page,
      )
        ? ctx.withBase(`/agent/v1/pages/${agentPageKey(locale, slug)}.md`)
        : undefined;
    const agentMarkdownAlternates = agentMarkdownUrl
      ? [{ rel: "alternate", type: "text/markdown", href: agentMarkdownUrl }]
      : undefined;
    const copyMarkdownSource =
      agentMarkdownUrl &&
      props.kind === "entry" &&
      (props.entry.data.copy_markdown ?? ctx.settings.copyMarkdown ??
        DEFAULT_SETTINGS.copyMarkdown) === true
        ? { artifactUrl: agentMarkdownUrl, pageUrl: canonical ?? currentPath }
        : undefined;

    // Versioned and generated entries have no corresponding source in the latest tree.
    const historyProps: DocHistoryAreaProps | undefined =
      !version && opts.docHistoryContentDir !== undefined && props.kind === "entry" &&
      !entryData?.unlisted && !entryData?.generated
        ? {
            slug, locale, entrySlug: props.entry.id,
            sourceFileExt: props.entry.format === "mdx" ? ".mdx" : props.entry.format === "md" ? ".md" : undefined,
            contentDir: opts.docHistoryContentDir,
            isFallback,
          }
        : undefined;
    // An independently supplied history component still owns its original trigger.
    const consolidate = copyMarkdownSource && (
      ctx.hostBindings.DocHistory === DocHistoryBoundary || ctx.settings.docHistoryUi === false
    );

    const utilities = consolidate && historyProps ? resolveUtilities(historyProps) : undefined;
    const foot = ctx.settings.bodyFootUtilArea;
    if (utilities && (entryData?.doc_history === false || foot === false || foot?.docHistory === false)) {
      utilities.history = undefined;
    }

    // hreflang alternates: latest entry pages only (the route-enumerator
    // returns [] for fallback and single-locale pages); nothing without siteUrl.
    const localeAlternates =
      !version && props.kind === "entry" && !isFallback && canonical !== undefined
        ? ctx.getDocLocaleAlternates(slug, locale).flatMap(({ hreflang, url }) => {
            const href = absoluteUrl(url);
            return href === undefined ? [] : [{ hreflang, href }];
          })
        : [];

    // The prepared document's Content for entry pages (prepared by the route's
    // getStaticProps) — rendered with the locale-aware components bag.
    const ContentComponent = props.kind === "entry" ? props.prepared.Content : null;

    return (
      <DocPageShell
        kind={props.kind}
        locale={locale}
        slug={slug}
        title={title}
        description={description}
        canonical={canonical}
        ogImage={
          typeof entryData?.og_image === "string" && isRootAbsoluteSitePath(entryData.og_image)
            ? entryData.og_image
            : undefined
        }
        alternateLinks={agentMarkdownAlternates}
        localeAlternates={localeAlternates.length > 0 ? localeAlternates : undefined}
        breadcrumbs={breadcrumbs}
        prev={prev}
        next={next}
        headings={headings}
        navSection={navSection}
        sidebarPersistKey={sidebarPersistKey}
        hideSidebar={hideSidebar}
        hideToc={hideToc}
        reserveTocSpace={reserveTocSpace}
        contentWide={contentWide}
        currentPath={currentPath}
        currentVersion={version?.slug}
        versionSwitcher={buildInlineVersionSwitcher(slug, locale, version?.slug)}
        unavailableVersions={getUnavailableVersions(slug, locale)}
        versionBanner={versionBannerType}
        versionBannerLatestUrl={versionBannerLatestUrl}
        versionBannerLabels={versionBannerLabels}
        autoIndexLabel={props.kind === "autoIndex" ? props.autoIndex.label : undefined}
        autoIndexChildren={autoIndexChildren}
        metainfoSlot={
          // Versioned gate mirrors DocContentHeader: the doc-history-meta
          // manifest is built from latest dirs only, so a bare versioned slug
          // would surface the LATEST page's Created/Updated/Author.
          !version && props.kind === "autoIndex" ? (
            <DocMetainfoArea slug={slug} locale={locale} isFallback={isFallback} />
          ) : null
        }
        contentHeaderSlot={
          props.kind === "entry" ? (
            <DocContentHeader
              entry={props.entry}
              slug={slug}
              locale={locale}
              isFallback={isFallback}
              version={version?.slug}
              copyMarkdownSource={copyMarkdownSource}
              utilities={utilities}
            />
          ) : undefined
        }
        contentSlot={
          ContentComponent ? <ContentComponent components={components} /> : undefined
        }
        docHistorySlot={historyProps && !consolidate ? <DocHistoryArea {...historyProps} /> : null}
      />
    );
  }

  return renderDocPage;
}
