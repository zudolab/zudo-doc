---
name: l-release-audit
description: >-
  Read-only audit of a zudo-doc release: before the release PR, check the six package notes,
  unreleased pages, guides, CLI help, generated templates, public API and changelogs against
  the actual diff; after it, re-verify A2, integration, tag, release and npm evidence with the
  read-only helpers. Never writes, tags, dispatches or publishes. Use for 'release audit',
  'audit release', 'l-release-audit', or before/after l-release.
user-invocable: true
disable-model-invocation: false
argument-description: "Optional: version (defaults to the version in package.json) and --evidence DIR for the post-release checks"
---

# l-release-audit

Canonical skill (`.agents/skills/l-release-audit/SKILL.md`). **Read-only**: it never edits a
file, pushes, tags, creates releases, dispatches workflows or touches npm. It reports findings;
fixes happen in `l-release` (before the PR) or through a normal follow-up PR.

## Pre-release audit (before `l-release` step 3)

Against `git diff <last-tag>..HEAD` (last tag: `git tag -l 'v*' --sort=-v:refname | head -1`):

1. **Six release notes** (`src/content/docs{,-ja}/changelog/<slug>/<version>.mdx`): each exists,
   routes changes by package ownership (RELEASE.md, "Package-specific release notes"), EN/JA
   say the same thing, an unchanged package uses the exact no-change line, no other package's
   narrative is borrowed, and the matching `unreleased.mdx` items were moved.
2. **Guides**: user-facing behavior changes are reflected in `src/content/docs/` and the JA
   mirror (bilingual rule).
3. **CLI**: `create-zudo-doc --help` flags and `packages/create-zudo-doc/README.md` agree with
   `src/constants.ts`.
4. **Generated templates**: `pnpm check:template-drift` and the generator tests cover any changed
   template; pins in `packages/create-zudo-doc/src/scaffold.ts` pass `pnpm check:pin-parity`.
5. **Public API**: added/removed `exports` of `packages/zudo-doc/package.json` and config fields
   in `packages/zudo-doc/src/config.ts` are named in the `zudo-doc` note (breaking if removed).
6. **Changelogs**: `pnpm gen:changelog` produces no diff against the committed
   `packages/*/CHANGELOG.md`.

## Post-release audit (after any of steps 4–10)

Use only reading commands:

- `node scripts/release/release.mjs status --version V`
- `node scripts/release/release.mjs actions-inputs --version V --evidence DIR` (makes no request;
  refuses unverified evidence)
- `gh api` GET requests for runs, artifacts, tags and releases.

Check and report, each as verified / blocked / unknown: A2 run ID and attempt are the recorded
ones and the A2 step executed; the artifact digest equals the recorded digest; the tested tree
equals the integration tree; the integration is the PR merge result and on `main`; Production
Deploy at that exact SHA succeeded; the three tags point at the integration; drafts/releases
carry their own package notes; npm shows each version with provenance from that SHA and the
expected dist-tag. A helper exit code 2 is **unknown**, never absent.

## Report

Verdict headings (e.g. `## Ready to open the release PR` / `## Blocked: zudo-doc note misses the
exports change`), each with the file or run that proves it.
