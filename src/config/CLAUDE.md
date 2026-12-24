# src/config

Project-level configuration: `settings.ts`, tag vocabulary, sidebars, i18n, contrast utils, and frontmatter preview renderers. Color schemes are not here; they ship from `packages/zudo-doc/src/color-schemes-defaults/`.

## Tag Vocabulary

`tag-vocabulary.ts` is the canonical list of tags for this project. Every tag used in `src/content/docs/**/*.mdx` (and locale mirrors) should have an entry — otherwise strict mode rejects it at `pnpm check` time.

Tag IDs must match `^[a-z0-9]+(?:-[a-z0-9]+)*$` in every governance mode — they are
used verbatim as tag-page URL segments (`/docs/tags/<id>/`). Nothing trims, lowercases
or slugifies them; an invalid ID fails the build. Labels are display text only.

Two settings control behaviour, and they are **independent**:

| Setting | Controls | Default |
|---|---|---|
| `tagVocabulary` | whether vocabulary metadata (labels, locale labels, groups) is available. `false` ignores the file: labels fall back to IDs and the footer taglist is flat. | `true` here (package default `false`) |
| `tagGovernance` | membership policy only. `"off"`: unknown IDs allowed, no audit findings. `"warn"`: allowed, audit reports them. `"strict"` (with an active vocabulary): unknown IDs are rejected, and an active empty vocabulary rejects any tag. | `"warn"` |

### Entry shape

```ts
{
  id: string;                  // stable ID; must match the grammar above; unique
  label: string;               // required, nonblank display label (need not be unique)
  description?: string;        // short description for tooling
  group?: string;              // explicit footer column ("topic" | "type" | "level" | ...)
  locales?: { [locale: string]: { label?: string; description?: string } };
}
```

Label resolution: requested-locale `locales.<code>.label` → `label` → the ID (for a valid
ID the vocabulary does not register). Group comes only from `group`, never from the ID.

To rename or retire a tag, update every referencing page in the same change — renaming
an ID changes its URL. Removed IDs become unknown; there are no aliases or redirects.

### resolveTag / resolvePageTags

`src/utils/tags.ts` binds the package resolver (`createTagResolver` from
`@takazudo/zudo-doc/tag-helpers`) as `tags`, plus `resolveTag(id)` (validate, report
`known`) and `resolvePageTags(ids)` (validate, de-duplicate in authored order).

## Tags-audit tooling

The audit library (`@takazudo/zudo-doc/tags-audit`) and the `tags-audit` / `tags-suggest` bins ship from the package; only the data stays here. `tag-vocabulary.ts` keeps the named vocabulary export used by zfb and default-exports the explicit `TagCliConfig` (derived from `settings.ts`). The bins load only the module passed with `--config` — never a project path by convention — and `pnpm tags:audit` / `pnpm tags:suggest` pre-bind it.
