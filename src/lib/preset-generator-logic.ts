// Single source of truth: packages/create-zudo-doc/src/constants.ts.
// These five lists are mirrored here (not runtime-imported) because this file
// is bundled by zfb into a client island, and the host cannot reach into the
// generator package's source across the e2e-fixture symlink boundary (the
// package is not a host dependency). Parity with constants.ts is enforced by
// src/__tests__/preset-generator-lists-sync.test.ts — editing either side
// without the other fails that test. This matches the FEATURES drift pattern.

export interface SupportedLang {
  value: string;
  label: string;
}

export const SINGLE_SCHEMES = ["Default Dark", "Default Light"];

export const LIGHT_SCHEMES = ["Default Light"];

/** Mirrors DEFAULT_THEME_PACK_CHOICE in packages/create-zudo-doc/src/constants.ts. */
export const DEFAULT_THEME_PACK_CHOICE = "graphite";

export interface ThemePackOption {
  slug: string;
  label: string;
  hint: string;
}

/** Mirrors THEME_PACKS from packages/create-zudo-doc/src/constants.ts (ADR
 *  #2818; full catalog synced by #2855). Order: "graphite" (the omitted
 *  default), then "classic", then the rest alphabetically by slug
 *  (matches resolveEnabledPacks). */
export const THEME_PACKS: ThemePackOption[] = [
  {
    slug: "graphite",
    label: "Graphite",
    hint: 'Soft neutral graphite — low-glare grey paper by day, deep graphite at night, one warm copper accent (the default; "default" is an alias of Graphite)',
  },
  {
    slug: "classic",
    label: "Classic",
    hint: 'The original zudo-doc look — no extra stylesheet loaded (slug "classic")',
  },
  {
    slug: "academia",
    label: "Academia",
    hint: "A LaTeX paper for the web — white page, Computer-Modern-black ink, hyperref navy links, numbered theorem admonitions, booktabs tables",
  },
  {
    slug: "bauhaus",
    label: "Bauhaus",
    hint: "Primary triad as structure — gallery white, near-black ink, and red, yellow, blue doing structural work: circle, triangle, square markers, thick geometric rules",
  },
  {
    slug: "beacon",
    label: "Beacon",
    hint: "WCAG-AAA high contrast — 7:1+ ink, 3px focus rings, always-underlined links",
  },
  {
    slug: "blueprint",
    label: "Blueprint",
    hint: "Cyanotype drafting sheet — pale-cyan linework on prussian grid paper, title-block caps, dashed rules, mono-caps labels",
  },
  {
    slug: "botanica",
    label: "Botanica",
    hint: "A vintage botanical plate — herbarium cream, deep green ink, engraved double rules, Latin small-caps plate labels",
  },
  {
    slug: "broadsheet",
    label: "Broadsheet",
    hint: "Newspaper editorial — Playfair masthead, Oxford ink rules, a red drop cap",
  },
  {
    slug: "brutalist",
    label: "Brutalist",
    hint: "Raw concrete web — stark black on white, 4px slab borders, hazard-orange tape",
  },
  {
    slug: "drift",
    label: "Drift",
    hint: "Floaty slate-blue comfort dark for long reading, relaxed Plex type",
  },
  {
    slug: "eink",
    label: "E-Ink",
    hint: "E-reader grayscale — warm paper, near-black ink, shadowless hairline chrome, zero radius",
  },
  {
    slug: "fjord",
    label: "Fjord",
    hint: "Polar-night blue under a faint aurora — frost-cyan accents, icy borders",
  },
  {
    slug: "foundry",
    label: "Foundry",
    hint: "GitHub-neutral baseline — white paper, Primer-blue accents",
  },
  {
    slug: "futura-editorial",
    label: "Futura Editorial",
    hint: "Geometric Futura headings over Noto Sans body, one restrained red accent",
  },
  {
    slug: "hearth",
    label: "Hearth",
    hint: "Warm cream & brick-red fireside docs — Fraunces headings, ember-glow dark mode",
  },
  {
    slug: "hollow",
    label: "Hollow",
    hint: "Dark violet space — neon pink headings, violet links, a quiet starfield",
  },
  {
    slug: "ledger",
    label: "Ledger",
    hint: "Cream academic serif in the Tufte tradition — warm paper, oxblood links",
  },
  {
    slug: "manuscript",
    label: "Manuscript",
    hint: "A quiet Garamond book page — warm paper, soft ink, sepia rubrication",
  },
  {
    slug: "matcha",
    label: "Matcha",
    hint: "Green tea ceremony — deep matcha on warm cream, mincho headings, zen whitespace",
  },
  {
    slug: "nocturne",
    label: "Nocturne",
    hint: "Purple midnight — velvet aubergine depths, lavender links, muted gold hairlines",
  },
  {
    slug: "observatory",
    label: "Observatory",
    hint: "Night-sky atlas — star-field depth, nebula violet and comet gold over navy",
  },
  {
    slug: "onyx",
    label: "Onyx",
    hint: "Luxury noir — jet black, champagne serif headings, a single gold hairline accent",
  },
  {
    slug: "phosphor",
    label: "Phosphor",
    hint: "Green CRT terminal — phosphor glow, scanlines, inverse-video nav",
  },
  {
    slug: "quiet-slate",
    label: "Quiet Slate",
    hint: "Quiet blue-grey slate — misty slate paper by day, cool slate at night, a muted copper accent",
  },
  {
    slug: "riso",
    label: "Riso",
    hint: "Risograph duotone print — warm paper, two inks (riso blue + fluorescent coral), misregistered offset shadows, soft linear paper grain",
  },
  {
    slug: "sakura",
    label: "Sakura",
    hint: "Cherry-blossom pastels — blush-white paper, plum ink, and rose accents on petal-soft corners",
  },
  {
    slug: "scandi",
    label: "Scandi",
    hint: "Hygge minimalism — oat linen, sage & clay, pill nav actives and 8px corners",
  },
  {
    slug: "solar",
    label: "Solar",
    hint: "Solarized precision — low-eyestrain paper tones, blue/cyan/orange accents",
  },
  {
    slug: "sumi",
    label: "Sumi",
    hint: "Sumi-e ink on washi — bold mincho brush headings, one vermillion hanko seal accent",
  },
  {
    slug: "swissgrid",
    label: "Swissgrid",
    hint: "International Typographic Style — grid discipline, one hot Swiss-red accent",
  },
  {
    slug: "tidepool",
    label: "Tidepool",
    hint: "Marine teal dark — deep-sea teal surfaces, seafoam text, bioluminescent aqua accents, kelp-green success, coral danger",
  },
  {
    slug: "timberline",
    label: "Timberline",
    hint: "Forest cabin after dark — pine & umber planks, cream prose, and matte lantern-amber accents",
  },
  {
    slug: "warm-mineral",
    label: "Warm Mineral",
    hint: "Warm mineral tones — sandstone paper by day, umber stone at night, a terracotta accent",
  },
  {
    slug: "washi",
    label: "Washi",
    hint: "Warm washi paper, sumi ink, and ai-iro indigo seals for calm documentation",
  },
];

export const SUPPORTED_LANGS: SupportedLang[] = [
  { value: "en", label: "English" },
  { value: "ja", label: "Japanese" },
  { value: "zh-cn", label: "Chinese (Simplified)" },
  { value: "zh-tw", label: "Chinese (Traditional)" },
  { value: "ko", label: "Korean" },
  { value: "es", label: "Spanish" },
  { value: "fr", label: "French" },
  { value: "de", label: "German" },
  { value: "pt", label: "Portuguese" },
];

export const HEADER_RIGHT_LABELS: Record<string, string> = {
  "version-switcher": "Version switcher",
  "design-token-panel": "Design token panel (trigger)",
  "ai-chat": "AI chat (trigger)",
  "github-link": "GitHub link",
  "theme-toggle": "Theme toggle",
  search: "Search",
  "language-switcher": "Language switcher",
};

import type {
  HeaderRightComponentName,
  HeaderRightTriggerName,
  HeaderRightItem,
} from "@takazudo/zudo-doc/settings";

export type { HeaderRightComponentName, HeaderRightTriggerName };

/**
 * UI-internal representation of a header-right item. The preset generator UI
 * benefits from a uniform `{ kind, name }` handle while the user is reordering
 * and toggling rows, but the JSON output uses the canonical `HeaderRightItem`
 * discriminated union (`type` + `trigger | component`) from
 * `@takazudo/zudo-doc/settings`. v1 of preset support intentionally rejects
 * `link`/`html` items (they need free-text fields).
 */
export type HeaderRightItemSpec =
  | { kind: "trigger"; name: HeaderRightTriggerName }
  | { kind: "component"; name: HeaderRightComponentName };

/**
 * Canonical default order, mirrored from `src/config/settings.ts`. Editing
 * either side without the other will desync the preset generator from the
 * project's own scaffold.
 */
export const DEFAULT_HEADER_RIGHT_ITEMS: readonly HeaderRightItemSpec[] = [
  { kind: "component", name: "version-switcher" },
  { kind: "trigger", name: "design-token-panel" },
  { kind: "trigger", name: "ai-chat" },
  { kind: "component", name: "github-link" },
  { kind: "component", name: "theme-toggle" },
  { kind: "component", name: "search" },
  { kind: "component", name: "language-switcher" },
];

export const INITIAL_HEADER_RIGHT_ITEMS: readonly HeaderRightItemSpec[] = [
  { kind: "component", name: "theme-toggle" },
  { kind: "component", name: "search" },
];

/**
 * Map a UI-internal {@link HeaderRightItemSpec} to the canonical
 * `HeaderRightItem` shape consumed by `settings.ts`.
 */
export function specToHeaderRightItem(spec: HeaderRightItemSpec): HeaderRightItem {
  if (spec.kind === "trigger") {
    return { type: "trigger", trigger: spec.name };
  }
  return { type: "component", component: spec.name };
}

export const FEATURES = [
  { value: "i18n", label: "i18n (multi-language)", cliFlag: "i18n", default: false, docPath: "/docs/guides/i18n/" },
  { value: "search", label: "Full-text search", cliFlag: "search", default: true, docPath: "/docs/guides/search/" },
  { value: "sidebarFilter", label: "Sidebar filter", cliFlag: "sidebar-filter", default: true, docPath: "/docs/guides/sidebar-filter/" },
  { value: "claudeCodeDocs", label: "Claude Code docs", cliFlag: "claude-code-docs", default: false, docPath: "/docs/guides/doc-sources/" },
  { value: "codexDocs", label: "Codex docs", cliFlag: "codex-docs", default: false, docPath: "/docs/guides/doc-sources/" },
  { value: "claudeSkills", label: "Claude skills (user-facing)", cliFlag: "claude-skills", default: false, docPath: "/docs/guides/claude-skills/" },
  { value: "claudeSkillsWriting", label: "Claude skills (writing)", cliFlag: "claude-skills-writing", default: false, docPath: "/docs/guides/claude-skills/#claude-skills-writing" },
  { value: "designTokenPanel", label: "Design Token Panel", cliFlag: "design-token-panel", default: false, docPath: "/docs/reference/design-token-panel/" },
  // No docPath yet — the theme-packs guide page lands with #2827; add it
  // here once that page exists.
  { value: "themePackSwitcher", label: "Theme pack switcher", cliFlag: "theme-pack-switcher", default: false },
  { value: "sidebarResizer", label: "Sidebar resizer", cliFlag: "sidebar-resizer", default: true, docPath: "/docs/guides/configuration/#sidebarresizer" },
  { value: "sidebarToggle", label: "Sidebar toggle", cliFlag: "sidebar-toggle", default: true, docPath: "/docs/guides/configuration/#sidebartoggle" },
  { value: "tocToggle", label: "TOC toggle", cliFlag: "toc-toggle", default: true, docPath: "/docs/guides/configuration/#toctoggle" },
  { value: "versioning", label: "Versioning", cliFlag: "versioning", default: false, docPath: "/docs/guides/versioning/" },
  { value: "docHistory", label: "Document history", cliFlag: "doc-history", default: true, docPath: "/docs/guides/doc-history/" },
  { value: "bodyFootUtil", label: "Body foot util area", cliFlag: "body-foot-util", default: false, docPath: "/docs/guides/body-foot-util-area/" },
  { value: "llmsTxt", label: "llms.txt", cliFlag: "llms-txt", default: true, docPath: "/docs/guides/llms-txt/" },
  { value: "agentExport", label: "Agent-readable documentation export", cliFlag: "agent-export", default: false },
  { value: "mcp", label: "Read-only MCP server (Cloudflare Workers)", cliFlag: "mcp", default: false },
  { value: "skillSymlinker", label: "Skill symlinker", cliFlag: "skill-symlinker", default: false, docPath: "/docs/guides/doc-skill-symlinker/" },
  { value: "footerNavGroup", label: "Footer nav group", cliFlag: "footer-nav-group", default: false, docPath: "/docs/guides/footer/" },
  { value: "imageEnlarge", label: "Image enlarge", cliFlag: "image-enlarge", default: true, docPath: "/docs/markdown-features/image-enlarge/" },
  { value: "assetViewer", label: "Asset viewer", cliFlag: "asset-viewer", default: true },
  { value: "dynamicPageTransition", label: "Dynamic page transition", cliFlag: "dynamic-page-transition", default: true, docPath: "/docs/guides/dynamic-page-transitions/" },
  { value: "footerCopyright", label: "Footer copyright", cliFlag: "footer-copyright", default: true, docPath: "/docs/guides/footer/" },
  { value: "changelog", label: "Changelog", cliFlag: "changelog", default: false, docPath: "/docs/guides/changelog/" },
  { value: "tagGovernance", label: "Tag governance", cliFlag: "tag-governance", default: false, docPath: "/docs/guides/tag-governance/" },
  { value: "docTags", label: "Doc tags pages", cliFlag: "doc-tags", default: false, docPath: "/docs/guides/tags/" },
  { value: "footerTaglist", label: "Footer taglist", cliFlag: "footer-taglist", default: false, docPath: "/docs/guides/footer-taglist/" },
  { value: "noindex", label: "Avoid robots indexing", cliFlag: "noindex", default: false, docPath: "/docs/guides/avoid-robots-indexing/" },
] as const;

/** Mirrors TEMPLATE_IDS in packages/create-zudo-doc/src/templates.ts (wizard order). */
export const TEMPLATE_IDS = ["minimal", "standard", "icon-navs"] as const;

export type TemplateId = (typeof TEMPLATE_IDS)[number];

export interface StarterTemplateOption {
  id: TemplateId;
  label: string;
  hint: string;
  recommended: boolean;
  /** Overrides on top of each feature's ordinary `default`. */
  featureOverrides: Partial<Record<string, boolean>>;
}

/**
 * Mirrors STARTER_TEMPLATES in packages/create-zudo-doc/src/templates.ts
 * (id, label, hint, recommended, featureOverrides). Parity is enforced by
 * src/__tests__/preset-generator-lists-sync.test.ts.
 */
export const STARTER_TEMPLATES: readonly StarterTemplateOption[] = [
  {
    id: "minimal",
    label: "Minimal",
    hint: "A single page to start from scratch.",
    recommended: false,
    featureOverrides: {
      ...Object.fromEntries(FEATURES.map((feature) => [feature.value, false])),
      footerCopyright: true,
    },
  },
  {
    id: "standard",
    label: "Standard",
    hint: "A small documentation site with guides and component examples.",
    recommended: true,
    featureOverrides: {},
  },
  {
    id: "icon-navs",
    label: "Icon Navs",
    hint: "Standard with category icons enabled.",
    recommended: false,
    featureOverrides: {},
  },
];

/** Mirrors DEFAULT_WIZARD_TEMPLATE: the generator starts where the wizard does. */
export const DEFAULT_TEMPLATE: TemplateId = "standard";

export const STARTER_TEMPLATES_DOC_PATH = "/docs/getting-started/starter-templates/";

/** Enabled feature values for a template, resolved like create-zudo-doc's templateDefaultFeatureList(). */
export function templateDefaultFeatures(template: TemplateId): string[] {
  const entry = STARTER_TEMPLATES.find((option) => option.id === template);
  if (!entry) throw new Error(`Unknown starter template ${JSON.stringify(template)}`);
  return FEATURES.filter((feature) => entry.featureOverrides[feature.value] ?? feature.default).map(
    (feature) => feature.value,
  );
}

/** Each entry in FEATURES; docPath is optional (absent means no docs link). */
export type FeatureEntry = {
  value: string;
  label: string;
  cliFlag: string;
  default: boolean;
  docPath?: string;
};

export type ColorSchemeMode = "single" | "light-dark";

/** One Content Signal choice; "unset" leaves the signal undeclared. */
export type ContentSignalChoice = "unset" | "yes" | "no";

export interface ContentSignalsFormState {
  search: ContentSignalChoice;
  aiInput: ContentSignalChoice;
  aiTrain: ContentSignalChoice;
}

/** Mirrors CONTENT_SIGNAL_FIELDS in packages/create-zudo-doc/src/preset.ts (key, robots.txt name). */
export const CONTENT_SIGNAL_FIELDS = [
  { key: "search", name: "search", label: "Search", hint: "Search indexes and search results (not AI-generated summaries)" },
  { key: "aiInput", name: "ai-input", label: "AI input", hint: "Content given to AI models, such as retrieval, grounding or agents" },
  { key: "aiTrain", name: "ai-train", label: "AI training", hint: "Training or fine-tuning AI models" },
] as const satisfies ReadonlyArray<{ key: keyof ContentSignalsFormState; name: string; label: string; hint: string }>;

/** No signal declared — the scaffold default, which publishes no Content-Signal line. */
export const DEFAULT_CONTENT_SIGNALS: ContentSignalsFormState = {
  search: "unset",
  aiInput: "unset",
  aiTrain: "unset",
};

/** The preset `contentSignals` object for the declared choices, or undefined when none is declared. */
export function resolveContentSignals(
  state: ContentSignalsFormState | undefined,
): Partial<Record<keyof ContentSignalsFormState, boolean>> | undefined {
  if (!state) return undefined;
  const entries = CONTENT_SIGNAL_FIELDS.flatMap(({ key }) =>
    state[key] === "unset" ? [] : [[key, state[key] === "yes"] as const],
  );
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

/** The `--content-signals` value (robots.txt syntax), or undefined when none is declared. */
export function contentSignalsCliValue(state: ContentSignalsFormState | undefined): string | undefined {
  const signals = resolveContentSignals(state);
  if (!signals) return undefined;
  return CONTENT_SIGNAL_FIELDS.flatMap(({ key, name }) =>
    signals[key] === undefined ? [] : [`${name}=${signals[key] ? "yes" : "no"}`],
  ).join(",");
}

/** Mirrors MetaTagsConfig from @takazudo/zudo-doc/settings for preset-generator form state. */
export interface MetaTagsFormState {
  description: boolean;
  keywordsEnabled: boolean;
  keywords: string;
  ogImageEnabled: boolean;
  ogImage: string;
  ogSiteName: boolean;
  twitterCardEnabled: boolean;
  twitterCard: "summary" | "summary_large_image";
  twitterSite: string;
  twitterCreator: string;
}

/** Defaults that mirror S4 scaffold defaults exactly. */
export const DEFAULT_META_TAGS: MetaTagsFormState = {
  description: true,
  keywordsEnabled: false,
  keywords: "",
  ogImageEnabled: false,
  ogImage: "/img/ogp.png",
  ogSiteName: true,
  twitterCardEnabled: false,
  twitterCard: "summary",
  twitterSite: "",
  twitterCreator: "",
};

// Keep this browser-side copy intentionally small and grammar-compatible
// with packages/create-zudo-doc/src/locale-plan.ts. The client island cannot
// import the generator package source, so the parity suite exercises both
// implementations against the same cases.
const LOCALE_RE = /^[a-z]{2,8}(?:-[a-z0-9]{1,8})*$/;
const LOCALE_RE_DESCRIPTION = `/${LOCALE_RE.source}/`;

export interface PresetLocalePlan {
  defaultLang: string;
  additionalLangs?: string[];
  i18n: boolean;
}

function normalizeLocale(value: unknown, field: string): string {
  if (typeof value !== "string") {
    throw new Error(`${field} must be a string`);
  }
  const normalized = value.trim().toLowerCase();
  if (!LOCALE_RE.test(normalized)) {
    throw new Error(
      `Invalid ${field} ${JSON.stringify(value)}. Locale codes must match ${LOCALE_RE_DESCRIPTION}`,
    );
  }
  return normalized;
}

/**
 * Resolve the text input used by the preset generator into the canonical
 * locale fields. An empty input is deliberately different from an explicit
 * list: it omits `additionalLangs` and leaves i18n disabled.
 */
export function resolvePresetLocalePlan(
  defaultLang: string,
  additionalLangsInput: string | undefined,
): PresetLocalePlan {
  const normalizedDefaultLang = normalizeLocale(defaultLang, "defaultLang");
  if (additionalLangsInput === undefined || !additionalLangsInput.trim()) {
    return { defaultLang: normalizedDefaultLang, i18n: false };
  }

  const additionalLangs = additionalLangsInput
    .split(",")
    .map((locale, index) =>
      normalizeLocale(locale, `additionalLangs[${index}]`),
    );
  const seen = new Set<string>();
  for (const locale of additionalLangs) {
    if (locale === normalizedDefaultLang) {
      throw new Error(
        `additionalLangs must not include defaultLang ${JSON.stringify(normalizedDefaultLang)}`,
      );
    }
    if (seen.has(locale)) {
      throw new Error(`Duplicate locale ${JSON.stringify(locale)} in additionalLangs`);
    }
    seen.add(locale);
  }

  return {
    defaultLang: normalizedDefaultLang,
    additionalLangs,
    i18n: true,
  };
}

/** Return the inline validation message, or null when the text is valid. */
export function validateAdditionalLangs(
  additionalLangsInput: string | undefined,
  defaultLang: string,
): string | null {
  try {
    resolvePresetLocalePlan(defaultLang, additionalLangsInput);
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

/** Normalize the text input for callers that need the canonical list only. */
export function normalizeAdditionalLangs(
  additionalLangsInput: string | undefined,
  defaultLang: string,
): string[] | undefined {
  return resolvePresetLocalePlan(defaultLang, additionalLangsInput).additionalLangs;
}

/** Feature names create-zudo-doc rejects since Tauri support was retired. */
export const RETIRED_FEATURES: readonly string[] = ["tauri", "tauriDev"];

function resolveFeatures(features: string[], i18n: boolean): string[] {
  const retired = features.filter((feature) => RETIRED_FEATURES.includes(feature));
  if (retired.length > 0) {
    throw new Error(
      `Tauri desktop app support was retired from zudo-doc; remove ${retired
        .map((feature) => JSON.stringify(feature))
        .join(", ")} from features`,
    );
  }
  const resolved = i18n
    ? [...new Set([...features, "i18n"])]
    : features.filter((feature) => feature !== "i18n");
  const mcpIndex = resolved.indexOf("mcp");
  if (mcpIndex >= 0) {
    const agentExportIndex = resolved.indexOf("agentExport");
    if (agentExportIndex < 0) {
      resolved.splice(mcpIndex, 0, "agentExport");
    } else if (agentExportIndex > mcpIndex) {
      resolved.splice(agentExportIndex, 1);
      resolved.splice(mcpIndex, 0, "agentExport");
    }
  }
  return resolved;
}

/** The sole MCP deployment preset exposed by the v1 generator. */
export const MCP_DEPLOY_TARGET = "cloudflare" as const;

export interface FormState {
  projectName: string;
  defaultLang: string;
  /** Raw comma-separated input; buildJson/buildCliCommand emit the normalized list. */
  additionalLangs: string;
  /** Starter template. Omitted writes no template, matching presets made before templates existed. */
  template?: TemplateId;
  colorSchemeMode: ColorSchemeMode;
  singleScheme: string;
  lightScheme: string;
  darkScheme: string;
  defaultMode: "light" | "dark";
  respectPrefersColorScheme: boolean;
  /** Theme pack slug (ADR #2818 Decision 7). "graphite" = the default look,
   *  "classic" = Classic. */
  themePack: string;
  features: string[];
  cjkFriendly: boolean;
  packageManager: string;
  headerRightItems: HeaderRightItemSpec[];
  metaTags: MetaTagsFormState;
  /** robots.txt Content Signals; omitted or all "unset" declares none. */
  contentSignals?: ContentSignalsFormState;
}

export function buildJson(state: FormState): Record<string, unknown> {
  const localePlan = resolvePresetLocalePlan(
    state.defaultLang,
    state.additionalLangs,
  );
  const features = resolveFeatures(state.features, localePlan.i18n);
  const base: Record<string, unknown> = {
    projectName: state.projectName || "my-docs",
    defaultLang: localePlan.defaultLang,
    colorSchemeMode: state.colorSchemeMode,
  };

  if (localePlan.additionalLangs !== undefined) {
    base.additionalLangs = localePlan.additionalLangs;
  }
  if (state.template !== undefined) {
    base.template = state.template;
  }

  if (state.colorSchemeMode === "single") {
    base.singleScheme = state.singleScheme;
  } else {
    base.lightScheme = state.lightScheme;
    base.darkScheme = state.darkScheme;
    base.defaultMode = state.defaultMode;
    base.respectPrefersColorScheme = state.respectPrefersColorScheme;
  }

  // "Omit when default" (ADR #2818 Decision 7 / #2823): create-zudo-doc
  // fills an omitted preset themePack with Graphite in every color-scheme
  // mode, so only another pack is written (picking Classic emits "classic").
  if (state.themePack && state.themePack !== DEFAULT_THEME_PACK_CHOICE) {
    base.themePack = state.themePack;
  }

  base.features = features;
  if (features.includes("mcp")) {
    base.mcpDeploy = MCP_DEPLOY_TARGET;
  }
  base.cjkFriendly = state.cjkFriendly;
  base.packageManager = state.packageManager;
  // Always emit the canonical {type, trigger|component} shape (not the internal
  // kind/name shape) — self-documents the preset for users who copy-paste.
  base.headerRightItems = state.headerRightItems.map(specToHeaderRightItem);

  // Omit metaTags entirely when every value equals the S4 scaffold defaults —
  // keeps the default JSON clean (S2 regression test asserts no metaTags key).
  const mt = state.metaTags;
  if (!mt) {
    throw new TypeError("state.metaTags is required");
  }
  const d = DEFAULT_META_TAGS;
  const isDefault =
    mt.description === d.description &&
    mt.keywordsEnabled === d.keywordsEnabled &&
    mt.keywords === d.keywords &&
    mt.ogImageEnabled === d.ogImageEnabled &&
    mt.ogImage === d.ogImage &&
    mt.ogSiteName === d.ogSiteName &&
    mt.twitterCardEnabled === d.twitterCardEnabled &&
    mt.twitterCard === d.twitterCard &&
    mt.twitterSite === d.twitterSite &&
    mt.twitterCreator === d.twitterCreator;

  if (!isDefault) {
    const metaTagsJson: Record<string, unknown> = {
      description: mt.description,
      keywords: mt.keywordsEnabled ? mt.keywords || "" : false,
      ogImage: mt.ogImageEnabled ? mt.ogImage || "/img/ogp.png" : false,
      ogSiteName: mt.ogSiteName,
      twitterCard: mt.twitterCardEnabled ? mt.twitterCard : false,
    };
    if (mt.twitterCardEnabled && mt.twitterSite) {
      metaTagsJson.twitterSite = mt.twitterSite;
    }
    if (mt.twitterCardEnabled && mt.twitterCreator) {
      metaTagsJson.twitterCreator = mt.twitterCreator;
    }
    base.metaTags = metaTagsJson;
  }

  const contentSignals = resolveContentSignals(state.contentSignals);
  if (contentSignals) {
    base.contentSignals = contentSignals;
  }

  return base;
}

export function buildCliCommand(state: FormState): string {
  const localePlan = resolvePresetLocalePlan(
    state.defaultLang,
    state.additionalLangs,
  );
  const features = resolveFeatures(state.features, localePlan.i18n);
  const pm = state.packageManager;
  const name = state.projectName || "my-docs";
  const quotedName = /\s/.test(name) ? `"${name}"` : name;
  const parts = [`${pm} create zudo-doc ${quotedName}`];

  parts.push(`--lang ${localePlan.defaultLang}`);
  if (localePlan.additionalLangs !== undefined) {
    parts.push(`--additional-langs ${localePlan.additionalLangs.join(",")}`);
  }
  if (state.template !== undefined) {
    parts.push(`--template ${state.template}`);
  }
  parts.push(`--color-scheme-mode ${state.colorSchemeMode}`);

  if (state.colorSchemeMode === "single") {
    parts.push(`--scheme "${state.singleScheme}"`);
  } else {
    parts.push(`--light-scheme "${state.lightScheme}"`);
    parts.push(`--dark-scheme "${state.darkScheme}"`);
    parts.push(`--default-mode ${state.defaultMode}`);
    if (state.respectPrefersColorScheme) {
      parts.push("--respect-system-preference");
    } else {
      parts.push("--no-respect-system-preference");
    }
  }

  parts.push(`--theme-pack ${state.themePack}`);

  for (const feat of FEATURES) {
    const enabled = features.includes(feat.value);
    parts.push(enabled ? `--${feat.cliFlag}` : `--no-${feat.cliFlag}`);
  }
  if (features.includes("mcp")) {
    parts.push(`--mcp-deploy ${MCP_DEPLOY_TARGET}`);
  }
  const contentSignals = contentSignalsCliValue(state.contentSignals);
  if (contentSignals) {
    parts.push(`--content-signals ${contentSignals}`);
  }

  parts.push(`--pm ${pm}`);
  parts.push("--yes");

  // Trailing comments: array/object configs that don't fit the --flag CLI model.
  // Surfaced as shell comment lines so users know to use a JSON preset (--preset).
  const trailingNote =
    "\n# headerRightItems: use a JSON preset (--preset) — array configs are not expressible as CLI flags" +
    "\n# metaTags: use a JSON preset (--preset) — object config is not expressible as CLI flags";

  return parts.join(" ") + trailingNote;
}
