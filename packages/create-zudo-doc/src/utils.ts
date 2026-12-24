import { execSync, execFileSync, type ExecFileSyncOptions } from "child_process";
import fs from "fs-extra";
import path from "path";
import { resolveLocalePlan } from "./locale-plan.js";

// Project-name grammar (locked by F4 — S4 #2013):
// /^[a-z0-9][a-z0-9._-]*$/, max 214 chars, unscoped. Mirrors npm's
// unscoped-name rules + max path safety.
//
// This grammar covers the *package name* only — the value written to the
// generated package.json's `name`. The directory the project is written to is
// a separate concept (`UserChoices.destination`, see `splitDestination` below)
// and may be any path; only its final segment is checked against this grammar.
const PROJECT_NAME_RE = /^[a-z0-9][a-z0-9._-]*$/;
const PROJECT_NAME_MAX = 214;

/**
 * Validate a project name against the locked grammar.
 *
 * Returns `null` when valid; a human-readable error string when invalid.
 * Apply on every input path: CLI arg, interactive prompt, preset, and
 * programmatic API.
 */
export function validateProjectName(name: string): string | null {
  if (!name || name.length === 0) {
    return "Project name is required";
  }
  if (name.length > PROJECT_NAME_MAX) {
    return `Project name must be ${PROJECT_NAME_MAX} characters or fewer`;
  }
  if (!PROJECT_NAME_RE.test(name)) {
    return (
      "Project name must start with a lowercase letter or digit and contain " +
      "only lowercase letters, digits, dots, underscores, and hyphens"
    );
  }
  return null;
}

/** Trailing path separators, platform-aware (Windows accepts both). */
const TRAILING_SEPARATORS = path.sep === "\\" ? /[\\/]+$/ : /\/+$/;

export type DestinationPath =
  | { ok: true; destination: string; finalSegment: string }
  | { ok: false; error: string };

export type DestinationSplit =
  | { ok: true; destination: string; projectName: string }
  | { ok: false; error: string };

/**
 * Normalize a destination path and expose its final segment.
 *
 * Upward traversal (`../ref-doc`) is **allowed** — `..` is simply a relative
 * way to name a directory outside the cwd, and absolute destinations are
 * accepted too, so rejecting it would be inconsistent. `.`, `..`, and a
 * filesystem root are rejected because they name no final segment.
 *
 * `path.resolve()` is deliberately NOT applied before extracting the segment:
 * resolving `"."` first would turn the *current* directory's basename into an
 * apparently valid project name and scaffold into the cwd.
 */
export function normalizeDestination(raw: string): DestinationPath {
  const given = raw.trim();
  if (given === "") {
    return { ok: false, error: "Destination path is required" };
  }

  // `sub/ref-doc/` and `sub/ref-doc` name the same directory; keep the rest of
  // the string as the user typed it so messages and `cd` output echo it back.
  const destination = given.replace(TRAILING_SEPARATORS, "") || given;
  const finalSegment = path.basename(path.normalize(destination));

  if (finalSegment === "" || finalSegment === "." || finalSegment === "..") {
    return {
      ok: false,
      error:
        `Destination "${given}" has no final path segment to name the project. ` +
        `Pass a destination whose last segment names the project, e.g. "sub/my-docs"`,
    };
  }

  return { ok: true, destination, finalSegment };
}

/**
 * Split a CLI destination argument into the directory to scaffold into and the
 * package name written to the generated `package.json`.
 *
 * The final path segment becomes the project name and goes through the
 * unchanged `validateProjectName`; everything before it is just a directory
 * path and is deliberately not validated as a package name. Callers that
 * supply the name separately (`--name`) use `normalizeDestination` instead, so
 * a directory segment that is not a legal package name stays acceptable.
 */
export function splitDestination(raw: string): DestinationSplit {
  const normalized = normalizeDestination(raw);
  if (!normalized.ok) return normalized;

  const nameError = validateProjectName(normalized.finalSegment);
  if (nameError) {
    return {
      ok: false,
      error:
        `Invalid project name "${normalized.finalSegment}" — the last segment of ` +
        `destination "${raw.trim()}" is used as the package name. ${nameError}`,
    };
  }

  return {
    ok: true,
    destination: normalized.destination,
    projectName: normalized.finalSegment,
  };
}

/** The two destination-bearing fields every target-dir consumer needs. */
export interface DestinationChoices {
  projectName: string;
  /**
   * Directory to scaffold into, as given on the CLI. Absent on the
   * programmatic/preset paths, where the project name is also the directory.
   */
  destination?: string;
}

/** The destination as the user expressed it — for messages and `cd` output. */
export function destinationLabel(choices: DestinationChoices): string {
  // `||`, not `??`: an empty destination is as absent as an undefined one, and
  // letting `""` through would resolve the target directory to the cwd and
  // scaffold on top of it.
  return choices.destination || choices.projectName;
}

/**
 * The single source of truth for the absolute directory a scaffold is written
 * to. Every caller that needs it (scaffold.ts, api.ts, index.ts) must use this
 * rather than re-deriving it — that is how the three sites used to drift.
 */
export function resolveTargetDir(choices: DestinationChoices): string {
  return path.resolve(process.cwd(), destinationLabel(choices));
}

const INSTALL_COMMANDS: Record<string, string> = {
  pnpm: "pnpm install",
  npm: "npm install",
  yarn: "yarn",
  bun: "bun install",
};

/** The command that installs dependencies under `pm` (as run and as printed). */
export function installCommand(pm: string): string {
  return INSTALL_COMMANDS[pm] || "npm install";
}

export function installDependencies(dir: string, pm: string): void {
  // Pipe (not inherit) so the package manager's output does not garble the
  // spinner; a failure's stderr stays on the thrown error for formatExecError().
  execSync(installCommand(pm), { cwd: dir, stdio: "pipe" });
}

/**
 * Turn a failed child-process error into something a user can act on: the
 * last `maxLines` lines of its stderr (falling back to stdout, then the error
 * message) — the package manager's own diagnosis usually sits at the end.
 */
export function formatExecError(err: unknown, maxLines = 20): string {
  const e = err as { stderr?: unknown; stdout?: unknown; message?: unknown };
  const asText = (v: unknown) =>
    typeof v === "string" ? v : Buffer.isBuffer(v) ? v.toString("utf-8") : "";
  const output = asText(e?.stderr).trim() || asText(e?.stdout).trim();
  if (output) {
    const lines = output.split(/\r?\n/);
    const tail = lines.slice(-maxLines).join("\n");
    return lines.length > maxLines
      ? `… (last ${maxLines} of ${lines.length} lines)\n${tail}`
      : tail;
  }
  return typeof e?.message === "string" ? e.message : String(err);
}

export type GitInitResult =
  | { status: "ok" }
  | { status: "skipped-existing-repo" }
  | { status: "skipped-no-git" }
  | { status: "failed"; message: string };

/**
 * Initialize a git repository in `dir` and create an initial commit.
 *
 * Why: zudo-doc's doc-history feature reads `git log` for each page's
 * Created/Updated/Author block. A scaffolded project with no git repo renders
 * empty history — and on older `@takazudo/zudo-doc-history-server` it crashed
 * `pnpm dev` outright (the preBuild hook ran `git rev-parse` and threw).
 * Initializing git here makes the feature work out of the box.
 *
 * Safe by construction:
 * - `skipped-no-git` when git is not installed;
 * - `skipped-existing-repo` when `dir` is already inside a git work tree (e.g.
 *   scaffolding into an existing monorepo) — never nest repositories;
 * - the initial commit only falls back to a neutral identity when the user has
 *   none configured, so a normal user's commit keeps their own identity.
 */
export function initGitRepo(dir: string): GitInitResult {
  // Is git available at all?
  try {
    execFileSync("git", ["--version"], { stdio: "ignore" });
  } catch {
    return { status: "skipped-no-git" };
  }

  // Already inside a git work tree? Don't create a nested repository.
  try {
    const inside = execFileSync("git", ["rev-parse", "--is-inside-work-tree"], {
      cwd: dir,
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (inside === "true") return { status: "skipped-existing-repo" };
  } catch {
    // git exits non-zero when `dir` is not inside a repo — the expected case.
  }

  const COMMIT_MESSAGE = "Initial commit from create-zudo-doc";
  try {
    const quiet: ExecFileSyncOptions = { cwd: dir, stdio: ["ignore", "ignore", "pipe"] };
    execFileSync("git", ["init", "-q"], quiet);
    execFileSync("git", ["add", "-A"], quiet);
    try {
      execFileSync("git", ["commit", "-q", "-m", COMMIT_MESSAGE], {
        cwd: dir,
        stdio: "ignore",
      });
    } catch {
      // No git identity configured on this machine — retry with a neutral
      // fallback so the initial commit still succeeds. Users with a configured
      // identity never reach this branch (their identity is used above).
      execFileSync(
        "git",
        [
          "-c",
          "user.name=create-zudo-doc",
          "-c",
          "user.email=create-zudo-doc@users.noreply.github.com",
          "commit",
          "-q",
          "-m",
          COMMIT_MESSAGE,
        ],
        quiet,
      );
    }
    return { status: "ok" };
  } catch (err) {
    return { status: "failed", message: formatExecError(err, 5) };
  }
}

/**
 * Whether an ANCESTOR of `dir` (walking up from `dir`'s parent, not `dir`
 * itself — `dir` is the fresh project root and never has one yet) already
 * has a `pnpm-workspace.yaml`. Mirrors `initGitRepo`'s "never nest"
 * precedent above: pnpm resolves the nearest `pnpm-workspace.yaml` upward
 * from cwd as the workspace root, so writing a new one inside an existing
 * pnpm monorepo (e.g. scaffolding into `apps/docs/` under a parent
 * workspace) would carve the generated project out of that parent
 * workspace's install/lockfile instead of joining it (codex-review finding,
 * #2923).
 */
export function hasAncestorPnpmWorkspace(dir: string): boolean {
  let current = path.dirname(path.resolve(dir));
  while (true) {
    if (fs.existsSync(path.join(current, "pnpm-workspace.yaml"))) return true;
    const parent = path.dirname(current);
    if (parent === current) return false; // reached the filesystem root
    current = parent;
  }
}

export function capitalize(str: string): string {
  return str.replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Get a short uppercase label for a language code (e.g. "en" → "EN", "zh-cn" → "ZH-CN"). */
export function getLangLabel(langCode: string): string {
  return langCode.toUpperCase();
}

/**
 * Build the command that runs a package.json script under `pm`.
 *
 * npm and bun BOTH require the `run` verb — `bun build` invokes Bun's bundler,
 * NOT the package.json `build` script (a real footgun), so bun must emit
 * `bun run build`. pnpm and yarn accept the bare script name (`pnpm build`).
 * The single source of truth for this rule across claude-md-gen.ts and
 * scaffold.ts.
 */
export function pmRunCommand(
  pm: "pnpm" | "npm" | "yarn" | "bun",
  script: string,
): string {
  return pm === "npm" || pm === "bun"
    ? `${pm} run ${script}`
    : `${pm} ${script}`;
}

/**
 * Build the package-manager-correct command that runs a locally installed
 * binary (e.g. `pnpm exec cf`, `npx cf`, `yarn cf`, `bunx cf`).
 */
export function pmExecCommand(
  pm: "pnpm" | "npm" | "yarn" | "bun",
  bin: string,
): string {
  if (pm === "pnpm") return `pnpm exec ${bin}`;
  if (pm === "npm") return `npx ${bin}`;
  if (pm === "bun") return `bunx ${bin}`;
  return `yarn ${bin}`;
}

/**
 * Determine the first additional locale code for legacy callers.
 *
 * @deprecated Internal emitters now consume the complete LocalePlan. Keep
 * this compatibility export for existing package consumers that still need
 * the former single-additional-locale helper.
 */
export function getSecondaryLang(defaultLang: string): string {
  return resolveLocalePlan({ defaultLang, i18n: true }).additionalLangs[0]!;
}

/** Apply a list of regex replacements to a file (if it exists). */
export async function patchFile(
  filePath: string,
  replacements: [RegExp, string][],
): Promise<void> {
  if (!(await fs.pathExists(filePath))) return;
  let content = await fs.readFile(filePath, "utf-8");
  for (const [pattern, replacement] of replacements) {
    content = content.replace(pattern, replacement);
  }
  await fs.writeFile(filePath, content);
}
