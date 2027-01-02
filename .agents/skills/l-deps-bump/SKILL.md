---
name: l-deps-bump
description: >-
  Update third-party dependencies in the operating roots (root workspace and tools/pr-preview)
  under the repository's supply-chain policy: 24-hour minimum release age, no-downgrade trust
  policy, @takazudo/* excluded, exact-version exceptions only. Plans with the local resolver
  (dry-run changes nothing), applies a combined update with one resolution, and compares audits.
  Use for 'bump deps', 'update dependencies', 'l-deps-bump', 'dependency update'.
user-invocable: true
disable-model-invocation: false
argument-description: "Optional: --dry-run (default first step), package names to limit the update, --include-major"
---

# l-deps-bump

Canonical skill (`.agents/skills/l-deps-bump/SKILL.md`). `@takazudo/*` is out of scope here;
use `l-zudo-bump`.

## Policy that the resolver enforces

- **24-hour minimum release age** (pnpm 12's built-in 1440-minute default): a version younger
  than that is not proposed. `minimumReleaseAgeExclude` lists only `@takazudo/*` plus, when
  truly needed, a third-party exception as an **exact version**, removed once it ages out.
- `trustPolicy: no-downgrade` stays on for third parties; `trustPolicyExclude` is `@takazudo/*`
  only.
- Operating roots are the root workspace (`pnpm-lock.yaml`) and `tools/pr-preview`
  (`tools/pr-preview/pnpm-lock.yaml`). Past investigations (`docs/findings/**/project-template`)
  and test fixtures (`e2e/fixtures/**`, `packages/*/src/__tests__/fixtures/**`) are never
  operating roots.
- `workspace:` links are skipped, `npm:` aliases resolve their target, exact pins stay exact,
  ranges keep their operator, peer ranges are reported but never rewritten,
  and majors are proposed only with `--include-major`.
- The author's own packages and strict consumer fixtures are not stop conditions: a package that
  cannot move is reported and skipped, the rest of the plan continues.

## Plan (no changes)

```sh
node scripts/agent-workflows/deps-resolve.mjs --scope third-party --json > /tmp/deps-plan.json
```

`--dry-run` is the default; it writes nothing (no `package.json`, lockfile or `node_modules`
change). Review the plan: from/to, channel, age, and which lockfiles change.

## Apply (only when the task asks for a real update)

```sh
node scripts/agent-workflows/deps-resolve.mjs --scope third-party --apply
```

All selected specs are rewritten first, then each affected root resolves **once**
(`pnpm install`), and the `pnpm audit --json` summary before and after is compared; a new
high/critical advisory fails the run. An audit that errors or returns no valid report is
recorded as `unknown`: the run does not pass and the comparison is not claimed clean. Then `pnpm check`, `pnpm test:unit`, `pnpm build`,
`pnpm --dir tools/pr-preview install --frozen-lockfile` and `pnpm b4push`.

Update `DEPENDENCIES.md` when a pinned tuple it documents changes.

## Report

Verdict heading, the plan table, lockfiles changed, the audit comparison, skipped packages with
the reason, and check results.
