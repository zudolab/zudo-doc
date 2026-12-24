import * as p from "@clack/prompts";
import {
  SINGLE_SCHEMES,
  FEATURES,
  SUPPORTED_LANGS,
  THEME_PACKS,
  DEFAULT_THEME_PACK_CHOICE,
} from "./constants.js";
import {
  normalizeAgentMcpChoices,
  parseChangelogPackages,
  validateChangelogPackages,
  type McpDeployTarget,
  type PresetHeaderRightItem,
  type PresetContentSignalsConfig,
  type PresetMetaTagsConfig,
} from "./preset.js";
import { validateProjectName } from "./utils.js";
import { resolveLocalePlan } from "./locale-plan.js";
import {
  DEFAULT_WIZARD_TEMPLATE,
  STARTER_TEMPLATES,
  TEMPLATE_GUIDE_URL,
  templateFeatureDefaults,
  type TemplateId,
} from "./templates.js";

export interface UserChoices {
  projectName: string;
  // Directory to scaffold into, as given on the CLI — may be a path whose last
  // segment is `projectName`. CLI-level only: the programmatic API
  // (CreateOptions) and preset (PresetJson) shapes deliberately do NOT carry
  // it, and when it is absent the project name doubles as the directory.
  // Resolve it with `resolveTargetDir(choices)` — never re-derive.
  destination?: string;
  defaultLang: string;
  additionalLangs?: string[];
  /**
   * Starter template. Omitted keeps the original three-page Getting Started
   * output that existing non-interactive callers rely on.
   */
  template?: TemplateId;
  colorSchemeMode: "single" | "light-dark";
  // For single mode
  singleScheme?: string;
  // For light/dark mode
  lightScheme?: string;
  darkScheme?: string;
  respectPrefersColorScheme?: boolean;
  defaultMode?: "light" | "dark";
  // Theme pack slug (ADR #2818 Decision 7). "graphite" is the scaffold
  // default, and "default" is an alias of Graphite. Classic's slug is
  // "classic" (the original look, no pack stylesheet).
  themePack?: string;
  // Features
  features: string[];
  /** Generator-only deployment preset selected for the optional MCP feature. */
  mcpDeploy?: McpDeployTarget;
  // Optional package slugs for the nested changelog layout. An empty array
  // means the single starter page; undefined means the interactive prompt has
  // not answered yet.
  changelogPackages?: string[];
  // Feature values explicitly disabled via --no-<flag> on the CLI. Used to
  // emit a warning when an auto-enable (e.g. bodyFootUtil forces docHistory)
  // overrides an explicit user choice. Never populated by interactive prompts.
  explicitlyDisabledFeatures?: string[];
  // GitHub repository URL — drives the GitHub link in the header and the
  // "View source on GitHub" link in the body-foot util area. Empty = disabled.
  githubUrl?: string;
  // Enable remark-cjk-friendly plugin (intelligent spacing around CJK text).
  // Preset-only for now — no interactive prompt.
  cjkFriendly?: boolean;
  // Minify production HTML output. Preset-only for now; generated projects
  // default to true and can override it in zfb.config.ts later.
  minifyHtml?: boolean;
  // Package manager
  packageManager: "pnpm" | "npm" | "yarn" | "bun";
  // Header-right items override. Preset-only — no interactive prompt because
  // the array-of-discriminated-union shape does not fit `--flag` style prompts
  // or CLI args. When omitted, zfb-config-gen.ts keeps the package default.
  headerRightItems?: PresetHeaderRightItem[];
  // Meta tags config. Preset-only — no interactive prompt.
  // When omitted, zfb-config-gen.ts keeps the package defaults.
  metaTags?: PresetMetaTagsConfig;
  // robots.txt Content Signals. Preset, API and --content-signals only — no
  // interactive prompt. When omitted, no Content-Signal line is published.
  contentSignals?: PresetContentSignalsConfig;
}

export interface PartialChoices {
  projectName?: string;
  /** See `UserChoices.destination` — CLI-supplied, never prompted for. */
  destination?: string;
  defaultLang?: string;
  additionalLangs?: string[];
  /**
   * `null` means "no template" and skips the wizard step: the CLI sets it for
   * `--yes` and `--preset` runs that name no template, keeping their output.
   */
  template?: TemplateId | null;
  colorSchemeMode?: "single" | "light-dark";
  singleScheme?: string;
  lightScheme?: string;
  darkScheme?: string;
  respectPrefersColorScheme?: boolean;
  defaultMode?: "light" | "dark";
  themePack?: string;
  features?: Partial<Record<string, boolean>>;
  /** Generator-only deployment preset selected for the optional MCP feature. */
  mcpDeploy?: McpDeployTarget;
  changelogPackages?: string[];
  // Feature values explicitly disabled via --no-<flag> on the CLI. Threaded
  // through to UserChoices so scaffold.ts can warn on forced auto-enables.
  explicitlyDisabledFeatures?: string[];
  githubUrl?: string;
  cjkFriendly?: boolean;
  minifyHtml?: boolean;
  packageManager?: "pnpm" | "npm" | "yarn" | "bun";
  headerRightItems?: PresetHeaderRightItem[];
  // Meta tags config. Preset-only — no interactive prompt.
  metaTags?: PresetMetaTagsConfig;
  contentSignals?: PresetContentSignalsConfig;
}

/**
 * A cancelled wizard (Ctrl+C / Esc) did not do what was asked, so it says so
 * and exits non-zero; `detail` adds what the user can do next.
 */
export function cancelAndExit(detail?: string): never {
  p.cancel(detail ? `Cancelled. ${detail}` : "Cancelled.");
  process.exit(1);
}

export async function runPrompts(
  prefilled: PartialChoices = {},
): Promise<UserChoices> {
  // 1. Project name
  let projectName: string;
  if (prefilled.projectName) {
    projectName = prefilled.projectName;
  } else {
    const result = await p.text({
      message: "What is your project name?",
      placeholder: "my-docs",
      defaultValue: "my-docs",
      validate(value) {
        if (value == null) return "Project name is required";
        return validateProjectName(value) ?? undefined;
      },
    });
    if (p.isCancel(result) || result == null) cancelAndExit();
    projectName = result;
  }

  // 2. Default language
  let defaultLang: string;
  if (prefilled.defaultLang) {
    defaultLang = prefilled.defaultLang;
  } else {
    const result = await p.select({
      message: "Default language:",
      options: SUPPORTED_LANGS.map((l) => ({
        value: l.value,
        label: `${l.label} (${l.value})`,
      })),
      initialValue: "en",
    });
    if (p.isCancel(result)) cancelAndExit();
    defaultLang = result;
  }

  // 2.5 Starter template — after name and language, before customization.
  let template: TemplateId | undefined;
  if (prefilled.template !== undefined) {
    template = prefilled.template ?? undefined;
  } else {
    const result = await p.select({
      message: `Choose a starter template (compare them: ${TEMPLATE_GUIDE_URL})`,
      options: STARTER_TEMPLATES.map((t) => ({
        value: t.id,
        label: t.recommended ? `${t.label} (recommended)` : t.label,
        hint: t.hint,
      })),
      initialValue: DEFAULT_WIZARD_TEMPLATE,
    });
    if (p.isCancel(result)) cancelAndExit();
    template = result;
  }
  const featureDefaults = templateFeatureDefaults(template);

  // 3. Color scheme mode
  let colorSchemeMode: "single" | "light-dark";
  if (prefilled.colorSchemeMode) {
    colorSchemeMode = prefilled.colorSchemeMode;
  } else {
    const result = await p.select({
      message: "Color scheme mode:",
      options: [
        {
          value: "light-dark" as const,
          label: "Light & Dark (toggle)",
          hint: "Users can switch between light and dark themes",
        },
        {
          value: "single" as const,
          label: "Single scheme",
          hint: "One color scheme for the entire site",
        },
      ],
    });
    if (p.isCancel(result)) cancelAndExit();
    colorSchemeMode = result;
  }

  let singleScheme: string | undefined;
  let lightScheme: string | undefined;
  let darkScheme: string | undefined;
  let respectPrefersColorScheme = prefilled.respectPrefersColorScheme ?? true;
  let defaultMode: "light" | "dark" = prefilled.defaultMode ?? "dark";

  if (colorSchemeMode === "single") {
    if (prefilled.singleScheme) {
      singleScheme = prefilled.singleScheme;
    } else {
      const scheme = await p.select({
        message: "Choose a color scheme:",
        options: SINGLE_SCHEMES.map((s) => ({ value: s, label: s })),
      });
      if (p.isCancel(scheme)) cancelAndExit();
      singleScheme = scheme;
    }
  } else {
    if (prefilled.lightScheme && prefilled.darkScheme) {
      lightScheme = prefilled.lightScheme;
      darkScheme = prefilled.darkScheme;
    } else {
      // Only the Default pairing exists — auto-assign, no prompt.
      lightScheme = "Default Light";
      darkScheme = "Default Dark";
    }

    // Default mode
    if (prefilled.defaultMode === undefined) {
      const modeResult = await p.select({
        message: "Default color mode:",
        options: [
          {
            value: "dark" as const,
            label: "Dark",
            hint: "Start in dark mode",
          },
          {
            value: "light" as const,
            label: "Light",
            hint: "Start in light mode",
          },
        ],
      });
      if (p.isCancel(modeResult)) cancelAndExit();
      defaultMode = modeResult;
    }

    // Respect system preference
    if (prefilled.respectPrefersColorScheme === undefined) {
      const respect = await p.confirm({
        message: "Respect system color scheme preference?",
        initialValue: true,
      });
      if (p.isCancel(respect)) cancelAndExit();
      respectPrefersColorScheme = respect;
    }
  }

  // 3.5 Theme pack (ADR #2818 Decision 7) — placed between the color-scheme
  // block above and the features multiselect below (locked spec, #2823).
  let themePack: string;
  if (prefilled.themePack) {
    themePack = prefilled.themePack;
  } else {
    const result = await p.select({
      message: 'Theme pack ("default" is an alias of Graphite; Classic is "classic"):',
      options: THEME_PACKS.map((t) => ({
        value: t.slug,
        label: t.label,
        hint: t.hint,
      })),
      initialValue: DEFAULT_THEME_PACK_CHOICE,
    });
    if (p.isCancel(result)) cancelAndExit();
    themePack = result;
  }

  // 4. Features
  let features: string[];
  if (prefilled.features) {
    // Build features from explicit overrides + defaults
    features = FEATURES.filter((f) => {
      if (f.value in prefilled.features!) {
        return prefilled.features![f.value];
      }
      return featureDefaults[f.value];
    }).map((f) => f.value);
  } else {
    const result = await p.multiselect({
      message: "Include extra features:",
      options: FEATURES.map((f) => ({
        value: f.value,
        label: f.label,
        hint: f.hint,
      })),
      initialValues: FEATURES.filter((f) => featureDefaults[f.value]).map(
        (f) => f.value,
      ),
      required: false,
    });
    if (p.isCancel(result)) cancelAndExit();
    features = result;
  }

  // MCP always includes the package-owned static agent export. Treat a false
  // value as an explicit conflict only when it came from a --no-agent-export
  // CLI flag; omitted preset/API choices remain eligible for auto-enable.
  const agentExportExplicitlyDisabled =
    prefilled.explicitlyDisabledFeatures?.includes("agentExport") ?? false;
  const agentMcpBeforeDeploy = normalizeAgentMcpChoices({
    agentExport: features.includes("agentExport")
      ? true
      : agentExportExplicitlyDisabled
        ? false
        : undefined,
    mcp: features.includes("mcp"),
    mcpDeploy: prefilled.mcpDeploy,
  });
  if (agentMcpBeforeDeploy.error) throw new Error(agentMcpBeforeDeploy.error);
  if (agentMcpBeforeDeploy.agentExport === true && !features.includes("agentExport")) {
    p.log.info("MCP requires agent export; enabling the static agent-readable documentation export.");
    features.splice(features.indexOf("mcp"), 0, "agentExport");
  }

  // The v1 deployment preset is deliberately a single visible choice. In a
  // non-interactive CLI/preset flow, index.ts supplies the normalized target.
  let mcpDeploy = prefilled.mcpDeploy;
  if (features.includes("mcp") && mcpDeploy === undefined) {
    const result = await p.select({
      message: "MCP deployment preset:",
      options: [
        {
          value: "cloudflare" as const,
          label: "Cloudflare Workers Static Assets",
          hint: "Deploy your documentation site and read-only MCP endpoint to your own Cloudflare account",
        },
      ],
      initialValue: "cloudflare",
    });
    if (p.isCancel(result)) cancelAndExit();
    mcpDeploy = result as McpDeployTarget;
  }

  const agentMcpAfterDeploy = normalizeAgentMcpChoices({
    agentExport: features.includes("agentExport") ? true : undefined,
    mcp: features.includes("mcp"),
    mcpDeploy,
  });
  if (agentMcpAfterDeploy.error) throw new Error(agentMcpAfterDeploy.error);

  // 4.5 Changelog package layout. A blank answer deliberately preserves the
  // existing single-page starter. CLI/preset/--yes callers prefill this value
  // so they remain non-interactive.
  let changelogPackages = prefilled.changelogPackages;
  if (features.includes("changelog") && changelogPackages === undefined) {
    const result = await p.text({
      message:
        "Package changelogs (comma-separated slugs; leave empty for a single changelog):",
      placeholder: "core,cli",
      defaultValue: "",
      validate(value) {
        if (!value?.trim()) return;
        const parsed = parseChangelogPackages(value);
        return validateChangelogPackages(parsed) ?? undefined;
      },
    });
    if (p.isCancel(result) || result == null) cancelAndExit();
    changelogPackages = parseChangelogPackages(result);
  }

  // 5. GitHub URL (drives header GitHub icon + view-source link)
  let githubUrl: string | undefined = prefilled.githubUrl;
  if (githubUrl === undefined) {
    const result = await p.text({
      message: "GitHub repository URL (optional, leave blank to disable):",
      placeholder: "https://github.com/you/your-repo",
      defaultValue: "",
      validate(value) {
        if (!value) return;
        if (!/^https?:\/\//.test(value))
          return "URL must start with http(s)://";
      },
    });
    if (p.isCancel(result)) cancelAndExit();
    githubUrl = result;
  }

  // 6. Package manager
  let packageManager: "pnpm" | "npm" | "yarn" | "bun";
  if (prefilled.packageManager) {
    packageManager = prefilled.packageManager;
  } else {
    const result = await p.select({
      message: "Package manager:",
      options: [
        { value: "pnpm" as const, label: "pnpm", hint: "Recommended" },
        { value: "npm" as const, label: "npm" },
        { value: "yarn" as const, label: "yarn" },
        { value: "bun" as const, label: "bun" },
      ],
    });
    if (p.isCancel(result)) cancelAndExit();
    packageManager = result;
  }

  const localePlan = resolveLocalePlan({
    defaultLang,
    additionalLangs: prefilled.additionalLangs,
    i18n: features.includes("i18n"),
    i18nExplicitlyDisabled:
      prefilled.explicitlyDisabledFeatures?.includes("i18n"),
  });
  features = localePlan.i18n
    ? [...new Set([...features, "i18n"])]
    : features.filter((feature) => feature !== "i18n");

  return {
    projectName,
    destination: prefilled.destination,
    defaultLang: localePlan.defaultLang,
    template,
    additionalLangs:
      prefilled.additionalLangs === undefined
        ? undefined
        : localePlan.additionalLangs,
    colorSchemeMode,
    singleScheme,
    lightScheme,
    darkScheme,
    respectPrefersColorScheme,
    defaultMode,
    themePack,
    features,
    mcpDeploy: agentMcpAfterDeploy.mcpDeploy,
    changelogPackages,
    explicitlyDisabledFeatures: prefilled.explicitlyDisabledFeatures,
    githubUrl,
    cjkFriendly: prefilled.cjkFriendly,
    minifyHtml: prefilled.minifyHtml,
    packageManager,
    headerRightItems: prefilled.headerRightItems,
    metaTags: prefilled.metaTags,
    contentSignals: prefilled.contentSignals,
  };
}
