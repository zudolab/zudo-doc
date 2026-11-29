#!/usr/bin/env node
// scripts/check-pin-parity.mjs
//
// Pin-parity gate (W4A — #1732). Failure mode:
//   "W1A §5#4 — pin sources out of lockstep"
//
// The upstream zfb-family packages used by generated projects are represented
// across six surfaces that must stay in lockstep:
//
//   1. Root package.json `@takazudo/zfb` engine pin.
//   2. Root package.json companion pins (runtime and md-wasm).
//   3. packages/create-zudo-doc/src/scaffold.ts — the literal versions emitted
//      into generated downstream package.json files by `generatePackageJson()`.
//      A fresh scaffold gets EXACTLY these versions.
//   4. packages/zudo-doc/package.json zfb-family `devDependencies` —
//      exact-equal to the root pins used to build the package locally.
//   5. packages/zudo-doc/package.json zfb-family `peerDependencies` — caret
//      floors derived from the exact root pins, so compatible later releases
//      are accepted without weakening the root/dev/scaffold reproducibility.
//   6. packages/zudo-doc/src/__tests__/fixtures/target-manifest/package.json —
//      the confirm-gate fixture's `@takazudo/zudo-doc` dependency, which must
//      equal the literal ZUDO_DOC_PIN scaffold.ts emits (#3, constant-reference
//      form). This pin is DOCUMENTARY, not functional: the slow test that
//      consumes this fixture extracts a packed tarball straight into
//      `node_modules/@takazudo/zudo-doc` and symlinks the rest, so the
//      dependency spec is never resolved from the registry — drift here is
//      invisible to the test suite and would otherwise go uncaught the same
//      way it silently fell a full major behind between 4.5 and 5.1.1 (#3304).
//
// Historically, bumping #1/#2 (e.g. via `pnpm up @takazudo/zfb@latest`)
// silently left #3/#4/#5 stale. This script makes that drift a CI/b4push error.
//
// Also checks internal @takazudo/zudo-doc* pins (#1850 / #1854): the scaffold
// emits pins for this repo's own packages; they must match the root version.
//
// Wired into:
//   - scripts/run-b4push.sh (Step 2.5, cheap pre-typecheck check)
//   - .github/workflows/pr-checks.yml (own lightweight job)

import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve } from "node:path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT_DIR = resolve(__dirname, "..");

const ROOT_PKG_PATH = resolve(ROOT_DIR, "package.json");
const SCAFFOLD_TS_PATH = resolve(
  ROOT_DIR,
  "packages/create-zudo-doc/src/scaffold.ts",
);
const ZUDO_DOC_PKG_PATH = resolve(ROOT_DIR, "packages/zudo-doc/package.json");
const TARGET_MANIFEST_PKG_PATH = resolve(
  ROOT_DIR,
  "packages/zudo-doc/src/__tests__/fixtures/target-manifest/package.json",
);

// The single dependency the target-manifest fixture guards (surface #6).
const FIXTURE_PACKAGE = "@takazudo/zudo-doc";

// External packages emitted by the scaffold: each pin must equal its source
// in the root dependencies/devDependencies or zudo-doc's optional peer. The
// adapter, MCP SDK, and Wrangler are emitted only by the explicit Cloudflare
// MCP preset; the ordinary scaffold remains pure static. @takazudo/zdtp is
// included here so the scaffold's emitted zdtp pin is parity-checked against
// root dependencies — same staleness class as #2381 / #2445.
// Exported (#3456) so scripts/check-scaffold-pin-freshness.mjs can reuse the
// same package list against the npm registry instead of duplicating it.
export const PINNED_PACKAGES = [
  "@takazudo/zfb",
  "@takazudo/zfb-runtime",
  "@takazudo/zfb-md-wasm",
  "@takazudo/zdtp",
  "@takazudo/zfb-adapter-cloudflare",
  "@modelcontextprotocol/sdk",
  "wrangler",
];

// Internal packages published from this monorepo: scaffold pin (caret/tilde
// stripped) must equal root package.json `version` (the lockstep release
// version). These are NOT in root dependencies — they ARE root.
//
// Cross-reference: scripts/release-create-zudo-doc.sh Step 2c calls
// scripts/lib/rewrite-zudo-doc-pins.mjs (the colon-form ZUDO_DOC_PIN rewrite,
// plus the target-manifest fixture below — #3306), and Step 2d rewrites
// @takazudo/zudo-doc-history-server inline (bracket-assignment form). Those
// are the source of truth that WRITES these pins on every release bump. Keep
// this list in sync with those steps so any future 3rd internal pin gets
// guarded here too.
export const INTERNAL_PINNED_PACKAGES = [
  "@takazudo/zudo-doc",
  "@takazudo/zudo-doc-history-server",
];

// packages/zudo-doc/package.json carries zfb-family versions in two fields:
//   devDependencies — exact-equal to the root pin (build-time version)
//   peerDependencies — exact ^<root pin> compatible floors
// Note: @takazudo/zfb-adapter-cloudflare is host-only and is not in this package.
const ZUDO_DOC_ZFB_PACKAGES = [
  "@takazudo/zfb",
  "@takazudo/zfb-runtime",
  "@takazudo/zfb-md-wasm",
];

/**
 * Workspace zfb dev pins must exactly match the root pin.
 */
export function workspaceZfbDevPinMatches(rootPin, actualPin) {
  return (
    typeof rootPin === "string" &&
    typeof actualPin === "string" &&
    actualPin === rootPin
  );
}

/** Workspace zfb peer floors must be the canonical caret of the root pin. */
export function workspaceZfbPeerFloorMatches(rootPin, actualPin) {
  return (
    typeof rootPin === "string" &&
    typeof actualPin === "string" &&
    actualPin === `^${rootPin}`
  );
}

// First-party peer floors in packages/zudo-doc/package.json peerDependencies.
// These peers were previously unguarded and went stale on the 2.0.1 major bump
// (#2381 / #2445). Adding them here catches the same staleness class whenever
// the version or an external pin changes.
//
// Source-of-truth distinction:
//   lockstep  — co-released with this repo; source = root package.json `version`
//   pinned    — external dep pinned in root `dependencies`; source = that dep string
//
// Insurance: both sources are exact strings today (no leading ^/~). The check
// below rejects a future ranged source value that would produce a malformed `^^…`
// expected peer, making the breakage loud rather than silently wrong.
// `comparison` selects how the actual floor is judged against the source value:
//   "satisfies" — the root version must fall WITHIN the declared floor range.
//                 A floor is only stale when it EXCLUDES the root version. This
//                 permits a lag of any size (^5.17.2 at root 5.25.0), which the
//                 contract REQUIRES: the floor is a minimum-supported-version
//                 declaration, not a lockstep mirror, and releases and routine
//                 dependency-bump rounds preserve it UNCHANGED. It moves only for
//                 a documented compatibility reason, and names a version not yet
//                 published to npm only in the release commit of a major bump
//                 (RELEASE.md rule 4). Contract lives in RELEASE.md
//                 "First-party peer floor (publish-lag)" — read it there, it is not
//                 restated here. Demanding exact `^<root>` would force the floor to
//                 name the in-flight version on EVERY release, which the
//                 registry-facing freshness gate rejects while it is unpublished
//                 (not a lockfile problem — see RELEASE.md rule 4's mechanism note).
//   "exact"     — floor must equal `^<sourceValue>`.
//   "union-admits-pin" — every arm must be a complete, stable caret range,
//                 and at least one must admit the exact root pin. This
//                 deliberately relaxes exact-floor parity for zdtp: widening
//                 support across compatible minors is the point. The surviving
//                 invariant is admission of the pin, NOT containment of ^<pin>.
//
// `approvedBaseline` is the EXPLICITLY APPROVED declaration string for the peer
// range, compared by exact string equality (#4264). It exists because every
// `comparison` mode above is one-sided: a RAISED floor still satisfies/admits the
// root version, so `/dev-bump-zudo-deps`'s `--write` can silently rewrite
// `^5.17.2 → ^5.25.0` with every semantic check still green — the lag advisory
// merely goes quiet. That violates rule 2 of the contract (releases and routine
// bump rounds preserve this declaration UNCHANGED).
//
// Changing a declaration therefore means editing BOTH the package.json entry and
// the baseline here, in one commit, carrying the documented compatibility reason
// the contract requires (RELEASE.md "First-party peer floor (publish-lag)",
// rule 3). A machine rewrite touches only the package.json entry, so it fails.
//
// Deliberately NOT implemented as "the floor must be strictly below the root
// version": `floor == root` is a legal state, root is not always unpublished, the
// contract permits a justified raise, and the union ranges zdtp uses have no
// well-defined ordering against a single version.
export const FIRST_PARTY_PEER_CHECKS = [
  {
    pkg: "@takazudo/zudo-doc-history-server",
    sourceKind: "lockstep (root version)",
    comparison: "satisfies",
    approvedBaseline: "^15.0.0",
    // Released at the same lockstep version as the root package.
    getSource: (rootPkg) => rootPkg.version,
  },
  {
    pkg: "@takazudo/zdtp",
    sourceKind: 'pinned (root dependencies["@takazudo/zdtp"])',
    comparison: "union-admits-pin",
    approvedBaseline: "^0.5.2 || ^0.6.0 || ^0.7.0 || ^0.8.0 || ^0.9.0 || ^0.10.0",
    // External dependency pinned in root dependencies — NOT lockstep.
    getSource: (rootPkg) => rootPkg.dependencies?.["@takazudo/zdtp"],
  },
];

/**
 * Extract the literal version string for `pkgName` from scaffold.ts.
 *
 * scaffold.ts uses three forms for package pins:
 *   Colon form (object literal):
 *     "@takazudo/zudo-doc": "^0.2.0-next.1",
 *   Bracket-assignment form (conditional feature deps, e.g.
 *   @takazudo/zudo-doc-history-server, which is added only under `docHistory`):
 *     deps["<feature-dep>"] = "^0.2.0-next.1";
 *     (NB: that package went colon-form when #3080 made it unconditional, then
 *      back to this form when #3110 let docHistory-OFF projects drop it. The
 *      other long-standing example of this form, npm-run-all2, is gone — it was
 *      replaced by the package-owned `run-parallel` bin to shed four advisories.)
 *   Constant-reference form (C1 #2362 — the pin is hoisted to a module
 *   constant so the dep pin and the `.zudo-doc.json` provenance seed can't
 *   drift):
 *     export const ZUDO_DOC_PIN = "^0.2.22";
 *     ...
 *     "@takazudo/zudo-doc": ZUDO_DOC_PIN,
 *
 * The first regex handles the two literal forms by accepting either `:` or
 * `] =` as the separator. The closing quote immediately after the key name is
 * what prevents `@takazudo/zudo-doc` from matching inside
 * `@takazudo/zudo-doc-history-server` (no closing quote follows `zudo-doc` in
 * the longer name). When the value is a bare identifier instead of a quoted
 * literal, we resolve that identifier's `const NAME = "..."` declaration.
 *
 * Exported (#3456) so scripts/check-scaffold-pin-freshness.mjs can read the
 * same scaffold-emitted pin without re-implementing this parsing.
 */
export function readScaffoldPin(scaffoldSrc, pkgName) {
  const escaped = pkgName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(
    `["']${escaped}["']\\s*(?::|\\]\\s*=)\\s*["']([^"']+)["']`,
  );
  const match = scaffoldSrc.match(re);
  if (match) return match[1];

  // Constant-reference form: `"<pkg>": IDENTIFIER` / `deps["<pkg>"] = IDENTIFIER`.
  // Resolve IDENTIFIER to its `const IDENTIFIER = "<literal>";` declaration.
  const refRe = new RegExp(
    `["']${escaped}["']\\s*(?::|\\]\\s*=)\\s*([A-Za-z_$][A-Za-z0-9_$]*)`,
  );
  const refMatch = scaffoldSrc.match(refRe);
  if (!refMatch) return null;
  const constRe = new RegExp(
    `\\b${refMatch[1]}\\s*=\\s*["']([^"']+)["']`,
  );
  const constMatch = scaffoldSrc.match(constRe);
  return constMatch ? constMatch[1] : null;
}

/**
 * Parse the core "MAJOR.MINOR.PATCH" of a version or caret range into numeric
 * parts. A single leading `^` is tolerated; a `-prerelease` / `+build` suffix is
 * deliberately dropped — see satisfiesCaret() for why this guard compares on the
 * core triple rather than applying strict npm prerelease semantics. Returns null
 * when the three numeric segments can't be read, so callers fail loudly rather
 * than silently mis-judging an unexpected range form.
 */
export function parseSemverCore(value) {
  if (typeof value !== "string") return null;
  const core = value.trim().replace(/^\^/, "").split(/[-+]/, 1)[0];
  const m = core.match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (!m) return null;
  return { major: Number(m[1]), minor: Number(m[2]), patch: Number(m[3]) };
}

/**
 * Does `version` fall within the caret range `caretRange` (e.g. "^2.0.1")?
 * Implements npm caret semantics without pulling in `semver` (this guard ships
 * dependency-free — it imports only node builtins):
 *   ^A.B.C, A>0  → >=A.B.C  <(A+1).0.0
 *   ^0.B.C, B>0  → >=0.B.C  <0.(B+1).0
 *   ^0.0.C       → >=0.0.C  <0.0.(C+1)
 * Returns null when `caretRange` isn't a caret range or either side can't be
 * parsed (callers treat null as a loud failure, never a silent pass).
 *
 * Prerelease handling is INTENTIONALLY non-strict: comparison is on the core
 * MAJOR.MINOR.PATCH triple, ignoring any `-prerelease` identifier. Strict npm
 * semantics ("a prerelease only satisfies a range whose comparator carries a
 * matching prerelease tag") would, for a prerelease lockstep root like
 * `2.2.0-next.1`, demand the floor name that very prerelease — which is NOT yet
 * published and would reintroduce the publish-lag deadlock this check exists to
 * avoid (see RELEASE.md "publish-lag"). Core comparison still catches the case
 * this guard cares about — cross-major staleness — e.g. `2.0.0-next.1` vs
 * `^1.5.0` parses to core `2.0.0`, which is excluded by `^1.x` → fail.
 */
export function satisfiesCaret(version, caretRange) {
  if (typeof caretRange !== "string" || !caretRange.trim().startsWith("^")) {
    return null;
  }
  const v = parseSemverCore(version);
  const lo = parseSemverCore(caretRange);
  if (!v || !lo) return null;
  const cmp = (a, b) =>
    a.major - b.major || a.minor - b.minor || a.patch - b.patch;
  if (cmp(v, lo) < 0) return false; // below the floor
  let hi;
  if (lo.major > 0) hi = { major: lo.major + 1, minor: 0, patch: 0 };
  else if (lo.minor > 0) hi = { major: 0, minor: lo.minor + 1, patch: 0 };
  else hi = { major: 0, minor: 0, patch: lo.patch + 1 };
  return cmp(v, hi) < 0;
}

/**
 * Strict stable versions only: complete triples, no leading zeroes, optional
 * valid build metadata (which has no effect on precedence). Prereleases are
 * rejected, never truncated to a stable core as in the lockstep-only mode.
 */
function parseStableVersion(value) {
  if (typeof value !== "string") return null;
  const match = value.match(
    /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/,
  );
  return match && match[0] === value ? match.slice(1, 4).map(BigInt) : null;
}

/**
 * Return null for ANY unsupported arm, even alongside one admitting the pin.
 * This restricted grammar keeps the release gate dependency-free. A stable
 * caret cannot admit a prerelease pin, so unsupported source versions fail too.
 */
function unionAdmitsPin(version, range) {
  if (typeof range !== "string") return null;
  const pin = parseStableVersion(version);
  const floors = range.split("||").map((arm) => {
    const trimmed = arm.trim();
    return trimmed.startsWith("^") ? parseStableVersion(trimmed.slice(1)) : null;
  });
  if (!pin || floors.some((floor) => floor === null)) return null;
  return floors.some((floor) => {
    const [major, minor, patch] = floor;
    const atOrAbove =
      pin[0] > major ||
      (pin[0] === major &&
        (pin[1] > minor || (pin[1] === minor && pin[2] >= patch)));
    if (!atOrAbove || pin[0] !== major) return false;
    if (major > 0n) return true;
    if (pin[1] !== minor) return false;
    return minor > 0n || pin[2] === patch;
  });
}

/**
 * @typedef {Object} PeerEvalResult
 * @property {boolean} ok          Whether the floor is acceptable.
 * @property {string}  expected    The canonical/expected floor for messaging.
 * @property {string}  actual      The actual floor (or "(missing)").
 * @property {string}  [reason]    Failure explanation (present when !ok).
 * @property {string}  [advisory]  Non-fatal note emitted when a valid
 *                                 `satisfies` floor lags the root version.
 */

/**
 * Evaluate one first-party peer floor against its source-of-truth version.
 * See FIRST_PARTY_PEER_CHECKS for the `comparison` modes.
 *
 * @param {Object} args
 * @param {string} args.pkg
 * @param {string} args.sourceKind
 * @param {string} args.sourceValue   Exact version (no leading ^/~).
 * @param {"satisfies"|"exact"|"union-admits-pin"} args.comparison
 * @param {string|undefined|null} args.actualPeer
 * @returns {PeerEvalResult}
 */
export function evaluateFirstPartyPeer({
  pkg,
  sourceKind,
  sourceValue,
  comparison,
  actualPeer,
}) {
  const expectedPeer = `^${sourceValue}`;
  const actual = actualPeer ?? "(missing)";

  if (actualPeer === undefined || actualPeer === null) {
    return {
      ok: false,
      expected: expectedPeer,
      actual,
      reason: `Missing first-party peer floor for ${pkg} (${sourceKind})`,
    };
  }

  if (comparison === "exact") {
    if (actualPeer !== expectedPeer) {
      return {
        ok: false,
        expected: expectedPeer,
        actual,
        reason: `First-party peer floor drift — ${sourceKind} requires exactly ${expectedPeer}`,
      };
    }
    return { ok: true, expected: expectedPeer, actual };
  }

  if (comparison === "union-admits-pin") {
    const admitted = unionAdmitsPin(sourceValue, actualPeer);
    return {
      ok: admitted === true,
      expected: sourceValue,
      actual,
      ...(admitted === null
        ? {
            reason: `Cannot verify ${pkg}: source must be a complete stable version and every peer union arm must be a complete stable caret range (${sourceKind}: ${sourceValue}; peer: ${actual})`,
          }
        : admitted === false
          ? {
              reason: `First-party peer range stale — ${actual} does NOT admit the exact ${sourceKind} ${sourceValue} (#2381 / #2445)`,
            }
          : {}),
    };
  }

  // comparison === "satisfies": the root version must fall within the floor range.
  const includesRoot = satisfiesCaret(sourceValue, actualPeer);
  if (includesRoot === null) {
    return {
      ok: false,
      expected: `a caret range that includes ${sourceValue} (e.g. ${expectedPeer})`,
      actual,
      reason: `First-party peer floor ${actual} is not a recognizable caret range — cannot verify it includes the current ${sourceKind} ${sourceValue}`,
    };
  }
  if (!includesRoot) {
    return {
      ok: false,
      expected: `a range that includes ${sourceValue} (e.g. ${expectedPeer})`,
      actual,
      reason: `First-party peer floor stale — ${actual} does NOT include the current ${sourceKind} ${sourceValue} (#2381 / #2445)`,
    };
  }
  const result = { ok: true, expected: expectedPeer, actual };
  if (actualPeer !== expectedPeer) {
    // Informational only — do NOT read this as a TODO. The floor is a
    // minimum-supported-version declaration that releases and bump rounds leave
    // alone, so the lag is expected and may be arbitrarily large; raising it just
    // reproduces this note after the next release. See RELEASE.md "First-party
    // peer floor (publish-lag)" for the contract.
    result.advisory = `${pkg} peer floor ${actual} lags the lockstep version ${sourceValue} — expected, and satisfied (root is within range). No action: this floor is a minimum-supported-version declaration, not a lockstep mirror, so the lag may be arbitrarily large and is not a defect (see RELEASE.md "First-party peer floor (publish-lag)"). It becomes an ERROR here if it ever stops including the root version (cross-major drift).`;
  }
  return result;
}

/**
 * Compare a first-party peer declaration against its explicitly approved
 * baseline (#4264). Exact string equality — this is a "has a human approved this
 * exact string?" gate, not a semantic range comparison, which is precisely what
 * makes it catch an accidental raise that still satisfies the root version.
 *
 * @param {Object} args
 * @param {string} args.pkg
 * @param {string} args.approvedBaseline
 * @param {string|undefined|null} args.actualPeer
 * @returns {{ok: boolean, expected: string, actual: string, reason?: string}}
 */
export function evaluateApprovedPeerBaseline({
  pkg,
  approvedBaseline,
  actualPeer,
}) {
  const actual = actualPeer ?? "(missing)";
  if (actual === approvedBaseline) {
    return { ok: true, expected: approvedBaseline, actual };
  }
  return {
    ok: false,
    expected: approvedBaseline,
    actual,
    reason:
      `First-party peer declaration for ${pkg} differs from the approved baseline ` +
      `in scripts/check-pin-parity.mjs (FIRST_PARTY_PEER_CHECKS.approvedBaseline). ` +
      `Contract: RELEASE.md § "First-party peer floor (publish-lag)" — rule 2, ` +
      `routine dependency-bump rounds and releases preserve this declaration ` +
      `UNCHANGED. If the change is NOT intended (almost always a ` +
      `\`/dev-bump-zudo-deps\` --write round rewriting the floor), revert it. If it ` +
      `IS intended, it needs the documented compatibility reason of rule 3, may ` +
      `name an unpublished version only in a major-bump release commit (rule 4), ` +
      `and the approved baseline must be updated in the same commit.`,
  };
}

function main() {
  const rootPkg = JSON.parse(readFileSync(ROOT_PKG_PATH, "utf-8"));
  const scaffoldSrc = readFileSync(SCAFFOLD_TS_PATH, "utf-8");
  const zudoDocPkg = JSON.parse(readFileSync(ZUDO_DOC_PKG_PATH, "utf-8"));
  const targetManifestPkg = JSON.parse(
    readFileSync(TARGET_MANIFEST_PKG_PATH, "utf-8"),
  );

  const mismatches = [];

  // ── External pins: scaffold literal must equal its reviewed source pin ─────
  for (const pkgName of PINNED_PACKAGES) {
    const rootPin =
      rootPkg.dependencies?.[pkgName] ??
      rootPkg.devDependencies?.[pkgName] ??
      zudoDocPkg.peerDependencies?.[pkgName];
    const scaffoldPin = readScaffoldPin(scaffoldSrc, pkgName);

    if (rootPin === undefined) {
      mismatches.push({
        pkg: pkgName,
        reason:
          `Missing from root dependencies/devDependencies and ` +
          `@takazudo/zudo-doc peerDependencies`,
        rootPin,
        scaffoldPin,
        kind: "external",
      });
      continue;
    }
    if (scaffoldPin === null) {
      mismatches.push({
        pkg: pkgName,
        reason: `Missing in packages/create-zudo-doc/src/scaffold.ts (could not locate the literal pin line)`,
        rootPin,
        scaffoldPin,
        kind: "external",
      });
      continue;
    }
    if (rootPin !== scaffoldPin) {
      mismatches.push({
        pkg: pkgName,
        reason: `Pin drift between root and scaffold.ts`,
        rootPin,
        scaffoldPin,
        kind: "external",
      });
    }
  }

  const zfbFamilyPin = rootPkg.dependencies?.["@takazudo/zfb"];
  const cloudflareAdapterPin =
    rootPkg.dependencies?.["@takazudo/zfb-adapter-cloudflare"];
  if (cloudflareAdapterPin !== zfbFamilyPin) {
    mismatches.push({
      pkg: "@takazudo/zfb-adapter-cloudflare",
      reason:
        "The Cloudflare adapter must use the exact pinned zfb-family version",
      rootPin: zfbFamilyPin,
      scaffoldPin: readScaffoldPin(
        scaffoldSrc,
        "@takazudo/zfb-adapter-cloudflare",
      ),
      kind: "external",
    });
  }

  // ── Internal pins: scaffold pin (stripped) must equal root version ─────────
  const releaseVersion = rootPkg.version;
  for (const pkgName of INTERNAL_PINNED_PACKAGES) {
    const scaffoldPin = readScaffoldPin(scaffoldSrc, pkgName);

    if (scaffoldPin === null) {
      mismatches.push({
        pkg: pkgName,
        reason: `Missing in packages/create-zudo-doc/src/scaffold.ts (could not locate the literal pin line)`,
        rootPin: releaseVersion,
        scaffoldPin,
        kind: "internal",
      });
      continue;
    }
    const strippedPin = scaffoldPin.replace(/^[\^~]/, "");
    if (strippedPin !== releaseVersion) {
      mismatches.push({
        pkg: pkgName,
        reason: `Internal pin drift — scaffold emits ${scaffoldPin} but release version is ${releaseVersion}`,
        rootPin: releaseVersion,
        scaffoldPin,
        kind: "internal",
      });
    }
  }

  // ── Fixture: target-manifest package.json must mirror the literal scaffold
  // pin (#3307). The pin is DOCUMENTARY — see the header comment for why the
  // slow test that consumes this fixture cannot catch drift here on its own.
  {
    const scaffoldPin = readScaffoldPin(scaffoldSrc, FIXTURE_PACKAGE);
    const fixturePin = targetManifestPkg.dependencies?.[FIXTURE_PACKAGE];

    if (scaffoldPin === null) {
      // Already reported by the internal-pins loop above; skip to avoid a
      // duplicate mismatch for the same missing scaffold.ts pin.
    } else if (fixturePin === undefined) {
      mismatches.push({
        pkg: FIXTURE_PACKAGE,
        reason: `Missing ${FIXTURE_PACKAGE} dependency in the target-manifest fixture`,
        expected: scaffoldPin,
        actual: "(missing)",
        file: TARGET_MANIFEST_PKG_PATH,
        field: "dependencies",
        kind: "fixture",
      });
    } else if (fixturePin !== scaffoldPin) {
      mismatches.push({
        pkg: FIXTURE_PACKAGE,
        reason: `Fixture pin drift — target-manifest fixture pins ${fixturePin} but scaffold.ts ZUDO_DOC_PIN is ${scaffoldPin}`,
        expected: scaffoldPin,
        actual: fixturePin,
        file: TARGET_MANIFEST_PKG_PATH,
        field: "dependencies",
        kind: "fixture",
      });
    }
  }

  // ── packages/zudo-doc: exact dev pins + compatible peer floors ─────────────
  for (const pkgName of ZUDO_DOC_ZFB_PACKAGES) {
    const rootPin = rootPkg.dependencies?.[pkgName];
    const devPin = zudoDocPkg.devDependencies?.[pkgName];
    const peerPin = zudoDocPkg.peerDependencies?.[pkgName];
    const expectedPeerPin = `^${rootPin}`;

    if (rootPin === undefined) {
      // Reported by the external pins loop above; skip here to avoid duplicate.
      continue;
    }

    if (devPin === undefined) {
      mismatches.push({
        pkg: pkgName,
        reason: `Missing in packages/zudo-doc/package.json devDependencies`,
        expected: rootPin,
        actual: "(missing)",
        file: ZUDO_DOC_PKG_PATH,
        field: "devDependencies",
        kind: "workspace-package",
      });
    } else if (!workspaceZfbDevPinMatches(rootPin, devPin)) {
      mismatches.push({
        pkg: pkgName,
        reason: `Pin drift in packages/zudo-doc/package.json devDependencies`,
        expected: rootPin,
        actual: devPin,
        file: ZUDO_DOC_PKG_PATH,
        field: "devDependencies",
        kind: "workspace-package",
      });
    }

    if (peerPin === undefined) {
      mismatches.push({
        pkg: pkgName,
        reason: `Missing in packages/zudo-doc/package.json peerDependencies`,
        expected: expectedPeerPin,
        actual: "(missing)",
        file: ZUDO_DOC_PKG_PATH,
        field: "peerDependencies",
        kind: "workspace-package",
      });
    } else if (!workspaceZfbPeerFloorMatches(rootPin, peerPin)) {
      mismatches.push({
        pkg: pkgName,
        reason: `Peer floor drift in packages/zudo-doc/package.json peerDependencies`,
        expected: expectedPeerPin,
        actual: peerPin,
        file: ZUDO_DOC_PKG_PATH,
        field: "peerDependencies",
        kind: "workspace-package",
      });
    }
  }

  // ── First-party peer floors in packages/zudo-doc peerDependencies ────────────
  // Guards the recurrence class from #2381 / #2445: a first-party peer floor that
  // EXCLUDES the lockstep root version (e.g. ^1.x left behind on a 2.x major bump).
  // The lockstep peer (history-server) is judged with satisfies-semantics — a
  // benign same-major lag is allowed (see evaluateFirstPartyPeer + RELEASE.md
  // "publish-lag"); the pinned peer (zdtp) must admit the exact root pin.
  const firstPartyAdvisories = [];
  const firstPartyOk = [];
  for (const {
    pkg,
    sourceKind,
    getSource,
    comparison,
    approvedBaseline,
  } of FIRST_PARTY_PEER_CHECKS) {
    // Approved-baseline gate first (#4264): it is the only check here that can
    // catch a RAISED declaration, which every semantic mode below would accept.
    const baselineRes = evaluateApprovedPeerBaseline({
      pkg,
      approvedBaseline,
      actualPeer: zudoDocPkg.peerDependencies?.[pkg],
    });
    if (!baselineRes.ok) {
      mismatches.push({
        pkg,
        reason: baselineRes.reason,
        expected: baselineRes.expected,
        actual: baselineRes.actual,
        file: ZUDO_DOC_PKG_PATH,
        field: "peerDependencies",
        kind: "first-party-peer",
      });
      continue;
    }

    const sourceValue = getSource(rootPkg);

    if (!sourceValue) {
      mismatches.push({
        pkg,
        reason: `Source value not found — ${sourceKind}`,
        expected: "(could not determine)",
        actual: zudoDocPkg.peerDependencies?.[pkg] ?? "(missing)",
        file: ZUDO_DOC_PKG_PATH,
        field: "peerDependencies",
        kind: "first-party-peer",
      });
      continue;
    }

    // Insurance: the source-of-truth must be an exact version string with no
    // leading ^/~ — otherwise `^${sourceValue}` would be a malformed double-caret.
    if (/^[\^~]/.test(sourceValue)) {
      mismatches.push({
        pkg,
        reason: `Source value ${JSON.stringify(sourceValue)} has a leading ^/~ (${sourceKind}) — cannot derive a clean expected peer; fix the source to be an exact string`,
        expected: `^${sourceValue} (MALFORMED — double-caret)`,
        actual: zudoDocPkg.peerDependencies?.[pkg] ?? "(missing)",
        file: ZUDO_DOC_PKG_PATH,
        field: "peerDependencies",
        kind: "first-party-peer",
      });
      continue;
    }

    const res = evaluateFirstPartyPeer({
      pkg,
      sourceKind,
      sourceValue,
      comparison,
      actualPeer: zudoDocPkg.peerDependencies?.[pkg],
    });
    if (!res.ok) {
      mismatches.push({
        pkg,
        reason: res.reason,
        expected: res.expected,
        actual: res.actual,
        file: ZUDO_DOC_PKG_PATH,
        field: "peerDependencies",
        kind: "first-party-peer",
      });
    } else {
      firstPartyOk.push({ pkg, actual: res.actual, expected: res.expected });
      if (res.advisory) firstPartyAdvisories.push(res.advisory);
    }
  }

  // Non-fatal advisories (e.g. a valid-but-lagging lockstep floor) — print
  // regardless of overall pass/fail so the nudge isn't buried on a failing run.
  for (const note of firstPartyAdvisories) {
    console.log(`note: ${note}`);
  }

  if (mismatches.length === 0) {
    console.log(
      `OK — pin parity verified for ${PINNED_PACKAGES.length} external + ${INTERNAL_PINNED_PACKAGES.length} internal + ${ZUDO_DOC_ZFB_PACKAGES.length * 2} workspace-package field(s) + ${FIRST_PARTY_PEER_CHECKS.length} first-party peer floor(s) + 1 fixture pin:`,
    );
    for (const pkgName of PINNED_PACKAGES) {
      const pin =
        rootPkg.dependencies?.[pkgName] ??
        rootPkg.devDependencies?.[pkgName] ??
        zudoDocPkg.peerDependencies?.[pkgName];
      console.log(`  ${pkgName} = ${pin}`);
    }
    for (const pkgName of INTERNAL_PINNED_PACKAGES) {
      const scaffoldPin = readScaffoldPin(scaffoldSrc, pkgName);
      console.log(
        `  ${pkgName} = ${scaffoldPin} (matches release ${releaseVersion})`,
      );
    }
    console.log(
      `  target-manifest fixture dependencies[${FIXTURE_PACKAGE}] = ${targetManifestPkg.dependencies?.[FIXTURE_PACKAGE]} (matches scaffold.ts ZUDO_DOC_PIN)`,
    );
    for (const pkgName of ZUDO_DOC_ZFB_PACKAGES) {
      const rootPin = rootPkg.dependencies[pkgName];
      console.log(
        `  packages/zudo-doc devDependencies[${pkgName}] = ${zudoDocPkg.devDependencies?.[pkgName]} (exact)`,
      );
      console.log(
        `  packages/zudo-doc peerDependencies[${pkgName}] = ${zudoDocPkg.peerDependencies?.[pkgName]} (compatible floor)`,
      );
    }
    for (const { pkg, actual, expected } of firstPartyOk) {
      const how =
        actual === expected ? `matched ${expected}` : `includes root (${expected})`;
      console.log(
        `  packages/zudo-doc peerDependencies[${pkg}] = ${actual} (${how})`,
      );
    }
    return 0;
  }

  console.error("");
  console.error(
    "Pin parity check FAILED — failure mode: W1A §5#4 (pin sources out of lockstep).",
  );
  console.error("");
  for (const m of mismatches) {
    if (m.kind === "external") {
      console.error(`  [${m.pkg}]  ${m.reason}`);
      console.error(`    reviewed source pin: ${m.rootPin ?? "(missing)"}`);
      console.error(`    scaffold.ts:       ${m.scaffoldPin ?? "(missing)"}`);
    } else if (m.kind === "internal") {
      console.error(`  [${m.pkg}]  ${m.reason}`);
      console.error(`    expected (release version): ${m.rootPin}`);
      console.error(`    scaffold.ts:                ${m.scaffoldPin ?? "(missing)"}`);
    } else if (m.kind === "first-party-peer") {
      console.error(`  [${m.pkg}]  ${m.reason}`);
      console.error(`    file:     ${m.file}`);
      console.error(`    field:    ${m.field}`);
      console.error(`    expected: ${m.expected}`);
      console.error(`    actual:   ${m.actual}`);
    } else if (m.kind === "fixture") {
      console.error(`  [${m.pkg}]  ${m.reason}`);
      console.error(`    file:     ${m.file}`);
      console.error(`    field:    ${m.field}`);
      console.error(`    expected: ${m.expected}`);
      console.error(`    actual:   ${m.actual}`);
    } else {
      // workspace-package
      console.error(`  [${m.pkg}]  ${m.reason}`);
      console.error(`    file:     ${m.file}`);
      console.error(`    field:    ${m.field}`);
      console.error(`    expected: ${m.expected}`);
      console.error(`    actual:   ${m.actual}`);
    }
    console.error("");
  }
  console.error("Fix — align the pin(s) in:");
  console.error(`  - ${ROOT_PKG_PATH}`);
  console.error(
    `      update external pins in dependencies/devDependencies; MCP SDK parity uses ` +
      `@takazudo/zudo-doc's optional peer pin; internal release pins use the "version" field`,
  );
  console.error(`  - ${SCAFFOLD_TS_PATH}`);
  console.error(`  - ${ZUDO_DOC_PKG_PATH}`);
  console.error(
    `      zfb devDependencies must be exact-equal to root pins; zfb peerDependencies must be ^<root pin>; the zdtp stable-caret union must admit the exact root pin; the lockstep peer floor must INCLUDE the root version; first-party peer declarations must equal their approved baseline in this script (see RELEASE.md "First-party peer floor (publish-lag)")`,
  );
  console.error(`  - ${TARGET_MANIFEST_PKG_PATH}`);
  console.error(
    `      the fixture's ${FIXTURE_PACKAGE} dependency must equal scaffold.ts's ZUDO_DOC_PIN literal (documentary — see scripts/lib/rewrite-zudo-doc-pins.mjs, which rewrites both on release)`,
  );
  console.error("then re-run this check.");
  return 1;
}

const invokedDirectly =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invokedDirectly) {
  process.exit(main());
}
