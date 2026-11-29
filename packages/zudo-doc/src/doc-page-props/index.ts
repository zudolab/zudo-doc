// The zfb-bound doc entry type and the discriminated-union props types for all
// four doc-route variants.
//
// The SHAPES live in `../site-schema/types.js`, which is browser-safe and
// carries no zfb edge (#3395). This module is the one place that binds them to
// zfb's content-view types: a doc entry is the metadata-only `EntryMeta` that
// `ctx.content.list()` returns, and a rendered entry page additionally carries
// the `PreparedEntry` its route's `getStaticProps` produced with
// `ctx.content.prepare(entry.ref)`.

export type { HeadingItem } from "../extract-headings/index.js";
import type { EntryMeta, PreparedEntry } from "@takazudo/zfb/content";
import type { HeadingItem } from "../extract-headings/index.js";
import type {
  AutoIndexNode,
  DocNavNode,
  DocPageAutoIndexProps as DocPageAutoIndexPropsBase,
  DocPageEntryProps as DocPageEntryPropsGeneric,
  DocPageFrontmatter,
} from "../site-schema/types.js";

export type { AutoIndexNode, DocNavNode, DocPageFrontmatter };

// ---------------------------------------------------------------------------
// DocPageEntry — entry shape for all 4 doc-route paths()
// ---------------------------------------------------------------------------

/**
 * A docs collection entry: zfb content-view metadata (no body, no component).
 * Route consumers derive canonical route slugs from
 * `entry.data.slug ?? toRouteSlug(entry.id)`.
 */
export type DocPageEntry = EntryMeta<DocPageFrontmatter>;

/** A prepared docs entry (`ctx.content.prepare(entry.ref)`). */
export type PreparedDocEntry = PreparedEntry<DocPageFrontmatter>;

// ---------------------------------------------------------------------------
// Doc-route props — what `paths()` emits (metadata only)
// ---------------------------------------------------------------------------

/** Route branch: a real content entry, not yet prepared. */
export type DocRouteEntryProps = DocPageEntryPropsGeneric<DocPageEntry>;

/** Route branch: an auto-generated category index. */
export type DocPageAutoIndexProps = DocPageAutoIndexPropsBase;

/** What a doc route's `paths()` emits as props. */
export type DocRouteProps = DocRouteEntryProps | DocPageAutoIndexProps;

// ---------------------------------------------------------------------------
// Doc-page props — what the page component renders
// ---------------------------------------------------------------------------

/**
 * Render branch: a content entry plus its prepared document and the TOC
 * headings derived from the compiler's heading list.
 */
export interface DocPageEntryProps extends DocRouteEntryProps {
  prepared: PreparedDocEntry;
  headings: HeadingItem[];
}

/** Discriminated union for the `kind` prop. Narrow via `props.kind === "entry"`. */
export type DocPageBaseProps = DocPageEntryProps | DocPageAutoIndexProps;
