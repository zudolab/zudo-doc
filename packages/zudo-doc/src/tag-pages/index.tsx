/** @jsxRuntime automatic */
// tag-pages — factory for the doc-tags page renderers (epic #2344, S8).
//
// The host's `pages/lib/_tag-pages.tsx` previously imported host singletons
// (`@/utils/tags`, `@takazudo/zudo-doc/slug`, `@/config/i18n`, `@/config/settings`,
// `@/utils/base`) directly. This factory receives those as injected
// dependencies so the logic lives in the package while the host stub keeps
// the singleton imports.
//
// Collapses the per-locale page pairs:
//   pages/docs/tags/[tag].tsx   + pages/[locale]/docs/tags/[tag].tsx
//   pages/docs/tags/index.tsx   + pages/[locale]/docs/tags/index.tsx
// into locale-parameterized helpers. The page files stay thin shells that own
// only their paths() param shapes; URL prefixes and the default-vs-locale
// data path branch live here.
//
// The per-locale data path lives in `../tag-map` (shared with the footer
// taglist). Route params and URLs carry the tag ID; every visible or
// accessible string uses the label resolved for the page locale (#4852).

import type { Child } from "@takazudo/zfb/zudo-react";
import type { JSX } from "@takazudo/zfb/zudo-react/jsx-runtime";
import { DocLayoutWithDefaults } from "../doclayout/index.js";
import type { BreadcrumbItem } from "../breadcrumb/index.js";
import { breadcrumbLabels } from "../breadcrumb/labels.js";
import { DocCardGrid, TagNav } from "../nav-indexing/index.js";
import type { TagItem, TagNavLabels } from "../nav-indexing/index.js";
import { createTagMapForLocale } from "../tag-map/index.js";
import { compareTagViews, tagIndexPath } from "../tag-helpers/index.js";
import type { ChromeContext, TagInfo } from "../factory-context/index.js";
import type { Settings } from "../settings.js";
import { createHeadWithDefaults } from "../head-with-defaults/index.js";
import { resolveThemePackSsrSlug } from "../theme/theme-pack-provider.js";
import { createDocHistoryArea } from "../doc-history-area/index.js";
import { deriveComposeMetaTitle, deriveBodyEndIslands } from "../chrome/derive.js";
import { derivePrimaryChromeSlots } from "../chrome/primary-slots.js";
import { assertChromeContext } from "../chrome/assert-chrome-context.js";
import type { DocPageEntry } from "../doc-page-props/index.js";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Current zfb docs entry used by the tag-pages factory. */
export type TagPagesDocsEntry = DocPageEntry;

/** Tag info produced and consumed by the tag-pages factory. */
export type { TagInfo };

/** Settings subset read by the tag-pages factory. */
export interface TagPagesSettings {
  noindex?: boolean;
  dynamicPageTransition?: boolean;
  clientRouterFallback?: Settings["clientRouterFallback"];
  docTags?: boolean;
  base: string;
}

/** Host-supplied component bindings injected into the tag-pages factory. */
export interface TagPagesComponents {
  HeadWithDefaults: (props: { title: string; locale?: string }) => JSX.Element;
  HeaderWithDefaults: (props: { lang: string; currentPath?: string }) => JSX.Element;
  FooterWithDefaults: (props: { lang: string }) => JSX.Element;
  BodyEndIslands: (props: { basePath: string }) => JSX.Element;
  DocHistoryArea: (props: { slug: string; locale: string }) => JSX.Element | null;
}

/** Injected dependencies for {@link createTagPages}. */
export interface TagPagesDeps {
  settings: TagPagesSettings;
  /** Default locale code (e.g. `"en"`). */
  defaultLocale: string;
  /** Translate a UI string key for a locale. */
  t: (key: string, locale: string) => string;
  /** Prefix a path with the configured base directory. */
  withBase: (path: string) => string;
  /** Build a docs URL for the given slug and lang. */
  docsUrl: (slug: string, lang?: string) => string;
  /** Compose the meta `<title>` value. */
  composeMetaTitle: (title: string) => string;
  /**
   * Collect tags from a docs array, producing a Map<tag, TagInfo>.
   * Host passes `collectTags` from `@/utils/tags`.
   */
  collectTags: (
    entries: TagPagesDocsEntry[],
    slugFn: (entryId: string, data: { slug?: string }) => string,
  ) => Map<string, TagInfo>;
  /**
   * Identity-stable, draft-filtered docs array for a collection.
   * Host passes the route context's `stableDocs` (the request's docs corpus).
   */
  stableDocs: (collectionName: string) => TagPagesDocsEntry[];
  /**
   * Returns true for paths that are only shown in the default locale.
   * Host passes `isDefaultLocaleOnlyPath` from `@/utils/base`.
   */
  isDefaultLocaleOnlyPath: (path: string) => boolean;
  components: TagPagesComponents;
}

/** Result of {@link createTagPages}. */
export interface TagPagesAPI {
  /**
   * Build the { tag → TagInfo } map for one locale, preserving each original
   * page's exact data path (see the module-header branch notes).
   *
   * Memoized on the identity of the corpus's stableDocs arrays (one per content
   * revision), so tag aggregation runs once per locale per revision rather than
   * once per built tag page.
   */
  collectTagMapForLocale: (locale: string) => Map<string, TagInfo>;
  /** Per-tag detail page (chip target). */
  TagDetailPageView: (props: {
    locale: string;
    /** Tag ID (the route param). */
    id: string;
    tagInfo: TagInfo;
  }) => JSX.Element;
  /** "All Tags" index page — computes the tag map at render time. */
  TagsIndexPageView: (props: { locale: string; children?: Child }) => JSX.Element;
}

/**
 * Create the tag-pages functions from the unified {@link ChromeContext}
 * (epic Collapse Wiring Shells #2420, FACTORIES #2424 — breaking signature).
 *
 * Reads `settings`/`defaultLocale`/`t`/`withBase`/`docsUrl`/`collectTags`/
 * `stableDocs` off the context, derives `composeMetaTitle`, and rebuilds the
 * Head / Header / Footer / BodyEndIslands / DocHistoryArea chrome from the SAME
 * context, including the current default-locale-only path predicate.
 */
export function createTagPages<S extends Settings = Settings>(
  ctx: ChromeContext<S>,
): TagPagesAPI {
  assertChromeContext(ctx, "createTagPages");
  const settings = ctx.settings as unknown as TagPagesSettings;
  const defaultLocale = ctx.defaultLocale;
  const t = ctx.t;
  const withBase = ctx.withBase;
  const docsUrl = ctx.docsUrl;
  const composeMetaTitle = deriveComposeMetaTitle(ctx);
  const HeadWithDefaults = createHeadWithDefaults(ctx) as TagPagesComponents["HeadWithDefaults"];
  const {
    Header: HeaderWithDefaults,
    Footer: FooterWithDefaults,
    Breadcrumb,
  } = derivePrimaryChromeSlots(ctx);
  const BodyEndIslands = deriveBodyEndIslands(ctx) as TagPagesComponents["BodyEndIslands"];
  const DocHistoryArea = createDocHistoryArea(ctx) as TagPagesComponents["DocHistoryArea"];
  // SSR `data-theme-pack` html attribute (ADR theme-packs.md Decision 3, #2822).
  const dataThemePack = resolveThemePackSsrSlug(
    ctx.themePackRegistry,
    ctx.settings as { themePack?: string },
  );

  // ---------------------------------------------------------------------------
  // Tag collection
  // ---------------------------------------------------------------------------

  const collectTagMapForLocale = createTagMapForLocale(ctx);
  const tagLabel = (id: string, locale: string) => ctx.tags.label(id, locale);

  // ---------------------------------------------------------------------------
  // Shared renderers
  // ---------------------------------------------------------------------------

  /** Per-tag detail page (chip target). */
  function TagDetailPageView({
    locale,
    id,
    tagInfo,
  }: {
    locale: string;
    id: string;
    tagInfo: TagInfo;
  }): JSX.Element {
    const isDefault = locale === defaultLocale;
    const label = tagLabel(id, locale);

    const countText =
      tagInfo.count === 1
        ? t("doc.pageCountSingle", locale).replace("{count}", String(tagInfo.count))
        : t("doc.pageCount", locale).replace("{count}", String(tagInfo.count));

    const pageTitle = `${t("doc.taggedWith", locale)}: ${label}`;

    const breadcrumbItems: BreadcrumbItem[] = [
      { label: "Docs" },
      { label: t("doc.allTags", locale), href: withBase(tagIndexPath(locale, defaultLocale)) },
      { label },
    ];

    const cardItems = tagInfo.docs.map((doc) => ({
      href: docsUrl(doc.slug, locale),
      title: doc.title,
      ...(doc.description !== undefined
        ? { description: doc.description }
        : {}),
    }));

    return (
      <DocLayoutWithDefaults
        title={composeMetaTitle(pageTitle)}
        head={<HeadWithDefaults title={pageTitle} locale={locale} />}
        // Keep `lang` absent on the default-locale page, matching its original
        // output and avoiding an own undefined prop on the description.
        {...(isDefault ? {} : { lang: locale })}
        {...(dataThemePack !== undefined ? { dataThemePack } : {})}
        {...(settings.noindex !== undefined ? { noindex: settings.noindex } : {})}
        hideSidebar={true}
        hideToc={true}
        // Empty fragment suppresses DocLayoutWithDefaults' empty-data default
        // Sidebar island — its marker never hydrates for published-package
        // consumers (zfb#999) and zfb >= next.38 warns about it; the sidebar is
        // hidden on this page anyway (zudolab/zudo-doc#2057).
        sidebarOverride={<></>}
        headerOverride={<HeaderWithDefaults lang={locale} currentPath={ctx.tagHref(id, locale)} />}
        breadcrumbOverride={<Breadcrumb items={breadcrumbItems} labels={breadcrumbLabels(t, locale)} />}
        footerOverride={<FooterWithDefaults lang={locale} />}
        bodyEndComponents={<BodyEndIslands basePath={settings.base ?? "/"} />}
        clientRouterFallback={settings.clientRouterFallback}
        {...(settings.dynamicPageTransition !== undefined
          ? { enableClientRouter: settings.dynamicPageTransition }
          : {})}
      >
        <h1 class="text-heading font-bold mb-vsp-xs break-words">{pageTitle}</h1>
        <p class="text-muted mb-vsp-lg">{countText}</p>
        <DocCardGrid ariaLabel={pageTitle} items={cardItems} />
        <DocHistoryArea slug={`tags/${id}`} locale={locale} />
      </DocLayoutWithDefaults>
    );
  }

  /** "All Tags" index page — computes the tag map at render time (matching the
   *  original pages, which had no props from paths()). */
  function TagsIndexPageView({ locale }: { locale: string; children?: Child }): JSX.Element {
    const isDefault = locale === defaultLocale;
    const pageTitle = t("doc.allTags", locale);

    const tagMap = collectTagMapForLocale(locale);

    const labels: TagNavLabels = {
      tags: t("doc.tags", locale),
      taggedWith: t("doc.taggedWith", locale),
    };

    // Sorted by localized label (page-locale collation), ID as tie-breaker.
    const tags: TagItem[] = [...tagMap.values()]
      .map((info) => ({ ...ctx.tagView(info.id, locale), count: info.count }))
      .sort(compareTagViews(locale));

    const breadcrumbItems: BreadcrumbItem[] = [
      { label: "Docs" },
      { label: pageTitle },
    ];

    return (
      <DocLayoutWithDefaults
        title={composeMetaTitle(pageTitle)}
        head={<HeadWithDefaults title={pageTitle} locale={locale} />}
        // Keep `lang` absent on the default-locale page, as above.
        {...(isDefault ? {} : { lang: locale })}
        {...(dataThemePack !== undefined ? { dataThemePack } : {})}
        {...(settings.noindex !== undefined ? { noindex: settings.noindex } : {})}
        hideSidebar={true}
        hideToc={true}
        // Empty fragment suppresses DocLayoutWithDefaults' empty-data default
        // Sidebar island — its marker never hydrates for published-package
        // consumers (zfb#999) and zfb >= next.38 warns about it; the sidebar is
        // hidden on this page anyway (zudolab/zudo-doc#2057).
        sidebarOverride={<></>}
        headerOverride={<HeaderWithDefaults lang={locale} currentPath={withBase(tagIndexPath(locale, defaultLocale))} />}
        breadcrumbOverride={<Breadcrumb items={breadcrumbItems} labels={breadcrumbLabels(t, locale)} />}
        footerOverride={<FooterWithDefaults lang={locale} />}
        bodyEndComponents={<BodyEndIslands basePath={settings.base ?? "/"} />}
        clientRouterFallback={settings.clientRouterFallback}
        {...(settings.dynamicPageTransition !== undefined
          ? { enableClientRouter: settings.dynamicPageTransition }
          : {})}
      >
        <h1 class="text-heading font-bold mb-vsp-lg break-words">{pageTitle}</h1>
        {!settings.docTags || tags.length === 0 ? (
          <p class="text-muted">{t("doc.noTags", locale)}</p>
        ) : (
          <TagNav variant="all" tags={tags} labels={labels} />
        )}
        <DocHistoryArea slug="tags" locale={locale} />
      </DocLayoutWithDefaults>
    );
  }

  return {
    collectTagMapForLocale,
    TagDetailPageView,
    TagsIndexPageView,
  };
}
