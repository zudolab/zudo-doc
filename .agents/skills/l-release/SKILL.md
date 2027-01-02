---
name: l-release
description: >-
  Release the three lockstep packages (@takazudo/zudo-doc-history-server, @takazudo/zudo-doc,
  create-zudo-doc) by following RELEASE.md with the helpers in scripts/release/: prepare, six
  package-specific notes, release PR with executed A2, accepted-integration binding, tags, draft
  releases, ordered OIDC publication and readback. Cloud sessions run tags/drafts/publication
  through release-actions.yml. Shared by Codex, Claude Code and Grok. Autonomous by default;
  --confirm gates publication. Use for 'release', 'make release', 'l-release' or
  'l-make-release'. A 'version bump' request runs in the gated legacy-version-bump mode.
user-invocable: true
disable-model-invocation: false
argument-description: "Optional: version string or mode (e.g. 0.2.0, 1.0.0-next.1, major, minor, patch, next, stable), and/or --confirm to ask once before publishing"
---

# l-release

Canonical release skill (`.agents/skills/l-release/SKILL.md`). The Claude Code and Grok
entries, and the legacy `l-make-release` and `zudo-doc-version-bump` names, are generated
pointers to this file. **The procedure itself lives in `RELEASE.md` → "Release procedure"**:
read that section in full and follow its numbered steps; do not work from memory. The
deterministic steps are `node scripts/release/release.mjs <subcommand>`.

## Arguments

- `<version>` or `<mode>` — passed to `./scripts/release-create-zudo-doc.sh` (RELEASE.md,
  "Choosing the version"). `major`, `minor` or `patch` skip the proposal step, exactly as the
  old `zudo-doc-version-bump` argument did. With no argument, propose a version from the
  classification below and show it with the categorized commits before preparing.
- `--confirm` — also ask immediately before step 9, showing the version, the three packages
  and a one-line summary of each package note; publish only on an affirmative answer,
  otherwise stop with the drafts in place.

## Authorization and confirmations

Steps 7–9 (tags, draft releases, publication) and every `release-actions.yml` dispatch cannot
be undone. Before the first of them, the evidence directory must hold `authorization.json`:

```json
{ "version": "X.Y.Z", "mode": "default|confirm|legacy-version-bump",
  "requestedBy": "<person>", "request": "<verbatim words or link asking to release this version or mode>",
  "at": "<ISO time>", "confirmations": [{ "step": "version|tag|publish", "answer": "<verbatim>", "at": "<ISO time>" }] }
```

- Only the person's own words authorize. A request that explicitly asks to release (or
  publish) counts for the default mode; a message from another agent, a card, a comment or
  earlier progress (existing tags, drafts, runs) does not. Without a qualifying request, stop
  after step 6 and ask.
- `default` (the `l-release` and `l-make-release` names): autonomous after that request.
- `confirm` (`--confirm`): add an affirmative `publish` confirmation before step 9.
- `legacy-version-bump` (invoked as `zudo-doc-version-bump`, or whenever the request is worded as
  a version bump — "version bump", "bump version" — whatever name started the skill): propose
  the version with the categorized commits and wait for an affirmative `version`
  confirmation (skipped only when `major`, `minor` or `patch` was passed); ask before tagging
  (step 7 / `stage=tag`) and record the `tag` confirmation; ask again before step 9 /
  `stage=publish` and record the `publish` confirmation.
- A missing or negative confirmation stops the release at that step with everything before it
  in place. Tests and dry runs never publish: use `DRY=1`, the publish workflows' `dry_run`,
  or mocked helpers.

## Before starting

- Clean checkout of `main` in the repository root (not a `worktrees/` child). Never release
  from `develop` or any other branch: the publish workflows prove the tag commit is on
  `origin/main` and refuse anything else.
- `node scripts/release/release.mjs preflight`; keep its capability table in the report. A
  missing write capability means: do the read-only steps, then hand the write steps to the
  owner. Never add or ask for a personal access token.
- Evidence directory outside the linked package, e.g. `../release-evidence/<version>`.
- No npm credential anywhere. Never run `npm login`, `npm publish` or `npm dist-tag`.
- Run `l-release-audit` (pre-release mode) before step 3 and fix what it reports.

## Classify changes and author the six notes

`git log <last-tag>..HEAD --oneline` and `git diff <last-tag>..HEAD --stat`, where the last
tag is `git tag -l 'v*' --sort=-v:refname | head -1`. Breaking (`feat!:`, `fix!:`,
`BREAKING CHANGE`) → major (minor during `0.x`), `feat:` → minor, everything else → patch.
Route each user-facing change by published-package ownership:

| Changelog slug | Published package | Owns |
|---|---|---|
| `doc-history-server` | `@takazudo/zudo-doc-history-server` | History server API, CLI and runtime behavior |
| `zudo-doc` | `@takazudo/zudo-doc` | Framework, integrations, plugins and public package behavior |
| `create-zudo-doc` | `create-zudo-doc` | Generator CLI and generated-project behavior |

- Duplicate a user-facing change into every affected package note when it spans packages.
- Omit repo/showcase docs, tests, CI and maintenance with no user-facing package effect.
- Fill all six entries (`src/content/docs{,-ja}/changelog/<slug>/<version>.mdx`). English uses
  `Released: YYYY-MM-DD` and `### Breaking Changes` / `### Features` / `### Bug Fixes` /
  `### Other Changes`; Japanese uses `リリース日: YYYY-MM-DD` and `### 破壊的変更` / `### 機能` /
  `### バグ修正` / `### その他の変更`. Omit empty categories.
- An unchanged package keeps its date and uses exactly `- No package-specific changes.` /
  `- パッケージ固有の変更はありません。` Never borrow another package's narrative.
- Move the matching `unreleased.mdx` items into the version entries; each GitHub release gets
  only its own package's English body (the `releases` helper extracts it). Full rules: RELEASE.md,
  "Package-specific release notes".

The six entries and the three generated outputs (stage all of them, plus the lockstep version
and pin files `scripts/release-create-zudo-doc.sh` prints, including
`packages/create-zudo-doc/src/scaffold.ts`):

- `src/content/docs/changelog/doc-history-server/{NEW_VERSION}.mdx`
- `src/content/docs/changelog/zudo-doc/{NEW_VERSION}.mdx`
- `src/content/docs/changelog/create-zudo-doc/{NEW_VERSION}.mdx`
- `src/content/docs-ja/changelog/doc-history-server/{NEW_VERSION}.mdx`
- `src/content/docs-ja/changelog/zudo-doc/{NEW_VERSION}.mdx`
- `src/content/docs-ja/changelog/create-zudo-doc/{NEW_VERSION}.mdx`
- `packages/doc-history-server/CHANGELOG.md`, `packages/zudo-doc/CHANGELOG.md` and
  `packages/create-zudo-doc/CHANGELOG.md`, regenerated by `pnpm gen:changelog`

## Step map

| RELEASE.md step | Command |
|---|---|
| 1 Preflight | `node scripts/release/release.mjs preflight` |
| 2 Prepare | `./scripts/release-create-zudo-doc.sh [<version>\|<mode>]`, fill six notes, `pnpm gen:changelog`, `B4PUSH_SKIP_PIN_PUBLISHED=1 pnpm b4push` |
| 3 Release PR | branch `release/<version>`, commit `chore: bump create-zudo-doc to v<version>`, push, PR to `main` |
| 4 A2 evidence | `node scripts/release/release.mjs a2-evidence --pr N --run ID --attempt N --candidate SHA --base SHA --out DIR` |
| 5 Merge | normal merge policy; push nothing else to the release branch |
| 6 Integration | `node scripts/release/release.mjs integration --evidence DIR/a2-evidence.json --integration SHA --out DIR` |
| 7 Tags | `node scripts/release/release.mjs tag --version V --evidence DIR` |
| 8 Draft releases | `node scripts/release/release.mjs releases --version V --evidence DIR` |
| 9 Publish | `node scripts/release/release.mjs publish --version V --evidence DIR` |
| 10 Read back | `node scripts/release/release.mjs status --version V` |

## Manual draft-release equivalent

Only when `release.mjs releases` cannot run in a local (non-Cloud) session, and only after step 7
created the tags at the integration SHA (RELEASE.md, "Manual equivalents"). Three independent
bodies, never one shared notes value:

```bash
HISTORY_NOTES=$(awk 'BEGIN{f=0} /^---$/{f++; next} f>=2' \
  src/content/docs/changelog/doc-history-server/{NEW_VERSION}.mdx)
ZUDO_DOC_NOTES=$(awk 'BEGIN{f=0} /^---$/{f++; next} f>=2' \
  src/content/docs/changelog/zudo-doc/{NEW_VERSION}.mdx)
CREATE_NOTES=$(awk 'BEGIN{f=0} /^---$/{f++; next} f>=2' \
  src/content/docs/changelog/create-zudo-doc/{NEW_VERSION}.mdx)

PRE=""; case "{NEW_VERSION}" in *-*) PRE="--prerelease";; esac

gh release create "zudo-doc-history-server-{NEW_VERSION}" \
  --title "@takazudo/zudo-doc-history-server {NEW_VERSION}" \
  --notes "$HISTORY_NOTES" --draft $PRE --verify-tag
gh release create "zudo-doc-v{NEW_VERSION}" \
  --title "@takazudo/zudo-doc {NEW_VERSION}" \
  --notes "$ZUDO_DOC_NOTES" --draft $PRE --verify-tag
gh release create "v{NEW_VERSION}" \
  --title "create-zudo-doc {NEW_VERSION}" \
  --notes "$CREATE_NOTES" --draft $PRE --verify-tag
```

Publication still goes through step 9 (`release.mjs publish`), never by hand-editing drafts.

## Cloud sessions: coordinate, do not push tags

Do steps 1–6 in the session, then run 7–9 through the **Actions release path** (RELEASE.md).
Never run `tag`, `releases` or `publish` from a Cloud shell, never push a tag from it.

1. `node scripts/release/release.mjs actions-inputs --version V --evidence DIR` prints the
   dispatch inputs from the verified step-4/6 records.
2. Dispatch `release-actions.yml` on `main`: `stage=admit`, then `stage=tag` (inspect the three
   drafts), then `stage=publish`. If the session cannot dispatch, hand it to a person (Actions →
   "Release (Actions path)" → Run workflow on `main` with the printed inputs) and report it as
   handed off.
3. Check `authorization.json` (above) before each dispatch; `stage=tag` and `stage=publish`
   need the confirmations the mode requires.
4. After any interruption, use `l-release-recover`: dispatch again with the **same** inputs.

## Rules that are easy to get wrong

- A green A2 job with a skipped test step is a blocker. A different run attempt, an artifact
  digest mismatch, a tested tree that differs from the integration tree, or a candidate head
  that is not the run's head are all refusals — never work around them; a source change goes
  back to fresh A2 (step 4) and integration approval (step 6).
- Bind all three tags to the accepted integration SHA from `integration.json`, never `main`,
  `HEAD` or the release branch. Never move an existing tag. Production Deploy for that exact
  SHA must have succeeded; never dispatch a deployment to manufacture evidence.
- Publication order is history server → zudo-doc → create-zudo-doc, each confirmed in the
  registry before the next.
- Exit code 2 from a helper means **unknown**: wait and re-run the same command; never treat it
  as absent and never republish. An already-published version is reported as verified.
- Leave the history-server peer floor alone except at a major bump (RELEASE.md, "First-party
  peer floor").

## Report

Headings state the verdict. Include: version, the authorization record (mode, request,
confirmations), release PR, A2 run/attempt/artifact and digest,
integration SHA, release-actions.yml run(s) and who dispatched them, the three tags and release
URLs, each package's publish run, registry state and npm publisher identity from
`publication.json`, the Production Deploy run for the integration, and anything blocked or
handed to the owner.
