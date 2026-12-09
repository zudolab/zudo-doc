// Default boundary for doc-history's Compare view (#4882, #4652).
//
// doc-history imports THIS specifier, not the real loader and not the optional
// peer. This file imports nothing. A plugins: [] consumer therefore cannot
// produce an unresolved-import warning for the absent peer.
//
// When doc history is on, the preset plugin replaces this specifier with a
// re-export of the real loader. A host import of the peer is never aliased.

/** Structural view of a line change. Named here so the gate's public type
 *  stays callable without a type query into the optional peer. */
export interface DiffLineChange {
  value: string;
  added?: boolean;
  removed?: boolean;
}

/** `null` until the doc-history plugin swaps this module for the real loader. */
export const diffLines: ((oldText: string, newText: string) => DiffLineChange[]) | null = null;

/** `"disabled"` while this on-disk module is still the one the bundler loads. */
export const diffLoaderGate: "disabled" | "active" = "disabled";
