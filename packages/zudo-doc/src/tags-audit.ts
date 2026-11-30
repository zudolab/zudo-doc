/**
 * @takazudo/zudo-doc/tags-audit
 *
 * Core library for vocabulary-aware frontmatter tag auditing.
 *
 * Exports pure functions and types consumed by:
 *   - the package bins (packages/zudo-doc/bin/tags-audit.mjs and
 *     packages/zudo-doc/bin/tags-suggest.mjs)
 *   - custom integrations
 *
 * Does NOT import from project-specific config (settings, tag-vocabulary).
 * The caller passes those in via AuditOptions.
 */

import { readFile, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, relative } from "node:path";

import { matter } from "./frontmatter/index.js";
import type { TagVocabularyEntry } from "./settings.js";
import { assertValidTagVocabulary, isValidTagId } from "./tag-helpers/index.js";

// ── Re-export type so callers don't need a separate import ─────────────────

export type { TagVocabularyEntry } from "./settings.js";
export {
  TAG_ID_PATTERN,
  assertValidTagVocabulary,
  isValidTagId,
  tagVocabularyProblems,
} from "./tag-helpers/index.js";

// ── Types ──────────────────────────────────────────────────────────────────

interface VocabularyIndex {
  byId: Map<string, TagVocabularyEntry>;
}

export interface UnknownIssue {
  file: string;
  raw: string;
}

/** A frontmatter tag that is not a valid tag ID (hard issue in every mode). */
export interface InvalidIssue {
  file: string;
  raw: unknown;
  /** Set when the problem is the `tags` value's shape rather than one ID. */
  reason?: "not-a-list";
}

export interface NearDuplicatePair {
  a: string;
  b: string;
  reason: "similarity" | "plural";
  score?: number;
}

export interface AuditReport {
  /** Tags violating the tag ID grammar — reported in every governance mode. */
  invalid: InvalidIssue[];
  /**
   * Valid IDs the enabled vocabulary does not register. Reported only when
   * governance is `"warn"` or `"strict"`; `"off"` produces no membership
   * findings.
   */
  unknowns: UnknownIssue[];
  nearDuplicates: NearDuplicatePair[];
  orphans: string[];
  filesScanned: number;
  /** Totals keyed by exact canonical id, or raw unknown id. */
  frequency: Record<string, number>;
}

export interface AuditOptions {
  rootDir: string;
  contentDirs: string[];
  vocabulary: readonly TagVocabularyEntry[];
  governance: "off" | "warn" | "strict";
  /** Whether vocabulary metadata is enabled (`tagVocabulary`). */
  vocabularyActive: boolean;
  /**
   * Near-duplicate detection callbacks. Optional — if omitted the relevant
   * checks are silently skipped so callers can still use the core functions.
   */
  nearDupHelpers?: NearDupHelpers;
}

/**
 * Explicit project input shared by the package-owned tag audit and suggestion
 * CLIs. Paths are project-root-relative and are resolved from the CLI's cwd.
 * A config module passed with `--config` must default-export this shape.
 */
export interface TagCliConfig {
  contentDirs: readonly string[];
  vocabulary: readonly TagVocabularyEntry[];
  governance: "off" | "warn" | "strict";
  vocabularyActive: boolean;
}

export interface NearDupHelpers {
  singular: (word: string) => string;
  compareTwoStrings: (a: string, b: string) => number;
}

// ── Vocabulary indexing ────────────────────────────────────────────────────

export function buildIndex(vocab: readonly TagVocabularyEntry[]): VocabularyIndex {
  const byId = new Map<string, TagVocabularyEntry>();
  for (const entry of vocab) {
    byId.set(entry.id, entry);
  }
  return { byId };
}

// ── File walking ───────────────────────────────────────────────────────────

export async function collectMdxFiles(dir: string): Promise<string[]> {
  const out: string[] = [];
  async function walk(current: string) {
    let entries;
    try {
      entries = await readdir(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = join(current, entry.name);
      if (entry.isDirectory()) {
        await walk(full);
      } else if (entry.name.endsWith(".mdx") || entry.name.endsWith(".md")) {
        out.push(full);
      }
    }
  }
  await walk(dir);
  return out.sort();
}

// ── Core audit ─────────────────────────────────────────────────────────────

export function normalizeTags(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === "string");
}

/** Frontmatter `tags` values as authored; `null` when `tags` is not a list. */
function rawTagValues(value: unknown): unknown[] | null {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : null;
}

/** Return the Sørensen–Dice similarity of two whitespace-insensitive bigram sets. */
export function compareTwoStrings(first: string, second: string): number {
  const normalizedFirst = first.replace(/\s+/g, "");
  const normalizedSecond = second.replace(/\s+/g, "");

  if (normalizedFirst === normalizedSecond) return 1;
  if (normalizedFirst.length < 2 || normalizedSecond.length < 2) return 0;

  const firstBigrams = new Map<string, number>();
  for (let index = 0; index < normalizedFirst.length - 1; index++) {
    const bigram = normalizedFirst.slice(index, index + 2);
    firstBigrams.set(bigram, (firstBigrams.get(bigram) ?? 0) + 1);
  }

  let intersectionSize = 0;
  for (let index = 0; index < normalizedSecond.length - 1; index++) {
    const bigram = normalizedSecond.slice(index, index + 2);
    const remaining = firstBigrams.get(bigram) ?? 0;
    if (remaining === 0) continue;
    firstBigrams.set(bigram, remaining - 1);
    intersectionSize++;
  }

  return (
    (2 * intersectionSize) /
    (normalizedFirst.length + normalizedSecond.length - 2)
  );
}

/** Similarity threshold above which two distinct tags are flagged as near-duplicates. */
const NEAR_DUP_THRESHOLD = 0.82;

export function findNearDuplicates(
  tags: string[],
  helpers: NearDupHelpers,
): NearDuplicatePair[] {
  const pairs: NearDuplicatePair[] = [];
  const seen = new Set<string>();
  const sorted = [...tags].sort();
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      const a = sorted[i]!;
      const b = sorted[j]!;
      const key = `${a}||${b}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const singA = helpers.singular(a);
      const singB = helpers.singular(b);
      if (singA === singB && a !== b) {
        pairs.push({ a, b, reason: "plural" });
        continue;
      }
      const score = helpers.compareTwoStrings(a, b);
      if (score >= NEAR_DUP_THRESHOLD) {
        pairs.push({ a, b, reason: "similarity", score });
      }
    }
  }
  return pairs;
}

export async function audit(opts: AuditOptions): Promise<AuditReport> {
  assertValidTagVocabulary(opts.vocabulary);
  const index = buildIndex(opts.vocabulary);
  const checkMembership = opts.vocabularyActive && opts.governance !== "off";

  const invalid: InvalidIssue[] = [];
  const unknowns: UnknownIssue[] = [];
  const frequency: Record<string, number> = {};
  const canonicalsUsed = new Set<string>();
  const rawTagsUsed = new Set<string>();
  let filesScanned = 0;

  for (const dir of opts.contentDirs) {
    if (!existsSync(dir)) continue;
    const files = await collectMdxFiles(dir);
    for (const file of files) {
      filesScanned++;
      const raw = await readFile(file, "utf-8");
      const parsed = matter(raw);
      const rel = relative(opts.rootDir, file);

      const tagValues = rawTagValues(parsed.data.tags);
      if (tagValues === null) {
        // The docs schema requires a list, so a scalar fails the build too.
        invalid.push({ file: rel, raw: parsed.data.tags, reason: "not-a-list" });
        continue;
      }
      for (const tag of tagValues) {
        if (!isValidTagId(tag)) {
          invalid.push({ file: rel, raw: tag });
          continue;
        }
        rawTagsUsed.add(tag);
        frequency[tag] = (frequency[tag] ?? 0) + 1;
        canonicalsUsed.add(tag);
        if (checkMembership && !index.byId.has(tag)) {
          unknowns.push({ file: rel, raw: tag });
        }
      }
    }
  }

  const nearDuplicates: NearDuplicatePair[] = [];
  if (opts.nearDupHelpers) {
    const nearDupSource = opts.vocabularyActive
      ? Array.from(canonicalsUsed)
      : Array.from(rawTagsUsed);
    nearDuplicates.push(...findNearDuplicates(nearDupSource, opts.nearDupHelpers));
  }

  const orphans = opts.vocabularyActive
    ? opts.vocabulary
        .filter((entry) => !canonicalsUsed.has(entry.id))
        .map((entry) => entry.id)
    : [];

  return {
    invalid,
    unknowns,
    nearDuplicates,
    orphans,
    filesScanned,
    frequency,
  };
}

export function hasHardIssues(report: AuditReport): boolean {
  return report.invalid.length > 0 || report.unknowns.length > 0;
}

// ── CLI report formatting ──────────────────────────────────────────────────

/** Format a human-readable text report. Requires picocolors for coloring. */
export function formatTextReport(
  report: AuditReport,
  governance: AuditOptions["governance"],
  vocabularyActive: boolean,
  pc: {
    bold: (s: string) => string;
    cyan: (s: string) => string;
    dim: (s: string) => string;
    red: (s: string) => string;
    yellow: (s: string) => string;
    green: (s: string) => string;
  },
): string {
  const lines: string[] = [];
  lines.push(pc.bold(pc.cyan(`tags:audit — scanned ${report.filesScanned} file(s)`)));
  lines.push(
    pc.dim(
      `vocabulary: ${vocabularyActive ? "active" : "inactive"}, governance: ${governance}`,
    ),
  );
  lines.push("");

  if (report.invalid.length > 0) {
    lines.push(pc.bold(pc.red(`✗ Invalid tag IDs (${report.invalid.length})`)));
    for (const { file, raw, reason } of report.invalid) {
      const note = reason === "not-a-list" ? pc.dim("  (`tags` must be a list)") : "";
      lines.push(`  ${pc.red("•")} ${file}  ${pc.yellow(JSON.stringify(raw))}${note}`);
    }
    lines.push(
      pc.dim("  Tag IDs must match ^[a-z0-9]+(?:-[a-z0-9]+)*$ — put display text in the vocabulary label."),
    );
    lines.push("");
  }

  if (report.unknowns.length > 0) {
    lines.push(pc.bold(pc.red(`✗ Unknown tags (${report.unknowns.length})`)));
    for (const { file, raw } of report.unknowns) {
      lines.push(`  ${pc.red("•")} ${file}  ${pc.yellow(raw)}`);
    }
    lines.push("");
  }

  if (report.nearDuplicates.length > 0) {
    lines.push(pc.bold(pc.yellow(`⚠ Near-duplicate tags (${report.nearDuplicates.length})`)));
    for (const pair of report.nearDuplicates) {
      const hint =
        pair.reason === "plural"
          ? "same singular"
          : `similarity ${(pair.score ?? 0).toFixed(2)}`;
      lines.push(`  ${pc.yellow("•")} ${pair.a} ↔ ${pair.b} ${pc.dim(`(${hint})`)}`);
    }
    lines.push("");
  }

  if (report.orphans.length > 0) {
    lines.push(pc.bold(pc.dim(`… Orphan vocabulary entries (${report.orphans.length})`)));
    for (const id of report.orphans) {
      lines.push(`  ${pc.dim("•")} ${id}`);
    }
    lines.push("");
  }

  if (
    report.invalid.length === 0 &&
    report.unknowns.length === 0 &&
    report.nearDuplicates.length === 0 &&
    report.orphans.length === 0
  ) {
    lines.push(pc.green("✓ No tag issues found"));
  }

  return lines.join("\n");
}
