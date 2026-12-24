/** Shared argument parsing utilities for CLI and server entry points */

import { existsSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";

export interface LocaleEntry {
  key: string;
  dir: string;
}

/**
 * Resolve a relative content/locale path to an absolute, existing directory.
 *
 * When invoked via `pnpm --filter <pkg>`, process.cwd() is the package
 * directory, not the repo root. pnpm sets INIT_CWD to the directory where pnpm
 * was originally invoked — typically the repo root — so the canonical clean
 * form "src/content/docs" resolves correctly via INIT_CWD without any "../../"
 * prefix. CI (`build-history`) and `dev:history` both pass this clean form.
 *
 * Resolution order:
 *   1. Absolute path → use as-is
 *   2. Relative + INIT_CWD set + resolves to an existing directory → use that
 *   3. Relative → fall back to process.cwd()
 *
 * The resolved path MUST be an existing directory. A non-existent path is a
 * HARD error (exit 1), not a silent fallthrough: scanning a missing dir yields
 * zero history entries while the process still exits 0, hiding a misconfigured
 * `--content-dir` behind a green CI run (the silent-empty-history class behind
 * #1907 / #1913). Failing loud turns that into a visible CI failure.
 */
export function resolveContentPath(p: string): string {
  if (isAbsolute(p)) {
    if (!existsSync(p)) {
      console.error(`doc-history-server: content path "${p}" does not exist`);
      process.exit(1);
    }
    return p;
  }
  const initCwd = process.env["INIT_CWD"];
  if (initCwd) {
    const candidate = resolve(initCwd, p);
    if (existsSync(candidate)) return candidate;
    // INIT_CWD candidate didn't exist; fall through to process.cwd() resolution
    console.warn(
      `doc-history-server: INIT_CWD candidate "${candidate}" does not exist; falling back to process.cwd()`,
    );
  }
  const fallback = resolve(p);
  if (!existsSync(fallback)) {
    console.error(
      `doc-history-server: content path "${p}" did not resolve to an existing directory ` +
        `(tried INIT_CWD=${initCwd ? `"${initCwd}"` : "(unset)"}, cwd="${process.cwd()}"). ` +
        `Pass a repo-root-relative path (pnpm sets INIT_CWD) or an absolute path.`,
    );
    process.exit(1);
  }
  return fallback;
}

const COMMON_OPTIONS = `  --content-dir <dir>     Default-locale content directory (required)
  --locale <key:dir>      Additional locale content directory (repeatable)
  --max-entries <n>       Maximum history entries per document (default: 50)
  --exclude <glob>        Skip matching slugs (repeatable)
  -h, --help              Show this help message`;

export const SERVER_USAGE = `Usage: doc-history-server --content-dir <dir> [options]

Serves per-document git history over HTTP for local development.

Options:
${COMMON_OPTIONS}
  --port <n>              Port to listen on (default: 4322)
  --host <host>           Interface to bind (default: 127.0.0.1)
  --allow-lan-history     Required with a non-loopback --host`;

export const CLI_USAGE = `Usage: doc-history-generate --content-dir <dir> --out-dir <dir> [options]

Writes one git-history JSON file per document into --out-dir.

Options:
${COMMON_OPTIONS}
  --out-dir <dir>         Output directory for the JSON files (required)`;

/** Print `message` and the usage to stderr, then exit 1. */
function failWithUsage(message: string, usage: string): never {
  console.error(`${message}\n\n${usage}`);
  process.exit(1);
}

/** Safely get the next argument, or exit with an error if missing */
function requireNextArg(args: string[], index: number, flag: string): string {
  const value = args[index];
  if (value === undefined) {
    console.error(`Missing value for ${flag}`);
    process.exit(1);
  }
  return value;
}

/** Parse --locale value into { key, dir } — dir is resolved via resolveContentPath */
function parseLocaleArg(val: string): LocaleEntry {
  const colonIdx = val.indexOf(":");
  if (colonIdx === -1) {
    console.error(`Invalid --locale format: ${val} (expected key:dir)`);
    process.exit(1);
  }
  return {
    key: val.slice(0, colonIdx),
    dir: resolveContentPath(val.slice(colonIdx + 1)),
  };
}

export interface CommonArgs {
  contentDir: string;
  locales: LocaleEntry[];
  maxEntries: number;
  exclude: string[];
}

export interface ServerArgs extends CommonArgs {
  port: number;
  /** Network interface to bind. Defaults to "127.0.0.1" (localhost only). */
  host: string;
  /**
   * Whether the caller explicitly opted in to LAN exposure via --allow-lan-history.
   * Required when --host is a non-loopback address; the server refuses to bind
   * a non-loopback address without this flag, preventing accidental LAN exposure
   * of full git history (including unpublished content).
   */
  allowLan: boolean;
}

export interface CliArgs extends CommonArgs {
  outDir: string;
}

/** Parse shared flags (--content-dir, --locale, --max-entries, --exclude) */
export function parseCommonArgs(
  args: string[],
  extra: {
    onFlag: (flag: string, nextArg: () => string) => boolean;
    /** Printed for --help / -h (stdout, exit 0) and after usage errors (stderr, exit 1). */
    usage?: string;
  },
): CommonArgs {
  const usage = extra.usage ?? SERVER_USAGE;
  // Scanned first so `--help` wins over any other flag's validation.
  if (args.includes("--help") || args.includes("-h")) {
    console.log(usage);
    process.exit(0);
  }

  let contentDir = "";
  const locales: LocaleEntry[] = [];
  let maxEntries = 50;
  const exclude: string[] = [];

  for (let i = 0; i < args.length; i++) {
    const flag = args[i];
    if (flag === undefined) continue;
    const next = () => requireNextArg(args, ++i, flag);

    switch (flag) {
      case "--content-dir":
        contentDir = resolveContentPath(next());
        break;
      case "--locale":
        locales.push(parseLocaleArg(next()));
        break;
      case "--exclude":
        exclude.push(next());
        break;
      case "--max-entries": {
        const raw = next();
        const n = Number(raw);
        if (Number.isNaN(n) || n < 1) {
          console.error(`Invalid --max-entries value: ${raw}`);
          process.exit(1);
        }
        maxEntries = n;
        break;
      }
      default:
        if (flag === "--") break; // pnpm passes "--" as arg separator; skip it
        if (!extra.onFlag(flag, next)) {
          if (flag.startsWith("-")) {
            failWithUsage(`Unknown option: ${flag}`, usage);
          }
        }
    }
  }

  if (!contentDir) {
    failWithUsage("Missing required --content-dir option", usage);
  }

  return { contentDir, locales, maxEntries, exclude };
}

/**
 * Return true when `host` is a loopback address (IPv4 or IPv6).
 * Only loopback addresses are considered safe for localhost-only binding;
 * everything else requires --allow-lan-history.
 */
function isLoopback(host: string): boolean {
  return (
    host === "127.0.0.1" ||
    host === "::1" ||
    host === "localhost"
  );
}

/** Parse server-specific args */
export function parseServerArgs(args: string[]): ServerArgs {
  let port = 4322;
  // Bind to loopback by default; pass --host 0.0.0.0 AND --allow-lan-history
  // to expose on the LAN.  The zfb dev plugin proxies /doc-history/* server-
  // side, so localhost-only is sufficient for both `pnpm dev` and
  // `pnpm dev:network`.
  let host = "127.0.0.1";
  // --allow-lan-history is a separate explicit opt-in distinct from --host so
  // that copy-pasted `--host 0.0.0.0` snippets don't silently expose full git
  // history (including unpublished draft content) on the LAN.  The server will
  // refuse to bind a non-loopback host without this flag.
  let allowLan = false;
  const common = parseCommonArgs(args, {
    onFlag: (flag, next) => {
      if (flag === "--port") {
        const n = Number(next());
        if (Number.isNaN(n) || n < 1) {
          console.error(`Invalid --port value`);
          process.exit(1);
        }
        port = n;
        return true;
      }
      if (flag === "--host") {
        host = next();
        return true;
      }
      if (flag === "--allow-lan-history") {
        // Boolean flag — consumes no next argument.
        allowLan = true;
        return true;
      }
      return false;
    },
    usage: SERVER_USAGE,
  });

  // Safety gate: refuse non-loopback binding without explicit opt-in.
  // This prevents `--host 0.0.0.0` (commonly copy-pasted from zfb docs) from
  // silently broadcasting the full git history, including unpublished drafts,
  // to every device on the local network.
  if (!isLoopback(host) && !allowLan) {
    console.error(
      `doc-history-server: binding to "${host}" exposes full git history on the LAN, ` +
        `including unpublished content. Pass --allow-lan-history to confirm this is intentional.`,
    );
    process.exit(1);
  }

  return { ...common, port, host, allowLan };
}

/** Parse CLI-specific args */
export function parseCliArgs(args: string[]): CliArgs {
  let outDir = "";
  const common = parseCommonArgs(args, {
    onFlag: (flag, next) => {
      if (flag === "--out-dir") {
        outDir = next();
        return true;
      }
      return false;
    },
    usage: CLI_USAGE,
  });

  if (!outDir) {
    failWithUsage("Missing required --out-dir option", CLI_USAGE);
  }

  return { ...common, outDir };
}
