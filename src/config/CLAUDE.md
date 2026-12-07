# src/config

Project-level configuration: `settings.ts`, tag vocabulary, sidebars, i18n, contrast utils, and frontmatter preview renderers. Color schemes are NOT here — the host copy was deleted in #2661 and they ship from `packages/zudo-doc/src/color-schemes-defaults/`.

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
`known`) and `resolvePageTags(ids)` (validate, de-duplicate in authored order). Covered by
`src/utils/__tests__/tags.test.ts`.

## Tags-Audit Tooling Ownership (S9b #2334)

The core audit logic now ships from `@takazudo/zudo-doc`:

- **Core library (package-side):** `@takazudo/zudo-doc/tags-audit` — exports `audit()`, `hasHardIssues()`, `formatTextReport()`, detection helpers, and all current types. The package bin runner imports from this compiled module.
- **Data (project-side, stays here):** `src/config/tag-vocabulary.ts` keeps the named vocabulary export used by zfb and default-exports the explicit `TagCliConfig`; it derives showcase directories/governance from `src/config/settings.ts`.
- **Bins (package-side):** `tags-audit` and `tags-suggest` are provided by `@takazudo/zudo-doc`. Both load the one TypeScript module passed with `--config`; neither imports a project path by convention.
- **Scripts:** `pnpm tags:audit` and `pnpm tags:suggest` pre-bind `--config src/config/tag-vocabulary.ts`. Forward additional flags through the package manager with `--`.
