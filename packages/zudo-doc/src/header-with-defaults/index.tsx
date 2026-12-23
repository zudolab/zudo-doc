/** @jsxRuntime automatic */
// header-with-defaults — factory for the locale-/version-aware Header
// wrapper (epic #2344, S5).
//
// The host's `pages/lib/_header-with-defaults.tsx` previously imported
// host singletons (`@/config/settings`, `@/config/i18n`, `@/utils/base`,
// `@/utils/github`). This factory receives those as arguments so the logic
// lives in the package while the host stub keeps the singleton imports.

import type { Child } from "@takazudo/zfb/zudo-react";
import type { JSX } from "@takazudo/zfb/zudo-react/jsx-runtime";
import { Island } from "@takazudo/zfb";
import { Header, filterHeaderRightItems } from "../header/index.js";
import {
  LanguageSwitcher,
  VersionSwitcher,
  type VersionSwitcherLabels,
} from "../i18n-version/index.js";
import { ThemeToggle } from "../theme-toggle/index.js";
import { themeToggleLabels } from "../theme-toggle/labels.js";
import { SidebarToggle } from "../sidebar-toggle-island/index.js";
import { toSidebarClientData } from "../sidebar/client-data.js";
import { sidebarLabels } from "../sidebar/labels.js";
import { normalizeIslandData } from "../chrome/island-data.js";
import { headerNavCategoryIcons } from "../category-icons/index.js";
import type { ChromeContext } from "../factory-context/index.js";
import type { HeaderBrandConfig, Settings } from "../settings.js";
import { buildGitHubRepoUrl as buildGitHubRepoUrlBase } from "../github-helpers/index.js";
import { assertChromeContext } from "../chrome/assert-chrome-context.js";
import {
  deriveDateFormats,
  deriveGetUnavailableVersions,
  deriveNavDataPrep,
  deriveSearchWidgetSlot,
  skipsPackageDefaultDesignTokenPanel,
} from "../chrome/derive.js";
import type { SidebarNavNode, SidebarRootMenuItem } from "../sidebar/types.js";
import type { LocaleLink } from "../url-helpers/index.js";

// Resolve autonyms once on the server so browser ICU differences cannot change drawer hydration.
function languageName({ code, label }: LocaleLink): string {
  if (label.toLowerCase() !== code.toLowerCase()) return label;
  try {
    return new Intl.DisplayNames([code], { type: "language", fallback: "none" }).of(code) ?? label;
  } catch {
    return label;
  }
}

export interface HeaderWithDefaultsProps {
  /** Active locale; defaults to the configured defaultLocale. */
  lang?: string;
  /** Current page URL path. Used to compute the active nav item. */
  currentPath?: string;
  /** Active version slug, when rendering inside /v/{version}/... routes. */
  currentVersion?: string;
  /** Slug of the active doc page. */
  currentSlug?: string;
  /** Header-nav category matcher used to scope the sidebar tree. */
  navSection?: string;
  /** Omit the mobile sidebar toggle and its drawer landmark. */
  hideSidebarToggle?: boolean;
  /**
   * Override the mobile-drawer sidebar tree passed to `SidebarToggle`,
   * resolved per render against that render's `lang`/`navSection`/
   * `currentVersion`.
   *
   * - An array skips the default build and version-href remapping. Transport
   *   copies only sidebar client fields, omitting server-only descriptions.
   * - A callback receives the resolved `lang`/`navSection`/`currentVersion`
   *   plus a lazy `buildDefault()` that reproduces today's default tree
   *   (`buildSidebarNodes(lang, navSection, currentVersion)`) only when
   *   called.
   * - Omitted: behavior is unchanged from before this prop existed.
   */
  sidebarNodes?:
    | SidebarNavNode[]
    | ((args: {
        lang: string;
        navSection: string | undefined;
        currentVersion: string | undefined;
        buildDefault: () => SidebarNavNode[];
      }) => SidebarNavNode[]);
}

/** Version config entry subset the factory reads. */
export interface HeaderVersionEntry {
  slug: string;
  label?: string;
}

/** Settings subset read by {@link createHeaderWithDefaults}. */
export interface HeaderWithDefaultsSettings {
  siteName: string;
  /** Optional header brand icon — forwarded verbatim to `<Header>`. */
  headerBrand?: false | HeaderBrandConfig;
  /** Site base path — fed to the language-switcher SPA re-wire config. */
  base: string;
  /** Trailing-slash policy — fed to the language-switcher SPA re-wire config. */
  trailingSlash: boolean;
  headerNav: Array<{
    label: string;
    labelKey?: string;
    path: string;
    categoryMatch?: string;
    versioned?: boolean;
    children?: Array<{
      label: string;
      labelKey?: string;
      path: string;
      categoryMatch?: string;
      versioned?: boolean;
    }>;
  }>;
  headerRightItems?: unknown[];
  designTokenPanel?: boolean;
  aiAssistant?: boolean;
  colorMode?: { defaultMode?: string } | null | false;
  locales: Record<string, unknown>;
  versions?: HeaderVersionEntry[] | false;
  githubUrl?: string | false;
}

/**
 * Create a `HeaderWithDefaults` component from the unified {@link ChromeContext}
 * (epic Collapse Wiring Shells #2420, FACTORIES #2424 — breaking signature).
 *
 * Derives its old wide deps bag from the context: the URL/i18n helpers
 * (`t`/`withBase`/`docsUrl`/…) and `locales`/`defaultLocale` are read directly;
 * the nav data-prep builders + SearchWidget slot come from the shared
 * `chrome/derive` helpers; `buildGitHubRepoUrl` is bound to `settings.githubUrl`.
 */
export function createHeaderWithDefaults<S extends Settings = Settings>(
  ctx: ChromeContext<S>,
): (props: HeaderWithDefaultsProps) => JSX.Element {
  assertChromeContext(ctx, "createHeaderWithDefaults");
  const settings = ctx.settings as unknown as HeaderWithDefaultsSettings;
  const dateFormatsFor = deriveDateFormats(ctx);
  const defaultLocale = ctx.defaultLocale;
  const locales = ctx.locales;
  const t = ctx.t;
  const withBase = ctx.withBase;
  const stripBase = ctx.stripBase;
  const docsUrl = ctx.docsUrl;
  const navHref = ctx.navHref;
  const versionedDocsUrl = ctx.versionedDocsUrl;
  const { buildRootMenuItems, buildLocaleLinksForNav, buildSidebarNodes, buildSidebarContext, sidebarIcons, getThemeDefaultMode } =
    deriveNavDataPrep(ctx);
  const buildGitHubRepoUrl = (): string | null =>
    buildGitHubRepoUrlBase((ctx.settings as { githubUrl?: string | false }).githubUrl);
  const getUnavailableVersions = deriveGetUnavailableVersions(ctx);
  const headerCategoryMatches = settings.headerNav.flatMap((item) => [
    item.categoryMatch,
    ...(item.children ?? []).map((child) => child.categoryMatch),
  ]);

  // Settings drop `categoryIcons` once the bank is prepared, so the opt-in is
  // read from the locale/version-resolved bank, never from settings.
  function headerCategoryIcons(lang: string, currentVersion: string | undefined) {
    if (!ctx.resolveCategoryIcons || !headerCategoryMatches.some(Boolean)) return;
    const { navDocs, categoryMeta } = ctx.loadNavSourceDocs(lang, currentVersion);
    return headerNavCategoryIcons(
      ctx.resolveCategoryIcons(navDocs, lang, categoryMeta, (slug, loc) => ctx.docsUrl(slug, loc)),
      headerCategoryMatches,
      ctx.settings.base,
    );
  }

  /**
   * Default-bearing host wrapper around v2's `<Header>` shell.
   */
  function HeaderWithDefaults(
    props: HeaderWithDefaultsProps,
  ): JSX.Element {
    const {
      lang: langProp = defaultLocale,
      currentPath = "",
      currentVersion,
      currentSlug,
      navSection,
      hideSidebarToggle = false,
      sidebarNodes: sidebarNodesProp,
    } = props;
    const lang = langProp;

    const rootMenuItems = buildRootMenuItems(lang, currentVersion);
    const backToMenuLabel = t("nav.backToMenu", lang);
    const localeLinks = buildLocaleLinksForNav(currentPath, lang, locales.length)?.map((link) => ({
      ...link,
      label: languageName(link),
    }));
    const languageOptions = localeLinks && localeLinks.length > 1 ? {
      accessibleLabel: t("language.switcher.label", lang),
      closeLabel: t("language.switcher.close", lang),
      config: {
        base: settings.base.replace(/\/+$/, ""),
        defaultLocale,
        trailingSlash: settings.trailingSlash,
      },
      currentLocale: lang,
    } : undefined;
    const themeDefaultMode = getThemeDefaultMode();
    const themeRespectSystem = (ctx.settings.colorMode && ctx.settings.colorMode.respectPrefersColorScheme) ?? true;
    // A doc page outside every headerNav category gets the desktop sidebar's
    // full tree (#4927); only pages without a doc slug collapse to the root menu.
    const emptyWhenUnsectioned = currentSlug === undefined;
    const buildDefaultSidebarNodes = () => buildSidebarNodes(lang, navSection, currentVersion, emptyWhenUnsectioned);
    const defaultSidebar = sidebarNodesProp === undefined ? buildSidebarContext(lang, navSection, currentVersion, emptyWhenUnsectioned) : undefined;
    const sidebarNodes =
      sidebarNodesProp === undefined
        ? defaultSidebar!.nodes
        : typeof sidebarNodesProp === "function"
          ? sidebarNodesProp({
              lang,
              navSection,
              currentVersion,
              buildDefault: buildDefaultSidebarNodes,
            })
          : sidebarNodesProp;

    // Wrap SidebarToggle in Island so the SSG output carries the full tree
    // HTML AND the data-zfb-island="SidebarToggle" marker for client-side
    // hydration. See detailed comment in host's _header-with-defaults.tsx.
    const drawerCategoryIcons = defaultSidebar?.categoryIcons ?? sidebarIcons(lang, currentVersion);
    const drawerRootMenuItems = drawerCategoryIcons
      ? buildRootMenuItems(lang, currentVersion, drawerCategoryIcons)
      : rootMenuItems;
    const sidebarToggle = hideSidebarToggle
      ? false
      : Island({
        when: "visible",
        children: (
          <SidebarToggle
            {...normalizeIslandData({
              ...toSidebarClientData(sidebarNodes, defaultSidebar?.navigation, drawerCategoryIcons, drawerRootMenuItems),
              currentSlug,
              rootMenuItems: drawerRootMenuItems,
              backToMenuLabel,
              locale: lang,
              localeLinks,
              languageOptions,
              themeDefaultMode,
              themeLabels: themeToggleLabels(t, lang),
              themeRespectSystem,
              dateFormats: dateFormatsFor(lang),
              treeLabels: sidebarLabels(t, lang),
            })}
          />
        ),
      });

    const themeToggle = Island({
      when: "load",
      children: (
        <ThemeToggle
          {...(themeDefaultMode !== undefined ? { defaultMode: themeDefaultMode } : {})}
          labels={themeToggleLabels(t, lang)}
          respectPrefersColorScheme={themeRespectSystem}
          pendingUntilHydrated={true}
        />
      ),
    });

    const SearchWidget = deriveSearchWidgetSlot(ctx);
    const searchWidget = (
      <SearchWidget
        localePrefixes={ctx.locales.filter((locale) => locale !== ctx.defaultLocale)}
        translate={(key: string) => t(key, lang)}
        placeholderText={t("search.placeholder", lang)}
        shortcutHint={t("search.shortcutHint", lang)}
        resultCountTemplate={t("search.resultCount", lang)}
        searchLabel={t("search.label", lang)}
        searchUnavailableText={t("search.unavailable", lang)}
        loadingIndexText={t("search.loadingIndex", lang)}
        noResultsText={t("search.noResults", lang)}
      />
    );

    // Build the version-switcher component when versioning is configured.
    let versionSwitcher: Child | undefined;

    if (settings.versions && settings.versions.length > 0) {
      const isNonDefaultLocale = lang !== defaultLocale;
      const versionsPageUrl = withBase(
        isNonDefaultLocale ? `/${lang}/docs/versions` : "/docs/versions",
      );
      const latestUrl = currentSlug != null
        ? docsUrl(currentSlug, lang)
        : versionsPageUrl;

      const versionUrls: Record<string, string> = {};
      for (const v of settings.versions) {
        versionUrls[v.slug] = currentSlug != null
          ? versionedDocsUrl(currentSlug, v.slug, lang)
          : versionsPageUrl;
      }

      const labels: VersionSwitcherLabels = {
        latest: t("version.latest", lang),
        switcher: t("version.switcher.label", lang),
        unavailable: t("version.switcher.unavailable", lang),
        allVersions: t("version.switcher.allVersions", lang),
      };

      // #3215: undefined currentSlug (e.g. the home page header) must pass
      // undefined straight through — never mark every archive unavailable
      // just because there is no page to test.
      const unavailableVersions = getUnavailableVersions(currentSlug, lang);

      versionSwitcher = (
        <VersionSwitcher
          versions={settings.versions.map((v) => ({
            slug: v.slug,
            label: v.label ?? v.slug,
          }))}
          currentVersion={currentVersion}
          latestUrl={latestUrl}
          versionsPageUrl={versionsPageUrl}
          versionUrls={versionUrls}
          unavailableVersions={unavailableVersions}
          labels={labels}
          idSuffix="header"
          // Persisted-header re-wire (#2553): the menu's per-page hrefs / active
          // row / trigger label are recomputed from the live pathname on
          // zfb:after-swap, mirroring the LanguageSwitcher config above.
          rewireConfig={{
            base: settings.base.replace(/\/+$/, ""),
            defaultLocale,
            trailingSlash: settings.trailingSlash,
            currentLocale: lang,
          }}
        />
      );
    }

    const languageSwitcher = localeLinks && languageOptions ? (
      <LanguageSwitcher links={localeLinks} {...languageOptions} idSuffix="header" />
    ) : undefined;

    // A persisted header cannot add or remove the switcher on a default-locale-only route.
    const persistKey = localeLinks?.length === 1 ? `header-${lang}-single` : `header-${lang}`;

    const headerRightItems = filterHeaderRightItems(
      (settings.headerRightItems as Parameters<typeof filterHeaderRightItems>[0]) ?? [],
      {
        // Mirrors `deriveBodyEndIslands`' slot resolution (#3414): when the
        // derive-level skip leaves a page with no panel island and no
        // pre-hydration toggle shim, the header toggle button must go with
        // them — otherwise it dispatches `toggle-design-token-panel` into a
        // document with no listener and no click queue (a dead button).
        // `hostBindings.DesignTokenPanelBootstrap` covers the injected-route
        // path too (`routes/_chrome.tsx` threads the configured island through
        // that slot), so injected pages keep the button.
        designTokenPanel:
          Boolean(settings.designTokenPanel) &&
          (ctx.hostBindings.DesignTokenPanelBootstrap != null ||
            !skipsPackageDefaultDesignTokenPanel(ctx.settings)),
        aiAssistant: Boolean(settings.aiAssistant),
        colorMode: Boolean(settings.colorMode),
        hasLocales: Object.keys(settings.locales).length > 0,
        hasVersions: Boolean(settings.versions),
        hasGithubUrl: Boolean(settings.githubUrl),
      },
    );

    const githubRepoUrl = buildGitHubRepoUrl();
    const githubLabel = t("header.github", lang);

    return (
      <Header
        lang={lang}
        currentPath={currentPath}
        currentVersion={currentVersion}
        activeCategory={navSection}
        sidebarToggle={sidebarToggle}
        themeToggle={themeToggle}
        search={searchWidget}
        versionSwitcher={versionSwitcher}
        languageSwitcher={languageSwitcher}
        persistKey={persistKey}
        siteName={settings.siteName}
        headerBrand={settings.headerBrand}
        headerNav={settings.headerNav}
        categoryIcons={headerCategoryIcons(lang, currentVersion)}
        headerRightItems={headerRightItems}
        headerRightComponents={ctx.hostBindings.headerRightComponents}
        colorModeEnabled={Boolean(settings.colorMode)}
        hasLocales={locales.length > 1}
        hasVersions={Boolean(settings.versions)}
        githubRepoUrl={githubRepoUrl}
        githubLabel={githubLabel}
        urlHelpers={{
          withBase,
          stripBase,
          navHref: (path, l, v, versioned) => navHref(path, l, v, versioned),
        }}
        i18n={{
          defaultLocale,
          locales,
          t,
        }}
      />
    );
  }

  return HeaderWithDefaults;
}
