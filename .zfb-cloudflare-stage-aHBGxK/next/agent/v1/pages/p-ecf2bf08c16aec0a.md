## Overview

The footer taglist is an optional index of tags rendered inside the existing footer grid. It gives readers a persistent way to reach every tag page without leaving the current doc.

It is **off by default** — the footer looks the same as before until `footer.taglist.enabled` is set to `true` in `zfb.config.ts`. Nothing about the per-page tag badge row or the homepage "All Tags" section changes.

## Enabling

Add a `taglist` block to the existing `footer` config:

```ts
footer: {
  links: [
    // ...existing footer link columns
  ],
  copyright: `Copyright © ${new Date().getFullYear()} Your Project.`,
  taglist: {
    enabled: true,
    title: "Tags",
    groupBy: "group",
    groupTitles: {
      topic: "By topic",
      type: "By type",
      level: "By level",
    },
    locales: {
      ja: {
        title: "タグ",
        groupTitles: {
          topic: "トピック別",
          type: "種類別",
          level: "レベル別",
        },
      },
    },
  },
},
```

Each field is optional except `enabled`. Sensible defaults take over for anything you omit.

The taglist reads the same per-locale tag data as the `/docs/tags/` pages, so no chrome binding is needed. To show localized labels and group columns, pass your vocabulary to `zudoDoc()`:

```ts title="zfb.config.ts"
import { defineConfig } from "zfb/config";
import { zudoDoc } from "@takazudo/zudo-doc/config";
import { tagVocabulary } from "./src/tag-vocabulary";

export default defineConfig(
  zudoDoc({
    // ...your settings, including footer.taglist.enabled: true
    tagVocabulary: true,
    tagVocabularyEntries: tagVocabulary,
  }),
);
```

## `groupBy: "group"` vs `"flat"`

The taglist can render in two modes.

- **`groupBy: "group"`** — one column per vocabulary `group`, in the order the groups first appear in the vocabulary. This is the default whenever vocabulary metadata is enabled (`tagVocabulary: true`), in every `tagGovernance` mode. Each column's title comes from `groupTitles[<group>]`, falling back to a capitalised version of the group name (`topic` → `Topic`). Tags without a `group`, and valid IDs the vocabulary does not register, go into a final column titled `title`.
- **`groupBy: "flat"`** — a single column titled `title`. Forced when `tagVocabulary` is `false`, and a useful choice when you have fewer than a handful of tags and grouping would look sparse.

Within a column, tags are sorted by their label in the page locale, with the ID as a tie-breaker.

Pick `"group"` once you have enough tags that a grouped view actually separates topics from types. Stick with `"flat"` until then.

This repository's `src/config/tag-vocabulary.ts` is a showcase-only worked example; a
fresh scaffold has no `src/config/` directory. Create your vocabulary wherever it fits your
project and wire it through `tagVocabularyEntries` as above.

## Locale Overrides

Column titles are the only strings the taglist shows, so locale overrides stay small. The `locales` map keys on locale code (matching [`locales` in settings](https://zudo-doc.zudolab.dev/docs/guides/configuration/)):

```ts
taglist: {
  enabled: true,
  title: "Tags",
  groupTitles: { topic: "By topic", type: "By type", level: "By level" },
  locales: {
    ja: {
      title: "タグ",
      groupTitles: { topic: "トピック別", type: "種類別", level: "レベル別" },
    },
  },
},
```

Only keys present in the locale object override the default-locale strings; missing keys fall back. Tag labels are translated in the vocabulary itself (`locales.<code>.label`), not here; tag IDs and URLs are never translated — see [Tag governance](https://zudo-doc.zudolab.dev/docs/guides/tag-governance/#ids-and-labels).

## What Readers See

Every tag that at least one non-draft, non-unlisted page references appears as `#<label>` linking to that tag's page (`/docs/tags/<id>/` or `/{locale}/docs/tags/<id>/`), with its page count. Empty groups collapse — you only pay for the columns you fill.

## Related

- [Tag governance](https://zudo-doc.zudolab.dev/docs/guides/tag-governance/) — the vocabulary and group declarations that shape the taglist.
- [Tags](https://zudo-doc.zudolab.dev/docs/guides/tags/) — the per-page tag badge row and homepage tag index.
- [Footer](https://zudo-doc.zudolab.dev/docs/guides/footer/) — the rest of the footer configuration.