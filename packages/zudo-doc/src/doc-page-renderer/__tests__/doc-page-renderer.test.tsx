/** @jsxRuntime automatic */
/**
 * Factory tests for createRenderDocPage — standalone chrome suppression (#2395).
 *
 * Verifies that the factory correctly derives hideSidebar / hideToc from the
 * standalone frontmatter flag (pre-1.0 scaffold derivation).
 */

import { describe, expect, it } from "vitest";
import type { Description } from "@takazudo/zfb/zudo-react";
import type { JSX } from "@takazudo/zfb/zudo-react/jsx-runtime";
import { DocHistoryBoundary } from "../../doc-history-area/index.js";
import { createRenderDocPage } from "../index.js";
import type { RenderDocPageOptions } from "../index.js";
import type { DocPageEntryProps } from "../../doc-page-props/index.js";
import { makeDocEntry, makePreparedEntry } from "../../__tests__/fixtures/doc-entry.js";
import type { ChromeContext } from "../../factory-context/index.js";
import { makeFakeChromeContext } from "../../__tests__/fixtures/fake-chrome-context.js";
import { deriveGetUnavailableVersions } from "../../chrome/derive.js";
import type { NoteTrayIndexProps } from "../../nav-indexing/note-tray-index.js";
import { renderSsr } from "../../__tests__/helpers/zudo-react.js";
import { agentPageKey } from "../../agent-docs/identity.js";

// ---------------------------------------------------------------------------
// Minimal fakes factory
// ---------------------------------------------------------------------------

// The refactored createRenderDocPage derives its bag from the unified
// ChromeContext and rebuilds DocPageShell / DocContentHeader / … from it
// (FACTORIES #2424). renderDocPage still returns the DocPageShell ELEMENT (the
// component is not invoked), so the props the test inspects (hideSidebar /
// hideToc / sidebarPersistKey) ride on the returned vnode unchanged.
function makeDeps(overrides: Partial<ChromeContext> = {}): ChromeContext {
  return makeFakeChromeContext({ overrides });
}

function makeEntryProps(
  data: Record<string, unknown> = {},
  format: "md" | "mdx" | "tsx" = "mdx",
): DocPageEntryProps {
  const entry = makeDocEntry("test-page", { title: "Test Page", ...data }, { format });
  return {
    kind: "entry",
    entry,
    prepared: makePreparedEntry(entry),
    breadcrumbs: [],
    prev: null,
    next: null,
    headings: [],
  };
}

const opts: RenderDocPageOptions = { locale: "en" };

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("createRenderDocPage — standalone chrome suppression", () => {
  it("standalone: true → hideSidebar true, hideToc true, sidebarPersistKey undefined", () => {
    const renderDocPage = createRenderDocPage(makeDeps());
    const vnode = renderDocPage(makeEntryProps({ standalone: true }), opts) as Description;
    expect(vnode.props["hideSidebar"]).toBe(true);
    expect(vnode.props["hideToc"]).toBe(true);
    expect(vnode.props["sidebarPersistKey"]).toBeUndefined();
  });

  it("hide_sidebar: true only → hideSidebar true, hideToc falsy", () => {
    const renderDocPage = createRenderDocPage(makeDeps());
    const vnode = renderDocPage(makeEntryProps({ hide_sidebar: true }), opts) as Description;
    expect(vnode.props["hideSidebar"]).toBe(true);
    expect(vnode.props["hideToc"]).toBeFalsy();
  });

  it("hide_toc: true only → hideToc true, hideSidebar falsy", () => {
    const renderDocPage = createRenderDocPage(makeDeps());
    const vnode = renderDocPage(makeEntryProps({ hide_toc: true }), opts) as Description;
    expect(vnode.props["hideToc"]).toBe(true);
    expect(vnode.props["hideSidebar"]).toBeFalsy();
  });

  it("no flags → both falsy", () => {
    const renderDocPage = createRenderDocPage(makeDeps());
    const vnode = renderDocPage(makeEntryProps(), opts) as Description;
    expect(vnode.props["hideSidebar"]).toBeFalsy();
    expect(vnode.props["hideToc"]).toBeFalsy();
  });

  it.each([
    ["md", ".md"],
    ["mdx", ".mdx"],
    // A tsx entry has no Markdown source extension; the manifest `ext` (when
    // present) supplies it downstream (#4708).
    ["tsx", undefined],
  ] as const)(
    "passes the %s entry format's extension to DocHistoryArea",
    (format, ext) => {
      const props = makeEntryProps({}, format);

      const renderDocPage = createRenderDocPage(makeDeps());
      const vnode = renderDocPage(props, {
        locale: "en",
        docHistoryContentDir: "src/content/docs",
      }) as Description;
      const historySlot = vnode.props["docHistorySlot"] as Description;

      expect(historySlot.props["sourceFileExt"]).toBe(ext);
    },
  );
});

describe("createRenderDocPage — reserveTocSpace resolution", () => {
  function reserveOf(
    data: Record<string, unknown>,
    settings?: Record<string, unknown>,
  ): { hideToc: unknown; reserveTocSpace: unknown } {
    const vnode = createRenderDocPage(
      makeFakeChromeContext(settings ? { settings } : {}),
    )(makeEntryProps(data), opts) as Description;
    return {
      hideToc: vnode.props["hideToc"],
      reserveTocSpace: vnode.props["reserveTocSpace"],
    };
  }

  it("defaults to true when the project option and the page field are omitted", () => {
    expect(reserveOf({}).reserveTocSpace).toBe(true);
  });

  it("follows an explicit project true or false", () => {
    expect(reserveOf({}, { reserveTocSpace: true }).reserveTocSpace).toBe(true);
    expect(reserveOf({}, { reserveTocSpace: false }).reserveTocSpace).toBe(false);
  });

  it("lets page frontmatter override the project in both directions", () => {
    expect(
      reserveOf({ reserve_toc_space: false }, { reserveTocSpace: true }).reserveTocSpace,
    ).toBe(false);
    expect(
      reserveOf({ reserve_toc_space: true }, { reserveTocSpace: false }).reserveTocSpace,
    ).toBe(true);
  });

  it("keeps an authored entry's reservation independent of hide_toc and standalone", () => {
    const hidden = reserveOf({ hide_toc: true, reserve_toc_space: true });
    expect(hidden.hideToc).toBe(true);
    expect(hidden.reserveTocSpace).toBe(true);

    const standalone = reserveOf({ standalone: true });
    expect(standalone.hideToc).toBe(true);
    expect(standalone.reserveTocSpace).toBe(true);

    const standaloneOptOut = reserveOf(
      { standalone: true, reserve_toc_space: false },
      { reserveTocSpace: true },
    );
    expect(standaloneOptOut.hideToc).toBe(true);
    expect(standaloneOptOut.reserveTocSpace).toBe(false);
  });

  it("gives a generated category index the project setting and no page frontmatter", () => {
    const omitted = createRenderDocPage(makeDeps())(
      {
        kind: "autoIndex",
        autoIndex: {
          slug: "guides/section",
          label: "Section",
          position: 0,
          hasPage: false,
          children: [],
        },
        breadcrumbs: [],
        prev: null,
        next: null,
      },
      opts,
    ) as Description;
    expect(omitted.props["kind"]).toBe("autoIndex");
    expect(omitted.props["reserveTocSpace"]).toBe(true);
    expect(omitted.props["hideToc"]).toBeFalsy();

    const optedOut = createRenderDocPage(
      makeFakeChromeContext({ settings: { reserveTocSpace: false } }),
    )(
      {
        kind: "autoIndex",
        autoIndex: {
          slug: "guides/section",
          label: "Section",
          position: 0,
          hasPage: false,
          children: [],
        },
        breadcrumbs: [],
        prev: null,
        next: null,
      },
      opts,
    ) as Description;
    expect(optedOut.props["reserveTocSpace"]).toBe(false);
  });
});

describe("createRenderDocPage — agent Markdown alternate eligibility", () => {
  it("uses the actual locale and frontmatter route override under a non-root base", () => {
    const ctx = makeFakeChromeContext({
      settings: { agentExport: true, copyMarkdown: true, base: "/manual/", defaultLocale: "ja" },
      overrides: {
        withBase: (path: string) =>
          path === "/" ? "/manual/" : `/manual${path}`,
        docsUrl: (slug, locale) => `/manual/${locale}/docs/${slug}/`,
        absoluteUrl: (path) => `https://docs.example.com${path}`,
      },
    });
    const vnode = createRenderDocPage(ctx)(
      makeEntryProps({ slug: "frontmatter-route" }),
      { locale: "ja" },
    ) as Description;
    const pageKey = agentPageKey("ja", "frontmatter-route");

    expect(vnode.props["alternateLinks"]).toEqual([
      {
        rel: "alternate",
        type: "text/markdown",
        href: `/manual/agent/v1/pages/${pageKey}.md`,
      },
    ]);
    expect(copySource(vnode)).toEqual({
      artifactUrl: `/manual/agent/v1/pages/${pageKey}.md`,
      pageUrl: "https://docs.example.com/manual/ja/docs/frontmatter-route/",
    });
  });

  const copySource = (page: Description) =>
    (page.props["contentHeaderSlot"] as Description | undefined)?.props["copyMarkdownSource"];

  it.each([
    [undefined, undefined, true],
    [undefined, false, false],
    [undefined, true, true],
    [false, undefined, false],
    [false, false, false],
    [false, true, true],
    [true, undefined, true],
    [true, false, false],
    [true, true, true],
  ])("resolves global %s and page %s to visible %s", (copyMarkdown, pageSetting, visible) => {
    const ctx = makeFakeChromeContext({ settings: { agentExport: true, copyMarkdown } });
    const page = createRenderDocPage(ctx)(makeEntryProps({ copy_markdown: pageSetting }), opts) as Description;
    const artifactUrl = `/agent/v1/pages/${agentPageKey("en", "test-page")}.md`;

    expect(page.props["alternateLinks"]).toEqual([{ rel: "alternate", type: "text/markdown", href: artifactUrl }]);
    expect(copySource(page)).toEqual(visible ? { artifactUrl, pageUrl: "/en/docs/test-page" } : undefined);
  });

  it("ignores the page opt-in without export and omits automatic index actions", () => {
    const ctx = makeFakeChromeContext({ settings: { agentExport: false } });
    const page = createRenderDocPage(ctx)(makeEntryProps({ copy_markdown: true }), opts) as Description;
    expect(copySource(page)).toBeUndefined();
    expect(page.props["alternateLinks"]).toBeUndefined();

    const withExport = makeFakeChromeContext({ settings: { agentExport: true } });
    const index = createRenderDocPage(withExport)({
      kind: "autoIndex", autoIndex: { slug: "index", label: "Index", position: 0, hasPage: false, children: [] },
      breadcrumbs: [], prev: null, next: null,
    }, opts) as Description;
    expect(copySource(index)).toBeUndefined();
    expect(index.props["alternateLinks"]).toBeUndefined();
  });

  it.each([
    ["draft", { draft: true }],
    ["unlisted", { unlisted: true }],
    ["search excluded", { search_exclude: true }],
    ["metadata-only category", { category_no_page: true }],
  ])("omits the alternate for %s entries", (_label, excluded) => {
    const ctx = makeFakeChromeContext({ settings: { agentExport: true, copyMarkdown: true } });
    const vnode = createRenderDocPage(ctx)(
      makeEntryProps({ ...excluded, copy_markdown: true }),
      opts,
    ) as Description;

    expect(vnode.props["alternateLinks"]).toBeUndefined();
    expect(copySource(vnode)).toBeUndefined();
  });

  it.each([
    ["fallback content", { isFallback: true }],
    ["versioned content", { version: { slug: "1.0" } }],
  ])("omits the alternate for %s", (_label, options) => {
    const ctx = makeFakeChromeContext({ settings: { agentExport: true, copyMarkdown: true } });
    const vnode = createRenderDocPage(ctx)(
      makeEntryProps({ copy_markdown: true }),
      { locale: "en", ...options },
    ) as Description;

    expect(vnode.props["alternateLinks"]).toBeUndefined();
    expect(copySource(vnode)).toBeUndefined();
  });
});

describe("createRenderDocPage — NoteTrayIndex MDX registration", () => {
  it.each([
    { name: "latest", locale: "en", version: undefined, expectedHref: "/en/docs/notes/one" },
    { name: "localized", locale: "ja", version: undefined, expectedHref: "/ja/docs/notes/one" },
    { name: "versioned", locale: "en", version: "1.0", expectedHref: "/v/1.0/en/docs/notes/one" },
  ])("renders the component on $name pages", ({ locale, version, expectedHref }) => {
    const navDocs = [
      { id: "notes", data: { title: "Notes", category_shape: "note-tray" } },
      { id: "notes/one", data: { title: "One" } },
    ];
    const tree = [{
      slug: "notes",
      label: "Notes",
      href: `/${locale}/docs/notes`,
      hasPage: true,
      position: 1,
      shape: "note-tray" as const,
      noteTrayDated: false,
      children: [{
        slug: "notes/one",
        label: "One",
        href: `/${locale}/docs/notes/one`,
        hasPage: true,
        position: 1,
        rank: 1,
        children: [],
      }],
    }];
    const findNode = (nodes: typeof tree, slug: string): (typeof tree)[number] | undefined => {
      for (const node of nodes) {
        if (node.slug === slug) return node;
      }
    };
    const ctx = makeFakeChromeContext({
      overrides: {
        resolveNavSource: (() => ({ navDocs, docs: navDocs, categoryMeta: new Map() })) as never,
        buildNavTree: (() => tree) as never,
        findNode: findNode as never,
      },
    });
    const props = makeEntryProps({ slug: "notes" });
    props.prepared = makePreparedEntry(props.entry, {
      Content: (({ components }: { components: Record<string, unknown> }) => {
        const Component = components.NoteTrayIndex as (props: Record<string, unknown>) => JSX.Element;
        return <Component />;
      }) as never,
    });

    const page = createRenderDocPage(ctx)(props, {
      locale,
      version: version ? { slug: version } : undefined,
    }) as Description;
    const content = page.props.contentSlot as Description;
    const bound = (content.type as (props: Record<string, unknown>) => Description)(content.props);
    const rendered = (bound.type as (props: Record<string, unknown>) => Description)(bound.props);
    const noteTrayProps = rendered.props as unknown as NoteTrayIndexProps;
    const html = renderSsr(
      (rendered.type as (props: NoteTrayIndexProps) => JSX.Element)(noteTrayProps),
    );

    expect(noteTrayProps.locale).toBe(locale);
    expect(noteTrayProps.items[0]?.href).toBe(expectedHref);
    expect(html).toContain(`href="${expectedHref}"`);
    expect(html).toContain("One");
  });
});

// ---------------------------------------------------------------------------
// unavailableVersions client payload (epic #3242, #3243)
// ---------------------------------------------------------------------------

describe("createRenderDocPage — unavailableVersions payload", () => {
  it("passes a non-empty unavailable set for a latest-only slug", () => {
    const resolveNavSource = (_locale: string, versionSlug: string) =>
      versionSlug === "v1"
        ? { docs: [{ id: "test-page", data: {} }], navDocs: [], categoryMeta: new Map() }
        : { docs: [], navDocs: [], categoryMeta: new Map() };
    const ctx = makeFakeChromeContext({
      settings: { versions: [{ slug: "v1" }, { slug: "v2" }] },
      overrides: { resolveNavSource: resolveNavSource as never },
    });
    const renderDocPage = createRenderDocPage(ctx);
    const vnode = renderDocPage(makeEntryProps(), opts) as Description;

    const real = deriveGetUnavailableVersions(ctx)("test-page", "en");
    expect(real).toEqual(new Set(["v2"]));
    expect(vnode.props["unavailableVersions"]).toEqual(real);
  });

  it("passes an empty unavailable set for a slug shared by every version", () => {
    const resolveNavSource = () => ({
      docs: [{ id: "test-page", data: {} }],
      navDocs: [],
      categoryMeta: new Map(),
    });
    const ctx = makeFakeChromeContext({
      settings: { versions: [{ slug: "v1" }, { slug: "v2" }] },
      overrides: { resolveNavSource: resolveNavSource as never },
    });
    const renderDocPage = createRenderDocPage(ctx);
    const vnode = renderDocPage(makeEntryProps(), opts) as Description;

    const real = deriveGetUnavailableVersions(ctx)("test-page", "en");
    expect(real).toEqual(new Set());
    expect(vnode.props["unavailableVersions"]).toEqual(real);
  });

  it("passes undefined (no attribute) when versioning is not configured", () => {
    // makeDeps() fixture default already sets settings.versions: false.
    const ctx = makeDeps();
    const renderDocPage = createRenderDocPage(ctx);
    const vnode = renderDocPage(makeEntryProps(), opts) as Description;

    expect(deriveGetUnavailableVersions(ctx)("test-page", "en")).toBeUndefined();
    expect(vnode.props["unavailableVersions"]).toBeUndefined();
  });

  it("computes a different (correct) answer for a non-default locale", () => {
    // applyDefaultLocaleOnlyFilter changes the answer for non-default
    // locales — the slug exists per-locale in "en" only.
    const resolveNavSource = (locale: string) =>
      locale === "en"
        ? { docs: [{ id: "test-page", data: {} }], navDocs: [], categoryMeta: new Map() }
        : { docs: [], navDocs: [], categoryMeta: new Map() };
    const ctx = makeFakeChromeContext({
      settings: { versions: [{ slug: "v1" }] },
      overrides: { resolveNavSource: resolveNavSource as never },
    });
    const renderDocPage = createRenderDocPage(ctx);
    const vnode = renderDocPage(makeEntryProps(), {
      locale: "ja",
    }) as Description;

    const real = deriveGetUnavailableVersions(ctx)("test-page", "ja");
    expect(real).toEqual(new Set(["v1"]));
    expect(vnode.props["unavailableVersions"]).toEqual(real);
  });
});

describe("createRenderDocPage — hreflang locale alternates (#4787)", () => {
  const alternates = [
    { hreflang: "en", url: "/docs/test-page/" },
    { hreflang: "ja", url: "/ja/docs/test-page/" },
    { hreflang: "x-default", url: "/docs/test-page/" },
  ];

  function render(
    options: RenderDocPageOptions,
    absoluteUrl: (path: string) => string | undefined = (path) => `https://example.com${path}`,
  ) {
    const calls: Array<[string, string]> = [];
    const renderDocPage = createRenderDocPage(
      makeDeps({
        absoluteUrl,
        getDocLocaleAlternates: (slug: string, locale: string) => {
          calls.push([slug, locale]);
          return alternates;
        },
      } as Partial<ChromeContext>),
    );
    const vnode = renderDocPage(makeEntryProps(), options) as Description;
    return { localeAlternates: vnode.props["localeAlternates"], calls };
  }

  it("passes absolute alternates for a latest entry page", () => {
    const { localeAlternates, calls } = render({ locale: "ja" });
    expect(calls).toEqual([["test-page", "ja"]]);
    expect(localeAlternates).toEqual([
      { hreflang: "en", href: "https://example.com/docs/test-page/" },
      { hreflang: "ja", href: "https://example.com/ja/docs/test-page/" },
      { hreflang: "x-default", href: "https://example.com/docs/test-page/" },
    ]);
  });

  it("passes nothing for a fallback page", () => {
    const { localeAlternates, calls } = render({ locale: "ja", isFallback: true });
    expect(localeAlternates).toBeUndefined();
    expect(calls).toEqual([]);
  });

  it("passes nothing without siteUrl", () => {
    const { localeAlternates } = render({ locale: "en" }, () => undefined);
    expect(localeAlternates).toBeUndefined();
  });
});

describe("article utility placement", () => {
  function renderArticle(settings = {}, data = {}, DocHistory: unknown = DocHistoryBoundary) {
    const ctx = makeFakeChromeContext({
      settings: {
        agentExport: true,
        githubUrl: "https://github.com/example/docs",
        bodyFootUtilArea: { viewSourceLink: true },
        ...settings,
      },
      overrides: { hostBindings: { DocHistory } } as Partial<ChromeContext>,
    });
    const page = createRenderDocPage(ctx)(makeEntryProps(data, "md"), {
      locale: "ja", docHistoryContentDir: "src/content/docs-ja",
    }) as Description;
    return {
      utilities: (page.props["contentHeaderSlot"] as Description).props["utilities"],
      footer: page.props["docHistorySlot"],
    };
  }

  it("moves the locale-specific source and history into the header only once", () => {
    const { utilities, footer } = renderArticle();
    expect(footer).toBeNull();
    expect(utilities).toMatchObject({
      sourceUrl: "https://github.com/example/docs/blob/HEAD/src/content/docs-ja/test-page.md",
      history: { locale: "ja", displayLocale: "ja", slug: "test-page" },
    });
  });

  it("keeps dates-only, excluded and generated pages free of invalid history actions", () => {
    expect(renderArticle({ docHistoryUi: false }).utilities).toMatchObject({
      history: undefined, sourceUrl: expect.stringContaining("/docs-ja/test-page.md"),
    });
    expect(renderArticle({ docHistoryExclude: ["test-page"] }).utilities).toBeNull();
    expect(renderArticle({}, { generated: true }).utilities).toBeUndefined();
    expect(renderArticle({}, { doc_history: false }).utilities).toMatchObject({
      history: undefined, sourceUrl: expect.stringContaining("/docs-ja/test-page.md"),
    });
    expect(renderArticle({ bodyFootUtilArea: false }).utilities).toMatchObject({
      history: undefined, sourceUrl: null,
    });
    expect(renderArticle({ bodyFootUtilArea: { docHistory: false, viewSourceLink: true } }).utilities)
      .toMatchObject({ history: undefined, sourceUrl: expect.stringContaining("/docs-ja/test-page.md") });
  });

  it("keeps the original utility area for opted-out pages and custom history bindings", () => {
    for (const page of [renderArticle({}, { copy_markdown: false }), renderArticle({}, {}, () => null)]) {
      expect(page.utilities).toBeUndefined();
      expect(page.footer).toBeTruthy();
    }
  });
});
