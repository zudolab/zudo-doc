import { FEATURES } from "./constants.js";

/** Public starter template identifiers, in wizard order. */
export const TEMPLATE_IDS = ["minimal", "standard", "icon-navs"] as const;

export type TemplateId = (typeof TEMPLATE_IDS)[number];

/** Which shared content builder a template uses. */
export type StarterContentKind = "minimal" | "standard";

export interface StarterCategoryIcons {
  style: "rounded";
  bySlug: Record<string, string>;
  /** Also show each mapped category's icon on its header nav entry. */
  headerNav?: true;
}

export interface StarterTemplate {
  id: TemplateId;
  label: string;
  hint: string;
  recommended: boolean;
  content: StarterContentKind;
  /**
   * Overrides on top of each feature's ordinary `FEATURES[].default`.
   * Explicit CLI flags, preset `features` lists and API `features` still win.
   */
  featureOverrides: Partial<Record<string, boolean>>;
  /** Written to zudoDoc({ categoryIcons }) when set. */
  categoryIcons?: StarterCategoryIcons;
}

/** The interactive wizard preselects this template. */
export const DEFAULT_WIZARD_TEMPLATE: TemplateId = "standard";

export const TEMPLATE_GUIDE_URL =
  "https://zudo-doc.zudolab.dev/docs/getting-started/starter-templates/";

/** Minimal keeps only the footer copyright; every other optional feature is off. */
const MINIMAL_FEATURE_OVERRIDES: Partial<Record<string, boolean>> = {
  ...Object.fromEntries(FEATURES.map((feature) => [feature.value, false])),
  footerCopyright: true,
};

export const STARTER_TEMPLATES: readonly StarterTemplate[] = [
  {
    id: "minimal",
    label: "Minimal",
    hint: "A single page to start from scratch.",
    recommended: false,
    content: "minimal",
    featureOverrides: MINIMAL_FEATURE_OVERRIDES,
  },
  {
    id: "standard",
    label: "Standard",
    hint: "A small documentation site with guides and component examples.",
    recommended: true,
    content: "standard",
    featureOverrides: {},
  },
  {
    id: "icon-navs",
    label: "Icon Navs",
    hint: "Standard with category icons enabled.",
    recommended: false,
    content: "standard",
    featureOverrides: {},
    categoryIcons: {
      style: "rounded",
      bySlug: {
        "getting-started": "rocket",
        guides: "book-open",
        components: "components",
      },
      headerNav: true,
    },
  },
];

export function isTemplateId(value: unknown): value is TemplateId {
  return typeof value === "string" && (TEMPLATE_IDS as readonly string[]).includes(value);
}

export function getStarterTemplate(id: TemplateId): StarterTemplate {
  const template = STARTER_TEMPLATES.find((entry) => entry.id === id);
  if (!template) throw new Error(`Unknown starter template "${id}"`);
  return template;
}

/** `null` when valid; otherwise a message naming every supported identifier. */
export function validateTemplate(value: unknown, context = "template"): string | null {
  if (isTemplateId(value)) return null;
  const shown = typeof value === "string" ? `"${value}"` : JSON.stringify(value);
  return `Unknown ${context} ${shown}. Available templates: ${TEMPLATE_IDS.join(", ")}`;
}

/**
 * Feature defaults for a template. An omitted template keeps the ordinary
 * `FEATURES[].default` values so existing non-interactive callers see no change.
 */
export function templateFeatureDefaults(
  template: TemplateId | undefined,
): Record<string, boolean> {
  const overrides = template ? getStarterTemplate(template).featureOverrides : {};
  return Object.fromEntries(
    FEATURES.map((feature) => [feature.value, overrides[feature.value] ?? feature.default]),
  );
}

export function templateDefaultFeatureList(template: TemplateId | undefined): string[] {
  const defaults = templateFeatureDefaults(template);
  return FEATURES.filter((feature) => defaults[feature.value]).map((feature) => feature.value);
}
