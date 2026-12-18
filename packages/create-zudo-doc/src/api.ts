import { retiredFeatureError, SINGLE_SCHEMES, THEME_PACKS } from "./constants.js";
import type {
  McpDeployTarget,
  PresetContentSignalsConfig,
  PresetHeaderRightItem,
  PresetMetaTagsConfig,
} from "./preset.js";
import {
  normalizeAgentMcpChoices,
  parseChangelogPackages,
  validateChangelogPackages,
  validateContentSignals,
  validateHeaderRightItems,
  validateMetaTags,
} from "./preset.js";
import { scaffold } from "./scaffold.js";
import {
  initGitRepo,
  installDependencies,
  resolveTargetDir,
  validateProjectName,
} from "./utils.js";
import { resolveLocalePlan } from "./locale-plan.js";
import {
  templateDefaultFeatureList,
  validateTemplate,
  type TemplateId,
} from "./templates.js";

export {
  resolveLocalePlan,
  type LocalePlan,
  type LocalePlanInput,
} from "./locale-plan.js";

export type { UserChoices } from "./prompts.js";
export {
  STARTER_TEMPLATES,
  TEMPLATE_IDS,
  type StarterTemplate,
  type TemplateId,
} from "./templates.js";

export interface CreateOptions {
  projectName: string;
  /** Default language code (default: "en") */
  defaultLang?: string;
  /** Ordered additional locale codes. A non-empty list implies i18n. */
  additionalLangs?: string[];
  /**
   * Starter template. Omitted keeps the original three-page Getting Started
   * content. A template also supplies the feature defaults used when
   * `features` is omitted; an explicit `features` list always wins.
   */
  template?: TemplateId;
  colorSchemeMode: "single" | "light-dark";
  singleScheme?: string;
  lightScheme?: string;
  darkScheme?: string;
  respectPrefersColorScheme?: boolean;
  defaultMode?: "light" | "dark";
  /** Theme pack slug (ADR #2818 Decision 7), validated against THEME_PACKS. Default: "graphite" ("classic" = Classic). */
  themePack?: string;
  /** Enabled features. Default: the template's defaults (or the ordinary defaults without a template). */
  features?: string[];
  /** MCP deployment preset; currently Cloudflare Workers Static Assets only. */
  mcpDeploy?: McpDeployTarget;
  /** Package slugs for the nested changelog layout; implies `changelog`. */
  changelogPackages?: string[];
  /** GitHub repository URL — drives the header GitHub link and body-foot
   *  "View source on GitHub" link. Empty = disabled. */
  githubUrl?: string;
  /** Enable remark-cjk-friendly plugin (intelligent spacing around CJK text). Default: false. */
  cjkFriendly?: boolean;
  /** Minify production HTML output. Default: true. */
  minifyHtml?: boolean;
  packageManager: "pnpm" | "npm" | "yarn" | "bun";
  /** Header-right items override, validated against the v1 preset allowlist
   *  (see `validateHeaderRightItems`). When omitted, keeps the package default. */
  headerRightItems?: PresetHeaderRightItem[];
  /** Meta tags config, validated against the v1 preset shape
   *  (see `validateMetaTags`). When omitted, keeps the package defaults. */
  metaTags?: PresetMetaTagsConfig;
  /** Content Signals for robots.txt, e.g. `{ search: true, aiInput: true, aiTrain: false }`
   *  (see `validateContentSignals`). When omitted, no Content-Signal line is published. */
  contentSignals?: PresetContentSignalsConfig;
  /** Install dependencies after scaffolding (default: false) */
  install?: boolean;
  /**
   * Initialize a git repository + initial commit after scaffolding
   * (default: false). The CLI defaults this on; the programmatic API defaults
   * it off so automation / test callers never create unexpected repos.
   */
  git?: boolean;
}

export async function createZudoDoc(options: CreateOptions): Promise<string> {
  const { install = false, git = false, ...input } = options;
  if (input.template !== undefined) {
    const templateError = validateTemplate(input.template);
    if (templateError) throw new Error(templateError);
  }
  const rest = {
    ...input,
    features: input.features ?? templateDefaultFeatureList(input.template),
  };
  const nameError = validateProjectName(rest.projectName);
  if (nameError) throw new Error(`Invalid projectName: ${nameError}`);
  const retiredError = retiredFeatureError(rest.features);
  if (retiredError) throw new Error(retiredError);
  // Validate scheme names like the CLI (cli.ts) and preset (preset.ts) paths do.
  // Only `Default Light`/`Default Dark` exist post-catalog-drop (#2619); an
  // unvalidated name here would be written verbatim into settings.ts and throw
  // "Unknown color scheme" at the generated site's build — the exact failure
  // this epic set out to eliminate. This is the last scaffolding entry point
  // that lacked the guard.
  for (const [label, value] of [
    ["color scheme", rest.singleScheme],
    ["light scheme", rest.lightScheme],
    ["dark scheme", rest.darkScheme],
  ] as const) {
    if (value && !SINGLE_SCHEMES.includes(value)) {
      throw new Error(`Unknown ${label} "${value}"`);
    }
  }
  // Validate the theme pack slug like the CLI (cli.ts) and preset (preset.ts)
  // paths do (ADR #2818 Decision 7 / #2823 codex-review follow-up) — an
  // unvalidated slug here would be written verbatim into zfb.config.ts and
  // only fail when the generated site's build reaches plugin setup.
  if (rest.themePack && !THEME_PACKS.some((t) => t.slug === rest.themePack)) {
    const catalog = THEME_PACKS.map((t) => t.slug).join(", ");
    throw new Error(`Unknown theme pack "${rest.themePack}". Available: ${catalog}`);
  }
  // Validate headerRightItems/metaTags shape like the preset (preset.ts) path
  // does (#2922) — the two validators are shared via preset.ts so this can
  // never drift from `validatePreset()`'s rules. Booleans (cjkFriendly,
  // minifyHtml) need no validation.
  if (rest.headerRightItems !== undefined) {
    const err = validateHeaderRightItems(rest.headerRightItems);
    if (err) throw new Error(err);
  }
  if (rest.metaTags !== undefined) {
    const err = validateMetaTags(rest.metaTags);
    if (err) throw new Error(err);
  }
  if (rest.contentSignals !== undefined) {
    const err = validateContentSignals(rest.contentSignals);
    if (err) throw new Error(err);
  }
  const agentMcp = normalizeAgentMcpChoices({
    agentExport: rest.features.includes("agentExport") ? true : undefined,
    mcp: rest.features.includes("mcp"),
    mcpDeploy: rest.mcpDeploy,
  });
  if (agentMcp.error) throw new Error(agentMcp.error);
  const features =
    agentMcp.agentExport === true && !rest.features.includes("agentExport")
      ? [...rest.features, "agentExport"]
      : rest.features;
  let changelogPackages = rest.changelogPackages;
  if (changelogPackages !== undefined) {
    const err = validateChangelogPackages(changelogPackages);
    if (err) throw new Error(err);
    changelogPackages = parseChangelogPackages(changelogPackages);
  }
  const localePlan = resolveLocalePlan({
    defaultLang: rest.defaultLang ?? "en",
    additionalLangs: rest.additionalLangs,
    i18n: features.includes("i18n"),
  });
  const choices = {
    ...rest,
    mcpDeploy: agentMcp.mcpDeploy,
    defaultLang: localePlan.defaultLang,
    additionalLangs:
      rest.additionalLangs === undefined ? undefined : localePlan.additionalLangs,
    features: localePlan.i18n
      ? [...new Set([...features, "i18n"])]
      : features.filter((feature) => feature !== "i18n"),
    changelogPackages,
  };
  await scaffold(choices);
  // No `destination` on CreateOptions — the programmatic API keeps the
  // project name doubling as the directory, so the resolver falls back to it.
  const targetDir = resolveTargetDir(choices);
  if (install) {
    installDependencies(targetDir, choices.packageManager);
  }
  if (git) {
    initGitRepo(targetDir);
  }
  return targetDir;
}
