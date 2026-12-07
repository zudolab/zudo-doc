import type { SectionCue, SectionLabelSource } from "./types.js";

export const CROSS_SECTION_MESSAGE_KEY = "nav.crossSection";

/**
 * Canonical document slug, or undefined when the value cannot name a doc.
 *
 * Synthetic sidebar ids, fragments, external URLs and pathnames are not
 * document slugs. A different directory, title or occurrence is decided later
 * by section identity, not here.
 */
export function destinationDocSlug(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const slug = value.trim();
  if (!slug || slug.startsWith("#") || slug.startsWith("/") || slug.startsWith("//")) return undefined;
  if (slug.startsWith("__link__") || slug.startsWith("__category__")) return undefined;
  if (slug.includes("#") || slug.includes("?") || slug.includes("://")) return undefined;
  if (/^[a-z][a-z0-9+.-]*:/i.test(slug)) return undefined;
  return slug;
}

function findSectionItem(
  items: readonly SectionLabelSource[],
  sectionId: string,
): SectionLabelSource | undefined {
  for (const item of items) {
    if (item.categoryMatch === sectionId) return item;
    if (item.children) {
      const child = findSectionItem(item.children, sectionId);
      if (child) return child;
    }
  }
  return undefined;
}

/**
 * Localized header label for a section id. Blank and the raw `"!"` token are
 * not meaningful display labels. Capitalization is left as authored.
 */
export function headerSectionLabel(
  items: readonly SectionLabelSource[],
  sectionId: string,
  t: (key: string, locale: string) => string,
  locale: string,
): string | undefined {
  const item = findSectionItem(items, sectionId);
  if (!item) return undefined;
  const raw = (item.labelKey ? t(item.labelKey, locale) : item.label)?.trim();
  if (!raw || raw === "!") return undefined;
  return raw;
}

export interface CrossSectionCueInput {
  /** Effective section of the sidebar, card list or pager being rendered. */
  currentSection: string | undefined;
  /** Canonical slug of the document the link actually opens. */
  destinationSlug: string | undefined;
  headerNav: readonly SectionLabelSource[];
  /** Host resolver (`getNavSectionForSlug`). */
  sectionFor: (slug: string) => string | undefined;
  t: (key: string, locale: string) => string;
  locale: string;
}

/**
 * Cue when the current context and the destination document belong to
 * different known navigation sections and the destination has a display label.
 * Same-section pages, unknown destinations and structural ids return undefined.
 */
export function crossSectionCue(input: CrossSectionCueInput): SectionCue | undefined {
  const currentSection = input.currentSection?.trim();
  if (!currentSection) return undefined;
  const destinationSlug = destinationDocSlug(input.destinationSlug);
  if (!destinationSlug) return undefined;
  const destinationSection = input.sectionFor(destinationSlug);
  if (!destinationSection || destinationSection === currentSection) return undefined;
  const label = headerSectionLabel(input.headerNav, destinationSection, input.t, input.locale);
  if (!label) return undefined;
  const template = input.t(CROSS_SECTION_MESSAGE_KEY, input.locale);
  return {
    sectionId: destinationSection,
    label,
    description: template.replaceAll("{label}", label),
  };
}
