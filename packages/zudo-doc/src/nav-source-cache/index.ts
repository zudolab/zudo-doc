// nav-source-cache — identity-anchored memoization primitives for nav-source
// arrays (epic #2344, S6).
//
// Moved from the showcase's former `pages/lib/_nav-source-cache.ts` into the shared
// package — the PURE, engine-agnostic portion only.
//
// The stable inputs are the draft-filtered docs arrays of a docs corpus
// (`@takazudo/zudo-doc/route-context`'s `loadDocsCorpus`). zfb's
// `content.list(name)` returns one frozen array per (view revision,
// collection), and the corpus memoizes its draft-filtered array on that
// identity, so every request on the same content revision passes the SAME
// arrays here. Derived arrays (locale merges, nav filters) therefore memoize
// across requests and pages; a new revision brings new arrays, and the old
// entries are collected with them.

// ---------------------------------------------------------------------------
// Generic derived-array memo
// ---------------------------------------------------------------------------

// Two-level memo: a WeakMap on the FIRST stable input array (so a new content revision
// drops the whole sub-map), then a string key combining the remaining stable
// inputs' identities and the option signature.
const derivedMemo = new WeakMap<object, Map<string, unknown>>();
// Per-build incrementing ids for stable arrays, so a multi-array key can be a
// cheap string. Lives in a WeakMap so it does not retain arrays past their
// content revision.
const arrayId = new WeakMap<object, number>();
let nextArrayId = 1;
function idOf(arr: object): number {
  let id = arrayId.get(arr);
  if (id === undefined) {
    id = nextArrayId++;
    arrayId.set(arr, id);
  }
  return id;
}

// Anchor object for the rare case of an empty `inputs` array (e.g. an absent
// locale collection). Lets the WeakMap still key the derived memo.
const EMPTY_INPUT_ANCHOR: object = {};

/**
 * Memoize a derived array (e.g. a locale merge or an `isNavVisible` filter)
 * on the identity of its stable inputs plus a caller-supplied option
 * signature.
 *
 * `inputs` MUST be the stable arrays returned by a docs corpus's `stableDocs`
 * (`loadDocsCorpus`) or arrays derived from them
 * through this same helper — passing a fresh array defeats the memo.
 * `optionSig` distinguishes call sites that differ only in filter options
 * (e.g. `applyDefaultLocaleOnlyFilter`, `keepUnlisted`), so they never
 * collide on the same key.
 */
export function memoizeDerived<T>(
  inputs: readonly object[],
  optionSig: string,
  compute: () => T,
): T {
  const primary = inputs[0] ?? EMPTY_INPUT_ANCHOR;
  let sub = derivedMemo.get(primary);
  if (!sub) {
    sub = new Map();
    derivedMemo.set(primary, sub);
  }
  const key = `${inputs.map((a) => idOf(a)).join("/")}::${optionSig}`;
  // Use has(): a legitimately-`undefined` computed result must still register
  // as a cache hit, otherwise it recomputes every call.
  if (sub.has(key)) return sub.get(key) as T;
  const computed = compute();
  sub.set(key, computed);
  return computed;
}
