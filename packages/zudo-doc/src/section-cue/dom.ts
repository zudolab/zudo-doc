import type { SectionCue } from "./types.js";

/** Stable id for the visually hidden description paired with one link. */
export function sectionCueElementId(prefix: string, key: string): string {
  const safe = `${prefix}-${key}`.replace(/[^A-Za-z0-9_-]+/g, "-").replace(/-+/g, "-");
  return `zd-sc-${safe}`;
}

/**
 * Attributes for the link. The accessible name stays the visible title.
 * An existing description id is kept and the cue id is appended.
 */
export function sectionCueAttrs(
  cue: SectionCue | undefined,
  id: string,
  existingDescribedBy?: string,
): { "data-zd-section-cue"?: string; "aria-describedby"?: string } {
  if (!cue) return {};
  const describedBy = [existingDescribedBy, id].filter((part) => part && part.trim()).join(" ");
  return {
    "data-zd-section-cue": cue.description,
    "aria-describedby": describedBy,
  };
}
