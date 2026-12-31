import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
  beforeAll,
  afterAll,
  vi,
} from "vitest";
import fs from "fs-extra";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";
import { execFileSync } from "node:child_process";
import type { UserChoices } from "../prompts.js";
import { deriveDocSkillName, scaffold } from "../scaffold.js";
import { validateProjectName } from "../utils.js";
import { createZudoDoc } from "../api.js";
import type { PresetHeaderRightItem, PresetMetaTagsConfig } from "../preset.js";
import { validatePreset } from "../preset.js";

// Minimal-scaffold cutover (epic zudolab/zudo-doc#2651). Rewritten from
// scratch for Wave 7 (#2662) against the locked ~12-file manifest landed by
// Wave 6 (#2660) — see that issue's completion comment for the deleted-file
// set and the documented deviations (tagGovernance's tag config module, and
// the then-unconditional @takazudo/zdtp dep — feature-gated since #4018, see
// the designTokenPanel dependency cases below). The Tauri features and their
// src-tauri/** shells were retired entirely (see the "retired Tauri features"
// describe block below). The old suite asserted a 64-file project shape (settings.ts,
// pages/lib/*, src/components/*, per-page anchor injections) that no longer
// exists.

const TEMP_PREFIX = "create-zudo-doc-test-";

// zfb-family pins the scaffold is expected to emit. Read from the monorepo
// root rather than hardcoded: check-pin-parity.mjs already proves scaffold.ts
// agrees with the root pin, so a literal here adds no coverage — it only has
// to be hand-bumped on every zfb bump, and going stale fails this test for a
// reason unrelated to what it asserts (that the deps are emitted at all).
const ROOT_ZFB_PINS: Record<string, string> = (
  fs.readJsonSync(
    path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      "../../../../package.json",
    ),
  ) as { dependencies: Record<string, string> }
).dependencies;

let tempDir: string;
let originalCwd: string;

beforeEach(async () => {
  originalCwd = process.cwd();
  tempDir = await fs.mkdtemp(path.join(os.tmpdir(), TEMP_PREFIX));
  process.chdir(tempDir);
});

afterEach(async () => {
  process.chdir(originalCwd);
  await fs.remove(tempDir);
});

/** Absolute path inside the scaffolded project. */
function projectPath(...segments: string[]): string {
  return path.join(tempDir, segments[0]!, ...segments.slice(1));
}

/** Recursively list every file under `dir` as POSIX-style paths relative to `dir`. */
async function listFiles(dir: string): Promise<string[]> {
  const results: string[] = [];
  async function walk(d: string, rel: string): Promise<void> {
    const entries = await fs.readdir(d, { withFileTypes: true });
    for (const entry of entries) {
      const abs = path.join(d, entry.name);
      const relPath = rel ? `${rel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        await walk(abs, relPath);
      } else {
        results.push(relPath);
      }
    }
  }
  await walk(dir, "");
  return results.sort();
}

const baseChoices: UserChoices = {
  projectName: "test-doc",
  defaultLang: "en",
  colorSchemeMode: "single",
  singleScheme: "Default Dark",
  features: [],
  packageManager: "pnpm",
};

describe("locale validation happens before scaffold I/O", () => {
  it.each([
    ["API", "api-invalid-locale", () =>
      createZudoDoc({
        projectName: "api-invalid-locale",
        defaultLang: "en",
        additionalLangs: ["../ja"],
        colorSchemeMode: "single" as const,
        singleScheme: "Default Dark",
        features: [],
        packageManager: "pnpm" as const,
      })],
    ["direct scaffold", "scaffold-invalid-locale", () =>
      scaffold({
        ...baseChoices,
        projectName: "scaffold-invalid-locale",
        additionalLangs: ["../ja"],
      })],
  ] as const)("%s rejects without creating its target", async (_name, target, invoke) => {
    await expect(invoke()).rejects.toThrow(/additionalLangs\[0\]/);
    expect(await fs.pathExists(projectPath(target))).toBe(false);
  });

  it("the API accepts and normalizes a safe custom primary", async () => {
    await createZudoDoc({
      projectName: "api-custom-primary",
      defaultLang: " PT-BR ",
      colorSchemeMode: "single",
      singleScheme: "Default Dark",
      features: [],
      packageManager: "pnpm",
    });
    expect(await fs.pathExists(projectPath("api-custom-primary"))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// The locked manifest (#2653 Decision 4 / #2660 completion comment).
// ---------------------------------------------------------------------------

/** The locked ~20-file barebone (EN-only) manifest. Grew from 12 to 13 with
 *  pnpm-workspace.yaml (#2923 — disables pnpm 11's minimumReleaseAge gate),
 *  then from 13 to 17 with the default public/ favicon set (#3186), to
 *  18 with the generated-project link checker (#3552), and to 21 with the
 *  editorial policy (AUTHORING.md) and its README.md / AGENTS.md entry
 *  points. pnpm 12 reads project settings from pnpm-workspace.yaml, so the
 *  generated .npmrc is gone and the barebone set is 20 files. Every scaffold,
 *  with every optional feature off, carries one real policy file and three
 *  pointers. */
const BAREBONE_MANIFEST = [
  ".gitignore",
  "AGENTS.md",
  "AUTHORING.md",
  "CLAUDE.md",
  "README.md",
  "package.json",
  "pages/docs/[[...slug]].tsx",
  "pages/index.tsx",
  "pnpm-workspace.yaml",
  "public/favicon-16x16.png",
  "public/favicon-32x32.png",
  "public/favicon.ico",
  "public/favicon.svg",
  "scripts/check-links.js",
  "src/content/docs/getting-started/index.mdx",
  "src/content/docs/getting-started/installation.mdx",
  "src/content/docs/getting-started/introduction.mdx",
  "src/styles/global.css",
  "tsconfig.json",
  "zfb.config.ts",
].sort();

/**
 * All feature toggles used in the all-on scaffold, including the explicit
 * Cloudflare MCP preset.
 */
const ALL_FEATURES = [
  "i18n",
  "search",
  "sidebarFilter",
  "claudeCodeDocs",
  "codexDocs",
  "claudeSkills",
  "claudeSkillsWriting",
  "designTokenPanel",
  "themePackSwitcher",
  "sidebarResizer",
  "sidebarToggle",
  "tocToggle",
  "versioning",
  "docHistory",
  "bodyFootUtil",
  "llmsTxt",
  "agentExport",
  "mcp",
  "skillSymlinker",
  "footerNavGroup",
  "imageEnlarge",
  "assetViewer",
  "dynamicPageTransition",
  "footerCopyright",
  "changelog",
  "tagGovernance",
  "docTags",
  "footerTaglist",
  "noindex",
];

describe("scaffold — barebone manifest (locked 20-file shape, #2653 Decision 4)", () => {
  let files: string[];

  beforeAll(async () => {
    const cwdBefore = process.cwd();
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), TEMP_PREFIX));
    process.chdir(dir);
    await scaffold(baseChoices);
    process.chdir(cwdBefore);
    files = await listFiles(path.join(dir, baseChoices.projectName));
    await fs.remove(dir);
  });

  it("emits EXACTLY the 20 locked-manifest files — no more, no less", () => {
    expect(files).toEqual(BAREBONE_MANIFEST);
  });
});

describe("scaffold — i18n manifest (+1 file, #2653 i18n addendum)", () => {
  let files: string[];

  beforeAll(async () => {
    const cwdBefore = process.cwd();
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), TEMP_PREFIX));
    process.chdir(dir);
    await scaffold({ ...baseChoices, features: ["i18n"] });
    process.chdir(cwdBefore);
    files = await listFiles(path.join(dir, baseChoices.projectName));
    await fs.remove(dir);
  });

  it("adds pages/[locale]/docs/[[...slug]].tsx and the secondary content dir — nothing else", () => {
    const expected = [
      ...BAREBONE_MANIFEST,
      "pages/[locale]/docs/[[...slug]].tsx",
      "src/content/docs-ja/getting-started/index.mdx",
      "src/content/docs-ja/getting-started/installation.mdx",
      "src/content/docs-ja/getting-started/introduction.mdx",
    ].sort();
    expect(files).toEqual(expected);
  });

  it("does NOT emit the old pages/[locale]/index.tsx home-route template", () => {
    expect(files).not.toContain("pages/[locale]/index.tsx");
  });

  it("seeds every ordered explicit locale while retaining one generic route", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-i18n-ja-de",
      features: [],
      additionalLangs: ["ja", "de"],
    });
    const project = projectPath("test-i18n-ja-de");
    expect(
      await listFiles(path.join(project, "src/content/docs-ja/getting-started")),
    ).toEqual(["index.mdx", "installation.mdx", "introduction.mdx"]);
    expect(
      await listFiles(path.join(project, "src/content/docs-de/getting-started")),
    ).toEqual(["index.mdx", "installation.mdx", "introduction.mdx"]);
    expect(
      await fs.pathExists(path.join(project, "pages/[locale]/docs/[[...slug]].tsx")),
    ).toBe(true);

    const ja = await fs.readFile(
      path.join(project, "src/content/docs-ja/getting-started/index.mdx"),
      "utf-8",
    );
    const de = await fs.readFile(
      path.join(project, "src/content/docs-de/getting-started/index.mdx"),
      "utf-8",
    );
    expect(ja).toContain("はじめに");
    expect(de).toContain("Welcome to Test I18n Ja De.");
    expect(de).not.toContain("ドキュメントへようこそ");
  });

  it("warns and honors an explicit locale list over --no-i18n", async () => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      await scaffold({
        ...baseChoices,
        projectName: "test-i18n-list-overrides-disable",
        features: [],
        additionalLangs: ["ja", "de"],
        explicitlyDisabledFeatures: ["i18n"],
      });
      expect(warning).toHaveBeenCalledWith(
        "additional-langs requires i18n; enabling it despite --no-i18n",
      );
      expect(
        await fs.pathExists(
          projectPath(
            "test-i18n-list-overrides-disable",
            "src/content/docs-de/getting-started/index.mdx",
          ),
        ),
      ).toBe(true);
    } finally {
      warning.mockRestore();
    }
  });
});

describe("scaffold — generated locale guidance (EN + JA + DE)", () => {
  it("enumerates the configured locales in CLAUDE.md, skills, and ignores", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-generated-locale-guidance",
      features: ["skillSymlinker", "claudeSkills", "claudeSkillsWriting"],
      additionalLangs: ["ja", "de"],
    });
    const project = projectPath("test-generated-locale-guidance");
    const claude = await fs.readFile(path.join(project, "CLAUDE.md"), "utf-8");
    const gitignore = await fs.readFile(path.join(project, ".gitignore"), "utf-8");
    const translate = await fs.readFile(
      path.join(project, ".claude/skills/zudo-doc-translate/SKILL.md"),
      "utf-8",
    );
    const versionBump = await fs.readFile(
      path.join(project, ".claude/skills/zudo-doc-version-bump/SKILL.md"),
      "utf-8",
    );
    const writing = await fs.readFile(
      path.join(project, ".claude/skills/zudo-doc-writing/SKILL.md"),
      "utf-8",
    );

    expect(claude).toContain("English (default, `en`)");
    expect(claude).toContain("Japanese (`ja`)");
    expect(claude).toContain("DE (`de`)");
    expect(claude).toContain("src/content/docs-ja/");
    expect(claude).toContain("src/content/docs-de/");
    expect(claude).toContain("English placeholder prose pending translation");
    expect(claude).not.toContain("secondary language");

    expect(gitignore).toContain(
      ".claude/skills/test-generated-locale-guidance-wisdom/docs-ja",
    );
    expect(gitignore).toContain(
      ".claude/skills/test-generated-locale-guidance-wisdom/docs-de",
    );

    expect(translate).toContain("every requested map entry");
    expect(translate).toContain("only when the source or target locale code is `ja`");
    expect(translate).toContain("src/content/docs-v1-ja");
    expect(versionBump).toContain("current `locales` map");
    expect(versionBump).toContain("configured locale snapshots");
    expect(versionBump).toContain("<locale-code>");
    expect(writing).toContain("each configured additional-locale directory");
    expect(writing).toContain("only when the locale code is `ja`");

    expect(
      await fs.pathExists(
        path.join(project, "src/content/docs-v1-ja"),
      ),
    ).toBe(false);
  });
});

describe("scaffold — i18n locale doc stub threads isFallback + per-locale content dir (#2651 review fix)", () => {
  // Regression guard for two real bugs in the emitted locale stub: (1) it
  // never threaded `isFallback` into renderDocPage, so untranslated fallback
  // pages lost the "not translated yet" notice; (2) it hardcoded the EN
  // docsDir as `docHistoryContentDir` for EVERY locale, so translated pages
  // read doc-history from the wrong directory. The correct logic is ported
  // from packages/zudo-doc/src/routes/locale-docs-slug.tsx and the showcase's
  // own migrated stub.
  let stub: string;

  beforeAll(async () => {
    const cwdBefore = process.cwd();
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), TEMP_PREFIX));
    process.chdir(dir);
    await scaffold({ ...baseChoices, projectName: "i18n-stub", features: ["i18n"] });
    process.chdir(cwdBefore);
    stub = await fs.readFile(
      path.join(dir, "i18n-stub", "pages/[locale]/docs/[[...slug]].tsx"),
      "utf-8",
    );
    await fs.remove(dir);
  });

  it("threads isFallback into renderDocPage", () => {
    expect(stub).toContain("isFallback: props.isFallback");
  });

  it("threads the per-locale content dir (not a hardcoded docsDir) into docHistoryContentDir", () => {
    expect(stub).toContain("docHistoryContentDir: props.contentDir");
    // Must resolve the locale's own dir, falling back to docsDir only for
    // fallback pages — NOT hardcode docsDir for every locale.
    expect(stub).toContain("routeCtx.getLocaleConfig(locale)?.dir");
    expect(stub).toContain(
      "item.isFallback ? routeCtx.settings.docsDir : contentDir",
    );
    // The old bug: docHistoryContentDir hardcoded to routeCtx.settings.docsDir
    // in the default export. That exact hardcode must be gone.
    expect(stub).not.toContain(
      "docHistoryContentDir: routeCtx.settings.docsDir",
    );
  });

  it("inherits zudo-react JSX source without a page pragma", () => {
    expect(stub).not.toContain("@jsxRuntime");
    expect(stub).not.toContain("@jsxImportSource");
    expect(stub).toContain(
      'import type { JSX } from "@takazudo/zfb/zudo-react/jsx-runtime";',
    );
  });

  it("keeps the two docHistory-patch anchor lines intact (so the docHistory postProcess still applies)", () => {
    expect(stub).toContain(
      'import { createChromeLoader } from "@takazudo/zudo-doc/chrome";',
    );
    expect(stub).toContain(
      'import { chromeBindings } from "virtual:zudo-doc-chrome-bindings";',
    );
    expect(stub).toContain(
      "const loadPage = createChromeLoader(payload, chromeBindings);",
    );
  });
});

describe("scaffold — absence assertions (deleted legacy files never resurrected)", () => {
  // Enumerated from the #2653 locked spec + the #2660 completion comment's
  // delete list. Exercised against a barebone AND an every-feature scaffold
  // (tagGovernance's narrow src/config/ exception is covered in its own
  // describe block below) so no feature combination silently resurrects a
  // deleted path family.
  const NEVER_RESURRECTED = [
    // pages/lib/* — the ~15 chrome/data/route-context host stubs, now
    // entirely package-owned.
    "pages/lib/_body-end-islands.tsx",
    "pages/lib/_chrome.ts",
    "pages/lib/_details.tsx",
    "pages/lib/_doc-route-entries.ts",
    "pages/lib/_extract-headings.ts",
    "pages/lib/_frontmatter-preview-data.ts",
    "pages/lib/_nav-source-cache.ts",
    "pages/lib/_nav-source-docs.ts",
    "pages/lib/_preset-generator.tsx",
    "pages/lib/_route-context.ts",
    "pages/lib/_search-widget.tsx",
    "pages/lib/doc-page-props.ts",
    "pages/lib/locale-merge.ts",
    "pages/lib/_head-with-defaults.tsx",
    "pages/_data.ts",
    // package-injected routes — never emitted as files (locked spec).
    "pages/404.tsx",
    "pages/sitemap.xml.tsx",
    "pages/docs/tags/index.tsx",
    "pages/docs/tags/[tag].tsx",
    "pages/v/[version]/docs/[[...slug]].tsx",
    "pages/api/ai-chat.tsx",
    // src/components/*
    "src/components/ai-chat-modal.tsx",
    "src/components/content/code-group.tsx",
    "src/components/content/content-admonition.tsx",
    "src/components/desktop-sidebar-toggle.tsx",
    "src/components/doc-history.tsx",
    "src/components/design-token-panel-bootstrap.tsx",
    "src/components/image-enlarge.tsx",
    "src/components/preset-generator.tsx",
    "src/components/sidebar-toggle.tsx",
    "src/components/sidebar-tree.tsx",
    "src/components/find-bar.tsx",
    "src/components/find-in-page-init.tsx",
    // src/utils/*
    "src/utils/base.ts",
    "src/utils/docs.ts",
    "src/utils/git-info.ts",
    "src/utils/github.ts",
    "src/utils/nav-scope.ts",
    "src/utils/sidebar.ts",
    "src/utils/slug.ts",
    "src/utils/smart-break.tsx",
    "src/utils/tags.ts",
    "src/utils/find-in-page.ts",
    "src/lib/design-token-panel-bootstrap.ts",
    // src/types/*
    "src/types/docs-entry.ts",
    "src/types/heading.ts",
    "src/types/locale.ts",
    // src/config/* (the tagGovernance tag-vocabulary.ts exception is covered
    // separately below).
    "src/config/color-scheme-utils.ts",
    "src/config/color-schemes.ts",
    "src/config/docs-schema.ts",
    "src/config/frontmatter-preview-defaults.ts",
    "src/config/frontmatter-preview-renderers.tsx",
    "src/config/i18n.ts",
    "src/config/settings-types.ts",
    "src/config/sidebars.ts",
    "src/config/tag-vocabulary-types.ts",
    "src/config/z-index-tokens.ts",
    "src/config/settings.ts",
    // Standalone deleted files.
    "zfb-shim.d.ts",
    ".htmlvalidate.json",
    ".zfb/doc-history-meta.json",
    ".zudo-doc.json",
    "scripts/run-b4push.sh",
    "scripts/tags-audit.ts",
    "scripts/tags-suggest.ts",
    "src/content.config.ts",
    // Retired Tauri desktop shells.
    "src-tauri",
    "src-tauri-dev",
  ];

  let barebone: string;
  let allOn: string;

  beforeAll(async () => {
    const cwdBefore = process.cwd();
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), TEMP_PREFIX));
    process.chdir(dir);
    await scaffold({ ...baseChoices, projectName: "abs-barebone" });
    // tagGovernance is KEPT here (footerTaglist declares a hard dependency on
    // it) — its own narrow src/config/ exception is asserted separately, and
    // none of the paths below overlap with the two files it legitimately
    // writes.
    await scaffold({
      ...baseChoices,
      projectName: "abs-allon",
      features: ALL_FEATURES,
      mcpDeploy: "cloudflare",
    });
    process.chdir(cwdBefore);
    barebone = path.join(dir, "abs-barebone");
    allOn = path.join(dir, "abs-allon");
  });

  afterAll(async () => {
    if (barebone) await fs.remove(path.dirname(barebone));
  });

  it.each(NEVER_RESURRECTED)("barebone never emits %s", async (rel) => {
    expect(await fs.pathExists(path.join(barebone, rel))).toBe(false);
  });

  it.each(NEVER_RESURRECTED)(
    "no feature combination emits %s",
    async (rel) => {
      expect(await fs.pathExists(path.join(allOn, rel))).toBe(false);
    },
  );

  it("barebone has no pages/lib, src/components, src/utils, src/types, or src/config directory at all", async () => {
    for (const dir of [
      "pages/lib",
      "src/components",
      "src/utils",
      "src/types",
      "src/config",
      ".zfb",
    ]) {
      expect(await fs.pathExists(path.join(barebone, dir))).toBe(false);
    }
  });
});

describe("scaffold — .zudo-doc.json is never seeded (lazy-create, locked decision #2653 #6)", () => {
  it("is absent from a barebone scaffold", async () => {
    await scaffold(baseChoices);
    expect(
      await fs.pathExists(projectPath("test-doc", ".zudo-doc.json")),
    ).toBe(false);
  });

  it("is absent even from an every-feature scaffold", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-doc-full",
      features: ALL_FEATURES,
      mcpDeploy: "cloudflare",
    });
    expect(
      await fs.pathExists(projectPath("test-doc-full", ".zudo-doc.json")),
    ).toBe(false);
  });
});

describe("scaffold — retired Tauri features are rejected before any write", () => {
  it.each(["tauri", "tauriDev"])(
    "rejects %s without creating a nonexistent destination",
    async (feature) => {
      await expect(
        scaffold({ ...baseChoices, projectName: "test-retired", features: [feature] }),
      ).rejects.toThrow(/Tauri desktop app support was retired/);
      expect(await fs.pathExists(projectPath("test-retired"))).toBe(false);
    },
  );

  it("leaves an existing empty destination empty", async () => {
    await fs.ensureDir(projectPath("test-retired-empty"));
    await expect(
      scaffold({
        ...baseChoices,
        projectName: "test-retired-empty",
        features: ["search", "tauriDev"],
      }),
    ).rejects.toThrow(/Tauri desktop app support was retired/);
    expect(await fs.readdir(projectPath("test-retired-empty"))).toEqual([]);
  });
});

describe("scaffold — tagGovernance explicit CLI config", () => {
  it("writes one tag vocabulary/config module and no duplicate settings module", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-tag-gov",
      features: ["tagGovernance"],
    });
    const project = projectPath("test-tag-gov");
    expect(await fs.pathExists(path.join(project, "src/config/settings.ts"))).toBe(
      false,
    );
    expect(
      await fs.pathExists(path.join(project, "src/config/tag-vocabulary.ts")),
    ).toBe(true);

    const vocab = await fs.readFile(
      path.join(project, "src/config/tag-vocabulary.ts"),
      "utf-8",
    );
    expect(vocab).toContain("export const tagVocabulary");
    expect(vocab).toContain("satisfies TagCliConfig");
    expect(vocab).toContain("export default tagCliConfig");
  });

  it("does NOT write src/config/ at all when tagGovernance is disabled", async () => {
    await scaffold({ ...baseChoices, projectName: "test-no-tag-gov" });
    expect(
      await fs.pathExists(projectPath("test-no-tag-gov", "src/config")),
    ).toBe(false);
  });

  it("includes the generated locale directory in the shared CLI config", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-tag-gov-i18n",
      features: ["tagGovernance", "i18n"],
    });
    const vocab = await fs.readFile(
      projectPath(
        "test-tag-gov-i18n",
        "src/config/tag-vocabulary.ts",
      ),
      "utf-8",
    );
    expect(vocab).toContain('"src/content/docs"');
    expect(vocab).toContain('"src/content/docs-ja"');
  });

  it("includes every resolved locale directory once and in order", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-tag-gov-ja-de",
      features: ["tagGovernance"],
      additionalLangs: ["ja", "de"],
    });
    const vocab = await fs.readFile(
      projectPath(
        "test-tag-gov-ja-de",
        "src/config/tag-vocabulary.ts",
      ),
      "utf-8",
    );
    const primary = vocab.indexOf('"src/content/docs"');
    const ja = vocab.indexOf('"src/content/docs-ja"');
    const de = vocab.indexOf('"src/content/docs-de"');
    expect(primary).toBeGreaterThan(-1);
    expect(ja).toBeGreaterThan(primary);
    expect(de).toBeGreaterThan(ja);
    expect(vocab.match(/src\/content\/docs(?:-(?:ja|de))?/g)).toEqual([
      "src/content/docs",
      "src/content/docs-ja",
      "src/content/docs-de",
    ]);
  });

  it("does NOT write settings-types.ts, docs-schema.ts, or any other src/config/* file", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-tag-gov-2",
      features: ["tagGovernance"],
    });
    const files = (
      await listFiles(projectPath("test-tag-gov-2", "src/config"))
    ).sort();
    expect(files).toEqual(["tag-vocabulary.ts"]);
  });
});

describe("deriveDocSkillName — suffix-aware skill-name derivation (#3155, mirrors DEFAULT_SKILL_NAME in scripts/setup-doc-skill.sh)", () => {
  it("leaves an already-suffixed name verbatim (no doubled suffix)", () => {
    expect(deriveDocSkillName("foo-wisdom")).toBe("foo-wisdom");
  });

  it("appends -wisdom to a name without the suffix", () => {
    expect(deriveDocSkillName("my-docs")).toBe("my-docs-wisdom");
  });

  it("leaves the bare name 'wisdom' verbatim", () => {
    expect(deriveDocSkillName("wisdom")).toBe("wisdom");
  });
});

describe("scaffold — skillSymlinker feature", () => {
  it("copies scripts/setup-doc-skill.sh and emits the .gitignore skill block", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-skill-sym",
      features: ["skillSymlinker"],
    });
    const project = projectPath("test-skill-sym");
    expect(await fs.pathExists(path.join(project, "scripts/setup-doc-skill.sh"))).toBe(
      true,
    );
    const gitignore = await fs.readFile(path.join(project, ".gitignore"), "utf-8");
    expect(gitignore).toContain(
      ".claude/skills/test-skill-sym-wisdom/SKILL.md",
    );
    expect(gitignore).toContain(".codex/skills/test-skill-sym-wisdom/SKILL.md");
    // No i18n → no docs-ja ignore entry.
    expect(gitignore).not.toContain("docs-ja");
  });

  it("adds docs-ja ignore entries only when i18n is also enabled", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-skill-sym-i18n",
      features: ["skillSymlinker", "i18n"],
    });
    const gitignore = await fs.readFile(
      projectPath("test-skill-sym-i18n", ".gitignore"),
      "utf-8",
    );
    expect(gitignore).toContain(".claude/skills/test-skill-sym-i18n-wisdom/docs-ja");
  });

  it("does NOT double the suffix when the project name already ends in -wisdom (#3155)", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-skill-sym-wisdom",
      features: ["skillSymlinker"],
    });
    const gitignore = await fs.readFile(
      projectPath("test-skill-sym-wisdom", ".gitignore"),
      "utf-8",
    );
    expect(gitignore).toContain(".claude/skills/test-skill-sym-wisdom/SKILL.md");
    expect(gitignore).toContain(".claude/skills/test-skill-sym-wisdom/docs");
    expect(gitignore).toContain(".codex/skills/test-skill-sym-wisdom/SKILL.md");
    expect(gitignore).toContain(".codex/skills/test-skill-sym-wisdom/docs");
    expect(gitignore).not.toContain("test-skill-sym-wisdom-wisdom");
  });

  it("uses the same non-doubled name for the i18n-gated docs-ja entries (#3155)", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-skill-sym-i18n-wisdom",
      features: ["skillSymlinker", "i18n"],
    });
    const gitignore = await fs.readFile(
      projectPath("test-skill-sym-i18n-wisdom", ".gitignore"),
      "utf-8",
    );
    expect(gitignore).toContain(
      ".claude/skills/test-skill-sym-i18n-wisdom/docs-ja",
    );
    expect(gitignore).toContain(
      ".codex/skills/test-skill-sym-i18n-wisdom/docs-ja",
    );
    expect(gitignore).not.toContain("test-skill-sym-i18n-wisdom-wisdom");
  });

  it("emits no skill block and no script when skillSymlinker is off", async () => {
    await scaffold(baseChoices);
    const gitignore = await fs.readFile(projectPath("test-doc", ".gitignore"), "utf-8");
    expect(gitignore).not.toContain("# Generated doc-lookup skill");
    expect(
      await fs.pathExists(projectPath("test-doc", "scripts/setup-doc-skill.sh")),
    ).toBe(false);
  });

  it("emits setup:doc-skill* scripts in package.json only when enabled", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-skill-sym-scripts",
      features: ["skillSymlinker"],
    });
    const pkg = await fs.readJson(
      projectPath("test-skill-sym-scripts", "package.json"),
    );
    expect(pkg.scripts["setup:doc-skill"]).toBe("bash scripts/setup-doc-skill.sh");
    expect(pkg.scripts["setup:doc-skill:both"]).toBeDefined();

    await scaffold({ ...baseChoices, projectName: "test-skill-sym-off" });
    const off = await fs.readJson(
      projectPath("test-skill-sym-off", "package.json"),
    );
    expect(off.scripts["setup:doc-skill"]).toBeUndefined();
  });

  // #3157: generated projects deliberately omit --no-link-tracked-skills —
  // automatic tracked-skill linking (#3152) is the intended default there.
  // Only the zudo-doc monorepo's own root package.json passes the opt-out
  // (asserted separately by a test that reads this repo's own package.json).
  it("never emits --no-link-tracked-skills in a generated project's setup:doc-skill* scripts", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-skill-sym-no-optout",
      features: ["skillSymlinker"],
    });
    const pkg = await fs.readJson(
      projectPath("test-skill-sym-no-optout", "package.json"),
    );
    const skillScripts = [
      "setup:doc-skill",
      "setup:doc-skill-silent",
      "setup:doc-skill:claude",
      "setup:doc-skill:codex",
      "setup:doc-skill:both",
    ];
    for (const name of skillScripts) {
      expect(pkg.scripts[name]).toBeDefined();
      expect(pkg.scripts[name]).not.toContain("--no-link-tracked-skills");
    }
  });
});

describe("scaffold — claudeSkills feature", () => {
  it("copies the 3 user-facing zudo-doc-* skills and emits a b4push stub", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-claude-skills",
      features: ["claudeSkills"],
    });
    const project = projectPath("test-claude-skills");
    for (const skill of [
      "zudo-doc-design-system",
      "zudo-doc-translate",
      "zudo-doc-version-bump",
    ]) {
      expect(
        await fs.pathExists(path.join(project, `.claude/skills/${skill}/SKILL.md`)),
      ).toBe(true);
    }
    const pkg = await fs.readJson(path.join(project, "package.json"));
    expect(pkg.scripts.b4push).toBe("pnpm check && pnpm build");
  });

  it.each([
    ["npm", "npm run check && npm run build"],
    ["yarn", "yarn check && yarn build"],
    ["bun", "bun run check && bun run build"],
  ])("b4push uses %s's run convention", async (pm, expected) => {
    await scaffold({
      ...baseChoices,
      projectName: `test-b4push-${pm}`,
      features: ["claudeSkills"],
      packageManager: pm as UserChoices["packageManager"],
    });
    const pkg = await fs.readJson(projectPath(`test-b4push-${pm}`, "package.json"));
    expect(pkg.scripts.b4push).toBe(expected);
  });

  it("ships nothing and emits no b4push script when disabled", async () => {
    await scaffold(baseChoices);
    expect(
      await fs.pathExists(projectPath("test-doc", ".claude/skills")),
    ).toBe(false);
    const pkg = await fs.readJson(projectPath("test-doc", "package.json"));
    expect(pkg.scripts.b4push).toBeUndefined();
  });

  // Unreachable in a healthy checkout — the template sources are committed
  // alongside scaffold.ts. Simulated by making fs.pathExists lie about one
  // skill's TEMPLATE SOURCE path specifically, so the other 2 skills still
  // take the real (non-mocked) code path. The match is scoped to
  // "templates/features/claudeSkills" so it can never accidentally match the
  // generated project's destination path (which lives under a tempDir with
  // no such segment) — a looser substring match would make the destination
  // assertion below pass vacuously (the mock lying, not scaffold's own
  // skip-on-missing behavior).
  it("warns and skips a skill whose template source is missing", async () => {
    const realPathExists = fs.pathExists;
    const pathExistsSpy = vi
      .spyOn(fs, "pathExists")
      .mockImplementation(async (p: string) => {
        if (
          p.includes(path.join("templates/features/claudeSkills")) &&
          p.includes("zudo-doc-translate")
        ) {
          return false;
        }
        return realPathExists(p);
      });
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      await scaffold({
        ...baseChoices,
        projectName: "test-claude-skills-missing",
        features: ["claudeSkills"],
      });
    } finally {
      // Restore before the assertions below so the destination-existence
      // checks hit the real filesystem, not the mock.
      pathExistsSpy.mockRestore();
    }

    try {
      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining(
          'missing template source for "zudo-doc-translate"',
        ),
      );
      const project = projectPath("test-claude-skills-missing");
      expect(
        await fs.pathExists(
          path.join(project, ".claude/skills/zudo-doc-translate/SKILL.md"),
        ),
      ).toBe(false);
      // The other 2 skills are unaffected by the one missing source.
      for (const skill of ["zudo-doc-design-system", "zudo-doc-version-bump"]) {
        expect(
          await fs.pathExists(
            path.join(project, `.claude/skills/${skill}/SKILL.md`),
          ),
        ).toBe(true);
      }
    } finally {
      warnSpy.mockRestore();
    }
  });
});

describe("scaffold — claudeSkillsWriting feature", () => {
  it("copies the zudo-doc-writing skill when enabled", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-claude-skills-writing",
      features: ["claudeSkillsWriting"],
    });
    const project = projectPath("test-claude-skills-writing");
    expect(
      await fs.pathExists(
        path.join(project, ".claude/skills/zudo-doc-writing/SKILL.md"),
      ),
    ).toBe(true);
    // Independent of claudeSkills — the 3 user-facing skills must NOT ride along.
    for (const skill of [
      "zudo-doc-design-system",
      "zudo-doc-translate",
      "zudo-doc-version-bump",
    ]) {
      expect(
        await fs.pathExists(path.join(project, `.claude/skills/${skill}`)),
      ).toBe(false);
    }
    // No b4push stub either — that's claudeSkills' (version-bump's) wiring.
    const pkg = await fs.readJson(path.join(project, "package.json"));
    expect(pkg.scripts.b4push).toBeUndefined();
  });

  it("does not ride along with claudeSkills alone", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-claude-skills-no-writing",
      features: ["claudeSkills"],
    });
    expect(
      await fs.pathExists(
        projectPath(
          "test-claude-skills-no-writing",
          ".claude/skills/zudo-doc-writing",
        ),
      ),
    ).toBe(false);
  });

  it("composes with claudeSkills — both enabled ships all 4 skills", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-claude-skills-both",
      features: ["claudeSkills", "claudeSkillsWriting"],
    });
    const project = projectPath("test-claude-skills-both");
    for (const skill of [
      "zudo-doc-design-system",
      "zudo-doc-translate",
      "zudo-doc-version-bump",
      "zudo-doc-writing",
    ]) {
      expect(
        await fs.pathExists(
          path.join(project, `.claude/skills/${skill}/SKILL.md`),
        ),
      ).toBe(true);
    }
  });

  it("ships nothing when disabled", async () => {
    await scaffold(baseChoices);
    expect(
      await fs.pathExists(projectPath("test-doc", ".claude/skills")),
    ).toBe(false);
  });
});

describe("scaffold — changelog feature", () => {
  it("writes a starter src/content/docs/changelog/index.mdx", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-changelog",
      features: ["changelog"],
    });
    expect(
      await fs.pathExists(
        projectPath("test-changelog", "src/content/docs/changelog/index.mdx"),
      ),
    ).toBe(true);
  });

  it("also seeds the secondary-language changelog when i18n is on", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-changelog-i18n",
      features: ["changelog", "i18n"],
    });
    expect(
      await fs.pathExists(
        projectPath(
          "test-changelog-i18n",
          "src/content/docs-ja/changelog/index.mdx",
        ),
      ),
    ).toBe(true);
  });

  it("seeds single-page changelogs for every explicit locale with JA/English placeholder prose", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-changelog-ja-de",
      features: ["changelog"],
      additionalLangs: ["ja", "de"],
    });
    const ja = await fs.readFile(
      projectPath("test-changelog-ja-de", "src/content/docs-ja/changelog/index.mdx"),
      "utf-8",
    );
    const de = await fs.readFile(
      projectPath("test-changelog-ja-de", "src/content/docs-de/changelog/index.mdx"),
      "utf-8",
    );
    expect(ja).toContain("## 未リリース");
    expect(de).toContain("## Unreleased");
    expect(de).not.toContain("## 未リリース");
  });

  it("seeds nested per-package pages, a landing page, and dropdown config", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-multi-changelog",
      features: ["changelog"],
      changelogPackages: ["core", "123"],
    });
    const project = projectPath("test-multi-changelog");
    const landing = await fs.readFile(
      path.join(project, "src/content/docs/changelog/index.mdx"),
      "utf-8",
    );
    const numericPage = await fs.readFile(
      path.join(project, "src/content/docs/changelog/123/index.mdx"),
      "utf-8",
    );
    const config = await fs.readFile(
      path.join(project, "zfb.config.ts"),
      "utf-8",
    );
    const claude = await fs.readFile(path.join(project, "CLAUDE.md"), "utf-8");

    expect(landing).toContain("description: Release notes for each package.");
    expect(landing).toContain('<CategoryNav category="changelog" />');
    expect(landing).not.toContain("# Changelog");
    expect(numericPage).toContain('title: "123"');
    expect(numericPage).toContain("sidebar_position: 2");
    expect(numericPage).toContain("## Unreleased");
    expect(numericPage).not.toMatch(/^# /m);
    expect(config).toContain('categoryMatch: "changelog"');
    expect(config).toContain('path: "/docs/changelog/core"');
    expect(config).toContain('path: "/docs/changelog/123"');
    expect(claude).toContain(
      "Changelog pages at `/docs/changelog/<slug>` — one per package: core, 123",
    );
  });

  it("mirrors nested per-package pages in the secondary locale", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-multi-changelog-i18n",
      features: ["changelog", "i18n"],
      changelogPackages: ["core", "cli"],
    });
    for (const slug of ["core", "cli"]) {
      expect(
        await fs.pathExists(
          projectPath("test-multi-changelog-i18n", `src/content/docs-ja/changelog/${slug}/index.mdx`),
        ),
      ).toBe(true);
    }
    const landing = await fs.readFile(
      projectPath("test-multi-changelog-i18n", "src/content/docs-ja/changelog/index.mdx"),
      "utf-8",
    );
    expect(landing).toContain("パッケージごとのリリースノート。");
  });

  it("mirrors nested per-package pages in every explicit locale", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-multi-changelog-ja-de",
      features: ["changelog"],
      additionalLangs: ["ja", "de"],
      changelogPackages: ["core", "cli"],
    });
    for (const locale of ["ja", "de"]) {
      const localeRoot = projectPath(
        "test-multi-changelog-ja-de",
        `src/content/docs-${locale}/changelog`,
      );
      expect(await fs.pathExists(path.join(localeRoot, "index.mdx"))).toBe(true);
      for (const slug of ["core", "cli"]) {
        expect(
          await fs.pathExists(path.join(localeRoot, slug, "index.mdx")),
        ).toBe(true);
      }
    }
    const deLanding = await fs.readFile(
      projectPath(
        "test-multi-changelog-ja-de",
        "src/content/docs-de/changelog/index.mdx",
      ),
      "utf-8",
    );
    expect(deLanding).toContain("Release notes for each package.");
    expect(deLanding).not.toContain("パッケージごとのリリースノート。");
  });

  it("removes the body-level H1 from the single changelog starter", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-single-changelog-no-h1",
      features: ["changelog"],
    });
    const content = await fs.readFile(
      projectPath("test-single-changelog-no-h1", "src/content/docs/changelog/index.mdx"),
      "utf-8",
    );
    expect(content).not.toMatch(/^# /m);
    expect(content).toContain("## Unreleased");
  });

  it("auto-enables changelog and warns when packages override --no-changelog", async () => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    await scaffold({
      ...baseChoices,
      projectName: "test-multi-changelog-no-changelog",
      features: [],
      changelogPackages: ["core"],
      explicitlyDisabledFeatures: ["changelog"],
    });
    expect(warning).toHaveBeenCalledWith(
      "changelog-packages requires changelog; enabling it despite --no-changelog",
    );
    expect(
      await fs.pathExists(
        projectPath("test-multi-changelog-no-changelog", "src/content/docs/changelog/core/index.mdx"),
      ),
    ).toBe(true);
    warning.mockRestore();
  });

  it("does not write a changelog directory when disabled", async () => {
    await scaffold(baseChoices);
    expect(
      await fs.pathExists(projectPath("test-doc", "src/content/docs/changelog")),
    ).toBe(false);
  });

  it("seeds the JA starter (## 未リリース) into the primary changelog page for a ja-default project (i18n off)", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-changelog-ja-default",
      defaultLang: "ja",
      features: ["changelog"],
    });
    const changelogPath = projectPath(
      "test-changelog-ja-default",
      "src/content/docs/changelog/index.mdx",
    );
    expect(await fs.pathExists(changelogPath)).toBe(true);
    const content = await fs.readFile(changelogPath, "utf-8");
    expect(content.includes("## 未リリース")).toBe(true);
  });
});

describe("scaffold — every-feature manifest is exactly base + the documented per-feature deltas", () => {
  it("all-on scaffold emits exactly the expected 34-file set", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-all-on",
      features: ALL_FEATURES,
      mcpDeploy: "cloudflare",
    });
    const files = await listFiles(projectPath("test-all-on"));
    const expected = [
      ".codex/.gitkeep",
      ".claude/skills/zudo-doc-design-system/SKILL.md",
      ".claude/skills/zudo-doc-translate/SKILL.md",
      ".claude/skills/zudo-doc-version-bump/SKILL.md",
      ".claude/skills/zudo-doc-writing/SKILL.md",
      ".gitignore",
      "AGENTS.md",
      "AUTHORING.md",
      "CLAUDE.md",
      "package.json",
      "pages/[locale]/docs/[[...slug]].tsx",
      "pages/docs/[[...slug]].tsx",
      "pages/index.tsx",
      "pnpm-workspace.yaml",
      "README.md",
      "public/favicon-16x16.png",
      "public/favicon-32x32.png",
      "public/favicon.ico",
      "public/favicon.svg",
      "scripts/stage-cloudflare-base.mjs",
      "scripts/check-links.js",
      "scripts/setup-doc-skill.sh",
      "src/config/tag-vocabulary.ts",
      "src/content/docs-ja/changelog/index.mdx",
      "src/content/docs-ja/getting-started/index.mdx",
      "src/content/docs-ja/getting-started/installation.mdx",
      "src/content/docs-ja/getting-started/introduction.mdx",
      "src/content/docs/changelog/index.mdx",
      "src/content/docs/getting-started/index.mdx",
      "src/content/docs/getting-started/installation.mdx",
      "src/content/docs/getting-started/introduction.mdx",
      "src/styles/global.css",
      "tsconfig.json",
      "zfb.config.ts",
      "cloudflare.config.ts",
    ].sort();
    expect(files).toEqual(expected);
    const config = await fs.readFile(
      projectPath("test-all-on", "zfb.config.ts"),
      "utf-8",
    );
    expect(config).not.toContain("children:");
    expect(config).not.toContain("findInPage");
  });
});

describe("scaffold — zfb.config.ts content shape (integration with generateZfbConfig)", () => {
  // Deep field-mapping coverage lives in zfb-config-gen.test.ts (a pure-
  // function unit test against generateZfbConfig() directly). These tests
  // only check that scaffold() writes exactly what that function returns,
  // plus the top-level shape guarantees the locked spec calls out.
  it("barebone emits a near-empty zudoDoc({...}) without an inert GitHub header item", async () => {
    await scaffold(baseChoices);
    const config = await fs.readFile(projectPath("test-doc", "zfb.config.ts"), "utf-8");
    expect(config).toMatch(/^import \{ defineConfig \} from "zfb\/config";$/m);
    expect(config).toMatch(/^import \{ zudoDoc \} from "@takazudo\/zudo-doc\/config";$/m);
    expect(config).toContain("export default defineConfig(");
    expect(config).toContain("zudoDoc({");
    expect(config).toContain('siteName: "Test Doc"');
    expect(config).not.toContain('component: "github-link"');
    expect(config).not.toContain("headerRightItems:");
    // Highlighting is package-preset-owned. The generated project delegates to
    // zudoDoc() and must not freeze an inline/dual-theme renderer config.
    for (const token of [
      "codeHighlight",
      "themeLight",
      "themeDark",
      "themesDir",
      "base16-ocean.light",
      "base16-ocean.dark",
    ]) {
      expect(config).not.toContain(token);
    }
    // Nothing feature-specific should appear in a zero-feature scaffold.
    for (const token of [
      "docHistory",
      "llmsTxt",
      "agentExport:",
      "copyMarkdown:",
      "mcp:",
      "docSources",
      "claudeResources",
      "codexResources",
      "designTokenPanel",
      "dynamicPageTransition",
      "clientRouterFallback",
      "tagGovernance",
      "footer:",
      "versions:",
      "findInPage",
    ]) {
      expect(config).not.toContain(token);
    }
  });

  it("enables dynamic transitions without pinning the router fallback", async () => {
    await scaffold({ ...baseChoices, features: ["dynamicPageTransition"] });
    const config = await fs.readFile(projectPath("test-doc", "zfb.config.ts"), "utf-8");
    expect(config).toContain("dynamicPageTransition: true");
    expect(config).not.toContain("clientRouterFallback");
  });

  it("scaffolds the GitHub header item when a usable GitHub URL is configured", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-github-header",
      githubUrl: "  https://github.com/x/y  ",
    });
    const config = await fs.readFile(
      projectPath("test-github-header", "zfb.config.ts"),
      "utf-8",
    );
    expect(config).toContain('githubUrl: "https://github.com/x/y"');
    expect(config).toContain('component: "github-link"');
  });

  it("does NOT emit inline plugins, collections, or zod (all delegated to the package)", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-no-inline",
      features: ALL_FEATURES,
      mcpDeploy: "cloudflare",
    });
    const config = await fs.readFile(
      projectPath("test-no-inline", "zfb.config.ts"),
      "utf-8",
    );
    expect(config).not.toContain("collections:");
    expect(config).not.toContain("plugins:");
    expect(config).not.toContain('from "zod"');
    expect(config).not.toContain("directiveVocabulary");
  });

  it("only user-chosen (diff-from-default) fields appear — e.g. docHistory selected but sidebarResizer not", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-partial",
      features: ["docHistory"],
    });
    const config = await fs.readFile(
      projectPath("test-partial", "zfb.config.ts"),
      "utf-8",
    );
    expect(config).toContain("docHistory: true");
    expect(config).not.toContain("sidebarResizer");
    expect(config).not.toContain("sidebarToggle");
    expect(config).not.toContain("designTokenPanel");
    // #4286: `bundleZdtp` has no CLI flag and no `DEFAULT_MIRROR` entry — a
    // barebone scaffold must never emit it (same diff-from-default reasoning
    // as `designTokenPanel` above).
    expect(config).not.toContain("bundleZdtp");
  });

  it("emits the codex docSources preset entry and Codex header navigation when selected", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-codex-docs",
      features: ["codexDocs"],
    });
    const config = await fs.readFile(
      projectPath("test-codex-docs", "zfb.config.ts"),
      "utf-8",
    );
    expect(config).toContain("docSources: [");
    expect(config).toContain('id: "codex"');
    expect(config).toContain('preset: "codex"');
    expect(config).toContain('root: ".codex"');
    expect(config).not.toContain("codexResources");
    expect(config).toContain('label: "Codex"');
    expect(config).toContain('path: "/docs/codex"');
    expect(config).toContain('categoryMatch: "codex"');
    expect(config).toContain("versioned: false");
  });

  it("src/content.config.ts is NOT emitted (content config lives in zfb.config.ts)", async () => {
    await scaffold(baseChoices);
    expect(
      await fs.pathExists(projectPath("test-doc", "src/content.config.ts")),
    ).toBe(false);
  });
});

describe("scaffold — package-injected routes are never emitted as project files", () => {
  it.each([
    "pages/404.tsx",
    "pages/sitemap.xml.tsx",
    "pages/docs/tags/index.tsx",
    "pages/docs/tags/[tag].tsx",
    "pages/v/[version]/docs/[[...slug]].tsx",
    "pages/api/ai-chat.tsx",
  ])(
    "%s is absent even with every route-affecting feature on (docTags, versioning, tagGovernance)",
    async (rel) => {
      await scaffold({
        ...baseChoices,
        projectName: "test-injected-routes",
        features: ["docTags", "versioning", "tagGovernance", "search"],
      });
      expect(
        await fs.pathExists(projectPath("test-injected-routes", rel)),
      ).toBe(false);
    },
  );
});

describe("scaffold — .gitignore docSources output", () => {
  it("ignores each source mount (default + locale trees) and public/doc-sources/", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-doc-sources-ignore",
      features: ["claudeCodeDocs", "codexDocs", "i18n"],
    });
    const lines = (
      await fs.readFile(projectPath("test-doc-sources-ignore", ".gitignore"), "utf-8")
    )
      .split("\n")
      .map((line) => line.trim());
    for (const line of [
      "# Generated docSources output",
      "src/content/docs/claude/",
      "src/content/docs-ja/claude/",
      "src/content/docs/codex/",
      "src/content/docs-ja/codex/",
      "public/doc-sources/",
    ]) {
      expect(lines).toContain(line);
    }
  });

  it("seeds missing preset roots so a fresh project builds", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-doc-sources-roots",
      features: ["claudeCodeDocs", "codexDocs"],
    });
    for (const rel of [".claude/.gitkeep", ".codex/.gitkeep"]) {
      expect(await fs.pathExists(projectPath("test-doc-sources-roots", rel))).toBe(true);
    }
    await scaffold(baseChoices);
    expect(await fs.pathExists(projectPath("test-doc", ".claude"))).toBe(false);
    expect(await fs.pathExists(projectPath("test-doc", ".codex"))).toBe(false);
  });

  it("emits no docSources ignore block when no source is configured", async () => {
    await scaffold(baseChoices);
    const gitignore = await fs.readFile(projectPath("test-doc", ".gitignore"), "utf-8");
    expect(gitignore).not.toContain("docSources");
    expect(gitignore).not.toContain("doc-sources");
    expect(gitignore).not.toContain("src/content/docs/");
  });
});

describe("scaffold — .gitignore base blocks", () => {
  it("always ignores node_modules, dist, .zfb, .zfb-build/, .env*, and .cloudflare/", async () => {
    await scaffold(baseChoices);
    const gitignore = await fs.readFile(projectPath("test-doc", ".gitignore"), "utf-8");
    for (const line of [
      "node_modules",
      "dist",
      ".zfb",
      ".zfb-build/",
      ".env",
      ".cloudflare/",
    ]) {
      expect(gitignore).toContain(line);
    }
  });

  it("keeps ignoring the legacy route-source staging directory (written before #4838)", async () => {
    await scaffold(baseChoices);
    const gitignore = await fs.readFile(projectPath("test-doc", ".gitignore"), "utf-8");
    // Exact-line check, not a substring — `.zudo-doc.json` (the committed
    // eject/theme-cli provenance marker) legitimately contains `.zudo-doc` and
    // must never be confused with the retired `.zudo-doc/` build-artifact entry.
    const lines = gitignore.split("\n").map((line) => line.trim());
    expect(lines).toContain(".zudo-doc/");
  });

  it("never emits Tauri build-artifact entries", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-no-tauri-gi",
      features: ALL_FEATURES,
      mcpDeploy: "cloudflare",
    });
    const gitignore = await fs.readFile(
      projectPath("test-no-tauri-gi", ".gitignore"),
      "utf-8",
    );
    expect(gitignore).not.toContain("src-tauri");
  });
});

describe("scaffold — pnpm trust exclusion", () => {
  it("limits trust exclusions to @takazudo packages and the existing undici-types version", async () => {
    await scaffold(baseChoices);
    expect(await fs.pathExists(projectPath("test-doc", ".npmrc"))).toBe(false);
    const workspace = await fs.readFile(
      projectPath("test-doc", "pnpm-workspace.yaml"),
      "utf-8",
    );
    expect(workspace).not.toContain("trustPolicy:");
    expect(workspace).toContain(
      'trustPolicyExclude:\n  - "@takazudo/*"\n  - undici-types@6.21.0\nallowBuilds:\n',
    );
    expect(workspace).not.toContain("trustPolicyIgnoreAfter");
  });
});

describe("scaffold — pnpm-workspace.yaml (#2923)", () => {
  it("disables pnpm 11's minimumReleaseAge gate", async () => {
    await scaffold(baseChoices);
    const workspaceYaml = await fs.readFile(
      projectPath("test-doc", "pnpm-workspace.yaml"),
      "utf-8",
    );
    expect(workspaceYaml).toContain("minimumReleaseAge: 0");
  });

  it("is emitted regardless of the chosen package manager", async () => {
    await scaffold({ ...baseChoices, projectName: "test-npm-pm", packageManager: "npm" });
    const workspaceYaml = await fs.readFile(
      projectPath("test-npm-pm", "pnpm-workspace.yaml"),
      "utf-8",
    );
    expect(workspaceYaml).toContain("minimumReleaseAge: 0");
  });

  it("is SKIPPED when scaffolding into an existing pnpm monorepo (never nest a workspace boundary, codex-review finding), and warns the user to disable the gate in the parent workspace", async () => {
    // tempDir (cwd, set up by the outer beforeEach) stands in for a parent
    // monorepo root — e.g. scaffolding into `apps/docs/` under a workspace
    // that already owns a pnpm-workspace.yaml.
    await fs.outputFile(
      path.join(tempDir, "pnpm-workspace.yaml"),
      "packages:\n  - packages/*\n",
    );
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    await scaffold({ ...baseChoices, projectName: "test-nested-ws" });
    expect(
      await fs.pathExists(projectPath("test-nested-ws", "pnpm-workspace.yaml")),
    ).toBe(false);
    // Skipping silently would leave the scaffold blocked by the parent's
    // minimumReleaseAge default — instead the user is told to disable it there
    // (codex-review #2920 follow-up).
    const warned = warnSpy.mock.calls.some((c) =>
      String(c[0]).includes("minimumReleaseAge: 0"),
    );
    expect(warned).toBe(true);
    warnSpy.mockRestore();
  });
});

describe("scaffold — tsconfig.json extends the package base config", () => {
  it("extends @takazudo/zudo-doc/tsconfig.base.json and keeps only the project path alias", async () => {
    await scaffold(baseChoices);
    const tsconfig = await fs.readJson(projectPath("test-doc", "tsconfig.json"));
    expect(tsconfig.extends).toBe("@takazudo/zudo-doc/tsconfig.base.json");
    expect(tsconfig.include).toEqual(["src", "pages", "zfb.config.ts"]);
    // No baseUrl (TS5102 under TypeScript 7 — #4558): the alias target is
    // explicitly relative, so it resolves against this tsconfig's directory.
    expect(tsconfig.compilerOptions).not.toHaveProperty("baseUrl");
    expect(tsconfig.compilerOptions.paths["@/*"]).toEqual(["./src/*"]);
    expect(tsconfig.compilerOptions.paths).not.toHaveProperty("react");
    expect(tsconfig.compilerOptions.paths).not.toHaveProperty("react/jsx-runtime");
    expect(tsconfig.compilerOptions.paths).not.toHaveProperty("react-dom");
  });

  it("does NOT carry the old 183-line inline zfb/config ambient shim block", async () => {
    await scaffold(baseChoices);
    const tsconfig = await fs.readFile(projectPath("test-doc", "tsconfig.json"), "utf-8");
    expect(tsconfig).not.toContain("declare module");
    expect(tsconfig).not.toContain("#doc-history-meta");
  });
});

describe("scaffold — global.css", () => {
  it("imports public package styles in order and uses the zudo-wind root override contract", async () => {
    await scaffold(baseChoices);
    const css = await fs.readFile(projectPath("test-doc", "src/styles/global.css"), "utf-8");
    const importOrder = [
      "@takazudo/zudo-doc/theme.css",
      "@takazudo/zudo-doc/content.css",
      "@takazudo/zudo-doc/page-loading.css",
      "@takazudo/zudo-doc/features.css",
    ];
    let lastIndex = -1;
    for (const imp of importOrder) {
      const idx = css.indexOf(imp);
      expect(idx, `${imp} must appear`).toBeGreaterThan(-1);
      expect(idx, `${imp} must appear in order`).toBeGreaterThan(lastIndex);
      lastIndex = idx;
    }
    expect(css).toContain("@layer zw-reset, zd-flow;");
    expect(css).toContain(":root {");
    expect(css).not.toContain("tailwindcss/");
    expect(css).not.toContain("safelist.css");
    expect(css).not.toContain("@source");
    expect(css).not.toContain("@theme");
  });

  it("does NOT import @takazudo/zdtp/styles.css when designTokenPanel is off", async () => {
    // The base template's header comment DOCUMENTS the conditional import
    // (mentions the literal string in prose) even when the feature is off —
    // assert on the actual `@import` statement, not a bare substring match.
    await scaffold(baseChoices);
    const css = await fs.readFile(projectPath("test-doc", "src/styles/global.css"), "utf-8");
    expect(css).not.toContain('@import "@takazudo/zdtp/styles.css";');
  });

  it("inserts the public @takazudo/zdtp/styles.css import after the package theme when enabled", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-zdtp-css",
      features: ["designTokenPanel"],
    });
    const css = await fs.readFile(
      projectPath("test-zdtp-css", "src/styles/global.css"),
      "utf-8",
    );
    expect(css).toContain(
      '@import "@takazudo/zudo-doc/theme.css";\n@import "@takazudo/zdtp/styles.css";',
    );
  });
});

describe("scaffold — every docHistory × i18n route stub threads chrome bindings", () => {
  it.each([
    { docHistory: false, i18n: false },
    { docHistory: true, i18n: false },
    { docHistory: false, i18n: true },
    { docHistory: true, i18n: true },
  ])(
    "emits the exact merged binding shape for docHistory=$docHistory, i18n=$i18n",
    async ({ docHistory, i18n }) => {
      const projectName =
        `test-bindings-dh-${docHistory ? "on" : "off"}` +
        `-i18n-${i18n ? "on" : "off"}`;
      const features: UserChoices["features"] = [
        ...(docHistory ? ["docHistory"] : []),
        ...(i18n ? ["i18n"] : []),
      ];
      await scaffold({ ...baseChoices, projectName, features });

      const stubPaths = [
        "pages/docs/[[...slug]].tsx",
        ...(i18n ? ["pages/[locale]/docs/[[...slug]].tsx"] : []),
      ];
      for (const stubPath of stubPaths) {
        const stub = await fs.readFile(
          projectPath(projectName, stubPath),
          "utf-8",
        );
        expect(stub).toContain(
          'import { chromeBindings } from "virtual:zudo-doc-chrome-bindings";',
        );

        const docHistoryImport =
          'import { DocHistoryBoundary as DocHistory } from "@takazudo/zudo-doc/doc-history-area";';
        if (docHistory) {
          // The real component stays statically reachable by zfb's island
          // scanner, while the spread preserves every configured host slot.
          expect(stub).toContain(docHistoryImport);
          expect(stub).toContain(
            'import { defineChromeBindings } from "@takazudo/zudo-doc/chrome-bindings";',
          );
          expect(stub).toContain(
            `const loadPage = createChromeLoader(payload, {
  ...chromeBindings,
  ...defineChromeBindings({ DocHistory }),
});`,
          );
          expect(stub).not.toContain("DocHistory as unknown as");
        } else {
          expect(stub).not.toContain(docHistoryImport);
          expect(stub).toContain(
            "const loadPage = createChromeLoader(payload, chromeBindings);",
          );
        }
      }

      expect(
        await fs.pathExists(
          projectPath(projectName, "pages/[locale]/docs/[[...slug]].tsx"),
        ),
      ).toBe(i18n);
    },
  );
});

describe("scaffold — bodyFootUtil auto-enables docHistory (#1795 behavior, re-targeted to zfb.config.ts)", () => {
  it("silently enables docHistory when bodyFootUtil is selected without it", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-body-foot",
      features: ["bodyFootUtil"],
    });
    const config = await fs.readFile(
      projectPath("test-body-foot", "zfb.config.ts"),
      "utf-8",
    );
    expect(config).toContain("docHistory: true");
    expect(config).toContain("bodyFootUtilArea: {");

    const pkg = await fs.readJson(projectPath("test-body-foot", "package.json"));
    expect(pkg.scripts["dev:zfb:network"]).toBe("zfb dev --host 0.0.0.0");
    expect(pkg.scripts["dev:network"]).toBe(
      "run-parallel dev:zfb:network dev:history",
    );
  });
});

describe("scaffold — CLAUDE.md generation", () => {
  it("creates CLAUDE.md with the current engines and generated-project commands", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-claudemd",
      features: ["search"],
    });
    const content = await fs.readFile(projectPath("test-claudemd", "CLAUDE.md"), "utf-8");
    expect(content).toContain("# Test Claudemd");
    expect(content).toContain("zudo-doc");
    expect(content).toContain("**zfb**");
    expect(content).toContain("pnpm dev");
    expect(content).toContain("pnpm build");
    expect(content).toContain("MDX content");
    expect(content).toContain("**zudo-react**");
    expect(content).toContain("**zudo-wind**");
    expect(content).not.toContain("Tailwind CSS v4");
    expect(content).not.toContain("Preact islands");
  });

  it("describes the minimal shape: one config file, package owns the rest", async () => {
    await scaffold(baseChoices);
    const content = await fs.readFile(projectPath("test-doc", "CLAUDE.md"), "utf-8");
    const introduction = await fs.readFile(
      projectPath("test-doc", "src/content/docs/getting-started/introduction.mdx"),
      "utf-8",
    );
    expect(content).toContain("zfb.config.ts");
    expect(content).toContain("node_modules/@takazudo/zudo-doc");
    expect(content).toContain("zudo-doc eject");
    expect(content).toContain("defineChromeBindings");
    expect(content).toContain("headerRightComponents");
    expect(content).toContain("do not fork a route stub");
    expect(content).toContain("**zfb semantic highlighting**");
    expect(content).toContain("**zudo-react**");
    expect(content).toContain("**zudo-wind**");
    expect(content).toContain("@takazudo/zudo-doc/*.css");
    expect(content).toContain(":root");
    expect(content).not.toContain("@theme");
    expect(content).toContain("@takazudo/zfb-md-wasm");
    expect(content).not.toContain("**Shiki**");
    expect(content).not.toContain("syntect");
    expect(introduction).toContain("zudo-react, zudo-wind, and MDX");
    expect(introduction).not.toContain("Tailwind CSS");
  });

  it("does NOT reference deleted directories (src/components/, pages/lib/*, src/layouts/)", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-claudemd-2",
      features: ALL_FEATURES,
      mcpDeploy: "cloudflare",
    });
    const content = await fs.readFile(
      projectPath("test-claudemd-2", "CLAUDE.md"),
      "utf-8",
    );
    expect(content).not.toContain("src/components/admonitions");
    expect(content).not.toContain("pages/lib/");
    expect(content).not.toContain("src/layouts/");
  });

  it("includes an i18n section (with the two self-contained-stub note) only when i18n is enabled", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-claudemd-i18n",
      features: ["i18n", "search"],
    });
    const withI18n = await fs.readFile(
      projectPath("test-claudemd-i18n", "CLAUDE.md"),
      "utf-8",
    );
    expect(withI18n).toContain("## i18n");
    expect(withI18n).toContain("docs-ja");

    await scaffold({
      ...baseChoices,
      projectName: "test-claudemd-no-i18n",
      features: ["search"],
    });
    const without = await fs.readFile(
      projectPath("test-claudemd-no-i18n", "CLAUDE.md"),
      "utf-8",
    );
    expect(without).not.toContain("## i18n");
  });

  it("lists enabled features by name", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-claudemd-features",
      features: ["search", "docHistory", "llmsTxt"],
    });
    const content = await fs.readFile(
      projectPath("test-claudemd-features", "CLAUDE.md"),
      "utf-8",
    );
    expect(content).toContain("## Enabled Features");
    expect(content).toContain("**search**");
    expect(content).toContain("**docHistory**");
    expect(content).toContain("**llmsTxt**");
    // search ships as zudo-doc's own self-contained widget, not Pagefind (#3716).
    expect(content).toContain("**search** — Full-text search");
    expect(content).not.toContain("Pagefind");
  });

  it("uses the correct package manager in commands", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-claudemd-npm",
      features: ["search"],
      packageManager: "npm",
    });
    const content = await fs.readFile(
      projectPath("test-claudemd-npm", "CLAUDE.md"),
      "utf-8",
    );
    expect(content).toContain("npm run dev");
    expect(content).toContain("npm run build");
    expect(content).not.toContain("pnpm");
  });

  it("describes the two-process dev command only when docHistory is enabled (#2926)", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-claudemd-doc-history",
      features: ["docHistory"],
    });
    const withDocHistory = await fs.readFile(
      projectPath("test-claudemd-doc-history", "CLAUDE.md"),
      "utf-8",
    );
    expect(withDocHistory).toContain("doc-history API server (port 4322)");
    expect(withDocHistory).toContain("run-parallel");
    expect(withDocHistory).toContain("pnpm dev:zfb");
    expect(withDocHistory).toContain("pnpm dev:history");
    expect(withDocHistory).toContain("pnpm dev:network");
    expect(withDocHistory).toContain("pnpm dev:zfb:network");
    expect(withDocHistory).toContain("**Trusted networks only:**");
    expect(withDocHistory).toContain(
      "UNPUBLISHED local commits — to anyone on the LAN via the `/doc-history/*` proxy",
    );
    expect(withDocHistory).toContain("pnpm run dev:zfb <flags>");

    await scaffold(baseChoices);
    const without = await fs.readFile(
      projectPath("test-doc", "CLAUDE.md"),
      "utf-8",
    );
    expect(without).not.toContain("doc-history API server");
    expect(without).not.toContain("run-parallel");
    expect(without).toContain("zfb dev server (port 4321)");
    expect(without).not.toContain("dev:network");
    expect(without).not.toContain("Trusted networks only");
  });

  it.each([
    ["npm", "npm run dev:zfb -- <flags>"],
    ["yarn", "yarn run dev:zfb <flags>"],
    ["bun", "bun run dev:zfb <flags>"],
  ] as const)(
    "documents how to pass zfb flags with %s",
    async (packageManager, command) => {
      const projectName = `test-claudemd-flags-${packageManager}`;
      await scaffold({
        ...baseChoices,
        projectName,
        packageManager,
        features: ["docHistory"],
      });
      const content = await fs.readFile(
        projectPath(projectName, "CLAUDE.md"),
        "utf-8",
      );
      expect(content).toContain(`\`${command}\``);
    },
  );

  it("documents the docSources watcher in the dev commands when a source is configured", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-claudemd-doc-sources",
      features: ["codexDocs"],
    });
    const content = await fs.readFile(
      projectPath("test-claudemd-doc-sources", "CLAUDE.md"),
      "utf-8",
    );
    expect(content).toContain("`zudo-doc sources watch`");
    expect(content).toContain("pnpm dev:sources");
    expect(content).toContain("run-parallel");
    expect(content).not.toContain("doc-history API server");
    expect(content).not.toContain("Trusted networks only");
    expect(content).toContain("`/docs/codex/`");
  });

  it("documents the built-in MDX components the seed content uses (CategoryNav) (#2703)", async () => {
    await scaffold(baseChoices);
    const content = await fs.readFile(
      projectPath("test-doc", "CLAUDE.md"),
      "utf-8",
    );
    expect(content).toContain("### Built-in MDX components");
    expect(content).toContain("CategoryNav");
    expect(content).toContain("/docs/components/");
  });
});

describe("scaffold — generated package.json", () => {
  it("scripts: emits dev/build/preview/check/check:links/check:images by default — no check:html, gen:z-index, or check:z-index", async () => {
    await scaffold(baseChoices);
    const pkg = await fs.readJson(projectPath("test-doc", "package.json"));
    expect(pkg.scripts).toEqual({
      dev: "zfb dev",
      build: "zfb build",
      preview: "zfb preview",
      check: "zfb check",
      "check:links": "node scripts/check-links.js",
      "check:images": "zudo-doc check images",
    });
  });

  it("emits the Node 26.15.0 engine floor without an upper bound", async () => {
    await scaffold(baseChoices);
    const pkg = await fs.readJson(projectPath("test-doc", "package.json"));
    expect(pkg.engines).toEqual({ node: ">=26.15.0" });
    // The Node.js types must describe the runtime major that engines requires.
    expect(pkg.devDependencies["@types/node"]).toMatch(/^\^26\./);
  });

  it("seeds the installation doc with the Node 26.15.0 floor, both locales", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-node-floor",
      features: ["i18n"],
    });
    const en = await fs.readFile(
      projectPath(
        "test-node-floor",
        "src/content/docs/getting-started/installation.mdx",
      ),
      "utf-8",
    );
    expect(en).toContain("**Node.js 26.15.0** or later");
    expect(en).not.toContain("Node.js 18");
    const ja = await fs.readFile(
      projectPath(
        "test-node-floor",
        "src/content/docs-ja/getting-started/installation.mdx",
      ),
      "utf-8",
    );
    expect(ja).toContain("**Node.js 26.15.0** 以降");
    expect(ja).not.toContain("Node.js 18");
  });

  it("does NOT include html-validate in devDependencies", async () => {
    await scaffold(baseChoices);
    const pkg = await fs.readJson(projectPath("test-doc", "package.json"));
    expect(pkg.devDependencies["html-validate"]).toBeUndefined();
  });

  it("does NOT include @types/react in devDependencies", async () => {
    // The shared tsconfig base selects zfb's owned JSX runtime, so generated
    // source has no need for the global React JSX namespace.
    await scaffold(baseChoices);
    const pkg = await fs.readJson(projectPath("test-doc", "package.json"));
    expect(pkg.devDependencies["@types/react"]).toBeUndefined();
  });

  it("includes the required zfb packages and @takazudo/zudo-doc unconditionally, but NOT @takazudo/zdtp or diff", async () => {
    // `diff` is gated on docHistory, not unconditional — @takazudo/zudo-doc's
    // doc-history route now loads it via a rejection-handled `import("diff")`
    // that stays non-build-fatal with the package absent (#4206 / #4209), so a
    // barebone project (docHistory off, no bodyFootUtil) must not carry it.
    // See the docHistory-gating test below for the ON case. @takazudo/zdtp is
    // NOT in that class any more either: it was unconditional under #2668
    // because the chrome-derive seam's static DesignTokenPanelBootstrap import
    // reached `@takazudo/zdtp/constants`, but #4018 vendored those constants
    // into @takazudo/zudo-doc, leaving only a rejection-handled
    // `import("@takazudo/zdtp")` that builds fine with the package absent —
    // so the dep is now gated on designTokenPanel (#4009). See the paired
    // designTokenPanel case below.
    // @takazudo/zudo-doc-history-server is NOT in this set either — see the
    // metadata-feature gating test below.
    await scaffold(baseChoices);
    const pkg = await fs.readJson(projectPath("test-doc", "package.json"));
    expect(pkg.dependencies["@takazudo/zfb"]).toBe(ROOT_ZFB_PINS["@takazudo/zfb"]);
    expect(pkg.dependencies["@takazudo/zfb-runtime"]).toBe(
      ROOT_ZFB_PINS["@takazudo/zfb-runtime"],
    );
    // The default scaffold is pure static and emits no Worker-only routes or
    // adapter config. Consumers add a deploy-target adapter when they opt in.
    expect(pkg.dependencies["@takazudo/zfb-adapter-cloudflare"]).toBeUndefined();
    expect(pkg.dependencies["@modelcontextprotocol/sdk"]).toBeUndefined();
    expect(pkg.devDependencies.wrangler).toBeUndefined();
    expect(pkg.devDependencies.cf).toBeUndefined();
    const workspace = await fs.readFile(projectPath("test-doc", "pnpm-workspace.yaml"), "utf8");
    expect(workspace).not.toContain("onlyBuiltDependencies");
    expect(workspace).toContain("allowBuilds:\n  esbuild: true\n");
    expect(workspace).not.toContain("workerd");
    expect(pkg.dependencies["@takazudo/zfb-md-wasm"]).toBe(
      ROOT_ZFB_PINS["@takazudo/zfb-md-wasm"],
    );
    expect(pkg.dependencies["@takazudo/zudo-doc"]).toMatch(/^\^\d+\.\d+\.\d+/);
    expect(pkg.dependencies["diff"]).toBeUndefined();
    expect(pkg.dependencies["@takazudo/zdtp"]).toBeUndefined();
    expect(pkg.dependencies["preact"]).toBeUndefined();
    expect(pkg.dependencies["astro"]).toBeUndefined();
    expect(pkg.dependencies["shiki"]).toBeUndefined();
    expect(pkg.dependencies["@shikijs/transformers"]).toBeUndefined();
  });

  it("keeps static agent export independent of Cloudflare and MCP runtime dependencies", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-agent-export-only",
      features: ["agentExport"],
    });
    const project = projectPath("test-agent-export-only");
    const pkg = await fs.readJson(path.join(project, "package.json"));
    const config = await fs.readFile(
      path.join(project, "zfb.config.ts"),
      "utf-8",
    );
    const files = await listFiles(project);

    expect(config).toContain("agentExport: true");
    expect(config).not.toContain("copyMarkdown:");
    expect(config).not.toContain("mcp:");
    expect(config).not.toContain("adapter:");
    expect(pkg.dependencies["@takazudo/zfb-adapter-cloudflare"]).toBeUndefined();
    expect(pkg.dependencies["@modelcontextprotocol/sdk"]).toBeUndefined();
    expect(pkg.devDependencies.wrangler).toBeUndefined();
    expect(pkg.devDependencies.cf).toBeUndefined();
    expect(pkg.scripts.preview).toBe("zfb preview");
    expect(pkg.scripts.deploy).toBeUndefined();
    expect(files).not.toContain("cloudflare.config.ts");
    // README.md is part of every scaffold now; only MCP appends a deployment section.
    expect(
      await fs.readFile(path.join(project, "README.md"), "utf-8"),
    ).not.toContain("Cloudflare MCP deployment");
  });

  it("emits the locked Cloudflare Worker preset only when MCP is enabled", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-mcp-base",
    });
    await scaffold({
      ...baseChoices,
      projectName: "test-mcp-cloudflare",
      features: ["agentExport", "mcp"],
      mcpDeploy: "cloudflare",
    });
    const project = projectPath("test-mcp-cloudflare");
    const pkg = await fs.readJson(path.join(project, "package.json"));
    const basePkg = await fs.readJson(
      projectPath("test-mcp-base", "package.json"),
    );
    const config = await fs.readFile(path.join(project, "zfb.config.ts"), "utf-8");
    const cloudflareConfig = await fs.readFile(
      path.join(project, "cloudflare.config.ts"),
      "utf-8",
    );
    const readme = await fs.readFile(
      path.join(project, "README.md"),
      "utf-8",
    );
    const claude = await fs.readFile(
      path.join(project, "CLAUDE.md"),
      "utf-8",
    );
    const gitignore = await fs.readFile(
      path.join(project, ".gitignore"),
      "utf-8",
    );
    const files = await listFiles(project);
    const baseFiles = await listFiles(projectPath("test-mcp-base"));

    expect(config).toContain(
      'adapter: "@takazudo/zfb-adapter-cloudflare"',
    );
    expect(config).toContain("agentExport: true");
    expect(config).toContain("mcp: true");
    expect(pkg.dependencies["@takazudo/zfb-adapter-cloudflare"]).toBe(
      ROOT_ZFB_PINS["@takazudo/zfb-adapter-cloudflare"],
    );
    expect(pkg.dependencies["@modelcontextprotocol/sdk"]).toBe("1.32.3");
    expect(pkg.devDependencies.cf).toBe("1.4.0");
    expect(pkg.devDependencies.wrangler).toBeUndefined();
    const workspace = await fs.readFile(path.join(project, "pnpm-workspace.yaml"), "utf8");
    expect(workspace).not.toContain("onlyBuiltDependencies");
    expect(workspace).toContain("allowBuilds:\n  esbuild: true\n  workerd: true\n  sharp: true\n");
    expect(pkg.scripts.preview).toBe(
      "zfb-adapter-cloudflare package --mode preview && zfb preview",
    );
    expect(pkg.scripts["preview:worker"]).toBeUndefined();
    expect(pkg.scripts.build).toBe("zfb build && node scripts/stage-cloudflare-base.mjs");
    expect(pkg.scripts.deploy).toBe(
      "pnpm build && zfb-adapter-cloudflare package --mode production && cf deploy --prebuilt --mode production",
    );
    expect(
      Object.keys(pkg.dependencies)
        .filter((name) => basePkg.dependencies[name] === undefined)
        .sort(),
    ).toEqual([
      "@modelcontextprotocol/sdk",
      "@takazudo/zfb-adapter-cloudflare",
    ]);
    expect(
      Object.keys(pkg.devDependencies)
        .filter((name) => basePkg.devDependencies[name] === undefined)
        .sort(),
    ).toEqual(["cf"]);
    expect(
      Object.keys(pkg.scripts)
        .filter((name) => basePkg.scripts[name] === undefined)
        .sort(),
    ).toEqual(["deploy"]);
    expect(files.filter((file) => !baseFiles.includes(file)).sort()).toEqual([
      "cloudflare.config.ts",
      "scripts/stage-cloudflare-base.mjs",
    ]);
    expect(cloudflareConfig).toBe(
      [
        'import { bindings, defineConfig } from "cf/config";',
        'import * as entrypoint from "./dist/_worker.js" with { type: "cf-worker" };',
        "",
        "export default defineConfig({",
        "  worker: {",
        '    name: "test-mcp-cloudflare",',
        "    entrypoint,",
        '    compatibilityDate: "2024-12-01",',
        '    compatibilityFlags: ["nodejs_compat"],',
        "    env: { ASSETS: bindings.assets() },",
        '    assets: { notFoundHandling: "404-page", runWorkerFirst: false },',
        "  },",
        "});",
        "",
      ].join("\n"),
    );
    expect(gitignore).toContain(".cloudflare/");
    expect(claude).toContain("cf deploy --prebuilt");
    expect(claude).not.toMatch(/wrangler/i);
    expect(claude).toContain("deploy");
    expect(readme).toContain("siteUrl: \"https://docs.example.com\"");
    expect(readme).toContain("<siteUrl><base>/mcp");
    expect(readme).toContain("robots.txt");
    expect(readme).toContain("not authentication");
    expect(readme).not.toContain("takazudomodular");
    expect(readme).not.toContain("account_id");
    expect(readme).not.toContain("kv_namespaces");
    expect(readme).not.toContain("durable_objects");
    // Scope to the MCP section: the base README's Develop section also names
    // install/build and would otherwise satisfy the order check by itself.
    const mcpSection = readme.slice(readme.indexOf("## Cloudflare MCP deployment"));
    const workflowOrder = [
      mcpSection.indexOf("pnpm install"),
      mcpSection.indexOf("pnpm build"),
      mcpSection.indexOf("pnpm preview"),
      mcpSection.indexOf("pnpm exec cf auth login"),
      mcpSection.indexOf("pnpm deploy"),
      mcpSection.indexOf("### Connect an MCP client"),
    ];
    expect(workflowOrder.every((index) => index >= 0)).toBe(true);
    expect(workflowOrder).toEqual([...workflowOrder].sort((a, b) => a - b));
    const generatedText = await Promise.all(
      files
        .filter((file) => !/\.(?:png|ico)$/.test(file))
        .map((file) => fs.readFile(path.join(project, file), "utf-8")),
    );
    expect(generatedText.join("\n")).not.toMatch(
      /takazudomodular|account_id|kv_namespaces|durable_objects/i,
    );
  });

  it("stages non-root Cloudflare assets for nested bases without nesting the feed or moving the Worker", async () => {
    for (const [index, base] of ["/manual", "/manual/v1", "/docs/agent/manual"].entries()) {
      const projectName = `stage-base-${index}`;
      const segments = base.split("/").filter(Boolean);
      await scaffold({ ...baseChoices, projectName, features: ["mcp"], mcpDeploy: "cloudflare" });
      const project = projectPath(projectName);
      const target = path.join(project, "dist", ...segments);
      await fs.outputJson(path.join(target, "agent/v1/manifest.json"), { site: { base } });
      await fs.outputFile(path.join(project, "dist/docs/guide/index.html"), "<h1>Guide</h1>");
      await fs.outputFile(path.join(project, "dist/assets/site.css"), "body{}\n");
      await fs.outputFile(path.join(project, "dist/llms.txt"), "# Docs\n");
      await fs.outputFile(path.join(project, "dist/_worker.js"), "export default {};\n");
      const script = path.join(project, "scripts/stage-cloudflare-base.mjs");
      execFileSync("node", [script], { cwd: project });
      execFileSync("node", [script], { cwd: project });
      expect(await fs.readFile(path.join(target, "docs/guide/index.html"), "utf8")).toBe("<h1>Guide</h1>");
      expect(await fs.readFile(path.join(target, "assets/site.css"), "utf8")).toBe("body{}\n");
      expect(await fs.readFile(path.join(target, "llms.txt"), "utf8")).toBe("# Docs\n");
      expect(await fs.pathExists(path.join(target, "_worker.js"))).toBe(false);
      expect(await fs.pathExists(path.join(target, ...segments, "agent/v1/manifest.json"))).toBe(false);
    }
  });

  it("derives Worker names that satisfy Cloudflare Worker name limits", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "some_project.docs",
      features: ["mcp"],
      mcpDeploy: "cloudflare",
    });
    await scaffold({
      ...baseChoices,
      projectName: "a" + "b".repeat(69),
      features: ["mcp"],
      mcpDeploy: "cloudflare",
    });
    const workerName = async (projectName: string): Promise<string> => {
      const config = await fs.readFile(
        projectPath(projectName, "cloudflare.config.ts"),
        "utf-8",
      );
      return JSON.parse(/^ {4}name: (".*"),$/m.exec(config)?.[1] ?? "null");
    };
    const ordinary = { name: await workerName("some_project.docs") };
    const long = { name: await workerName("a" + "b".repeat(69)) };

    expect(ordinary.name).toBe("some-project-docs");
    expect(long.name).toHaveLength(63);
    expect(long.name).toMatch(/^[a-z0-9-]+$/);
    expect(long.name).not.toMatch(/^-|-$|--/);
  });

  it("includes diff when docHistory is enabled directly or via bodyFootUtil, but not for assetViewer alone", async () => {
    // The gated half of the case above (#4206 / #4209). bodyFootUtil forces
    // docHistory on before generatePackageJson() ever runs (see the
    // co-enable block near the top of scaffold()), so checking the docHistory
    // feature alone covers both the direct and indirect selection paths.
    await scaffold({
      ...baseChoices,
      projectName: "test-diff-dochistory",
      features: ["docHistory"],
    });
    const withDocHistory = await fs.readJson(
      projectPath("test-diff-dochistory", "package.json"),
    );
    expect(withDocHistory.dependencies["diff"]).toBe("^8.0.4 || ^9.0.0 || ^10.0.0");

    await scaffold({
      ...baseChoices,
      projectName: "test-diff-bodyfootutil",
      features: ["bodyFootUtil"],
    });
    const withBodyFootUtil = await fs.readJson(
      projectPath("test-diff-bodyfootutil", "package.json"),
    );
    expect(withBodyFootUtil.dependencies["diff"]).toBe("^8.0.4 || ^9.0.0 || ^10.0.0");

    // assetViewer reaches @takazudo/zudo-doc-history-server (see the test
    // below) but not the Compare view's `import("diff")`, so it must not
    // carry the dep on its own.
    await scaffold({
      ...baseChoices,
      projectName: "test-diff-assetviewer-only",
      features: ["assetViewer"],
    });
    const withAssetViewerOnly = await fs.readJson(
      projectPath("test-diff-assetviewer-only", "package.json"),
    );
    expect(withAssetViewerOnly.dependencies["diff"]).toBeUndefined();
  });

  it("includes @takazudo/zdtp when designTokenPanel is selected", async () => {
    // The paired half of the case above: gated, not dropped. The panel's own
    // `import("@takazudo/zdtp")` and its `@takazudo/zdtp/styles.css` global.css
    // injection both need the package present when the feature is ON (#4018).
    await scaffold({
      ...baseChoices,
      projectName: "test-doc-dtp",
      features: ["designTokenPanel"],
    });
    const pkg = await fs.readJson(projectPath("test-doc-dtp", "package.json"));
    expect(pkg.dependencies["@takazudo/zdtp"]).toBe("0.12.0");
    // zdtp 0.9.0 has no Preact dependency, and the project does not declare one.
    expect(pkg.dependencies["preact"]).toBeUndefined();
  });

  // #4286: `bundleZdtp` (the sibling that decouples zdtp BUNDLING from
  // `designTokenPanel` MOUNTING, #4285) never leaks into a generated
  // `zfb.config.ts` — it has no CLI flag, no `DEFAULT_MIRROR` entry, and no
  // `buildDesiredConfig()` mapping (decision #4284: the derived default
  // `bundleZdtp ?? designTokenPanel` covers every generator scaffold, so the
  // generator has nothing to emit even with the panel ON). A host that mounts
  // its own panel hand-adds the field per the reference docs.
  it("does NOT emit bundleZdtp in zfb.config.ts even when designTokenPanel is selected (the derived default covers it)", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-doc-dtp-no-bundle-zdtp",
      features: ["designTokenPanel"],
    });
    const config = await fs.readFile(
      projectPath("test-doc-dtp-no-bundle-zdtp", "zfb.config.ts"),
      "utf-8",
    );
    expect(config).toContain("designTokenPanel: true");
    expect(config).not.toContain("bundleZdtp");
  });

  it("includes zod but not the zfb-owned renderer or katex by default", async () => {
    // `math` is not a create-zudo-doc feature — DEFAULT_SETTINGS.math is
    // `false`, and @takazudo/zudo-doc loads katex via a rejection-handled
    // dynamic import that stays non-build-fatal without it (#4206 / #4209).
    // No barebone or all-features scaffold should ever declare katex; a
    // project that flips `math: true` by hand must `pnpm add katex` itself.
    await scaffold(baseChoices);
    const pkg = await fs.readJson(projectPath("test-doc", "package.json"));
    expect(pkg.dependencies["zod"]).toBe("^4.3.6");
    expect(pkg.dependencies["preact-render-to-string"]).toBeUndefined();
    expect(pkg.dependencies["preact"]).toBeUndefined();
    expect(pkg.dependencies["katex"]).toBeUndefined();
  });

  it("adds neither minisearch nor pagefind when search is enabled", async () => {
    // Search ships as @takazudo/zudo-doc's own self-contained generated
    // search-widget script — no third-party search engine is needed (#3716).
    await scaffold({ ...baseChoices, projectName: "test-search", features: ["search"] });
    const withSearch = await fs.readJson(
      projectPath("test-search", "package.json"),
    );
    expect(withSearch.dependencies["minisearch"]).toBeUndefined();
    expect(withSearch.devDependencies["pagefind"]).toBeUndefined();
  });

  it("adds @takazudo/zudo-doc-history-server for docHistory or assetViewer", async () => {
    // The dep was briefly unconditional (#3080) because
    // @takazudo/zudo-doc/dist/doc-history-area/index.js imported
    // @takazudo/zudo-doc-history-server/exclude at MODULE scope, and
    // packageOwnedRoutes always bundles that path — so even a docHistory-OFF
    // project had to declare the package or `zfb build` died at esbuild with
    // "Could not resolve".
    //
    // #3110 fixed the root cause: compileExclude moved into @takazudo/zudo-doc
    // itself, so the always-bundled graph no longer references this optional
    // peer at all. A project with both metadata consumers off must NOT carry it
    // (that is the whole point of the fix; asserting `toBeUndefined` here is
    // what stops the unconditional workaround silently creeping back).
    await scaffold({
      ...baseChoices,
      projectName: "test-history-dep-off",
      features: [],
    });
    const off = await fs.readJson(
      projectPath("test-history-dep-off", "package.json"),
    );
    expect(off.dependencies["@takazudo/zudo-doc-history-server"]).toBeUndefined();

    // docHistory ON still needs it: the zfb doc-history plugin eagerly imports
    // @takazudo/zudo-doc-history-server/git-history at plugin-init time.
    await scaffold({
      ...baseChoices,
      projectName: "test-history-dep",
      features: ["docHistory"],
    });
    const pkg = await fs.readJson(projectPath("test-history-dep", "package.json"));
    expect(pkg.dependencies["@takazudo/zudo-doc-history-server"]).toBeDefined();

    // Asset Viewer uses the same package lazily for the file metadata row,
    // even when the interactive Doc History feature itself is disabled.
    await scaffold({
      ...baseChoices,
      projectName: "test-asset-history-dep",
      features: ["assetViewer"],
    });
    const assetPkg = await fs.readJson(
      projectPath("test-asset-history-dep", "package.json"),
    );
    expect(assetPkg.dependencies["@takazudo/zudo-doc-history-server"]).toBeDefined();
  });

  it("wires a two-process dev script using the package-owned run-parallel bin when docHistory is enabled (#2926)", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-history-dev-script",
      features: ["docHistory"],
    });
    const pkg = await fs.readJson(
      projectPath("test-history-dev-script", "package.json"),
    );
    expect(pkg.scripts.dev).toBe("run-parallel dev:zfb dev:history");
    expect(pkg.scripts["dev:zfb"]).toBe("zfb dev");
    expect(pkg.scripts["dev:history"]).toBe(
      "doc-history-server --port 4322 --content-dir src/content/docs",
    );
    expect(pkg.scripts["dev:zfb:network"]).toBe("zfb dev --host 0.0.0.0");
    expect(pkg.scripts["dev:network"]).toBe(
      "run-parallel dev:zfb:network dev:history",
    );
    // The dep is gone: run-parallel ships as a bin from @takazudo/zudo-doc,
    // which every scaffold already depends on unconditionally.
    expect(pkg.devDependencies["npm-run-all2"]).toBeUndefined();
  });

  it("does NOT add the docHistory dev scripts when docHistory is disabled", async () => {
    await scaffold(baseChoices);
    const pkg = await fs.readJson(projectPath("test-doc", "package.json"));
    expect(pkg.scripts.dev).toBe("zfb dev");
    expect(pkg.scripts["dev:zfb"]).toBeUndefined();
    expect(pkg.scripts["dev:history"]).toBeUndefined();
    expect(pkg.scripts["dev:sources"]).toBeUndefined();
    expect(pkg.scripts["dev:zfb:network"]).toBeUndefined();
    expect(pkg.scripts["dev:network"]).toBeUndefined();
    expect(pkg.devDependencies["npm-run-all2"]).toBeUndefined();
  });

  it("runs `zudo-doc sources watch` beside zfb dev when a docSources preset is selected", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-sources-dev-script",
      features: ["claudeCodeDocs"],
    });
    const pkg = await fs.readJson(
      projectPath("test-sources-dev-script", "package.json"),
    );
    expect(pkg.scripts.dev).toBe("run-parallel dev:zfb dev:sources");
    expect(pkg.scripts["dev:zfb"]).toBe("zfb dev");
    expect(pkg.scripts["dev:sources"]).toBe("zudo-doc sources watch");
    expect(pkg.scripts["dev:history"]).toBeUndefined();
    expect(pkg.scripts["dev:zfb:network"]).toBe("zfb dev --host 0.0.0.0");
    expect(pkg.scripts["dev:network"]).toBe(
      "run-parallel dev:zfb:network dev:sources",
    );
    for (const value of Object.values(pkg.scripts as Record<string, string>)) {
      expect(value).not.toMatch(/dev-claude-watch|dev-codex-watch/);
    }
  });

  it("runs one sources watcher alongside the history server when both are needed", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-sources-history-dev-script",
      features: ["docHistory", "claudeCodeDocs", "codexDocs"],
    });
    const pkg = await fs.readJson(
      projectPath("test-sources-history-dev-script", "package.json"),
    );
    expect(pkg.scripts.dev).toBe("run-parallel dev:zfb dev:history dev:sources");
    expect(pkg.scripts["dev:network"]).toBe(
      "run-parallel dev:zfb:network dev:history dev:sources",
    );
    expect(pkg.scripts["dev:sources"]).toBe("zudo-doc sources watch");
  });

  it("appends a derived --locale flag to dev:history when i18n is also enabled", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-history-dev-script-i18n",
      features: ["docHistory", "i18n"],
    });
    const pkg = await fs.readJson(
      projectPath("test-history-dev-script-i18n", "package.json"),
    );
    expect(pkg.scripts["dev:history"]).toBe(
      "doc-history-server --port 4322 --content-dir src/content/docs --locale ja:src/content/docs-ja",
    );
  });

  it("derives the --locale flag from the secondary lang for a ja-default project (secondary is en, never hardcoded ja)", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-history-dev-script-ja-default",
      defaultLang: "ja",
      features: ["docHistory", "i18n"],
    });
    const pkg = await fs.readJson(
      projectPath("test-history-dev-script-ja-default", "package.json"),
    );
    expect(pkg.scripts["dev:history"]).toBe(
      "doc-history-server --port 4322 --content-dir src/content/docs --locale en:src/content/docs-en",
    );
  });

  it("emits one ordered --locale flag for every explicit additional locale", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-history-dev-script-ja-de",
      features: ["docHistory"],
      additionalLangs: ["ja", "de"],
    });
    const pkg = await fs.readJson(
      projectPath("test-history-dev-script-ja-de", "package.json"),
    );
    expect(pkg.scripts["dev:history"]).toBe(
      "doc-history-server --port 4322 --content-dir src/content/docs --locale ja:src/content/docs-ja --locale de:src/content/docs-de",
    );
  });

  it("gives a bodyFootUtil-only project (which auto-enables docHistory) the docHistory dev scripts too", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-body-foot-dev-script",
      features: ["bodyFootUtil"],
    });
    const pkg = await fs.readJson(
      projectPath("test-body-foot-dev-script", "package.json"),
    );
    expect(pkg.scripts.dev).toBe("run-parallel dev:zfb dev:history");
    expect(pkg.scripts["dev:history"]).toBe(
      "doc-history-server --port 4322 --content-dir src/content/docs",
    );
    expect(pkg.scripts["dev:zfb:network"]).toBe("zfb dev --host 0.0.0.0");
    expect(pkg.scripts["dev:network"]).toBe(
      "run-parallel dev:zfb:network dev:history",
    );
    // The dep is gone: run-parallel ships as a bin from @takazudo/zudo-doc,
    // which every scaffold already depends on unconditionally.
    expect(pkg.devDependencies["npm-run-all2"]).toBeUndefined();
  });

  it("adds package-owned tags:audit/tags:suggest scripts without project-side tooling deps", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-tag-gov-deps",
      features: ["tagGovernance"],
    });
    const pkg = await fs.readJson(
      projectPath("test-tag-gov-deps", "package.json"),
    );
    expect(pkg.devDependencies["string-similarity"]).toBeUndefined();
    expect(pkg.devDependencies["pluralize"]).toBeUndefined();
    expect(pkg.devDependencies["tsx"]).toBeUndefined();
    expect(pkg.scripts["tags:audit"]).toBe(
      "tags-audit --config src/config/tag-vocabulary.ts",
    );
    expect(pkg.scripts["tags:suggest"]).toBe(
      "tags-suggest --config src/config/tag-vocabulary.ts",
    );
  });

  it("emits no Tauri scripts even with every feature enabled", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "test-no-tauri-scripts",
      features: ALL_FEATURES,
      mcpDeploy: "cloudflare",
    });
    const pkg = await fs.readJson(
      projectPath("test-no-tauri-scripts", "package.json"),
    );
    const tauriScripts = Object.entries(pkg.scripts as Record<string, string>).filter(
      ([name, command]) => /tauri/i.test(name) || /tauri/i.test(command),
    );
    expect(tauriScripts).toEqual([]);
  });
});

describe("scaffold — settings-drift guard: generator-known fields must cover every ZudoDocConfig field", () => {
  // Rewritten per Wave 7 (#2662) item 2. The OLD guard compared the
  // generator's output against `src/config/settings.ts` (the host's own
  // showcase settings file) — that file no longer exists as a census
  // source. The NEW census is `ZudoDocConfig` in
  // `packages/zudo-doc/src/config.ts` — the single user-facing settings
  // type every `zfb.config.ts` (generated or hand-written) is validated
  // against. "generator-known" means: either zfb-config-gen.ts's
  // FIELD_ORDER can emit it, OR it's on the explicit ALLOWLIST below with a
  // documented reason the generator intentionally never sets it (escape
  // hatch, shell passthrough, or a field with no CLI/prompt surface yet).
  // A new ZudoDocConfig field that lands in neither bucket fails this test
  // — forcing whoever added it to either wire it up or justify the gap.
  it("every ZudoDocConfig field is generator-known (wired OR explicitly allowlisted)", async () => {
    const configTsPath = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      "../../../../packages/zudo-doc/src/config.ts",
    );
    const configTs = await fs.readFile(configTsPath, "utf-8");

    // Extract the ZudoDocConfig interface body.
    const startMarker = "export interface ZudoDocConfig {";
    const startIdx = configTs.indexOf(startMarker);
    expect(startIdx, "ZudoDocConfig interface not found — census source moved?").toBeGreaterThan(-1);
    // Find the matching closing brace by scanning brace depth from the
    // interface's opening `{`.
    let depth = 0;
    let endIdx = -1;
    for (let i = startIdx + startMarker.length - 1; i < configTs.length; i++) {
      if (configTs[i] === "{") depth++;
      else if (configTs[i] === "}") {
        depth--;
        if (depth === 0) {
          endIdx = i;
          break;
        }
      }
    }
    expect(endIdx, "could not find the end of the ZudoDocConfig interface").toBeGreaterThan(-1);
    const body = configTs.slice(startIdx + startMarker.length, endIdx);

    // Top-level field names: 2-space-indented `name?:` or `name:` lines.
    const fieldPattern = /^ {2}([A-Za-z][A-Za-z0-9]*)\??:/gm;
    const zudoDocConfigFields = new Set<string>();
    let match: RegExpExecArray | null;
    while ((match = fieldPattern.exec(body)) !== null) {
      zudoDocConfigFields.add(match[1]!);
    }
    expect(zudoDocConfigFields.size).toBeGreaterThan(30); // sanity check

    // Fields zfb-config-gen.ts's FIELD_ORDER can emit (read directly from
    // source rather than re-declared here, so this test can't drift from
    // the generator's actual capability).
    const zfbConfigGenPath = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      "../zfb-config-gen.ts",
    );
    const genSrc = await fs.readFile(zfbConfigGenPath, "utf-8");
    const fieldOrderMatch = genSrc.match(
      /const FIELD_ORDER = \[([\s\S]*?)\];/,
    );
    expect(fieldOrderMatch, "FIELD_ORDER not found in zfb-config-gen.ts").not.toBeNull();
    const generatorKnownFields = new Set(
      [...fieldOrderMatch![1]!.matchAll(/"([a-zA-Z]+)"/g)].map((m) => m[1]!),
    );
    expect(generatorKnownFields.size).toBeGreaterThan(20); // sanity check

    // Fields the generator intentionally never sets, with the reason each
    // is out of scope for create-zudo-doc's CLI/prompt/preset surface.
    const ALLOWLIST: Record<string, string> = {
      // Escape hatches — non-serializable data overrides. No CLI/JSON-preset
      // shape can represent a function or an arbitrary color-scheme map.
      buildDocsSchema: "non-serializable escape hatch (function value)",
      colorSchemes: "non-serializable escape hatch (arbitrary data override)",
      translations: "non-serializable escape hatch (arbitrary data override)",
      directives: "non-serializable escape hatch (arbitrary data override)",
      // Shell passthrough fields — infra concerns, not doc-site features.
      port: "shell passthrough — dev/preview server port, not a scaffold prompt",
      adapter: "shell passthrough — deploy-target wiring, project-specific",
      bundle: "shell passthrough — raw esbuild bundler options",
      wind: "shell passthrough — zudo-wind preset override in zfb.config.ts; no generator prompt",
      strictContentBridge: "shell passthrough — build-only zfb gate, hand-set knob not a scaffold prompt",
      chromeBindingsModule:
        "shell passthrough — host-callables module path is hand-authored after scaffold; generated doc routes consume it automatically",
      designTokenPanelConfigModule: "shell passthrough — mirrors chromeBindingsModule's contract exactly (module-path wiring, hand-authored after scaffold)",
      bundleZdtp:
        "hand-authored post-scaffold — only a host mounting its own panel through design-token-panel-bootstrap sets it; the scaffold never wires a host panel (#4261)",
      // Fields with no CLI/prompt surface (yet) — hand-edit zfb.config.ts
      // after scaffold, or covered by a future sub-issue.
      siteDescription: "no CLI/prompt surface yet — hand-edit post-scaffold",
      logo: "no CLI/prompt surface — the \"auto\" default (generated deterministic SVG) is correct for all scaffolds; hand-edit post-scaffold to point at a real asset",
      favicon: "no CLI/prompt surface — the omitted default (the scaffold's shipped four-file public/ convention) is correct for all scaffolds; hand-edit post-scaffold",
      headerBrand: "no CLI/prompt surface — opt-in branding, hand-edit post-scaffold",
      base: "no CLI/prompt surface yet — hand-edit post-scaffold (sub-path deploys)",
      trailingSlash: "no CLI/prompt surface yet — hand-edit post-scaffold",
      home: "no CLI/prompt surface — hand-edit post-scaffold for wide layout, introMarkdown and sitemapHeading (locale overrides live in locales)",
      siteTreeNavIgnore: "no CLI/prompt surface yet — hand-edit post-scaffold to hide top-level categories from the home grid / <SiteTreeNav />",
      categoryIcons: "no CLI choice — hand-edit after scaffolding to assign canonical category slugs",
      siteTreeNavInitiallyCollapsed: "no CLI/prompt surface yet — hand-edit post-scaffold to start selected SiteTreeNav categories collapsed",
      siteTreeNavSecondary: "no CLI/prompt surface yet — hand-edit post-scaffold to move top-level categories from the home grid into the secondary link row",
      docsDir: "no CLI/prompt surface yet — generator always uses the default",
      entryDocSlug: "no CLI/prompt surface yet — hand-edit post-scaffold",
      dateFormat: "no CLI/prompt surface yet — hand-edit post-scaffold",
      mermaid: "no CLI/prompt surface yet — package default (on) is correct for all scaffolds",
      transclude: "no CLI/prompt surface yet — hand-edit post-scaffold",
      editUrl: "no CLI/prompt surface yet — hand-edit post-scaffold",
      siteUrl: "no CLI/prompt surface yet — hand-edit post-scaffold",
      head: "no CLI/prompt surface yet — hand-edit post-scaffold",
      sitemap: "no CLI/prompt surface yet — hand-edit post-scaffold",
      docMetainfo: "no CLI/prompt surface yet — hand-edit post-scaffold",
      docMetainfoFields: "no CLI/prompt surface yet — hand-edit post-scaffold; advanced metadata display control",
      tagPlacement: "no CLI/prompt surface yet — package default is correct for all scaffolds",
      changelogs: "no CLI/prompt surface yet — the `changelog` feature only seeds starter content, not this git-log-driven config",
      docHistoryUi: "no CLI/prompt surface yet — hand-edit post-scaffold to keep history dates while disabling the history UI",
      docHistoryExclude: "no CLI/prompt surface yet — advanced doc-history storage-scaling glob list, hand-edit zfb.config.ts post-scaffold",
      math: "no CLI/prompt surface yet — hand-edit post-scaffold",
      onBrokenMarkdownLinks: "no CLI/prompt surface yet — package default (warn) is correct for all scaffolds",
      aiAssistant: "no CLI/prompt surface yet — ai-chat is a showcase-only route, requires a Worker/KV binding",
      aiChatDemoMode: "no CLI/prompt surface yet — companion to aiAssistant",
      aiChatAllowedOrigins: "no CLI/prompt surface yet — companion to aiAssistant",
      aiChatGlobalDailyLimit: "no CLI/prompt surface yet — companion to aiAssistant",
      tocMinDepth: "no CLI/prompt surface yet — package default is correct for all scaffolds",
      tocMaxDepth: "no CLI/prompt surface yet — package default is correct for all scaffolds",
      reserveTocSpace:
        "no CLI/prompt surface — package default true reserves the desktop TOC column on headingless docs; hand-edit zfb.config.ts post-scaffold to opt out",
      clientRouterFallback:
        "the CLI only toggles dynamicPageTransition; keep the router default unless the host sets a fallback in zfb.config.ts after scaffolding",
      searchMaxBodyLength: "no CLI/prompt surface yet — package default is correct for all scaffolds",
      frontmatterPreview: "no CLI/prompt surface yet — hand-edit post-scaffold",
      assetViewerIndexing: "no CLI/prompt surface yet — hand-edit post-scaffold; each output is independently opt-in",
      htmlPreview: "no CLI/prompt surface yet — hand-edit post-scaffold",
      packageOwnedRoutes: "no CLI/prompt surface — flipping this off requires shipping the project's own route stubs, an eject-time decision, not a scaffold-time one",
    };

    const missing = [...zudoDocConfigFields].filter(
      (f) => !generatorKnownFields.has(f) && !(f in ALLOWLIST),
    );
    expect(
      missing,
      `ZudoDocConfig gained field(s) the generator doesn't know about: ${missing.join(", ")}. ` +
        `Either wire them into zfb-config-gen.ts's buildDesiredConfig()/DEFAULT_MIRROR/FIELD_ORDER, ` +
        `or add them to the ALLOWLIST above with a reason.`,
    ).toEqual([]);

    // Catch the inverse drift too: an allowlist entry for a field that no
    // longer exists on ZudoDocConfig (stale allowlist, or the field was
    // renamed) — silently rots protection for whatever the field became.
    const staleAllowlistEntries = Object.keys(ALLOWLIST).filter(
      (f) => !zudoDocConfigFields.has(f),
    );
    expect(
      staleAllowlistEntries,
      `ALLOWLIST references field(s) no longer on ZudoDocConfig: ${staleAllowlistEntries.join(", ")}. Remove them.`,
    ).toEqual([]);
  });
});

describe("validateProjectName — locked grammar (F4 #2013)", () => {
  it("accepts a valid lowercase kebab name", () => {
    expect(validateProjectName("my-docs")).toBeNull();
  });

  it("accepts a single-char name", () => {
    expect(validateProjectName("a")).toBeNull();
  });

  it("accepts a name starting with a digit", () => {
    expect(validateProjectName("1my-docs")).toBeNull();
  });

  it("accepts a name with dots", () => {
    expect(validateProjectName("my.docs")).toBeNull();
  });

  it("accepts a name with underscores", () => {
    expect(validateProjectName("my_docs")).toBeNull();
  });

  it("accepts a name with hyphens", () => {
    expect(validateProjectName("my-docs-v2")).toBeNull();
  });

  it("accepts a name exactly 214 characters", () => {
    expect(validateProjectName("a".repeat(214))).toBeNull();
  });

  it("rejects an empty string", () => {
    expect(validateProjectName("")).toMatch(/required/);
  });

  it("rejects a name longer than 214 characters", () => {
    expect(validateProjectName("a".repeat(215))).toMatch(/214/);
  });

  it("rejects a name with uppercase letters", () => {
    expect(validateProjectName("My-Docs")).toMatch(/lowercase/);
  });

  it("rejects a name with spaces", () => {
    expect(validateProjectName("my docs")).toMatch(/lowercase/);
  });

  it("rejects a name starting with a hyphen", () => {
    expect(validateProjectName("-my-docs")).toMatch(/lowercase/);
  });

  it("rejects a name starting with a dot", () => {
    expect(validateProjectName(".my-docs")).toMatch(/lowercase/);
  });

  it("rejects a name starting with an underscore", () => {
    expect(validateProjectName("_my-docs")).toMatch(/lowercase/);
  });

  it("rejects a name with a slash", () => {
    expect(validateProjectName("my/docs")).toMatch(/lowercase/);
  });

  it("rejects a name with a backslash", () => {
    expect(validateProjectName("my\\docs")).toMatch(/lowercase/);
  });

  it("rejects a scoped npm name", () => {
    expect(validateProjectName("@scope/my-docs")).toMatch(/lowercase/);
  });
});

describe("scaffold — programmatic API rejects invalid project names (F4 #2013)", () => {
  // Exercises the createZudoDoc() entry point directly — the validator fires
  // before scaffold() is called, so no directory is created.
  it("createZudoDoc() throws for an invalid project name with uppercase", async () => {
    await expect(
      createZudoDoc({
        projectName: "My-Invalid-Docs",
        colorSchemeMode: "single",
        singleScheme: "Default Dark",
        features: [],
        packageManager: "pnpm",
      }),
    ).rejects.toThrow(/Invalid projectName/);
  });

  it("createZudoDoc() throws for a name with spaces", async () => {
    await expect(
      createZudoDoc({
        projectName: "my invalid",
        colorSchemeMode: "single",
        singleScheme: "Default Dark",
        features: [],
        packageManager: "pnpm",
      }),
    ).rejects.toThrow(/Invalid projectName/);
  });

  it("createZudoDoc() throws for a name longer than 214 chars", async () => {
    await expect(
      createZudoDoc({
        projectName: "a".repeat(215),
        colorSchemeMode: "single",
        singleScheme: "Default Dark",
        features: [],
        packageManager: "pnpm",
      }),
    ).rejects.toThrow(/Invalid projectName/);
  });

  // Post-catalog-drop (#2619) only Default Light/Dark exist. The API must reject
  // a removed scheme name (e.g. "Dracula") like the CLI/preset paths do — otherwise
  // it writes the dead name into zfb.config.ts and the generated site throws
  // "Unknown color scheme" at build.
  it("createZudoDoc() throws for a removed single scheme name", async () => {
    await expect(
      createZudoDoc({
        projectName: "valid-name",
        colorSchemeMode: "single",
        singleScheme: "Dracula",
        features: [],
        packageManager: "pnpm",
      }),
    ).rejects.toThrow(/Unknown color scheme "Dracula"/);
  });

  it("createZudoDoc() throws for a removed light scheme name", async () => {
    await expect(
      createZudoDoc({
        projectName: "valid-name",
        colorSchemeMode: "light-dark",
        lightScheme: "GitHub Light",
        darkScheme: "Default Dark",
        features: [],
        packageManager: "pnpm",
      }),
    ).rejects.toThrow(/Unknown light scheme "GitHub Light"/);
  });

  it("createZudoDoc() throws for a removed dark scheme name", async () => {
    await expect(
      createZudoDoc({
        projectName: "valid-name",
        colorSchemeMode: "light-dark",
        lightScheme: "Default Light",
        darkScheme: "Nord",
        features: [],
        packageManager: "pnpm",
      }),
    ).rejects.toThrow(/Unknown dark scheme "Nord"/);
  });

  it("createZudoDoc() scaffolds successfully for a valid config (integration smoke)", async () => {
    const targetDir = await createZudoDoc({
      projectName: "valid-smoke-test",
      colorSchemeMode: "single",
      singleScheme: "Default Dark",
      features: [],
      packageManager: "pnpm",
    });
    expect(await fs.pathExists(path.join(targetDir, "zfb.config.ts"))).toBe(true);
  });

  // codex-review follow-up (#2823) — the programmatic API lacked themePack
  // support/validation entirely; the CLI and preset paths already had it.
  it("createZudoDoc() throws for an unknown theme pack slug", async () => {
    await expect(
      createZudoDoc({
        projectName: "valid-name",
        colorSchemeMode: "single",
        singleScheme: "Default Dark",
        themePack: "not-a-real-pack",
        features: [],
        packageManager: "pnpm",
      }),
    ).rejects.toThrow(/Unknown theme pack "not-a-real-pack"/);
  });

  it("createZudoDoc() accepts a known theme pack slug and threads it into zfb.config.ts", async () => {
    const targetDir = await createZudoDoc({
      projectName: "valid-theme-pack-test",
      colorSchemeMode: "single",
      singleScheme: "Default Dark",
      themePack: "foundry",
      features: [],
      packageManager: "pnpm",
    });
    const config = await fs.readFile(path.join(targetDir, "zfb.config.ts"), "utf-8");
    expect(config).toContain('themePack: "foundry"');
  });

  it("createZudoDoc() keeps Graphite explicit for a single-scheme project with no pack chosen", async () => {
    const targetDir = await createZudoDoc({
      projectName: "graphite-single-test",
      colorSchemeMode: "single",
      singleScheme: "Default Dark",
      features: [],
      packageManager: "pnpm",
    });
    const config = await fs.readFile(path.join(targetDir, "zfb.config.ts"), "utf-8");
    expect(config).toContain('themePack: "graphite"');
  });

  it("createZudoDoc() writes Classic explicitly for a light-dark project", async () => {
    const targetDir = await createZudoDoc({
      projectName: "classic-light-dark-test",
      colorSchemeMode: "light-dark",
      themePack: "classic",
      features: [],
      packageManager: "pnpm",
    });
    const config = await fs.readFile(path.join(targetDir, "zfb.config.ts"), "utf-8");
    expect(config).toContain('themePack: "classic"');
  });
});

describe("createZudoDoc() — CreateOptions preset parity (#2922)", () => {
  // UserChoices/PresetJson/zfb-config-gen.ts already supported
  // headerRightItems, metaTags, cjkFriendly, and minifyHtml end to end —
  // only the programmatic CreateOptions type was missing them. Shape
  // validation for headerRightItems/metaTags is shared with the preset
  // (JSON) path via preset.ts's validateHeaderRightItems()/
  // validateMetaTags(); the "same rule as validatePreset()" tests below
  // assert both callers reject the identical input with the identical
  // message, proving the shared helper (not a duplicated allowlist) is in
  // effect.

  it("createZudoDoc() throws for an unknown headerRightItems component, same rule as validatePreset()", async () => {
    const invalidItems = [
      { type: "component", component: "not-a-real-thing" },
    ] as unknown as PresetHeaderRightItem[];
    await expect(
      createZudoDoc({
        projectName: "valid-name",
        colorSchemeMode: "single",
        singleScheme: "Default Dark",
        headerRightItems: invalidItems,
        features: [],
        packageManager: "pnpm",
      }),
    ).rejects.toThrow(/unknown component "not-a-real-thing"/);
    expect(validatePreset({ headerRightItems: invalidItems })).toMatch(
      /unknown component "not-a-real-thing"/,
    );
  });

  it("createZudoDoc() throws for an unsupported headerRightItems type, same message as validatePreset()", async () => {
    const invalidItems = [
      { type: "link", href: "https://example.com", label: "Custom" },
    ] as unknown as PresetHeaderRightItem[];
    const expectedMessage =
      /type "link" is not supported in presets \(v1\) — edit zfb\.config\.ts after scaffold/;
    await expect(
      createZudoDoc({
        projectName: "valid-name",
        colorSchemeMode: "single",
        singleScheme: "Default Dark",
        headerRightItems: invalidItems,
        features: [],
        packageManager: "pnpm",
      }),
    ).rejects.toThrow(expectedMessage);
    expect(validatePreset({ headerRightItems: invalidItems })).toMatch(expectedMessage);
  });

  it("createZudoDoc() accepts a valid headerRightItems array and threads it into zfb.config.ts", async () => {
    const targetDir = await createZudoDoc({
      projectName: "valid-header-items-test",
      colorSchemeMode: "single",
      singleScheme: "Default Dark",
      headerRightItems: [
        { type: "component", component: "github-link" },
        { type: "trigger", trigger: "ai-chat" },
      ],
      features: [],
      packageManager: "pnpm",
    });
    const config = await fs.readFile(path.join(targetDir, "zfb.config.ts"), "utf-8");
    expect(config).toContain('component: "github-link"');
    expect(config).toContain('trigger: "ai-chat"');
  });

  it("createZudoDoc() accepts changelogPackages and implies changelog", async () => {
    const targetDir = await createZudoDoc({
      projectName: "valid-multi-changelog-test",
      colorSchemeMode: "single",
      singleScheme: "Default Dark",
      features: [],
      changelogPackages: ["core", "cli"],
      packageManager: "pnpm",
    });
    expect(
      await fs.pathExists(
        path.join(targetDir, "src/content/docs/changelog/core/index.mdx"),
      ),
    ).toBe(true);
    const config = await fs.readFile(path.join(targetDir, "zfb.config.ts"), "utf-8");
    expect(config).toContain('path: "/docs/changelog/cli"');
  });

  it("createZudoDoc() normalizes MCP to agent export and emits both package fields", async () => {
    const targetDir = await createZudoDoc({
      projectName: "agent-mcp-normalization-test",
      colorSchemeMode: "single",
      singleScheme: "Default Dark",
      features: ["mcp"],
      packageManager: "pnpm",
    });
    const config = await fs.readFile(path.join(targetDir, "zfb.config.ts"), "utf-8");
    expect(config).toContain("agentExport: true");
    expect(config).toContain("mcp: true");
  });

  it("createZudoDoc() and validatePreset() reject the same unsupported MCP deployment", async () => {
    const options = {
      projectName: "unsupported-mcp-deployment-test",
      colorSchemeMode: "single" as const,
      singleScheme: "Default Dark",
      features: ["mcp"],
      mcpDeploy: "netlify" as "cloudflare",
      packageManager: "pnpm" as const,
    };
    const expected = "Unsupported mcpDeploy value. Supported value: cloudflare.";
    await expect(createZudoDoc(options)).rejects.toThrow(expected);
    expect(
      validatePreset({ features: ["mcp"], mcpDeploy: "netlify" }),
    ).toBe(expected);
    expect(await fs.pathExists(projectPath(options.projectName))).toBe(false);
  });

  it("createZudoDoc() and validatePreset() reject a deployment target without MCP", async () => {
    const options = {
      projectName: "mcp-deployment-without-mcp-test",
      colorSchemeMode: "single" as const,
      singleScheme: "Default Dark",
      features: [],
      mcpDeploy: "cloudflare" as const,
      packageManager: "pnpm" as const,
    };
    const expected = "mcpDeploy requires mcp: true. Enable MCP or remove mcpDeploy.";
    await expect(createZudoDoc(options)).rejects.toThrow(expected);
    expect(validatePreset({ mcpDeploy: "cloudflare" })).toBe(expected);
    expect(await fs.pathExists(projectPath(options.projectName))).toBe(false);
  });

  it("createZudoDoc() and validatePreset() reject the same invalid changelog slug", async () => {
    const invalidPackages = ["core_lib"];
    const expected = /Invalid changelog package slug "core_lib"/;
    await expect(
      createZudoDoc({
        projectName: "invalid-multi-changelog-test",
        colorSchemeMode: "single",
        singleScheme: "Default Dark",
        features: [],
        changelogPackages: invalidPackages,
        packageManager: "pnpm",
      }),
    ).rejects.toThrow(expected);
    expect(validatePreset({ changelogPackages: invalidPackages })).toMatch(expected);
  });

  it("createZudoDoc() throws for a non-object metaTags value, same rule as validatePreset()", async () => {
    const invalidMetaTags = "yes" as unknown as PresetMetaTagsConfig;
    await expect(
      createZudoDoc({
        projectName: "valid-name",
        colorSchemeMode: "single",
        singleScheme: "Default Dark",
        metaTags: invalidMetaTags,
        features: [],
        packageManager: "pnpm",
      }),
    ).rejects.toThrow(/"metaTags" must be an object/);
    expect(validatePreset({ metaTags: invalidMetaTags })).toMatch(
      /"metaTags" must be an object/,
    );
  });

  it("createZudoDoc() throws for an invalid metaTags.twitterCard value, same rule as validatePreset()", async () => {
    const invalidMetaTags = { twitterCard: "player" } as unknown as PresetMetaTagsConfig;
    const expectedMessage =
      /"metaTags\.twitterCard" must be "summary", "summary_large_image", or false/;
    await expect(
      createZudoDoc({
        projectName: "valid-name",
        colorSchemeMode: "single",
        singleScheme: "Default Dark",
        metaTags: invalidMetaTags,
        features: [],
        packageManager: "pnpm",
      }),
    ).rejects.toThrow(expectedMessage);
    expect(validatePreset({ metaTags: invalidMetaTags })).toMatch(expectedMessage);
  });

  it("createZudoDoc() accepts a valid metaTags object and threads it into zfb.config.ts", async () => {
    const targetDir = await createZudoDoc({
      projectName: "valid-meta-tags-test",
      colorSchemeMode: "single",
      singleScheme: "Default Dark",
      metaTags: { ogImage: "/img/og.png" },
      features: [],
      packageManager: "pnpm",
    });
    const config = await fs.readFile(path.join(targetDir, "zfb.config.ts"), "utf-8");
    expect(config).toContain("metaTags: {");
    expect(config).toContain('ogImage: "/img/og.png"');
  });

  it("createZudoDoc() threads cjkFriendly: true into zfb.config.ts", async () => {
    const targetDir = await createZudoDoc({
      projectName: "valid-cjk-friendly-test",
      colorSchemeMode: "single",
      singleScheme: "Default Dark",
      cjkFriendly: true,
      features: [],
      packageManager: "pnpm",
    });
    const config = await fs.readFile(path.join(targetDir, "zfb.config.ts"), "utf-8");
    expect(config).toContain("cjkFriendly: true");
  });

  it("createZudoDoc() threads minifyHtml: false into zfb.config.ts", async () => {
    const targetDir = await createZudoDoc({
      projectName: "valid-minify-html-test",
      colorSchemeMode: "single",
      singleScheme: "Default Dark",
      minifyHtml: false,
      features: [],
      packageManager: "pnpm",
    });
    const config = await fs.readFile(path.join(targetDir, "zfb.config.ts"), "utf-8");
    expect(config).toContain("minifyHtml: false");
  });
});

// #3157: the zudo-doc monorepo's own root package.json must opt out of
// #3156's default-on tracked-skill linking. Without `--no-link-tracked-skills`,
// `pnpm setup:doc-skill` here would export all ~20 project-specific skills
// under this repo's `.claude/skills/` (l-lessons-*, l-make-release,
// check-docs, zudo-doc-*, ...) into the maintainer's global skills dir,
// loading them in every unrelated project. Mirror image of the "generated
// projects never emit the flag" assertion in the skillSymlinker describe
// block above. Reads the real repo-root package.json rather than invoking
// the script, per the sub-issue's acceptance criteria.
describe("monorepo root package.json — doc-skill opt-out (#3157)", () => {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const MONOREPO_ROOT = path.resolve(__dirname, "../../../..");

  it("passes --no-link-tracked-skills on all four setup:doc-skill* scripts", async () => {
    const pkg = await fs.readJson(path.join(MONOREPO_ROOT, "package.json"));
    const skillScripts = [
      "setup:doc-skill",
      "setup:doc-skill:claude",
      "setup:doc-skill:codex",
      "setup:doc-skill:both",
    ];
    for (const name of skillScripts) {
      expect(pkg.scripts[name]).toBeDefined();
      expect(pkg.scripts[name]).toContain("--no-link-tracked-skills");
    }
  });
});

// #4023 — the CLI destination may be a path. `choices.destination` drives the
// directory; `choices.projectName` still drives the generated package name.
describe("scaffold — destination path (#4023)", () => {
  it("writes into the destination path and names the package after its final segment", async () => {
    await scaffold({
      ...baseChoices,
      projectName: "ref-doc",
      destination: "sub/ref-doc",
    });

    // Intermediate directories are created as needed.
    const pkg = await fs.readJson(
      projectPath("sub", "ref-doc", "package.json"),
    );
    expect(pkg.name).toBe("ref-doc");
    // The final segment must not also be created at the top level.
    expect(await fs.pathExists(projectPath("ref-doc"))).toBe(false);
  });

  it("keeps a bare name behaving exactly as before", async () => {
    await scaffold({ ...baseChoices, projectName: "refdoc" });

    const pkg = await fs.readJson(projectPath("refdoc", "package.json"));
    expect(pkg.name).toBe("refdoc");
  });

  it("names the destination — not the project name — in the non-empty guard", async () => {
    await fs.outputFile(projectPath("sub", "ref-doc", "keep.txt"), "x");

    await expect(
      scaffold({
        ...baseChoices,
        projectName: "ref-doc",
        destination: "sub/ref-doc",
      }),
    ).rejects.toThrow(/Directory "sub\/ref-doc" already exists and is not empty/);
  });

  it("resolves an absolute destination", async () => {
    const absolute = path.join(tempDir, "elsewhere", "abs-docs");

    await scaffold({
      ...baseChoices,
      projectName: "abs-docs",
      destination: absolute,
    });

    const pkg = await fs.readJson(path.join(absolute, "package.json"));
    expect(pkg.name).toBe("abs-docs");
  });
});
