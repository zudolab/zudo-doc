import fs from "fs";
import {
  FEATURES,
  retiredFeatureError,
  SINGLE_SCHEMES,
  SUPPORTED_LANGS,
  THEME_PACKS,
} from "./constants.js";
import type { PartialChoices } from "./prompts.js";
import { validateProjectName } from "./utils.js";
import { resolveLocalePlan } from "./locale-plan.js";
import { validateTemplate, type TemplateId } from "./templates.js";

/**
 * Header-right item shapes accepted in v1 of preset support. Mirrors
 * `HeaderRightComponentItem` and `HeaderRightTriggerItem` from
 * `src/config/settings-types.ts`. The wider `link`/`html` variants are
 * intentionally rejected for now — they need free-text fields that pollute
 * the JSON preset schema and the generator UI.
 */
export type PresetHeaderRightComponentName =
  | "theme-toggle"
  | "language-switcher"
  | "version-switcher"
  | "github-link"
  | "search";

export type PresetHeaderRightTriggerName =
  | "design-token-panel"
  | "ai-chat";

export interface PresetHeaderRightComponentItem {
  type: "component";
  component: PresetHeaderRightComponentName;
}

export interface PresetHeaderRightTriggerItem {
  type: "trigger";
  trigger: PresetHeaderRightTriggerName;
}

export type PresetHeaderRightItem =
  | PresetHeaderRightComponentItem
  | PresetHeaderRightTriggerItem;

const VALID_HEADER_RIGHT_COMPONENTS = new Set<PresetHeaderRightComponentName>([
  "theme-toggle",
  "language-switcher",
  "version-switcher",
  "github-link",
  "search",
]);

const VALID_HEADER_RIGHT_TRIGGERS = new Set<PresetHeaderRightTriggerName>([
  "design-token-panel",
  "ai-chat",
]);

export interface PresetMetaTagsConfig {
  description?: boolean;
  keywords?: string | false;
  ogImage?: string | false;
  ogSiteName?: boolean;
  twitterCard?: "summary" | "summary_large_image" | false;
  twitterSite?: string;
  twitterCreator?: string;
}

/**
 * Content Signals (https://contentsignals.org) for the generated robots.txt.
 * Mirrors `ContentSignalsConfig` in `@takazudo/zudo-doc`: `true` is `yes`,
 * `false` is `no`, and an omitted key expresses no preference.
 */
export interface PresetContentSignalsConfig {
  search?: boolean;
  aiInput?: boolean;
  aiTrain?: boolean;
}

/** Config key and robots.txt name of each Content Signal, in policy order. */
export const CONTENT_SIGNAL_FIELDS = [
  ["search", "search"],
  ["aiInput", "ai-input"],
  ["aiTrain", "ai-train"],
] as const satisfies ReadonlyArray<readonly [keyof PresetContentSignalsConfig, string]>;

/**
 * Validates a `contentSignals` value. Shared by `validatePreset()` and
 * `createZudoDoc()` so the two entry points accept the same shape.
 */
export function validateContentSignals(value: unknown): string | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return `"contentSignals" must be an object such as { "search": true, "aiInput": true, "aiTrain": false }`;
  }
  for (const [key, signal] of Object.entries(value)) {
    if (!CONTENT_SIGNAL_FIELDS.some(([field]) => field === key)) {
      return `Unknown "contentSignals" key "${key}". Allowed keys: ${CONTENT_SIGNAL_FIELDS.map(([field]) => field).join(", ")}`;
    }
    if (signal !== undefined && typeof signal !== "boolean") {
      return `"contentSignals.${key}" must be a boolean`;
    }
  }
  return null;
}

/**
 * Parse the CLI form of `--content-signals`, which uses the robots.txt
 * syntax: `search=yes,ai-input=yes,ai-train=no` (spaces allowed).
 */
export function parseContentSignals(
  text: string,
): { signals: PresetContentSignalsConfig; error: null } | { signals: null; error: string } {
  if (text.trim() === "") {
    return { signals: null, error: `--content-signals needs at least one entry, e.g. search=yes,ai-input=yes,ai-train=no` };
  }
  const signals: PresetContentSignalsConfig = {};
  for (const entry of text.split(",")) {
    const trimmed = entry.trim();
    // An unquoted "search=yes, ai-train=no" reaches here as "search=yes,": the shell split off the rest.
    if (trimmed === "") {
      return {
        signals: null,
        error: `--content-signals "${text}" has an empty entry. Separate entries with commas and quote a list that contains spaces, e.g. "search=yes, ai-train=no"`,
      };
    }
    const match = /^([a-z-]+)\s*=\s*(yes|no)$/i.exec(trimmed);
    const field = match
      ? CONTENT_SIGNAL_FIELDS.find(([, name]) => name === match[1]!.toLowerCase())
      : undefined;
    if (!match || !field) {
      return {
        signals: null,
        error: `Invalid --content-signals entry "${trimmed}". Use search, ai-input or ai-train with =yes or =no, e.g. search=yes,ai-input=yes,ai-train=no`,
      };
    }
    if (signals[field[0]] !== undefined) {
      return { signals: null, error: `--content-signals lists "${field[1]}" more than once` };
    }
    signals[field[0]] = match[2]!.toLowerCase() === "yes";
  }
  return { signals, error: null };
}

const CHANGELOG_PACKAGE_SLUG_RE = /^[a-z0-9][a-z0-9-]*$/;

/** The first and only MCP deployment preset supported by the initializer. */
export const MCP_DEPLOY_TARGETS = ["cloudflare"] as const;
export type McpDeployTarget = (typeof MCP_DEPLOY_TARGETS)[number];

export interface AgentMcpChoicesInput {
  agentExport?: boolean;
  mcp?: boolean;
  mcpDeploy?: unknown;
  /** CLI flags may be layered over a preset that supplies the MCP feature. */
  deferMcpRequirement?: boolean;
}

export interface AgentMcpChoicesNormalization {
  error: string | null;
  agentExport?: boolean;
  mcpDeploy?: McpDeployTarget;
}

/**
 * Validate and normalize the generator-only relationship between agent export
 * and MCP. Callers pass `agentExport: false` only when it was explicitly
 * disabled; an omitted value is eligible for MCP's required auto-enable.
 */
export function normalizeAgentMcpChoices(
  input: AgentMcpChoicesInput,
): AgentMcpChoicesNormalization {
  if (
    input.mcpDeploy !== undefined &&
    !MCP_DEPLOY_TARGETS.includes(input.mcpDeploy as McpDeployTarget)
  ) {
    return {
      error: `Unsupported mcpDeploy value. Supported value: cloudflare.`,
    };
  }

  if (input.mcp === true && input.agentExport === false) {
    return {
      error:
        `MCP requires agentExport: true. Remove the explicit agent export disable or disable MCP.`,
    };
  }

  if (
    input.mcpDeploy !== undefined &&
    input.mcp !== true &&
    !(input.deferMcpRequirement && input.mcp === undefined)
  ) {
    return {
      error: `mcpDeploy requires mcp: true. Enable MCP or remove mcpDeploy.`,
    };
  }

  if (input.mcp === true) {
    return {
      error: null,
      agentExport: true,
      mcpDeploy: (input.mcpDeploy as McpDeployTarget | undefined) ?? "cloudflare",
    };
  }

  return {
    error: null,
    agentExport: input.agentExport,
    mcpDeploy: input.mcpDeploy as McpDeployTarget | undefined,
  };
}

/**
 * Parse the comma-separated CLI form (or normalize the array form used by
 * presets and the programmatic API). Empty entries are ignored so a trailing
 * comma is harmless; validation below still rejects an entirely empty list.
 */
export function parseChangelogPackages(
  value: string | readonly string[],
): string[] {
  const values = typeof value === "string" ? value.split(",") : value;
  return values.map((slug) => slug.trim()).filter(Boolean);
}

/**
 * Shared changelog-package validation for CLI, JSON presets, and the
 * programmatic API. Keeping this next to the parser prevents the three entry
 * points from accepting different slug grammars or duplicate lists.
 */
export function validateChangelogPackages(list: unknown): string | null {
  if (!Array.isArray(list)) {
    return `"changelogPackages" must be an array`;
  }
  for (let i = 0; i < list.length; i++) {
    if (typeof list[i] !== "string") {
      return `changelogPackages[${i}] must be a string`;
    }
  }
  const packages = parseChangelogPackages(list as string[]);
  if (packages.length === 0) {
    return `"changelogPackages" must contain at least one package`;
  }
  const seen = new Set<string>();
  for (const slug of packages) {
    if (!CHANGELOG_PACKAGE_SLUG_RE.test(slug)) {
      return `Invalid changelog package slug "${slug}". Slugs must match /^[a-z0-9][a-z0-9-]*$/`;
    }
    if (seen.has(slug)) {
      return `Duplicate changelog package "${slug}"`;
    }
    seen.add(slug);
  }
  return null;
}

/**
 * Validates a `headerRightItems` value against the v1 preset allowlist.
 * Shared by `validatePreset()` (JSON preset path) and `createZudoDoc()`
 * (programmatic API path, #2922) so the two entry points can never drift.
 */
export function validateHeaderRightItems(items: unknown): string | null {
  if (!Array.isArray(items)) {
    return `"headerRightItems" must be an array`;
  }
  for (let i = 0; i < items.length; i++) {
    const item = items[i] as unknown;
    if (item === null || typeof item !== "object" || Array.isArray(item)) {
      return `headerRightItems[${i}] must be an object`;
    }
    const t = (item as { type?: unknown }).type;
    if (t === "link" || t === "html") {
      return `headerRightItems[${i}] type "${t}" is not supported in presets (v1) — edit zfb.config.ts after scaffold`;
    }
    if (t === "component") {
      const component = (item as { component?: unknown }).component;
      if (typeof component !== "string") {
        return `headerRightItems[${i}].component must be a string`;
      }
      if (!VALID_HEADER_RIGHT_COMPONENTS.has(
        component as PresetHeaderRightComponentName,
      )) {
        return `headerRightItems[${i}] unknown component "${component}". Allowed: ${[
          ...VALID_HEADER_RIGHT_COMPONENTS,
        ].join(", ")}`;
      }
    } else if (t === "trigger") {
      const trigger = (item as { trigger?: unknown }).trigger;
      if (typeof trigger !== "string") {
        return `headerRightItems[${i}].trigger must be a string`;
      }
      if (!VALID_HEADER_RIGHT_TRIGGERS.has(
        trigger as PresetHeaderRightTriggerName,
      )) {
        return `headerRightItems[${i}] unknown trigger "${trigger}". Allowed: ${[
          ...VALID_HEADER_RIGHT_TRIGGERS,
        ].join(", ")}`;
      }
    } else {
      return `headerRightItems[${i}] must have type "component" or "trigger" (got ${JSON.stringify(t)})`;
    }
  }
  return null;
}

/**
 * Validates a `metaTags` value's sub-field types. Shared by `validatePreset()`
 * (JSON preset path) and `createZudoDoc()` (programmatic API path, #2922) so
 * the two entry points can never drift.
 */
export function validateMetaTags(metaTags: unknown): string | null {
  if (typeof metaTags !== "object" || metaTags === null || Array.isArray(metaTags)) {
    return `"metaTags" must be an object`;
  }
  const mt = metaTags as PresetMetaTagsConfig;
  if (mt.description !== undefined && typeof mt.description !== "boolean") {
    return `"metaTags.description" must be a boolean`;
  }
  if (mt.keywords !== undefined && mt.keywords !== false && typeof mt.keywords !== "string") {
    return `"metaTags.keywords" must be a string or false`;
  }
  if (mt.ogImage !== undefined && mt.ogImage !== false && typeof mt.ogImage !== "string") {
    return `"metaTags.ogImage" must be a string or false`;
  }
  if (mt.ogSiteName !== undefined && typeof mt.ogSiteName !== "boolean") {
    return `"metaTags.ogSiteName" must be a boolean`;
  }
  if (
    mt.twitterCard !== undefined &&
    mt.twitterCard !== false &&
    mt.twitterCard !== "summary" &&
    mt.twitterCard !== "summary_large_image"
  ) {
    return `"metaTags.twitterCard" must be "summary", "summary_large_image", or false`;
  }
  if (mt.twitterSite !== undefined && typeof mt.twitterSite !== "string") {
    return `"metaTags.twitterSite" must be a string`;
  }
  if (mt.twitterCreator !== undefined && typeof mt.twitterCreator !== "string") {
    return `"metaTags.twitterCreator" must be a string`;
  }
  return null;
}

export interface PresetJson {
  projectName?: string;
  defaultLang?: string;
  additionalLangs?: string[];
  /** Starter template: "minimal", "standard" or "icon-navs". */
  template?: TemplateId;
  colorSchemeMode?: "single" | "light-dark";
  singleScheme?: string;
  lightScheme?: string;
  darkScheme?: string;
  defaultMode?: "light" | "dark";
  respectPrefersColorScheme?: boolean;
  /** Theme pack slug (ADR #2818 Decision 7), validated against THEME_PACKS. */
  themePack?: string;
  features?: string[];
  /** MCP deployment preset; currently Cloudflare Workers Static Assets only. */
  mcpDeploy?: McpDeployTarget;
  /** Package slugs for the nested changelog layout. */
  changelogPackages?: string[];
  githubUrl?: string;
  cjkFriendly?: boolean;
  minifyHtml?: boolean;
  packageManager?: "pnpm" | "npm" | "yarn" | "bun";
  headerRightItems?: PresetHeaderRightItem[];
  metaTags?: PresetMetaTagsConfig;
  /** Content Signals for robots.txt; omitted publishes none. */
  contentSignals?: PresetContentSignalsConfig;
}

export function loadPreset(pathOrStdin: string): PartialChoices {
  let raw: string;
  if (pathOrStdin === "-") {
    raw = fs.readFileSync(0, "utf8");
  } else {
    raw = fs.readFileSync(pathOrStdin, "utf8");
  }

  const json: unknown = JSON.parse(raw);
  const error = validatePreset(json);
  if (error) {
    throw new Error(error);
  }
  for (const key of findUnknownPresetKeys(json)) {
    console.warn(`Warning: unknown key "${key}" in preset — ignored`);
  }
  return presetToChoices(json as PresetJson);
}

// Runtime copies of the preset interfaces' keys; the `satisfies` clauses plus
// the exhaustiveness checks below keep them in step with the types.
const PRESET_KEYS = [
  "projectName",
  "defaultLang",
  "additionalLangs",
  "template",
  "colorSchemeMode",
  "singleScheme",
  "lightScheme",
  "darkScheme",
  "defaultMode",
  "respectPrefersColorScheme",
  "themePack",
  "features",
  "mcpDeploy",
  "changelogPackages",
  "githubUrl",
  "cjkFriendly",
  "minifyHtml",
  "packageManager",
  "headerRightItems",
  "metaTags",
  "contentSignals",
] as const satisfies readonly (keyof PresetJson)[];
const META_TAG_KEYS = [
  "description",
  "keywords",
  "ogImage",
  "ogSiteName",
  "twitterCard",
  "twitterSite",
  "twitterCreator",
] as const satisfies readonly (keyof PresetMetaTagsConfig)[];
type AssertNever<T extends never> = T;
export type PresetKeysAreExhaustive = AssertNever<
  Exclude<keyof PresetJson, (typeof PRESET_KEYS)[number]>
>;
export type MetaTagKeysAreExhaustive = AssertNever<
  Exclude<keyof PresetMetaTagsConfig, (typeof META_TAG_KEYS)[number]>
>;

/**
 * Keys a preset object carries that the generator does not read — usually a
 * typo such as "feautres". Nested `metaTags` keys are reported as
 * `metaTags.<key>`; unknown feature names are warned about by
 * presetToChoices() and `contentSignals` keys are rejected by its validator.
 */
export function findUnknownPresetKeys(json: unknown): string[] {
  if (json === null || typeof json !== "object" || Array.isArray(json)) return [];
  const known = new Set<string>(PRESET_KEYS);
  const unknown = Object.keys(json).filter((key) => !known.has(key));
  const metaTags = (json as { metaTags?: unknown }).metaTags;
  if (metaTags !== null && typeof metaTags === "object" && !Array.isArray(metaTags)) {
    const knownMeta = new Set<string>(META_TAG_KEYS);
    for (const key of Object.keys(metaTags)) {
      if (!knownMeta.has(key)) unknown.push(`metaTags.${key}`);
    }
  }
  return unknown;
}

const VALID_LANGS = new Set(SUPPORTED_LANGS.map((l) => l.value));
const VALID_SCHEMES = new Set(SINGLE_SCHEMES);
const VALID_PMS = new Set(["pnpm", "npm", "yarn", "bun"]);
const VALID_THEME_PACKS = new Set(THEME_PACKS.map((t) => t.slug));

export function validatePreset(json: unknown): string | null {
  if (json === null || typeof json !== "object" || Array.isArray(json)) {
    return "Preset must be a JSON object";
  }
  const p = json as PresetJson;
  if (p.projectName !== undefined) {
    // Untyped JSON — guard the type before the string validator, otherwise
    // RegExp.test would coerce numbers/booleans and could accept them.
    if (typeof p.projectName !== "string") {
      return "Invalid projectName: must be a string";
    }
    const nameError = validateProjectName(p.projectName);
    if (nameError) return `Invalid projectName: ${nameError}`;
  }
  if (p.template !== undefined) {
    const err = validateTemplate(p.template, "template");
    if (err) return `${err} (in preset)`;
  }
  if (p.features !== undefined && !Array.isArray(p.features)) {
    return `"features" must be an array in preset`;
  }
  const retiredError = retiredFeatureError(p.features);
  if (retiredError) return retiredError;
  const agentMcp = normalizeAgentMcpChoices({
    agentExport: p.features?.includes("agentExport") ? true : undefined,
    mcp: p.features?.includes("mcp") ?? false,
    mcpDeploy: p.mcpDeploy,
  });
  if (agentMcp.error) return agentMcp.error;
  if (p.changelogPackages !== undefined) {
    if (!Array.isArray(p.changelogPackages)) {
      return `"changelogPackages" must be an array in preset`;
    }
    const changelogPackages = p.changelogPackages.every(
      (slug): slug is string => typeof slug === "string",
    )
      ? parseChangelogPackages(p.changelogPackages)
      : p.changelogPackages;
    const err = validateChangelogPackages(changelogPackages);
    if (err) return err;
  }
  if (p.defaultLang && !VALID_LANGS.has(p.defaultLang)) {
    return `Invalid language "${p.defaultLang}" in preset`;
  }
  if (p.additionalLangs !== undefined) {
    try {
      resolveLocalePlan({
        defaultLang: p.defaultLang ?? "en",
        additionalLangs: p.additionalLangs,
        i18n: p.features?.includes("i18n") ?? false,
      });
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
  }
  if (p.colorSchemeMode && !["single", "light-dark"].includes(p.colorSchemeMode)) {
    return `Invalid colorSchemeMode "${p.colorSchemeMode}" in preset`;
  }
  if (p.singleScheme && !VALID_SCHEMES.has(p.singleScheme)) {
    return `Unknown color scheme "${p.singleScheme}" in preset`;
  }
  if (p.lightScheme && !VALID_SCHEMES.has(p.lightScheme)) {
    return `Unknown light scheme "${p.lightScheme}" in preset`;
  }
  if (p.darkScheme && !VALID_SCHEMES.has(p.darkScheme)) {
    return `Unknown dark scheme "${p.darkScheme}" in preset`;
  }
  if (p.defaultMode && !["light", "dark"].includes(p.defaultMode)) {
    return `Invalid defaultMode "${p.defaultMode}" in preset`;
  }
  if (p.themePack !== undefined) {
    if (typeof p.themePack !== "string") {
      return `"themePack" must be a string in preset`;
    }
    if (!VALID_THEME_PACKS.has(p.themePack)) {
      return `Unknown theme pack "${p.themePack}" in preset. Available: ${[...VALID_THEME_PACKS].join(", ")}`;
    }
  }
  if (p.packageManager && !VALID_PMS.has(p.packageManager)) {
    return `Invalid packageManager "${p.packageManager}" in preset`;
  }
  if (p.cjkFriendly !== undefined && typeof p.cjkFriendly !== "boolean") {
    return `"cjkFriendly" must be a boolean in preset`;
  }
  if (p.minifyHtml !== undefined && typeof p.minifyHtml !== "boolean") {
    return `"minifyHtml" must be a boolean in preset`;
  }
  if (p.headerRightItems !== undefined) {
    const err = validateHeaderRightItems(p.headerRightItems);
    if (err) return err;
  }
  if (p.metaTags !== undefined) {
    const err = validateMetaTags(p.metaTags);
    if (err) return err;
  }
  if (p.contentSignals !== undefined) {
    const err = validateContentSignals(p.contentSignals);
    if (err) return err;
  }
  // Cross-field validation
  if (p.colorSchemeMode === "single" && (p.lightScheme || p.darkScheme)) {
    return `lightScheme/darkScheme are only valid with colorSchemeMode "light-dark"`;
  }
  if (p.colorSchemeMode === "light-dark" && p.singleScheme) {
    return `singleScheme is only valid with colorSchemeMode "single"`;
  }
  return null;
}

const KNOWN_FEATURES = new Set(FEATURES.map((f) => f.value));

export function presetToChoices(json: PresetJson): PartialChoices {
  const retiredError = retiredFeatureError(json.features);
  if (retiredError) throw new Error(retiredError);
  const choices: PartialChoices = {};

  if (json.projectName) choices.projectName = json.projectName;
  if (json.defaultLang) choices.defaultLang = json.defaultLang;
  if (json.template !== undefined) choices.template = json.template;
  if (json.additionalLangs !== undefined) {
    choices.additionalLangs = resolveLocalePlan({
      defaultLang: json.defaultLang ?? "en",
      additionalLangs: json.additionalLangs,
      i18n: json.features?.includes("i18n") ?? false,
    }).additionalLangs;
  }
  if (json.colorSchemeMode) choices.colorSchemeMode = json.colorSchemeMode;
  if (json.singleScheme) choices.singleScheme = json.singleScheme;
  if (json.lightScheme) choices.lightScheme = json.lightScheme;
  if (json.darkScheme) choices.darkScheme = json.darkScheme;
  if (json.defaultMode) choices.defaultMode = json.defaultMode;
  if (json.respectPrefersColorScheme !== undefined) {
    choices.respectPrefersColorScheme = json.respectPrefersColorScheme;
  }
  if (json.themePack) choices.themePack = json.themePack;
  if (json.packageManager) choices.packageManager = json.packageManager;
  if (json.githubUrl !== undefined) choices.githubUrl = json.githubUrl;
  if (json.cjkFriendly !== undefined) choices.cjkFriendly = json.cjkFriendly;
  if (json.minifyHtml !== undefined) choices.minifyHtml = json.minifyHtml;
  if (json.changelogPackages !== undefined) {
    choices.changelogPackages = parseChangelogPackages(json.changelogPackages);
  }
  if (json.headerRightItems !== undefined) {
    choices.headerRightItems = json.headerRightItems;
  }
  if (json.metaTags !== undefined) {
    choices.metaTags = json.metaTags;
  }
  if (json.contentSignals !== undefined) {
    choices.contentSignals = json.contentSignals;
  }

  const agentMcp = normalizeAgentMcpChoices({
    agentExport: json.features?.includes("agentExport") ? true : undefined,
    mcp: json.features?.includes("mcp") ?? false,
    mcpDeploy: json.mcpDeploy,
  });
  if (agentMcp.error) throw new Error(agentMcp.error);
  if (agentMcp.mcpDeploy !== undefined) {
    choices.mcpDeploy = agentMcp.mcpDeploy;
  }

  if (json.features) {
    // Warn about unrecognized feature names
    for (const name of json.features) {
      if (!KNOWN_FEATURES.has(name)) {
        console.warn(`Warning: unknown feature "${name}" in preset — ignored`);
      }
    }

    const featureMap: Partial<Record<string, boolean>> = {};
    for (const f of FEATURES) {
      featureMap[f.value] = json.features.includes(f.value);
    }
    if (agentMcp.agentExport === true) featureMap.agentExport = true;
    choices.features = featureMap;
  } else if (agentMcp.agentExport === true) {
    choices.features = { agentExport: true };
  }

  return choices;
}
