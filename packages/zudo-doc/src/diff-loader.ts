// The real optional-`diff` loader (#4652, #4882). Not on the default graph:
// doc-history imports `@takazudo/zudo-doc/diff-loader-gate`, which exports
// null and does not mention `diff`. When `docHistory` is on, the preset's
// plugin replaces that gate with a re-export of THIS module. The load stays
// a rejection-handled dynamic import so a history-on build without `diff`
// warns instead of failing. Bare `diff` is never aliased.
//
// The load stays a rejection-handled DYNAMIC import, never a static
// `export … from "diff"`: with `docHistory: true` and diff not installed, a
// static edge here would be a build-fatal unresolved dependency that no catch
// in the importer can intercept.

export type DiffLines = typeof import("diff").diffLines;

// diff ships ESM (named exports) and CJS builds; interop can surface the API
// on the namespace, on `default`, or doubly wrapped — take whichever has it.
function pickDiffLines(m: unknown): DiffLines | null {
  let cur: unknown = m;
  for (let i = 0; i < 3 && cur && typeof cur === "object"; i++) {
    const fn = (cur as { diffLines?: unknown }).diffLines;
    if (typeof fn === "function") return fn as DiffLines;
    cur = (cur as { default?: unknown }).default;
  }
  return null;
}

/** diff's `diffLines`, or `null` when the optional peer is not installed. */
export const diffLines: DiffLines | null = await import("diff").then(pickDiffLines, () => null);

/** `"active"` once this real loader is the module the gate specifier resolves to. */
export const diffLoaderGate: "disabled" | "active" = "active";
