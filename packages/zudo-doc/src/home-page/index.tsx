/** @jsxRuntime automatic */
// home-page — factory for the shared home-page body (epic #2499, S3 #2502).
//
// `/` is never injected by the routes plugin (zfb rejects `/`; upstream
// Takazudo/zudo-front-builder#1227) and re-exporting compiled routes from
// host pages hits the node_modules virtual-module gap on published installs.
// So the home body ships as an ordinary factory both the package routes
// (`routes/index.tsx` / `routes/locale-index.tsx`) AND host pages can call.
//
// Body = today's home structure lifted from `routes/index.tsx`: hero (logo
// mask block, `<h1>` siteName, description, overview + GitHub links row), an
// optional prepared Markdown introduction, the sitemap heading and
// `SiteTreeNav` idle Island, and the docTags section. The GitHub link is
// upgraded to the RICHER showcase version (`pages/index.tsx`) — inline SVG
// icon instead of plain text — a reviewed, intentional diff for the package
// routes' output (see the module doc above this factory in the epic issue).
//
// Data inputs (nav tree, category order, tag count) differ slightly between
// the default-locale and locale-prefixed routes — that data-prep sequence now
// lives in the sibling `./prepare-home-data.js` factory (`prepareHomeData`,
// #2519) and is handed to `HomePageView` as PREPARED PROPS by every adapter;
// this factory only derives the locale-URL prefix (shared logic — `/` for the
// default locale, `/{locale}` otherwise) from `ctx`. `prepareHomeData` is
// implemented in its own file so the view-factory FILE carries no `node:fs`
// edge (importing `createHomePageView` from this module by path does not pull
// in sidebar-tree's `loadCategoryMeta`). The barrel re-export below DOES add
// that static edge for anyone importing through the barrel — acceptable because
// this barrel is a server-side-only entry and `loadCategoryMeta` degrades
// gracefully under zfb's SSG runtime `node:fs` stub.
//
// NOT an eject target — no `ejectable-snapshot` registration.

import { projectCategoryIcons } from "../category-icons/index.js";
import type { Child, Description } from "@takazudo/zfb/zudo-react";
import type { JSX } from "@takazudo/zfb/zudo-react/jsx-runtime";
import { Island } from "@takazudo/zfb";
import { codeBlockLabels } from "../code-syntax/labels.js";
import { HomeHero, homeAssetHref } from "../home-hero/index.js";
import { DocLayoutWithDefaults } from "../doclayout/index.js";
import { CompactProse, HOME_SECTION_HEADING_CLASS, resolveHomeIntro } from "../home-intro/index.js";
import { SiteTreeNav } from "../site-tree-nav-island/index.js";
import { TagNav } from "../nav-indexing/tag-nav.js";
import type { TagItem } from "../nav-indexing/types.js";
import { CategoryLinkIcon } from "../tree-nav-shared/index.js";
import type { SidebarNavNode } from "../sidebar/types.js";
import type { DocNavNode } from "../doc-page-props/index.js";
import type { ChromeContext } from "../factory-context/index.js";
import type { HomeSection, Settings } from "../settings.js";
import { WideSectionHeading } from "../content/wide-section-heading.js";
import { DocCardGrid } from "../nav-indexing/doc-card-grid.js";
import {
  reportDocCardDiagnostics,
  resolveDocCards,
  type DocCardSourceDoc,
} from "../doc-card-nav/index.js";
import { resolveSiteTreeNavCountLabels } from "../site-tree-nav/index.js";
import { getNoteTrayItems } from "../note-tray-model/index.js";
import { createHeadWithDefaults } from "../head-with-defaults/index.js";
import { resolveThemePackSsrSlug } from "../theme/theme-pack-provider.js";
import {
  deriveCategoryListDeps,
  deriveComposeMetaTitle,
  deriveBodyEndIslands,
  deriveDateFormats,
} from "../chrome/derive.js";
import { createCategoryListRenderer } from "../category-list/index.js";
import { derivePrimaryChromeSlots } from "../chrome/primary-slots.js";
import { assertChromeContext } from "../chrome/assert-chrome-context.js";

export { prepareHomeData } from "./prepare-home-data.js";
export type { PrepareHomeDataOptions, HomeData } from "./prepare-home-data.js";

/** Sitemap / Tags heading — same look as the compact intro h2 (#4194). */
function HomeSectionHeading({ children }: { children: Child }) {
  return <h2 class={`${HOME_SECTION_HEADING_CLASS} mb-vsp-md`}>{children}</h2>;
}

/** Small "double-chevron + label" link shared by the secondary category row
 *  and the "See all tags" / legacy "All Tags" links (epic #4235). */
function HomeMetaLink({ href, children }: { href: string; children: Child }) {
  return (
    <a
      href={href}
      class="group inline-flex items-center gap-hsp-xs text-small text-fg hover:text-accent hover:underline focus-visible:text-accent focus-visible:underline"
    >
      <CategoryLinkIcon class="w-icon-sm text-muted group-hover:text-accent group-focus-visible:text-accent" />
      <span>{children}</span>
    </a>
  );
}

/**
 * Top-level `tree` nodes listed in `siteTreeNavSecondary`, in the setting's
 * order. Unknown, duplicate, and ignored slugs are skipped; a node without an
 * `href` (a category with no page of its own) is left in the grid.
 */
function selectSecondaryNodes(
  tree: DocNavNode[],
  secondary: string[],
  categoryIgnore: string[],
): Array<DocNavNode & { href: string }> {
  const moved: Array<DocNavNode & { href: string }> = [];
  const seen = new Set<string>(categoryIgnore);
  for (const slug of secondary) {
    if (seen.has(slug)) continue;
    seen.add(slug);
    const node = tree.find((n) => n.slug === slug);
    if (!node) continue;
    if (!node.href) {
      if (typeof process !== "undefined" && process.env?.NODE_ENV !== "production") {
        console.warn(
          `[zudo-doc] siteTreeNavSecondary: category "${slug}" has no page (href) — left in the grid`,
        );
      }
      continue;
    }
    moved.push(node as DocNavNode & { href: string });
  }
  return moved;
}

/** Section heading/description for `locale`: per-locale override, then the entry's own text. */
function sectionText(
  section: HomeSection,
  locale: string,
  field: "heading" | "description",
): string | undefined;
function sectionText(
  section: Extract<HomeSection, { type: "category-list" }>,
  locale: string,
  field: "archiveLabel",
): string | undefined;
function sectionText(
  section: HomeSection,
  locale: string,
  field: "heading" | "description" | "archiveLabel",
): string | undefined {
  const own = (section as unknown as Record<string, unknown>)[field] as string | undefined;
  const localized = (section.locales?.[locale] as Record<string, string | undefined> | undefined)?.[field];
  for (const value of [localized, own]) {
    if (value?.trim()) return value;
  }
  return undefined;
}

/**
 * Turn each top-level category's raw `cover` frontmatter path into a
 * base-prefixed `coverHref` for the home grid card. Nodes without a cover are
 * returned as-is, so a site without covers serializes the same island props.
 */
function hasCover(nodes: SidebarNavNode[]): boolean {
  return nodes.some((node) => node.cover !== undefined || hasCover(node.children));
}

function withoutCovers(node: SidebarNavNode): SidebarNavNode {
  const { cover: _cover, ...rest } = node;
  return { ...rest, children: node.children.map(withoutCovers) };
}

function withCoverHrefs(tree: SidebarNavNode[], base: string | undefined): SidebarNavNode[] {
  if (!hasCover(tree)) return tree;
  return tree.map((node) => {
    const stripped = withoutCovers(node);
    return node.cover === undefined
      ? stripped
      : { ...stripped, coverHref: homeAssetHref(base, node.cover) };
  });
}

/** Props for the `HomePageView` component built by {@link createHomePageView}. */
export interface HomePageViewProps {
  /** Active locale — drives hero copy, link locale-prefixing, and the
   *  `hostBindings.homeExtras({ locale })` call when `extras` is absent. */
  locale: string;
  /**
   * Extra content rendered INLINE at the end of the links row, `/`-separated
   * from whatever precedes it (the primary link and/or the GitHub link). A
   * VALUE (already-rendered children) — the host-PAGE path. Takes precedence
   * over `ctx.hostBindings.homeExtras` when both are present.
   *
   * This value-vs-renderer asymmetry (prop = value, `hostBindings.homeExtras`
   * = renderer) is INTENTIONAL, not an oversight to "unify": a host page
   * already has its JSX in hand (a value), while the injected/bindings path
   * only has a locale string at render time and must derive its own content
   * from it (a renderer). Resolved as `extras ?? hostBindings.homeExtras?.({
   * locale })`.
   */
  extras?: Child;
  /**
   * Overrides the default first hero link, which is otherwise
   * `settings.headerNav[0]` + `t("nav.overview", locale)`. `path` is
   * locale-relative (the view prefixes it with the locale-URL prefix and
   * resolves it through `withBase`, same as the default); `labelKey`
   * resolves through `t(labelKey, locale)`.
   */
  heroLink?: { path: string; labelKey: string };
  /** Prepared nav tree for the `SiteTreeNav` grid (already grouped via
   *  `groupSatelliteNodes` by the caller — the two routes group their own
   *  locale-specific tree before handing it here). */
  categoryIcons?: import("../category-icons/index.js").CategoryIconLookup;
  tree: DocNavNode[];
  /** Ordered category prefixes, passed through to `SiteTreeNav`. */
  categoryOrder: string[];
  /** Exact full category slugs at any depth that should start collapsed in `SiteTreeNav`. Overrides `settings.siteTreeNavInitiallyCollapsed`, including when `[]`. */
  initiallyCollapsedCategorySlugs?: string[];
  /** Unique tag count for the current locale — gates the "Tags" section
   *  together with `settings.docTags`. Part of the documented public
   *  `@takazudo/zudo-doc/home-page` props shape (kept for back-compat). */
  tagCount: number;
  /**
   * Alphabetically-sorted tag list (tag + doc count + pre-resolved href) for
   * the current locale. When provided (and non-empty) the section renders the
   * tag chips (first {@link HomePageViewProps.tagLimit}) plus a "see all tags"
   * nav. When omitted — legacy callers that pass only `tagCount` — the section
   * falls back to the pre-#3027 single "All Tags" link, so existing
   * `@takazudo/zudo-doc/home-page` consumers are not broken.
   */
  tags?: TagItem[];
  /**
   * Max number of tag chips rendered in the home "Tags" section before a "…"
   * overflow indicator is shown. The full set stays reachable via the
   * "see all tags" link. @default 30
   */
  tagLimit?: number;
  /**
   * Opt the home page into the **wide** content layout (full-viewport
   * category grid instead of the standard capped reading column). Threaded to
   * the underlying `DocLayoutWithDefaults` as `contentWide`. Defaults to
   * `false` so downstream projects keep the narrower grid unless they opt in;
   * this showcase passes `wide` from `pages/index.tsx`.
   */
  wide?: boolean;
}

/**
 * Create a `HomePageView` component from the unified {@link ChromeContext}
 * (epic Collapse Wiring Shells #2420-style factory shape, adopted for the
 * home page in #2502).
 *
 * Reads `settings`/`t`/`withBase`/`defaultLocale` off the context, derives
 * `composeMetaTitle` + Head/Header/Footer/BodyEndIslands chrome from the SAME
 * context (so the injected package-routes path and a host-bound context both
 * render byte-identically), and computes the locale-URL prefix (`""` for the
 * default locale, `/{locale}` otherwise) shared by the overview link, the
 * header `currentPath`, and the "all tags" link — reproducing the exact
 * per-route path construction `routes/index.tsx` / `routes/locale-index.tsx`
 * did inline before this extraction.
 */
export function createHomePageView<S extends Settings = Settings>(
  ctx: ChromeContext<S>,
): (props: HomePageViewProps) => JSX.Element {
  assertChromeContext(ctx, "createHomePageView");
  const settings = ctx.settings;
  const dateFormatsFor = deriveDateFormats(ctx);
  const categoryIgnore = settings.siteTreeNavIgnore ?? [];
  const secondary = settings.siteTreeNavSecondary ?? [];
  const t = ctx.t;
  const withBase = ctx.withBase;
  const defaultLocale = ctx.defaultLocale;
  const composeMetaTitle = deriveComposeMetaTitle(ctx);
  const HeadWithDefaults = createHeadWithDefaults(ctx);
  const { Header: HeaderWithDefaults, Footer: FooterWithDefaults } =
    derivePrimaryChromeSlots(ctx);
  const BodyEndIslands = deriveBodyEndIslands(ctx);
  const categoryLists = createCategoryListRenderer(deriveCategoryListDeps(ctx));
  const homeExtras = ctx.hostBindings.homeExtras;
  const homeIntros = ctx.homeIntros;
  // SSR `data-theme-pack` html attribute (ADR theme-packs.md Decision 3, #2822).
  const dataThemePack = resolveThemePackSsrSlug(
    ctx.themePackRegistry,
    ctx.settings as { themePack?: string },
  );

  /** Absolute `hreflang` alternates shared by every locale home; none without siteUrl. */
  function homeLocaleAlternates(): Array<{ hreflang: string; href: string }> | undefined {
    const alternates = ctx.getHomeLocaleAlternates().flatMap(({ hreflang, url }) => {
      const href = ctx.absoluteUrl(url);
      return href === undefined ? [] : [{ hreflang, href }];
    });
    return alternates.length > 0 ? alternates : undefined;
  }

  /** Site index: hero + `SiteTreeNav` grid + optional tag-count section. */
  function HomePageView({
    categoryIcons,
    locale,
    extras,
    heroLink,
    tree,
    categoryOrder,
    initiallyCollapsedCategorySlugs,
    tagCount,
    tags,
    tagLimit = 30,
    wide,
  }: HomePageViewProps): JSX.Element {
    const prefix = locale === defaultLocale ? "" : `/${locale}`;
    // The URL route-enumerators emits as this page's sitemap <loc>.
    const homePath = withBase(prefix === "" ? "/" : prefix);
    const effectiveInitiallyCollapsedCategorySlugs =
      initiallyCollapsedCategorySlugs ?? settings.siteTreeNavInitiallyCollapsed;
    // Same resolution the hero paragraph below reads (locale override falls
    // back to the site-wide description), normalized so an empty/whitespace
    // value doesn't emit `content=""` — `OgTags` and `DocLayout` only check
    // `!== undefined` (#4200, mirrors doc-page-shell/index.tsx ~L340/343).
    const rawDescription = settings.locales[locale]?.description ?? settings.siteDescription;
    const description = rawDescription?.trim() ? rawDescription : undefined;
    const ctaNav = settings.headerNav[0] ?? null;
    const primary = heroLink
      ? { href: withBase(`${prefix}${heroLink.path}`), label: t(heroLink.labelKey, locale) }
      : ctaNav
        ? { href: withBase(`${prefix}${ctaNav.path}`), label: t("nav.overview", locale) }
        : null;
    // `"auto"` (default) = generated deterministic SVG seeded by siteName;
    // a path string = theme-adaptive CSS-mask of that asset; `false` = no
    // logo block. `"auto"` is what makes a fresh scaffold's hero render
    // something without shipping any `/img/logo.svg`.
    const logoSetting = settings.logo ?? "auto";
    // `home.image` (validated at config resolution) replaces the logo in the
    // hero box only; `logo` keeps its meaning everywhere else.
    const homeImage = settings.home?.image;
    const resolvedExtras = extras ?? homeExtras?.({ locale });
    const intro = homeIntros?.[locale] ?? null;
    const hasIntro = Boolean(intro?.nodes.length);
    const sitemapHeading = resolveHomeIntro(
      settings,
      locale,
      t("home.sitemapHeading", locale),
    ).sitemapHeading;
    // `false`/`true`/`null`/`undefined` all render nothing in zudo-react (a
    // caller may pass a conditional like `extras={cond && <Link />}`), so
    // exclude them here — otherwise a "/" separator would render for content
    // that never actually appears in the row.
    const hasExtras = resolvedExtras != null && typeof resolvedExtras !== "boolean";
    const movedNodes = selectSecondaryNodes(tree, secondary, categoryIgnore);
    // Row items rendered `/`-separated — building an explicit list (instead
    // of each item hard-coding its own trailing/leading separator) is what
    // keeps the separator count correct regardless of which combination of
    // primary/GitHub/extras is present.
    const rowItems: Child[] = [];
    if (primary) {
      rowItems.push(
        <a href={primary.href} class="text-fg underline hover:text-accent">
          {primary.label}
        </a>,
      );
    }
    if (settings.githubUrl) {
      rowItems.push(
        <a
          href={settings.githubUrl as string}
          class="inline-flex items-center gap-[0.3em] text-fg underline hover:text-accent"
          target="_blank"
          rel="noopener noreferrer"
        >
          <svg viewBox="0 0 16 16" aria-hidden="true" class="w-[1em] h-[1em] shrink-0">
            <path
              fill="currentColor"
              d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"
            />
          </svg>
          GitHub
        </a>,
      );
    }
    if (hasExtras) {
      rowItems.push(resolvedExtras as Child);
    }

    // `home.sections` (validated at config resolution) replaces the legacy
    // sitemap block below with independent heading + navigation components.
    // The page owns widths and gaps; the components own their appearance.
    const homeSections = settings.home?.sections;
    const ignoredRoots = new Set([...categoryIgnore, ...movedNodes.map((n) => n.slug)]);
    // Mirrors the island's own root filter (ignored roots, empty note trays).
    const visibleRoots = (tree as unknown as SidebarNavNode[]).filter(
      (n) =>
        !ignoredRoots.has(n.slug) &&
        (n.shape !== "note-tray" || getNoteTrayItems(n).length > 0),
    );
    const treeRootCount = visibleRoots.length;
    const icons = projectCategoryIcons(categoryIcons, visibleRoots);

    const siteTreeIsland = (variant: "default" | "described") => {
      const countLabels =
        variant === "described" ? resolveSiteTreeNavCountLabels(t, locale) : undefined;
      return Island({
        when: "idle",
        children: (
          <SiteTreeNav
            {...(icons ? { categoryIcons: icons } : {})}
            tree={withCoverHrefs(tree as unknown as SidebarNavNode[], settings.base)}
            categoryOrder={categoryOrder}
            categoryIgnore={[...ignoredRoots]}
            {...(effectiveInitiallyCollapsedCategorySlugs !== undefined
              ? { initiallyCollapsedCategorySlugs: effectiveInitiallyCollapsedCategorySlugs }
              : {})}
            {...(variant === "described" ? { variant } : {})}
            {...(countLabels ? { countLabels } : {})}
            locale={locale}
            updatedLabel={t("doc.updated", locale)}
            dateFormats={dateFormatsFor(locale)}
          />
        ),
      }) as unknown as Description;
    };

    const secondaryRow = movedNodes.length > 0 && (
      <nav
        aria-label={t("home.secondaryNav", locale)}
        data-home-secondary-nav
        class="flex flex-wrap items-center gap-x-hsp-xl gap-y-vsp-xs"
      >
        {movedNodes.map((n) => (
          <HomeMetaLink key={n.slug} href={n.href}>
            {n.label}
          </HomeMetaLink>
        ))}
      </nav>
    );

    function renderSiteTreeSection(section: Extract<HomeSection, { type: "site-tree" }>) {
      const variant = section.variant ?? "default";
      const headingId = "zd-home-site-tree-heading";
      const sectionDescription = sectionText(section, locale, "description");
      // A single category reads as one 80rem block (and may split into summary
      // + tree columns); several categories use the whole band.
      const capped = treeRootCount === 1;
      return (
        <section
          data-zd-home-sitemap
          data-zd-home-section="site-tree"
          aria-labelledby={headingId}
          class={`flex w-full min-w-0 flex-col gap-vsp-md${capped ? " mx-auto max-w-[80rem]" : ""}`}
        >
          <WideSectionHeading id={headingId}>
            {sectionText(section, locale, "heading") ?? sitemapHeading}
          </WideSectionHeading>
          {sectionDescription && <p class="text-muted">{sectionDescription}</p>}
          {siteTreeIsland(variant)}
          {secondaryRow}
        </section>
      );
    }

    function renderDocCardsSection(section: Extract<HomeSection, { type: "doc-cards" }>) {
      const { items, diagnostics } = resolveDocCards(section.docs, {
        docs: ctx.resolveNavSource(locale, undefined, {
          applyDefaultLocaleOnlyFilter: true,
          keepUnlisted: true,
        }).navDocs as unknown as DocCardSourceDoc[],
        locale,
        toRouteSlug: ctx.toRouteSlug,
        docsUrl: (slug, loc) => ctx.docsUrl(slug, loc),
      });
      reportDocCardDiagnostics(diagnostics, "home.sections doc-cards");
      // No resolvable document → no heading, no empty section.
      if (items.length === 0) return null;
      const headingId = "zd-home-doc-cards-heading";
      const sectionDescription = sectionText(section, locale, "description");
      return (
        <section
          data-zd-home-section="doc-cards"
          aria-labelledby={headingId}
          class="mx-auto flex w-full min-w-0 max-w-[80rem] flex-col gap-vsp-md"
        >
          <WideSectionHeading id={headingId}>
            {sectionText(section, locale, "heading") ?? t("home.selectedDocsHeading", locale)}
          </WideSectionHeading>
          {sectionDescription && <p class="text-muted">{sectionDescription}</p>}
          <DocCardGrid items={items} ariaLabel={t("home.selectedDocsNav", locale)} layout="auto" />
        </section>
      );
    }

    function renderCategoryListSection(
      section: Extract<HomeSection, { type: "category-list" }>,
      index: number,
    ) {
      const where = `home.sections[${index}]`;
      const { type: _type, heading: _heading, description: _description, locales: _locales, ...options } = section;
      const archiveLabel = sectionText(section, locale, "archiveLabel");
      const listOptions = { ...options, ...(archiveLabel !== undefined ? { archiveLabel } : {}) };
      const context = { lang: locale, where };
      const resolution = categoryLists.resolve(listOptions, context);
      // A valid but empty category (or one absent from this locale) renders no
      // section at all: no heading, description, count or archive link.
      if (resolution.status !== "ok" || resolution.items.length === 0) return null;
      // Section index keeps ids unique even when two sections share a category.
      const headingId = `zd-home-category-list-${index}-heading`;
      const sectionDescription = sectionText(section, locale, "description");
      return (
        <section
          data-zd-home-section="category-list"
          data-zd-home-category={resolution.category.slug}
          aria-labelledby={headingId}
          class="mx-auto flex w-full min-w-0 max-w-[80rem] flex-col gap-vsp-md"
        >
          <WideSectionHeading id={headingId}>
            {sectionText(section, locale, "heading") ?? resolution.category.label}
          </WideSectionHeading>
          {sectionDescription && <p class="text-muted">{sectionDescription}</p>}
          {categoryLists.render(listOptions, context, resolution, 3)}
        </section>
      );
    }

    return (
      <DocLayoutWithDefaults
        title={composeMetaTitle(settings.siteName)}
        description={settings.metaTags.description ? description : undefined}
        head={
          <HeadWithDefaults
            title={settings.siteName}
            description={description}
            canonical={ctx.absoluteUrl(homePath)}
            localeAlternates={homeLocaleAlternates()}
            locale={locale}
          />
        }
        codeBlockLabels={codeBlockLabels(t, locale)}
        lang={locale}
        dataThemePack={dataThemePack}
        noindex={settings.noindex}
        hideSidebar={true}
        hideToc={true}
        contentWide={wide}
        sidebarOverride={<></>}
        headerOverride={<HeaderWithDefaults lang={locale} currentPath={withBase(`${prefix}/`)} />}
        footerOverride={<FooterWithDefaults lang={locale} />}
        bodyEndComponents={<BodyEndIslands basePath={settings.base ?? "/"} />}
        enableClientRouter={settings.dynamicPageTransition}
        clientRouterFallback={settings.clientRouterFallback}
      >
        <HomeHero
          siteName={settings.siteName}
          description={rawDescription}
          logo={logoSetting}
          image={homeImage}
          imageLayout={settings.home?.imageLayout}
          base={settings.base}
          links={rowItems}
          logoHref={withBase}
        />

        {hasIntro && (
          <>
            <hr class="zd-home-rule" data-home-rule="upper" />
            <div data-zd-home-intro>
              <div class="zd-home-inner">
                <CompactProse intro={intro} t={t} locale={locale} />
              </div>
            </div>
          </>
        )}

        {homeSections === undefined ? (
          <>
          <hr class="zd-home-rule" data-home-rule="lower" />

          <section data-zd-home-sitemap>
            <HomeSectionHeading>{sitemapHeading}</HomeSectionHeading>

            {siteTreeIsland("default")}

            {movedNodes.length > 0 && (
              <nav
                aria-label={t("home.secondaryNav", locale)}
                data-home-secondary-nav
                class="mt-vsp-md flex flex-wrap items-center gap-x-hsp-xl gap-y-vsp-xs"
              >
                {movedNodes.map((n) => (
                  <HomeMetaLink key={n.slug} href={n.href}>
                    {n.label}
                  </HomeMetaLink>
                ))}
              </nav>
            )}
          </section>
          </>
        ) : (
          <div data-zd-home-sections class="mt-vsp-2xl flex flex-col gap-vsp-2xl">
            {homeSections.map((section, index) =>
              section.type === "doc-cards"
                ? renderDocCardsSection(section)
                : section.type === "category-list"
                  ? renderCategoryListSection(section, index)
                  : renderSiteTreeSection(section),
            )}
          </div>
        )}

        {settings.docTags && tagCount > 0 && (
          <>
            {/* The Tags section gets the same divider the sitemap section has,
                so every home h2 sits below a `.zd-home-rule` (#4194). */}
            <hr class="zd-home-rule" data-home-rule="tags" />
            <section data-zd-home-tags>
              {tags && tags.length > 0 ? (
                <>
                  <HomeSectionHeading>{t("doc.tags", locale)}</HomeSectionHeading>
                  <TagNav
                    variant="all"
                    tags={tags.slice(0, tagLimit)}
                    labels={{
                      tags: t("doc.tags", locale),
                      taggedWith: t("doc.taggedWith", locale),
                    }}
                  />
                  {tags.length > tagLimit && (
                    <div class="mt-vsp-sm text-title text-muted" aria-hidden="true">
                      …
                    </div>
                  )}
                  <div class="mt-vsp-md">
                    <HomeMetaLink href={withBase(`${prefix}/docs/tags`)}>
                      {t("doc.seeAllTags", locale)}
                    </HomeMetaLink>
                  </div>
                </>
              ) : (
                // Legacy fallback: caller passed only `tagCount` (no tag list) —
                // reproduce the pre-#3027 single "All Tags" link so existing
                // `@takazudo/zudo-doc/home-page` consumers are unaffected.
                <>
                  <HomeSectionHeading>{t("doc.allTags", locale)}</HomeSectionHeading>
                  <HomeMetaLink href={withBase(`${prefix}/docs/tags`)}>
                    {t("doc.allTags", locale)}
                  </HomeMetaLink>
                </>
              )}
            </section>
          </>
        )}
      </DocLayoutWithDefaults>
    );
  }

  return HomePageView;
}
