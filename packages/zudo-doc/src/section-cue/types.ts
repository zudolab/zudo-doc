/**
 * A confirmed cross-section destination.
 *
 * `sectionId` is the navigation-section identity (`categoryMatch`, including
 * the configured `"!"` fallback). `label` is that section's localized header
 * label, with the author's capitalization. `text` is the localized sentence
 * announced and shown in the tooltip. The name stays off `description` so the
 * sidebar client payload keeps that key stripped.
 */
export interface SectionCue {
  sectionId: string;
  label: string;
  text: string;
}

/** Header item fields needed to name a section. Dropdown children count. */
export interface SectionLabelSource {
  categoryMatch?: string;
  label?: string;
  labelKey?: string;
  children?: SectionLabelSource[];
}
