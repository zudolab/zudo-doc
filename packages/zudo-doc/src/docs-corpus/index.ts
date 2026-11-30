// docs-corpus — the docs collections of one zfb content view, as the
// identity-stable, draft-filtered arrays every nav/route helper reads.
//
// zfb hands each page an explicit, revision-bound `ContentView` as
// `ctx.content` (`paths(ctx)`, `getStaticProps(ctx)`, `default(props, ctx)`).
// There is no ambient collection global. A page loads its corpus from that
// view and passes it to `createRouteContext`; the synchronous nav, sidebar,
// tag and route-enumeration helpers then read the corpus, never zfb.
//
// IDENTITY: `content.list(name)` returns a frozen array whose identity is
// stable per (provider generation, collection): zfb 8.1 caches the list on the
// generation object a provider's `open()` returned. The draft-filtered array is
// memoized on that identity, so every view over the same generation receives
// the SAME filtered instance and the derived-array memos (`memoizeDerived`,
// `buildNavTree`) keep hitting. A new generation returns new list arrays, so
// everything derived from the old one misses naturally.
//
// The revision STRING is not a global identity: it is `<provider name>@<generation
// revision>`, and two independent providers can report the same one (two memory
// providers both at `memory@m1`). `sameDocsCorpus` therefore compares the
// revision, the docs collection names the view carries and the identity of each
// listed array — never the revision alone.
//
// OBSERVATION: `loadDocsCorpus` lists every docs collection on EVERY call. The
// lists are cheap (no document preparation) and each one is reported to zfb's
// dev content observer, so a page's dependency on the collections is recorded
// per request even when the derived data is served from a memo.
//
// This module imports zfb only for types; the view is always passed in.

import type { ContentView } from "@takazudo/zfb/content";
import type { DocPageEntry, DocPageFrontmatter } from "../doc-page-props/index.js";

/** The settings slice that decides which docs collections exist. */
export interface DocsCollectionSettings {
  readonly locales: Readonly<Record<string, unknown>>;
  readonly versions?:
    | false
    | readonly { readonly slug: string; readonly locales?: Readonly<Record<string, unknown>> }[];
}

/**
 * Names of the docs collections `zudoDocPreset()` registers for these
 * settings: `docs`, `docs-<locale>`, `docs-v-<version>` and
 * `docs-v-<version>-<locale>`.
 */
export function docsCollectionNames(settings: DocsCollectionSettings): string[] {
  const names = ["docs"];
  for (const code of Object.keys(settings.locales)) names.push(`docs-${code}`);
  if (settings.versions) {
    for (const version of settings.versions) {
      names.push(`docs-v-${version.slug}`);
      for (const code of Object.keys(version.locales ?? {})) {
        names.push(`docs-v-${version.slug}-${code}`);
      }
    }
  }
  return names;
}

/** Identity-stable, draft-filtered docs for one collection name. */
export type DocsBridge = (collectionName: string) => DocPageEntry[];

/** The docs collections of one content-view revision. */
export interface DocsCorpus {
  /** The `ContentView.revision` the corpus was loaded from. */
  readonly revision: string;
  /**
   * Draft-filtered entries of a collection. A name the view does not carry
   * (for example a locale without a content directory) reads as empty.
   */
  readonly stableDocs: DocsBridge;
}

/**
 * What makes two corpora interchangeable: the view revision, the docs
 * collection names the view carries (in `docsCollectionNames` order, so a
 * missing collection differs from an empty one) and the array each
 * `content.list(name)` returned.
 */
interface DocsCorpusIdentity {
  readonly revision: string;
  readonly names: readonly string[];
  readonly lists: readonly object[];
}

const corpusIdentity = new WeakMap<DocsCorpus, DocsCorpusIdentity>();

/**
 * Whether two corpora loaded by {@link loadDocsCorpus} carry the same docs:
 * same revision, same collection names and the same listed arrays. Corpora not
 * created by `loadDocsCorpus` never match.
 */
export function sameDocsCorpus(a: DocsCorpus, b: DocsCorpus): boolean {
  if (a === b) return true;
  const left = corpusIdentity.get(a);
  const right = corpusIdentity.get(b);
  if (left === undefined || right === undefined) return false;
  if (left.revision !== right.revision) return false;
  if (left.names.length !== right.names.length) return false;
  for (let index = 0; index < left.names.length; index += 1) {
    if (left.names[index] !== right.names[index]) return false;
    if (left.lists[index] !== right.lists[index]) return false;
  }
  return true;
}

const draftFiltered = new WeakMap<object, DocPageEntry[]>();

function withoutDrafts(listed: readonly DocPageEntry[]): DocPageEntry[] {
  let filtered = draftFiltered.get(listed);
  if (filtered === undefined) {
    filtered = listed.filter((entry) => !entry.data.draft);
    draftFiltered.set(listed, filtered);
  }
  return filtered;
}

/**
 * Load the docs corpus of `content`. Lists every docs collection the view
 * carries (see the module header for why this happens on every call) and
 * returns the draft-filtered arrays, memoized per listed array.
 */
export async function loadDocsCorpus(
  content: ContentView,
  settings: DocsCollectionSettings,
): Promise<DocsCorpus> {
  const available = new Set(content.sources().flatMap((source) => source.collections));
  const names = docsCollectionNames(settings).filter((name) => available.has(name));
  const lists = await Promise.all(
    names.map((name) => content.list<string, DocPageFrontmatter>(name)),
  );
  const byName = new Map<string, DocPageEntry[]>();
  names.forEach((name, index) => {
    byName.set(name, withoutDrafts(lists[index] as readonly DocPageEntry[]));
  });
  const missing = new Map<string, DocPageEntry[]>();
  const corpus: DocsCorpus = {
    revision: content.revision,
    stableDocs(collectionName) {
      const docs = byName.get(collectionName);
      if (docs !== undefined) return docs;
      let empty = missing.get(collectionName);
      if (empty === undefined) {
        empty = [];
        missing.set(collectionName, empty);
      }
      return empty;
    },
  };
  corpusIdentity.set(corpus, { revision: content.revision, names, lists });
  return corpus;
}
