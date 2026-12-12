import { execFileSync } from "node:child_process";
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, it, expect } from "vitest";

// Both negative controls below mutate a REAL tracked file in place. vitest runs
// this project's files in parallel with the `unit` project, and at least one
// unit spec (src/__tests__/pages-lib/changelog-hierarchy.test.ts) reads
// packages/zudo-doc/package.json — a plain writeFileSync truncates before it
// writes, so a concurrent reader can observe a half-written file and blow up in
// JSON.parse. Write to a sibling temp path and rename(2) instead: the swap is
// atomic, so a concurrent reader always sees one complete version or the other.
const writeFileAtomic = (path: string, contents: string) => {
  const tmp = `${path}.vitest-tmp`;
  writeFileSync(tmp, contents);
  renameSync(tmp, path);
};

import {
  parseSemverCore,
  satisfiesCaret,
  evaluateFirstPartyPeer,
  evaluateApprovedPeerBaseline,
  FIRST_PARTY_PEER_CHECKS,
  PINNED_PACKAGES,
  readScaffoldPin,
  workspaceZfbDevPinMatches,
  workspaceZfbPeerFloorMatches,
} from "../check-pin-parity.mjs";

describe("workspace zfb pin policy", () => {
  const rootPin = "0.1.0-next.87";

  it("requires an exact dev pin", () => {
    expect(workspaceZfbDevPinMatches(rootPin, rootPin)).toBe(true);
    expect(workspaceZfbDevPinMatches(rootPin, `^${rootPin}`)).toBe(false);
  });

  it("requires the canonical compatible peer floor", () => {
    expect(workspaceZfbPeerFloorMatches(rootPin, `^${rootPin}`)).toBe(true);
    expect(workspaceZfbPeerFloorMatches(rootPin, rootPin)).toBe(false);
    expect(workspaceZfbPeerFloorMatches(rootPin, "^0.1.0-next.80")).toBe(false);
  });
});

describe("conditional Cloudflare MCP scaffold pins", () => {
  const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
  const rootPkg = JSON.parse(
    readFileSync(resolve(REPO_ROOT, "package.json"), "utf-8"),
  );
  const zudoDocPkg = JSON.parse(
    readFileSync(
      resolve(REPO_ROOT, "packages/zudo-doc/package.json"),
      "utf-8",
    ),
  );
  const scaffoldSrc = readFileSync(
    resolve(REPO_ROOT, "packages/create-zudo-doc/src/scaffold.ts"),
    "utf-8",
  );

  it("covers the adapter, SDK, and Cloudflare CLI in the pin-parity gate", () => {
    expect(PINNED_PACKAGES).toEqual(
      expect.arrayContaining([
        "@takazudo/zfb-adapter-cloudflare",
        "@modelcontextprotocol/sdk",
        "cf",
      ]),
    );
  });

  it("matches conditional scaffold literals to the owning package pin sources", () => {
    expect(readScaffoldPin(scaffoldSrc, "@takazudo/zfb-adapter-cloudflare")).toBe(
      rootPkg.dependencies["@takazudo/zfb-adapter-cloudflare"],
    );
    expect(rootPkg.dependencies["@takazudo/zfb-adapter-cloudflare"]).toBe(
      rootPkg.dependencies["@takazudo/zfb"],
    );
    expect(readScaffoldPin(scaffoldSrc, "@modelcontextprotocol/sdk")).toBe(
      zudoDocPkg.peerDependencies["@modelcontextprotocol/sdk"],
    );
    expect(readScaffoldPin(scaffoldSrc, "cf")).toBe(
      rootPkg.devDependencies.cf,
    );
    expect(readScaffoldPin(scaffoldSrc, "wrangler")).toBeNull();
  });
});

describe("parseSemverCore", () => {
  it("parses a plain version", () => {
    expect(parseSemverCore("2.1.0")).toEqual({ major: 2, minor: 1, patch: 0 });
  });

  it("tolerates a leading caret", () => {
    expect(parseSemverCore("^2.0.1")).toEqual({ major: 2, minor: 0, patch: 1 });
  });

  it("drops prerelease / build suffixes", () => {
    expect(parseSemverCore("0.1.0-next.71")).toEqual({
      major: 0,
      minor: 1,
      patch: 0,
    });
  });

  it("returns null for unparseable input", () => {
    expect(parseSemverCore("latest")).toBeNull();
    expect(parseSemverCore("2.1")).toBeNull();
    expect(parseSemverCore(undefined as unknown as string)).toBeNull();
  });
});

describe("satisfiesCaret", () => {
  it("accepts a same-major lagging floor (the publish-lag case)", () => {
    expect(satisfiesCaret("2.1.0", "^2.0.1")).toBe(true);
  });

  it("accepts an exact-match floor", () => {
    expect(satisfiesCaret("2.1.0", "^2.1.0")).toBe(true);
  });

  it("rejects a cross-major stale floor (#2381 / #2445)", () => {
    // 2.0.1 is NOT within ^1.2.0 (caret on major 1 stops below 2.0.0).
    expect(satisfiesCaret("2.0.1", "^1.2.0")).toBe(false);
  });

  it("rejects a floor above the root version", () => {
    expect(satisfiesCaret("2.1.0", "^2.2.0")).toBe(false);
  });

  it("honors 0.x caret semantics", () => {
    expect(satisfiesCaret("0.4.5", "^0.4.1")).toBe(true);
    expect(satisfiesCaret("0.5.0", "^0.4.1")).toBe(false);
    expect(satisfiesCaret("0.0.4", "^0.0.4")).toBe(true);
    expect(satisfiesCaret("0.0.5", "^0.0.4")).toBe(false);
  });

  it("returns null for non-caret range forms (loud failure upstream)", () => {
    expect(satisfiesCaret("2.1.0", "2.1.0")).toBeNull();
    expect(satisfiesCaret("2.1.0", "~2.1.0")).toBeNull();
    expect(satisfiesCaret("2.1.0", ">=2.0.0")).toBeNull();
  });

  it("compares a prerelease root on its core triple (intentional — avoids the publish-lag deadlock)", () => {
    // Strict npm semantics would say `^2.1.0` excludes `2.2.0-next.1`; this guard
    // deliberately compares cores so a prerelease release isn't forced to name an
    // unpublished prerelease in the floor. See satisfiesCaret() docs / RELEASE.md.
    expect(satisfiesCaret("2.2.0-next.1", "^2.1.0")).toBe(true);
    // Cross-major staleness is still caught even for a prerelease root.
    expect(satisfiesCaret("2.0.0-next.1", "^1.5.0")).toBe(false);
  });
});

describe("evaluateFirstPartyPeer — lockstep (satisfies)", () => {
  const base = {
    pkg: "@takazudo/zudo-doc-history-server",
    sourceKind: "lockstep (root version)",
    comparison: "satisfies" as const,
  };

  it("(a) PASSES when the floor lags but still includes the root version", () => {
    const res = evaluateFirstPartyPeer({
      ...base,
      sourceValue: "2.1.0",
      actualPeer: "^2.0.1",
    });
    expect(res.ok).toBe(true);
    // A lagging-but-valid floor emits a non-fatal advisory nudging a bump.
    expect(res.advisory).toBeTruthy();
  });

  it("(b) PASSES on an exact match with no advisory", () => {
    const res = evaluateFirstPartyPeer({
      ...base,
      sourceValue: "2.1.0",
      actualPeer: "^2.1.0",
    });
    expect(res.ok).toBe(true);
    expect(res.advisory).toBeUndefined();
  });

  it("(c) FAILS on a cross-major stale floor", () => {
    const res = evaluateFirstPartyPeer({
      ...base,
      sourceValue: "2.0.1",
      actualPeer: "^1.2.0",
    });
    expect(res.ok).toBe(false);
  });

  it("(d) FAILS when the floor is above the root version", () => {
    const res = evaluateFirstPartyPeer({
      ...base,
      sourceValue: "2.1.0",
      actualPeer: "^2.2.0",
    });
    expect(res.ok).toBe(false);
  });

  it("FAILS loudly on an unrecognizable (non-caret) floor", () => {
    const res = evaluateFirstPartyPeer({
      ...base,
      sourceValue: "2.1.0",
      actualPeer: "~2.0.1",
    });
    expect(res.ok).toBe(false);
  });

  it("FAILS when the floor is missing", () => {
    const res = evaluateFirstPartyPeer({
      ...base,
      sourceValue: "2.1.0",
      actualPeer: undefined,
    });
    expect(res.ok).toBe(false);
    expect(res.actual).toBe("(missing)");
  });
});

describe("evaluateFirstPartyPeer — pinned (exact)", () => {
  const base = {
    pkg: "@takazudo/zdtp",
    sourceKind: 'pinned (root dependencies["@takazudo/zdtp"])',
    comparison: "exact" as const,
  };

  it("(e) PASSES only on exact equality", () => {
    expect(
      evaluateFirstPartyPeer({ ...base, sourceValue: "0.4.1", actualPeer: "^0.4.1" }).ok,
    ).toBe(true);
  });

  it("(e) FAILS a lagging floor even though it would satisfy — pinned stays strict", () => {
    const res = evaluateFirstPartyPeer({
      ...base,
      sourceValue: "0.4.1",
      actualPeer: "^0.4.0",
    });
    expect(res.ok).toBe(false);
  });
});

describe("evaluateFirstPartyPeer — pinned (union-admits-pin)", () => {
  const evaluate = (actualPeer: string | undefined, sourceValue = "0.6.1") =>
    evaluateFirstPartyPeer({
      pkg: "@takazudo/zdtp",
      sourceKind: "pinned (root dependency)",
      comparison: "union-admits-pin",
      sourceValue,
      actualPeer,
    });

  it.each([
    ["^0.5.2 || ^0.6.0", "0.6.1"],
    [" ^0.6.0 || ^0.5.2 ", "0.6.1"],
    ["^0.5.2 || ^0.6.0", "0.5.2"],
    ["^1.2.3 || ^2.0.0", "1.9.0"],
    ["^0.0.4 || ^0.6.0", "0.0.4"],
    ["^0.6.0+build.1", "0.6.1+build.2"],
  ])("admits exact pin %s / %s", (range, pin) => {
    expect(evaluate(range, pin).ok).toBe(true);
  });

  it.each([
    ["^0.5.2 || ^0.7.0", "0.6.1"],
    ["^0.6.2", "0.6.1"],
    ["^0.5.2", "0.6.1"],
    ["^0.0.4", "0.0.5"],
    ["^0.0.5", "0.0.4"],
    ["^1.2.3", "2.0.0"],
    ["^0.6.0", "0.6.1-next.1"],
    ["^0.6.0", "0.6.0-next.1"],
  ])("rejects a range excluding the pin %s / %s", (range, pin) => {
    expect(evaluate(range, pin).ok).toBe(false);
  });

  it.each([
    "",
    "junk",
    "*",
    "^0.6",
    "^0.6.x",
    "~0.6.0",
    "0.6.0",
    ">=0.6.0",
    "^00.6.0",
    "^0.6.0-next.1",
    "^0.6.0+",
    "^0.6.0 extra",
    "^0.6.0 | ^0.7.0",
  ])("rejects unsupported arm %j even beside a matching arm", (arm) => {
    expect(evaluate(`^0.6.0 || ${arm}`).ok).toBe(false);
    expect(evaluate(`${arm} || ^0.6.0`).ok).toBe(false);
  });

  it.each([undefined, "", "^0.6.0 || || ^0.7.0"])(
    "rejects absent or empty ranges %j",
    (range) => {
      expect(evaluate(range).ok).toBe(false);
    },
  );

  it.each([
    "^0.6.1", "~0.6.1", "00.6.1", "0.6.1+", "0.6.1-junk+", "0.6.1\n",
  ])("rejects malformed exact sources %s", (pin) => {
    expect(evaluate("^0.6.0", pin).ok).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Sixth guarded surface (#3307): the target-manifest fixture's
// @takazudo/zudo-doc dependency must equal scaffold.ts's ZUDO_DOC_PIN.
// ---------------------------------------------------------------------------
//
// Unlike scripts/lib/rewrite-zudo-doc-pins.mjs (#3306), check-pin-parity.mjs
// takes no --repo-root — it resolves every path relative to ITS OWN file
// location (see ROOT_DIR at the top of the script). There is no seam to
// point it at a scratch tree, so the only way to exercise the real
// drift-detection path end-to-end is to mutate the real fixture file and
// restore it afterward. The mutation + restore is scoped to a single
// try/finally around one synchronous execFileSync call, so a crash mid-test
// still leaves the `finally` write to run and the tree unmutated for anyone
// downstream.
describe("target-manifest fixture guard (#3307, negative control)", () => {
  const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
  const SCRIPT_PATH = resolve(REPO_ROOT, "scripts/check-pin-parity.mjs");
  const FIXTURE_PKG_PATH = resolve(
    REPO_ROOT,
    "packages/zudo-doc/src/__tests__/fixtures/target-manifest/package.json",
  );

  it("exits non-zero and names the fixture path when its pin drifts from scaffold.ts", () => {
    const original = readFileSync(FIXTURE_PKG_PATH, "utf-8");
    try {
      const mutated = original.replace(
        /"@takazudo\/zudo-doc":\s*"[^"]+"/,
        '"@takazudo/zudo-doc": "^0.0.1-wrong-on-purpose"',
      );
      // Guards against a regex that silently fails to match: without this,
      // the test would "pass" on an unmutated (still-correct) fixture.
      expect(mutated).not.toBe(original);
      writeFileAtomic(FIXTURE_PKG_PATH, mutated);

      let status: number | undefined;
      let stderr = "";
      try {
        execFileSync(process.execPath, [SCRIPT_PATH], {
          encoding: "utf-8",
          stdio: ["ignore", "pipe", "pipe"],
        });
      } catch (error) {
        const err = error as { status?: number; stderr?: string };
        status = err.status;
        stderr = err.stderr ?? "";
      }

      expect(status).toBe(1);
      expect(stderr).toContain(FIXTURE_PKG_PATH);
      expect(stderr).toMatch(/Fixture pin drift/);
    } finally {
      writeFileAtomic(FIXTURE_PKG_PATH, original);
    }
  });

  it("passes on the real repo tree and reports the fixture pin (positive control)", () => {
    const stdout = execFileSync(process.execPath, [SCRIPT_PATH], {
      encoding: "utf-8",
    });
    expect(stdout).toContain("1 fixture pin");
    expect(stdout).toContain("target-manifest fixture");
  });
});

// ── Approved-baseline guard (#4264) ──────────────────────────────────────────
// The `comparison` modes above are all one-sided: a RAISED declaration still
// satisfies (or is admitted by) the source value, so `/dev-bump-zudo-deps --write`
// could rewrite the floor with every semantic check still green. The approved
// baseline is the only gate that catches that direction.
describe("evaluateApprovedPeerBaseline (#4264)", () => {
  const pkg = "@takazudo/zudo-doc-history-server";

  it("PASSES when the declaration equals the approved baseline", () => {
    const res = evaluateApprovedPeerBaseline({
      pkg,
      approvedBaseline: "^5.17.2",
      actualPeer: "^5.17.2",
    });
    expect(res.ok).toBe(true);
    expect(res.reason).toBeUndefined();
  });

  it("FAILS on an accidental raise that would still satisfy the root version", () => {
    const res = evaluateApprovedPeerBaseline({
      pkg,
      approvedBaseline: "^5.17.2",
      actualPeer: "^5.25.0",
    });
    expect(res.ok).toBe(false);
    // Sanity: the semantic check alone would have waved this through.
    expect(satisfiesCaret("5.25.0", "^5.25.0")).toBe(true);
  });

  it("FAILS on a lowering too — any unapproved edit is caught", () => {
    const res = evaluateApprovedPeerBaseline({
      pkg,
      approvedBaseline: "^5.17.2",
      actualPeer: "^5.10.0",
    });
    expect(res.ok).toBe(false);
  });

  it("PASSES when the baseline is updated alongside the declaration (approved change)", () => {
    const res = evaluateApprovedPeerBaseline({
      pkg,
      approvedBaseline: "^5.25.0",
      actualPeer: "^5.25.0",
    });
    expect(res.ok).toBe(true);
  });

  it("FAILS when the declaration is missing", () => {
    const res = evaluateApprovedPeerBaseline({
      pkg,
      approvedBaseline: "^5.17.2",
      actualPeer: undefined,
    });
    expect(res.ok).toBe(false);
    expect(res.actual).toBe("(missing)");
  });

  it("names the contract and points at RELEASE.md", () => {
    const res = evaluateApprovedPeerBaseline({
      pkg,
      approvedBaseline: "^5.17.2",
      actualPeer: "^5.25.0",
    });
    expect(res.reason).toContain("RELEASE.md");
    expect(res.reason).toContain("First-party peer floor (publish-lag)");
    expect(res.reason).toContain("UNCHANGED");
  });

  it("covers the zdtp union range with the same mechanism", () => {
    const union = "^0.5.2 || ^0.6.0 || ^0.7.0 || ^0.8.0";
    expect(
      evaluateApprovedPeerBaseline({
        pkg: "@takazudo/zdtp",
        approvedBaseline: union,
        actualPeer: union,
      }).ok,
    ).toBe(true);
    // A widened union — the shape a bump round would write — is unapproved.
    expect(
      evaluateApprovedPeerBaseline({
        pkg: "@takazudo/zdtp",
        approvedBaseline: union,
        actualPeer: `${union} || ^0.9.0`,
      }).ok,
    ).toBe(false);
  });

  it("declares a baseline for every first-party peer check", () => {
    for (const check of FIRST_PARTY_PEER_CHECKS) {
      expect(typeof check.approvedBaseline).toBe("string");
      expect(check.approvedBaseline.length).toBeGreaterThan(0);
    }
  });
});

// RELEASE.md rule 4 permits exactly one unpublished-version state: the release
// commit of a major bump, where the floor and the approved baseline are raised to
// `^<new major>.0.0` alongside the root version. Nothing below relaxes a
// comparator — these lock the permitted state in and the forbidden one out.
describe("major-bump release state (#4279)", () => {
  const pkg = "@takazudo/zudo-doc-history-server";
  const base = {
    pkg,
    sourceKind: "lockstep (root version)",
    comparison: "satisfies" as const,
  };

  it("(i) the permitted state passes both gates", () => {
    // The state rule 4 now permits: a rule-5 compliant raise made in the release
    // commit, before 6.0.0 is on npm.
    const peer = evaluateFirstPartyPeer({
      ...base,
      sourceValue: "6.0.0",
      actualPeer: "^6.0.0",
    });
    expect(peer.ok).toBe(true);
    expect(peer.advisory).toBeUndefined();

    const baseline = evaluateApprovedPeerBaseline({
      pkg,
      approvedBaseline: "^6.0.0",
      actualPeer: "^6.0.0",
    });
    expect(baseline.ok).toBe(true);
  });

  it("(ii) the founding case is still caught", () => {
    // #2381 / #2445 — a floor left behind at a major is an error, not an
    // advisory. This epic did not relax it.
    const res = evaluateFirstPartyPeer({
      ...base,
      sourceValue: "6.0.0",
      actualPeer: "^5.17.2",
    });
    expect(res.ok).toBe(false);
    expect(res.reason).toContain("does NOT include");
  });

  it("(iii) the reason string names the exception", () => {
    const res = evaluateApprovedPeerBaseline({
      pkg,
      approvedBaseline: "^5.17.2",
      actualPeer: "^6.0.0",
    });
    expect(res.reason).toContain("major-bump");
    expect(res.reason).toContain("rule 4");
  });

  it("(iv) the three mirrors no longer carry the false rationale", () => {
    // #4279: the whole point of #4269 was that the contract, its mirror and its
    // enforcement stopped contradicting each other. The lockfile claim they all
    // carried was shown false in #4280 — a workspace package's peerDependencies
    // are not a lockfile input, so the floor can never make an install fail.
    const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
    const releaseMd = readFileSync(resolve(REPO_ROOT, "RELEASE.md"), "utf-8");
    const skillMd = readFileSync(
      resolve(REPO_ROOT, ".claude/skills/l-make-release/SKILL.md"),
      "utf-8",
    );
    const parityMjs = readFileSync(
      resolve(REPO_ROOT, "scripts/check-pin-parity.mjs"),
      "utf-8",
    );

    // Match the false CLAIM, not the bare word: banning "unresolvable"
    // file-wide would fail on an unrelated future sentence that legitimately
    // uses it.
    expect(releaseMd).not.toMatch(/lockfile unresolvable/);
    expect(skillMd).not.toMatch(/lockfile unresolvable/);
    expect(parityMjs).not.toMatch(/deadlocks `--frozen-lockfile`/);

    // Anchor to the contract section first — a bare `^4. ` search would latch
    // onto whichever numbered list happens to come first in the file.
    const sectionStart = releaseMd.indexOf(
      "## First-party peer floor (publish-lag)",
    );
    expect(sectionStart).toBeGreaterThan(-1);
    const section = releaseMd.slice(sectionStart);

    // Rule 4 wraps across lines, so take the whole list item: from the `4. `
    // marker up to the `5. ` marker that follows it.
    const start = section.search(/^4\. /m);
    expect(start).toBeGreaterThan(-1);
    const rest = section.slice(start);
    const end = rest.search(/^5\. /m);
    expect(end).toBeGreaterThan(-1);
    expect(rest.slice(0, end)).toContain("major bump");
  });
});

// Regression net for the two routine flows the contract says must leave the
// declaration alone (RELEASE.md § "First-party peer floor (publish-lag)", rule 2).
describe("routine flows preserve the first-party peer declarations (#4264)", () => {
  const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
  const SCRIPT_PATH = resolve(REPO_ROOT, "scripts/check-pin-parity.mjs");
  const ZUDO_DOC_PKG_PATH = resolve(
    REPO_ROOT,
    "packages/zudo-doc/package.json",
  );
  const RELEASE_SH_PATH = resolve(
    REPO_ROOT,
    "scripts/release-create-zudo-doc.sh",
  );

  it("the live tree still matches every approved baseline (no bump round has slipped through)", () => {
    const pkgJson = JSON.parse(readFileSync(ZUDO_DOC_PKG_PATH, "utf-8"));
    for (const check of FIRST_PARTY_PEER_CHECKS) {
      expect(pkgJson.peerDependencies?.[check.pkg]).toBe(
        check.approvedBaseline,
      );
    }
  });

  it("(a) a dependency-bump round's rewrite is rejected end-to-end", () => {
    const original = readFileSync(ZUDO_DOC_PKG_PATH, "utf-8");
    try {
      const rootVersion = JSON.parse(
        readFileSync(resolve(REPO_ROOT, "package.json"), "utf-8"),
      ).version;
      // Exactly what `resolve-bumps.mjs --write` does: raise the peer floor to
      // the newest version it resolved for the package. In the major-bump
      // release window RELEASE.md rule 4 permits, the floor already IS
      // `^<root>`, so writing that back would be a no-op edit and would prove
      // nothing — fall back to one patch above root, the same shape of
      // unapproved raise.
      const parsed = JSON.parse(original);
      const current =
        parsed.peerDependencies["@takazudo/zudo-doc-history-server"];
      const raised =
        `^${rootVersion}` === current
          ? `^${String(rootVersion).replace(/(\d+)$/, (n: string) => String(Number(n) + 1))}`
          : `^${rootVersion}`;
      expect(raised).not.toBe(current);
      parsed.peerDependencies["@takazudo/zudo-doc-history-server"] = raised;
      const mutated = `${JSON.stringify(parsed, null, 2)}\n`;
      expect(mutated).not.toBe(original);
      writeFileAtomic(ZUDO_DOC_PKG_PATH, mutated);

      let status: number | undefined;
      let stderr = "";
      try {
        execFileSync(process.execPath, [SCRIPT_PATH], {
          encoding: "utf-8",
          stdio: ["ignore", "pipe", "pipe"],
        });
      } catch (error) {
        const err = error as { status?: number; stderr?: string };
        status = err.status;
        stderr = err.stderr ?? "";
      }

      expect(status).toBe(1);
      expect(stderr).toContain("approved baseline");
      expect(stderr).toContain("First-party peer floor (publish-lag)");
      expect(stderr).toContain(ZUDO_DOC_PKG_PATH);
    } finally {
      writeFileAtomic(ZUDO_DOC_PKG_PATH, original);
    }
  });

  it("(b) the release script only rewrites `version` in packages/zudo-doc/package.json", () => {
    const releaseSh = readFileSync(RELEASE_SH_PATH, "utf-8");
    // Repo-wide: the release script has no business naming peerDependencies at all.
    expect(releaseSh).not.toContain("peerDependencies");

    // Scoped: inspect the `node -e "..."` block(s) that actually rewrite this
    // file and assert `version` is the ONLY field assigned on the parsed object.
    // (An in-memory parse → assign → stringify replay would be vacuous — a JSON
    // round-trip preserves every field by construction and can never fail.)
    const blocks = [
      ...releaseSh.matchAll(/node -e "([\s\S]*?)\n"/g),
    ]
      .map((match) => match[1] ?? "")
      .filter((body) => body.includes("$ZUDO_DOC_PKG_JSON"));
    expect(blocks.length).toBeGreaterThan(0);

    for (const body of blocks) {
      const assigned = [...body.matchAll(/\bpkg\.([A-Za-z0-9_$]+)\s*(?:\[[^\]]*\])?\s*=/g)].map(
        (match) => match[1],
      );
      expect(assigned).toEqual(["version"]);
    }
  });
});
