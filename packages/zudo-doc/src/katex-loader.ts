// The real optional-`katex` loader (#4651, from #4648). Not on the default
// graph: math-block imports `@takazudo/zudo-doc/katex-loader-gate`, which
// exports null and does not mention `katex`. When `math` is on, the preset's
// plugin replaces that gate with a re-export of THIS module. The load stays
// a rejection-handled dynamic import so a math-on build without `katex`
// warns instead of failing. Bare `katex` is never aliased.
//
// The load stays a rejection-handled DYNAMIC import, never a static
// `export … from "katex"`: with `math: true` and katex not installed, a static
// edge here would be a build-fatal unresolved dependency that no catch in the
// importer can intercept.

export type KatexLike = typeof import("katex").default;

// katex ships ESM (`default` export) and CJS builds; interop can surface the
// API on the namespace, on `default`, or doubly wrapped — take whichever has it.
function pickKatex(m: unknown): KatexLike | null {
  let cur: unknown = m;
  for (let i = 0; i < 3 && cur && typeof cur === "object"; i++) {
    if (typeof (cur as KatexLike).renderToString === "function") return cur as KatexLike;
    cur = (cur as { default?: unknown }).default;
  }
  return null;
}

/** katex's API, or `null` when the optional peer is not installed. */
export const katex: KatexLike | null = await import("katex").then(pickKatex, () => null);

/** `"active"` once this real loader is the module the gate specifier resolves to. */
export const katexLoaderGate: "disabled" | "active" = "active";
