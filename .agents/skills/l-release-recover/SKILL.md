---
name: l-release-recover
description: >-
  Resume an interrupted zudo-doc release without redoing finished work: read the recorded
  evidence and live state, find the first unfinished RELEASE.md step, and re-run only that
  step with the same inputs (same version, integration SHA and A2 identifiers). Use for
  'resume release', 'release failed', 'recover release', 'l-release-recover', or when a
  release-actions.yml or publish run stopped part-way.
user-invocable: true
disable-model-invocation: false
argument-description: "Required: version. Optional: --evidence DIR (local path) or the release-actions.yml run ID whose inputs to reuse"
---

# l-release-recover

Canonical skill (`.agents/skills/l-release-recover/SKILL.md`). It finishes a release that
`l-release` started. It never starts a new release and never changes its identity.

## Find where it stopped

1. `node scripts/release/release.mjs status --version V` — tags, releases, runs and registry
   state per package.
2. Read the evidence records that exist: `a2-evidence.json` (step 4), `integration.json`
   (step 6), `admission.json` (Actions admit), `publication.json` (step 9). In a Cloud session,
   download the `release-evidence-*` artifacts of the previous `release-actions.yml` run.
3. The first step whose record is missing, blocked or unknown is the only one to re-run. Run
   `l-release-audit` (post-release mode) when the state is unclear.

## Authorization before any write

Re-running step 7, 8 or 9, or dispatching `release-actions.yml`, writes. Before it:

- `authorization.json` (l-release, "Authorization and confirmations") must exist for the same
  version, with the person's request and every confirmation its mode requires up to the step
  being resumed (`legacy-version-bump`: `tag` before step 7, `publish` before step 9; `confirm`:
  `publish` before step 9).
- Never infer authorization from progress: existing tags, drafts, a green run or a previous
  dispatch prove only that a step ran, not that the person approved the next one. A request to
  resume from the person counts as the request; it does not replace a mode's missing
  confirmation.
- If the record or a required confirmation is missing, do only the read-only diagnosis, ask the
  person, record the answer, and then resume.

## Resume rules

- Re-run the **same** command, or dispatch `release-actions.yml` on `main` again with the
  **same** inputs and the stage that did not finish. Finished packages are skipped, existing
  same-SHA tags are kept, an interrupted finalization is re-dispatched, nothing is republished.
- Never change the version, integration SHA, PR number, A2 run ID/attempt, candidate/base SHA
  or artifact ID/digest to get past a failure. If the refusal is about those (another attempt,
  digest mismatch, tree difference, stale candidate head, integration no longer on `main`),
  stop: the release needs fresh A2 and integration approval through `l-release`.
- Exit code 2 means unknown: wait and re-run; never treat it as absent.
- A 401/403 from the tag API or a dispatch: report the job's error and printed permissions
  verbatim, assert no cause, and hand it to the owner. No local tag push, PAT or bypass.
- Publication order stays history server → zudo-doc → create-zudo-doc; a package is started
  only after the previous one is confirmed in the registry.

## Report

Verdict heading (`## Resumed at step 9: create-zudo-doc published` / `## Stopped: A2 attempt
differs, fresh A2 needed`), the step re-run, the inputs reused, and the remaining steps.
