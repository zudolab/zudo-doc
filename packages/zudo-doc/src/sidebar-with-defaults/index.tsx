/** @jsxRuntime automatic */
// sidebar-with-defaults — factory for the locale-/version-aware Sidebar
// wrapper (epic #2344, S5).
//
// The host's `pages/lib/_sidebar-with-defaults.tsx` previously imported
// host singletons (`@/config/i18n`, `@/utils/*`). This factory receives
// the nav data builders as injected functions so the logic lives in the
// package while the host stub keeps the singleton imports.

import type { JSX } from "@takazudo/zfb/zudo-react/jsx-runtime";
import { Island } from "@takazudo/zfb";
import { SidebarTree } from "../sidebar-tree-island/index.js";
import type { SidebarNavNode, SidebarRootMenuItem } from "../sidebar/types.js";
import type { ChromeContext } from "../factory-context/index.js";
import type { Settings } from "../settings.js";
import { themeToggleLabels } from "../theme-toggle/labels.js";
import { deriveDateFormats, deriveNavDataPrep } from "../chrome/derive.js";
import { normalizeIslandData } from "../chrome/island-data.js";
import { toSidebarClientData } from "../sidebar/client-data.js";
import { sidebarLabels } from "../sidebar/labels.js";
import { assertChromeContext } from "../chrome/assert-chrome-context.js";
import type { LocaleLink } from "../url-helpers/index.js";

export type { SidebarNavNode, SidebarRootMenuItem };

export interface SidebarWithDefaultsProps {
  /** Slug of the active doc page, used to highlight the current entry. */
  currentSlug?: string;
  /** Active locale string, e.g. "en", "ja". */
  lang?: string;
  /** Header-nav category matcher used to scope the tree (e.g. "guides"). */
  navSection?: string;
  /** Active version slug, when rendering inside `/v/{version}/...`. */
  currentVersion?: string;
  /**
   * Current page URL path used to build the locale-switcher links shown in
   * the mobile sidebar footer.
   */
  currentPath?: string;
}

/**
 * Create a `SidebarWithDefaults` component from the unified {@link ChromeContext}
 * (epic Collapse Wiring Shells #2420, FACTORIES #2424 — breaking signature).
 *
 * Derives its old nav-builder bag from the context: `defaultLocale`/`localeCount`
 * (= `locales.length`)/`t` read directly; the four nav data-prep builders come
 * from the shared `chrome/derive` helper (identical to the pre-collapse wiring).
 */
export function createSidebarWithDefaults<S extends Settings = Settings>(
  ctx: ChromeContext<S>,
): (props: SidebarWithDefaultsProps) => JSX.Element {
  assertChromeContext(ctx, "createSidebarWithDefaults");
  const defaultLocale = ctx.defaultLocale;
  const localeCount = ctx.locales.length;
  const t = ctx.t;
  const { buildRootMenuItems, buildLocaleLinksForNav, buildSidebarContext, getThemeDefaultMode } =
    deriveNavDataPrep(ctx);
  const dateFormatsFor = deriveDateFormats(ctx);

  /**
   * Default-bearing host wrapper that performs sidebar data prep, then wraps
   * the project's `<SidebarTree>` Preact island in `<Island when="load">`.
   *
   * The v2 `<Sidebar>` shell is intentionally NOT used as the hydration
   * target here. Its `treeComponent` prop is a function, and zfb's
   * `Island.captureSerializableProps` drops function values during
   * `JSON.stringify`, so a `<Sidebar treeComponent={SidebarTree} ...>`
   * island would hydrate with `treeComponent=undefined`. Wrapping
   * `<SidebarTree>` directly mirrors the mobile `<SidebarToggle>` shape
   * (zudolab/zudo-doc#1459).
   */
  function SidebarWithDefaults(
    props: SidebarWithDefaultsProps,
  ): JSX.Element {
    const {
      currentSlug,
      lang = defaultLocale,
      navSection,
      currentVersion,
      currentPath = "",
    } = props;

    const backToMenuLabel = navSection ? t("nav.backToMenu", lang) : undefined;

    // emptyWhenUnsectioned=false: the desktop sidebar falls back to the FULL
    // tree for pages whose slug matches no headerNav categoryMatch (legacy
    // behavior). The header's mobile drawer matches it on doc pages and
    // collapses to the root menu elsewhere.
    const { nodes, navigation, categoryIcons } = buildSidebarContext(lang, navSection, currentVersion, false);
    const rootMenuItems = buildRootMenuItems(lang, currentVersion, categoryIcons);

    const localeLinks = buildLocaleLinksForNav(currentPath, lang, localeCount);
    const themeDefaultMode = getThemeDefaultMode();

    const treeProps = normalizeIslandData({
      ...toSidebarClientData(nodes, navigation, categoryIcons, rootMenuItems),
      ...(currentSlug !== undefined ? { currentSlug } : {}),
      rootMenuItems,
      ...(backToMenuLabel !== undefined ? { backToMenuLabel } : {}),
      locale: lang,
      ...(localeLinks !== undefined ? { localeLinks } : {}),
      ...(themeDefaultMode !== undefined ? { themeDefaultMode } : {}),
      themeLabels: themeToggleLabels(t, lang),
      themeRespectSystem: (ctx.settings.colorMode && ctx.settings.colorMode.respectPrefersColorScheme) ?? true,
      dateFormats: dateFormatsFor(lang),
      treeLabels: sidebarLabels(t, lang),
    });

    return Island({
      when: "load",
      children: <SidebarTree {...treeProps} sectionCueIdPrefix="desktop" />,
    });
  }

  return SidebarWithDefaults;
}
