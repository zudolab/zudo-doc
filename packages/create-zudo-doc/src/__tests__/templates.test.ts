import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "fs-extra";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const promptMocks = vi.hoisted(() => ({
  select: vi.fn(),
  multiselect: vi.fn(),
  info: vi.fn(),
}));

vi.mock("@clack/prompts", () => ({
  text: vi.fn(),
  select: promptMocks.select,
  multiselect: promptMocks.multiselect,
  confirm: vi.fn().mockResolvedValue(true),
  isCancel: () => false,
  log: { info: promptMocks.info, warn: vi.fn(), error: vi.fn() },
}));

import { FEATURES } from "../constants.js";
import {
  DEFAULT_WIZARD_TEMPLATE,
  STARTER_TEMPLATES,
  TEMPLATE_GUIDE_URL,
  TEMPLATE_IDS,
  templateDefaultFeatureList,
  templateFeatureDefaults,
  validateTemplate,
} from "../templates.js";
import { buildStarterDocs, escapeMdxText } from "../starter-content.js";
import { parseArgs, validateArgs } from "../cli.js";
import { presetToChoices, validatePreset } from "../preset.js";
import { createZudoDoc, type CreateOptions } from "../api.js";
import { runPrompts } from "../prompts.js";

const tmpRoots: string[] = [];
async function tmpDir(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "czd-templates-"));
  tmpRoots.push(dir);
  return dir;
}
afterAll(async () => {
  for (const dir of tmpRoots) await fs.remove(dir);
});

async function listDocs(root: string, dir = "src/content/docs"): Promise<string[]> {
  const base = path.join(root, dir);
  if (!(await fs.pathExists(base))) return [];
  const out: string[] = [];
  async function walk(rel: string): Promise<void> {
    for (const entry of await fs.readdir(path.join(base, rel), { withFileTypes: true })) {
      const next = rel ? `${rel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) await walk(next);
      else if (entry.name.endsWith(".mdx")) out.push(next);
    }
  }
  await walk("");
  return out.sort();
}

async function generate(
  name: string,
  options: Partial<CreateOptions> = {},
): Promise<string> {
  const cwd = process.cwd();
  const dir = await tmpDir();
  process.chdir(dir);
  try {
    return await createZudoDoc({
      projectName: name,
      colorSchemeMode: "light-dark",
      lightScheme: "Default Light",
      darkScheme: "Default Dark",
      packageManager: "pnpm",
      ...options,
    });
  } finally {
    process.chdir(cwd);
  }
}

const EXPECTED_COPYRIGHT = `Copyright © ${new Date().getFullYear()} Your Name. Built with <a href="https://zudo-doc.zudolab.dev/">zudo-doc</a>.`;

const STANDARD_DOCS = [
  "components/admonitions.mdx",
  "components/index.mdx",
  "components/tabs.mdx",
  "getting-started/index.mdx",
  "getting-started/installation.mdx",
  "getting-started/introduction.mdx",
  "guides/customizing-your-site.mdx",
  "guides/index.mdx",
  "guides/organizing-navigation.mdx",
  "guides/writing-pages.mdx",
];

describe("template registry", () => {
  it("exposes exactly the three public identifiers in wizard order", () => {
    expect(TEMPLATE_IDS).toEqual(["minimal", "standard", "icon-navs"]);
    expect(STARTER_TEMPLATES.map((t) => t.id)).toEqual([...TEMPLATE_IDS]);
    expect(DEFAULT_WIZARD_TEMPLATE).toBe("standard");
    expect(STARTER_TEMPLATES.filter((t) => t.recommended).map((t) => t.id)).toEqual(["standard"]);
  });

  it("rejects unknown identifiers with the list of valid ones", () => {
    expect(validateTemplate("standard")).toBeNull();
    expect(validateTemplate("legacy")).toMatch(/Available templates: minimal, standard, icon-navs/);
    expect(validateTemplate("Standard")).not.toBeNull();
    expect(validateTemplate(3)).toMatch(/Unknown template 3/);
  });

  it("turns every optional feature except the footer copyright off for minimal", () => {
    const defaults = templateFeatureDefaults("minimal");
    expect(defaults.footerCopyright).toBe(true);
    for (const [feature, on] of Object.entries(defaults)) {
      if (feature !== "footerCopyright") expect(on, feature).toBe(false);
    }
    expect(templateDefaultFeatureList("minimal")).toEqual(["footerCopyright"]);
  });

  it("keeps the ordinary defaults for standard, icon-navs and an omitted template", () => {
    const ordinary = FEATURES.filter((f) => f.default).map((f) => f.value);
    expect(templateDefaultFeatureList(undefined)).toEqual(ordinary);
    expect(templateDefaultFeatureList("standard")).toEqual(ordinary);
    expect(templateDefaultFeatureList("icon-navs")).toEqual(ordinary);
  });

  it("only Icon Navs carries rounded category icons", () => {
    const icons = Object.fromEntries(STARTER_TEMPLATES.map((t) => [t.id, t.categoryIcons]));
    expect(icons.minimal).toBeUndefined();
    expect(icons.standard).toBeUndefined();
    expect(icons["icon-navs"]).toEqual({
      style: "rounded",
      bySlug: { "getting-started": "rocket", guides: "book-open", components: "components" },
      headerNav: true,
    });
  });
});

describe("starter content builders", () => {
  const ctx = { siteName: "My docs", packageManager: "pnpm" as const, search: true };

  it("escapes Markdown-significant characters in the site name", () => {
    expect(escapeMdxText("my_docs <x> {y}")).toBe("my\\_docs \\<x\\> \\{y\\}");
    const [page] = buildStarterDocs("minimal", "en", { ...ctx, siteName: "A_b" });
    expect(page!.content).toContain("Welcome to A\\_b.");
    // Frontmatter is YAML, not MDX: the raw name goes in a quoted scalar.
    expect(page!.content).toContain('description: "The first page of A_b."');
    const intro = buildStarterDocs("standard", "ja", { ...ctx, siteName: "A_b" })
      .find((d) => d.path === "getting-started/introduction.mdx")!.content;
    expect(intro).toContain('description: "A_b に含まれるものと、コンテンツの置き場所。"');
  });

  it("adapts commands to the package manager", () => {
    const docs = buildStarterDocs("standard", "en", { ...ctx, packageManager: "npm" });
    const install = docs.find((d) => d.path === "getting-started/installation.mdx")!.content;
    expect(install).toContain("npm install");
    expect(install).toContain("npm run dev");
    expect(install).toContain("npm run build");
  });

  it("keeps the search tip accurate when search is off", () => {
    const off = buildStarterDocs("standard", "en", { ...ctx, search: false });
    const admonitions = off.find((d) => d.path === "components/admonitions.mdx")!.content;
    expect(admonitions).not.toContain("search box");
    const intro = off.find((d) => d.path === "getting-started/introduction.mdx")!.content;
    expect(intro).not.toContain("**Search**");
  });

  it("points quoted paths at the locale's own content directory", () => {
    const [page] = buildStarterDocs("minimal", "ja", ctx, "src/content/docs-ja");
    expect(page!.content).toContain("src/content/docs-ja/getting-started/index.mdx");
    expect(page!.content).not.toContain("src/content/docs/");
  });

  it("provides the exact Minimal copy", () => {
    const [page] = buildStarterDocs("minimal", "en", ctx);
    expect(page!.content).toContain("title: Getting Started");
    expect(page!.content).toContain("This is your first documentation page. Replace this text with an introduction to your project.");
    expect(page!.content).toContain("## Edit this page");
    expect(page!.content).toContain("## Add a page");
    expect(page!.content).toContain("title: My First Page\nsidebar_position: 2\n---\n\nHello, world!");
    expect(page!.content).toContain("Your new page will appear in the sidebar.");
    expect(page!.content).not.toContain("<CategoryNav");
  });

  it("uses the Tabs and SiteTreeNav components in Standard", () => {
    const docs = buildStarterDocs("standard", "en", ctx);
    const byPath = Object.fromEntries(docs.map((d) => [d.path, d.content]));
    for (const pm of ["pnpm", "npm", "yarn", "bun"]) {
      expect(byPath["components/tabs.mdx"]).toContain(`${pm} install`);
    }
    expect(byPath["components/tabs.mdx"]).toContain('<TabItem label="Bun" value="bun">');
    expect(byPath["guides/organizing-navigation.mdx"]).toContain("\n<SiteTreeNav />\n");
    expect(byPath["getting-started/index.mdx"]).toContain('<CategoryNav category="getting-started" />');
    expect(byPath["guides/index.mdx"]).toContain('<CategoryNav category="guides" />');
    expect(byPath["components/index.mdx"]).toContain('<CategoryNav category="components" />');
  });
});

describe("--template CLI flag", () => {
  it("parses and validates the identifier", () => {
    const args = parseArgs(["my-docs", "--template", "icon-navs", "--yes"]);
    expect(args.template).toBe("icon-navs");
    expect(validateArgs(args)).toBeNull();
    expect(validateArgs(parseArgs(["--template", "fancy"]))).toMatch(
      /Unknown --template "fancy"\. Available templates: minimal, standard, icon-navs/,
    );
  });
});

describe("preset template", () => {
  it("accepts a valid template and passes it through", () => {
    expect(validatePreset({ template: "icon-navs" })).toBeNull();
    expect(presetToChoices({ template: "icon-navs" }).template).toBe("icon-navs");
  });

  it("rejects an unknown or non-string template", () => {
    expect(validatePreset({ template: "docs" })).toMatch(/Unknown template "docs".*in preset/);
    expect(validatePreset({ template: true })).toMatch(/Unknown template true/);
  });

  it("leaves template unset for an older preset", () => {
    expect("template" in presetToChoices({ projectName: "old" })).toBe(false);
  });
});

describe("wizard template step", () => {
  beforeEach(() => {
    promptMocks.select.mockReset();
    promptMocks.multiselect.mockReset();
  });

  const prefilled = {
    projectName: "wizard",
    defaultLang: "en",
    colorSchemeMode: "single" as const,
    singleScheme: "Default Dark",
    themePack: "graphite",
    packageManager: "pnpm" as const,
    githubUrl: "",
  };

  it("asks after the language with Standard preselected and links the guide", async () => {
    promptMocks.select.mockResolvedValueOnce("standard");
    promptMocks.multiselect.mockResolvedValueOnce(["search"]);
    const choices = await runPrompts(prefilled);
    const call = promptMocks.select.mock.calls[0]![0];
    expect(call.initialValue).toBe("standard");
    expect(call.message).toContain(TEMPLATE_GUIDE_URL);
    expect(call.options.map((o: { label: string }) => o.label)).toEqual([
      "Minimal",
      "Standard (recommended)",
      "Icon Navs",
    ]);
    expect(choices.template).toBe("standard");
  });

  it("starts the feature multiselect from the chosen template's defaults", async () => {
    promptMocks.select.mockResolvedValueOnce("minimal");
    promptMocks.multiselect.mockResolvedValueOnce([]);
    await runPrompts(prefilled);
    expect(promptMocks.multiselect.mock.calls[0]![0].initialValues).toEqual(["footerCopyright"]);
  });

  it("fills unspecified features from the template while explicit flags win", async () => {
    const choices = await runPrompts({
      ...prefilled,
      template: "minimal",
      features: { search: true },
    });
    expect(choices.features.sort()).toEqual(["footerCopyright", "search"]);
    expect(promptMocks.select).not.toHaveBeenCalled();
  });

  it("skips the step for template: null (non-interactive, no template)", async () => {
    const choices = await runPrompts({ ...prefilled, template: null, features: {} });
    expect(choices.template).toBeUndefined();
    expect(promptMocks.select).not.toHaveBeenCalled();
  });
});

describe("generated projects", () => {
  it("keeps the original three Getting Started pages when the template is omitted", async () => {
    const dir = await generate("legacy-docs", { features: [] });
    expect(await listDocs(dir)).toEqual([
      "getting-started/index.mdx",
      "getting-started/installation.mdx",
      "getting-started/introduction.mdx",
    ]);
    const config = await fs.readFile(path.join(dir, "zfb.config.ts"), "utf8");
    expect(config).not.toContain("siteDescription");
    expect(config).not.toContain("categoryIcons");
  });

  it("Minimal: one page, optional features off except the copyright, no category icons", async () => {
    const dir = await generate("min-docs", { template: "minimal" });
    expect(await listDocs(dir)).toEqual(["getting-started/index.mdx"]);
    const config = await fs.readFile(path.join(dir, "zfb.config.ts"), "utf8");
    expect(config).not.toContain("categoryIcons");
    expect(config).not.toMatch(/component: "search"/);
    expect(config).not.toContain("docHistory");
    expect(config).not.toContain("sidebarResizer");
    // Theme toggle only = the package default, so nothing is emitted.
    expect(config).not.toContain("headerRightItems");
    expect(config).toContain(`footer: {\n      links: [],\n      copyright: ${JSON.stringify(EXPECTED_COPYRIGHT)},\n    },`);
    for (const off of ["llmsTxt", "docTags", "taglist", "noindex", "imageEnlarge", "versions", "title: \"Docs\""]) {
      expect(config, off).not.toContain(off);
    }
    const pkg = await fs.readJson(path.join(dir, "package.json"));
    expect(pkg.dependencies.diff).toBeUndefined();
  });

  it("Minimal: an explicit feature list still wins, including dropping the copyright", async () => {
    const dir = await generate("min-search", { template: "minimal", features: ["search"] });
    const config = await fs.readFile(path.join(dir, "zfb.config.ts"), "utf8");
    expect(config).toMatch(/component: "search"/);
    expect(config).not.toContain("copyright");
    expect(config).not.toContain("footer:");
  });

  it.each(TEMPLATE_IDS)("%s emits the shared footer copyright", async (template) => {
    const dir = await generate(`copy-${template}`, { template });
    const config = await fs.readFile(path.join(dir, "zfb.config.ts"), "utf8");
    expect(config).toContain(`copyright: ${JSON.stringify(EXPECTED_COPYRIGHT)},`);
    expect(config.match(/<a /g)).toHaveLength(1);
  });

  it("Standard: ten pages, three header categories, site description, no icons", async () => {
    const dir = await generate("std-docs", { template: "standard" });
    expect(await listDocs(dir)).toEqual(STANDARD_DOCS);
    const config = await fs.readFile(path.join(dir, "zfb.config.ts"), "utf8");
    expect(config).toContain(
      `siteDescription: "A place for your project's documentation, guides, and examples."`,
    );
    for (const slug of ["getting-started", "guides", "components"]) {
      expect(config).toContain(`categoryMatch: "${slug}"`);
    }
    expect(config).toContain('labelKey: "nav.guides"');
    expect(config).not.toContain("categoryIcons");
    expect(config).toMatch(/component: "search"/);
  });

  it("Icon Navs: identical content to Standard plus rounded category icons", async () => {
    const std = await generate("same-name", { template: "standard" });
    const icon = await generate("same-name", { template: "icon-navs" });
    const docs = await listDocs(icon);
    expect(docs).toEqual(STANDARD_DOCS);
    for (const doc of docs) {
      const a = await fs.readFile(path.join(std, "src/content/docs", doc), "utf8");
      const b = await fs.readFile(path.join(icon, "src/content/docs", doc), "utf8");
      expect(b, doc).toBe(a);
    }
    const stdConfig = await fs.readFile(path.join(std, "zfb.config.ts"), "utf8");
    const iconConfig = await fs.readFile(path.join(icon, "zfb.config.ts"), "utf8");
    expect(iconConfig).toContain(
      `categoryIcons: {\n      style: "rounded",\n      bySlug: {\n        "getting-started": "rocket",\n        guides: "book-open",\n        components: "components",\n      },\n      headerNav: true,\n    },`,
    );
    // Every mapped slug is also a header entry's own categoryMatch.
    for (const slug of ["getting-started", "guides", "components"]) {
      expect(iconConfig).toContain(`categoryMatch: "${slug}"`);
    }
    const withoutIcons = iconConfig.replace(/    categoryIcons: \{[\s\S]*?\n    \},\n/, "");
    expect(withoutIcons).toBe(stdConfig);
  });

  it("Standard in Japanese, with an English-fallback additional locale", async () => {
    const dir = await generate("ja-docs", {
      template: "standard",
      defaultLang: "ja",
      additionalLangs: ["de"],
    });
    expect(await listDocs(dir)).toEqual(STANDARD_DOCS);
    expect(await listDocs(dir, "src/content/docs-de")).toEqual(STANDARD_DOCS);
    const ja = await fs.readFile(path.join(dir, "src/content/docs/guides/index.mdx"), "utf8");
    expect(ja).toContain("title: ガイド");
    const de = await fs.readFile(path.join(dir, "src/content/docs-de/guides/index.mdx"), "utf8");
    expect(de).toContain("title: Guides");
    const config = await fs.readFile(path.join(dir, "zfb.config.ts"), "utf8");
    expect(config).toContain("siteDescription: \"プロジェクトのドキュメント、ガイド、サンプルをまとめる場所です。\"");
  });

  it("adds optional content on top of the ten base pages", async () => {
    const dir = await generate("std-changelog", {
      template: "standard",
      features: [...templateDefaultFeatureList("standard"), "changelog"],
    });
    expect(await listDocs(dir)).toEqual([...STANDARD_DOCS, "changelog/index.mdx"].sort());
  });

  it("rejects an unknown template before writing anything", async () => {
    await expect(
      generate("bad-template", { template: "fancy" as never }),
    ).rejects.toThrow(/Available templates: minimal, standard, icon-navs/);
  });
});

describe("CLI precedence (real entry point)", () => {
  const pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  const tsxCli = createRequire(path.join(pkgRoot, "../../package.json")).resolve("tsx/cli");

  function runCli(cwd: string, args: string[]): void {
    execFileSync(process.execPath, [tsxCli, path.join(pkgRoot, "src/index.ts"), ...args], {
      cwd,
      stdio: "pipe",
      env: { ...process.env, CI: "1" },
    });
  }

  it("--template overrides the preset template, and preset features beat template defaults", async () => {
    const dir = await tmpDir();
    const preset = path.join(dir, "preset.json");
    await fs.writeJson(preset, { template: "minimal", features: ["search"] });
    runCli(dir, ["site", "--preset", preset, "--template", "icon-navs", "--no-install", "--no-git"]);
    const site = path.join(dir, "site");
    expect(await listDocs(site)).toEqual(STANDARD_DOCS);
    const config = await fs.readFile(path.join(site, "zfb.config.ts"), "utf8");
    expect(config).toContain("categoryIcons");
    expect(config).not.toContain("docHistory");
    expect(config).toMatch(/component: "search"/);
  }, 60_000);

  it("--yes without --template keeps the original output, and an explicit flag beats the template", async () => {
    const dir = await tmpDir();
    runCli(dir, ["plain", "--yes", "--no-install", "--no-git"]);
    expect(await listDocs(path.join(dir, "plain"))).toEqual([
      "getting-started/index.mdx",
      "getting-started/installation.mdx",
      "getting-started/introduction.mdx",
    ]);
    runCli(dir, ["mini", "--yes", "--template", "minimal", "--search", "--no-install", "--no-git"]);
    const config = await fs.readFile(path.join(dir, "mini/zfb.config.ts"), "utf8");
    expect(config).toMatch(/component: "search"/);
    expect(config).not.toContain("sidebarResizer");
    expect(config).toContain(`copyright: ${JSON.stringify(EXPECTED_COPYRIGHT)},`);
    runCli(dir, ["nocopy", "--yes", "--template", "minimal", "--no-footer-copyright", "--no-install", "--no-git"]);
    const noCopy = await fs.readFile(path.join(dir, "nocopy/zfb.config.ts"), "utf8");
    expect(noCopy).not.toContain("copyright");
    expect(noCopy).not.toContain("footer:");
  }, 60_000);

  it("a preset features list without footerCopyright drops the Minimal copyright", async () => {
    const dir = await tmpDir();
    const preset = path.join(dir, "preset.json");
    await fs.writeJson(preset, { template: "minimal", features: [] });
    runCli(dir, ["site", "--preset", preset, "--no-install", "--no-git"]);
    const config = await fs.readFile(path.join(dir, "site/zfb.config.ts"), "utf8");
    expect(config).not.toContain("copyright");
  }, 60_000);
});
