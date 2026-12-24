import fs from "node:fs";
import minimist from "minimist";
import pc from "picocolors";
import {
  FEATURES,
  RETIRED_FEATURES,
  SINGLE_SCHEMES,
  SUPPORTED_LANGS,
  TAURI_RETIRED_MESSAGE,
  THEME_PACKS,
} from "./constants.js";
import {
  normalizeAgentMcpChoices,
  parseChangelogPackages,
  parseContentSignals,
  validateChangelogPackages,
} from "./preset.js";
import {
  normalizeDestination,
  splitDestination,
  validateProjectName,
} from "./utils.js";
import { resolveLocalePlan } from "./locale-plan.js";
import { TEMPLATE_IDS, validateTemplate, type TemplateId } from "./templates.js";

export interface CliArgs {
  /**
   * The `--name` flag: a bare package name. Kept separate from `destination`
   * so the locked project-name grammar still rejects a path here.
   */
  name?: string;
  /**
   * The first positional argument: the directory to scaffold into. May be a
   * path; its final segment becomes the project name unless `--name` overrides.
   */
  destination?: string;
  lang?: string;
  additionalLangs?: string[];
  /** Starter template id. Validated by validateArgs(). */
  template?: TemplateId;
  colorSchemeMode?: "single" | "light-dark";
  scheme?: string;
  lightScheme?: string;
  darkScheme?: string;
  defaultMode?: "light" | "dark";
  respectSystemPreference?: boolean;
  /** Theme pack slug (ADR #2818 Decision 7). Validated against THEME_PACKS. */
  themePack?: string;
  i18n?: boolean;
  search?: boolean;
  sidebarFilter?: boolean;
  designTokenPanel?: boolean;
  sidebarResizer?: boolean;
  sidebarToggle?: boolean;
  versioning?: boolean;
  claudeCodeDocs?: boolean;
  codexDocs?: boolean;
  claudeSkills?: boolean;
  claudeSkillsWriting?: boolean;
  docHistory?: boolean;
  llmsTxt?: boolean;
  agentExport?: boolean;
  mcp?: boolean;
  skillSymlinker?: boolean;
  footerNavGroup?: boolean;
  dynamicPageTransition?: boolean;
  footerCopyright?: boolean;
  changelog?: boolean;
  changelogPackages?: string[];
  mcpDeploy?: string;
  /** Raw `--content-signals` value; validateArgs() parses it. */
  contentSignals?: string;
  tagGovernance?: boolean;
  footerTaglist?: boolean;
  bodyFootUtil?: boolean;
  noindex?: boolean;
  githubUrl?: string;
  preset?: string;
  pm?: "pnpm" | "npm" | "yarn" | "bun";
  install?: boolean;
  /** Initialize a git repository + initial commit after scaffolding (default on). */
  git?: boolean;
  yes?: boolean;
  help?: boolean;
  version?: boolean;
  /** Set when argv requests a retired feature; validateArgs() reports it first. */
  retiredFlagError?: string;
  /**
   * Set when argv holds unknown flags, a value flag without its value, or
   * more than one positional; validateArgs() reports it right after retired.
   */
  argError?: string;
}

/** Flags that take a value (`--flag <value>` / `--flag=<value>`). */
export const STRING_FLAGS = [
  "name",
  "lang",
  "additional-langs",
  "template",
  "color-scheme-mode",
  "scheme",
  "light-scheme",
  "dark-scheme",
  "default-mode",
  "theme-pack",
  "changelog-packages",
  "mcp-deploy",
  "content-signals",
  "github-url",
  "preset",
  "pm",
] as const;

/** Boolean flags that also accept a `--no-<flag>` negation. */
export const NEGATABLE_FLAGS: readonly string[] = [
  "respect-system-preference",
  ...FEATURES.map((f) => f.cliFlag),
  "install",
  "git",
];

/** Boolean flags that only make sense affirmatively. */
const ACTION_FLAGS = ["yes", "help", "version"] as const;

/** Single-letter aliases, keyed by short flag. */
export const SHORT_ALIASES = {
  h: "help",
  v: "version",
  y: "yes",
} as const;

// Mirrors minimist's own test for "the next token is another flag, not a value"
// so a value is reported missing exactly when minimist would not consume one.
const LOOKS_LIKE_FLAG = /^(-|--)[^-]/;

/**
 * Report argv tokens the CLI would otherwise silently drop: unknown long or
 * short flags, value flags with no value, and positionals beyond the single
 * destination. Returns null when argv is clean. Retired feature spellings
 * count as known here because findRetiredFlagError() owns them.
 */
export function findArgError(argv: string[]): string | null {
  const stringFlags = new Set<string>(STRING_FLAGS);
  const negatable = new Set<string>([
    ...NEGATABLE_FLAGS,
    ...RETIRED_FEATURES.map((f) => f.cliFlag),
  ]);
  const unknown: string[] = [];
  const missingValue: string[] = [];
  const positionals: string[] = [];

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i]!;
    if (token === "--") {
      positionals.push(...argv.slice(i + 1));
      break;
    }
    if (token.startsWith("--")) {
      const eq = token.indexOf("=");
      const name = token.slice(2, eq === -1 ? undefined : eq);
      if (stringFlags.has(name)) {
        if (eq === -1) {
          const next = argv[i + 1];
          if (next === undefined || next === "--" || LOOKS_LIKE_FLAG.test(next)) {
            missingValue.push(token);
          } else {
            i++;
          }
        }
        continue;
      }
      const positive = name.startsWith("no-") ? name.slice(3) : name;
      if (
        negatable.has(positive) ||
        (ACTION_FLAGS as readonly string[]).includes(name)
      ) {
        // minimist lets a boolean consume a literal true/false that follows it.
        if (eq === -1 && (argv[i + 1] === "true" || argv[i + 1] === "false")) i++;
        continue;
      }
      unknown.push(token);
      continue;
    }
    if (token.length > 1 && token.startsWith("-")) {
      const letters = token.slice(1);
      if (![...letters].every((c) => c in SHORT_ALIASES)) unknown.push(token);
      continue;
    }
    positionals.push(token);
  }

  const problems: string[] = [];
  if (unknown.length > 0) {
    problems.push(
      `Unknown option${unknown.length > 1 ? "s" : ""}: ${unknown.join(", ")}`,
    );
  }
  if (missingValue.length > 0) {
    problems.push(
      `Missing value for ${missingValue.join(", ")}`,
    );
  }
  if (positionals.length > 1) {
    problems.push(
      `Unexpected extra argument${positionals.length > 2 ? "s" : ""}: ${positionals.slice(1).join(" ")} (only one destination is accepted)`,
    );
  }
  if (problems.length === 0) return null;
  return `${problems.join(". ")}. Run "create-zudo-doc --help" for usage.`;
}

/** The package version, read from the package.json that ships beside src/ and dist/. */
export function readPackageVersion(): string {
  const pkg = JSON.parse(
    fs.readFileSync(new URL("../package.json", import.meta.url), "utf-8"),
  ) as { version: string };
  return pkg.version;
}

/**
 * Reject any retired feature flag other than its exact legacy negative
 * spellings (`--no-<flag>`, `--<flag>=false`), which previously exported
 * commands still contain and which stay silent no-ops. Raw argv is scanned
 * before minimist so a later negative flag or value coercion cannot mask an
 * affirmative request.
 */
export function findRetiredFlagError(argv: string[]): string | null {
  const rejected: string[] = [];
  // No `--` terminator handling: wasPassed() also honours feature flags after
  // `--`, so a `-- --tauri` passthrough must be rejected too.
  for (const token of argv) {
    for (const { cliFlag } of RETIRED_FEATURES) {
      const isNegative =
        token === `--no-${cliFlag}` || token === `--${cliFlag}=false`;
      if (isNegative) continue;
      if (
        token === `--${cliFlag}` ||
        token.startsWith(`--${cliFlag}=`) ||
        token.startsWith(`--no-${cliFlag}=`)
      ) {
        rejected.push(token);
      }
    }
  }
  if (rejected.length === 0) return null;
  return `${TAURI_RETIRED_MESSAGE}. Remove ${rejected.join(", ")} from the command.`;
}

/** Presets are the base layer; an explicitly supplied CLI list replaces it. */
export function layerAdditionalLangs(
  presetValue: string[] | undefined,
  cliValue: string[] | undefined,
): string[] | undefined {
  return cliValue === undefined ? presetValue : cliValue;
}

export function parseArgs(argv: string[] = process.argv.slice(2)): CliArgs {
  const raw = minimist(argv, {
    string: [...STRING_FLAGS],
    // Declared so a boolean never swallows the next token (`--yes my-docs`
    // must keep my-docs as the destination). minimist then defaults every
    // boolean to false, so "not passed" vs "--no-flag" is told apart by
    // wasPassed() scanning the original argv, never by the parsed value.
    boolean: [...NEGATABLE_FLAGS, ...ACTION_FLAGS],
    alias: { ...SHORT_ALIASES },
  });

  /** Check if a boolean flag was explicitly passed in argv. */
  function wasPassed(flag: string): boolean {
    return argv.some(
      (a) => a === `--${flag}` || a === `--no-${flag}`,
    );
  }

  const args: CliArgs = {};

  const retiredFlagError = findRetiredFlagError(argv);
  if (retiredFlagError) args.retiredFlagError = retiredFlagError;
  const argError = findArgError(argv);
  if (argError) args.argError = argError;

  // Destination: first positional arg. Project name: --name (a bare name), or
  // the destination's final segment when --name is absent.
  if (raw.name) args.name = raw.name;
  if (raw._.length > 0 && typeof raw._[0] === "string") {
    args.destination = raw._[0];
  }

  if (raw.lang) args.lang = raw.lang;
  if (raw.template !== undefined) {
    args.template = String(raw.template) as TemplateId;
  }
  if (raw["additional-langs"] !== undefined) {
    const value = raw["additional-langs"];
    args.additionalLangs = (
      typeof value === "string" ? value : String(value)
    ).split(",");
  }
  if (raw["color-scheme-mode"]) args.colorSchemeMode = raw["color-scheme-mode"];
  if (raw.scheme) args.scheme = raw.scheme;
  if (raw["light-scheme"]) args.lightScheme = raw["light-scheme"];
  if (raw["dark-scheme"]) args.darkScheme = raw["dark-scheme"];
  if (raw["default-mode"]) args.defaultMode = raw["default-mode"];
  if (raw["theme-pack"]) args.themePack = raw["theme-pack"];
  if (raw["changelog-packages"] !== undefined) {
    args.changelogPackages = parseChangelogPackages(
      typeof raw["changelog-packages"] === "string"
        ? raw["changelog-packages"]
        : String(raw["changelog-packages"] ?? ""),
    );
  }
  if (raw["mcp-deploy"] !== undefined) {
    args.mcpDeploy = String(raw["mcp-deploy"]);
  }
  if (raw["content-signals"] !== undefined) {
    args.contentSignals = String(raw["content-signals"]);
  }
  if (raw.preset) args.preset = raw.preset;
  if (raw.pm) args.pm = raw.pm;
  if (typeof raw["github-url"] === "string") args.githubUrl = raw["github-url"];

  // Boolean flags — only set if explicitly passed in argv
  if (wasPassed("respect-system-preference")) {
    args.respectSystemPreference = raw["respect-system-preference"] !== false;
  }

  // Feature flags — driven by FEATURES constant
  for (const f of FEATURES) {
    if (wasPassed(f.cliFlag)) {
      (args as Record<string, unknown>)[f.value] = raw[f.cliFlag] !== false;
    }
  }

  if (wasPassed("install")) args.install = raw["install"] !== false;
  if (wasPassed("git")) args.git = raw["git"] !== false;
  if (raw.yes || raw.y) args.yes = true;
  if (raw.help || raw.h) args.help = true;
  if (raw.version || raw.v) args.version = true;

  return args;
}

export function printHelp(): void {
  const langList = SUPPORTED_LANGS.map((l) => l.value).join(", ");
  const themePackList = THEME_PACKS.map((t) => t.slug).join(", ");
  const featureHelp = FEATURES.map(
    (f) => `  --[no-]${f.cliFlag.padEnd(22)} ${f.hint}`,
  ).join("\n");
  console.log(`
${pc.bold("Usage:")} create-zudo-doc [destination] [options]

${pc.dim("  destination")}                  Directory to create the project in; may be a path
                               (e.g. sub/my-docs). Its last segment becomes the
                               project name. Default: my-docs

${pc.bold("Options:")}
  --name <name>                Project name written to package.json. Overrides
                               the name derived from the destination's last segment
  --lang <code>                Default language (${langList})
                               Default: en
  --additional-langs <a,b>     Additional locale codes (ordered; implies i18n)
  --template <id>              Starter template (${TEMPLATE_IDS.join(", ")})
                               The wizard preselects standard
  --color-scheme-mode <mode>   single | light-dark
  --scheme <name>              Color scheme (single mode)
  --light-scheme <name>        Light scheme (light-dark mode)
  --dark-scheme <name>         Dark scheme (light-dark mode)
  --default-mode <mode>        light | dark (light-dark mode)
  --[no-]respect-system-preference
                               Respect OS color scheme preference
  --theme-pack <slug>          Theme pack (${themePackList})
                               Default: graphite ("default" is an alias of Graphite; Classic is "classic")
${featureHelp}
  --changelog-packages <a,b>  Per-package changelog pages (implies changelog)
  --mcp-deploy <target>       MCP deployment preset (cloudflare)
  --content-signals <list>    robots.txt Content Signals, e.g.
                               search=yes,ai-input=yes,ai-train=no
  --github-url <url>           GitHub repository URL (drives header link + source link)
  --preset <path>              Load settings from a JSON preset file (use "-" for stdin)
  --pm <manager>               pnpm | npm | yarn | bun
  --[no-]install               Install dependencies after scaffolding
  --[no-]git                   Initialize a git repository + initial commit
                               (default: on; enables doc-history metadata)
  -y, --yes                    Use defaults for unspecified options, skip prompts
  -h, --help                   Show this help message
  -v, --version                Print the create-zudo-doc version

${pc.bold("Examples:")}
  ${pc.dim("# Interactive mode (default)")}
  create-zudo-doc

  ${pc.dim("# Non-interactive with defaults")}
  create-zudo-doc my-docs --yes

  ${pc.dim("# Start from a template")}
  create-zudo-doc my-docs --template standard --yes

  ${pc.dim("# Fully specified")}
  create-zudo-doc my-docs --lang ja --scheme "Default Dark" --no-i18n --pm pnpm --install

  ${pc.dim("# Scaffold into a subdirectory (package name: ref-doc)")}
  create-zudo-doc sub/ref-doc --yes

  ${pc.dim("# Per-package changelog pages")}
  create-zudo-doc my-docs --changelog-packages core,cli --yes

  ${pc.dim("# Cloudflare-hosted MCP plus static agent-readable export")}
  create-zudo-doc my-docs --mcp --mcp-deploy cloudflare --yes
`);
}

export function validateArgs(args: CliArgs): string | null {
  if (args.retiredFlagError) return args.retiredFlagError;

  const agentMcp = normalizeAgentMcpChoices({
    agentExport: args.agentExport,
    mcp: args.mcp,
    mcpDeploy: args.mcpDeploy,
    deferMcpRequirement: args.preset !== undefined,
  });
  if (agentMcp.error) return agentMcp.error;

  if (args.template !== undefined) {
    const templateError = validateTemplate(args.template, "--template");
    if (templateError) return templateError;
  }

  if (args.lang) {
    const validLangs = SUPPORTED_LANGS.map((l) => l.value);
    if (!validLangs.includes(args.lang)) {
      return `Invalid language "${args.lang}". Supported: ${validLangs.join(", ")}`;
    }
  }

  // A preset may supply the primary locale, so defer cross-field validation
  // until the layered choices reach runPrompts() when --lang is omitted.
  if (
    args.additionalLangs !== undefined &&
    (args.preset === undefined || args.lang !== undefined)
  ) {
    try {
      resolveLocalePlan({
        defaultLang: args.lang ?? "en",
        additionalLangs: args.additionalLangs,
        i18n: args.i18n ?? false,
        i18nExplicitlyDisabled: args.i18n === false,
      });
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
  }

  if (args.colorSchemeMode && !["single", "light-dark"].includes(args.colorSchemeMode)) {
    return `Invalid color-scheme-mode "${args.colorSchemeMode}". Must be "single" or "light-dark"`;
  }

  if (args.scheme && !SINGLE_SCHEMES.includes(args.scheme)) {
    return `Unknown color scheme "${args.scheme}"`;
  }

  if (args.lightScheme && !SINGLE_SCHEMES.includes(args.lightScheme)) {
    return `Unknown light scheme "${args.lightScheme}"`;
  }

  if (args.darkScheme && !SINGLE_SCHEMES.includes(args.darkScheme)) {
    return `Unknown dark scheme "${args.darkScheme}"`;
  }

  if (args.defaultMode && !["light", "dark"].includes(args.defaultMode)) {
    return `Invalid default-mode "${args.defaultMode}". Must be "light" or "dark"`;
  }

  if (args.themePack && !THEME_PACKS.some((t) => t.slug === args.themePack)) {
    const catalog = THEME_PACKS.map((t) => t.slug).join(", ");
    return `Unknown theme pack "${args.themePack}". Available: ${catalog}`;
  }

  if (args.pm && !["pnpm", "npm", "yarn", "bun"].includes(args.pm)) {
    return `Invalid package manager "${args.pm}". Must be pnpm, npm, yarn, or bun`;
  }

  if (args.changelogPackages !== undefined) {
    const changelogError = validateChangelogPackages(args.changelogPackages);
    if (changelogError) return changelogError;
  }

  if (args.contentSignals !== undefined) {
    const { error } = parseContentSignals(args.contentSignals);
    if (error) return error;
  }

  // Validate scheme combinations
  if (args.colorSchemeMode === "single" && (args.lightScheme || args.darkScheme)) {
    return `--light-scheme and --dark-scheme are only valid with --color-scheme-mode light-dark`;
  }

  if (args.colorSchemeMode === "light-dark" && args.scheme) {
    return `--scheme is only valid with --color-scheme-mode single`;
  }

  if (args.name) {
    const nameError = validateProjectName(args.name);
    if (nameError) return nameError;
  }

  if (args.destination !== undefined) {
    // With --name present the derived segment is overridden, so the final
    // segment only has to be a legal *directory* name — but a destination that
    // names no final segment at all (".", "..", "/") is still refused.
    const result = args.name
      ? normalizeDestination(args.destination)
      : splitDestination(args.destination);
    if (!result.ok) return result.error;
  }

  // Last, so a value-specific diagnosis (e.g. a --content-signals list the
  // shell split at a space) wins over the generic stray-argument report.
  if (args.argError) return args.argError;

  return null;
}
