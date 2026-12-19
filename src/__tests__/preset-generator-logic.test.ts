import { describe, it, expect } from "vitest";
import {
  FEATURES,
  RETIRED_FEATURES,
  buildJson,
  buildCliCommand,
  DEFAULT_HEADER_RIGHT_ITEMS,
  INITIAL_HEADER_RIGHT_ITEMS,
  DEFAULT_META_TAGS,
  DEFAULT_CONTENT_SIGNALS,
  DEFAULT_TEMPLATE,
  STARTER_TEMPLATES,
  TEMPLATE_IDS,
  templateDefaultFeatures,
  type FormState,
  type HeaderRightItemSpec,
  type MetaTagsFormState,
} from "../lib/preset-generator-logic";

function makeMetaState(overrides: Partial<MetaTagsFormState> = {}): MetaTagsFormState {
  return { ...DEFAULT_META_TAGS, ...overrides };
}

function makeState(overrides: Partial<FormState> = {}): FormState {
  return {
    projectName: "my-docs",
    defaultLang: "en",
    additionalLangs: "",
    colorSchemeMode: "single",
    singleScheme: "Default Dark",
    lightScheme: "Default Light",
    darkScheme: "Default Dark",
    defaultMode: "dark",
    respectPrefersColorScheme: true,
    themePack: "classic",
    features: [],
    cjkFriendly: false,
    packageManager: "pnpm",
    headerRightItems: [...DEFAULT_HEADER_RIGHT_ITEMS],
    metaTags: makeMetaState(),
    ...overrides,
  };
}

describe("buildJson", () => {
  it("includes projectName, defaultLang, colorSchemeMode, features, packageManager", () => {
    const json = buildJson(makeState());
    expect(json).toHaveProperty("projectName", "my-docs");
    expect(json).toHaveProperty("defaultLang", "en");
    expect(json).toHaveProperty("colorSchemeMode", "single");
    expect(json).toHaveProperty("features");
    expect(json).toHaveProperty("packageManager", "pnpm");
  });

  it("single scheme includes singleScheme, excludes light-dark fields", () => {
    const json = buildJson(makeState({ colorSchemeMode: "single", singleScheme: "Default Light" }));
    expect(json).toHaveProperty("singleScheme", "Default Light");
    expect(json).not.toHaveProperty("lightScheme");
    expect(json).not.toHaveProperty("darkScheme");
    expect(json).not.toHaveProperty("defaultMode");
    expect(json).not.toHaveProperty("respectPrefersColorScheme");
  });

  it("light-dark mode includes scheme fields, excludes singleScheme", () => {
    const json = buildJson(makeState({
      colorSchemeMode: "light-dark",
      lightScheme: "Default Light",
      darkScheme: "Default Dark",
      defaultMode: "dark",
      respectPrefersColorScheme: false,
    }));
    expect(json).toHaveProperty("lightScheme", "Default Light");
    expect(json).toHaveProperty("darkScheme", "Default Dark");
    expect(json).toHaveProperty("defaultMode", "dark");
    expect(json).toHaveProperty("respectPrefersColorScheme", false);
    expect(json).not.toHaveProperty("singleScheme");
  });

  it("empty projectName defaults to 'my-docs'", () => {
    const json = buildJson(makeState({ projectName: "" }));
    expect(json.projectName).toBe("my-docs");
  });

  it("features array passes through unchanged when i18n is not selected", () => {
    const features = ["search", "docHistory"];
    const json = buildJson(makeState({ features }));
    expect(json.features).toEqual(features);
  });

  it("empty features array passes through", () => {
    const json = buildJson(makeState({ features: [] }));
    expect(json.features).toEqual([]);
  });

  it("all features enabled", () => {
    const allValues = FEATURES.map((f) => f.value);
    const json = buildJson(makeState({ features: allValues, additionalLangs: "ja" }));
    expect(json.features).toEqual(allValues);
    expect((json.features as string[]).length).toBe(FEATURES.length);
    expect(json.mcpDeploy).toBe("cloudflare");
  });

  it("MCP includes the static agent export and Cloudflare deployment preset", () => {
    const json = buildJson(makeState({ features: ["mcp"] }));
    expect(json.features).toEqual(["agentExport", "mcp"]);
    expect(json).toHaveProperty("mcpDeploy", "cloudflare");
  });

  it("static agent export alone does not select a deployment preset", () => {
    const json = buildJson(makeState({ features: ["agentExport"] }));
    expect(json.features).toEqual(["agentExport"]);
    expect(json).not.toHaveProperty("mcpDeploy");
  });

  it("normalizes an explicit additional language list and derives i18n", () => {
    const json = buildJson(
      makeState({ defaultLang: " EN ", additionalLangs: " JA , de-DE " }),
    );
    expect(json.defaultLang).toBe("en");
    expect(json.additionalLangs).toEqual(["ja", "de-de"]);
    expect(json.features).toContain("i18n");
  });

  it("omits additionalLangs and i18n for blank input", () => {
    const json = buildJson(makeState({ features: ["i18n", "search"] }));
    expect(json).not.toHaveProperty("additionalLangs");
    expect(json.features).toEqual(["search"]);
  });

  it.each([
    "ja, ja",
    "en",
    "../ja",
    "ja,",
  ])("rejects invalid additional language input %j", (additionalLangs) => {
    expect(() =>
      buildJson(makeState({ additionalLangs })),
    ).toThrow(/additionalLangs/);
  });
});

describe("buildCliCommand", () => {
  it("starts with pm create zudo-doc projectName", () => {
    const cmd = buildCliCommand(makeState());
    expect(cmd).toMatch(/^pnpm create zudo-doc my-docs /);
  });

  it("MCP CLI output includes the required export and Cloudflare preset", () => {
    const command = buildCliCommand(makeState({ features: ["mcp"] }));
    const firstLine = command.split("\n")[0]!;
    expect(firstLine).toContain("--agent-export");
    expect(firstLine).toContain("--mcp");
    expect(firstLine).toContain("--mcp-deploy cloudflare");
    expect(firstLine).not.toContain("--no-agent-export");
  });

  it("includes --lang flag", () => {
    const cmd = buildCliCommand(makeState({ defaultLang: "ja" }));
    expect(cmd).toContain("--lang ja");
  });

  it("emits normalized additional languages and derives --i18n", () => {
    const cmd = buildCliCommand(
      makeState({ defaultLang: " EN ", additionalLangs: " JA , de-DE " }),
    );
    expect(cmd).toContain("--lang en --additional-langs ja,de-de");
    expect(cmd.split("\n")[0]).toContain("--i18n");
  });

  it("omits --additional-langs and disables i18n for blank input", () => {
    const cmd = buildCliCommand(makeState({ features: ["i18n", "search"] }));
    const firstLine = cmd.split("\n")[0]!;
    expect(firstLine).not.toContain("--additional-langs");
    expect(firstLine).toContain("--no-i18n");
  });

  it("single scheme includes --scheme, no light/dark flags", () => {
    const cmd = buildCliCommand(makeState({ colorSchemeMode: "single", singleScheme: "Default Light" }));
    expect(cmd).toContain('--color-scheme-mode single');
    expect(cmd).toContain('--scheme "Default Light"');
    expect(cmd).not.toContain("--light-scheme");
    expect(cmd).not.toContain("--dark-scheme");
    expect(cmd).not.toContain("--default-mode");
    expect(cmd).not.toContain("--respect-system-preference");
    expect(cmd).not.toContain("--no-respect-system-preference");
  });

  it("light-dark mode includes scheme flags", () => {
    const cmd = buildCliCommand(makeState({
      colorSchemeMode: "light-dark",
      lightScheme: "Default Light",
      darkScheme: "Default Dark",
      defaultMode: "dark",
      respectPrefersColorScheme: true,
    }));
    expect(cmd).toContain('--color-scheme-mode light-dark');
    expect(cmd).toContain('--light-scheme "Default Light"');
    expect(cmd).toContain('--dark-scheme "Default Dark"');
    expect(cmd).toContain("--default-mode dark");
    expect(cmd).toContain("--respect-system-preference");
  });

  it("respectPrefersColorScheme false produces --no-respect-system-preference", () => {
    const cmd = buildCliCommand(makeState({
      colorSchemeMode: "light-dark",
      respectPrefersColorScheme: false,
    }));
    expect(cmd).toContain("--no-respect-system-preference");
  });

  it.each(FEATURES.map((f) => [f.value, f.cliFlag]))(
    "enabled feature %s produces --%s flag",
    (value, cliFlag) => {
      const cmd = buildCliCommand(
        makeState({
          features: [value],
          additionalLangs: value === "i18n" ? "ja" : "",
        }),
      );
      // Split only the first line to exclude the trailing shell-comment line,
      // then tokenise on whitespace. Whole-token matching avoids the substring
      // trap where e.g. "--no-claude-skills-writing" would match a naive .toContain("--no-claude-skills").
      const tokens = cmd.split("\n")[0]!.split(/\s+/);
      expect(tokens).toContain(`--${cliFlag}`);
      expect(tokens).not.toContain(`--no-${cliFlag}`);
    },
  );

  it.each(FEATURES.map((f) => [f.value, f.cliFlag]))(
    "disabled feature %s produces --no-%s flag",
    (value, cliFlag) => {
      const cmd = buildCliCommand(makeState({ features: [] }));
      const tokens = cmd.split("\n")[0]!.split(/\s+/);
      expect(tokens).toContain(`--no-${cliFlag}`);
    },
  );

  it("project name with spaces gets double-quoted", () => {
    const cmd = buildCliCommand(makeState({ projectName: "my docs" }));
    expect(cmd).toContain('"my docs"');
  });

  it("command line ends with --yes (before the trailing comment line)", () => {
    const cmd = buildCliCommand(makeState());
    // The command itself ends with --yes; a documentation comment line about
    // headerRightItems may follow on a separate shell-comment line.
    const firstLine = cmd.split("\n")[0]!;
    expect(firstLine).toMatch(/--yes$/);
  });

  it("includes a trailing # comment about headerRightItems being preset-only", () => {
    const cmd = buildCliCommand(makeState());
    expect(cmd).toContain(
      "# headerRightItems: use a JSON preset (--preset) — array configs are not expressible as CLI flags",
    );
  });

  it("includes --pm flag", () => {
    const cmd = buildCliCommand(makeState({ packageManager: "npm" }));
    expect(cmd).toContain("--pm npm");
  });
});

describe("buildJson — themePack (ADR #2818 / #2823)", () => {
  it("omits Graphite, which create-zudo-doc fills in for an omitted pack", () => {
    expect(buildJson(makeState({ themePack: "graphite" }))).not.toHaveProperty("themePack");
    expect(
      buildJson(makeState({ colorSchemeMode: "light-dark", themePack: "graphite" })),
    ).not.toHaveProperty("themePack");
  });

  it("emits Classic in both color-scheme modes", () => {
    expect(buildJson(makeState({ themePack: "classic" }))).toHaveProperty("themePack", "classic");
    expect(
      buildJson(makeState({ colorSchemeMode: "light-dark", themePack: "classic" })),
    ).toHaveProperty("themePack", "classic");
  });

  it("emits themePack when a non-default pack is chosen", () => {
    const json = buildJson(makeState({ themePack: "foundry" }));
    expect(json).toHaveProperty("themePack", "foundry");
  });
});

describe("buildCliCommand — themePack (ADR #2818 / #2823)", () => {
  it("always emits --theme-pack with the chosen slug", () => {
    expect(buildCliCommand(makeState({ themePack: "classic" }))).toContain(
      "--theme-pack classic",
    );
    expect(buildCliCommand(makeState({ themePack: "foundry" }))).toContain(
      "--theme-pack foundry",
    );
  });
});

describe("headerRightItems — DEFAULT_HEADER_RIGHT_ITEMS", () => {
  it("matches the canonical default order from src/config/settings.ts", () => {
    // This is the live default from src/config/settings.ts and the user-facing
    // guide at src/content/docs/guides/header-right-items.mdx. Keep both sides
    // in sync — preset-generator drift here would surprise scaffold users.
    expect(DEFAULT_HEADER_RIGHT_ITEMS).toEqual([
      { kind: "component", name: "version-switcher" },
      { kind: "trigger", name: "design-token-panel" },
      { kind: "trigger", name: "ai-chat" },
      { kind: "component", name: "github-link" },
      { kind: "component", name: "theme-toggle" },
      { kind: "component", name: "search" },
      { kind: "component", name: "language-switcher" },
    ]);
  });
});

describe("buildJson — headerRightItems mapping", () => {
  it("maps {kind: 'component'} → {type: 'component', component: <name>}", () => {
    const items: HeaderRightItemSpec[] = [
      { kind: "component", name: "github-link" },
    ];
    const json = buildJson(makeState({ headerRightItems: items }));
    expect(json.headerRightItems).toEqual([
      { type: "component", component: "github-link" },
    ]);
  });

  it("maps {kind: 'trigger'} → {type: 'trigger', trigger: <name>}", () => {
    const items: HeaderRightItemSpec[] = [
      { kind: "trigger", name: "ai-chat" },
    ];
    const json = buildJson(makeState({ headerRightItems: items }));
    expect(json.headerRightItems).toEqual([
      { type: "trigger", trigger: "ai-chat" },
    ]);
  });

  it("emits the canonical default headerRightItems for the default state", () => {
    const json = buildJson(makeState());
    expect(json.headerRightItems).toEqual([
      { type: "component", component: "version-switcher" },
      { type: "trigger", trigger: "design-token-panel" },
      { type: "trigger", trigger: "ai-chat" },
      { type: "component", component: "github-link" },
      { type: "component", component: "theme-toggle" },
      { type: "component", component: "search" },
      { type: "component", component: "language-switcher" },
    ]);
  });

  it("preserves reordered items in the JSON output", () => {
    const reordered: HeaderRightItemSpec[] = [
      { kind: "component", name: "theme-toggle" },
      { kind: "component", name: "github-link" },
      { kind: "trigger", name: "design-token-panel" },
    ];
    const json = buildJson(makeState({ headerRightItems: reordered }));
    expect(json.headerRightItems).toEqual([
      { type: "component", component: "theme-toggle" },
      { type: "component", component: "github-link" },
      { type: "trigger", trigger: "design-token-panel" },
    ]);
  });

  it("emits headerRightItems even when it equals the default (always present)", () => {
    const json = buildJson(makeState());
    expect(json).toHaveProperty("headerRightItems");
  });
});

describe("default generator state — regression: matches target JSON (#4007)", () => {
  it("buildJson() with initial state matches the target JSON exactly", () => {
    // Mirrors the component's actual initial FormState in
    // src/components/preset-generator.tsx — including the ogImageEnabled:
    // true override that differs from DEFAULT_META_TAGS (see #4012).
    const initialState: FormState = {
      projectName: "my-docs",
      defaultLang: "en",
      additionalLangs: "",
      template: DEFAULT_TEMPLATE,
      colorSchemeMode: "light-dark",
      singleScheme: "Default Dark",
      lightScheme: "Default Light",
      darkScheme: "Default Dark",
      defaultMode: "dark",
      respectPrefersColorScheme: true,
      themePack: "graphite",
      features: templateDefaultFeatures(DEFAULT_TEMPLATE),
      cjkFriendly: true,
      packageManager: "pnpm",
      headerRightItems: [...INITIAL_HEADER_RIGHT_ITEMS],
      metaTags: makeMetaState({ ogImageEnabled: true }),
      contentSignals: { ...DEFAULT_CONTENT_SIGNALS },
    };

    const json = buildJson(initialState);
    const { features, ...rest } = json as { features: string[] } & Record<string, unknown>;

    // features is an unordered set, not a sequence: flipping `default` flags
    // necessarily yields catalog order, not the click-order artifact in the
    // source issue's JSON (see epic #4010's "Corrections to the source issues").
    expect([...features].sort()).toEqual(
      [
        "search",
        "sidebarFilter",
        "imageEnlarge",
        "dynamicPageTransition",
        "footerCopyright",
        "sidebarResizer",
        "sidebarToggle",
        "tocToggle",
        "docHistory",
        "llmsTxt",
        "assetViewer",
      ].sort(),
    );

    expect(rest).toEqual({
      projectName: "my-docs",
      defaultLang: "en",
      template: "standard",
      colorSchemeMode: "light-dark",
      lightScheme: "Default Light",
      darkScheme: "Default Dark",
      defaultMode: "dark",
      respectPrefersColorScheme: true,
      cjkFriendly: true,
      packageManager: "pnpm",
      headerRightItems: [
        { type: "component", component: "theme-toggle" },
        { type: "component", component: "search" },
      ],
      metaTags: {
        description: true,
        keywords: false,
        ogImage: "/img/ogp.png",
        ogSiteName: true,
        twitterCard: false,
      },
    });
  });
});

describe("buildJson — metaTags (S5 #2079)", () => {
  it("omits metaTags key when all values equal defaults (S2 regression guard)", () => {
    const json = buildJson(makeState({ metaTags: makeMetaState() }));
    expect(json).not.toHaveProperty("metaTags");
  });

  it("rejects a missing required metaTags state instead of supplying defaults", () => {
    const state = { ...makeState(), metaTags: undefined } as unknown as FormState;
    expect(() => buildJson(state)).toThrow("state.metaTags is required");
  });

  it("emits metaTags when description is turned off", () => {
    const json = buildJson(makeState({ metaTags: makeMetaState({ description: false }) }));
    expect(json).toHaveProperty("metaTags");
    expect((json.metaTags as Record<string, unknown>).description).toBe(false);
  });

  it("emits metaTags with keywords string when keywordsEnabled is true", () => {
    const json = buildJson(makeState({
      metaTags: makeMetaState({ keywordsEnabled: true, keywords: "docs, guide" }),
    }));
    expect(json).toHaveProperty("metaTags");
    const mt = json.metaTags as Record<string, unknown>;
    expect(mt.keywords).toBe("docs, guide");
  });

  it("emits keywords: false when keywordsEnabled is false (default)", () => {
    const json = buildJson(makeState({ metaTags: makeMetaState({ description: false }) }));
    const mt = json.metaTags as Record<string, unknown>;
    expect(mt.keywords).toBe(false);
  });

  it("emits metaTags with ogImage path when ogImageEnabled is true", () => {
    const json = buildJson(makeState({
      metaTags: makeMetaState({ ogImageEnabled: true, ogImage: "/img/custom.png" }),
    }));
    expect(json).toHaveProperty("metaTags");
    const mt = json.metaTags as Record<string, unknown>;
    expect(mt.ogImage).toBe("/img/custom.png");
  });

  it("emits ogImage with default path when ogImageEnabled is true and path is empty", () => {
    const json = buildJson(makeState({
      metaTags: makeMetaState({ ogImageEnabled: true, ogImage: "" }),
    }));
    const mt = json.metaTags as Record<string, unknown>;
    expect(mt.ogImage).toBe("/img/ogp.png");
  });

  it("emits metaTags when ogSiteName is turned off", () => {
    const json = buildJson(makeState({ metaTags: makeMetaState({ ogSiteName: false }) }));
    expect(json).toHaveProperty("metaTags");
    const mt = json.metaTags as Record<string, unknown>;
    expect(mt.ogSiteName).toBe(false);
  });

  it("emits metaTags with twitterCard when twitterCardEnabled is true", () => {
    const json = buildJson(makeState({
      metaTags: makeMetaState({ twitterCardEnabled: true, twitterCard: "summary_large_image" }),
    }));
    expect(json).toHaveProperty("metaTags");
    const mt = json.metaTags as Record<string, unknown>;
    expect(mt.twitterCard).toBe("summary_large_image");
  });

  it("emits twitterCard: false when twitterCardEnabled is false", () => {
    const json = buildJson(makeState({ metaTags: makeMetaState({ description: false }) }));
    const mt = json.metaTags as Record<string, unknown>;
    expect(mt.twitterCard).toBe(false);
  });

  it("emits twitterSite and twitterCreator when set and twitterCardEnabled", () => {
    const json = buildJson(makeState({
      metaTags: makeMetaState({
        twitterCardEnabled: true,
        twitterCard: "summary",
        twitterSite: "@brand",
        twitterCreator: "@author",
      }),
    }));
    const mt = json.metaTags as Record<string, unknown>;
    expect(mt.twitterSite).toBe("@brand");
    expect(mt.twitterCreator).toBe("@author");
  });

  it("omits twitterSite and twitterCreator when twitterCardEnabled is false", () => {
    const json = buildJson(makeState({
      metaTags: makeMetaState({
        description: false,
        twitterSite: "@brand",
        twitterCreator: "@author",
      }),
    }));
    const mt = json.metaTags as Record<string, unknown>;
    expect(mt.twitterSite).toBeUndefined();
    expect(mt.twitterCreator).toBeUndefined();
  });
});

describe("contentSignals", () => {
  it("emits nothing while every signal is unset or the state is absent", () => {
    for (const contentSignals of [undefined, { ...DEFAULT_CONTENT_SIGNALS }]) {
      const state = makeState({ contentSignals });
      expect(buildJson(state)).not.toHaveProperty("contentSignals");
      expect(buildCliCommand(state)).not.toContain("--content-signals");
    }
  });

  it("emits only the declared signals in the JSON preset and the CLI command", () => {
    const state = makeState({ contentSignals: { search: "yes", aiInput: "unset", aiTrain: "no" } });
    expect(buildJson(state).contentSignals).toEqual({ search: true, aiTrain: false });
    expect(buildCliCommand(state)).toContain("--content-signals search=yes,ai-train=no --pm pnpm");
  });
});

describe("retired Tauri features", () => {
  it("are absent from the feature catalog", () => {
    const values = FEATURES.map((f) => f.value as string);
    for (const retired of RETIRED_FEATURES) {
      expect(values).not.toContain(retired);
    }
    expect(FEATURES.some((f) => /tauri/i.test(f.cliFlag) || /tauri/i.test(f.label))).toBe(false);
  });

  it.each(RETIRED_FEATURES.map((f) => [f]))("buildJson rejects stale %s state", (feature) => {
    expect(() => buildJson(makeState({ features: ["search", feature] }))).toThrow(
      /Tauri desktop app support was retired/,
    );
  });

  it.each(RETIRED_FEATURES.map((f) => [f]))("buildCliCommand rejects stale %s state", (feature) => {
    expect(() => buildCliCommand(makeState({ features: [feature] }))).toThrow(
      /Tauri desktop app support was retired/,
    );
  });

  it("emits no Tauri flag (positive or negative) and no Tauri feature for every supported feature", () => {
    const all = FEATURES.map((f) => f.value);
    const cmd = buildCliCommand(makeState({ features: all, additionalLangs: "ja" }));
    expect(cmd).not.toMatch(/tauri/i);
    const json = buildJson(makeState({ features: all, additionalLangs: "ja" }));
    expect(JSON.stringify(json)).not.toMatch(/tauri/i);
    expect(buildCliCommand(makeState({ features: [] }))).not.toMatch(/tauri/i);
  });
});

describe("starter template", () => {
  it("the generator starts on Standard, like the wizard", () => {
    expect(DEFAULT_TEMPLATE).toBe("standard");
    expect(STARTER_TEMPLATES.find((option) => option.recommended)?.id).toBe("standard");
  });

  it("Minimal keeps only the footer copyright; Standard and Icon Navs keep the ordinary defaults", () => {
    const ordinary = FEATURES.filter((f) => f.default).map((f) => f.value);
    expect(templateDefaultFeatures("minimal")).toEqual(["footerCopyright"]);
    expect(templateDefaultFeatures("standard")).toEqual(ordinary);
    expect(templateDefaultFeatures("icon-navs")).toEqual(ordinary);
  });

  it("the Minimal command enables only the footer copyright, and turning it off is explicit", () => {
    const minimal = buildCliCommand(
      makeState({ template: "minimal", features: templateDefaultFeatures("minimal") }),
    );
    for (const feature of FEATURES) {
      const flag = feature.value === "footerCopyright" ? `--${feature.cliFlag}` : `--no-${feature.cliFlag}`;
      expect(minimal, feature.value).toContain(` ${flag} `);
    }
    const off = buildCliCommand(makeState({ template: "minimal", features: [] }));
    expect(off).toContain(" --no-footer-copyright ");
    expect(buildJson(makeState({ template: "minimal", features: [] })).features).toEqual([]);
  });

  it("rejects an unknown template id", () => {
    expect(() => templateDefaultFeatures("fancy" as never)).toThrow(/Unknown starter template/);
  });

  it.each(TEMPLATE_IDS)("buildJson emits template %s", (template) => {
    expect(buildJson(makeState({ template }))).toHaveProperty("template", template);
  });

  it.each(TEMPLATE_IDS)("buildCliCommand emits --template %s", (template) => {
    expect(buildCliCommand(makeState({ template }))).toContain(` --template ${template} `);
  });

  it("an unset template writes neither the JSON field nor the flag", () => {
    expect(buildJson(makeState())).not.toHaveProperty("template");
    expect(buildCliCommand(makeState())).not.toContain("--template");
  });
});
