/** @jsxRuntime automatic */
// Layout-level JSX port of `src/components/header` for the
// zudo-doc framework primitives layer (super-epic #473, sub-issue
// #476). The component is intentionally server-render-friendly: it
// emits the same markup the legacy Astro template did, leaving the two
// interactive child islands (the mobile sidebar toggle and the dropdown
// "..." overflow controller) as either consumer-supplied slots or an
// inline-script `<script rawHtml>`.
//
// Why this shape:
//   * The Astro template embeds locale/version switchers and a search
//     widget. Their ports remain injectable through `languageSwitcher` /
//     `versionSwitcher` / `search` slot props so this host-agnostic header
//     does not depend on the concrete widget configuration.
//   * The two interactive islands (`SidebarToggle`, `ThemeToggle`) are also
//     accepted as slots so consumers control hydration boundaries
//     (e.g. wrap them in zfb's `<Island when="media">` / `<Island
//     when="load">`). The matching `<slot name="sidebar" />` in the
//     legacy template becomes `sidebarSlot` so the mobile-sheet tree
//     can still flow in from the layout.
//   * Everything host-derived (siteName, headerNav, headerRightItems,
//     githubRepoUrl, …) is supplied via props. Sub-issue #1729 inverted
//     the older direct `@/config` / `@/utils` imports — the host
//     wrapper (`pages/lib/_header-with-defaults.tsx`) now computes the
//     same values from its own modules and passes them through.
//     Pure helpers used by the active-link logic live in
//     `./nav-active.ts` so they stay unit-testable without booting the
//     host config.
//   * The inline overflow script is a pure-JS string emitted via
//     `rawHtml` (see `./nav-overflow-script.ts`). The
//     behaviour is identical to the original `<script>` block — only
//     the TypeScript syntax was stripped because a raw `<script>` tag
//     ships its body to the browser as-is.

import type { Child } from "@takazudo/zfb/zudo-react";
import type { JSX } from "@takazudo/zfb/zudo-react/jsx-runtime";
import {
  computeActiveNavPath,
  isNavItemActive,
  isNavItemActiveByCategory,
  pathForMatch,
} from "./nav-active.js";
import { NAV_OVERFLOW_SCRIPT } from "./nav-overflow-script.js";
import {
  NAV_CHEVRON_ACTIVE,
  NAV_CHEVRON_INACTIVE,
  NAV_CHILD_ACTIVE,
  NAV_CHILD_INACTIVE,
  NAV_MENU_ICON_ROW,
  NAV_MORE_INACTIVE,
  NAV_TOP_ACTIVE,
  NAV_TOP_INACTIVE,
} from "./nav-class-tokens.js";
import { LANGUAGE_SWITCHER_INIT_SCRIPT } from "../i18n-version/language-switcher.js";
import { VERSION_SWITCHER_REWIRE_SCRIPT } from "../i18n-version/version-switcher.js";
import type {
  HeaderNavItem,
  HeaderRightComponentProps,
  HeaderRightComponentRegistry,
  HeaderRightItem,
  Locale,
} from "./types.js";
import { GitHub as GitHubIcon } from "../icons/index.js";
import {
  categoryAssetList,
  categoryMarkerHref,
  projectCategoryIcons,
  type CategoryIconLookup,
} from "../category-icons/index.js";
import type { HeaderBrandConfig } from "../settings.js";

/**
 * Boundary helpers the host injects into `<Header>`. These are the URL
 * builders the legacy header.tsx used to import from `@/utils/base` —
 * pulled into a single prop bag so the v2 package is host-agnostic.
 */
export interface HeaderUrlHelpers {
  withBase(path: string): string;
  stripBase(path: string): string;
  navHref(
    path: string,
    lang?: Locale,
    currentVersion?: string,
    versioned?: boolean,
  ): string;
}

/**
 * Boundary helpers for locale-aware behaviour the host injects into
 * `<Header>`. Matches the surface the legacy header.tsx used from
 * `@/config/i18n`.
 */
export interface HeaderI18n {
  defaultLocale: string;
  locales: readonly string[];
  t(key: string, lang?: string): string;
}

/**
 * Props for the JSX `<Header />` port. Mirrors the Astro template's
 * `Props` interface plus a small set of slot props that replace child
 * Astro components and named `<slot>` outlets.
 */
export interface HeaderProps {
  /** Active locale; `undefined` matches the legacy "no-lang" code path. */
  lang?: Locale;
  /** Current page URL path (as the layout passes from `Astro.url.pathname`). */
  currentPath?: string;
  /** Optional active version slug. Forwarded into `navHref` for nav links. */
  currentVersion?: string;

  /**
   * The page's resolved "big category" (the host's nav section — see
   * `getNavSectionForSlug`). When supplied, the header highlights the
   * nav item whose `categoryMatch` (or a child's) equals this value,
   * which is the authoritative "page is under this category" signal.
   * Falls back to URL-path matching when omitted (home, 404, tag, and
   * version pages carry no section).
   */
  activeCategory?: string;

  /**
   * Children projected into the mobile `<SidebarToggle>` island —
   * replaces the legacy `<slot name="sidebar" />`. Consumers pass the
   * sidebar tree they want to surface in the mobile sheet.
   */
  sidebarSlot?: Child;

  /**
   * Replacement for the `<SidebarToggle client:media="...">` element in
   * the legacy template. Consumers wrap their preferred Preact /
   * `<Island>` toggle (with the sidebar slot already nested inside) and
   * the shell drops it in untouched. When omitted nothing renders in
   * that slot — the layout is still valid (e.g. doc pages with
   * `hide_sidebar`).
   */
  sidebarToggle?: Child;

  /**
   * Replacement for `<ThemeToggle client:load />`. Rendered only when
   * `colorModeEnabled` is `true` AND a `theme-toggle` entry survives
   * `filterHeaderRightItems` — matching the original template.
   */
  themeToggle?: Child;

  /** Replacement for the `<LanguageSwitcher />` Astro child. */
  languageSwitcher?: Child;

  /** Replacement for the `<VersionSwitcher />` Astro child. */
  versionSwitcher?: Child;

  /** Replacement for the `<Search />` Astro child. */
  search?: Child;

  /**
   * Emits `data-zfb-transition-persist={persistKey}` on the
   * `<header>` element so zfb's client-router preserves DOM-node identity
   * across same-locale View Transition swaps.
   *
   * **Locale keying**: callers MUST key by locale (e.g. `"header-en"`,
   * `"header-ja"`). Cross-locale swaps must NOT share the same key; a
   * key mismatch tells the router to replace the header, re-rendering
   * the locale toggle anchors and all other SSR'd locale-specific
   * content with fresh markup. See zudolab/zudo-doc#1546.
   *
   * **headerOverride scope**: hosts that supply their own `<header>`
   * element via `headerOverride` on `<DocLayoutWithDefaults>` are
   * responsible for adding `data-zfb-transition-persist` to their custom
   * element themselves. This package only injects the attribute on the
   * default `<Header>` shell. A key of `"header-${lang}"` is recommended
   * for consistency, matching the Astro reference implementation
   * (zudolab/zudo-doc#1546).
   */
  persistKey: string;

  /** Site-name string shown in the logo anchor (host `settings.siteName`). */
  siteName: string;

  /**
   * Optional brand icon rendered before `siteName` inside the logo anchor
   * (host `settings.headerBrand`). Omitted or `false` renders the anchor
   * exactly as before. The icon is a decorative `currentColor` CSS mask; an
   * `icon` starting with `/` goes through `urlHelpers.withBase()`, anything
   * else is used verbatim.
   */
  headerBrand?: false | HeaderBrandConfig;

  /** Header-nav items in render order (host `settings.headerNav`). */
  headerNav: HeaderNavItem[];

  /**
   * Sparse category-icon lookup for header-nav entries (the
   * `categoryIcons.headerNav` opt-in, resolved by `headerNavCategoryIcons`).
   * An entry draws a decorative icon only through its own exact
   * `categoryMatch`; omitted renders the nav exactly as without icons.
   */
  categoryIcons?: CategoryIconLookup;

  /**
   * Header-right items, **already filtered** by the host via
   * `filterHeaderRightItems` (see `./right-items.ts`). The renderer no
   * longer re-checks `settings.colorMode` / `locales.length` etc — if
   * an item is in this array, the renderer emits its markup. Slot
   * presence (e.g. `languageSwitcher` being supplied) still gates per
   * the legacy template: a slot left undefined renders an empty
   * wrapper, matching prior behaviour.
   */
  headerRightItems: HeaderRightItem[];

  /**
   * Host-callable renderers for project-owned component names. The registry is
   * carried through `chromeBindingsModule`; it is never part of the serialized
   * settings payload. Package built-in names are reserved.
   */
  headerRightComponents?: HeaderRightComponentRegistry;

  /**
   * Whether the host has a `colorMode` config. Required because the
   * `theme-toggle` right-item is two-gated: the filter drops it when
   * `colorMode` is off entirely, but the renderer also checks it before
   * emitting the wrapping `<div>` so a `headerRightItems` array that
   * still contains `theme-toggle` but is rendered against a config
   * with `colorMode === false` stays a no-op (the legacy template's
   * shape).
   */
  colorModeEnabled: boolean;

  /**
   * Whether the host has more than one locale configured (`locales.length > 1`
   * in the legacy template's gate). The renderer needs this to keep
   * the language-switcher slot empty on single-locale sites even when
   * `headerRightItems` contains a `language-switcher` entry.
   */
  hasLocales: boolean;

  /**
   * Whether the host has `versions` configured. Currently informational —
   * the version-switcher gate lives entirely in the host slot's
   * presence — but accepted for symmetry with `colorModeEnabled` /
   * `hasLocales` so the prop bag fully describes the feature surface.
   */
  hasVersions: boolean;

  /**
   * Resolved GitHub repo URL (no trailing slash) or `null` when
   * unconfigured. Replaces the legacy direct call to
   * `buildGitHubRepoUrl()` in this component.
   */
  githubRepoUrl: string | null;

  /**
   * Localised aria-label / title for the GitHub anchor — host-side
   * translated string (the legacy `t("header.github", lang)`).
   */
  githubLabel: string;

  /** URL builder helpers — see `HeaderUrlHelpers`. */
  urlHelpers: HeaderUrlHelpers;

  /** i18n helpers and config — see `HeaderI18n`. */
  i18n: HeaderI18n;
}

/**
 * Site-header shell — JSX port of `src/components/header`.
 *
 * Responsibilities (matching the legacy template byte-for-byte):
 *   1. Render the sticky `<header>` with the site logo and the desktop
 *      nav, including the dropdown-parent / overflow-bucket markup the
 *      controller script reshapes at runtime.
 *   2. Iterate `headerRightItems` (already filtered by the caller via
 *      `filterHeaderRightItems`), emitting the matching trigger button /
 *      icon link / consumer-supplied slot for each entry.
 *   3. Emit the inline overflow controller script. The script wires the
 *      "..." overflow menu, manages `aria-expanded` on dropdowns, and
 *      re-runs after View Transitions (via `AFTER_NAVIGATE_EVENT` from
 *      `../transitions/page-events`).
 */
export function Header(props: HeaderProps): JSX.Element {
  const {
    lang,
    currentPath = "",
    currentVersion,
    activeCategory,
    sidebarSlot,
    sidebarToggle,
    themeToggle,
    languageSwitcher,
    versionSwitcher,
    search,
    persistKey,
    siteName,
    headerBrand,
    headerNav,
    categoryIcons,
    headerRightItems,
    headerRightComponents,
    colorModeEnabled,
    hasLocales,
    hasVersions,
    githubRepoUrl,
    githubLabel,
    urlHelpers,
    i18n,
  } = props;

  const isNonDefaultLocale = lang != null && lang !== i18n.defaultLocale;
  const pathWithoutBase = urlHelpers.stripBase(currentPath);
  // `navHref` adds the active version prefix to rendered links, but the
  // configured header paths are intentionally unversioned. Remove the
  // version segment before locale normalization so SSR active state agrees
  // with those configured paths on archived pages too. Keep this local to
  // the renderer: `nav-active.ts` is embedded verbatim in the frozen
  // overflow script and must remain unchanged.
  const pathWithoutVersion = stripCurrentVersionPrefix(pathWithoutBase, currentVersion);
  const matchPath = pathForMatch(pathWithoutVersion, lang, i18n.defaultLocale);

  const activeNavPath = computeActiveNavPath(headerNav, matchPath);
  const navIcons = projectCategoryIcons(
    categoryIcons,
    headerNav.flatMap((item) => [item, ...(item.children ?? [])])
      .flatMap(({ categoryMatch }) =>
        categoryMatch && categoryMatch !== "!" ? [{ slug: categoryMatch, children: [] }] : []),
  );
  // Direct `<Header>` consumers and raw route payloads bypass the config-time
  // `assertValidHeaderBrand`, so a malformed value degrades to "no icon".
  const brandIcon = headerBrand && typeof headerBrand.icon === "string" && headerBrand.icon !== ""
    ? headerBrand.icon
    : null;
  const brandIconUrl = brandIcon === null
    ? null
    : brandIcon.startsWith("/") && !brandIcon.startsWith("//")
      ? urlHelpers.withBase(brandIcon)
      : brandIcon;
  const rightItemDispatch = createRightItemDispatch(headerRightComponents);
  const rightItems = headerRightItems
    .map((item, i) => ({
      item,
      node: renderRightItem(
        item,
        i,
        {
          lang,
          githubRepoUrl,
          githubLabel,
          themeToggle,
          languageSwitcher,
          versionSwitcher,
          search,
          colorModeEnabled,
          hasLocales,
        },
        rightItemDispatch,
      ),
    }))
    .filter((entry): entry is typeof entry & { node: Child } => entry.node !== null);
  const rightGroups: Child[] = [];
  let iconGroup: Child[] = [];

  const flushIconGroup = () => {
    if (iconGroup.length === 0) return;
    rightGroups.push(
      <div class="flex items-center" data-header-icon-group>
        {iconGroup}
      </div>,
    );
    iconGroup = [];
  };

  for (const { item, node } of rightItems) {
    if (isHeaderIconItem(item)) {
      iconGroup.push(node);
    } else {
      flushIconGroup();
      rightGroups.push(node);
    }
  }
  flushIconGroup();

  return (
    <header
      class="sticky top-0 z-toolbar flex h-[3.5rem] items-center border-b border-muted bg-surface px-hsp-lg"
      data-header
      // Strategy B persist (zudolab/zudo-doc#1546): the header now carries
      // data-zfb-transition-persist with a locale-keyed persistKey
      // (e.g. "header-en" / "header-ja"). Cross-locale swaps use
      // different keys, so the router replaces the header element entirely,
      // re-rendering the locale toggle anchors and all locale-specific SSR
      // content with fresh markup. Same-locale swaps share the key and
      // preserve DOM-node identity; each embedded element refreshes via
      // AFTER_NAVIGATE_EVENT or URL derivation:
      //   - ThemeToggle: re-applies from localStorage on AFTER_NAVIGATE_EVENT
      //     (color-scheme-provider.tsx bootstrap script, #1546 verified (a))
      //   - VersionSwitcher: its menu hrefs, active row, and trigger label ARE
      //     per-page (derived from currentSlug/currentVersion), so within a
      //     same-locale persist window they WOULD go stale. VERSION_SWITCHER_INIT_SCRIPT
      //     re-binds the dropdown toggle on AFTER_NAVIGATE_EVENT, and
      //     VERSION_SWITCHER_REWIRE_SCRIPT recomputes the menu from
      //     window.location on the same event (zudolab/zudo-doc#2553).
      //   - Search: the persisted <site-search> instance refreshes its
      //     page-level state on AFTER_NAVIGATE_EVENT.
      //   - SidebarToggle (mobile): closes on AFTER_NAVIGATE_EVENT
      //     (sidebar-toggle-island/index.tsx). zfb 3.1 keeps unchanged island
      //     roots live and applies changed incoming props natively. The
      //     transition adapter copies old props only for islands opted into
      //     host preservation with data-zd-props-preserve; unsafe incoming
      //     structure drops persistence before native reconciliation.
      //   - Header nav + aria-current: NAV_OVERFLOW_SCRIPT re-runs on
      //     AFTER_NAVIGATE_EVENT (frozen by zudolab/zudo-doc#3534 — the
      //     `addEventListener(${afterNavigateEventLiteral}, initNavOverflow)`
      //     call at the tail of the template in
      //     scripts/gen-nav-overflow-script.mjs, verified (a))
      //   - LanguageSwitcher: its target hrefs ARE per-page (the equivalent
      //     page in each other locale), so within a same-locale persist window
      //     they WOULD go stale — the locale is constant but the path is not.
      //     LANGUAGE_SWITCHER_INIT_SCRIPT recomputes each anchor's href from
      //     window.location on AFTER_NAVIGATE_EVENT, same as the controls above
      //     (zudolab/zudo-doc#2551).
      data-zfb-transition-persist={persistKey}
    >
      {sidebarToggle ?? (
        // Render an inert wrapper so consumers that omit the slot still
        // get the named-slot semantics from the legacy template
        // (mobile sidebar contents stay accessible to assistive tech
        // even without the toggle island).
        <SidebarSlotFallback>{sidebarSlot}</SidebarSlotFallback>
      )}

      <a
        href={urlHelpers.withBase(isNonDefaultLocale ? `/${lang}/` : "/")}
        // The site name is the row's only item that can actually give ground:
        // the right cluster is pinned against shrinking, the mobile-toggle
        // slot cannot go below its button's min-content width, and the nav's
        // zero flex basis zeroes its scaled shrink factor. So a width deficit
        // is absorbed here as an ellipsis instead of pushing the right
        // controls past the viewport edge (zudolab/zudo-doc#4287).
        // Do not name Tailwind utilities in prose here — the content scanner
        // reads them as class candidates; use the `safelist-ok:` marker if a
        // future note must (see scripts/check-package-safelist.mjs).
        class="min-w-0 truncate text-title font-bold text-fg hover:underline focus:underline"
        title={siteName}
        data-header-logo
        data-header-brand={brandIconUrl !== null ? true : undefined}
      >
        {brandIconUrl !== null && (
          // Painted by features.css as a currentColor mask so it follows the
          // site-name ink; decorative, the anchor's name stays the site name.
          <span
            aria-hidden="true"
            data-header-brand-icon
            style={{ "--zd-header-brand-icon": cssUrl(brandIconUrl) }}
          />
        )}
        {siteName}
      </a>

      <nav
        aria-label="Main"
        class="relative ml-hsp-xl hidden min-w-0 flex-1 items-center gap-x-hsp-2xs whitespace-nowrap lg:flex"
        data-header-nav
        data-zd-category-assets={categoryAssetList(navIcons)}
      >
        {headerNav.map((item) => renderNavItem(
          item,
          activeNavPath,
          activeCategory,
          lang,
          currentVersion,
          urlHelpers,
          i18n,
          navIcons,
        ))}

        <div class="relative shrink-0" data-nav-more style="display:none">
          <button
            type="button"
            class={[
              "px-hsp-md",
              "py-vsp-2xs",
              "text-small",
              "font-medium",
              ...NAV_MORE_INACTIVE,
              "hover:underline",
              "focus-visible:underline",
              "cursor-pointer",
            ].join(" ")}
            data-nav-more-toggle
            aria-expanded="false"
          >
            {"···"}
          </button>
          <ul
            class="absolute right-0 top-full z-dropdown mt-vsp-3xs hidden min-w-[8rem] border border-muted rounded bg-surface shadow-lg whitespace-nowrap"
            data-nav-more-menu
          />
        </div>
      </nav>

      <div
        class="ml-auto flex shrink-0 items-center gap-x-hsp-md"
        data-header-right
      >
        {rightGroups}
      </div>

      <script rawHtml={NAV_OVERFLOW_SCRIPT} />
      {hasLocales ? (
        // Keeps the persisted header's language-switcher hrefs pointing at the
        // current page's equivalent in each other locale across same-locale SPA
        // navigation (#2551). Registers a document-level AFTER_NAVIGATE_EVENT
        // listener once; idempotent across re-execution.
        <script
          rawHtml={LANGUAGE_SWITCHER_INIT_SCRIPT}
        />
      ) : null}
      {hasVersions ? (
        // Keeps the persisted header's version-switcher menu hrefs / active row /
        // trigger label tracking the current page across same-locale SPA
        // navigation (#2553). Registers a document-level AFTER_NAVIGATE_EVENT
        // listener once; idempotent across re-execution.
        <script
          rawHtml={VERSION_SWITCHER_REWIRE_SCRIPT}
        />
      ) : null}
    </header>
  );
}

/** Visually-hidden fallback container so the `<slot name="sidebar" />`
 *  semantic is preserved even when the consumer doesn't pass an
 *  interactive `sidebarToggle` slot. Renders nothing visible — the
 *  legacy template only surfaces this content via the toggle island. */
function SidebarSlotFallback({
  children,
}: {
  children?: Child;
}): Child {
  if (children === undefined || children === null) return null;
  return <span hidden>{children}</span>;
}

function renderNavItem(
  item: HeaderNavItem,
  activeNavPath: string | undefined,
  activeCategory: string | undefined,
  lang: Locale | undefined,
  currentVersion: string | undefined,
  urlHelpers: HeaderUrlHelpers,
  i18n: HeaderI18n,
  icons: CategoryIconLookup | undefined,
): Child {
  // Category matching (the page's resolved big category) is the primary
  // signal; URL-path matching stays as a secondary fallback so items that
  // declare no `categoryMatch`, and pages with no resolved section (home,
  // 404, tag, version), still highlight as they did before.
  const isActive =
    isNavItemActiveByCategory(item, activeCategory) ||
    isNavItemActive(item, activeNavPath);
  const href = urlHelpers.navHref(item.path, lang, currentVersion, item.versioned);
  const label = item.labelKey ? i18n.t(item.labelKey, lang) : item.label;
  const icon = renderHeaderCategoryIcon(icons, item.categoryMatch);

  if (item.children && item.children.length > 0) {
    return (
      <div
        class="group relative shrink-0"
        data-nav-item
        data-nav-item-dropdown
      >
        <a
          href={href}
          aria-current={isActive ? "page" : undefined}
          data-nav-category={item.categoryMatch}
          aria-haspopup="true"
          aria-expanded="false"
          class={[
            "flex items-center gap-x-hsp-xs px-hsp-md py-vsp-2xs text-small font-medium transition-colors duration-0",
            isActive
              ? NAV_TOP_ACTIVE.join(" ")
              : NAV_TOP_INACTIVE.join(" "),
          ].join(" ")}
        >
          {icon}
          {label}
          <svg
            class={[
              "h-[0.5rem] w-[0.5rem] shrink-0",
              isActive ? NAV_CHEVRON_ACTIVE.join(" ") : NAV_CHEVRON_INACTIVE.join(" "),
            ].join(" ")}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            stroke-width="3"
            aria-hidden="true"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M19 9l-7 7-7-7"
            />
          </svg>
        </a>
        <div class="absolute left-0 top-full z-dropdown hidden group-hover:block group-focus-within:block pt-vsp-3xs">
          <div class="min-w-[10rem] border border-muted rounded bg-surface shadow-lg py-vsp-3xs">
            {item.children.map((child) => {
              const childHref = urlHelpers.navHref(child.path, lang, currentVersion, child.versioned);
              const childLabel = child.labelKey
                ? i18n.t(child.labelKey, lang)
                : child.label;
              const childActive =
                isNavItemActiveByCategory(child, activeCategory) ||
                activeNavPath === child.path;
              const childIcon = renderHeaderCategoryIcon(icons, child.categoryMatch);
              return (
                <a
                  href={childHref}
                  data-nav-category={child.categoryMatch}
                  data-active={childActive ? "" : undefined}
                  class={[
                    childIcon ? NAV_MENU_ICON_ROW.join(" ") : "block",
                    "px-hsp-md py-vsp-2xs text-small hover:bg-accent/10 hover:underline focus-visible:underline",
                    childActive ? NAV_CHILD_ACTIVE.join(" ") : NAV_CHILD_INACTIVE.join(" "),
                  ].join(" ")}
                >
                  {childIcon}
                  {childLabel}
                </a>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <a
      href={href}
      aria-current={isActive ? "page" : undefined}
      data-nav-category={item.categoryMatch}
      data-nav-item
      class={[
        "px-hsp-md py-vsp-2xs text-small font-medium transition-colors duration-0 shrink-0",
        ...(icon ? ["inline-flex items-center gap-x-hsp-xs"] : []),
        isActive
          ? NAV_TOP_ACTIVE.join(" ")
          : NAV_TOP_INACTIVE.join(" "),
      ].join(" ")}
    >
      {icon}
      {label}
    </a>
  );
}

/** Decorative 16px icon before a header-nav label; null leaves the label alone. */
function renderHeaderCategoryIcon(
  icons: CategoryIconLookup | undefined,
  slug: string | undefined,
): Child {
  if (!icons || !slug || slug === "!") return null;
  const href = categoryMarkerHref(icons, slug);
  if (!href) return null;
  return (
    <svg width={16} height={16} viewBox="0 0 24 24" fill="none"
      class="shrink-0" aria-hidden="true" focusable="false" data-zd-category-icon={slug}>
      <use href={href} />
    </svg>
  );
}

/**
 * Remove the active `/v/{version}` route prefix from a pathname.
 *
 * Version slugs are a path segment, so `/v/1.0` must not strip a path such as
 * `/v/1.01/...`. The equality branch also keeps the route root normalized to
 * `/` instead of returning an empty string. This helper deliberately lives in
 * `header.tsx`; `nav-active.ts` is copied into the CSP-hash-pinned overflow
 * script and is not part of the SSR-only version normalization seam.
 */
function stripCurrentVersionPrefix(path: string, currentVersion?: string): string {
  if (currentVersion == null || currentVersion === "") return path;

  const prefix = `/v/${currentVersion}`;
  if (path === prefix) return "/";
  if (path.startsWith(`${prefix}/`)) return path.slice(prefix.length);
  return path;
}

type RightItemContext = Omit<HeaderRightComponentProps, "item" | "index">;

function isHeaderIconItem(item: HeaderRightItem): boolean {
  if (item.type === "trigger") return true;
  if (item.type === "link") return item.icon === "github";
  if (item.type !== "component") return false;
  return ["github-link", "theme-toggle", "search"].includes(item.component);
}

/**
 * Shared trigger-button shell for header-right items that dispatch a
 * CustomEvent on click. The legacy template used an inline `onclick`
 * attribute string; we preserve that DOM-level behaviour by spreading via
 * a plain object — Preact's typed JSX rejects a string-valued `onclick`
 * prop, but the renderer forwards the literal attribute through a spread.
 */
function TriggerButton({
  index,
  id,
  ariaLabel,
  event,
  children,
}: {
  index: number;
  id: string;
  ariaLabel: string;
  event: string;
  children: Child;
}): Child {
  const inlineOnclick: Record<string, string> = {
    onclick: `window.dispatchEvent(new CustomEvent('${event}'))`,
  };
  return (
    <button
      key={`right-${index}`}
      id={id}
      type="button"
      class="flex h-[40px] w-[40px] shrink-0 items-center justify-center text-muted transition-colors duration-0 hover:text-fg focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2"
      aria-label={ariaLabel}
      {...inlineOnclick}
    >
      {children}
    </button>
  );
}

/**
 * Shared wrapper div for header-right component slots. Pass `className`
 * to apply Tailwind classes; omit it entirely (or pass `undefined`) for
 * the plain `<div>` variant (search slot has no extra class).
 */
function SlotWrapper({
  index,
  className,
  children,
}: {
  index: number;
  className?: string;
  children: Child;
}): Child {
  return (
    <div key={`right-${index}`} class={className}>
      {children}
    </div>
  );
}

type RightItemHandler = (
  item: HeaderRightItem,
  index: number,
  ctx: RightItemContext,
) => Child;

// Dispatch table keyed by `${type}:${trigger|component}`, or just `type`
// for link/html items that carry no sub-type discriminant.
const BUILTIN_COMPONENT_NAMES = [
  "theme-toggle",
  "language-switcher",
  "version-switcher",
  "github-link",
  "search",
] as const;

const BASE_RIGHT_ITEM_DISPATCH: Readonly<Record<string, RightItemHandler>> = {
  "trigger:design-token-panel": (_item, index) => (
    <TriggerButton
      index={index}
      id="design-token-trigger"
      ariaLabel="Toggle design token panel"
      event="toggle-design-token-panel"
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <circle cx="13.5" cy="6.5" r="2.5" />
        <circle cx="17.5" cy="10.5" r="2.5" />
        <circle cx="8.5" cy="7.5" r="2.5" />
        <circle cx="6.5" cy="12.5" r="2.5" />
        <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z" />
      </svg>
    </TriggerButton>
  ),

  "trigger:ai-chat": (_item, index) => (
    <TriggerButton
      index={index}
      id="ai-chat-trigger"
      ariaLabel="Open AI assistant"
      event="toggle-ai-chat"
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M9.5 2.5Q10.5 11.5 18 13Q10.5 14.5 9.5 23.5Q8.5 14.5 1 13Q8.5 11.5 9.5 2.5Z" />
        <path d="M19 0.5Q19.5 4 23.5 5Q19.5 6 19 9.5Q18.5 6 14.5 5Q18.5 4 19 0.5Z" />
      </svg>
    </TriggerButton>
  ),

  "component:version-switcher": (_item, index, ctx) => (
    <SlotWrapper index={index} className="hidden lg:block">
      {ctx.versionSwitcher}
    </SlotWrapper>
  ),

  "component:github-link": (_item, index, ctx) => {
    if (!ctx.githubRepoUrl) return null;
    return (
      <a
        key={`right-${index}`}
        href={ctx.githubRepoUrl}
        target="_blank"
        rel="noopener noreferrer"
        class="flex h-[40px] w-[40px] shrink-0 items-center justify-center text-muted transition-colors duration-0 hover:text-fg focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2"
        aria-label={ctx.githubLabel}
        title={ctx.githubLabel}
      >
        <span class="sr-only">{ctx.githubLabel}</span>
        <GitHubIcon />
      </a>
    );
  },

  "component:theme-toggle": (_item, index, ctx) => {
    // Mirrors the legacy template's two-gate behaviour: the
    // `filterHeaderRightItems` caller drops this item entirely when
    // color-mode is off, but the renderer still cross-checks the host
    // flag so an inconsistent caller (item present + colorMode off)
    // stays a no-op instead of emitting an empty island slot.
    if (!ctx.colorModeEnabled) return null;
    return (
      <SlotWrapper index={index} className="hidden lg:flex items-center">
        {ctx.themeToggle}
      </SlotWrapper>
    );
  },

  "component:language-switcher": (_item, index, ctx) => {
    // Same two-gate shape as theme-toggle above. The legacy template
    // gated on `lang && locales.length > 1`; the host signals the
    // multi-locale half via `hasLocales`, and the `lang` half is still
    // checked here so single-locale renders (where `lang` is undefined)
    // emit nothing.
    if (!(ctx.lang && ctx.hasLocales)) return null;
    return (
      <SlotWrapper index={index} className="hidden lg:flex items-center">
        {ctx.languageSwitcher}
      </SlotWrapper>
    );
  },

  "component:search": (_item, index, ctx) => (
    <SlotWrapper index={index}>{ctx.search}</SlotWrapper>
  ),

  link: (item, index) => {
    if (item.type !== "link") return null;
    const label = item.label ?? item.ariaLabel;
    const isExternal = /^https?:\/\//.test(item.href);
    return (
      <a
        key={`right-${index}`}
        href={item.href}
        target={isExternal ? "_blank" : undefined}
        rel={isExternal ? "noopener noreferrer" : undefined}
        class={item.icon === "github"
          ? "flex h-[40px] w-[40px] shrink-0 items-center justify-center text-muted transition-colors hover:text-fg focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2"
          : "flex items-center justify-center text-muted transition-colors hover:text-fg"}
        aria-label={item.ariaLabel}
        title={label}
      >
        {item.icon === "github" ? (
          <>
            {label && <span class="sr-only">{label}</span>}
            <GitHubIcon />
          </>
        ) : (
          label
        )}
      </a>
    );
  },

  html: (item, index) => {
    if (item.type !== "html") return null;
    return (
      <span
        key={`right-${index}`}
        // Mirrors `<Fragment set:html={item.html} />` from the Astro
        // template — the legacy code already trusts this string, and
        // this port preserves that contract.
        rawHtml={item.html}
      />
    );
  },
};

/**
 * Compose the immutable package dispatch table with host-callable component
 * entries. Built-ins are reserved: a host collision is almost certainly a
 * typo or an attempted override, so reject it rather than silently changing
 * package markup. Runtime callable checks keep JavaScript/untyped consumers on
 * the same contract as TypeScript callers.
 */
function createRightItemDispatch(
  hostRegistry: HeaderRightComponentRegistry | undefined,
): ReadonlyMap<string, RightItemHandler> {
  const dispatch = new Map<string, RightItemHandler>(
    Object.entries(BASE_RIGHT_ITEM_DISPATCH),
  );
  if (hostRegistry === undefined) return dispatch;

  for (const [name, component] of Object.entries(hostRegistry)) {
    if (BUILTIN_COMPONENT_NAMES.includes(name as typeof BUILTIN_COMPONENT_NAMES[number])) {
      throw new Error(
        `[zudo-doc] Duplicate header-right component name "${name}" at ` +
          `chromeBindings.headerRightComponents[${JSON.stringify(name)}]: built-in names are reserved and ` +
          `cannot be shadowed. Remove this registry entry or choose a project-owned name.`,
      );
    }
    if (typeof component !== "function") {
      throw new TypeError(
        `[zudo-doc] Invalid header-right component "${name}" at ` +
          `chromeBindings.headerRightComponents[${JSON.stringify(name)}]: expected a callable renderer.`,
      );
    }

    dispatch.set(`component:${name}`, (item, index, ctx) => {
      if (item.type !== "component") return null;
      const CustomComponent = component;
      return (
        <SlotWrapper index={index}>
          <CustomComponent item={item} index={index} {...ctx} />
        </SlotWrapper>
      );
    });
  }

  return dispatch;
}

function renderRightItem(
  item: HeaderRightItem,
  index: number,
  ctx: RightItemContext,
  dispatch: ReadonlyMap<string, RightItemHandler>,
): Child {
  const key =
    item.type === "trigger"
      ? `trigger:${item.trigger}`
      : item.type === "component"
        ? `component:${item.component}`
        : item.type;
  const handler = dispatch.get(key);
  if (handler) return handler(item, index, ctx);

  if (item.type === "component") {
    throw new Error(
      `[zudo-doc] Unknown header-right component "${item.component}" at ` +
        `Header.headerRightItems[${index}].component. Register a callable renderer as ` +
        `chromeBindings.headerRightComponents["${item.component}"] through ` +
        `settings.chromeBindingsModule, or use a built-in name: ` +
        `${BUILTIN_COMPONENT_NAMES.join(", ")}.`,
    );
  }

  return null;
}

/**
 * Serialize a URL as a quoted CSS `url()` token so paths with whitespace,
 * parentheses or quotes survive inside the custom property. Kept local to
 * this module because the header is ejectable (see `eject/index.ts`).
 */
function cssUrl(url: string): string {
  return `url("${url.replace(/[\\"]/g, "\\$&").replace(/[\n\r\f]/g, "\\a ")}")`;
}
