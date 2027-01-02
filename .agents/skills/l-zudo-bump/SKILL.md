---
name: l-zudo-bump
description: >-
  Bump the @takazudo/* dependencies this repository consumes (zfb family, zdtp, zudo-* helpers)
  to the newest version on each one's current channel, with the zfb family moved together,
  scaffold pins checked and the history-server peer floor left alone. Uses the local resolver
  (dry-run first). Use for 'bump zudo deps', 'update zfb', 'l-zudo-bump', 'toolchain bump'.
user-invocable: true
disable-model-invocation: false
argument-description: "Optional: --dry-run (plan only, default first step), package names to limit the bump, --channel stable|next to override the detected channel"
---

# l-zudo-bump

Canonical skill (`.agents/skills/l-zudo-bump/SKILL.md`). It follows RELEASE.md →
"Bumping the toolchain (`@takazudo/*` upstream pins)"; read that section first.

## Plan (no changes)

```sh
node scripts/agent-workflows/deps-resolve.mjs --scope takazudo --json > /tmp/zudo-plan.json
```

The resolver reads only the operating roots (root workspace + `tools/pr-preview`), never
`docs/findings/**` project templates or `e2e/fixtures/**`. For each `@takazudo/*` spec it keeps
the current channel (a stable pin follows `latest`; a prerelease pin follows `next` only when
`next` is newer), skips `workspace:` links and the packages produced here
(`@takazudo/zudo-doc`, `@takazudo/zudo-doc-history-server`), keeps `npm:` aliases on their
target, preserves the pin style (exact stays exact, `^` stays `^`), never downgrades, and
reports every lockfile that will change. `@takazudo/*` is exempt from the 24-hour release-age
window (`minimumReleaseAgeExclude` in both `pnpm-workspace.yaml` files), so a fresh release is
eligible.

Check the plan: the zfb family (`zfb`, `zfb-runtime`, `zfb-adapter-cloudflare`, `zfb-md-wasm`)
must land on one version. The resolver checks the complete resulting family in every operating
manifest, including members a name filter left out and members whose spec or registry data
could not be resolved, and refuses the whole plan on any mismatch. The history-server peer floor
in `packages/zudo-doc/package.json` is never proposed.

## Apply (only when the task asks for a real bump)

```sh
node scripts/agent-workflows/deps-resolve.mjs --scope takazudo --apply
```

It rewrites every selected spec at once, runs one `pnpm install` per affected lockfile root,
and compares `pnpm audit --json` before and after. Then:

1. `pnpm check:pin-parity` — fix `packages/create-zudo-doc/src/scaffold.ts` pins it names.
2. `pnpm check`, `pnpm test:unit`, `pnpm build`, then `pnpm b4push`.
3. On a zfb family bump: package peer floors stay `^` of the family version; verify the Darwin
   carriers against the ZFB release commit and admitted digests.
4. A `scaffold.ts` change needs a `create-zudo-doc` release afterward (`l-release`).

Upstream bugs found during the bump are filed on the upstream repository.

## Report

Verdict heading, the plan table (package, from, to, channel), the lockfiles changed, the audit
comparison and the check results.
