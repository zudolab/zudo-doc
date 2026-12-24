import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import { spawnSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import fs from "fs-extra";
import {
  findArgError,
  layerAdditionalLangs,
  parseArgs,
  printHelp,
  readPackageVersion,
  validateArgs,
  type CliArgs,
} from "../cli.js";
import { FEATURES } from "../constants.js";

describe("parseArgs", () => {
  // #4023 — the positional argument is the destination (may be a path); the
  // --name flag is a separate bare package name.
  describe("destination and project name", () => {
    it("reads the positional arg as the destination, not the name", () => {
      const result = parseArgs(["my-docs"]);
      expect(result.destination).toBe("my-docs");
      expect(result.name).toBeUndefined();
    });

    it("keeps a path destination intact", () => {
      expect(parseArgs(["sub/ref-doc"]).destination).toBe("sub/ref-doc");
    });

    it("from --name flag", () => {
      const result = parseArgs(["--name", "my-docs"]);
      expect(result.name).toBe("my-docs");
      expect(result.destination).toBeUndefined();
    });

    it("keeps both when the positional and --name are combined", () => {
      const result = parseArgs(["sub/ref-doc", "--name", "custom-name"]);
      expect(result.destination).toBe("sub/ref-doc");
      expect(result.name).toBe("custom-name");
    });

    it("undefined when not provided", () => {
      expect(parseArgs([]).name).toBeUndefined();
      expect(parseArgs([]).destination).toBeUndefined();
    });
  });

  describe("string flags", () => {
    it("--lang", () => {
      expect(parseArgs(["--lang", "ja"]).lang).toBe("ja");
    });

    it("--color-scheme-mode", () => {
      expect(parseArgs(["--color-scheme-mode", "single"]).colorSchemeMode).toBe("single");
    });

    it("--scheme", () => {
      expect(parseArgs(["--scheme", "Default Dark"]).scheme).toBe("Default Dark");
    });

    it("--light-scheme", () => {
      expect(parseArgs(["--light-scheme", "Default Light"]).lightScheme).toBe("Default Light");
    });

    it("--dark-scheme", () => {
      expect(parseArgs(["--dark-scheme", "Default Dark"]).darkScheme).toBe("Default Dark");
    });

    it("--default-mode", () => {
      expect(parseArgs(["--default-mode", "light"]).defaultMode).toBe("light");
    });

    it("--pm", () => {
      expect(parseArgs(["--pm", "npm"]).pm).toBe("npm");
    });

    it("--theme-pack", () => {
      expect(parseArgs(["--theme-pack", "foundry"]).themePack).toBe("foundry");
    });

    it("--theme-pack undefined when not provided", () => {
      expect(parseArgs([]).themePack).toBeUndefined();
    });

    it("--changelog-packages parses, trims, and drops empty entries", () => {
      expect(
        parseArgs(["--changelog-packages", " core, ,cli,, "]).changelogPackages,
      ).toEqual(["core", "cli"]);
    });

    it("--mcp-deploy", () => {
      expect(parseArgs(["--mcp-deploy", "cloudflare"]).mcpDeploy).toBe("cloudflare");
    });

    it("--additional-langs parses once and preserves empty entries", () => {
      expect(
        parseArgs(["--additional-langs", " JA ,de-DE,"]).additionalLangs,
      ).toEqual([" JA ", "de-DE", ""]);
      expect(parseArgs([]).additionalLangs).toBeUndefined();
    });
  });

  describe("boolean feature flags — enabled", () => {
    // Derive from FEATURES constant so new features are auto-covered
    const featureFlags: [string, keyof CliArgs][] = FEATURES.map((f) => [
      f.cliFlag,
      f.value as keyof CliArgs,
    ]);

    it.each(featureFlags)(
      "--%s sets %s to true",
      (flag, prop) => {
        const result = parseArgs([`--${flag}`]);
        expect(result[prop]).toBe(true);
      },
    );

    it.each(featureFlags)(
      "--no-%s sets %s to false",
      (flag, prop) => {
        const result = parseArgs([`--no-${flag}`]);
        expect(result[prop]).toBe(false);
      },
    );
  });

  describe("omitted flags are undefined", () => {
    it("all feature flags undefined when not passed", () => {
      const result = parseArgs([]);
      for (const f of FEATURES) {
        expect(
          result[f.value as keyof CliArgs],
          `${f.value} should be undefined when not passed`,
        ).toBeUndefined();
      }
    });
  });

  describe("respect-system-preference", () => {
    it("--respect-system-preference sets true", () => {
      expect(parseArgs(["--respect-system-preference"]).respectSystemPreference).toBe(true);
    });

    it("--no-respect-system-preference sets false", () => {
      expect(parseArgs(["--no-respect-system-preference"]).respectSystemPreference).toBe(false);
    });
  });

  describe("git flag", () => {
    it("--git sets git true", () => {
      expect(parseArgs(["--git"]).git).toBe(true);
    });

    it("--no-git sets git false", () => {
      expect(parseArgs(["--no-git"]).git).toBe(false);
    });

    it("git is undefined when not passed (index.ts defaults it on)", () => {
      expect(parseArgs([]).git).toBeUndefined();
    });
  });

  describe("shorthand aliases", () => {
    it("-y sets yes", () => {
      expect(parseArgs(["-y"]).yes).toBe(true);
    });

    it("-h sets help", () => {
      expect(parseArgs(["-h"]).help).toBe(true);
    });

    it("-v / --version set version", () => {
      expect(parseArgs(["-v"]).version).toBe(true);
      expect(parseArgs(["--version"]).version).toBe(true);
    });
  });

  // #4988 — booleans are declared to minimist, so they never swallow the
  // destination that follows them.
  describe("booleans do not consume the next token", () => {
    it.each([
      [["--yes", "my-docs"]],
      [["-y", "my-docs"]],
      [["--search", "my-docs"]],
      [["--install", "my-docs"]],
    ])("%j keeps my-docs as the destination", (argv) => {
      const args = parseArgs(argv);
      expect(args.destination).toBe("my-docs");
      expect(args.argError).toBeUndefined();
    });
  });

  describe("combined command", () => {
    it("parses a full command correctly", () => {
      const result = parseArgs([
        "my-docs",
        "--lang", "ja",
        "--color-scheme-mode", "single",
        "--scheme", "Default Dark",
        "--search",
        "--no-i18n",
        "--sidebar-toggle",
        "--no-doc-history",
        "--pm", "pnpm",
        "--yes",
      ]);
      expect(result.destination).toBe("my-docs");
      expect(result.lang).toBe("ja");
      expect(result.colorSchemeMode).toBe("single");
      expect(result.scheme).toBe("Default Dark");
      expect(result.search).toBe(true);
      expect(result.i18n).toBe(false);
      expect(result.sidebarToggle).toBe(true);
      expect(result.docHistory).toBe(false);
      expect(result.pm).toBe("pnpm");
      expect(result.yes).toBe(true);
    });
  });
});

describe("validateArgs — additional locales", () => {
  it("lets the CLI list replace the preset list", () => {
    expect(layerAdditionalLangs(["ja", "de"], ["fr", "ko"])).toEqual([
      "fr",
      "ko",
    ]);
    expect(layerAdditionalLangs(["ja"], undefined)).toEqual(["ja"]);
  });

  it("accepts and normalizes through the canonical locale contract", () => {
    expect(
      validateArgs({ lang: "en", additionalLangs: [" JA ", "de"] }),
    ).toBeNull();
  });

  it("rejects explicit-empty, duplicate, primary, and unsafe lists", () => {
    expect(validateArgs({ additionalLangs: [] })).toMatch(/additionalLangs/);
    expect(validateArgs({ additionalLangs: ["ja", "JA"] })).toMatch(
      /Duplicate/,
    );
    expect(validateArgs({ lang: "ja", additionalLangs: ["JA"] })).toMatch(
      /defaultLang/,
    );
    expect(validateArgs({ additionalLangs: ["../ja"] })).toMatch(
      /additionalLangs\[0\]/,
    );
  });
});

describe("validateArgs — changelog packages", () => {
  it("accepts valid slugs, including a numeric slug", () => {
    expect(
      validateArgs({ changelogPackages: ["core", "cli-tool", "123"] }),
    ).toBeNull();
  });

  it("rejects an invalid slug", () => {
    expect(validateArgs({ changelogPackages: ["core_lib"] })).toMatch(
      /Invalid changelog package slug "core_lib"/,
    );
  });

  it("rejects duplicate slugs", () => {
    expect(validateArgs({ changelogPackages: ["core", "core"] })).toMatch(
      /Duplicate changelog package "core"/,
    );
  });

  it("rejects an empty list", () => {
    expect(validateArgs({ changelogPackages: [] })).toMatch(
      /must contain at least one package/,
    );
  });
});

describe("--content-signals", () => {
  it("keeps the raw value for validation", () => {
    expect(
      parseArgs(["my-docs", "--content-signals", "search=yes,ai-input=yes,ai-train=no"]).contentSignals,
    ).toBe("search=yes,ai-input=yes,ai-train=no");
    expect(parseArgs(["my-docs"]).contentSignals).toBeUndefined();
  });

  it("accepts a valid list and rejects an invalid one", () => {
    expect(validateArgs({ contentSignals: "search=yes,ai-train=no" })).toBeNull();
    expect(validateArgs({ contentSignals: "ai-train=maybe" })).toMatch(
      /Invalid --content-signals entry "ai-train=maybe"/,
    );
  });

  it("rejects an unquoted list the shell split after a comma", () => {
    const args = parseArgs(["my-docs", "--content-signals", "search=yes,", "ai-train=no"]);
    expect(validateArgs(args)).toMatch(/"search=yes," has an empty entry/);
  });

  it("is listed in the help text", () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    try {
      printHelp();
      expect(log.mock.calls.flat().join("\n")).toContain("--content-signals <list>");
    } finally {
      log.mockRestore();
    }
  });
});

describe("validateArgs — agent export and MCP", () => {
  it("accepts MCP with omitted export and deployment target", () => {
    expect(validateArgs({ mcp: true })).toBeNull();
  });

  it("rejects MCP with an explicitly disabled agent export", () => {
    expect(validateArgs({ mcp: true, agentExport: false })).toBe(
      "MCP requires agentExport: true. Remove the explicit agent export disable or disable MCP.",
    );
  });

  it("rejects unsupported deployment targets even when MCP is disabled", () => {
    expect(validateArgs({ mcp: false, mcpDeploy: "netlify" })).toBe(
      "Unsupported mcpDeploy value. Supported value: cloudflare.",
    );
  });

  it("rejects a deployment target without MCP", () => {
    expect(validateArgs({ mcpDeploy: "cloudflare" })).toBe(
      "mcpDeploy requires mcp: true. Enable MCP or remove mcpDeploy.",
    );
  });

  it("defers a target relationship when a preset may enable MCP", () => {
    expect(validateArgs({ preset: "preset.json", mcpDeploy: "cloudflare" })).toBeNull();
  });
});

// F4 (S4 #2013) — project-name validation on CLI arg path
describe("validateArgs — project-name validation (F4 #2013)", () => {
  it("accepts a valid lowercase kebab name", () => {
    expect(validateArgs({ name: "my-docs" })).toBeNull();
  });

  it("accepts a name starting with a digit", () => {
    expect(validateArgs({ name: "1my-docs" })).toBeNull();
  });

  it("accepts a name with dots and underscores", () => {
    expect(validateArgs({ name: "my.docs_v2" })).toBeNull();
  });

  it("rejects a name with uppercase letters", () => {
    expect(validateArgs({ name: "My-Docs" })).toMatch(/lowercase/);
  });

  it("rejects a name with spaces", () => {
    expect(validateArgs({ name: "my docs" })).toMatch(/lowercase/);
  });

  it("rejects a name starting with a dot", () => {
    expect(validateArgs({ name: ".my-docs" })).toMatch(/lowercase/);
  });

  it("rejects a name starting with a hyphen", () => {
    expect(validateArgs({ name: "-my-docs" })).toMatch(/lowercase/);
  });

  it("rejects a name with a slash (path-like)", () => {
    expect(validateArgs({ name: "my/docs" })).toMatch(/lowercase/);
  });

  it("rejects a name longer than 214 characters", () => {
    expect(validateArgs({ name: "a".repeat(215) })).toMatch(/214/);
  });

  it("accepts a name exactly 214 characters long", () => {
    expect(validateArgs({ name: "a".repeat(214) })).toBeNull();
  });
});

describe("printHelp — theme pack", () => {
  it('describes "default" as an alias of Graphite and Classic as "classic"', () => {
    const lines: string[] = [];
    const spy = vi.spyOn(console, "log").mockImplementation((message?: unknown) => {
      lines.push(String(message));
    });
    try {
      printHelp();
    } finally {
      spy.mockRestore();
    }
    const text = lines.join("\n");
    expect(text).toContain('"default" is an alias of Graphite');
    expect(text).toContain('Classic is "classic"');
    expect(text).not.toContain('"default" = Classic');
  });
});

// #2823 — theme-pack CLI catalog validation
describe("validateArgs — theme-pack (ADR #2818)", () => {
  it("accepts a known theme pack slug", () => {
    expect(validateArgs({ themePack: "classic" })).toBeNull();
    expect(validateArgs({ themePack: "foundry" })).toBeNull();
  });

  it("rejects an unknown theme pack slug and lists the catalog", () => {
    const error = validateArgs({ themePack: "not-a-real-pack" });
    expect(error).toMatch(/Unknown theme pack "not-a-real-pack"/);
    expect(error).toMatch(/classic/);
    expect(error).toMatch(/foundry/);
  });
});

// #4023 — the positional destination may be a path; only its final segment is
// checked against the locked project-name grammar.
describe("validateArgs — destination path (#4023)", () => {
  it.each([
    "refdoc",
    "sub/ref-doc",
    "./sub/ref-doc",
    "sub/ref-doc/",
    "sub/",
    "a/b/c/deep-docs",
    // Decision: upward traversal is allowed (see splitDestination).
    "../ref-doc",
  ])("accepts destination %j", (destination) => {
    expect(validateArgs({ destination })).toBeNull();
  });

  it("accepts an absolute destination", () => {
    expect(validateArgs({ destination: "/tmp/sub/abs-docs" })).toBeNull();
  });

  it.each([".", "..", "/"])(
    "rejects destination %j — it names no final segment",
    (destination) => {
      expect(validateArgs({ destination })).toMatch(/no final path segment/);
    },
  );

  it("rejects an invalid final segment and points at it", () => {
    const error = validateArgs({ destination: "sub/My-Docs" });
    expect(error).toMatch(/"My-Docs"/);
    expect(error).toMatch(/last segment/);
    expect(error).toMatch(/lowercase/);
  });

  it("does not apply the package-name grammar to leading directories", () => {
    expect(validateArgs({ destination: "My Sub/ref-doc" })).toBeNull();
  });

  // Decision (#4023): --name is a deliberate override of the name derived from
  // the destination's final segment. Neither input is silently ignored — the
  // positional still supplies the directory.
  it("accepts a destination whose final segment is not a package name when --name overrides it", () => {
    expect(
      validateArgs({ destination: "sub/My-Docs", name: "ref-doc" }),
    ).toBeNull();
  });

  it("still rejects a --name that is itself path-like", () => {
    expect(
      validateArgs({ destination: "sub/ref-doc", name: "my/docs" }),
    ).toMatch(/lowercase/);
  });

  it("still rejects a destination with no final segment even with --name", () => {
    expect(validateArgs({ destination: ".", name: "ref-doc" })).toMatch(
      /no final path segment/,
    );
  });
});

describe("retired Tauri flags", () => {
  const RETIRED_RE = /Tauri desktop app support was retired/;

  it.each([
    [["--tauri"]],
    [["--tauri-dev"]],
    [["--tauri=true"]],
    [["--tauri-dev=true"]],
    [["--tauri=yes"]],
    [["--tauri=1"]],
    [["--tauri="]],
    [["--tauri-dev=foo"]],
    [["--tauri-dev=0"]],
    [["--tauri=FALSE"]],
    [["--no-tauri=true"]],
    [["--no-tauri-dev=false"]],
    [["--tauri", "false"]],
    [["my-docs", "--tauri", "--yes"]],
  ])("rejects %j", (argv) => {
    const args = parseArgs(argv);
    expect(args.retiredFlagError).toMatch(RETIRED_RE);
    expect(validateArgs(args)).toMatch(RETIRED_RE);
  });

  it.each([
    [["--tauri", "--no-tauri"]],
    [["--no-tauri", "--tauri"]],
    [["--tauri=false", "--tauri"]],
    [["--tauri=true", "--tauri=false"]],
    [["--tauri-dev", "--no-tauri-dev"]],
    [["--no-tauri-dev", "--tauri-dev=yes"]],
    [["--no-tauri", "--tauri-dev"]],
  ])("a later or earlier negative flag does not hide an affirmative request: %j", (argv) => {
    expect(validateArgs(parseArgs(argv))).toMatch(RETIRED_RE);
  });

  it("names every rejected token in the message", () => {
    const error = validateArgs(parseArgs(["--tauri", "--tauri-dev=yes"]));
    expect(error).toContain("--tauri,");
    expect(error).toContain("--tauri-dev=yes");
  });

  it.each([
    [["--no-tauri"]],
    [["--no-tauri-dev"]],
    [["--tauri=false"]],
    [["--tauri-dev=false"]],
    [["my-docs", "--no-tauri", "--no-tauri-dev", "--tauri=false", "--tauri-dev=false", "--yes"]],
  ])("accepts the exact legacy negative spelling %j as a silent no-op", (argv) => {
    const args = parseArgs(argv);
    expect(args.retiredFlagError).toBeUndefined();
    expect(validateArgs(args)).toBeNull();
    expect(args).not.toHaveProperty("tauri");
    expect(args).not.toHaveProperty("tauriDev");
  });

  it("rejects a --tauri token after a -- terminator (feature flags there still count)", () => {
    expect(parseArgs(["--", "--tauri"]).retiredFlagError).toMatch(/retired/);
    expect(parseArgs(["dest", "--", "--tauri-dev=true"]).retiredFlagError).toMatch(/retired/);
    expect(parseArgs(["--", "--no-tauri"]).retiredFlagError).toBeUndefined();
  });

  it("no longer registers either Tauri feature or advertises its flags", () => {
    const values = FEATURES.map((f) => f.value);
    expect(values).not.toContain("tauri");
    expect(values).not.toContain("tauriDev");
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    try {
      printHelp();
      expect(log.mock.calls.flat().join("\n")).not.toMatch(/tauri/i);
    } finally {
      log.mockRestore();
    }
  });
});

// #4988 — unknown flags, value flags with no value, and extra positionals used
// to be dropped silently and the wizard started anyway.
describe("findArgError — rejected argv", () => {
  it.each([
    [["--bogus"], /Unknown option: --bogus/],
    [["--bogus", "--nope=1"], /Unknown options: --bogus, --nope=1/],
    [["-q"], /Unknown option: -q/],
    [["-yq"], /Unknown option: -yq/],
    [["--no-lang"], /Unknown option: --no-lang/],
    [["--no-yes"], /Unknown option: --no-yes/],
    [["--lang"], /Missing value for --lang/],
    [["--lang", "--yes"], /Missing value for --lang/],
    [["--preset", "--"], /Missing value for --preset/],
    [["a", "b", "c", "-y"], /Unexpected extra arguments: b c/],
    [["a", "b"], /Unexpected extra argument: b/],
    [["a", "--", "b"], /Unexpected extra argument: b/],
  ])("%j", (argv, message) => {
    const error = findArgError(argv);
    expect(error).toMatch(message);
    expect(error).toContain("--help");
    expect(parseArgs(argv).argError).toBe(error);
    expect(validateArgs(parseArgs(argv))).toBe(error);
  });

  it("names every problem in one message", () => {
    const error = findArgError(["a", "b", "--bogus", "--pm"]);
    expect(error).toContain("--bogus");
    expect(error).toContain("--pm");
    expect(error).toContain("b");
  });

  it("accepts every documented flag, negation and alias", () => {
    const argv = [
      "dest",
      "--name", "n",
      "--lang=ja",
      "--additional-langs", "de",
      "--template", "standard",
      "--color-scheme-mode", "single",
      "--scheme", "Default Dark",
      "--light-scheme", "Default Light",
      "--dark-scheme", "Default Dark",
      "--default-mode", "light",
      "--theme-pack", "graphite",
      "--changelog-packages", "a,b",
      "--mcp-deploy", "cloudflare",
      "--content-signals", "search=yes",
      "--github-url", "",
      "--preset", "-",
      "--pm", "npm",
      "--respect-system-preference",
      "--no-respect-system-preference",
      ...FEATURES.flatMap((f) => [`--${f.cliFlag}`, `--no-${f.cliFlag}`]),
      "--install", "--no-install", "--git", "--no-git",
      "--yes", "true", "-y", "-h", "-v", "-hy", "--help", "--version",
    ];
    expect(findArgError(argv)).toBeNull();
  });

  it("leaves retired Tauri spellings to findRetiredFlagError", () => {
    expect(findArgError(["--no-tauri", "--tauri-dev=false", "--tauri"])).toBeNull();
  });
});

describe("readPackageVersion", () => {
  it("returns the package.json version", async () => {
    const pkg = await fs.readJson(
      path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../package.json"),
    );
    expect(readPackageVersion()).toBe(pkg.version);
  });
});

// #4988 — end-to-end exit codes, from the source entry point (via tsx, as in
// retired-tauri.test.ts). spawnSync's piped stdin is not a TTY.
describe("CLI exit codes (source entry point)", () => {
  const PKG_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  const ENTRY = path.join(PKG_ROOT, "src/index.ts");
  let tempDir: string;

  beforeAll(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "create-zudo-doc-cli-"));
  });
  afterAll(async () => {
    await fs.remove(tempDir);
  });

  function runCli(args: string[], env: NodeJS.ProcessEnv = {}) {
    return spawnSync(process.execPath, ["--import", "tsx", ENTRY, ...args], {
      cwd: PKG_ROOT,
      encoding: "utf-8",
      env: { ...process.env, CI: "1", ...env },
    });
  }

  it.each([
    [["--bogus", "--yes"], /Unknown option: --bogus/],
    [["--lang"], /Missing value for --lang/],
    [["a", "b", "c", "-y"], /Unexpected extra arguments: b c/],
    [["--help", "--bogus"], /Unknown option: --bogus/],
  ])("%j exits 1 with an error and writes nothing", (argv, message) => {
    const result = runCli(argv);
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(message);
    expect(result.stdout).not.toMatch(/project name/i);
  });

  it.each([["--version"], ["-v"]])("%s prints the version and exits 0", (flag) => {
    const result = runCli([flag]);
    expect(result.status).toBe(0);
    expect(result.stdout.trim()).toBe(readPackageVersion());
  });

  it("refuses to start the wizard without a TTY and without --yes/--preset", () => {
    const result = runCli([path.join(tempDir, "no-tty")]);
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/not a terminal/);
    expect(result.stderr).toContain("--yes");
    expect(fs.existsSync(path.join(tempDir, "no-tty"))).toBe(false);
  });

  it("a failed install shows the package manager's error, keeps install in next steps, and exits 1", async () => {
    const fakeBin = path.join(tempDir, "fakebin");
    await fs.outputFile(
      path.join(fakeBin, "pnpm"),
      "#!/bin/sh\necho 'ERR_PNPM_FAKE  registry unreachable' >&2\nexit 1\n",
      { mode: 0o755 },
    );
    const dest = path.join(tempDir, "install-fails");
    const result = runCli([dest, "--yes", "--no-git"], {
      PATH: `${fakeBin}${path.delimiter}${process.env.PATH ?? ""}`,
    });
    const out = result.stdout + result.stderr;
    expect(result.status).toBe(1);
    expect(out).toMatch(/Installation failed/);
    expect(out).toContain("ERR_PNPM_FAKE  registry unreachable");
    expect(out).not.toMatch(/Your project is ready/);
    expect(out).toMatch(/Next steps:[\s\S]*pnpm install/);
    expect(fs.existsSync(path.join(dest, "package.json"))).toBe(true);
  });
});
