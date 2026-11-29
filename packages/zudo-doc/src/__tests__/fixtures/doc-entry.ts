// Test fixtures for zfb content-view docs entries (`EntryMeta`) and prepared
// documents (`PreparedEntry`), shaped like what `ctx.content.list()` and
// `ctx.content.prepare()` return.

import { h } from "@takazudo/zfb/zudo-react";
import type { ContentElement, ContentFormat, ContentHeading, EntryRef } from "@takazudo/zfb/content";
import type {
  DocPageEntry,
  DocPageFrontmatter,
  PreparedDocEntry,
} from "../../doc-page-props/index.js";

export interface DocEntryOptions {
  collection?: string;
  format?: ContentFormat;
  revision?: string;
}

/** A docs `EntryMeta` with the given id and frontmatter. */
export function makeDocEntry(
  id: string,
  data: Partial<DocPageFrontmatter> = {},
  options: DocEntryOptions = {},
): DocPageEntry {
  const collection = options.collection ?? "docs";
  const format = options.format ?? "mdx";
  const ref = Object.freeze({
    collection,
    id,
    revision: options.revision ?? "test",
  }) as unknown as EntryRef;
  return {
    ref,
    collection,
    id,
    data: { title: id, ...data } as DocPageFrontmatter,
    format,
    path: `${id}.${format}`,
    digest: `sha256:${id}`,
  };
}

/** A prepared entry whose `Content` renders `render()` (an empty div by default). */
export function makePreparedEntry(
  meta: DocPageEntry,
  options: {
    Content?: PreparedDocEntry["Content"];
    headings?: readonly ContentHeading[];
  } = {},
): PreparedDocEntry {
  return {
    meta,
    Content: options.Content ?? ((): ContentElement => h("div", {}) as ContentElement),
    headings: options.headings ?? [],
    representation: "static",
  };
}
