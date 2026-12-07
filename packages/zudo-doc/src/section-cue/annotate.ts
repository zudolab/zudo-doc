import type { SectionCue } from "./types.js";

interface CueNode {
  slug: string;
  href?: string;
  children: CueNode[];
  sectionCue?: SectionCue;
}

/**
 * Attach cross-section cues to a copy of a nav tree.
 *
 * Nodes that do not change are returned by identity so a cached canonical
 * tree is never mutated. A cue is scoped to this render: the same document
 * can be marked in one section's copy and plain in another's.
 */
export function withSectionCues<T extends CueNode>(
  nodes: readonly T[],
  cueForSlug: (slug: string) => SectionCue | undefined,
): T[] {
  let changed = false;
  const next = nodes.map((node) => {
    const children = node.children.length
      ? withSectionCues(node.children, cueForSlug)
      : node.children;
    const cue = node.href ? cueForSlug(node.slug) : undefined;
    const previous = node.sectionCue;
    const sameCue = cue
      ? previous?.sectionId === cue.sectionId
        && previous.label === cue.label
        && previous.description === cue.description
      : previous === undefined;
    if (sameCue && children === node.children) return node;
    changed = true;
    const copy = { ...node, children } as T;
    if (cue) copy.sectionCue = cue;
    else delete copy.sectionCue;
    return copy;
  });
  return changed ? next : (nodes as T[]);
}
