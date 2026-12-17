import { assertCategoryIcons } from "./config-assertions/category-icons.js";
/**
 * `@takazudo/zudo-doc/preset` — the package-first config preset.
 *
 * `zudoDocPreset()` returns the zfb config fragment that every zudo-doc
 * project previously hand-wrote in its `zfb.config.ts` (collections loop,
 * markdown.features, class-mode codeHighlight, resolveMarkdownLinks,
 * stripMdExt, trailingSlash, minifyHtml, integration plugins, and the
 * package-owned wind preset). The host config spreads this fragment into
 * `defineConfig` and supplies project-specific shell fields (`port`, `bundle`,
 * `base`, `adapter`, and an optional top-level `wind` override).
 *
 * ──────────────────────────────────────────────────────────────────────────
 * NODE-BUILTIN-FREE EVAL GRAPH (non-negotiable — guarded by a unit test)
 * ──────────────────────────────────────────────────────────────────────────
 * zfb evaluates the config module through esbuild with `--platform=neutral`
 * (mirrors zfb's `loader.rs:277`); a transitive `node:*` import fails the
 * load. This preset is the central node in that eval graph, so it MUST stay
 * free of `node:*` builtins:
 *
 *   - The signature takes `buildDocsSchema` and `directiveVocabulary` as
 *     INPUTS rather than importing the project's `src/config/*` singletons.
 *     Those singletons (`settings`, `tag-vocabulary`, `docs-schema`) are
 *     already pulled into the config eval at the call site; re-importing them
 *     here would (a) double-import the singletons and (b) risk dragging a
 *     `node:*` dependency into this module's own import graph.
 *   - Plugins are emitted as **bare-specifier descriptors**
 *     (`{ name: "@takazudo/zudo-doc/plugins/<x>", options }`), NEVER imported
 *     plugin functions. zfb's plugin runtime loads each `name` as a module
 *     specifier and dispatches lifecycle hooks against it; importing the
 *     plugin modules here would pull their `node:fs` / `node:path` graph into
 *     the config eval.
 *   - Runtime dependencies are `zod` (for `z.toJSONSchema`) and zfb's
 *     `definePreset` helper (for the package-owned wind fragment). Both bundle
 *     cleanly under `--platform=neutral` (verified: zero `node:*`).
 */

import { z } from "zod";
import type { DirectiveSpec, ZfbConfig } from "@takazudo/zfb/config";
import type { DocSourceEntry } from "./doc-sources/types.js";
import type { ColorScheme } from "./color-scheme-utils.js";
import type {
  ContentSignalsConfig,
  AssetViewerIndexingConfig,
  TagVocabularyEntry,
  FaviconConfig,
  HeaderBrandConfig,
  HomeConfig,
} from "./settings.js";
import { assertNoCommaInVersionSlugs } from "./version-availability/index.js";
import {
  assertNoEmptyStringFaviconOrLogo,
  assertValidHeaderBrand,
  assertValidHomeImage,
  assertValidContentSignals,
  assertValidLocaleOgImages,
  assertValidHomeSections,
  assertZdtpBundlingConsistent,
  assertValidSearchMaxBodyLength,
  assertAgentDocsConsistent,
  resolvesBundleZdtp,
  warnAmbiguousDropdownCategoryMatch,
} from "./config-assertions/index.js";
import { zudoDocWindPreset } from "./wind/index.js";
import { defaultColorSchemes } from "./color-schemes-defaults/index.js";
import { resolveConfiguredThemePack } from "./theme-packs-registry/configured-theme-pack.js";
import { getCategoryOrder } from "./nav-scope/index.js";
import { assertValidTagVocabulary } from "./tag-helpers/index.js";

// ---------------------------------------------------------------------------
// Input contract — structurally typed so the preset is portable to every
// `create-zudo-doc`-generated project, not coupled to this repo's exact
// `typeof settings`. Only the fields the preset actually reads are declared.
// ---------------------------------------------------------------------------

/** A single locale's content directory (`settings.locales[code]`). */
export interface PresetLocaleConfig {
  dir: string;
  introMarkdown?: string;
}

/** A single docs version (`settings.versions[n]`). */
export interface PresetVersionConfig {
  slug: string;
  docsDir: string;
  locales?: Record<string, { dir: string }>;
}

export interface PresetChangelogConfig {
  sourceDir: string;
  outputFile: string;
  packageName?: string;
  title?: string;
}

/** Minimal structural header-nav shape needed by preset diagnostics. */
export interface PresetHeaderNavItem {
  label?: string;
  categoryMatch?: string;
  children?: Array<{
    label?: string;
    categoryMatch?: string;
  }>;
}

/**
 * The subset of `settings` the preset reads. Any concrete `typeof settings`
 * (this repo's or a generated project's) is assignable to this — the preset
 * only consumes these fields.
 */
export interface PresetSettings {
  categoryIcons?: import("./category-icons/index.js").CategoryIcons;
  docsDir: string;
  /** Default locale code (the unprefixed docs directory). */
  defaultLocale?: string;
  locales: Record<string, PresetLocaleConfig>;
  versions?: PresetVersionConfig[] | false;
  base: string;
  siteName: string;
  siteDescription: string;
  /** Serializable home prose requires the preparation virtual module even with host routes. */
  home?: HomeConfig;
  /**
   * Home-hero logo. `zudoDocPreset()` doesn't otherwise consume this field —
   * rendering happens in `home-page/index.tsx` against the full `Settings`
   * object — it is carried here only so `assertNoEmptyStringFaviconOrLogo`
   * (`config-assertions/index.ts`) can validate a direct `zudoDocPreset()`
   * call the same way `zudoDoc()` does (#3474).
   */
  logo?: string | false;
  /** Favicon links. Same rationale as {@link PresetSettings.logo} — carried
   *  only for `assertNoEmptyStringFaviconOrLogo` (#3474). */
  favicon?: string | FaviconConfig | false;
  /** Header brand icon. Same rationale as {@link PresetSettings.logo} — carried
   *  only for `assertValidHeaderBrand`; rendering happens in the header. */
  headerBrand?: false | HeaderBrandConfig;
  /** GitHub repository URL used by asset backlink metadata. */
  githubUrl?: string | false;
  /** robots.txt Content Signals. Carried only for `assertValidContentSignals`;
   *  the robots route renders it from the full `Settings`. */
  contentSignals?: ContentSignalsConfig | false;
  siteUrl: string;
  trailingSlash: boolean;
  minifyHtml?: boolean;
  mermaid: boolean;
  /** KaTeX math rendering; when on, the preset swaps `@takazudo/zudo-doc/katex-loader-gate` for the real loader (bare `katex` is not aliased). */
  math?: boolean;
  /** Enable transclusion of other Markdown/MDX files. */
  transclude?: boolean;
  onBrokenMarkdownLinks: "warn" | "error" | "ignore";
  llmsTxt?: boolean;
  /** Generate the package-owned static agent documentation feed. */
  agentExport?: boolean;
  /** Show the Copy Markdown action on eligible document pages by default. */
  copyMarkdown?: boolean;
  /** Enable the stateless read-only MCP endpoint; requires `agentExport: true`. */
  mcp?: boolean;
  /** Top-level categories left out of `<SiteTreeNav />`; the agent export mirrors it. */
  siteTreeNavIgnore?: string[];
  changelogs?: PresetChangelogConfig[] | false;
  /** Metadata fields shown in the doc metadata area. */
  docMetainfoFields?: Array<"created" | "updated" | "author">;
  /** Per-page git history; when on, the preset swaps `@takazudo/zudo-doc/diff-loader-gate` for the real loader (bare `diff` is not aliased). */
  docHistory?: boolean;
  /** Whether the doc history dropdown UI and related artifacts are enabled. */
  docHistoryUi?: boolean;
  /**
   * Mount the package-owned design token panel and its header trigger. Does
   * NOT decide bundling on its own — the zdtp-loader plugin follows
   * `bundleZdtp ?? designTokenPanel` (#4201, #4261).
   */
  designTokenPanel?: boolean;
  /**
   * Bundle `@takazudo/zdtp` into the island build. Omitted → follows
   * `designTokenPanel`. Full contract: `ZudoDocConfig.bundleZdtp` in
   * `config.ts`.
   */
  bundleZdtp?: boolean;
  docHistoryExclude?: string[];
  /** Generate package-owned viewer pages for files under the configured asset directory. */
  assetViewer?: boolean;
  /** Project-public directory containing viewable assets. */
  assetViewerDir?: string;
  /** URL prefix for generated asset viewer pages. */
  assetViewerRoutePrefix?: string;
  /** Relative asset glob patterns excluded from viewer generation. */
  assetViewerExclude?: string[];
  /** Per-output opt-in controls for indexing generated asset-viewer pages. */
  assetViewerIndexing?: AssetViewerIndexingConfig | false;
  /** External document sources baked into nested routes (default `[]`). */
  docSources?: DocSourceEntry[];
  /** Route prefixes served only from the unprefixed default locale. */
  defaultLocaleOnlyPrefixes?: string[];
  /**
   * When `true` (the **default** when omitted — #2404), the preset adds the
   * package-owned route-injection plugin (`@takazudo/zudo-doc/plugins/routes`).
   * Set explicitly to `false` to opt out — only needed for projects shipping
   * their own `pages/*.tsx` stubs for every doc route. When `false` AND doc
   * content is configured (`docsDir` non-empty and/or locales/versions set),
   * a single `console.warn` is emitted per build as a heads-up (the build
   * succeeds). See `docs/adr/route-injection-seam.md`. (#2404)
   */
  packageOwnedRoutes?: boolean;
  /**
   * Project-root-relative path to a host module exporting a named
   * `chromeBindings: ChromeHostBindings` (from `@takazudo/zudo-doc/factory-context`).
   * Only consumed when `packageOwnedRoutes` is on — see `settings.ts` and
   * `docs/adr/route-injection-seam.md` ("Host-callables channel") for the
   * full contract. Omit to keep the injected chrome shim's bindings at their
   * package-default stubs (byte-identical to today).
   */
  chromeBindingsModule?: string;
  /**
   * Project-root-relative path to a host module exporting a named
   * `buildDesignTokenPanelConfig(mode: "light" | "dark")` (#2658). Only
   * consumed when `packageOwnedRoutes` is on and `designTokenPanel` is true
   * — see `settings.ts` for the full contract. Omit to use the package
   * default design-token-panel config (derived from the shipped token
   * manifest + bundled color schemes).
   */
  designTokenPanelConfigModule?: string;
  /** Gate for the `/docs/tags` + `/docs/tags/[tag]` injected routes. */
  docTags?: boolean;
  /** Gate for the SSR `/api/ai-chat` injected route (`prerender: false`). */
  aiAssistant?: boolean;
  /** When `false`, disables zfb's CJK-friendly line-break behaviour.
   *  Absent means "use the engine default" (currently `true`). */
  cjkFriendly?: boolean;
  /**
   * Active theme pack slug (ADR docs/adr/theme-packs.md, Decision 2/7).
   * Threaded into the `@takazudo/zudo-doc/plugins/theme-packs` descriptor's
   * options; the plugin's `setup()` validates it against the resolved
   * registry and throws loudly on an unknown slug. Omitted is normalized by
   * `resolveConfiguredThemePack`: `"graphite"` (also for the `"default"`
   * alias), or `"classic"` when
   * custom `colorSchemes` are passed or `colorMode` is `false`.
   */
  themePack?: string | null;
  /**
   * The resolved `colorMode` setting. Read only to decide the omitted
   * `themePack` (`false` keeps Classic); see {@link themePack}.
   */
  colorMode?: unknown;
  /**
   * Enabled pack slugs, in switcher order (ADR Decision 7). `undefined` = all
   * bundled packs. Threaded into the `@takazudo/zudo-doc/plugins/theme-packs`
   * descriptor's options alongside `themePack`.
   */
  themePacks?: string[];
  /** Header navigation, used for non-throwing dropdown category diagnostics. */
  headerNav?: PresetHeaderNavItem[];
  /**
   * Match-depth cap (characters) for the search index's per-page/asset body
   * text. Threaded into the `@takazudo/zudo-doc/plugins/search-index`
   * descriptor's `maxBodyLength` option and validated by
   * `assertValidSearchMaxBodyLength` (`config-assertions/index.ts`). Full
   * contract: `ZudoDocConfig.searchMaxBodyLength` in `config.ts`.
   */
  searchMaxBodyLength?: number;
}

/**
 * The directives recipe map (`markdown.features.directives`): directive name →
 * either a bare JSX component name string (registered in the host's
 * `pages/_mdx-components.ts`), or a full {@link DirectiveSpec} object when a
 * project needs a non-default shape (`kind: "leaf" | "text"`) or wants to
 * suppress `titleFromLabel`. Mirrors zfb's own `markdown.features.directives`
 * value type 1:1 (widened from a bare-string-only map — zfb 1.1.0's
 * `DirectiveSpec` union was already accepted by the underlying `directives`
 * feature; this alias had just not caught up). Passed in rather than
 * hardcoded so a project can register its own directives without editing the
 * preset; the showcase passes the canonical seven
 * (note/tip/info/warning/danger/caution/details), all in short form.
 */
export type DirectiveVocabulary = Record<string, DirectiveSpec>;

/**
 * The UI-string translation table (`src/config/i18n.ts` `translations`).
 * Locale code → key → translated string. Passed (not imported) so the preset's
 * import graph stays node-builtin-free; rides into the route-context virtual
 * module verbatim when `packageOwnedRoutes` is on. Optional — only consumed by
 * the routes plugin; omitting it makes the virtual module carry `{}`.
 */
export type PresetTranslations = Record<string, Record<string, string>>;

/**
 * The tag vocabulary entries (`src/config/tag-vocabulary.ts`). Serializable
 * data, threaded into the route-context virtual module when
 * `packageOwnedRoutes` is on. Optional — only consumed by the routes plugin.
 */
export type PresetTagVocabularyEntry = TagVocabularyEntry;

/** Arguments to `zudoDocPreset`. */
export interface ZudoDocPresetArgs {
  /** The project's `settings` object (structurally `PresetSettings`). */
  settings: PresetSettings;
  /**
   * The project's `buildDocsSchema` — the zod schema builder from
   * `src/config/docs-schema.ts`. Passed (not imported) so the preset never
   * re-imports the project's `settings` / `tag-vocabulary` singletons, keeping
   * this module's import graph node-builtin-free. Called once; the result is
   * converted to JSON Schema and reused for every collection.
   */
  buildDocsSchema: () => z.ZodType;
  /**
   * The directives recipe map. See {@link DirectiveVocabulary}.
   */
  directiveVocabulary: DirectiveVocabulary;
  /**
   * The host's UI-string translation table. Only consumed when
   * `settings.packageOwnedRoutes` is true (rides into the route-context virtual
   * module). Optional — defaults to `{}`. See {@link PresetTranslations}.
   */
  translations?: PresetTranslations;
  /**
   * The host's tag vocabulary entries. Only consumed when
   * `settings.packageOwnedRoutes` is true. Optional — defaults to `[]`.
   */
  tagVocabulary?: readonly PresetTagVocabularyEntry[];
  /**
   * The host's color-scheme palette map (`src/config/color-schemes.ts`
   * `colorSchemes`). Only consumed when `settings.packageOwnedRoutes` is true
   * — rides into the route-context virtual module so the package-owned routes
   * (incl. `/404`) can emit the correct `--zd-*` CSS custom properties.
   *
   * Serializable JSON (ColorScheme has no function-valued fields), so it
   * round-trips through `JSON.stringify` losslessly.
   *
   * Optional — when absent, package-owned routes fall back to `DEFAULT_SCHEME`
   * (a neutral grey ramp). See `routes/_chrome.tsx`.
   */
  colorSchemes?: Record<string, ColorScheme>;
}

// ---------------------------------------------------------------------------
// Return-fragment shapes — mirror the relevant `ZfbConfig` fields. Kept local
// (not imported from `zfb/config`) so the preset has no value-level dependency
// on the engine package; the host's `defineConfig` enforces the real types
// when the fragment is spread in.
// ---------------------------------------------------------------------------

export interface PresetCollection {
  name: string;
  path: string;
  schema: Record<string, unknown>;
}

export interface PresetPlugin {
  name: string;
  options?: Record<string, unknown>;
}

export interface PresetResolveMarkdownLinks {
  enabled: boolean;
  dirs: Array<{ dir: string; routePrefix: string }>;
  onBrokenLinks: "warn" | "error" | "ignore";
}

export interface PresetMarkdown {
  features: Record<string, boolean | Record<string, unknown>>;
  cjkFriendly?: boolean;
  gfm: { taskListItem: boolean; footnoteDefinition: boolean };
}

/** MCP-only bundler options required for SDK CommonJS dependency resolution. */
export interface PresetBundle {
  mainFields: string[];
}

export interface PresetCodeHighlight {
  mode: "class";
  defaultStylesheet: true;
}

/** The config fragment returned by {@link zudoDocPreset}. */
export interface ZudoDocPresetResult {
  presets: Partial<ZfbConfig>[];
  collections: PresetCollection[];
  plugins: PresetPlugin[];
  /** Present only when MCP is enabled. */
  bundle?: PresetBundle;
  markdown: PresetMarkdown;
  codeHighlight: PresetCodeHighlight;
  resolveMarkdownLinks: PresetResolveMarkdownLinks;
  stripMdExt: boolean;
  trailingSlash: boolean;
  minifyHtml: boolean;
}

// ---------------------------------------------------------------------------
// Preset.
// ---------------------------------------------------------------------------

/**
 * Build the zudo-doc zfb config fragment from project settings.
 *
 * Spread the result into `defineConfig`:
 *
 * ```ts
 * export default defineConfig({
 *   port: 4321,
 *   bundle: { exclude: [...] },
 *   base: settings.base,
 *   adapter: "@takazudo/zfb-adapter-cloudflare",
 *   ...zudoDocPreset({ settings, buildDocsSchema, directiveVocabulary }),
 * });
 * ```
 */
export function zudoDocPreset({
  settings: inputSettings,
  buildDocsSchema,
  directiveVocabulary,
  translations,
  tagVocabulary,
  colorSchemes,
}: ZudoDocPresetArgs): ZudoDocPresetResult {
  assertCategoryIcons(inputSettings);
  // Reject a malformed vocabulary (invalid/duplicate IDs, blank labels, bad
  // locale overrides) at config resolution, before any route is generated.
  assertValidTagVocabulary(tagVocabulary ?? []);
  // Direct preset callers get the same omitted-pack normalization as
  // `zudoDoc()` (which already hands over a concrete slug). Any colorSchemes
  // map other than the package defaults counts as authored data.
  const settings: PresetSettings = {
    ...inputSettings,
    themePack: resolveConfiguredThemePack({
      themePack: inputSettings.themePack,
      colorMode: inputSettings.colorMode,
      customColorSchemes:
        colorSchemes !== undefined && colorSchemes !== null && colorSchemes !== defaultColorSchemes,
    }),
  };
  // `zudoDoc()` (`../config.ts`) already runs this same check, but the
  // preset is itself a documented, directly-spreadable public entry point —
  // a consumer calling `zudoDocPreset()` straight (bypassing `zudoDoc()`)
  // must hit the same comma-free version-slug guard (#3244 codex review
  // finding 2 follow-up; see `version-availability/index.ts`).
  assertNoCommaInVersionSlugs(settings.versions);

  // Same rationale, different guard: `zudoDoc()` (`../config.ts`) already
  // runs this check too, but a consumer calling `zudoDocPreset()` straight
  // (bypassing `zudoDoc()`) must still reject an empty-string `logo`/
  // `favicon` before it silently resolves to "the current document" per the
  // HTML spec (#3471, #3474).
  assertNoEmptyStringFaviconOrLogo(settings);

  // Same rationale: a direct `zudoDocPreset()` caller must reject a malformed
  // `headerBrand` exactly like `zudoDoc()` does.
  assertValidHeaderBrand(settings);

  // Same rationale: a direct `zudoDocPreset()` caller must reject a malformed
  // `home.image` exactly like `zudoDoc()` does.
  assertValidHomeImage(settings);
  assertValidLocaleOgImages(settings);
  assertValidHomeSections(settings);

  // A malformed `contentSignals` would otherwise drop the robots.txt signal silently.
  assertValidContentSignals(settings);

  // Same rationale again: `designTokenPanel: true` + `bundleZdtp: false` mounts
  // the package panel over a stubbed `zdtp-loader` and can only throw at
  // runtime. #4261's reporter calls `zudoDocPreset()` directly, so THIS is the
  // call site that catches them — guarding only `zudoDoc()` would miss it.
  assertZdtpBundlingConsistent(settings);

  // Same rationale again: `zudoDoc()` (`../config.ts`) already runs this
  // check, but #4407's reporter (or any other direct `zudoDocPreset()`
  // caller) must still hit it before the search-index plugin options are
  // built below.
  assertValidSearchMaxBodyLength(settings.searchMaxBodyLength);

  // The directly-callable preset must enforce the MCP/export combination and
  // runtime value guards too; callers can bypass `zudoDoc()` entirely.
  assertAgentDocsConsistent(settings);

  // This diagnostic belongs only to the directly-callable preset. `zudoDoc()`
  // delegates here, so a second call site would emit duplicate warnings.
  warnAmbiguousDropdownCategoryMatch(settings.headerNav);

  // `z.toJSONSchema` is a runtime call but the result is a stable JSON
  // document. Compute it once and reuse the same object across every
  // collection definition.
  const docsSchemaJson = z.toJSONSchema(buildDocsSchema()) as Record<string, unknown>;

  return {
    presets: [zudoDocWindPreset],
    collections: buildCollections(settings, docsSchemaJson),
    plugins: buildPlugins(settings, { translations, tagVocabulary, colorSchemes }),
    ...(settings.mcp === true
      ? { bundle: { mainFields: ["module", "main"] } }
      : {}),
    markdown: {
      features: buildMarkdownFeatures(settings, directiveVocabulary),
      ...(settings.cjkFriendly !== undefined ? { cjkFriendly: settings.cjkFriendly } : {}),
      // zfb's gfm default is conservative — strikethrough, table, and (since
      // zfb 2.5.0) autolinkLiteral on, task lists and footnotes off. A partial
      // object only overrides the keys it names, so the two opted in here are
      // the delta: task lists and footnotes render for real instead of as
      // literal `[ ]` / `[^1]` text (#3197, #3208), and bare URLs autolink via
      // the inherited default.
      gfm: { taskListItem: true, footnoteDefinition: true },
    },
    // zfb class mode keeps renderer output semantic and delegates color to
    // the package's --zfb-hi-* → --zd-syntax-* CSS adapter. Keep the upstream
    // layered stylesheet enabled as the fallback beneath zudo's unlayered CSS.
    codeHighlight: {
      mode: "class",
      defaultStylesheet: true,
    },
    resolveMarkdownLinks: buildResolveMarkdownLinks(settings),
    // Strip `.md` / `.mdx` from in-page `<a href>` so author-written
    // `[label](./other.mdx)` references resolve to the rendered route URL.
    stripMdExt: true,
    trailingSlash: settings.trailingSlash,
    minifyHtml: settings.minifyHtml ?? true,
  };
}

// ---------------------------------------------------------------------------
// Collections — default English + per-locale + per-version (+ version locales).
// ---------------------------------------------------------------------------

function buildCollections(
  settings: PresetSettings,
  docsSchemaJson: Record<string, unknown>,
): PresetCollection[] {
  const collections: PresetCollection[] = [];

  // Default English collection.
  collections.push({ name: "docs", path: settings.docsDir, schema: docsSchemaJson });

  // Per-locale collections (e.g. `docs-ja`).
  for (const [code, config] of Object.entries(settings.locales)) {
    collections.push({ name: `docs-${code}`, path: config.dir, schema: docsSchemaJson });
  }

  // Per-version collections (and their locale variants), if configured.
  if (settings.versions) {
    for (const version of settings.versions) {
      collections.push({
        name: `docs-v-${version.slug}`,
        path: version.docsDir,
        schema: docsSchemaJson,
      });
      if (version.locales) {
        for (const [code, config] of Object.entries(version.locales)) {
          collections.push({
            name: `docs-v-${version.slug}-${code}`,
            path: config.dir,
            schema: docsSchemaJson,
          });
        }
      }
    }
  }

  return collections;
}

// ---------------------------------------------------------------------------
// resolveMarkdownLinks — maps each source dir to its route prefix so JA
// mirrors resolve under `/ja/docs/` and versioned dirs under `/v/<slug>/...`.
// ---------------------------------------------------------------------------

function buildResolveMarkdownLinks(settings: PresetSettings): PresetResolveMarkdownLinks {
  return {
    enabled: true,
    dirs: [
      { dir: settings.docsDir, routePrefix: "/docs/" },
      ...Object.entries(settings.locales).map(([code, locale]) => ({
        dir: locale.dir,
        routePrefix: `/${code}/docs/`,
      })),
      // Versioned collections: each version's EN dir + per-locale dirs.
      ...(settings.versions
        ? settings.versions.flatMap((version) => [
            { dir: version.docsDir, routePrefix: `/v/${version.slug}/docs/` },
            ...Object.entries(version.locales ?? {}).map(([code, locale]) => ({
              dir: locale.dir,
              routePrefix: `/v/${version.slug}/${code}/docs/`,
            })),
          ])
        : []),
    ],
    onBrokenLinks: settings.onBrokenMarkdownLinks,
  };
}

// ---------------------------------------------------------------------------
// markdown.features — the full opt-in block. The three settings-driven knobs
// are `directives` (the passed-in vocabulary), `mermaid`, and `transclude`;
// everything else is a fixed contract for the zudo-doc markdown pipeline.
// ---------------------------------------------------------------------------

export function buildMarkdownFeatures(
  settings: Pick<PresetSettings, "mermaid" | "transclude">,
  directiveVocabulary: DirectiveVocabulary,
): Record<string, boolean | Record<string, unknown>> {
  return {
    // Former-Core directives (next.25 generic `directives` map). Keys are
    // directive names, values are the JSX component names they resolve to
    // (registered in the host's pages/_mdx-components.ts).
    directives: { ...directiveVocabulary },
    mermaid: settings.mermaid,
    ...(settings.transclude ? { transclude: {} } : {}),
    headingMarkerToc: true,
    // Remaining opt-in features (#1804).
    githubAlerts: true,
    readingTime: true,
    codeEnrichment: {},
    // codeTabs accepts the `true` shorthand; <CodeGroup> is registered host-side.
    codeTabs: true,
    // ruby — native `<ruby>` markup from `{base}^{ruby}` caret syntax.
    ruby: true,
    // tocExport — object-typed feature; `true` shorthand is rejected by the
    // Rust loader, so pass `{}`.
    tocExport: {},
    imageDimensions: {},
    // warn-only: failOnBroken=false never fails the build.
    linkValidation: { failOnBroken: false },
    // Hierarchical heading IDs are zudo-doc's sole contract. The host TOC
    // builder mirrors the same allocator so anchors match the rendered IDs.
    headingIds: { strategy: "hierarchical" },
  };
}

// ---------------------------------------------------------------------------
// Plugins — bare-specifier descriptors. zfb's plugin runtime loads each
// `name` as a module specifier and dispatches lifecycle hooks against it;
// these are descriptors, NOT imported functions (that would drag the plugins'
// `node:*` graph into the config eval). All 5 package-shipped plugins resolve
// against `@takazudo/zudo-doc/plugins/*` (relocated in S3). The copy-public
// workaround was removed — zfb >= 0.1.0-next.62 ships native `publicDir`
// (defaults to "public") which replaces it (#2358).
// ---------------------------------------------------------------------------

/**
 * The route-context projection of settings. `docSources` is private,
 * build-local filesystem configuration (it may name home-directory or other
 * absolute paths), so it never enters the route context, browser bundles or
 * export metadata.
 */
function publicRouteSettings(settings: PresetSettings): Record<string, unknown> {
  const { docSources: _private, ...rest } = settings;
  return rest as unknown as Record<string, unknown>;
}

function buildPlugins(
  settings: PresetSettings,
  routeContext: {
    translations?: PresetTranslations;
    tagVocabulary?: readonly PresetTagVocabularyEntry[];
    colorSchemes?: Record<string, ColorScheme>;
  },
): PresetPlugin[] {
  const localeArray = Object.entries(settings.locales).map(([code, locale]) => ({
    code,
    dir: locale.dir,
  }));
  const localeRecord = Object.fromEntries(
    Object.entries(settings.locales).map(([code, locale]) => [code, { dir: locale.dir }]),
  );

  // Effective value: default-on (#2404 — fixes the silent empty build). An
  // omitted field is treated as `true`; explicit `false` stays the opt-out.
  const effectivePackageOwnedRoutes = settings.packageOwnedRoutes ?? true;
  // Asset-only consumers still need the routes plugin for the injected files
  // route, even when they retain host-owned document stubs. Keep this
  // projection flat and serializable so the route plugin can consume it
  // without reaching back into the config-evaluation graph.
  const homeIntro = Boolean(settings.home?.introMarkdown?.trim()) ||
    Object.values(settings.locales).some(locale => Boolean(locale.introMarkdown?.trim()));
  const assetViewer = settings.assetViewer === true;
  const assetViewerDir = settings.assetViewerDir ?? "assets";
  const assetViewerRoutePrefix = settings.assetViewerRoutePrefix ?? "files";
  const assetViewerExclude = settings.assetViewerExclude ?? [];
  // Shared, serialized input for the later search/llms asset-page consumers.
  // Keep this nested because the two plugins intentionally use different
  // shapes for their existing `locales` option (record vs. array). Runtime
  // wrappers add `ctx.projectRoot`; it must not cross this config boundary.
  const assetScan = {
    assetViewer,
    assetViewerIndexing: settings.assetViewerIndexing ?? false,
    assetViewerDir,
    assetViewerRoutePrefix,
    assetViewerExclude,
    base: settings.base,
    locales: localeRecord,
    defaultLocaleOnlyPrefixes: settings.defaultLocaleOnlyPrefixes ?? [],
  };

  // Build-time diagnostic (#2405): when packageOwnedRoutes is on but
  // translations/colorSchemes were not passed, emit ONE actionable warning so
  // consumers know their package-owned routes will render with fallback i18n /
  // grey theme. Emitted only when content is configured (i.e. the routes
  // actually render) and not the false-positive case of a bare config with no
  // docs. Do NOT inspect the filesystem here.
  if (effectivePackageOwnedRoutes) {
    const contentConfiguredForWarn =
      (typeof settings.docsDir === "string" && settings.docsDir.length > 0) ||
      Object.keys(settings.locales).length > 0 ||
      (Array.isArray(settings.versions) && settings.versions.length > 0);
    const translationsMissing =
      !routeContext.translations || Object.keys(routeContext.translations).length === 0;
    const colorSchemesMissing = !routeContext.colorSchemes;
    if (contentConfiguredForWarn && (translationsMissing || colorSchemesMissing)) {
      const missing = [
        ...(translationsMissing ? ["translations"] : []),
        ...(colorSchemesMissing ? ["colorSchemes"] : []),
      ].join(" and/or ");
      console.warn(
        `zudo-doc: packageOwnedRoutes is on but ${missing} were not passed to zudoDocPreset — ` +
          "package-owned routes (incl. /404) will render with fallback i18n/theme. " +
          "Pass them to inherit host bindings.",
      );
    }
  }

  // Build-time diagnostic (#2404): when routes are explicitly turned off AND
  // doc content is configured, emit a single actionable warning. Do NOT inspect
  // the filesystem — this runs inside the config eval; the node-free guard
  // (preset.test.ts) rejects any reachable `node:*` import.
  if (!effectivePackageOwnedRoutes) {
    const contentConfigured =
      (typeof settings.docsDir === "string" && settings.docsDir.length > 0) ||
      Object.keys(settings.locales).length > 0 ||
      (Array.isArray(settings.versions) && settings.versions.length > 0);
    if (contentConfigured) {
      console.warn(
        "zudo-doc: packageOwnedRoutes is off but doc content is configured — " +
          "no doc routes will be injected; the build will produce only host pages/. " +
          "Set packageOwnedRoutes: true in settings.",
      );
    }
  }

  return [
    // Package-owned route injection — default-on (#2404), or asset-viewer-only
    // when requested. The descriptor is a
    // BARE SPECIFIER, never an imported plugin function: the preset's node-free
    // eval-graph guard (preset.test.ts) bundles this module under
    // --platform=neutral, and importing the plugin would drag its
    // `injectRoute`/`node:*` graph into the config eval. The plugin's `setup`
    // hook reads `options` to (a) emit the route-context virtual module
    // (serializable settings/translations/tagVocabulary only) and (b) derive
    // the route catalog from `settings.locales` / `settings.versions`. Listed
    // FIRST so an injected route is registered before the other plugins'
    // preBuild work runs (ordering is cosmetic — injection happens in `setup`).
    ...(effectivePackageOwnedRoutes || assetViewer || homeIntro || settings.mcp === true
      || (settings.categoryIcons && Object.keys(settings.categoryIcons.bySlug).length > 0)
      ? [
          {
            name: "@takazudo/zudo-doc/plugins/routes",
            options: {
              // Serializable project settings — JSON.stringify-d verbatim into
              // the virtual module. No function-valued fields (verified in
              // src/config/settings.ts), so it round-trips losslessly.
              settings: publicRouteSettings(settings),
              translations: routeContext.translations ?? {},
              tagVocabulary: routeContext.tagVocabulary ?? [],
              colorSchemes: routeContext.colorSchemes ?? null,
              // Flat route-plugin projection consumed by the asset viewer and
              // link graph. Keep only serializable data here; versions retain
              // their slug/docsDir/locale directory data for link assembly.
              packageOwnedRoutes: effectivePackageOwnedRoutes,
              assetViewer,
              assetViewerDir,
              assetViewerRoutePrefix,
              assetViewerExclude,
              docsDir: settings.docsDir,
              locales: localeRecord,
              versions: settings.versions ?? false,
              githubUrl: settings.githubUrl,
            },
          },
        ]
      : []),
    // Always registered: reconciliation must also run with `docSources`
    // empty so removed or disabled sources leave no stale generated output.
    // The options carry configuration data only; the plugin resolves paths
    // and touches the filesystem inside Node build execution.
    {
      name: "@takazudo/zudo-doc/plugins/doc-sources",
      options: {
        sources: settings.docSources ?? [],
        docsDir: settings.docsDir,
        locales: localeRecord,
        defaultLocale: settings.defaultLocale,
        defaultLocaleOnlyPrefixes: settings.defaultLocaleOnlyPrefixes ?? [],
        translations: routeContext.translations ?? {},
        excludeDirs: settings.versions
          ? settings.versions.flatMap((version) => [
              version.docsDir,
              ...Object.values(version.locales ?? {}).map((locale) => locale.dir),
            ])
          : [],
      },
    },
    ...(settings.docHistory
      ? [
          {
            name: "@takazudo/zudo-doc/plugins/doc-history",
            options: {
              docsDir: settings.docsDir,
              locales: localeRecord,
              base: settings.base,
              ui: settings.docHistoryUi !== false,
              exclude: settings.docHistoryExclude ?? [],
            },
          },
        ]
      : []),
    {
      name: "@takazudo/zudo-doc/plugins/search-index",
      options: {
        docsDir: settings.docsDir,
        locales: localeRecord,
        base: settings.base,
        trailingSlash: settings.trailingSlash,
        assetScan,
        maxBodyLength: settings.searchMaxBodyLength,
      },
    },
    // Theme packs (ADR docs/adr/theme-packs.md, Decision 2, #2820) — a
    // bare-specifier descriptor, added UNCONDITIONALLY like search-index
    // above (never an imported plugin function, keeping this preset's
    // node-free eval-graph guard green). The plugin internally no-ops
    // (postBuild/devMiddleware write/serve nothing) when the resolved
    // enabled set has no CSS-bearing pack (i.e. only "classic" is enabled),
    // so an unconfigured project pays no asset cost beyond the bundled
    // registry scan at plugin setup.
    {
      name: "@takazudo/zudo-doc/plugins/theme-packs",
      options: {
        base: settings.base,
        themePack: settings.themePack,
        themePacks: settings.themePacks,
      },
    },
    ...(settings.llmsTxt
      ? [
          {
            name: "@takazudo/zudo-doc/plugins/llms-txt",
            options: {
              siteName: settings.siteName,
              siteDescription: settings.siteDescription,
              base: settings.base,
              siteUrl: settings.siteUrl,
              trailingSlash: settings.trailingSlash,
              defaultLocale: settings.defaultLocale ?? "en",
              agentExport: settings.agentExport === true,
              mcp: settings.mcp === true,
              defaultLocaleDir: settings.docsDir,
              locales: localeArray,
              assetScan,
            },
          },
        ]
      : []),
    ...(settings.agentExport
      ? [{
          name: "@takazudo/zudo-doc/plugins/agent-export",
          options: {
            siteName: settings.siteName,
            siteUrl: settings.siteUrl,
            base: settings.base,
            trailingSlash: settings.trailingSlash,
            defaultLocale: settings.defaultLocale ?? "en",
            defaultLocaleDir: settings.docsDir,
            locales: localeArray,
            siteTreeNavIgnore: settings.siteTreeNavIgnore ?? [],
            siteTreeNavCategoryOrder: getCategoryOrder(settings.headerNav ?? []),
            defaultLocaleOnlyPrefixes: settings.defaultLocaleOnlyPrefixes ?? [],
          },
        }]
      : []),
    ...(Array.isArray(settings.changelogs) && settings.changelogs.length > 0
      ? [
          {
            name: "@takazudo/zudo-doc/plugins/changelog",
            options: {
              changelogs: settings.changelogs.map((changelog) => ({ ...changelog })),
            },
          },
        ]
      : []),
    // Raw HTML image sources are checked after the build has emitted every
    // page. Keep this as a bare descriptor so the node-backed scanner never
    // enters the config-evaluation graph; its severity intentionally follows
    // the existing broken-markdown-links setting.
    {
      name: "@takazudo/zudo-doc/plugins/img-src-check",
      options: {
        base: settings.base,
        onBroken: settings.onBrokenMarkdownLinks,
      },
    },
    // zdtp bundled → replace `@takazudo/zudo-doc/zdtp-loader-gate` (the
    // disabled default, which does not import `@takazudo/zdtp`) with the real
    // `@takazudo/zudo-doc/zdtp-loader` (#4201, #4877). Bundling follows
    // `bundleZdtp ?? designTokenPanel`: omit `bundleZdtp` and it tracks the
    // panel exactly as before; set it to `true` with the panel off when the
    // host mounts its own panel through `design-token-panel-bootstrap`
    // (#4261). The gate, not this plugin, is what keeps a `plugins: []`
    // consumer free of the optional peer. Preset-level rather than inside the
    // routes plugin because the bootstrap is reachable from chrome even when
    // packageOwnedRoutes is off.
    ...(resolvesBundleZdtp(settings)
      ? [{ name: "@takazudo/zudo-doc/plugins/zdtp-loader", options: {} }]
      : []),
    // math on → replace `@takazudo/zudo-doc/katex-loader-gate` with the real
    // loader (#4651). Math off keeps the gate, which does not mention `katex`,
    // so a site without the optional peer gets no UNRESOLVED_IMPORT warning
    // even when `plugins: []` drops this plugin. The bare `katex` is untouched.
    ...(settings.math
      ? [{ name: "@takazudo/zudo-doc/plugins/katex-loader", options: {} }]
      : []),
    // docHistory on → replace `@takazudo/zudo-doc/diff-loader-gate` the same
    // way (#4652, #4882). Gated on `docHistory`, NOT `docHistoryUi`: the
    // dates-only mode (`docHistory: true, docHistoryUi: false`) keeps the doc
    // history feature on, so the real loader is installed in every
    // configuration where Compare is still part of the enabled feature.
    // docHistory off keeps the gate, which does not mention `diff`. Bare
    // `diff` is untouched.
    ...(settings.docHistory
      ? [{ name: "@takazudo/zudo-doc/plugins/diff-loader", options: {} }]
      : []),
  ];
}
