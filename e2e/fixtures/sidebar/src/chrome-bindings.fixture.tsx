/** @jsxRuntime automatic */
// Fixture-owned override: setup-fixtures.sh materializes this file through its
// existing SRC_SINGLE_FILES override seam. Preserve all showcase bindings and
// add only an isolated editorial sidebar section; the drift guard checks the
// root source as an ordered subsequence, with no allowlist exception.
import type { SidebarsConfig } from "@takazudo/zudo-doc/sidebar-utils";
// The showcase's real host-bound chrome slots — the sanctioned
// `chromeBindingsModule` seam (ADR "Host-callables channel — chromeBindingsModule",
// packages/zudo-doc/docs/adr/route-injection-seam.md; #2501). Wired via
// `settings.chromeBindingsModule` in zfb.config.ts, this module is re-exported
// through the `virtual:zudo-doc-chrome-bindings` module the routes plugin
// registers, and consumed by:
//   - the 4 self-contained doc-route stubs (pages/docs/[[...slug]].tsx and its
//     [locale]/v/** variants), which call `createChromeLoader(payload, chromeBindings)`;
//   - the minimal `pages/lib/_chrome.ts` (home-page HomePageView consumer).
//
// This is the direct successor of the deleted `pages/lib/_chrome.ts`'s
// `hostBindings` object (epic zudolab/zudo-doc#2651, Wave 6 #2661) — same real
// bindings (SearchWidget, git-history manifest, sidebars config, frontmatter
// renderers/builder, footer tag loader + vocabulary, body-end islands,
// DocHistory island, and the showcase MDX content overrides), just moved from
// a `createChrome(...)`-calling module to a plain bindings-exporting one (the
// route context / chrome loader itself now lives at each consumer, per
// the locked self-contained-stub shape — #2653 decision wave).

import type { Child } from "@takazudo/zfb/zudo-react";
import { defineChromeBindings } from "@takazudo/zudo-doc/chrome-bindings";
import type { DocsBridge } from "@takazudo/zudo-doc/route-context";
import type { ChromeHostBindings } from "@takazudo/zudo-doc/factory-context";

import { settings } from "@/config/settings";
import { defaultLocale } from "@/config/i18n";
import { tagVocabulary } from "@/config/tag-vocabulary";
import sidebars from "@/config/sidebars";
import { frontmatterRenderers } from "@/config/frontmatter-preview-renderers";
import { createBuildFrontmatterPreviewEntries } from "@takazudo/zudo-doc/frontmatter-preview-data";
import { defaultFrontmatterPreviewIgnoreKeys } from "@takazudo/zudo-doc/frontmatter-preview-defaults";
import { collectTags } from "@/utils/tags";
import { toRouteSlug } from "@takazudo/zudo-doc/slug";
import type { DocPageEntry } from "@takazudo/zudo-doc/doc-page-props";
import { mergeLocaleDocs } from "@takazudo/zudo-doc/locale-merge";
import { isDefaultLocaleOnlyPath } from "@/utils/base";

import { memoizeDerived } from "@takazudo/zudo-doc/nav-source-cache";
import { SearchWidget } from "../pages/lib/_search-widget";
import { BodyEndIslands as BodyEndIslandsSeam } from "../pages/lib/_body-end-islands";
import { DetailsWrapper } from "../pages/lib/_details";
import { PresetGeneratorFallback } from "../pages/lib/_preset-generator";
import { HomeHeroExample } from "../pages/lib/_home-hero-example";
import { DocHistoryBoundary as DocHistory } from "@takazudo/zudo-doc/doc-history-area";
// SSR author + date metadata — `#doc-history-meta` is the build-time manifest
// alias (esbuild-inlined, no fs). Static import is load-bearing for the island
// scanner chain noted below.
import docHistoryMeta from "#doc-history-meta";
import { createUmbrellaChrome } from "@/lib/learn-chrome";
import { learnNavigation, type UmbrellaNavigation } from "@/lib/learn-navigation";

// ---------------------------------------------------------------------------
// Frontmatter-preview entry builder (moved verbatim from the former
// pages/lib/_frontmatter-preview-data.ts, deleted — it existed only to feed
// this binding). Threaded as hostBindings.buildFrontmatterPreviewEntries.
// ---------------------------------------------------------------------------

const buildFrontmatterPreviewEntries = createBuildFrontmatterPreviewEntries({
  frontmatterPreview: settings.frontmatterPreview,
  defaultIgnoreKeys: defaultFrontmatterPreviewIgnoreKeys,
});

// ---------------------------------------------------------------------------
// Footer tag loader (host-side; moved verbatim from the former
// _footer-with-defaults.tsx via the deleted pages/lib/_chrome.ts). Reads the
// request's docs through the `stableDocs` bridge the footer passes in and
// aggregates tags per locale, memoized on the bridge's identity-stable arrays.
// Threaded as hostBindings.loadTagsForLocale.
// ---------------------------------------------------------------------------

function loadTagsForLocale(lang: string, stableDocs: DocsBridge) {
  if (lang === defaultLocale) {
    const baseDocs = stableDocs("docs");
    return memoizeDerived([baseDocs], "footerTaglist;default", () => {
      const docs: DocPageEntry[] = baseDocs.filter(
        (d) => !d.data.draft && !d.data.unlisted && !d.data.category_no_page,
      );
      const tagMap = collectTags(
        docs,
        (entryId, data) => data.slug ?? toRouteSlug(entryId),
      );
      return [...tagMap.values()].sort((a, b) => a.tag.localeCompare(b.tag, lang));
    });
  }
  const baseDocs = stableDocs("docs");
  const localeDocs = stableDocs(`docs-${lang}`);
  return memoizeDerived([baseDocs, localeDocs], `footerTaglist;${lang}`, () => {
    const result = mergeLocaleDocs({
      baseDocs: baseDocs.filter((d) => !d.data.draft),
      localeDocs: localeDocs.filter((d) => !d.data.draft),
      applyDefaultLocaleOnlyFilter: true,
      isDefaultLocaleOnlyPath,
    });
    const docs: DocPageEntry[] = result.docs.filter((d) => !d.data.category_no_page);
    const tagMap = collectTags(
      docs,
      (entryId, data) => data.slug ?? toRouteSlug(entryId),
    );
    return [...tagMap.values()].sort((a, b) => a.tag.localeCompare(b.tag, lang));
  });
}

// ---------------------------------------------------------------------------
// Showcase MDX content overrides (host-bound; identical to the former
// pages/_mdx-components.ts `extras` block — kept in lockstep). Threaded via
// hostBindings.mdxExtras; the package factory merges them over its defaults.
// ---------------------------------------------------------------------------

/** MDX-tag stub: renders nothing as a zudo-react null child. */
const MdxStub = (_props: unknown) => null;

/** SSR pass-through for `<Island when=…>` — renders children, ignores `when`. */
function IslandWrapper(props: {
  when?: "load" | "idle" | "visible" | "media";
  children?: Child;
}): Child {
  return props.children ?? null;
}

const mdxExtras = {
  Details: DetailsWrapper,
  SmartBreak: MdxStub,
  Island: IslandWrapper,
  PresetGenerator: PresetGeneratorFallback,
  HomeHeroExample,
  Avatar: MdxStub,
  Button: MdxStub,
  Card: MdxStub,
  MyComponent: MdxStub,
  PageLayout: MdxStub,
};

// ---------------------------------------------------------------------------
// The host's real bindings (the 10 ChromeHostBindings slots). Built via
// `defineChromeBindings` (#2694/#2695) so each slot is checked against its
// real call-side prop contract at compile time — see
// `packages/zudo-doc/src/chrome-bindings.ts` for the rationale.
// ---------------------------------------------------------------------------

// The copied showcase sidebars cap header sections. This fixture keeps Guides
// and Getting Started editorial so the full-forest scroll regression stays
// reachable. Notes and Bounded are configured ceilings.
Object.assign(sidebars, {
  "getting-started": [],
  guides: [],
  notes: { items: [], scopeRoot: "configured" },
  bounded: {
    items: [{ type: "autogenerated", dirName: "bounded" }],
    initialPath: [0, 0],
    initialPathMode: "node",
    scopeRoot: "configured",
  },
  editorial: {
    contextId: "editorial-browser-fixture",
    items: [
      {
        type: "category",
        label: "Utility reference",
        items: [
          {
            type: "category",
            label: "Surfaces & borders",
            items: [
              {
                type: "category",
                label: "Color recipes",
                collapsed: true,
                items: ["editorial/background", "editorial/border"],
              },
              {
                type: "category",
                label: "Outline recipes",
                collapsed: true,
                items: ["editorial/outline"],
              },
            ],
          },
          {
            type: "category",
            label: "Motion recipes",
            collapsed: true,
            items: ["editorial/motion"],
          },
        ],
      },
    ],
    initialPath: [0, 0],
  },
  // Page-backed section roots: the baseline keeps the linked Surfaces & borders row.
  wind: {
    items: [{ type: "autogenerated", dirName: "wind" }],
    initialPath: [0, 0],
    initialPathMode: "node",
  },
  "content-data": {
    contextId: "content-data-cross-section",
    items: [
      "content-data/local-sibling",
      {
        type: "doc",
        id: "markdown-features",
        label: "Signposted page with a very long wrapped title that must stay inside the row",
      },
      "content-data-extra/alias",
      { type: "link", label: "External reference", href: "https://example.com/docs" },
      { type: "doc", id: "missing/nowhere", label: "Missing page" },
      "content-data/alpha",
    ],
  },
} satisfies SidebarsConfig);

const baseBindings = defineChromeBindings({
  SearchWidget,
  docHistoryMeta,
  sidebarsConfig: sidebars,
  frontmatterRenderers,
  buildFrontmatterPreviewEntries,
  loadTagsForLocale,
  tagVocabulary,
  BodyEndIslands: BodyEndIslandsSeam,
  DocHistory,
  mdxExtras,
});

// Learn is one linked hierarchy: Guides, Components and Markdown Features keep
// their complete native subtrees beneath the Learn landing row. The paired
// Header/Sidebar replacements reuse every binding above unchanged. They read
// the docs, so they are built per content revision from its route context.
const umbrellaNavigations: UmbrellaNavigation[] = [learnNavigation];
// The fixture has no Learn content (so Learn sections stay native); Atlas
// exercises the same production helper with fixture-owned sections.
umbrellaNavigations.push({ root: "atlas", branches: ["atlas-maps", "atlas-routes"] });

export const chromeBindings: ChromeHostBindings = {
  ...baseBindings,
  routeBindings: (routeCtx) =>
    defineChromeBindings(createUmbrellaChrome(routeCtx, baseBindings, umbrellaNavigations)),
};
