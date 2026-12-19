import { describe, it, expect } from "vitest";
import {
  generateZfbConfig,
  orderDesiredKeys,
  DEFAULT_MIRROR,
  starterFooterCopyright,
} from "../zfb-config-gen.js";
import type { UserChoices } from "../prompts.js";
import { FEATURES } from "../constants.js";

// Minimal-scaffold cutover (epic zudolab/zudo-doc#2651, Wave 6 #2660 / Wave 7
// #2662): `zfb-config-gen.ts` is now the ONE generator, emitting
// `defineConfig(zudoDoc({ ...diff-from-defaults }))` — there is no more
// `settings-gen.ts` / `src/config/settings.ts` split. Every assertion below
// targets that single-file, diff-from-defaults shape.

const baseChoices: UserChoices = {
  projectName: "test-doc",
  defaultLang: "en",
  colorSchemeMode: "single",
  singleScheme: "Default Dark",
  features: [],
  packageManager: "pnpm",
};

// The one combination whose resolved fields are byte-identical to
// `zudoDoc()`'s own `DEFAULT_SETTINGS` mirror for every field this generator
// can ever set (light/dark mode, Default Light/Default Dark, system-pref
// respecting) — the "near-empty" case the locked spec describes.
const packageDefaultChoices: UserChoices = {
  ...baseChoices,
  colorSchemeMode: "light-dark",
  singleScheme: undefined,
  lightScheme: "Default Light",
  darkScheme: "Default Dark",
  defaultMode: "dark",
  respectPrefersColorScheme: true,
};

describe("generateZfbConfig — imports and wrapper shape", () => {
  it("imports defineConfig from zfb/config and zudoDoc from @takazudo/zudo-doc/config", () => {
    const result = generateZfbConfig(baseChoices);
    expect(result).toContain('import { defineConfig } from "zfb/config";');
    expect(result).toContain(
      'import { zudoDoc } from "@takazudo/zudo-doc/config";',
    );
  });

  it("wraps the config in defineConfig(zudoDoc({ ... }))", () => {
    const result = generateZfbConfig(baseChoices);
    expect(result).toMatch(/export default defineConfig\(\s*zudoDoc\(\{/);
    expect(result.trim()).toMatch(/\}\),\s*\);$/);
  });

  it("migration guard: no Astro references", () => {
    const result = generateZfbConfig(baseChoices);
    expect(result).not.toContain("astro/config");
    expect(result).not.toContain("@astrojs/mdx");
    expect(result).not.toContain("@astrojs/preact");
  });

  it("does not inline collections, plugins, or zod (all delegated to the package preset)", () => {
    const result = generateZfbConfig(baseChoices);
    expect(result).not.toContain("collections");
    expect(result).not.toContain("plugins:");
    expect(result).not.toContain('from "zod"');
    expect(result).not.toContain("z.toJSONSchema");
    expect(result).not.toContain("directiveVocabulary");
    expect(result).not.toContain("const docsSchema");
  });

  it("does not emit inline plugin .mjs file references", () => {
    const result = generateZfbConfig({
      ...baseChoices,
      features: ["docHistory", "llmsTxt", "claudeCodeDocs", "search"],
    });
    expect(result).not.toContain("doc-history-plugin.mjs");
    expect(result).not.toContain("llms-txt-plugin.mjs");
    expect(result).not.toContain("claude-resources-plugin.mjs");
    expect(result).not.toContain("codex-resources-plugin.mjs");
    expect(result).not.toContain("search-index-plugin.mjs");
  });
});

describe("generateZfbConfig — siteName always emitted", () => {
  it("emits siteName derived from the project name for every choice combination", () => {
    expect(generateZfbConfig(baseChoices)).toContain('siteName: "Test Doc"');
    expect(
      generateZfbConfig({ ...packageDefaultChoices, projectName: "my-cool-docs" }),
    ).toContain('siteName: "My Cool Docs"');
  });
});

describe("generateZfbConfig — diff-from-defaults (near-empty case)", () => {
  it("emits ONLY siteName + the always-different headerNav when every other choice matches the package default", () => {
    // packageDefaultChoices resolves colorMode/colorScheme to the exact
    // DEFAULT_MIRROR values, so both are diffed away. headerNav always gets
    // a "Getting Started" entry (default mirror is []). With no GitHub URL,
    // headerRightItems is just theme-toggle and therefore matches the default
    // mirror. No other field should appear.
    const result = generateZfbConfig(packageDefaultChoices);
    const bodyMatch = result.match(/zudoDoc\(\{([\s\S]*)\}\),/);
    expect(bodyMatch).not.toBeNull();
    const fieldNames = [...bodyMatch![1]!.matchAll(/^\s{4}(\w+):/gm)].map(
      (m) => m[1],
    );
    expect(fieldNames).toEqual(["siteName", "headerNav"]);
    expect(result).not.toContain("colorMode");
    expect(result).not.toContain("colorScheme:");
  });
});

describe("generateZfbConfig — color scheme", () => {
  it("single mode emits colorMode: false (diffs from the light-dark default mirror)", () => {
    const result = generateZfbConfig(baseChoices);
    expect(result).toContain("colorMode: false");
  });

  it("single mode omits colorScheme when it matches the default (Default Dark)", () => {
    const result = generateZfbConfig(baseChoices);
    expect(result).not.toContain('colorScheme: "Default Dark"');
  });

  it("single mode emits colorScheme when it differs from the default (Default Light)", () => {
    const result = generateZfbConfig({
      ...baseChoices,
      singleScheme: "Default Light",
    });
    expect(result).toContain('colorScheme: "Default Light"');
  });

  it("light-dark mode with non-default wiring emits the full colorMode object", () => {
    const result = generateZfbConfig({
      ...baseChoices,
      colorSchemeMode: "light-dark",
      singleScheme: undefined,
      lightScheme: "Default Light",
      darkScheme: "Default Dark",
      defaultMode: "light",
      respectPrefersColorScheme: false,
    });
    expect(result).toContain("colorMode: {");
    expect(result).toContain('defaultMode: "light"');
    expect(result).toContain("respectPrefersColorScheme: false");
  });
});

describe("generateZfbConfig — theme pack (ADR #2818)", () => {
  it("emits themePack when a non-default slug is chosen", () => {
    const result = generateZfbConfig({ ...baseChoices, themePack: "foundry" });
    expect(result).toContain('themePack: "foundry"');
  });

  it("omits Classic in single-scheme mode, where omission already keeps Classic", () => {
    const result = generateZfbConfig({ ...baseChoices, themePack: "classic" });
    expect(result).not.toContain("themePack");
  });

  it("emits Graphite in single-scheme mode, where omission would select Classic", () => {
    const result = generateZfbConfig({ ...baseChoices, themePack: "graphite" });
    expect(result).toContain('themePack: "graphite"');
  });

  it("omits Graphite in light-dark mode, where it is the effective default", () => {
    const result = generateZfbConfig({ ...packageDefaultChoices, themePack: "graphite" });
    expect(result).not.toContain("themePack");
  });

  it("emits Classic in light-dark mode, where omission would select Graphite", () => {
    const result = generateZfbConfig({ ...packageDefaultChoices, themePack: "classic" });
    expect(result).toContain('themePack: "classic"');
  });

  it("treats no chosen pack as Graphite", () => {
    expect(generateZfbConfig({ ...packageDefaultChoices })).not.toContain("themePack");
    expect(generateZfbConfig({ ...baseChoices })).toContain('themePack: "graphite"');
  });

  it("omits themePack entirely when no theme-pack choice was made (light-dark)", () => {
    const result = generateZfbConfig(packageDefaultChoices);
    expect(result).not.toContain("themePack");
  });

  it("emits themePackSwitcher: true when the feature is selected", () => {
    const result = generateZfbConfig({
      ...baseChoices,
      features: ["themePackSwitcher"],
    });
    expect(result).toContain("themePackSwitcher: true");
  });

  it("omits themePackSwitcher when not selected (matches its false default)", () => {
    const result = generateZfbConfig(baseChoices);
    expect(result).not.toContain("themePackSwitcher");
  });

  it("never emits themePacks (advanced, hand-edit-only field — no CLI/prompt surface)", () => {
    const result = generateZfbConfig({
      ...baseChoices,
      themePack: "foundry",
      features: ["themePackSwitcher"],
    });
    expect(result).not.toContain("themePacks");
  });
});

describe("generateZfbConfig — i18n", () => {
  it("emits the legacy inferred locale when the list is omitted", () => {
    const result = generateZfbConfig({ ...baseChoices, features: ["i18n"] });
    expect(result).toContain("locales: {");
    expect(result).toContain("ja: {");
    expect(result).toContain('label: "JA"');
    expect(result).toContain('dir: "src/content/docs-ja"');
  });

  it("omits locales entirely when i18n is off (matches the {} default)", () => {
    const result = generateZfbConfig(baseChoices);
    expect(result).not.toContain("locales:");
  });

  it("adds language-switcher to headerRightItems when i18n is on", () => {
    const result = generateZfbConfig({ ...baseChoices, features: ["i18n"] });
    expect(result).toContain('component: "language-switcher"');
  });

  it("swaps the secondary language when defaultLang is ja", () => {
    const result = generateZfbConfig({
      ...baseChoices,
      defaultLang: "ja",
      features: ["i18n"],
    });
    expect(result).toContain("en: {");
    expect(result).toContain('dir: "src/content/docs-en"');
  });

  it("emits every explicit locale entry in input order", () => {
    const result = generateZfbConfig({
      ...baseChoices,
      features: ["i18n"],
      additionalLangs: ["ja", "de"],
    });
    expect(result).toContain("ja: {");
    expect(result).toContain('label: "JA"');
    expect(result).toContain('dir: "src/content/docs-ja"');
    expect(result).toContain("de: {");
    expect(result).toContain('label: "DE"');
    expect(result).toContain('dir: "src/content/docs-de"');
    expect(result.indexOf("ja: {")).toBeLessThan(result.indexOf("de: {"));
  });

  it("treats a non-empty explicit list as i18n even when the feature is omitted", () => {
    const result = generateZfbConfig({
      ...baseChoices,
      additionalLangs: ["ja", "de"],
    });
    expect(result).toContain('component: "language-switcher"');
    expect(result).toContain('dir: "src/content/docs-de"');
  });
});

describe("generateZfbConfig — tagGovernance", () => {
  it("derives all tag settings from the explicit tag CLI config", () => {
    const result = generateZfbConfig({
      ...baseChoices,
      features: ["tagGovernance"],
    });
    expect(result).toContain("tagGovernance: tagCliConfig.governance");
    expect(result).toContain(
      "tagVocabulary: tagCliConfig.vocabularyActive",
    );
    expect(result).toContain(
      "tagVocabularyEntries: tagCliConfig.vocabulary",
    );
    expect(result).toContain(
      'import tagCliConfig from "./src/config/tag-vocabulary";',
    );
  });

  it("omits tagGovernance/tagVocabulary/the import when disabled (matches off/false defaults)", () => {
    const result = generateZfbConfig(baseChoices);
    expect(result).not.toContain("tagGovernance");
    expect(result).not.toContain("tagVocabulary");
    expect(result).not.toContain("tag-vocabulary");
  });
});

describe("generateZfbConfig — simple boolean feature fields", () => {
  const cases: Array<[string, string]> = [
    ["docTags", "docTags: true"],
    ["llmsTxt", "llmsTxt: true"],
    ["agentExport", "agentExport: true"],
    ["mcp", "mcp: true"],
    ["designTokenPanel", "designTokenPanel: true"],
    ["sidebarResizer", "sidebarResizer: true"],
    ["sidebarToggle", "sidebarToggle: true"],
    ["imageEnlarge", "imageEnlarge: true"],
    ["assetViewer", "assetViewer: true"],
    ["dynamicPageTransition", "dynamicPageTransition: true"],
    ["docHistory", "docHistory: true"],
    ["noindex", "noindex: true"],
  ];

  it.each(cases)("selecting %s emits %s", (feature, expected) => {
    const result = generateZfbConfig({ ...baseChoices, features: [feature] });
    expect(result).toContain(expected);
  });

  it.each(cases)(
    "NOT selecting %s omits the field entirely (matches its false default)",
    (feature) => {
      const fieldName = expected_field_name(feature);
      const result = generateZfbConfig(baseChoices);
      expect(result).not.toMatch(new RegExp(`\\b${fieldName}\\s*:`));
    },
  );

  function expected_field_name(feature: string): string {
    return feature;
  }
});

describe("generateZfbConfig — Copy Markdown", () => {
  it("inherits the enabled package default in an Agent Export config", () => {
    const config = generateZfbConfig({ ...baseChoices, features: ["agentExport"] });

    expect(DEFAULT_MIRROR.copyMarkdown).toBe(true);
    expect(config).toContain("agentExport: true");
    expect(config).not.toContain("copyMarkdown:");
    expect(config).not.toContain("mcp:");
  });
});

describe("generateZfbConfig — Cloudflare adapter is MCP-only", () => {
  it("emits the adapter for the Cloudflare MCP preset", () => {
    const result = generateZfbConfig({
      ...baseChoices,
      features: ["agentExport", "mcp"],
      mcpDeploy: "cloudflare",
    });
    expect(result).toContain('adapter: "@takazudo/zfb-adapter-cloudflare"');
  });

  it("does not add an adapter to static agent-export or barebone config", () => {
    expect(
      generateZfbConfig({ ...baseChoices, features: ["agentExport"] }),
    ).not.toContain("adapter:");
    expect(generateZfbConfig(baseChoices)).not.toContain("adapter:");
  });
});

describe("generateZfbConfig — findInPage is retired with the Tauri features", () => {
  it("never emits findInPage, even for every supported feature", () => {
    const result = generateZfbConfig({
      ...baseChoices,
      features: FEATURES.map((f) => f.value),
      mcpDeploy: "cloudflare",
    });
    expect(result).not.toContain("findInPage");
  });

  it("drops findInPage from the default mirror", () => {
    expect(Object.keys(DEFAULT_MIRROR)).not.toContain("findInPage");
  });
});

describe("generateZfbConfig — designTokenPanel headerRightItems trigger", () => {
  it("prepends the design-token-panel trigger when enabled", () => {
    const result = generateZfbConfig({
      ...baseChoices,
      features: ["designTokenPanel"],
    });
    expect(result).toContain('trigger: "design-token-panel"');
    // Trigger remains the first item in the default builder. With no GitHub
    // URL, the inert github-link is omitted.
    expect(result.indexOf('trigger: "design-token-panel"')).toBeLessThan(
      result.indexOf('component: "theme-toggle"'),
    );
    expect(result).not.toContain('component: "github-link"');
  });

  it("omits the trigger when disabled", () => {
    const result = generateZfbConfig(baseChoices);
    expect(result).not.toContain("design-token-panel");
  });
});

describe("generateZfbConfig — bodyFootUtilArea", () => {
  it("emits bodyFootUtilArea with docHistory/viewSourceLink derived from other choices", () => {
    const result = generateZfbConfig({
      ...baseChoices,
      features: ["bodyFootUtil"],
      githubUrl: "https://github.com/x/y",
    });
    expect(result).toContain("bodyFootUtilArea: {");
    // bodyFootUtil auto-enables docHistory at the scaffold() layer, but
    // zfb-config-gen operates on `choices.features` as given — this unit
    // test exercises the generator directly, so docHistory here reflects
    // exactly what's in `features`.
    expect(result).toContain("viewSourceLink: true");
  });

  it("viewSourceLink is false when no githubUrl is set", () => {
    const result = generateZfbConfig({
      ...baseChoices,
      features: ["bodyFootUtil"],
    });
    expect(result).toContain("viewSourceLink: false");
  });

  it("omits bodyFootUtilArea entirely when the feature is not selected", () => {
    const result = generateZfbConfig(baseChoices);
    expect(result).not.toContain("bodyFootUtilArea");
  });
});

describe("generateZfbConfig — versioning", () => {
  it("emits versions: [] and a version-switcher header item when enabled", () => {
    const result = generateZfbConfig({
      ...baseChoices,
      features: ["versioning"],
    });
    expect(result).toContain("versions: []");
    expect(result).toContain('component: "version-switcher"');
  });

  it("omits versions when disabled (matches the false default)", () => {
    const result = generateZfbConfig(baseChoices);
    expect(result).not.toContain("versions:");
  });
});

describe("generateZfbConfig — docSources (claudeCodeDocs / codexDocs)", () => {
  it("emits one claude-code preset entry and an unversioned Claude headerNav entry", () => {
    const result = generateZfbConfig({
      ...baseChoices,
      features: ["claudeCodeDocs"],
    });
    expect(result).toMatch(
      /docSources: \[\n\s+\{\n\s+id: "claude",\n\s+preset: "claude-code",\n\s+root: "\.claude",\n\s+\},\n\s+\]/,
    );
    expect(result).not.toContain('preset: "codex"');
    expect(result).not.toContain("defaultLocaleOnlyPrefixes");
    expect(result).toMatch(
      /label: "Claude",\n\s+path: "\/docs\/claude",\n\s+categoryMatch: "claude",\n\s+versioned: false,/,
    );
  });

  it("emits one codex preset entry and an unversioned Codex headerNav entry", () => {
    const result = generateZfbConfig({
      ...baseChoices,
      features: ["codexDocs"],
    });
    expect(result).toMatch(
      /docSources: \[\n\s+\{\n\s+id: "codex",\n\s+preset: "codex",\n\s+root: "\.codex",\n\s+\},\n\s+\]/,
    );
    expect(result).not.toContain('preset: "claude-code"');
    expect(result).toMatch(
      /label: "Codex",\n\s+path: "\/docs\/codex",\n\s+categoryMatch: "codex",\n\s+versioned: false,/,
    );
  });

  it("puts both presets into ONE docSources array, Claude first", () => {
    const result = generateZfbConfig({
      ...baseChoices,
      features: ["codexDocs", "claudeCodeDocs"],
    });
    expect(result.match(/docSources:/g)).toHaveLength(1);
    expect(result.indexOf('preset: "claude-code"')).toBeLessThan(
      result.indexOf('preset: "codex"'),
    );
  });

  it("omits docSources (default []) and defaultLocaleOnlyPrefixes when disabled", () => {
    const result = generateZfbConfig(baseChoices);
    expect(result).not.toContain("docSources");
    expect(result).not.toContain("defaultLocaleOnlyPrefixes");
    expect(result).not.toContain('label: "Claude"');
    expect(result).not.toContain('label: "Codex"');
  });

  it("never emits the removed resource settings", () => {
    const result = generateZfbConfig({
      ...baseChoices,
      features: ["claudeCodeDocs", "codexDocs"],
    });
    expect(result).not.toContain("claudeResources");
    expect(result).not.toContain("codexResources");
    expect(result).not.toContain("claudeDir");
    expect(result).not.toContain("codexDir");
  });

  it("keeps both source nav entries before Changelog without adding prefixes", () => {
    const result = generateZfbConfig({
      ...baseChoices,
      features: ["claudeCodeDocs", "codexDocs", "changelog"],
    });
    expect(result).not.toContain("defaultLocaleOnlyPrefixes");
    const gettingStarted = result.indexOf('label: "Getting Started"');
    const claude = result.indexOf('label: "Claude"');
    const codex = result.indexOf('label: "Codex"');
    const changelog = result.indexOf('label: "Changelog"');
    expect(gettingStarted).toBeLessThan(claude);
    expect(claude).toBeLessThan(codex);
    expect(codex).toBeLessThan(changelog);
  });
});

describe("starterFooterCopyright", () => {
  it("links only the zudo-doc name to the documentation site", () => {
    const html = starterFooterCopyright(2031);
    expect(html).toBe(
      'Copyright © 2031 Your Name. Built with <a href="https://zudo-doc.zudolab.dev/">zudo-doc</a>.',
    );
    expect(html.match(/<a\b/g)).toHaveLength(1);
    expect(html.replace(/<a [^>]*>zudo-doc<\/a>/, "")).not.toMatch(/[<>]/);
  });
});

describe("generateZfbConfig — footer (footerNavGroup / footerCopyright / footerTaglist)", () => {
  it("emits footer.links when footerNavGroup is enabled", () => {
    const result = generateZfbConfig({
      ...baseChoices,
      features: ["footerNavGroup"],
    });
    expect(result).toContain("footer: {");
    expect(result).toContain('title: "Docs"');
    expect(result).toContain('href: "/docs/getting-started"');
  });

  it("emits footer.copyright when footerCopyright is enabled", () => {
    const result = generateZfbConfig({
      ...baseChoices,
      features: ["footerCopyright"],
    });
    const year = new Date().getFullYear();
    expect(result).toContain(
      `copyright: "Copyright © ${year} Your Name. Built with <a href=\\"https://zudo-doc.zudolab.dev/\\">zudo-doc</a>.",`,
    );
  });

  it("emits footer.taglist when footerTaglist is enabled", () => {
    const result = generateZfbConfig({
      ...baseChoices,
      features: ["footerTaglist"],
    });
    expect(result).toContain("taglist: {");
    expect(result).toContain("enabled: true");
    expect(result).toContain('groupBy: "group"');
  });

  it("omits footer entirely when no footer feature is selected (matches the false default)", () => {
    const result = generateZfbConfig(baseChoices);
    expect(result).not.toContain("footer:");
  });
});

describe("generateZfbConfig — changelog headerNav entry", () => {
  it("adds a Changelog headerNav item when the changelog feature is on", () => {
    const result = generateZfbConfig({
      ...baseChoices,
      features: ["changelog"],
    });
    expect(result).toContain('label: "Changelog"');
    expect(result).toContain('path: "/docs/changelog"');
  });

  it("does not add a Changelog headerNav item when off", () => {
    const result = generateZfbConfig(baseChoices);
    expect(result).not.toContain("Changelog");
  });

  it("adds categoryMatch-less package children for the multi-changelog layout", () => {
    const result = generateZfbConfig({
      ...baseChoices,
      features: ["changelog"],
      changelogPackages: ["core", "cli"],
    });
    expect(result).toContain('categoryMatch: "changelog"');
    expect(result).toContain('label: "core"');
    expect(result).toContain('path: "/docs/changelog/core"');
    expect(result).toContain('label: "cli"');
    expect(result).toContain('path: "/docs/changelog/cli"');
    const children = result.match(
      /children: \[([\s\S]*?)\n\s{8}\],/,
    );
    expect(children?.[1]).toBeDefined();
    expect(children?.[1]).not.toContain("categoryMatch");
  });

  it("keeps the flat Changelog item when no package slugs are supplied", () => {
    const result = generateZfbConfig({
      ...baseChoices,
      features: ["changelog"],
      changelogPackages: [],
    });
    expect(result).toContain('categoryMatch: "changelog"');
    expect(result).not.toContain("children:");
  });
});

describe("generateZfbConfig — headerRightItems override", () => {
  it("emits a user-supplied headerRightItems array verbatim", () => {
    const result = generateZfbConfig({
      ...baseChoices,
      features: ["search", "i18n"],
      headerRightItems: [
        { type: "component", component: "github-link" },
        { type: "trigger", trigger: "ai-chat" },
      ],
    });
    const githubIndex = result.indexOf('component: "github-link"');
    const aiChatIndex = result.indexOf('trigger: "ai-chat"');
    expect(githubIndex).toBeGreaterThan(-1);
    expect(result).toContain('trigger: "ai-chat"');
    expect(githubIndex).toBeLessThan(aiChatIndex);
    // No URL is configured, but explicit items are preserved. Feature-based
    // defaults are not added to the override.
    expect(result).not.toContain('component: "theme-toggle"');
    expect(result).not.toContain('component: "search"');
    expect(result).not.toContain('component: "language-switcher"');
  });

  it("honors an explicit empty array (user wants no header-right items)", () => {
    const result = generateZfbConfig({ ...baseChoices, headerRightItems: [] });
    expect(result).toContain("headerRightItems: []");
  });

  it("does not filter a design-token-panel trigger from an explicit override when the feature is off", () => {
    const result = generateZfbConfig({
      ...baseChoices,
      headerRightItems: [
        { type: "trigger", trigger: "design-token-panel" },
        { type: "component", component: "theme-toggle" },
        { type: "component", component: "github-link" },
      ],
    });
    expect(result).toContain('trigger: "design-token-panel"');
    expect(result).toContain('component: "theme-toggle"');
    expect(result).toContain('component: "github-link"');
  });

  it("keeps the remaining default items in order around a URL-backed github-link", () => {
    const result = generateZfbConfig({
      ...baseChoices,
      githubUrl: "https://github.com/x/y",
      features: ["designTokenPanel", "versioning", "search", "i18n"],
    });
    const headerRightItems = result.match(
      /headerRightItems: \[([\s\S]*?)\n    \],/,
    );
    expect(headerRightItems).not.toBeNull();
    const itemNames = [
      ...headerRightItems![1]!.matchAll(/(?:trigger|component): "([^"]+)"/g),
    ].map((match) => match[1]);
    expect(itemNames).toEqual([
      "design-token-panel",
      "version-switcher",
      "github-link",
      "theme-toggle",
      "search",
      "language-switcher",
    ]);
  });
});

describe("generateZfbConfig — metaTags override", () => {
  it("omits metaTags entirely when not supplied in choices", () => {
    const result = generateZfbConfig(baseChoices);
    expect(result).not.toContain("metaTags");
  });

  it("emits the metaTags block with S4-style defaults filled in when partially supplied", () => {
    const result = generateZfbConfig({
      ...baseChoices,
      metaTags: { ogImage: "/img/og.png" },
    });
    expect(result).toContain("metaTags: {");
    expect(result).toContain("description: true");
    expect(result).toContain('ogImage: "/img/og.png"');
    expect(result).toContain("ogSiteName: true");
    expect(result).toContain("twitterCard: false");
  });

  it("emits twitterSite/twitterCreator only when twitterCard is set", () => {
    const result = generateZfbConfig({
      ...baseChoices,
      metaTags: {
        twitterCard: "summary_large_image",
        twitterSite: "@brand",
        twitterCreator: "@author",
      },
    });
    expect(result).toContain('twitterCard: "summary_large_image"');
    expect(result).toContain('twitterSite: "@brand"');
    expect(result).toContain('twitterCreator: "@author"');
  });
});

describe("generateZfbConfig — misc scalar fields", () => {
  it("emits minifyHtml: false when explicitly chosen (diffs from the true default)", () => {
    const result = generateZfbConfig({ ...baseChoices, minifyHtml: false });
    expect(result).toContain("minifyHtml: false");
  });

  it("omits minifyHtml when it matches the true default", () => {
    const result = generateZfbConfig({ ...baseChoices, minifyHtml: true });
    expect(result).not.toContain("minifyHtml");
  });

  it("emits cjkFriendly: true when chosen", () => {
    const result = generateZfbConfig({ ...baseChoices, cjkFriendly: true });
    expect(result).toContain("cjkFriendly: true");
  });

  it("emits a trimmed githubUrl and default github-link when set", () => {
    const withUrl = generateZfbConfig({
      ...baseChoices,
      githubUrl: "  https://github.com/x/y  ",
    });
    expect(withUrl).toContain('githubUrl: "https://github.com/x/y"');
    expect(withUrl).toContain('component: "github-link"');
    expect(withUrl.indexOf('component: "github-link"')).toBeLessThan(
      withUrl.indexOf('component: "theme-toggle"'),
    );
  });

  it.each([
    ["omitted", undefined],
    ["false", false],
    ["empty", ""],
    ["whitespace-only", "  \t  "],
  ])("omits githubUrl and the default github-link when %s", (_label, githubUrl) => {
    const result = generateZfbConfig({
      ...baseChoices,
      githubUrl: githubUrl as UserChoices["githubUrl"],
    });
    expect(result).not.toContain("githubUrl");
    expect(result).not.toContain('component: "github-link"');
  });
});

describe("generateZfbConfig — field order mirrors ZudoDocConfig's declared order", () => {
  it("emits fields in the documented FIELD_ORDER sequence, not choice-input order", () => {
    // designTokenPanel is selected AFTER tagGovernance in `features`, but
    // FIELD_ORDER declares tagGovernance/tagVocabulary before
    // designTokenPanel — the emitted file must follow FIELD_ORDER, not
    // array-input order.
    const result = generateZfbConfig({
      ...baseChoices,
      features: ["designTokenPanel", "tagGovernance", "mcp", "agentExport", "llmsTxt"],
    });
    const idxTagGovernance = result.indexOf("tagGovernance:");
    const idxLlmsTxt = result.indexOf("llmsTxt:");
    const idxAgentExport = result.indexOf("agentExport:");
    const idxMcp = result.indexOf("mcp:");
    const idxDesignTokenPanel = result.indexOf("designTokenPanel:");
    expect(idxTagGovernance).toBeGreaterThan(-1);
    expect(idxLlmsTxt).toBeGreaterThan(-1);
    expect(idxAgentExport).toBeGreaterThan(-1);
    expect(idxMcp).toBeGreaterThan(-1);
    expect(idxDesignTokenPanel).toBeGreaterThan(-1);
    expect(idxTagGovernance).toBeLessThan(idxLlmsTxt);
    expect(idxLlmsTxt).toBeLessThan(idxAgentExport);
    expect(idxAgentExport).toBeLessThan(idxMcp);
    expect(idxMcp).toBeLessThan(idxDesignTokenPanel);
  });
});

describe("generateZfbConfig — never emits escape-hatch / shell / package-only fields", () => {
  // These ZudoDocConfig fields exist on the package's config type but have
  // no CLI/prompt/preset surface in create-zudo-doc — the generator must
  // never accidentally leak one of them into the emitted file. Exercised
  // against the "all-on" combination so every emission branch is live.
  it("omits non-serializable escape hatches, shell passthrough, and unexposed settings fields", () => {
    const result = generateZfbConfig({
      ...baseChoices,
      features: [
        "i18n",
        "search",
        "docTags",
        "tagGovernance",
        "llmsTxt",
        "designTokenPanel",
        "sidebarResizer",
        "sidebarToggle",
        "imageEnlarge",
        "dynamicPageTransition",
        "docHistory",
        "bodyFootUtil",
        "versioning",
        "claudeCodeDocs",
        "codexDocs",
        "footerNavGroup",
        "footerCopyright",
        "footerTaglist",
        "changelog",
        "noindex",
      ],
      githubUrl: "https://github.com/x/y",
    });
    const forbidden = [
      "buildDocsSchema",
      "colorSchemes:",
      "translations:",
      "directives:",
      "port:",
      "adapter:",
      "bundle:",
      "chromeBindingsModule",
      "packageOwnedRoutes",
      "docsDir:",
      "base:",
      "trailingSlash:",
      "home:",
      "siteDescription:",
      "mermaid:",
      "editUrl:",
      "siteUrl:",
      "head:",
      "sitemap:",
      "docMetainfo:",
      "docMetainfoFields",
      "tagPlacement:",
      "changelogs:",
      "docHistoryUi",
      "math:",
      "onBrokenMarkdownLinks",
      "aiAssistant",
      "aiChatDemoMode",
      "aiChatAllowedOrigins",
      "aiChatGlobalDailyLimit",
      "tocMinDepth",
      "tocMaxDepth",
      "searchMaxBodyLength",
      "headingIdStrategy",
      "frontmatterPreview",
      "htmlPreview",
    ];
    for (const token of forbidden) {
      expect(result, `must not contain "${token}"`).not.toContain(token);
    }
  });
});

describe("orderDesiredKeys — leftover keys are appended, never dropped", () => {
  it("orders FIELD_ORDER keys first (declaration order), then the rest", () => {
    // siteName (idx 2) declared after colorScheme (idx 0) in FIELD_ORDER, so
    // it must come out in that order regardless of input order.
    const ordered = orderDesiredKeys(["siteName", "colorScheme"]);
    expect(ordered.indexOf("colorScheme")).toBeLessThan(
      ordered.indexOf("siteName"),
    );
  });

  it("appends a key NOT in FIELD_ORDER at the end (proves it is emitted, not silently dropped)", () => {
    const ordered = orderDesiredKeys(["zzzUnlisted", "colorScheme", "siteName"]);
    // The unlisted key survives...
    expect(ordered).toContain("zzzUnlisted");
    // ...and lands after every FIELD_ORDER key.
    expect(ordered[ordered.length - 1]).toBe("zzzUnlisted");
  });

  it("appends multiple leftover keys in alphabetical (deterministic) order", () => {
    const ordered = orderDesiredKeys(["yyy", "siteName", "aaa"]);
    const leftover = ordered.filter((k) => k === "aaa" || k === "yyy");
    expect(leftover).toEqual(["aaa", "yyy"]);
  });
});

describe("generateZfbConfig — imageEnlarge IS a real zudoDoc() field (not the old Astro rehype plugin)", () => {
  // Historical note: the old Astro-era generator implemented imageEnlarge as
  // an inline rehype plugin and this suite asserted it must NEVER appear as
  // a config field. Post-cutover, `imageEnlarge` is a genuine `ZudoDocConfig`
  // boolean (packages/zudo-doc/src/config.ts) — the assertion direction
  // flips: it MUST appear when selected, and rehypeImageEnlarge must still
  // never appear (that mechanism is gone for good).
  it("emits imageEnlarge: true when selected and never emits rehypeImageEnlarge", () => {
    const result = generateZfbConfig({
      ...baseChoices,
      features: ["imageEnlarge"],
    });
    expect(result).toContain("imageEnlarge: true");
    expect(result).not.toContain("rehypeImageEnlarge");
  });
});

describe("hand-edited home configuration census", () => {
  it("keeps the serializable defaults in the generator mirror without adding CLI output", () => {
    expect(DEFAULT_MIRROR.home).toEqual({ wide: false, introMarkdown: "", sitemapHeading: "" });
    expect(orderDesiredKeys(["home", "siteName"])).toEqual(["siteName", "home"]);
    expect(generateZfbConfig(packageDefaultChoices)).not.toContain("introMarkdown");
  });
});

describe("generateZfbConfig — contentSignals", () => {
  it("emits the declared signals in robots.txt order after noindex", () => {
    const result = generateZfbConfig({
      ...packageDefaultChoices,
      features: ["noindex"],
      contentSignals: { aiTrain: false, search: true, aiInput: true },
    });
    expect(result).toContain(
      "    contentSignals: {\n      search: true,\n      aiInput: true,\n      aiTrain: false,\n    },\n",
    );
    expect(result.indexOf("noindex: true")).toBeLessThan(result.indexOf("contentSignals:"));
  });

  it("omits the field when nothing is declared", () => {
    expect(generateZfbConfig(packageDefaultChoices)).not.toContain("contentSignals");
    expect(
      generateZfbConfig({ ...packageDefaultChoices, contentSignals: {} }),
    ).not.toContain("contentSignals");
    expect(DEFAULT_MIRROR.contentSignals).toBe(false);
  });
});


describe("generateZfbConfig — starter template category icons", () => {
  it("Icon Navs emits headerNav: true inside categoryIcons, after the headerNav array", () => {
    const result = generateZfbConfig({ ...baseChoices, template: "icon-navs" });
    expect(result).toContain(
      `    categoryIcons: {\n      style: "rounded",\n      bySlug: {\n        "getting-started": "rocket",\n        guides: "book-open",\n        components: "components",\n      },\n      headerNav: true,\n    },\n`,
    );
    expect(result.indexOf("    headerNav: [")).toBeLessThan(result.indexOf("    categoryIcons: {"));
    for (const slug of ["getting-started", "guides", "components"]) {
      expect(result).toContain(`categoryMatch: "${slug}"`);
    }
  });

  it.each(["standard", "minimal"] as const)("%s emits no categoryIcons", (template) => {
    expect(generateZfbConfig({ ...baseChoices, template })).not.toContain("categoryIcons");
  });
});
