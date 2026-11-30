/** @jsxRuntime automatic */
/**
 * Unit tests for `createHomePageView` (epic #2499, S3 #2502).
 *
 * Covers:
 *  1. Hero markup: logo mask block, `<h1>` siteName, description, overview
 *     link, and the GitHub link rendering the RICHER showcase SVG icon
 *     (instead of the old package plain-text link).
 *  2. `SiteTreeNav` still renders through the real `Island(when: "idle")`
 *     wrapper — same marker as before the extraction.
 *  3. `docTags` + `tagCount` gate the tags section; a provided `tags` list
 *     renders chips + see-all nav (with a `tagLimit` overflow indicator),
 *     while omitting `tags` falls back to the legacy single "All Tags" link.
 *  4. The `homeExtras` seam: `extras` prop wins over
 *     `ctx.hostBindings.homeExtras`; the renderer receives `{ locale }`; the
 *     resolved result renders inside the hero text column, after the links
 *     row `<div>`.
 *  5. Locale-URL prefixing (default locale vs. non-default) for the overview
 *     link, header `currentPath`, and the "see all tags" link — mirrors what
 *     `routes/index.tsx` / `routes/locale-index.tsx` computed inline before
 *     this extraction.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderSsr as render } from "../../__tests__/helpers/zudo-react.js";
import type { Child } from "@takazudo/zfb/zudo-react";
import { createHomePageView } from "../index.js";
import type { HomePageViewProps } from "../index.js";
import type { DocNavNode } from "../../doc-page-props/index.js";
import type { ChromeContext } from "../../factory-context/index.js";
import { makeFakeChromeContext } from "../../__tests__/fixtures/fake-chrome-context.js";
import type { PreparedHomeIntro } from "../../home-intro/types.js";

const { layoutProps, headProps, islandProps, introProps } = vi.hoisted(() => ({
  layoutProps: [] as Array<Record<string, unknown>>,
  headProps: [] as Array<Record<string, unknown>>,
  islandProps: [] as Array<Record<string, unknown>>,
  introProps: [] as Array<Record<string, unknown>>,
}));

// Isolate the home body factory from shared shell rendering (#4458), scanner-
// assigned island identity, and the concurrently ported HomeIntro/CompactProse
// body (#4457). These tests pin the props crossing those owned seams.
vi.mock("../../doclayout/index.js", () => ({
  DocLayoutWithDefaults: (props: Record<string, unknown>) => {
    layoutProps.push(props);
    return [props.head as Child, props.children as Child];
  },
}));
vi.mock("../../head-with-defaults/index.js", () => ({
  createHeadWithDefaults: () => (props: Record<string, unknown>) => {
    headProps.push(props);
    return null;
  },
}));
vi.mock("../../auto-logo/index.js", () => ({
  AutoLogo: ({ class: className, seed }: { class?: string; seed: string }) => (
    <svg class={className} data-auto-logo={seed} aria-hidden="true" />
  ),
}));
vi.mock("@takazudo/zfb", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@takazudo/zfb")>();
  return {
    ...actual,
    Island: (props: Record<string, unknown>) => {
      islandProps.push(props);
      return <div data-zd-test-home-island data-when={props.when as string} />;
    },
  };
});
vi.mock("../../home-intro/index.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../home-intro/index.js")>();
  const { renderPreparedIntro } = await import("./render-prepared-intro.js");
  return {
    ...actual,
    CompactProse: (props: Record<string, unknown>) => {
      introProps.push(props);
      const intro = props.intro as PreparedHomeIntro | null | undefined;
      return intro?.nodes.length ? (
        <div class="zd-content zd-compact-prose" data-zd-test-home-intro>{renderPreparedIntro(intro)}</div>
      ) : null;
    },
  };
});

beforeEach(() => {
  layoutProps.length = 0;
  headProps.length = 0;
  islandProps.length = 0;
  introProps.length = 0;
});

function latestLayout(): Record<string, unknown> {
  return layoutProps.at(-1) ?? {};
}

function latestHead(): Record<string, unknown> {
  return headProps.at(-1) ?? {};
}

function latestIslandProps(): Record<string, unknown> {
  return islandProps.at(-1) ?? {};
}

function latestSiteTreeProps(): Record<string, unknown> {
  return ((latestIslandProps().children as { props?: Record<string, unknown> } | undefined)?.props ?? {});
}

function latestIntro(): PreparedHomeIntro | null | undefined {
  return introProps.at(-1)?.intro as PreparedHomeIntro | null | undefined;
}

function introText(intro: PreparedHomeIntro | null | undefined): string {
  const visit = (node: PreparedHomeIntro["nodes"][number]): string => {
    if (typeof node === "string") return node;
    return node.children.map(visit).join("");
  };
  return intro?.nodes.map(visit).join("") ?? "";
}

const EMPTY_TREE: DocNavNode[] = [];
const CHANGELOG_TREE: DocNavNode[] = [
  {
    slug: "changelog",
    label: "Release notes",
    position: 0,
    href: "/docs/changelog",
    hasPage: true,
    children: [
      {
        slug: "changelog/1.0.0",
        label: "1.0.0",
        position: 0,
        href: "/docs/changelog/1.0.0",
        hasPage: true,
        children: [],
      },
    ],
  },
];
const DEVELOP_TREE: DocNavNode[] = [
  {
    slug: "develop",
    label: "develop",
    position: 0,
    href: "/docs/develop",
    hasPage: true,
    children: [
      {
        slug: "develop/example",
        label: "Example",
        position: 0,
        href: "/docs/develop/example",
        hasPage: true,
        children: [],
      },
    ],
  },
];

function makeProps(overrides: Partial<HomePageViewProps> = {}): HomePageViewProps {
  return {
    locale: "en",
    tree: EMPTY_TREE,
    categoryOrder: [],
    tagCount: 0,
    ...overrides,
  };
}

const TAG_ITEMS = (locale = "en") => [
  { id: "alpha", label: "alpha", count: 2, href: locale === "en" ? "/docs/tags/alpha" : `/${locale}/docs/tags/alpha` },
];

const PREPARED_INTRO: PreparedHomeIntro = {
  nodes: [
    { tag: "h2", attrs: { id: "intro" }, children: ["Introduction"] },
    { tag: "p", attrs: {}, children: ["A prepared homepage introduction."] },
  ],
};

describe("createHomePageView — hero markup", () => {
  it("renders the generated auto logo by default, <h1> siteName, and description", () => {
    const ctx = makeFakeChromeContext({
      settings: { siteName: "Test Site", siteDescription: "A test description" },
    });
    const HomePageView = createHomePageView(ctx);
    const html = render(<HomePageView {...makeProps()} />);

    // Mirrors the hero <h1> assertion in route-injection-build.slow.test.ts:2214 — keep both in sync.
    // zd-wrap-anywhere (overflow-wrap: anywhere, not break-word) so a long unbreakable word (e.g. a long
    // siteName) can wrap inside the hero at narrow viewports (#4297/#4302).
    expect(html).toContain('<h1 class="text-heading font-bold mb-vsp-2xs zd-wrap-anywhere" data-zd-site-name="true">Test Site</h1>');
    // Scoped to the hero <h1>: a bare `not.toContain("break-words")` over the
    // whole render would fail on any unrelated home-page element that
    // legitimately carries the utility.
    expect(html).not.toMatch(/<h1[^>]*\bbreak-words\b/);
    expect(html).toContain(
      '<p class="text-muted text-small mb-vsp-sm">A test description</p>',
    );
    // Default logo ("auto"): generated deterministic SVG, no asset URL.
    expect(html).toContain("data-auto-logo=");
    expect(html).not.toContain("url(/img/logo.svg)");
  });

  it("renders a configured locale description on that locale's home page", () => {
    const ctx = makeFakeChromeContext({
      settings: {
        siteDescription: "Global description",
        locales: {
          ja: {
            label: "Japanese",
            dir: "src/content/docs-ja",
            description: "Japanese description",
          },
        },
      },
    });
    const HomePageView = createHomePageView(ctx);
    const html = render(<HomePageView {...makeProps({ locale: "ja" })} />);

    expect(html).toContain(
      '<p class="text-muted text-small mb-vsp-sm">Japanese description</p>',
    );
  });

  it("falls back to settings.siteDescription when a locale description is absent", () => {
    const ctx = makeFakeChromeContext({
      settings: {
        siteDescription: "Global description",
        locales: { ja: { label: "Japanese", dir: "src/content/docs-ja" } },
      },
    });
    const HomePageView = createHomePageView(ctx);
    const html = render(<HomePageView {...makeProps({ locale: "ja" })} />);

    expect(html).toContain(
      '<p class="text-muted text-small mb-vsp-sm">Global description</p>',
    );
  });

  it("keeps settings.siteDescription for the default locale", () => {
    const ctx = makeFakeChromeContext({
      settings: {
        siteDescription: "Global description",
        locales: {
          ja: {
            label: "Japanese",
            dir: "src/content/docs-ja",
            description: "Japanese description",
          },
        },
      },
    });
    const HomePageView = createHomePageView(ctx);
    const html = render(<HomePageView {...makeProps({ locale: "en" })} />);

    expect(html).toContain(
      '<p class="text-muted text-small mb-vsp-sm">Global description</p>',
    );
  });

  it("renders an empty locale description as intentionally blank", () => {
    const ctx = makeFakeChromeContext({
      settings: {
        siteDescription: "Global description",
        locales: {
          ja: {
            label: "Japanese",
            dir: "src/content/docs-ja",
            description: "",
          },
        },
      },
    });
    const HomePageView = createHomePageView(ctx);
    const html = render(<HomePageView {...makeProps({ locale: "ja" })} />);

    // `??` falls through only for nullish values, so an empty string can
    // intentionally suppress the site-wide description.
    expect(html).toContain('<p class="text-muted text-small mb-vsp-sm"></p>');
  });

  it("renders the theme-adaptive mask block when settings.logo is a path", () => {
    const ctx = makeFakeChromeContext({
      settings: { logo: "/img/logo.svg" },
    });
    const HomePageView = createHomePageView(ctx);
    const html = render(<HomePageView {...makeProps()} />);

    // Logo mask block: theme-adaptive <div> with a CSS mask, not an <img>.
    expect(html).toContain("aspect-[1200/630] bg-fg");
    expect(html).toContain(`url(&quot;/img/logo.svg&quot;)`);
    expect(html).not.toContain("data-auto-logo=");
  });

  it("quotes the logo url so paths with spaces or parens stay valid CSS", () => {
    const ctx = makeFakeChromeContext({
      settings: { logo: "/img/logo (1).svg" },
    });
    const HomePageView = createHomePageView(ctx);
    const html = render(<HomePageView {...makeProps()} />);

    // Unquoted, `url(/img/logo (1).svg)` is an invalid CSS token and the
    // browser drops the whole mask declaration — the logo silently vanishes.
    expect(html).toContain(`url(&quot;/img/logo (1).svg&quot;)`);
  });

  it("escapes quotes and backslashes in the logo url", () => {
    const ctx = makeFakeChromeContext({
      settings: { logo: '/img/a"b\\c.svg' },
    });
    const HomePageView = createHomePageView(ctx);
    const html = render(<HomePageView {...makeProps()} />);

    // Both metacharacters must be backslash-escaped inside the quoted token,
    // otherwise the `"` terminates the CSS string early.
    expect(html).toContain(`url(&quot;/img/a\\&quot;b\\\\c.svg&quot;)`);
  });

  it("renders no logo block when settings.logo is false", () => {
    const ctx = makeFakeChromeContext({ settings: { logo: false } });
    const HomePageView = createHomePageView(ctx);
    const html = render(<HomePageView {...makeProps()} />);

    expect(html).not.toContain("data-auto-logo=");
    expect(html).not.toContain("aspect-[1200/630] bg-fg");
  });

  it("renders a full-colour <img> in the logo box when home.image is set, and no logo", () => {
    const ctx = makeFakeChromeContext({
      settings: {
        logo: "/img/logo.svg",
        home: { image: { src: "/img/hero.png", width: 1200, height: 630 } },
      },
    });
    const HomePageView = createHomePageView(ctx);
    const html = render(<HomePageView {...makeProps()} />);

    expect(html).toMatch(
      /<div class="w-\[320px\] max-w-full aspect-\[1200\/630\] shrink-0" data-zd-home-image-box="true"><img src="\/img\/hero.png" alt="" width="1200" height="630" decoding="async" class="block w-full h-full object-contain"\/?><\/div>/,
    );
    // The image is never masked, and the logo is not drawn in the hero.
    expect(html).not.toContain("bg-fg");
    expect(html).not.toContain("url(&quot;/img/logo.svg&quot;)");
    expect(html).not.toContain("data-auto-logo=");
    expect(html).not.toContain("data-zd-home-image=");
  });

  it("uses the given alt text and omits width/height when not given", () => {
    const ctx = makeFakeChromeContext({
      settings: { home: { image: { src: "/img/hero.png", alt: "Hero art" } } },
    });
    const HomePageView = createHomePageView(ctx);
    const html = render(<HomePageView {...makeProps()} />);

    expect(html).toContain('<img src="/img/hero.png" alt="Hero art" decoding="async"');
    expect(html).not.toMatch(/<img[^>]*\bwidth=/);
  });

  it("prefixes home.image paths with base", () => {
    const ctx = makeFakeChromeContext({
      settings: { base: "/pj/site/", home: { image: { src: "/img/hero.png" } } },
    });
    const HomePageView = createHomePageView(ctx);
    const html = render(<HomePageView {...makeProps()} />);

    expect(html).toContain('src="/pj/site/img/hero.png"');
  });

  it("never appends a trailing slash to an extensionless image path", () => {
    const ctx = makeFakeChromeContext({
      settings: { trailingSlash: true, home: { image: { src: "/api/og-hero" } } },
      overrides: { withBase: (p: string) => `${p}/` },
    });
    const HomePageView = createHomePageView(ctx);
    const html = render(<HomePageView {...makeProps()} />);

    expect(html).toContain('src="/api/og-hero"');
  });

  it("emits a light and a dark picture, tagged for the colour-mode CSS, when darkSrc is set", () => {
    const ctx = makeFakeChromeContext({
      settings: {
        home: { image: { src: "/img/hero-light.png", darkSrc: "/img/hero-dark.png" } },
      },
    });
    const HomePageView = createHomePageView(ctx);
    const html = render(<HomePageView {...makeProps()} />);

    expect(html).toMatch(/<img src="\/img\/hero-light.png"[^>]*data-zd-home-image="light"/);
    expect(html).toMatch(/<img src="\/img\/hero-dark.png"[^>]*data-zd-home-image="dark"/);
    expect(html.match(/<img /g)).toHaveLength(2);
    // Lazy so the display:none variant is never downloaded.
    expect(html.match(/loading="lazy"/g)).toHaveLength(2);
  });

  it("leaves the hero unchanged when home is set without image", () => {
    const withHome = render(
      <>{(() => {
        const View = createHomePageView(
          makeFakeChromeContext({ settings: { home: { wide: false } } }),
        );
        return <View {...makeProps()} />;
      })()}</>,
    );
    const without = render(
      <>{(() => {
        const View = createHomePageView(makeFakeChromeContext({}));
        return <View {...makeProps()} />;
      })()}</>,
    );
    expect(withHome).toBe(without);
    expect(without).not.toContain("data-zd-home-image");
  });

  it("renders the overview link from settings.headerNav[0] when present", () => {
    const ctx = makeFakeChromeContext({
      settings: { headerNav: [{ path: "/docs/getting-started", label: "Docs" }] },
    });
    const HomePageView = createHomePageView(ctx);
    const html = render(<HomePageView {...makeProps()} />);

    expect(html).toContain('href="/docs/getting-started"');
    expect(html).toContain("nav.overview");
  });

  it("omits the overview link when headerNav is empty", () => {
    const ctx = makeFakeChromeContext({ settings: { headerNav: [] } });
    const HomePageView = createHomePageView(ctx);
    const html = render(<HomePageView {...makeProps()} />);

    expect(html).not.toContain("nav.overview");
  });

  it("richer GitHub link: renders the inline SVG icon (not the old plain-text link)", () => {
    const ctx = makeFakeChromeContext({
      settings: { githubUrl: "https://github.com/example/example" },
    });
    const HomePageView = createHomePageView(ctx);
    const html = render(<HomePageView {...makeProps()} />);

    expect(html).toContain('href="https://github.com/example/example"');
    expect(html).toContain("<svg");
    // The exact showcase path data (pages/index.tsx) — proves this is the
    // copied showcase icon, not a different mark.
    expect(html).toContain("M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59");
    expect(html).toContain(">GitHub</a>");
  });

  it("omits the GitHub link entirely when githubUrl is false", () => {
    const ctx = makeFakeChromeContext({ settings: { githubUrl: false } });
    const HomePageView = createHomePageView(ctx);
    const html = render(<HomePageView {...makeProps()} />);

    expect(html).not.toContain("M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59");
    expect(html).not.toContain(">GitHub</a>");
  });
});

describe("createHomePageView — meta description (#4200)", () => {
  it("passes the default-locale description to the shared head factory", () => {
    const ctx = makeFakeChromeContext({
      settings: { siteName: "Test Site", siteDescription: "A test description" },
    });
    const HomePageView = createHomePageView(ctx);
    render(<HomePageView {...makeProps()} />);
    expect(latestHead().description).toBe("A test description");
  });

  it("passes a locale description override to the shared head factory", () => {
    const ctx = makeFakeChromeContext({
      settings: {
        siteDescription: "Global description",
        locales: {
          ja: {
            label: "Japanese",
            dir: "src/content/docs-ja",
            description: "Japanese description",
          },
        },
      },
    });
    const HomePageView = createHomePageView(ctx);
    render(<HomePageView {...makeProps({ locale: "ja" })} />);
    expect(latestHead().description).toBe("Japanese description");
  });

  it("falls back to siteDescription when the locale has no override", () => {
    const ctx = makeFakeChromeContext({
      settings: {
        siteDescription: "Global description",
        locales: { ja: { label: "Japanese", dir: "src/content/docs-ja" } },
      },
    });
    const HomePageView = createHomePageView(ctx);
    render(<HomePageView {...makeProps({ locale: "ja" })} />);
    expect(latestHead().description).toBe("Global description");
  });

  it("passes no description when metaTags.description is false", () => {
    const ctx = makeFakeChromeContext({
      settings: {
        siteDescription: "A test description",
        metaTags: { description: false },
      },
    });
    const HomePageView = createHomePageView(ctx);
    render(<HomePageView {...makeProps()} />);
    expect(latestLayout().description).toBeUndefined();
  });

  it("passes no description when the resolved description is empty", () => {
    const ctx = makeFakeChromeContext({
      settings: { siteDescription: "" },
    });
    const HomePageView = createHomePageView(ctx);
    render(<HomePageView {...makeProps()} />);
    expect(latestHead().description).toBeUndefined();
  });

  it("passes no description when the resolved description is whitespace-only", () => {
    const ctx = makeFakeChromeContext({
      settings: { siteDescription: "   " },
    });
    const HomePageView = createHomePageView(ctx);
    render(<HomePageView {...makeProps()} />);
    expect(latestHead().description).toBeUndefined();
  });
});

describe("createHomePageView — canonical URL", () => {
  const absoluteUrl = (path: string) => `https://docs.example${path}`;
  const withBase = (path: string) => `/manual${path.endsWith("/") ? path : `${path}/`}`;

  it("passes each locale home's sitemap URL and locale to the shared head", () => {
    const ctx = makeFakeChromeContext({
      settings: { base: "/manual/", locales: { ja: { label: "Japanese", dir: "src/content/docs-ja" } } },
      overrides: { absoluteUrl, withBase },
    });
    const HomePageView = createHomePageView(ctx);
    render(<HomePageView {...makeProps()} />);
    expect(latestHead()).toMatchObject({ canonical: "https://docs.example/manual/", locale: "en" });
    render(<HomePageView {...makeProps({ locale: "ja" })} />);
    expect(latestHead()).toMatchObject({ canonical: "https://docs.example/manual/ja/", locale: "ja" });
  });

  it("passes no canonical without a siteUrl", () => {
    const HomePageView = createHomePageView(makeFakeChromeContext({}));
    render(<HomePageView {...makeProps()} />);
    expect(latestHead().canonical).toBeUndefined();
  });

  it("passes absolute hreflang alternates for every locale home (#4787)", () => {
    const ctx = makeFakeChromeContext({
      overrides: {
        absoluteUrl,
        getHomeLocaleAlternates: () => [
          { hreflang: "en", url: "/manual/" },
          { hreflang: "ja", url: "/manual/ja/" },
          { hreflang: "x-default", url: "/manual/" },
        ],
      },
    });
    const HomePageView = createHomePageView(ctx);
    render(<HomePageView {...makeProps({ locale: "ja" })} />);
    expect(latestHead().localeAlternates).toEqual([
      { hreflang: "en", href: "https://docs.example/manual/" },
      { hreflang: "ja", href: "https://docs.example/manual/ja/" },
      { hreflang: "x-default", href: "https://docs.example/manual/" },
    ]);
  });

  it("passes no hreflang alternates for a single-locale site or without a siteUrl", () => {
    const SingleLocale = createHomePageView(makeFakeChromeContext({ overrides: { absoluteUrl } }));
    render(<SingleLocale {...makeProps()} />);
    expect(latestHead().localeAlternates).toBeUndefined();
    const ctx = makeFakeChromeContext({
      overrides: {
        getHomeLocaleAlternates: () => [
          { hreflang: "en", url: "/" },
          { hreflang: "ja", url: "/ja/" },
          { hreflang: "x-default", url: "/" },
        ],
      },
    });
    const HomePageView = createHomePageView(ctx);
    render(<HomePageView {...makeProps()} />);
    expect(latestHead().localeAlternates).toBeUndefined();
  });
});

describe("createHomePageView — SiteTreeNav island", () => {
  it("uses the narrow content band when wide is omitted", () => {
    const HomePageView = createHomePageView(makeFakeChromeContext());
    render(<HomePageView {...makeProps()} />);

    expect(latestLayout().hideSidebar).toBe(true);
    expect(latestLayout().hideToc).toBe(true);
    expect(latestLayout().contentWide).toBeUndefined();
  });

  it("uses the wide content band when wide is true", () => {
    const HomePageView = createHomePageView(makeFakeChromeContext());
    render(<HomePageView {...makeProps({ wide: true })} />);

    expect(latestLayout().contentWide).toBe(true);
  });

  it("passes SiteTreeNav through the idle Island boundary", () => {
    const ctx = makeFakeChromeContext();
    const HomePageView = createHomePageView(ctx);
    const html = render(<HomePageView {...makeProps()} />);

    expect(latestIslandProps().when).toBe("idle");
    expect((latestIslandProps().children as { type?: { name?: string } }).type?.name).toBe("SiteTreeNav");
    expect(html).toContain("data-zd-test-home-island");
  });

  it("forwards the explicit initial-collapse slugs to SiteTreeNav", () => {
    const ctx = makeFakeChromeContext();
    const HomePageView = createHomePageView(ctx);
    render(
      <HomePageView
        {...makeProps({
          tree: CHANGELOG_TREE,
          initiallyCollapsedCategorySlugs: ["changelog"],
        })}
      />,
    );

    expect(latestSiteTreeProps().initiallyCollapsedCategorySlugs).toEqual(["changelog"]);
  });

  it("turns a top-level cover into a base-prefixed coverHref for SiteTreeNav", () => {
    const HomePageView = createHomePageView(makeFakeChromeContext({ settings: { base: "/sub/" } }));
    const tree = [{ ...CHANGELOG_TREE[0]!, cover: "/img/covers/changelog.png" }];
    render(<HomePageView {...makeProps({ tree: tree as typeof CHANGELOG_TREE })} />);

    const [node] = latestSiteTreeProps().tree as Array<Record<string, unknown>>;
    expect(node!.coverHref).toBe("/sub/img/covers/changelog.png");
    expect(node!).not.toHaveProperty("cover");
  });

  it("strips nested covers so they never reach the island props", () => {
    const HomePageView = createHomePageView(makeFakeChromeContext());
    const [root] = CHANGELOG_TREE;
    const tree = [{ ...root!, children: root!.children.map((c) => ({ ...c, cover: "/img/x.png" })) }];
    render(<HomePageView {...makeProps({ tree: tree as typeof CHANGELOG_TREE })} />);

    const [node] = latestSiteTreeProps().tree as Array<{ coverHref?: string; children: object[] }>;
    expect(node!.coverHref).toBeUndefined();
    expect(node!.children[0]).not.toHaveProperty("cover");
  });

  it("keeps the existing expanded default when no initial-collapse slugs are provided", () => {
    const ctx = makeFakeChromeContext();
    const HomePageView = createHomePageView(ctx);
    render(<HomePageView {...makeProps({ tree: CHANGELOG_TREE })} />);

    expect(latestSiteTreeProps().initiallyCollapsedCategorySlugs).toBeUndefined();
    expect(latestSiteTreeProps().tree).toBe(CHANGELOG_TREE);
  });

  it("uses configured slugs unless an explicit list replaces them, including []", () => {
    const HomePageView = createHomePageView(makeFakeChromeContext({ settings: { siteTreeNavInitiallyCollapsed: ["guides/utilities"] } }));
    render(<HomePageView {...makeProps()} />);
    expect(latestSiteTreeProps().initiallyCollapsedCategorySlugs).toEqual(["guides/utilities"]);

    render(<HomePageView {...makeProps({ initiallyCollapsedCategorySlugs: [] })} />);
    expect(latestSiteTreeProps().initiallyCollapsedCategorySlugs).toEqual([]);

    render(<HomePageView {...makeProps({ initiallyCollapsedCategorySlugs: ["changelog"] })} />);
    expect(latestSiteTreeProps().initiallyCollapsedCategorySlugs).toEqual(["changelog"]);
  });

  it("shows a develop category by default when no siteTreeNavIgnore setting is provided", () => {
    const HomePageView = createHomePageView(makeFakeChromeContext());
    render(<HomePageView {...makeProps({ tree: DEVELOP_TREE })} />);

    expect(latestSiteTreeProps().tree).toBe(DEVELOP_TREE);
    expect(latestSiteTreeProps().categoryIgnore).not.toContain("develop");
  });

  it("hides a develop category when siteTreeNavIgnore includes it", () => {
    const ctx = makeFakeChromeContext({ settings: { siteTreeNavIgnore: ["develop"] } });
    const HomePageView = createHomePageView(ctx);
    render(<HomePageView {...makeProps({ tree: DEVELOP_TREE })} />);

    expect(latestSiteTreeProps().categoryIgnore).toContain("develop");
  });

  it("localizes note-tray dates without rendering the updated label", () => {
    const ctx = makeFakeChromeContext({
      overrides: {
        t: (key: string, locale: string) =>
          key === "doc.updated" && locale === "ja" ? "更新" : key,
      },
    });
    const HomePageView = createHomePageView(ctx);
    render(
      <HomePageView
        {...makeProps({
          locale: "ja",
          tree: [
            {
              slug: "blog",
              label: "Blog",
              position: 0,
              href: "/ja/docs/blog",
              hasPage: true,
              shape: "note-tray",
              noteTrayDated: true,
              noteTraySidebar: "index",
              children: [
                {
                  slug: "blog/post",
                  label: "Post",
                  position: 0,
                  href: "/ja/docs/blog/post",
                  hasPage: true,
                  rank: 1,
                  date: "2026-08-19",
                  updated: "2026-08-20",
                  children: [],
                },
              ],
            },
          ],
        })}
      />,
    );

    expect(latestSiteTreeProps().locale).toBe("ja");
    expect(latestSiteTreeProps().updatedLabel).toBe("更新");
  });
});

describe("createHomePageView — siteTreeNavSecondary row (#4236)", () => {
  function category(slug: string, label: string, href?: string): DocNavNode {
    return { slug, label, position: 0, ...(href ? { href } : {}), hasPage: href !== undefined, children: [] };
  }
  const SECONDARY_TREE: DocNavNode[] = [
    category("guides", "Guides", "/docs/guides"),
    category("changelog", "Changelog", "/docs/changelog"),
    category("claude", "Claude", "/docs/claude"),
    category("codex", "Codex", "/docs/codex"),
  ];
  const ROW_RE = /<nav[^>]*data-home-secondary-nav[^>]*>[\s\S]*?<\/nav>/;

  function renderHome(settings: Record<string, unknown>, props: Partial<HomePageViewProps> = {}, overrides: Partial<ChromeContext> = {}) {
    const HomePageView = createHomePageView(makeFakeChromeContext({ settings, overrides }));
    const html = render(<HomePageView {...makeProps({ tree: SECONDARY_TREE, ...props })} />);
    const row = html.match(ROW_RE)?.[0];
    const rowHrefs = row ? [...row.matchAll(/href="([^"]*)"/g)].map((m) => m[1]) : [];
    return { html, row, rowHrefs, siteTree: latestSiteTreeProps() };
  }

  it("renders the listed slugs in the setting's order, with their hrefs and labels, after the grid island", () => {
    const { html, row, rowHrefs, siteTree } = renderHome({ siteTreeNavSecondary: ["codex", "changelog", "claude"] });

    expect(row).toBeDefined();
    expect(rowHrefs).toEqual(["/docs/codex", "/docs/changelog", "/docs/claude"]);
    expect(row).toContain("<span>Codex</span>");
    expect(row).toContain("<span>Changelog</span>");
    expect(row).toContain("<span>Claude</span>");
    expect(row).toContain('aria-label="home.secondaryNav"');
    expect(row).toContain('class="mt-vsp-md flex flex-wrap items-center gap-x-hsp-xl gap-y-vsp-xs"');
    const islandAt = html.indexOf("data-zd-test-home-island");
    const rowAt = html.indexOf("data-home-secondary-nav");
    expect(islandAt).toBeGreaterThan(-1);
    expect(rowAt).toBeGreaterThan(islandAt);
    expect(rowAt).toBeLessThan(html.indexOf("</section>", islandAt));
    expect(siteTree.categoryIgnore).toEqual(["codex", "changelog", "claude"]);
  });

  it("passes the moved slugs to SiteTreeNav's ignore list", () => {
    const { siteTree } = renderHome({ siteTreeNavSecondary: ["changelog", "claude", "codex"] });

    expect(siteTree.categoryIgnore).toEqual(["changelog", "claude", "codex"]);
    expect(siteTree.tree).toBe(SECONDARY_TREE);
  });

  it("renders no row when the setting is empty or omitted", () => {
    expect(renderHome({ siteTreeNavSecondary: [] }).html).not.toContain("data-home-secondary-nav");
    const { html } = renderHome({});
    expect(html).not.toContain("data-home-secondary-nav");
    expect(latestSiteTreeProps().tree).toBe(SECONDARY_TREE);
    expect(latestSiteTreeProps().categoryIgnore).toEqual([]);
  });

  it("hides a slug listed in both siteTreeNavIgnore and siteTreeNavSecondary everywhere", () => {
    const { html, rowHrefs, siteTree } = renderHome({
      siteTreeNavIgnore: ["claude"],
      siteTreeNavSecondary: ["claude", "codex"],
    });

    expect(rowHrefs).toEqual(["/docs/codex"]);
    expect(siteTree.categoryIgnore).toEqual(["claude", "codex"]);
  });

  it("skips slugs absent from the tree", () => {
    const withMissing = renderHome({ siteTreeNavSecondary: ["missing", "codex"] });
    expect(withMissing.rowHrefs).toEqual(["/docs/codex"]);
    expect(withMissing.siteTree.categoryIgnore).toEqual(["codex"]);
    expect(renderHome({ siteTreeNavSecondary: ["missing"] }).row).toBeUndefined();
  });

  it("renders a duplicated slug once", () => {
    const duplicate = renderHome({ siteTreeNavSecondary: ["codex", "codex"] });
    expect(duplicate.rowHrefs).toEqual(["/docs/codex"]);
    expect(duplicate.siteTree.categoryIgnore).toEqual(["codex"]);
  });

  it("leaves a category without a page (no href) in the grid and warns", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const { row, siteTree } = renderHome(
        { siteTreeNavSecondary: ["notes"] },
        { tree: [...SECONDARY_TREE, category("notes", "Notes")] },
      );

      expect(row).toBeUndefined();
      expect(siteTree.tree).toContainEqual(expect.objectContaining({ slug: "notes", label: "Notes" }));
      expect(siteTree.categoryIgnore).not.toContain("notes");
      expect(warn).toHaveBeenCalledWith(
        '[zudo-doc] siteTreeNavSecondary: category "notes" has no page (href) — left in the grid',
      );
    } finally {
      warn.mockRestore();
    }
  });

  it("uses the JA labels, localized hrefs and aria-label on a ja locale home", () => {
    const { row, rowHrefs } = renderHome(
      { siteTreeNavSecondary: ["changelog", "codex"] },
      {
        locale: "ja",
        tree: [category("changelog", "変更履歴", "/ja/docs/changelog"), category("codex", "Codex", "/ja/docs/codex")],
      },
      { t: (key: string, locale: string) => (key === "home.secondaryNav" && locale === "ja" ? "その他のカテゴリ" : key) },
    );

    expect(rowHrefs).toEqual(["/ja/docs/changelog", "/ja/docs/codex"]);
    expect(row).toContain("<span>変更履歴</span>");
    expect(row).toContain('aria-label="その他のカテゴリ"');
  });

  it("uses the tree's base-prefixed href as-is under a non-root base (no double prefix)", () => {
    const { html, rowHrefs, siteTree } = renderHome(
      { base: "/base", siteTreeNavSecondary: ["codex"] },
      { tree: [category("guides", "Guides", "/base/docs/guides"), category("codex", "Codex", "/base/docs/codex")] },
      { withBase: (p: string) => `/base${p}` },
    );

    expect(rowHrefs).toEqual(["/base/docs/codex"]);
    expect(siteTree.tree).toContainEqual(expect.objectContaining({ slug: "guides", href: "/base/docs/guides" }));
    expect(html).not.toContain("/base/base/");
  });
});

describe("createHomePageView — home meta links (#4236)", () => {
  function tagsAnchorClass(html: string): string | undefined {
    return html.match(/<a[^>]*href="\/docs\/tags"[^>]*>/)?.[0].match(/class="([^"]*)"/)?.[1];
  }

  it("renders See all tags as the fg + hover-accent meta link, not a bare text-accent link", () => {
    const HomePageView = createHomePageView(makeFakeChromeContext({ settings: { docTags: true } }));
    const html = render(<HomePageView {...makeProps({ tagCount: 1, tags: TAG_ITEMS() })} />);
    const cls = tagsAnchorClass(html);

    expect(cls).toBeDefined();
    expect(cls!.split(/\s+/)).toContain("text-fg");
    expect(cls!.split(/\s+/)).toContain("hover:text-accent");
    expect(cls!.split(/\s+/)).not.toContain("text-accent");
    expect(html).toContain("w-icon-sm text-muted group-hover:text-accent group-focus-visible:text-accent");
  });

  it("renders the legacy All Tags fallback through the same meta link", () => {
    const HomePageView = createHomePageView(makeFakeChromeContext({ settings: { docTags: true } }));
    const html = render(<HomePageView {...makeProps({ tagCount: 3 })} />);
    const cls = tagsAnchorClass(html);

    expect(cls!.split(/\s+/)).toContain("text-fg");
    expect(cls!.split(/\s+/)).not.toContain("underline");
    expect(cls!.split(/\s+/)).not.toContain("text-accent");
  });
});

describe("createHomePageView — homepage introduction", () => {
  it("uses the shared capped identity with a growing desktop copy column", () => {
    const HomePageView = createHomePageView(makeFakeChromeContext());
    const html = render(<HomePageView {...makeProps()} />);
    expect(html).toContain('class="zd-home-inner flex flex-col');
    expect(html).toContain('class="zd-home-copy min-w-0 lg:flex-1"');
    expect(html).toContain("w-[320px] max-w-full aspect-[1200/630]");
  });

  it("renders prepared prose with logo=false and keeps legacy extras in the links row", () => {
    const ctx = makeFakeChromeContext({
      settings: { logo: false },
      overrides: { homeIntros: { en: PREPARED_INTRO } },
    });
    const HomePageView = createHomePageView(ctx);
    const html = render(<HomePageView {...makeProps()} extras={<a href="/legacy">Legacy link</a>} />);
    expect(html).not.toContain("data-auto-logo=");
    expect(html).not.toContain("w-[320px]");
    expect(html).toContain('href="/legacy"');
    expect(html.indexOf("Legacy link")).toBeLessThan(html.indexOf('data-home-rule="upper"'));
    expect(html).toContain("A prepared homepage introduction.");
    expect((html.match(/<h1\b/g) ?? []).length).toBe(1);
  });

  it.each([
    [undefined, "Custom sitemap"],
    ["地域の目次", "地域の目次"],
    ["  ", "ドキュメントを探す"],
  ])("resolves a locale sitemap override of %s", (override, expected) => {
    const ctx = makeFakeChromeContext({
      settings: {
        home: { sitemapHeading: "Custom sitemap" },
        locales: { ja: { label: "日本語", dir: "docs-ja", sitemapHeading: override } },
      },
      overrides: { t: (key: string) => key === "home.sitemapHeading" ? "ドキュメントを探す" : key },
    });
    const HomePageView = createHomePageView(ctx);
    expect(render(<HomePageView {...makeProps({ locale: "ja" })} />)).toContain(`>${expected}</h2>`);
  });

  it("renders one lower rule and no prose or upper rule when the prepared intro is absent", () => {
    const ctx = makeFakeChromeContext({
      overrides: {
        homeIntros: { en: null },
        t: (key: string) => (key === "home.sitemapHeading" ? "Explore the documentation" : key),
      } as Partial<ChromeContext>,
    });
    const HomePageView = createHomePageView(ctx);
    const html = render(<HomePageView {...makeProps()} />);

    expect(html).not.toContain('data-home-rule="upper"');
    expect(html).toContain('data-home-rule="lower"');
    expect((html.match(/data-home-rule=/g) ?? []).length).toBe(1);
    expect(html).not.toContain("zd-compact-prose");
    expect(html).toContain(">Explore the documentation</h2>");
    expect((html.match(/<h1\b/g) ?? []).length).toBe(1);
  });

  it("renders capped prose between full-width rules and keeps the sitemap heading independent", () => {
    const ctx = makeFakeChromeContext({
      overrides: {
        homeIntros: { en: PREPARED_INTRO },
        t: (key: string) => (key === "home.sitemapHeading" ? "Explore the documentation" : key),
      } as Partial<ChromeContext>,
    });
    const HomePageView = createHomePageView(ctx);
    const html = render(<HomePageView {...makeProps()} />);

    expect(html).toContain('data-home-rule="upper"');
    expect(html).toContain('data-home-rule="lower"');
    expect((html.match(/data-home-rule=/g) ?? []).length).toBe(2);
    expect(html).toContain('class="zd-content zd-compact-prose"');
    expect(html).toContain("Introduction");
    expect(html).toContain("A prepared homepage introduction.");
    expect(html).toContain(">Explore the documentation</h2>");
    expect((html.match(/<h1\b/g) ?? []).length).toBe(1);
    expect((html.match(/<h2\b/g) ?? []).length).toBe(2);
    expect(html).toContain('class="zd-home-inner flex flex-col');
    expect(html).toContain('<div class="zd-home-inner"><div class="zd-content zd-compact-prose"');
    expect(html).toContain('<section data-zd-home-sitemap="true"><h2 class="zd-home-heading text-title font-bold leading-tight mb-vsp-md">');
    // #4194: the compact intro h2 carries the same class list as the sitemap heading.
    expect(html).toContain('<h2 id="intro" class="zd-home-heading text-title font-bold leading-tight">Introduction</h2>');
  });

  it("uses the locale payload and localized sitemap default on a locale home", () => {
    const ctx = makeFakeChromeContext({
      settings: {
        defaultLocale: "en",
        headerNav: [{ label: "Getting Started", path: "/docs/getting-started" }],
        locales: { ja: { label: "日本語", dir: "src/content/docs-ja" } },
      },
      overrides: {
        defaultLocale: "en",
        homeIntros: { ja: PREPARED_INTRO },
        t: (key: string, locale: string) =>
          key === "home.sitemapHeading" && locale === "ja" ? "ドキュメントを探す" : key,
      } as Partial<ChromeContext>,
    });
    const HomePageView = createHomePageView(ctx);
    const html = render(<HomePageView {...makeProps({ locale: "ja" })} />);

    expect(html).toContain("ドキュメントを探す");
    expect(html).toContain("Introduction");
    expect(html).toContain('href="/ja/docs/getting-started"');
  });
});

describe("createHomePageView — docTags gating", () => {
  it("renders the tags section (chips + heading + see-all link) when docTags is on and a tag list is provided", () => {
    const ctx = makeFakeChromeContext({ settings: { docTags: true } });
    const HomePageView = createHomePageView(ctx);
    const html = render(<HomePageView {...makeProps({ tagCount: 1, tags: TAG_ITEMS() })} />);

    // Heading uses doc.tags, the see-all nav uses doc.seeAllTags, and the
    // chip renders the tag with its count.
    expect(html).toContain("doc.tags");
    expect(html).toContain("doc.seeAllTags");
    expect(html).toContain('#</span>alpha');
    expect(html).toContain('href="/docs/tags"');
  });

  it("precedes the tags section with its own home rule and styles its heading like the sitemap heading (#4194)", () => {
    const ctx = makeFakeChromeContext({ settings: { docTags: true } });
    const HomePageView = createHomePageView(ctx);
    const html = render(<HomePageView {...makeProps({ tagCount: 1, tags: TAG_ITEMS() })} />);

    expect(html).toMatch(/<hr [^>]*data-home-rule="tags"[^>]*>/);
    expect(html).toMatch(/<hr [^>]*class="zd-home-rule"[^>]*data-home-rule="tags"|<hr [^>]*data-home-rule="tags"[^>]*class="zd-home-rule"/);
    expect((html.match(/data-home-rule=/g) ?? []).length).toBe(2);
    const sitemapAt = html.indexOf('data-zd-home-sitemap');
    const tagsRuleAt = html.indexOf('data-home-rule="tags"');
    const tagsSectionAt = html.indexOf('<section data-zd-home-tags="true">');
    expect(sitemapAt).toBeLessThan(tagsRuleAt);
    expect(tagsRuleAt).toBeLessThan(tagsSectionAt);
    expect(html).toContain('<section data-zd-home-tags="true"><h2 class="zd-home-heading text-title font-bold leading-tight mb-vsp-md">doc.tags</h2>');
    expect(html).not.toContain("mt-vsp-xl");
  });

  it("falls back to the legacy single All Tags link when only tagCount is provided (no tag list)", () => {
    const ctx = makeFakeChromeContext({ settings: { docTags: true } });
    const HomePageView = createHomePageView(ctx);
    const html = render(<HomePageView {...makeProps({ tagCount: 3 })} />);

    // Pre-#3027 behaviour preserved: the "All Tags" heading + link, and NO
    // chip / see-all nav.
    expect(html).toContain("doc.allTags");
    expect(html).not.toContain("doc.seeAllTags");
    expect(html).toContain('href="/docs/tags"');
  });

  it("omits the tags section when tagCount is 0", () => {
    const ctx = makeFakeChromeContext({ settings: { docTags: true } });
    const HomePageView = createHomePageView(ctx);
    const html = render(<HomePageView {...makeProps({ tagCount: 0, tags: TAG_ITEMS() })} />);

    expect(html).not.toContain('data-home-rule="tags"');
    expect(html).not.toContain("doc.seeAllTags");
    expect(html).not.toContain("doc.allTags");
  });

  it("omits the tags section when docTags is off, even with tagCount > 0", () => {
    const ctx = makeFakeChromeContext({ settings: { docTags: false } });
    const HomePageView = createHomePageView(ctx);
    const html = render(<HomePageView {...makeProps({ tagCount: 3, tags: TAG_ITEMS() })} />);

    expect(html).not.toContain("doc.seeAllTags");
    expect(html).not.toContain("doc.allTags");
  });

  it("renders a … overflow indicator when tags exceed tagLimit", () => {
    const manyTags = Array.from({ length: 5 }, (_, i) => ({
      id: `t${i}`,
      label: `t${i}`,
      count: 1,
      href: `/docs/tags/t${i}`,
    }));
    const ctx = makeFakeChromeContext({ settings: { docTags: true } });
    const HomePageView = createHomePageView(ctx);
    const html = render(
      <HomePageView {...makeProps({ tagCount: manyTags.length, tags: manyTags, tagLimit: 2 })} />,
    );

    // Only the first 2 chips render; the rest are elided behind "…".
    expect(html).toContain('#</span>t0');
    expect(html).toContain('#</span>t1');
    expect(html).not.toContain('#</span>t2');
    expect(html).toContain("…");
  });
});

describe("createHomePageView — locale-URL prefixing", () => {
  it("default locale: overview / tags links have no locale prefix", () => {
    const ctx = makeFakeChromeContext({
      settings: {
        defaultLocale: "en",
        headerNav: [{ path: "/docs/getting-started", label: "Docs" }],
        docTags: true,
      },
      overrides: { defaultLocale: "en" } as Partial<ChromeContext>,
    });
    const HomePageView = createHomePageView(ctx);
    const html = render(<HomePageView {...makeProps({ locale: "en", tagCount: 1, tags: TAG_ITEMS("en") })} />);

    expect(html).toContain('href="/docs/getting-started"');
    expect(html).toContain('href="/docs/tags"');
  });

  it("non-default locale: overview / tags links carry the /{locale} prefix", () => {
    const ctx = makeFakeChromeContext({
      settings: {
        defaultLocale: "en",
        headerNav: [{ path: "/docs/getting-started", label: "Docs" }],
        docTags: true,
      },
      overrides: { defaultLocale: "en" } as Partial<ChromeContext>,
    });
    const HomePageView = createHomePageView(ctx);
    const html = render(<HomePageView {...makeProps({ locale: "ja", tagCount: 1, tags: TAG_ITEMS("ja") })} />);

    expect(html).toContain('href="/ja/docs/getting-started"');
    expect(html).toContain('href="/ja/docs/tags"');
  });
});

describe("createHomePageView — homeExtras seam", () => {
  it("neither extras prop nor hostBindings.homeExtras set: renders nothing extra", () => {
    const ctx = makeFakeChromeContext({ overrides: { hostBindings: {} } as Partial<ChromeContext> });
    const HomePageView = createHomePageView(ctx);
    const html = render(<HomePageView {...makeProps()} />);

    expect(html).not.toContain("HOME-EXTRA");
  });

  it("hostBindings.homeExtras renderer: renders INLINE at the end of the links row, `/`-separated, receives { locale }", () => {
    const calls: unknown[] = [];
    const ctx = makeFakeChromeContext({
      settings: {
        headerNav: [{ path: "/docs/getting-started", label: "Docs" }],
        githubUrl: "https://github.com/example/example",
      },
      overrides: {
        hostBindings: {
          homeExtras: (args) => {
            calls.push(args);
            return <div class="home-extra">HOME-EXTRA-FROM-BINDING</div>;
          },
        },
      } as Partial<ChromeContext>,
    });
    const HomePageView = createHomePageView(ctx);
    const html = render(<HomePageView {...makeProps({ locale: "ja" })} />);

    expect(calls).toEqual([{ locale: "ja" }]);

    // Inline within the links row: right after the GitHub link, a single "/"
    // separator (a preceding row item exists) immediately followed by the
    // extra markup, then the row's own closing </div> — i.e. a row
    // continuation, not a standalone line after the row.
    expect(html).toContain(
      '>GitHub</a><span class="text-muted">/</span><div class="home-extra">HOME-EXTRA-FROM-BINDING</div></div>',
    );
  });

  it("heroLink override: resolves href with locale prefix and label from labelKey (default locale)", () => {
    const ctx = makeFakeChromeContext({
      settings: { defaultLocale: "en", headerNav: [{ path: "/docs/getting-started", label: "Docs" }] },
      overrides: { defaultLocale: "en" } as Partial<ChromeContext>,
    });
    const HomePageView = createHomePageView(ctx);
    const html = render(
      <HomePageView
        {...makeProps({
          locale: "en",
          heroLink: { path: "/docs/getting-started/introduction/", labelKey: "nav.introduction" },
        })}
      />,
    );

    expect(html).toContain('href="/docs/getting-started/introduction/"');
    expect(html).toContain(">nav.introduction<");
    expect(html).not.toContain(">nav.overview<");
  });

  it("heroLink override: resolves href with locale prefix and label from labelKey (non-default locale)", () => {
    const ctx = makeFakeChromeContext({
      settings: { defaultLocale: "en", headerNav: [{ path: "/docs/getting-started", label: "Docs" }] },
      overrides: { defaultLocale: "en" } as Partial<ChromeContext>,
    });
    const HomePageView = createHomePageView(ctx);
    const html = render(
      <HomePageView
        {...makeProps({
          locale: "ja",
          heroLink: { path: "/docs/getting-started/introduction/", labelKey: "nav.introduction" },
        })}
      />,
    );

    expect(html).toContain('href="/ja/docs/getting-started/introduction/"');
    expect(html).toContain(">nav.introduction<");
  });

  it("minimal config: no headerNav item, no githubUrl — extras render with NO leading separator", () => {
    const ctx = makeFakeChromeContext({
      settings: { headerNav: [], githubUrl: false },
    });
    const HomePageView = createHomePageView(ctx);
    const html = render(
      <HomePageView {...makeProps()} extras={<div class="home-extra">ONLY-EXTRA</div>} />,
    );

    expect(html).toContain('<div class="home-extra">ONLY-EXTRA</div>');
    expect(html).not.toContain('<span class="text-muted">/</span>');
  });

  it("primary link present, no GitHub, extras present: renders exactly ONE separator (not a dangling/double '/')", () => {
    const ctx = makeFakeChromeContext({
      settings: { headerNav: [{ path: "/docs/getting-started", label: "Docs" }], githubUrl: false },
    });
    const HomePageView = createHomePageView(ctx);
    const html = render(
      <HomePageView {...makeProps()} extras={<div class="home-extra">ONLY-EXTRA</div>} />,
    );

    const separatorCount = html.split('<span class="text-muted">/</span>').length - 1;
    expect(separatorCount).toBe(1);
    expect(html).toContain(
      '<span class="text-muted">/</span><div class="home-extra">ONLY-EXTRA</div>',
    );
  });

  it("a falsy conditional extras value (extras={false}) renders no separator and no content", () => {
    const ctx = makeFakeChromeContext({
      settings: { headerNav: [{ path: "/docs/getting-started", label: "Docs" }] },
    });
    const HomePageView = createHomePageView(ctx);
    const html = render(<HomePageView {...makeProps()} extras={false} />);

    expect(html).not.toContain('<span class="text-muted">/</span>');
  });

  it("extras prop takes precedence over ctx.hostBindings.homeExtras", () => {
    const bindingCalls: unknown[] = [];
    const ctx = makeFakeChromeContext({
      overrides: {
        hostBindings: {
          homeExtras: (args) => {
            bindingCalls.push(args);
            return <div class="home-extra">FROM-BINDING</div>;
          },
        },
      } as Partial<ChromeContext>,
    });
    const HomePageView = createHomePageView(ctx);
    const html = render(
      <HomePageView {...makeProps()} extras={<div class="home-extra">FROM-PROP</div>} />,
    );

    expect(html).toContain("FROM-PROP");
    expect(html).not.toContain("FROM-BINDING");
    // The renderer must not even be called when the value prop is supplied —
    // `extras ?? hostBindings.homeExtras?.(...)` short-circuits before the call.
    expect(bindingCalls).toEqual([]);
  });
});
