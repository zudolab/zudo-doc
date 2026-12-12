## Why Governance

A free-form tag list is fine for the first ten pages. By the hundredth, you will have `deployment`, `Deployment`, `deploy`, and `deploys` all pointing at the same topic — splitting your tag index into useless near-duplicates and making discovery worse, not better.

Tag governance fixes this by promoting the project's tag set to a **vocabulary** defined in `src/config/tag-vocabulary.ts`. Every tag used in frontmatter is an ID checked against this file. Typos and drift surface as audit findings; legitimate additions are intentional edits to the vocabulary.

The goal is to keep discovery sharp as the doc base grows. Start loose; tighten as you scale.

## IDs and Labels

A tag has two separate faces:

- **ID** — the stable machine identifier. Frontmatter `tags` list IDs, and the tag page lives at `/docs/tags/<id>/` (`/<locale>/docs/tags/<id>/` for other locales). Counting, filtering, deduplication and grouping all work on IDs.
- **Label** — the text readers see on chips, headings, breadcrumbs, the footer and in accessible names. Labels come from the vocabulary and can be translated per locale.

Tag IDs must match `^[a-z0-9]+(?:-[a-z0-9]+)*$`: lowercase ASCII letters and digits, joined by single hyphens. IDs are used verbatim as URL segments, so `type-guide` is valid while `type:guide`, `Type-Guide`, `type_guide` and `type--guide` are not. Invalid IDs are rejected in every governance mode, and zudo-doc never trims, lowercases or slugifies them for you.

Labels are free text. They may contain spaces, punctuation (including `:`), and any Unicode, so `"Type: Guide"` or `"ガイド"` are fine as labels while the URL keeps using the ID.

## The Vocabulary File

`src/config/tag-vocabulary.ts` is an array of `TagVocabularyEntry` objects. Each entry declares an ID, a required nonblank `label`, optional `description` and `group` metadata, and optional per-locale overrides:

```ts
{
  id: "type-guide",
  label: "Guide",
  group: "type",
  description: "Task-oriented walkthrough of a feature.",
  locales: {
    ja: {
      label: "ガイド",
      description: "機能の使い方を説明するガイド。",
    },
  },
}
```

- Vocabulary IDs must be unique; a duplicate ID fails the build.
- Labels do not need to be unique. Two IDs with the same label are still two different tags with separate pages.
- `group` is explicit classification metadata used by the [footer taglist](https://zudo-doc.zudolab.dev/docs/guides/footer-taglist/). It is never parsed from the ID.
- Unknown keys, blank labels and malformed `locales` entries are rejected.

### How a Label Is Chosen

For a page in locale `L`, a registered tag displays `locales[L].label`, then falls back to `label`. Descriptions follow the same order. A valid ID that the vocabulary does not register (allowed by `"off"` / `"warn"`) displays the ID itself. With `tagVocabulary: false`, every tag displays its ID.

Changing a label or a translation never changes a tag's ID, URL, membership or counts.

### Extending the Vocabulary in Your Project

After scaffolding with `create-zudo-doc`, **`tag-vocabulary.ts` belongs to your project.** It is a normal source file, not a framework internal. Edit it directly — no forking or monkey-patching required. A typical addition looks like this:

```ts
export const tagVocabulary: readonly TagVocabularyEntry[] = [
  // ...existing entries

  {
    id: "topic-auth",
    label: "Auth",
    description: "Authentication, sessions, SSO.",
    group: "topic",
  },
  {
    id: "type-runbook",
    label: "Runbook",
    description: "Incident response and on-call procedures.",
    group: "type",
    locales: { ja: { label: "運用手順書" } },
  },
];
```

After editing, run [`pnpm tags:audit`](https://zudo-doc.zudolab.dev/docs/guides/tags-audit/) to verify nothing unexpected broke, and add tags to pages by ID:

```mdx
---
title: OAuth 2.0 Setup
tags: [topic-auth, type-runbook]
---
```

Renaming an ID changes its URL. Update every referencing page in the same change: there are no aliases or redirects for retired IDs.

## Two Independent Settings

Tags are controlled by two independent fields in `zudoDoc({...})` (set in `zfb.config.ts`):

| Setting          | Type      | Purpose                                                                                    |
| ---------------- | --------- | ------------------------------------------------------------------------------------------ |
| `tagVocabulary`  | `boolean` | Whether vocabulary metadata (labels, translations, groups) is used. Package default `false`. |
| `tagGovernance`  | `"off" \| "warn" \| "strict"` | What happens to a valid ID the vocabulary does not register. Package default `"off"`. |

They are **independent**. With `tagVocabulary: true`, labels, translations and groups are available in every governance mode, including `"off"`. `tagVocabulary: false` turns that metadata off (tags display their IDs and are never membership-checked). The ID grammar applies either way.

### The Three Modes

- `"off"` — valid unregistered IDs are allowed and produce no audit findings.
- `"warn"` — valid unregistered IDs are allowed; `pnpm tags:audit` reports them (and near-duplicates), and `pnpm build` still passes.
- `"strict"` — with `tagVocabulary: true`, unregistered IDs fail Zod validation at `pnpm check` / `pnpm build` time. An enabled but empty vocabulary under `"strict"` permits pages without tags and rejects any tag reference.

### Recommended Escalation Path

1. **Seed the vocabulary** from the tags you already use — `tag-vocabulary.ts` ships pre-filled with every tag that appears in the default showcase content.
2. **Run `warn` until the audit is clean.** Replace unknown or near-duplicate IDs in content with the chosen registered ID.
3. **Flip to `strict`** once the audit is green. From that point on, new tags require a matching vocabulary entry — which is exactly the friction you want to prevent drift.

Adopt `strict` as soon as the backlog is empty; the earlier the constraint is in place, the cheaper it stays.

## Faceted Tag Pattern

Flat tag soups (`deployment`, `advanced`, `tutorial`, `i18n`, ...) scale poorly because the reader cannot tell what a tag answers. A facet prefix in the ID names the axis, and the `group` field makes it explicit:

- `type-*` — what kind of page is it? `type-guide`, `type-reference`, `type-tutorial`, `type-runbook`.
- `level-*` — who is it for? `level-beginner`, `level-advanced`.
- `topic-*` — what subject does it cover? `topic-auth`.

The prefix is only a naming convention: grouping always comes from each entry's `group`, never from the ID. Labels stay short and readable (`Guide`, `Beginner`). Facets stay separate in the grouped footer taglist — see [Footer taglist](https://zudo-doc.zudolab.dev/docs/guides/footer-taglist/).

## Migrating from Colon IDs

Earlier versions used IDs such as `type:guide`. Those IDs are no longer valid because a colon is not allowed in a URL-safe tag ID, and tag links containing an encoded `:` did not reliably reach the generated tag pages. This is an intentional breaking change with no compatibility routes. Rename each ID in the vocabulary and in every page's frontmatter together — the showcase used this mapping:

| Old ID | New ID | Label |
| --- | --- | --- |
| `type:guide` | `type-guide` | Guide |
| `type:reference` | `type-reference` | Reference |
| `type:tutorial` | `type-tutorial` | Tutorial |
| `level:beginner` | `level-beginner` | Beginner |
| `level:advanced` | `level-advanced` | Advanced |

Before renaming, check that no existing tag already uses the new ID, so two unrelated tags are not merged by accident.

## Next Steps

- [Tag audit](https://zudo-doc.zudolab.dev/docs/guides/tags-audit/) — what `pnpm tags:audit` reports and how to read it.
- [Tag suggestions](https://zudo-doc.zudolab.dev/docs/guides/tags-suggest/) — opt-in local LLM suggester for new pages.
- [Footer taglist](https://zudo-doc.zudolab.dev/docs/guides/footer-taglist/) — surface the vocabulary to readers.