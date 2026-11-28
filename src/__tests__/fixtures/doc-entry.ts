// Test fixture for a docs `EntryMeta`, shaped like what zfb's
// `ctx.content.list("docs")` returns.

import type { EntryRef } from "@takazudo/zfb/content";
import type { DocPageEntry } from "@takazudo/zudo-doc/doc-page-props";

export function makeDocEntry(
  id: string,
  data: Partial<DocPageEntry["data"]> = {},
  collection = "docs",
): DocPageEntry {
  const ref = Object.freeze({ collection, id, revision: "test" }) as unknown as EntryRef;
  return {
    ref,
    collection,
    id,
    data: { title: id, ...data } as DocPageEntry["data"],
    format: "mdx",
    path: `${id}.mdx`,
    digest: `sha256:${id}`,
  };
}
