// Default boundary for MathBlock (#4651, same shape as #4877 / #4882).
//
// math-block imports THIS specifier, not the real loader and not the optional
// peer. This file imports nothing. A math-off plugins: [] consumer therefore
// does not ask the bundler to resolve the peer.
//
// When math is on, the preset plugin replaces this specifier with a re-export
// of the real loader. A host import of the peer is never aliased.

/** `null` until the math plugin swaps this module for the real loader. */
export const katex = null;
