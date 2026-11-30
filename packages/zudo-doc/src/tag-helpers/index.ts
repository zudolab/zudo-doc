// tag-helpers — the shared tag identity/presentation contract (#4852).
//
// A tag has two independent faces:
//
//   - its ID: a stable, URL-compatible machine identifier. Frontmatter `tags`
//     reference IDs; aggregation, membership, filtering, dedup, component keys
//     and the tag-page URL segment all use the ID.
//   - its label: presentation text resolved per locale from the vocabulary
//     (`locales[locale].label` → `label`), or the ID itself for a valid ID the
//     vocabulary does not register. Labels never take part in identity.
//
// Vocabulary availability (`tagVocabulary`) and membership enforcement
// (`tagGovernance`) are independent: governance "off" still resolves labels,
// translations and groups when the vocabulary is enabled.
//
// Pure functions — no node builtins, no host alias imports. Safe for the
// config eval graph, route modules and client code alike.

import type {
  TagVocabularyEntry,
  TagVocabularyLocaleEntry,
} from "../route-context-payload/types.js";
import type { TagGovernanceMode } from "../settings.js";

export type { TagVocabularyEntry, TagVocabularyLocaleEntry, TagGovernanceMode };

// ---------------------------------------------------------------------------
// ID grammar
// ---------------------------------------------------------------------------

/**
 * The tag ID grammar: nonempty lowercase ASCII words joined by single hyphens.
 * IDs are used verbatim as URL path segments, so nothing outside this set may
 * appear — no colons, dots, slashes, spaces, uppercase or percent-encoding.
 */
export const TAG_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Human-readable description of {@link TAG_ID_PATTERN} for error messages. */
export const TAG_ID_RULE =
  "ASCII a-z and 0-9, optionally joined by single hyphens (^[a-z0-9]+(?:-[a-z0-9]+)*$)";

/** True when `value` is a string matching {@link TAG_ID_PATTERN}. */
export function isValidTagId(value: unknown): value is string {
  return typeof value === "string" && TAG_ID_PATTERN.test(value);
}

/** Error message for an invalid tag ID. `where` names the offending source. */
export function invalidTagIdMessage(value: unknown, where?: string): string {
  const shown = typeof value === "string" ? JSON.stringify(value) : String(value);
  return `Invalid tag ID ${shown}${where ? ` in ${where}` : ""}: tag IDs must be ${TAG_ID_RULE}. Put display text in the tag vocabulary's \`label\` instead.`;
}

/** Error message for a valid ID that strict governance rejects. */
export function unregisteredTagIdMessage(id: string, where?: string): string {
  return `Unknown tag ID "${id}"${where ? ` in ${where}` : ""}: tagGovernance is "strict" and the tag vocabulary does not register it. Add a vocabulary entry or use a registered ID.`;
}

/** Throw when `value` is not a valid tag ID. Never normalizes the input. */
export function assertValidTagId(value: unknown, where?: string): asserts value is string {
  if (!isValidTagId(value)) throw new Error(invalidTagIdMessage(value, where));
}

// ---------------------------------------------------------------------------
// Vocabulary validation
// ---------------------------------------------------------------------------

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

const ENTRY_KEYS = new Set(["id", "label", "description", "group", "locales"]);

function isNonBlankString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/**
 * Collect every structural problem in a tag vocabulary. Returns an empty array
 * when the vocabulary is valid. Checks:
 *
 * - the vocabulary is an array of plain objects;
 * - every `id` matches the ID grammar and is unique;
 * - `label` is a nonblank string;
 * - `description` / `group` are strings when present (`group` nonblank);
 * - `locales` is a plain object of plain objects whose `label` (when present)
 *   is nonblank and whose `description` (when present) is a string.
 *
 * Labels need not be unique; identical labels on different IDs stay distinct.
 */
export function tagVocabularyProblems(vocabulary: unknown): string[] {
  if (!Array.isArray(vocabulary)) {
    return ["the tag vocabulary must be an array of entries"];
  }
  const problems: string[] = [];
  const seen = new Set<string>();
  vocabulary.forEach((entry: unknown, index) => {
    const at = `tag vocabulary entry #${index}`;
    if (!isPlainObject(entry)) {
      problems.push(`${at} must be an object`);
      return;
    }
    const id = entry.id;
    const where = isValidTagId(id) ? `tag vocabulary entry "${id}"` : at;
    if (!isValidTagId(id)) {
      problems.push(invalidTagIdMessage(id, at));
    } else if (seen.has(id)) {
      problems.push(`Duplicate tag ID "${id}" in the tag vocabulary: IDs must be unique`);
    } else {
      seen.add(id);
    }
    for (const key of Object.keys(entry)) {
      if (!ENTRY_KEYS.has(key)) {
        problems.push(`${where} has unknown key "${key}" (allowed: ${[...ENTRY_KEYS].join(", ")})`);
      }
    }
    if (!isNonBlankString(entry.label)) {
      problems.push(`${where} must have a nonblank string \`label\``);
    }
    if (entry.description !== undefined && typeof entry.description !== "string") {
      problems.push(`${where} has a non-string \`description\``);
    }
    if (entry.group !== undefined && !isNonBlankString(entry.group)) {
      problems.push(`${where} has a blank or non-string \`group\``);
    }
    if (entry.locales !== undefined) {
      if (!isPlainObject(entry.locales)) {
        problems.push(`${where} has a \`locales\` value that is not an object`);
      } else {
        for (const [locale, override] of Object.entries(entry.locales)) {
          const lat = `${where} locales.${locale}`;
          if (!isPlainObject(override)) {
            problems.push(`${lat} must be an object`);
            continue;
          }
          if (override.label !== undefined && !isNonBlankString(override.label)) {
            problems.push(`${lat}.label must be a nonblank string when supplied`);
          }
          if (override.description !== undefined && typeof override.description !== "string") {
            problems.push(`${lat}.description must be a string when supplied`);
          }
          for (const key of Object.keys(override)) {
            if (key !== "label" && key !== "description") {
              problems.push(`${lat} has unknown key "${key}" (allowed: label, description)`);
            }
          }
        }
      }
    }
  });
  return problems;
}

/** Throw a single error listing every problem in an invalid tag vocabulary. */
export function assertValidTagVocabulary(
  vocabulary: unknown,
): asserts vocabulary is readonly TagVocabularyEntry[] {
  const problems = tagVocabularyProblems(vocabulary);
  if (problems.length > 0) {
    throw new Error(`Invalid tag vocabulary:\n  - ${problems.join("\n  - ")}`);
  }
}

// ---------------------------------------------------------------------------
// Resolver
// ---------------------------------------------------------------------------

/** Result of resolving a frontmatter tag ID. */
export interface ResolvedTag {
  /** The tag ID, unchanged (IDs are never rewritten). */
  canonical: string;
  /** True when the vocabulary is enabled and registers this ID. */
  known: boolean;
}

/** Presentation view of one tag: identity, resolved label and target href. */
export interface TagView {
  /** Stable tag ID — identity, component key and URL segment. */
  id: string;
  /** Resolved display label for the requested locale. */
  label: string;
  /** Base-prefixed href of the tag detail page. */
  href: string;
}

/** Options for {@link createTagResolver}. */
export interface TagResolverOptions {
  /**
   * The vocabulary entries, or `false` / `undefined` when vocabulary metadata
   * is disabled (`tagVocabulary: false`). An enabled empty array is an active,
   * empty vocabulary.
   */
  vocabulary: readonly TagVocabularyEntry[] | false | undefined;
  /** Governance mode. Only controls membership, never metadata availability. */
  governance?: TagGovernanceMode;
}

/** A vocabulary-bound tag resolver. */
export interface TagResolver {
  /** True when vocabulary metadata is enabled. */
  readonly vocabularyEnabled: boolean;
  /** The governance mode the resolver was built with (default `"off"`). */
  readonly governance: TagGovernanceMode;
  /** The registered entry for an ID, or `undefined`. */
  entry(id: string): TagVocabularyEntry | undefined;
  /**
   * Validate an ID and report whether it is registered. Throws on an invalid
   * ID in every mode, and on an unregistered ID under `"strict"` governance
   * with an enabled vocabulary (an enabled empty vocabulary admits nothing).
   */
  resolve(id: string, where?: string): ResolvedTag;
  /**
   * Validate and de-duplicate a page's tag list, preserving authored order.
   * Throws on an invalid ID — invalid IDs never reach routes or links.
   */
  resolvePageTags(ids: readonly string[], where?: string): string[];
  /** Locale label: `locales[locale].label` → `label` → the ID itself. */
  label(id: string, locale?: string): string;
  /** Locale description: `locales[locale].description` → `description`. */
  description(id: string, locale?: string): string | undefined;
  /** Explicit `group` metadata, or `undefined`. Never parsed from the ID. */
  group(id: string): string | undefined;
  /** Registered entries in declaration order (empty when disabled). */
  entries(): readonly TagVocabularyEntry[];
}

/**
 * Build a tag resolver from a vocabulary. The vocabulary is validated up front
 * (invalid shapes, IDs, blank labels and duplicate IDs throw).
 */
export function createTagResolver(options: TagResolverOptions): TagResolver {
  const governance = options.governance ?? "off";
  const vocabularyEnabled = Array.isArray(options.vocabulary);
  const list: readonly TagVocabularyEntry[] = vocabularyEnabled
    ? (options.vocabulary as readonly TagVocabularyEntry[])
    : [];
  if (vocabularyEnabled) assertValidTagVocabulary(list);
  const byId = new Map<string, TagVocabularyEntry>();
  for (const entry of list) byId.set(entry.id, entry);

  function localeOverride(
    id: string,
    locale: string | undefined,
  ): TagVocabularyLocaleEntry | undefined {
    if (locale === undefined) return undefined;
    return byId.get(id)?.locales?.[locale];
  }

  function resolve(id: string, where?: string): ResolvedTag {
    assertValidTagId(id, where);
    const known = byId.has(id);
    if (!known && governance === "strict" && vocabularyEnabled) {
      throw new Error(unregisteredTagIdMessage(id, where));
    }
    return { canonical: id, known };
  }

  return {
    vocabularyEnabled,
    governance,
    entry: (id) => byId.get(id),
    resolve,
    resolvePageTags(ids, where) {
      const out: string[] = [];
      const seen = new Set<string>();
      for (const id of ids) {
        resolve(id, where);
        if (seen.has(id)) continue;
        seen.add(id);
        out.push(id);
      }
      return out;
    },
    label(id, locale) {
      return localeOverride(id, locale)?.label ?? byId.get(id)?.label ?? id;
    },
    description(id, locale) {
      return localeOverride(id, locale)?.description ?? byId.get(id)?.description;
    },
    group: (id) => byId.get(id)?.group,
    entries: () => list,
  };
}

// ---------------------------------------------------------------------------
// URLs and ordering
// ---------------------------------------------------------------------------

/**
 * Unbased path of a tag detail page: `/docs/tags/<id>` for the default locale,
 * `/<locale>/docs/tags/<id>` otherwise. The ID is the URL segment verbatim —
 * the grammar guarantees it needs no encoding. Callers apply `withBase`.
 */
export function tagPagePath(id: string, locale: string, defaultLocale: string): string {
  assertValidTagId(id);
  return locale === defaultLocale ? `/docs/tags/${id}` : `/${locale}/docs/tags/${id}`;
}

/** Unbased path of the "All tags" index page for a locale. */
export function tagIndexPath(locale: string, defaultLocale: string): string {
  return locale === defaultLocale ? "/docs/tags" : `/${locale}/docs/tags`;
}

/**
 * Comparator for tag indexes: localized label (page-locale collation), then ID
 * as a stable tie-breaker so identical labels never reorder between builds.
 */
export function compareTagViews(locale: string) {
  return (a: { id: string; label: string }, b: { id: string; label: string }): number =>
    a.label.localeCompare(b.label, locale) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

// ---------------------------------------------------------------------------
// Functional helpers (thin wrappers over the resolver)
// ---------------------------------------------------------------------------

/**
 * Resolve one tag ID against a vocabulary. Throws on an invalid ID in every
 * governance mode (and on an unregistered ID under strict governance). `known` reflects vocabulary registration whenever the
 * vocabulary is enabled — governance does not hide metadata.
 */
export function resolveTag(
  raw: string,
  tagVocabulary: readonly TagVocabularyEntry[] | false | undefined,
  tagGovernance?: TagGovernanceMode,
): ResolvedTag {
  return createTagResolver({ vocabulary: tagVocabulary, governance: tagGovernance }).resolve(raw);
}

/** Validate and de-duplicate a page's tag IDs, preserving authored order. */
export function resolvePageTags(
  rawTags: readonly string[],
  tagVocabulary: readonly TagVocabularyEntry[] | false | undefined,
  tagGovernance?: TagGovernanceMode,
): string[] {
  return createTagResolver({ vocabulary: tagVocabulary, governance: tagGovernance }).resolvePageTags(
    rawTags,
  );
}
