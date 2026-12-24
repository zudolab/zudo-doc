// Content-directory sanity check (#4988).
//
// A project whose default-locale `docsDir` (or a configured locale `dir`) is
// missing or holds no `.md` / `.mdx` file still builds green with zero doc
// pages — a typo in `docsDir` is otherwise invisible. This check runs once per
// `zfb build` / `zfb dev` boot from the always-registered search-index
// plugin's `preBuild` (after doc-sources has generated its MDX) and only warns.

import { readdirSync, statSync } from "node:fs";
import { resolve } from "node:path";

const CONTENT_FILE = /\.mdx?$/i;

export interface ContentDirCheckOptions {
  projectRoot: string;
  docsDir: string;
  locales?: Record<string, { dir: string }>;
}

/** Whether `dir` holds at least one `.md` / `.mdx` file; stops at the first hit. */
export function hasContentFile(dir: string): boolean {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return false;
  }
  for (const entry of entries) {
    if (entry.isFile() && CONTENT_FILE.test(entry.name)) return true;
  }
  for (const entry of entries) {
    if (entry.isDirectory() && !entry.name.startsWith(".") && entry.name !== "node_modules") {
      if (hasContentFile(resolve(dir, entry.name))) return true;
    }
  }
  return false;
}

function isDirectory(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

/**
 * One warning line per configured content directory that is missing or has
 * no `.md` / `.mdx` files. An empty `docsDir` means "no default-locale docs"
 * and is not checked.
 */
export function findContentDirProblems(options: ContentDirCheckOptions): string[] {
  const targets: Array<{ label: string; dir: string }> = [];
  if (options.docsDir) targets.push({ label: "docsDir", dir: options.docsDir });
  for (const [code, locale] of Object.entries(options.locales ?? {})) {
    if (locale?.dir) targets.push({ label: `locales.${code}.dir`, dir: locale.dir });
  }

  const problems: string[] = [];
  for (const { label, dir } of targets) {
    const abs = resolve(options.projectRoot, dir);
    if (!isDirectory(abs)) {
      problems.push(
        `zudo-doc: ${label} "${dir}" does not exist — no pages will be built from it. Check the path in zfb.config.ts.`,
      );
    } else if (!hasContentFile(abs)) {
      problems.push(
        `zudo-doc: ${label} "${dir}" contains no .md or .mdx files — no pages will be built from it.`,
      );
    }
  }
  return problems;
}
