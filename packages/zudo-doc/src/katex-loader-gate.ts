// Default boundary for MathBlock (#4651, same shape as #4877 / #4882).
//
// math-block imports THIS specifier, not the real loader and not the optional
// peer. This file imports nothing. A math-off plugins: [] consumer therefore
// does not ask the bundler to resolve the peer.
//
// When math is on, the preset plugin replaces this specifier with a re-export
// of the real loader. A host import of the peer is never aliased.

/** `null` until the math plugin swaps this module for the real loader. */
export const katex: {
  renderToString(
    latex: string,
    options: { displayMode: boolean; throwOnError: boolean },
  ): string;
} | null = null;

/** `"disabled"` while this on-disk module is still the one the bundler loads. */
export const katexLoaderGate: "disabled" | "active" = "disabled";
