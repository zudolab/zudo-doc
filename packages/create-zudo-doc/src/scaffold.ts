import fs from "fs-extra";
import path from "path";
import { fileURLToPath } from "url";
import type { UserChoices } from "./prompts.js";
import { generateZfbConfig } from "./zfb-config-gen.js";
import { resolveDocSources } from "./doc-sources.js";
import { generateCLAUDEFile } from "./claude-md-gen.js";
import {
  AUTHORING_POLICY_FILE,
  generateAgentsFile,
  generateAuthoringFile,
  generateReadmeFile,
} from "./authoring-gen.js";
import { composeFeatures } from "./compose.js";
import { featureModules } from "./features/index.js";
import { retiredFeatureError } from "./constants.js";
import {
  capitalize,
  destinationLabel,
  hasAncestorPnpmWorkspace,
  pmRunCommand,
  resolveTargetDir,
} from "./utils.js";
import {
  resolveLocalePlan,
  type LocalePlan,
} from "./locale-plan.js";

// Kept as a compatibility export from the pre-list API. Internal scaffold
// emitters consume the resolved LocalePlan directly; see utils.ts for the
// deprecated helper implementation.
export { getSecondaryLang } from "./utils.js";

/**
 * TypeScript mirror of `DEFAULT_SKILL_NAME` in `scripts/setup-doc-skill.sh`
 * (`DEFAULT_SKILL_NAME="${PROJECT_NAME}-wisdom"`, suffix-aware since #3154).
 * The generator cannot import the shell script, so this rule is duplicated
 * here; the two are kept from drifting apart by the committed cross-artifact
 * parity test (#3158).
 *
 * If `projectName` already ends in `-wisdom` (or is exactly `wisdom`), it is
 * used verbatim — appending `-wisdom` again would double the suffix (e.g.
 * `zudo-test-wisdom` → `zudo-test-wisdom-wisdom`), which matches no
 * `.gitignore` entry and leaves the generated skill directory untracked.
 * Otherwise `-wisdom` is appended.
 */
export function deriveDocSkillName(projectName: string): string {
  if (projectName === "wisdom" || projectName.endsWith("-wisdom")) {
    return projectName;
  }
  return `${projectName}-wisdom`;
}

/**
 * Pinned `@takazudo/zudo-doc` version used by `generatePackageJson()`.
 * Hoisted as a shared constant (kept even though it now has a single
 * call site) because `scripts/check-pin-parity.mjs` resolves this exact
 * declaration below via its constant-reference regex form (see that
 * script's `readScaffoldPin()`) — keep the declaration line's shape
 * parseable (const name, `=`, a quoted literal) and do NOT repeat that
 * exact pattern anywhere earlier in this file (a comment containing the
 * literal text would false-match the same regex, since it isn't anchored
 * to a real `export const` statement).
 *
 * `.zudo-doc.json` is NO LONGER seeded here (locked decision #2653 #6 —
 * lazy-create on first `zudo-doc eject`; `packages/zudo-doc/src/eject/index.ts`
 * already tolerates its absence and writes the file on first successful eject).
 *
 * Bumped in lockstep by scripts/release-create-zudo-doc.sh.
 */
export const ZUDO_DOC_PIN = "^17.1.0";

/**
 * Files in `templates/base/**` that must not be copied by the unconditional
 * base mirror. Each entry is matched against the path relative to
 * `templates/base/` (POSIX-style, forward slashes).
 *
 * W2 spec-lock Decision 5 (#1728) — `pages/api/**` is worker-only SSR
 * (uses `@takazudo/zfb-adapter-cloudflare`, `prerender = false`) and is
 * intentionally absent from `templates/base/pages/` already. This list
 * is the explicit policy: future upstream-sync helpers that mirror more
 * of `pages/` into `templates/base/` MUST honour these patterns.
 */
const EXCLUDE_FROM_MIRROR: RegExp[] = [
  /^pages\/api(\/|$)/,
  /^scripts\/setup-doc-skill\.sh$/,
];

/**
 * `fs.copy` filter for the `templates/base/` → target-dir copy. Returns
 * `false` for any path matching {@link EXCLUDE_FROM_MIRROR}. Directories
 * matching an exclusion are skipped wholesale (fs.copy honours filter on
 * directories).
 */
function shouldCopyBaseFile(srcAbs: string, baseDir: string): boolean {
  const rel = path.relative(baseDir, srcAbs).split(path.sep).join("/");
  if (rel === "") return true; // root — always include
  for (const pattern of EXCLUDE_FROM_MIRROR) {
    if (pattern.test(rel)) return false;
  }
  return true;
}

const STARTER_CONTENT_EN = (siteName: string) => `---
title: Getting Started
sidebar_position: 1
---

Welcome to ${siteName}. Choose a topic below to get started.

<CategoryNav category="getting-started" />
`;

const STARTER_CONTENT_JA = () => `---
title: はじめに
sidebar_position: 1
---

ドキュメントへようこそ。以下のトピックから始めてください。

<CategoryNav category="getting-started" />
`;

const STARTER_CHILD_INTRODUCTION_EN = (siteName: string) => `---
title: Introduction
sidebar_position: 1
---

## What is ${siteName}?

${siteName} is a documentation site built with [zudo-doc](https://github.com/zudolab/zudo-doc), a minimal documentation framework powered by zfb, zudo-react, zudo-wind, and MDX.

## Key Features

- MDX authoring with rich component support
- Fast static site generation via zfb
- zudo-wind utilities, package-owned reset, and design tokens; customize the wind preset in \`zfb.config.ts\`
- Optional i18n, search, and more
`;

const STARTER_CHILD_INTRODUCTION_JA = (siteName: string) => `---
title: はじめに
sidebar_position: 1
---

## ${siteName} とは？

${siteName} は [zudo-doc](https://github.com/zudolab/zudo-doc) で構築されたドキュメントサイトです。zfb・zudo-react・zudo-wind・MDX を使ったミニマルなドキュメントフレームワークです。

## 主な機能

- MDX によるリッチなコンポーネントサポート
- zfb による高速な静的サイト生成
- zudo-wind のユーティリティ、パッケージ管理のリセットとデザイントークン（\`zfb.config.ts\` でプリセットを調整できます）
- i18n・検索などオプション機能も充実
`;

const STARTER_CHILD_INSTALLATION_EN = () => `---
title: Installation
sidebar_position: 2
---

## Requirements

- **Node.js 26.15.0** or later
- pnpm (recommended), npm, yarn, or bun

## Create a New Project

Run the scaffolding tool to create a new project:

\`\`\`sh
pnpm create zudo-doc my-docs
\`\`\`

## Start the Dev Server

\`\`\`sh
cd my-docs
pnpm install
pnpm dev
\`\`\`

Open [http://localhost:4321](http://localhost:4321) to view your docs.
`;

const STARTER_CHILD_INSTALLATION_JA = () => `---
title: インストール
sidebar_position: 2
---

## 動作要件

- **Node.js 26.15.0** 以降
- pnpm（推奨）、npm、yarn、または bun

## 新しいプロジェクトを作成する

スキャフォールドツールを実行して新しいプロジェクトを作成します：

\`\`\`sh
pnpm create zudo-doc my-docs
\`\`\`

## 開発サーバーを起動する

\`\`\`sh
cd my-docs
pnpm install
pnpm dev
\`\`\`

[http://localhost:4321](http://localhost:4321) を開いてドキュメントを確認してください。
`;

const CHANGELOG_CONTENT_EN = () => `---
title: Changelog
sidebar_position: 99
---

## Unreleased

- Initial release
`;

const CHANGELOG_CONTENT_JA = () => `---
title: 変更履歴
sidebar_position: 99
---

## 未リリース

- 初回リリース
`;

const CHANGELOG_LANDING_CONTENT_EN = () => `---
title: Changelog
description: Release notes for each package.
sidebar_position: 99
---

Release notes for each package.

<CategoryNav category="changelog" />
`;

const CHANGELOG_LANDING_CONTENT_JA = () => `---
title: 変更履歴
description: パッケージごとのリリースノート。
sidebar_position: 99
---

パッケージごとのリリースノート。

<CategoryNav category="changelog" />
`;

const CHANGELOG_PACKAGE_CONTENT_EN = (slug: string, position: number) => `---
title: "${slug}"
description: Release notes for ${slug}.
sidebar_position: ${position}
---

## Unreleased

- Initial release
`;

const CHANGELOG_PACKAGE_CONTENT_JA = (slug: string, position: number) => `---
title: "${slug}"
description: ${slug} のリリースノート。
sidebar_position: ${position}
---

## 未リリース

- 初回リリース
`;

export async function scaffold(choices: UserChoices): Promise<void> {
  const retiredError = retiredFeatureError(choices.features);
  if (retiredError) throw new Error(retiredError);
  // This must remain before path resolution and every filesystem operation.
  // Direct callers receive the same locale validation as CLI/preset/API users.
  const localePlan = resolveLocalePlan({
    defaultLang: choices.defaultLang,
    additionalLangs: choices.additionalLangs,
    i18n: choices.features.includes("i18n"),
    i18nExplicitlyDisabled:
      choices.explicitlyDisabledFeatures?.includes("i18n"),
  });
  choices.defaultLang = localePlan.defaultLang;
  if (choices.additionalLangs !== undefined) {
    choices.additionalLangs = localePlan.additionalLangs;
  }
  choices.features = localePlan.i18n
    ? [...new Set([...choices.features, "i18n"])]
    : choices.features.filter((feature) => feature !== "i18n");
  if (localePlan.overridesExplicitDisable) {
    console.warn(
      "additional-langs requires i18n; enabling it despite --no-i18n",
    );
  }

  const targetDir = resolveTargetDir(choices);

  if (await fs.pathExists(targetDir)) {
    const contents = await fs.readdir(targetDir);
    if (contents.length > 0) {
      throw new Error(
        `Directory "${destinationLabel(choices)}" already exists and is not empty`,
      );
    }
  }

  // body-foot-util-area.tsx ships the DocHistory component inline (byte-
  // identical to main/src/components/body-foot-util-area.tsx). Selecting
  // bodyFootUtil without docHistory would leave an unresolved import, so we
  // co-enable docHistory. Warn when this overrides an explicit --no-doc-history.
  if (
    choices.features.includes("bodyFootUtil") &&
    !choices.features.includes("docHistory")
  ) {
    if (choices.explicitlyDisabledFeatures?.includes("docHistory")) {
      console.warn(
        "body-foot-util requires doc-history; enabling it despite --no-doc-history",
      );
    }
    choices.features = [...choices.features, "docHistory"];
  }

  // A non-empty package list implies the changelog feature. Warn when the
  // CLI explicitly disabled it, then honor the package-layout request.
  if (
    choices.changelogPackages !== undefined &&
    choices.changelogPackages.length > 0 &&
    !choices.features.includes("changelog")
  ) {
    if (choices.explicitlyDisabledFeatures?.includes("changelog")) {
      console.warn(
        "changelog-packages requires changelog; enabling it despite --no-changelog",
      );
    }
    choices.features = [...choices.features, "changelog"];
  }

  // Resolve template directories
  const pkgRoot = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "..", // from dist/ up to packages/create-zudo-doc
  );
  const templatesDir = path.join(pkgRoot, "templates");
  const baseDir = path.join(templatesDir, "base");
  const featuresDir = path.join(templatesDir, "features");

  await fs.ensureDir(targetDir);

  // 1. Copy base template
  // Honour EXCLUDE_FROM_MIRROR so paths like `pages/api/**` (worker-only SSR
  // endpoints) are never emitted into a generated project — see W2 spec-lock
  // Decision 5 (#1728). Today templates/base/ does not contain any excluded
  // paths, but the filter documents the policy in code that runs.
  await fs.copy(baseDir, targetDir, {
    filter: (src: string) => shouldCopyBaseFile(src, baseDir),
  });

  // 2. Copy skill symlinker script when enabled
  if (choices.features.includes("skillSymlinker")) {
    const scriptSrc = path.join(baseDir, "scripts/setup-doc-skill.sh");
    const scriptDest = path.join(targetDir, "scripts/setup-doc-skill.sh");
    await fs.copy(scriptSrc, scriptDest);
  }

  // 2b. Copy user-facing Claude Code skills when enabled
  // Ships the curated zudo-doc-* skills (design-system, translate, version-bump)
  // from the package's own templates/ (npm `files` cannot reach outside the
  // package dir, so these are committed, scaffold-authored variants of the
  // monorepo's .claude/skills/, not read from there directly and not
  // byte-identical to it — each was rewritten to describe the scaffold-real
  // flow (no monorepo-only paths/scripts) instead of the monorepo's own
  // flow — see #2921 (original copy step) and epic #2946 (variant
  // conversion, #2947/#2948).
  if (choices.features.includes("claudeSkills")) {
    const userFacingSkills = [
      "zudo-doc-design-system",
      "zudo-doc-translate",
      "zudo-doc-version-bump",
    ];
    const skillsTemplateDir = path.join(
      featuresDir,
      "claudeSkills/files/.claude/skills",
    );
    for (const skill of userFacingSkills) {
      const skillSrc = path.join(skillsTemplateDir, skill);
      const skillDest = path.join(targetDir, ".claude/skills", skill);
      if (await fs.pathExists(skillSrc)) {
        await fs.copy(skillSrc, skillDest);
      } else {
        // Defensive only — unreachable in a healthy publish, since the
        // template files are committed alongside this source.
        console.warn(`claudeSkills: missing template source for "${skill}", skipping`);
      }
    }
  }

  // 2c. Copy the writing-guide skill when enabled — same shipping model as
  // 2b (committed, scaffold-authored template; not read from the monorepo's
  // .claude/skills/), but an independent checkbox: the writing + navigation
  // guide targets AI-assisted content authoring, which a project may want
  // without the design-system/translate/version-bump bundle (or vice versa).
  if (choices.features.includes("claudeSkillsWriting")) {
    const skillSrc = path.join(
      featuresDir,
      "claudeSkillsWriting/files/.claude/skills/zudo-doc-writing",
    );
    const skillDest = path.join(targetDir, ".claude/skills/zudo-doc-writing");
    if (await fs.pathExists(skillSrc)) {
      await fs.copy(skillSrc, skillDest);
    } else {
      // Defensive only — unreachable in a healthy publish.
      console.warn(
        'claudeSkillsWriting: missing template source for "zudo-doc-writing", skipping',
      );
    }
  }

  const defaultLang = choices.defaultLang;
  const escapedName = capitalize(choices.projectName.replace(/-/g, " "));

  // Place primary content in src/content/docs/
  const primaryContent =
    defaultLang === "ja"
      ? STARTER_CONTENT_JA()
      : STARTER_CONTENT_EN(escapedName);
  await fs.outputFile(
    path.join(targetDir, "src/content/docs/getting-started/index.mdx"),
    primaryContent,
  );

  // Primary language child docs under getting-started/
  const primaryIntroductionContent =
    defaultLang === "ja"
      ? STARTER_CHILD_INTRODUCTION_JA(escapedName)
      : STARTER_CHILD_INTRODUCTION_EN(escapedName);
  await fs.outputFile(
    path.join(targetDir, "src/content/docs/getting-started/introduction.mdx"),
    primaryIntroductionContent,
  );
  const primaryInstallationContent =
    defaultLang === "ja"
      ? STARTER_CHILD_INSTALLATION_JA()
      : STARTER_CHILD_INSTALLATION_EN();
  await fs.outputFile(
    path.join(targetDir, "src/content/docs/getting-started/installation.mdx"),
    primaryInstallationContent,
  );

  // When i18n is ON, place every additional locale's content in the canonical
  // input order. Japanese gets the translated starter prose; all other
  // locales deliberately use the existing English placeholder until a
  // translation is authored.
  for (const locale of localePlan.additionalLangs) {
    const localeDir = `src/content/docs-${locale}`;
    await fs.ensureDir(path.join(targetDir, localeDir));

    const localeContent =
      locale === "ja"
        ? STARTER_CONTENT_JA()
        : STARTER_CONTENT_EN(escapedName);
    await fs.outputFile(
      path.join(targetDir, `${localeDir}/getting-started/index.mdx`),
      localeContent,
    );

    // Additional-locale child docs under getting-started/
    const localeIntroductionContent =
      locale === "ja"
        ? STARTER_CHILD_INTRODUCTION_JA(escapedName)
        : STARTER_CHILD_INTRODUCTION_EN(escapedName);
    await fs.outputFile(
      path.join(targetDir, `${localeDir}/getting-started/introduction.mdx`),
      localeIntroductionContent,
    );
    const localeInstallationContent =
      locale === "ja"
        ? STARTER_CHILD_INSTALLATION_JA()
        : STARTER_CHILD_INSTALLATION_EN();
    await fs.outputFile(
      path.join(targetDir, `${localeDir}/getting-started/installation.mdx`),
      localeInstallationContent,
    );
  }

  // When changelog is ON, create a starter changelog page
  if (choices.features.includes("changelog")) {
    const packageSlugs = choices.changelogPackages ?? [];
    if (packageSlugs.length === 0) {
      const changelogContent =
        defaultLang === "ja" ? CHANGELOG_CONTENT_JA() : CHANGELOG_CONTENT_EN();
      await fs.outputFile(
        path.join(targetDir, "src/content/docs/changelog/index.mdx"),
        changelogContent,
      );
    } else {
      const landingContent =
        defaultLang === "ja"
          ? CHANGELOG_LANDING_CONTENT_JA()
          : CHANGELOG_LANDING_CONTENT_EN();
      await fs.outputFile(
        path.join(targetDir, "src/content/docs/changelog/index.mdx"),
        landingContent,
      );
      for (const [index, slug] of packageSlugs.entries()) {
        const packageContent =
          defaultLang === "ja"
            ? CHANGELOG_PACKAGE_CONTENT_JA(slug, index + 1)
            : CHANGELOG_PACKAGE_CONTENT_EN(slug, index + 1);
        await fs.outputFile(
          path.join(targetDir, `src/content/docs/changelog/${slug}/index.mdx`),
          packageContent,
        );
      }
    }

    for (const locale of localePlan.additionalLangs) {
      if (packageSlugs.length === 0) {
        const localeChangelogContent =
          locale === "ja" ? CHANGELOG_CONTENT_JA() : CHANGELOG_CONTENT_EN();
        await fs.outputFile(
          path.join(
            targetDir,
            `src/content/docs-${locale}/changelog/index.mdx`,
          ),
          localeChangelogContent,
        );
      } else {
        const localeLandingContent =
          locale === "ja"
            ? CHANGELOG_LANDING_CONTENT_JA()
            : CHANGELOG_LANDING_CONTENT_EN();
        const localeDir = `src/content/docs-${locale}/changelog`;
        await fs.outputFile(
          path.join(targetDir, `${localeDir}/index.mdx`),
          localeLandingContent,
        );
        for (const [index, slug] of packageSlugs.entries()) {
          const localePackageContent =
            locale === "ja"
              ? CHANGELOG_PACKAGE_CONTENT_JA(slug, index + 1)
              : CHANGELOG_PACKAGE_CONTENT_EN(slug, index + 1);
          await fs.outputFile(
            path.join(targetDir, `${localeDir}/${slug}/index.mdx`),
            localePackageContent,
          );
        }
      }
    }
  }

  // 3. Generate the one config file. There is no more src/config/settings.ts —
  // every user choice rides straight into zudoDoc({...}) in zfb.config.ts
  // (locked decision #2653 #2 — diff-from-defaults single config).
  const zfbConfigContent = generateZfbConfig(choices, localePlan);
  await fs.outputFile(
    path.join(targetDir, "zfb.config.ts"),
    zfbConfigContent,
  );

  const pkg = generatePackageJson(choices, localePlan);
  await fs.outputFile(
    path.join(targetDir, "package.json"),
    JSON.stringify(pkg, null, 2) + "\n",
  );

  // .zudo-doc.json is intentionally NOT seeded (locked decision #2653 #6 —
  // lazy-create on first `zudo-doc eject`). `packages/zudo-doc/src/eject/index.ts`
  // already tolerates its absence (defaults to `{ packageVersion: "unknown",
  // ejected: {} }`) and writes the file itself on first successful eject.

  const gitignoreLines = [
    "# Build output",
    "node_modules",
    "dist",
    ".zfb",
    ".zfb-build/",
    ".zudo-doc/",
    "",
    "# macOS",
    ".DS_Store",
    "",
    "# Environment",
    ".env",
    ".env.local",
    ".env.*.local",
    "",
    "# Logs",
    "*.log",
    "npm-debug.log*",
    "yarn-debug.log*",
    "pnpm-debug.log*",
    "",
    "# Cloudflare Build Output and local state (zfb-adapter-cloudflare / cf)",
    ".cloudflare/",
    "",
  ];

  // The doc-lookup skill is only generated when skillSymlinker is selected
  // (the setup-doc-skill.sh script and `setup:doc-skill` npm script are gated
  // on the same feature above), so only emit its ignore entries then —
  // otherwise they would be dead rules that could silently hide an unrelated
  // skill a user later installs under a matching name. The skill name is
  // deterministic (deriveDocSkillName(), matching DEFAULT_SKILL_NAME in
  // scripts/setup-doc-skill.sh), so these entries match the directory the
  // script creates. The setup script can target either .claude or .codex, so
  // ignore both possible generated directories. Additional-locale symlinks
  // only exist for i18n projects (the script creates them conditionally), so
  // gate those lines on i18n and mirror the complete resolved locale plan.
  if (choices.features.includes("skillSymlinker")) {
    const skillName = deriveDocSkillName(choices.projectName);
    gitignoreLines.push(
      "# Generated doc-lookup skill",
      `.claude/skills/${skillName}/SKILL.md`,
      `.claude/skills/${skillName}/docs`,
      `.codex/skills/${skillName}/SKILL.md`,
      `.codex/skills/${skillName}/docs`,
    );
    if (localePlan.i18n) {
      for (const locale of localePlan.additionalLangs) {
        gitignoreLines.push(
          `.claude/skills/${skillName}/docs-${locale}`,
          `.codex/skills/${skillName}/docs-${locale}`,
        );
      }
    }
    gitignoreLines.push("");
  }

  // docSources output: the package-owned doc-sources plugin owns each source's
  // mount directory in every locale content tree plus its managed assets under
  // public/doc-sources/, and rewrites them on every build and under
  // `zudo-doc sources watch` — generated output, never source.
  const docSources = resolveDocSources(choices.features);
  if (docSources.length > 0) {
    gitignoreLines.push("# Generated docSources output");
    for (const source of docSources) {
      gitignoreLines.push(`src/content/docs/${source.id}/`);
      if (localePlan.i18n) {
        for (const locale of localePlan.additionalLangs) {
          gitignoreLines.push(`src/content/docs-${locale}/${source.id}/`);
        }
      }
    }
    gitignoreLines.push("public/doc-sources/", "");
  }

  await fs.outputFile(
    path.join(targetDir, ".gitignore"),
    gitignoreLines.join("\n"),
  );

  // Emit a pnpm-workspace.yaml with the pnpm 12 project settings.
  // pnpm >= 11 defaults minimumReleaseAge to 1440 (1 day), which blocks
  // `pnpm install`/CI from resolving a freshly-published @takazudo bump for
  // a full day; the built-in minimumReleaseAgeExclude matcher can't be
  // pointed at this project's peer-nested lockfile keys (upstream pnpm
  // limitation), so the gate is disabled outright rather than excluded
  // per-package. pnpm 12 reads non-auth settings from this file only
  // (.npmrc is auth/registry only) and approves install scripts through
  // allowBuilds. trustPolicyExclude keeps undici-types@6.21.0 installable
  // under trustPolicy=no-downgrade: that exact release dropped the provenance
  // attestation its predecessors carried (pnpm/pnpm#8889). The exclusion is
  // pinned to the known-safe version so a later undici-types bump is reviewed.
  // Skipped when an ANCESTOR directory already has a pnpm-workspace.yaml
  // (e.g. scaffolding into `apps/docs/` under an existing pnpm monorepo) —
  // pnpm resolves the nearest pnpm-workspace.yaml upward from cwd as the
  // workspace root, so writing a new one here would carve the generated
  // project out of the parent workspace instead of joining it. Mirrors
  // `initGitRepo`'s "never nest" precedent (see utils.ts).
  if (!hasAncestorPnpmWorkspace(targetDir)) {
    const buildApprovals = ["esbuild"];
    if (choices.features.includes("mcp")) buildApprovals.push("workerd", "sharp");
    await fs.outputFile(
      path.join(targetDir, "pnpm-workspace.yaml"),
      "# pnpm 11 and later default minimumReleaseAge to 1440min; the exclude matcher can't match this project's peer-nested lockfile keys (upstream pnpm bug), so disable the gate outright.\n" +
        "minimumReleaseAge: 0\n" +
        "# pnpm 12 reads trust and build settings here. .npmrc is auth and registry only.\n" +
        "trustPolicyExclude:\n  - undici-types@6.21.0\n" +
        "allowBuilds:\n" +
        buildApprovals.map((name) => `  ${name}: true\n`).join(""),
    );
  } else {
    // Ancestor already has a pnpm-workspace.yaml: we deliberately do NOT write
    // our own (it would carve this project out of the parent workspace — see
    // above). But then pnpm applies the PARENT workspace's minimumReleaseAge
    // (1440min by default in pnpm 11), so freshly-published @takazudo bumps
    // still can't install for a day — the exact failure this file guards
    // against. We can't safely edit the parent's config, so instruct the user
    // to disable the gate there instead of silently leaving them blocked.
    console.warn(
      "pnpm-workspace.yaml exists in an ancestor directory — skipping the generated one to avoid nesting a second workspace. If `pnpm install` blocks freshly-published @takazudo releases, add `minimumReleaseAge: 0` to your parent pnpm-workspace.yaml.",
    );
  }

  const claudeContent = generateCLAUDEFile(choices, localePlan);
  await fs.outputFile(path.join(targetDir, "CLAUDE.md"), claudeContent);

  // The editorial policy and its two other entry points. Written before
  // composeFeatures so a feature postProcess (mcp) appends to README.md
  // instead of replacing it.
  await fs.outputFile(
    path.join(targetDir, AUTHORING_POLICY_FILE),
    generateAuthoringFile(choices, localePlan),
  );
  await fs.outputFile(
    path.join(targetDir, "AGENTS.md"),
    generateAgentsFile(choices),
  );
  await fs.outputFile(
    path.join(targetDir, "README.md"),
    generateReadmeFile(choices),
  );

  // 4. Compose features (copy feature files + inject into shared files)
  await composeFeatures(
    targetDir,
    choices,
    featureModules,
    featuresDir,
    localePlan,
  );

  // Ensure content directories exist
  await fs.ensureDir(path.join(targetDir, "src/content/docs"));
}

function generatePackageJson(
  choices: UserChoices,
  localePlan: LocalePlan,
) {
  // Intentionally absent from scaffolded deps:
  //   @takazudo/zudo-doc-md-plugins — the legacy JS remark/rehype pipeline it
  //   would have named was retired outright (packages/md-plugins/ deleted,
  //   #2683); its parity coverage lives in e2e/smoke-markdown-features.spec.ts.
  //   Zero references in generator templates/source.
  const deps: Record<string, string> = {
    // zfb engine — distributed as published native engine packages (the
    // platform package ships via an optionalDependency of
    // @takazudo/zfb-<platform>); pinned to the exact stable 9.2.0 package
    // family (9.0.0 never fully reached npm). 9.0.0 previews Cloudflare
    // adapter projects from the packaged Build Output through Workerd
    // instead of `wrangler dev` (see the mcp block below); a static scaffold
    // has no adapter and is unaffected. 9.0.1 fixes dev refreshes for the
    // root mdx-components map and newly created watched files. 8.3.0 reports the prepared representation on the dev
    // server's content-prepare line, carries a failed dev tick's page
    // selection and entry-runner work into the next tick, and points CLI,
    // package README, and scaffold template links at zfb.zudolab.dev.
    // Runtime, md-wasm, and the Cloudflare adapter have no package-specific
    // changes in 8.3.0. 8.2.0 drops the macOS read-start mtime slack that flipped
    // dev-server readiness after boot, refreshes yanked pin-project-lite
    // and vulnerable serde_json, and points the missing Darwin binary
    // diagnostic at the moved troubleshooting page. 8.1.5 reports startup
    // progress, keeps startup telemetry through server supervision, and
    // suppresses the ready banner during shutdown. Runtime, md-wasm, and
    // the Cloudflare adapter have no package-specific changes in 8.1.5 or
    // 8.2.0. 8.1.4 keeps rendered pages when public files would overwrite
    // them. 8.1.1 bundles leading .well-known routes and serves injected
    // SSR routes in dev.
    // 8.0.0 removed the global content helpers. Pages read
    // ctx.content (list/get/prepare/readSource), entry.id replaces
    // entry.slug, getStaticProps runs for every route and must return
    // { props }, and createPageRouter takes content. The release also
    // exports HostProviderOptions / createHostRuntimeProvider and accepts
    // watchDirectories on addVirtualModule. Peers are ^9.2.0. Linux
    // x64, macOS and Windows npm installs keep a native carrier.
    // The two literals below must match root package.json's
    // dependencies["@takazudo/zfb"] / ["@takazudo/zfb-runtime"] —
    // enforced by scripts/check-pin-parity.mjs (W4A — #1732).
    // Bumped to next.13 in S6 (#1808) — absorbs the next.12 breaking change
    // (4 former-Core features moved to opt-in markdown.features block).
    // Bumped to next.14 (#1817) — fixes the ruby SSR-500 (#1815) and the
    // tocExport indented-export build break (#1814), letting both features
    // be re-enabled in the showcase markdown.features block.
    // Bumped to next.19 (#1824) — next.18 hard-removed the built-in
    // imageEnlarge markdown feature (now re-implemented in userland via an MDX
    // p-override); next.19 adds the islands esbuild react/jsx-runtime→preact
    // alias fix (Takazudo/zudo-front-builder#633) that next.18 lacked.
    // Bumped to next.21 — next.20/next.21 are Rust-engine-internal robustness
    // releases (no SDK API change): dev cold-boot 200, dev watch-ADD discovery
    // of newly-added content files, and bounded waits fixing build/dev hangs.
    // Bumped to next.22 — additive bundler/markdown migration-parity release (no
    // breaking config change): Vite import.meta.glob eager transform, bundle.exclude
    // glob knob, opt-in markdown hardBreaks (default false), and config-eval V8
    // web polyfills + tsconfig path-alias composition fixes.
    // Bumped to next.23 — zfb/config ambient type improvements (BundleConfig +
    // bundle field in ZfbConfig; fixes Takazudo/zudo-front-builder#678).
    // Bumped to next.25 — BREAKING: removes `admonitionsPreset` (configs
    // still setting it hard-error at load). Replaced by the generic
    // `markdown.features.directives` map; host zfb.config.ts migrated
    // in zudolab/zudo-doc#1840.
    // Bumped to next.28 — next.26/next.28 are fix/feature releases (no
    // consumer-facing breaking change): UTF-8 preserved in directive
    // quoted attrs (`:::note{title="日本語"}`), `.mdx` page-source extension
    // stripped from route templates, and embedded-V8 worker console capture
    // so render failures surface `console.*` output. next.27 is unusable
    // for adapter consumers — its tarball omitted emit-worker.mjs
    // (Takazudo/zudo-front-builder#794, fixed in next.28) — so never pin 27.
    // Bumped to next.30 — adds Next.js-style `[[...slug]]` optional-catchall
    // route syntax (Takazudo/zudo-front-builder#812) and raises the zfb-runtime
    // hono floor to ^4.12.23, clearing 9 advisories (#813); also two router
    // hardening fixes (overlapping-sibling rejection #816, per-segment rank
    // sort for dev/prod parity). No consumer-facing breaking change.
    // Bumped to next.31 — CSS-pipeline and islands-scanner fixes (no
    // consumer-facing breaking change): authored-CSS path when Tailwind is
    // disabled, reproducible CSS-Modules scoped names (project-relative paths),
    // dev-mode git-restore detection, Tailwind temp-file cleanup, and a
    // near-miss `"use client"` directive scanner.
    // next.33 added hierarchical heading IDs
    // (Takazudo/zudo-front-builder#871): `markdown.features.headingIds.strategy`.
    // zudo-doc now uses that strategy unconditionally in its package preset.
    // next.35 fixes resolve_links rewriting bare same-page `[text](#anchor)` /
    // `[text](?query)` links to `/<parent-dir>/#anchor` (zudolab/zudo-doc#1948,
    // upstream Takazudo/zudo-front-builder#875).
    // next.38 adds client scripts (`.client.*` + `clientScript()`), the
    // `when="media"` island strategy, exported VNode types, and stricter
    // cross-file anchor validation. BREAKING upstream: the no-op
    // `linkValidation.allowExternal` knob was removed — neither the host nor
    // the generated config ever emitted it, so no migration is needed here.
    // next.39 is features + fixes, no breaking changes:
    // npm-dist `"use client"` island scanning, link-resolution fixes for
    // directory-style hrefs, and island-registry hardening (warns on island
    // marker-name collisions).
    // next.40 flips `zfb dev` to lazy rendering by default —
    // pages render on first request instead of on every file-change tick
    // (Takazudo/zudo-front-builder#1029); `ZFB_DEV_EAGER=1` restores eager
    // mode. Dev-server-only change, no build/config migration needed.
    // next.41 adds a URL-space fallback in resolve_links —
    // dir-style hrefs written from non-index pages now resolve against the
    // page's URL directory when the file-space lookup misses
    // (Takazudo/zudo-front-builder#1030) — and the data-file skip warning
    // (e.g. for `_category_.json`) now respects the collection's
    // include/exclude globs (#1032). No consumer-facing breaking change.
    // next.42/next.43: release-tooling + formatter-glob fixes only (npm-publish
    // idempotency, gitignored-artifact excludes). No consumer-facing change.
    // next.44: embed-as-library enhancements only — ServerBuilder::with_page_cache
    // for live content, an opt-in ExternalInvalidationHook to narrow
    // extraWatchPaths rebuilds, and TS-config-loader path canonicalization
    // (Takazudo/zudo-front-builder#1036–#1043). next.45: docs-only. next.46:
    // opt-in dev boot-lazy mode (#1057) + client-router timer lifecycle fixes —
    // dev-server-only. Historical dual light/dark theme support (themeLight/
    // themeDark on CodeHighlightConfig, --shiki-light/--shiki-dark, #1067) plus
    // stricter build-start validation that rejects unknown theme names. next.48:
    // re-export @takazudo/zfb/config from the zfb-shim.d.ts type shim — type-only
    // fix, additive. next.49: client-router WebKit bfcache fix —
    // re-sync the history index + originalLocation on a bfcache restore so
    // browser Back after an SPA navigation returns to the previous page instead
    // of skipping an entry — runtime-only bug fix, additive. next.50:
    // client-router fix to commit the SPA history entry BEFORE the View
    // Transition, so on WebKit/iOS a single browser Back after an SPA navigation
    // creates a distinct history entry instead of falling off the site —
    // runtime-only bug fix, additive. next.51: additive public-API
    // surface — VNode/VNodeArray/VNodeObject are now exported from
    // "@takazudo/zfb" (#972) — plus removal of the no-op linkValidation.allowExternal
    // knob (#925); both are non-breaking for a fresh scaffold. Highlight config
    // is package-preset-owned: fresh scaffolds delegate to zudoDoc(), whose
    // preset selects class mode without emitting theme names project-side.
    // next.52 adds the
    // `ClientRouter({ preserveHtmlAttrs })` option (zfb#1104) — consumers can
    // declare runtime `<html>` attribute names to preserve across SPA swaps so
    // e.g. `data-sidebar-hidden` / `data-theme` survive (zudolab/zudo-doc#2200).
    // Additive, non-breaking for a fresh scaffold. next.53:
    // zfb-content GFM-autolink fix — terminate the autolink path at CJK
    // boundaries (zfb#1105). Content-rendering bug fix, additive; relevant for
    // CJK (e.g. Japanese) docs. No consumer-facing / CLI breaking change.
    // next.54: bug-fix + perf release — cross-OS CSS hash stability,
    // multi-valued response headers (e.g. multiple Set-Cookie),
    // supplementary-plane CJK reading-time, plus CLI/server/runtime hardening
    // and render perf passes. No consumer-facing / CLI breaking change.
    // next.65: dev-render of package-injected routes (zfb#1227,
    // landed next.63) + islands bundler now seeds the host tsconfig `paths`
    // (e.g. `@/*`) into its synthetic tsconfig (zfb#1238) — fixes silent island
    // hydration failure under route injection. Unblocks packageOwnedRoutes.
    // No consumer-facing / CLI breaking change.
    // next.68: routine toolchain bump from next.67, adopted in
    // lockstep with the root package.json pins. No consumer-facing / CLI change.
    // next.69: routine toolchain bump from next.68, adopted in
    // lockstep with the root package.json pins. No consumer-facing / CLI change.
    // next.70: routine toolchain bump from next.69, re-aligned with the root
    // package.json pins (root was bumped in b5489acf; this scaffold pin lagged
    // at next.69 and broke check-pin-parity). No consumer-facing / CLI change.
    // next.71: routine toolchain bump from next.70, carrying the
    // zfb external-@import hoisting work. No consumer-facing / CLI change.
    // next.72: routine toolchain bump from next.71, adopted in
    // lockstep with the root package.json pins. No consumer-facing / CLI change.
    // next.74: routine toolchain bump from next.72 (next.73
    // skipped), adopted in lockstep with the root package.json pins. No
    // consumer-facing / CLI change.
    // next.75: toolchain bump from next.74 restoring Tailwind
    // class-candidate scanning through symlinked project trees
    // (zudolab/zudo-doc#2511), adopted in lockstep with the root package.json
    // pins. No consumer-facing / CLI change.
    // next.76: routine toolchain bump from next.75, adopted in
    // lockstep with the root package.json pins. No consumer-facing / CLI change.
    // next.77: router persistence/history fixes and runtime island remount
    // support. next.78 added production HTML minification. next.81 added the
    // package-root semantic highlight API plus island resource delivery
    // (zfb#1633/#1643). next.83 completes bundle.exclude dependency staging
    // for package-owned overlay routes (zfb#1645/#1649); next.84 canonicalizes
    // linked package-route identity so SSR shares one framework singleton
    // (zfb#1650/#1651). next.85 also remaps absolute project imports from
    // virtual host modules into the staged project graph, preserving that
    // singleton across host-callable wiring (zfb#1652/#1653). The zfb family
    // must stay in lockstep because the WASM browser entry depends on its
    // resource-aware island pipeline.
    // 1.1.0: container-directive fixes (multi-block bodies, unclosed-opener
    // diagnostics) plus highlighting for fences nested in MDX JSX bodies and
    // directives. Content-rendering fixes, additive.
    // 2.0.0: BREAKING — the `githubAutolinks` markdown feature was removed
    // (`GithubAutolinksConfig` is gone from `zfb/config`, and a config still
    // setting it hard-errors at load). A fresh scaffold never emitted it, so
    // there is no generator-side migration. Additive alongside it:
    // `strictContentBridge`, a build-only gate that fails `zfb build` when a
    // collection entry falls back to `<pre data-zfb-content-fallback>`.
    // 2.3.0/2.3.1: additive + bugfix only (desktop TOC collapse toggle,
    // markdown fragment validation fixes, dev-server CSS rebuild loop fix).
    // No generator-side migration.
    // 2.4.0: additive + bugfix only (plugin log envelopes rendered on the
    // terminal, stale plugin bundle temp-file sweeping, an SSR request-param
    // detector wired into dev/build/check, and a wrangler minimum-version gate
    // in `zfb preview` replacing the old exact-equality check). A fresh
    // scaffold ships no plugins and no SSR routes, so there is no
    // generator-side migration.
    // 2.5.0: `markdown.gfm`'s conservative default now also includes
    // `autolinkLiteral`, so bare URLs in markdown render as links without
    // config. Behavioral, but purely additive for authors; a partial `gfm`
    // object still inherits the default for keys it does not name, so the
    // preset's `{ taskListItem, footnoteDefinition }` picks it up for free.
    // 2.5.1: bugfix only — autolink-literal unwrapping now matches on the
    // visible text rather than the URL alone (and spares footnote bodies and
    // nested link labels), plus CJK-friendly emphasis/hard-break and math
    // handling at the secondary parse sites. No generator-side migration.
    // 2.5.2: bugfix only — blank-line-separated container directives now nest,
    // collapsed-run recognition is gated/tolerant of the split shape, the
    // opener paragraph's fence state carries into the sibling scan, and
    // reconstruct_jsx stops swallowing nested Break nodes. No generator-side
    // migration.
    // 2.6.0: adds render-artifact export plumbing (emitRenderArtifacts
    // config/CLI flag, region identity + raw-source digest + headings
    // metadata, render-artifact sentinel wrap/extract/strip) — flag-off by
    // default, so a fresh scaffold needs no config change to pick it up.
    // Also fixes the client router to tolerate about:srcdoc history
    // restrictions. No generator-side migration.
    // 2.10.1: routine toolchain bump from 2.10.0, adopted in lockstep with the
    // root package.json pins. No generator-side migration.
    // 2.11.0: additive only. Islands gain an observable post-mount DOM marker
    // (`ISLAND_MOUNTED_ATTR` = `data-zfb-island-mounted`), written on the island
    // wrapper after mount() returns and never emitted at SSR, with the
    // documented consumer gate `[data-zfb-island]:not([data-zfb-island-mounted])`.
    // Dev-server hydration readiness is now published atomically, renderHtml
    // preserves custom component body HTML instead of flattening it, and the
    // router reserves the `__paths__` route prefix. A fresh scaffold authors no
    // `__paths__` route and opts into nothing here, so there is no
    // generator-side migration.
    // 2.12.0 adds the deterministic standalone `zfb css` command for compiling
    // one CSS entrypoint without route discovery or page rendering, and fixes
    // a Back race before ClientRouter DOM swaps. Both changes are additive
    // tooling/runtime behavior; a fresh scaffold needs no config migration.
    // 2.14.0: additive behavior and bug fixes. zfb can bundle authored CSS
    // imports when Tailwind is off, scans claimed root-package CSS sources,
    // and adds the optional `strictPlainCssImports` flag (default false).
    // Parser fixes also ship in zfb-md-wasm; runtime and the Cloudflare adapter
    // have no package-specific behavior change. Public exports and engine
    // requirements stay unchanged, so a fresh scaffold needs no migration.
    // 2.14.3: lockstep release metadata and rebuilt md-wasm artifacts only.
    // Public APIs, exports, config defaults, engine requirements, and shipped
    // wasm byte sizes stay unchanged, so a fresh scaffold needs no migration.
    // 2.15.0: `ts`/`typescript` fences now resolve to the TypeScript grammar
    // and `tsx` to TypeScriptReact, where both previously fell back to
    // JavaScript. The content-pipeline fingerprint moves to v3, so the first
    // build after upgrading re-renders cached content under the new grammar
    // set. Token classes stay on the same semantic-role vocabulary, so themes
    // need no new rules and a fresh scaffold needs no migration.
    // 2.15.1: documentation-only upstream release — the md-wasm README gained a
    // note about the artifact-size repair sequence's compression tolerance. The
    // four shipped wasm binaries are byte-size identical to 2.15.0 (rebuild
    // noise only), and no public API, export, config default, or engine
    // requirement moves, so a fresh scaffold needs no migration.
    // 2.16.0: one upstream bug fix, plus a documentation-only md-wasm change.
    // zfb's esbuild version-gate spawn (`ensure_binary_verified`) now retries on
    // `ETXTBSY` through zfb-build's existing retry loop instead of a bare
    // `.output()`, so a build no longer dies with `Text file busy (os error 26)`
    // on the first exec of a binary a packaged zfb has only just written to a
    // tempdir. The fix ships in the five platform binary packages, which roll to
    // 2.16.0 with the wrapper. zfb-runtime and zfb-adapter-cloudflare have no
    // package-specific change; md-wasm changes only its README (a digest
    // disclaimer beside the shipped-size table), keeps every artifact at its
    // 2.15.1 byte size, and moves all four wasm SHA-256 digests as every release
    // does — pin by semver, as here, and there is nothing to re-pin. No public
    // API, export, config default, or engine requirement moves, so a fresh
    // scaffold needs no migration.
    // 2.17.0: zfb and md-wasm bump the YAML frontmatter parser to
    // noyalib-serde-yaml 0.0.43 (upstream reports every YAML corpus case parses
    // byte-identically), which recompiles the four wasm artifacts at slightly
    // moved sizes; zfb-runtime and zfb-adapter-cloudflare change only their
    // README/description. No public API, export, config default, or engine
    // requirement moves, so a fresh scaffold needs no migration.
    // 2.18.0: zfb reworks package-injected routes and plugin virtual modules —
    // the islands scanner now resolves plugin virtual modules and is seeded with
    // package-route entrypoints, dev CSS content globs are seeded from injected
    // routes, injected-route entrypoints and their import closure are staged as
    // exact files, and SSR virtual modules may import those canonical files while
    // the hidden-path guard still holds. zfb-runtime, zfb-adapter-cloudflare, and
    // md-wasm carry no package-specific change. No public API, export, config
    // default, or engine requirement moves, so a fresh scaffold needs no migration.
    // 2.19.0: zfb adds the opt-in `ZFB_KEEP_BUILD_SHADOW=1` diagnostic flag and
    // moves its YAML parser to noyalib-serde-yaml 0.0.44, which upstream verified
    // as equivalent across all 18 baseline cases. zfb-runtime and
    // zfb-adapter-cloudflare have no package-specific change. md-wasm rebuilds
    // its four artifacts with that parser patch, changing byte sizes and digests
    // without changing exports or public APIs. A fresh scaffold needs no config
    // migration.
    // 2.20.0: zfb narrows `allocate_build_tempdir` error context while keeping
    // bundler error text byte-for-byte unchanged. zfb-runtime and
    // zfb-adapter-cloudflare have no package-specific change. md-wasm moves its
    // over-ceiling opt-in from an environment variable to
    // `--allow-over-ceiling`; artifact sizes stay unchanged while digests move
    // as in every release. A fresh scaffold needs no config migration.
    // 2.20.1: lockstep release metadata only — all five upstream JS packages
    // report no package-specific changes, and the published-tarball delta is
    // limited to each package's own version field plus the five platform-binary
    // `optionalDependencies` pins. No public API, export, config default, or
    // engine requirement moves, so a fresh scaffold needs no config migration.
    // 2.20.2: zfb fixes injected-route dependency staging for npm/pnpm workspace
    // packages and preserves explicit symlink resolution. The companion
    // package changelogs report no package-specific changes; md-wasm's tarball
    // also changes its four published WASM artifacts. No scaffold config
    // migration is required.
    // 2.21.0: includes 2.20.3's single-Preact-runtime SSR fix and scopes
    // bundler collection seeds to each collection's `include` filter, plus a
    // node_modules import-scan memoization perf improvement. The companion
    // packages have no package-specific changes; md-wasm rebuilt its WASM
    // artifacts. No scaffold config migration is required.
    // 2.21.1: bug fixes only — `zfb dev` / `zfb build` start faster (the
    // embedded Tailwind hash is stamped at build time), workspace-package
    // staging keeps manifest-declared dirs, and `zfb dev` watches SSR module
    // deps outside the watch roots. The companion packages have no
    // package-specific changes; md-wasm rebuilt its WASM artifacts. No
    // scaffold config migration is required.
    // 2.22.1: zfb fixes dev live reload and lazy boot; md-wasm retains
    // workerd-specific parse/highlight exports while retaining browser paths.
    // No scaffold config migration is required.
    // 8.1.4: zfb keeps rendered pages when public files would overwrite them
    // (including case-only collisions), preview serves encoded public names
    // and keeps middleware queries, and Markdown/MDX preserve reference
    // links, soft breaks and root-relative links. zfb-runtime's peer is the
    // exact 8.1.4 zfb pin, so the family moves together. 8.1.3 had no
    // package-specific changes. No scaffold config migration.
    // 8.2.0: zfb drops the macOS read-start mtime slack that flipped
    // dev-server readiness after boot, refreshes yanked pin-project-lite
    // and vulnerable serde_json, and points the missing Darwin binary
    // diagnostic at the moved troubleshooting page. zfb-runtime's peer is
    // the exact 8.2.0 zfb pin, so the family moves together. 8.1.5 and
    // 8.2.0 have no package-specific changes in zfb-runtime, zfb-md-wasm,
    // or zfb-adapter-cloudflare. No scaffold config migration.
    // 8.3.0: zfb reports the prepared representation on the dev server's
    // content-prepare line and carries a failed dev tick's page selection
    // and entry-runner work into the next tick. CLI, README, and scaffold
    // template links point at zfb.zudolab.dev. zfb-runtime's peer is the
    // exact 8.3.0 zfb pin, so the family moves together. zfb-runtime,
    // zfb-md-wasm, and zfb-adapter-cloudflare have no package-specific
    // changes. The four published md-wasm WASM hashes changed; their byte
    // lengths stayed the same. No scaffold config migration.
    // 9.0.0/9.0.1: adapter-mode `zfb preview` serves the packaged
    // .cloudflare/output/v1/ (cloudflare.config.ts +
    // `zfb-adapter-cloudflare package --mode preview`) instead of handing off
    // to `wrangler dev`, and the Wrangler minimum-version check is gone. The
    // MCP preset migrates to cloudflare.config.ts and the `cf` CLI; static
    // scaffolds need no config migration.
    // 9.0.2: getCloudflareContext() throws outside a Worker request. 9.0.3
    // accepts a symlinked project root when packaging Build Output.
    // 9.1.0 adds zudo-wind utilities (gradient masks, language revision 15,
    // rings, animation, gradients, filters, responsive containers, and theme
    // tokens for animations, blurs, drop shadows and keyframes) and rejects
    // conflicting wind defaults. zfb-runtime, zfb-md-wasm, and
    // zfb-adapter-cloudflare have no package-specific changes.
    // 9.2.0 is a bug-fix release: zfb dev public-file and error-page
    // serving, build base-prefixing of resource URLs, inline whitespace when
    // minifying, heading slugs from rendered text, and zfb-runtime client
    // router navigation fixes. zfb-adapter-cloudflare has no package-specific
    // changes. The four md-wasm WASM digests change with the embedded version.
    // zfb-runtime's peer is the exact 9.2.0 zfb pin, so the family moves
    // together. Static scaffolds need no config migration.
    "@takazudo/zfb": "9.2.0",
    "@takazudo/zfb-runtime": "9.2.0",
    "@takazudo/zfb-md-wasm": "9.2.0",
    // @takazudo/zudo-doc — published from this monorepo via
    // .github/workflows/publish-zudo-doc.yml. The pin here is bumped in
    // lockstep by scripts/release-create-zudo-doc.sh whenever zudo-doc's
    // version moves, so a fresh scaffold pulls the version we just published.
    // RELEASE DEPENDENCY (zudolab/zudo-doc#2188): the base template's
    // global.css now `@import`s `@takazudo/zudo-doc/content.css`, an export
    // added alongside this pin. The pinned range MUST resolve to a PUBLISHED
    // version that ships that export — published 0.2.9 does NOT. check-pin-parity
    // ties this pin to packages/zudo-doc's version, so the lockstep release
    // bumps both together; do not cut a create-zudo-doc release until the
    // matching @takazudo/zudo-doc version (with content.css) is on npm.
    // RELEASE DEPENDENCY (same shape as the content.css one above): the
    // docHistory `dev`/`dev:network` scripts now invoke `run-parallel`, a bin
    // added to @takazudo/zudo-doc in 5.14.0. ZUDO_DOC_PIN starts at that
    // published release so every fresh docHistory scaffold resolves a package
    // that ships bin/run-parallel.mjs instead of failing at `dev` with
    // `run-parallel: not found`.
    // ZUDO_DOC_PIN is the shared constant — scaffold() uses the same value
    // to seed .zudo-doc.json so the provenance and the dep can never drift.
    "@takazudo/zudo-doc": ZUDO_DOC_PIN,
    // zod — used by the generated zfb.config.ts. zfb-config-gen emits
    // `import { z } from "zod"` for the content-collection schema +
    // `z.toJSONSchema(...)` conversion. Without this dep, the consumer
    // fails at `zfb build` with esbuild "Could not resolve 'zod'" before
    // any page compiles. The Astro→zfb retarget (3f0042f7) added the
    // import without the runtime dep; W6B (#1735) consumer-build
    // verification was the first to actually exercise it.
    zod: "^4.3.6", // floor matches @takazudo/zudo-doc's peer dep (package.json peerDependencies)
    // katex is intentionally ABSENT here. `math` is not a create-zudo-doc
    // feature (it defaults to `false` in DEFAULT_SETTINGS) and
    // @takazudo/zudo-doc now loads katex via a rejection-handled dynamic
    // import that stays non-build-fatal when the package is absent (#4206 /
    // #4209). A project that turns `math: true` on by hand must
    // `pnpm add katex` itself — see the math-equations doc.
    // diff is likewise intentionally ABSENT from this unconditional block —
    // it is added below, gated on the docHistory feature, for the same
    // #4206 / #4209 reason: the doc-history route's `import("diff")` is now
    // rejection-handled instead of build-fatal when docHistory is off.
    // (@takazudo/zdtp is NOT here — it is gated on the designTokenPanel
    // feature, see the block below. It WAS unconditional from #2660 through
    // #4018: `chrome/derive.tsx`'s `deriveBodyEndIslands` statically imports
    // the REAL `DesignTokenPanelBootstrap` for EVERY `createChrome` consumer
    // (zero host wiring when the setting is on), and that component used to
    // import `@takazudo/zdtp/constants` at module scope — so a barebone
    // designTokenPanel:OFF project still died with "Could not resolve
    // '@takazudo/zdtp/constants'". #4018 vendored those constants into
    // @takazudo/zudo-doc, leaving only a rejection-handled
    // `import("@takazudo/zdtp")` that esbuild tolerates when the package is
    // absent, so the dep is now genuinely conditional (#4009).
    // (@takazudo/zudo-doc-history-server is NOT here — it is gated on the
    // docHistory or assetViewer features, see the block below. It was briefly unconditional
    // (#3080) to work around doc-history-area importing its `/exclude` subpath
    // at module scope; that root cause was fixed in #3110 by moving
    // compileExclude into @takazudo/zudo-doc itself, so the workaround is gone
    // and a docHistory-OFF project no longer carries the dep. A package-side
    // reachability guard now prevents the class from returning — see
    // packages/zudo-doc/src/__tests__/optional-peer-reachability.test.ts.)
  };

  if (choices.features.includes("mcp")) {
    // MCP is the only generated deployment preset in v1. These runtime
    // packages are installed only for MCP consumers; agent-export-only and
    // barebone sites remain provider-independent.
    // Keep the adapter in lockstep with the zfb family (and root pin), checked
    // by scripts/check-pin-parity.mjs.
    deps["@takazudo/zfb-adapter-cloudflare"] = "9.2.0";
    // Match @takazudo/zudo-doc's optional peer exactly. The package-owned MCP
    // route imports the SDK only when this feature is enabled.
    deps["@modelcontextprotocol/sdk"] = "1.32.3";
  }

  const devDeps: Record<string, string> = {
    typescript: "^7.0.2",
    "@types/node": "^22.0.0",
    // @types/react is intentionally absent: the package tsconfig base selects
    // zfb's owned JSX runtime and declarations. Generated page stubs import
    // JSX types from @takazudo/zfb/zudo-react/jsx-runtime.
    // html-validate dropped — check:html is no longer a default script
    // (see the scripts block below; `.htmlvalidate.json` no longer ships).
  };

  if (choices.features.includes("mcp")) {
    // MCP scaffold only — not a pin for every Cloudflare project. Matches the
    // root workspace devDependency. The Cloudflare CLI (`cf`) provides the
    // `cf/config` module the generated cloudflare.config.ts imports and the
    // prebuilt deploy; zfb 9 no longer uses Wrangler for adapter preview, so a
    // generated MCP project carries no Wrangler dependency. Scaffolding never
    // runs `cf`; preview and deployment remain owner-controlled.
    // `@cloudflare/workers-types` stays a workspace devDependency and is not
    // written here.
    devDeps["cf"] = "1.2.0";
  }

  // search ships as @takazudo/zudo-doc's own self-contained generated
  // search-widget script (custom word-match scorer) — no third-party search
  // engine dependency is needed here. Do not re-add minisearch/pagefind.

  if (choices.features.includes("docHistory")) {
    // diff powers the History dropdown's Compare view
    // (`@takazudo/zudo-doc/doc-history`'s `await import("diff")`). #4209 made
    // that import rejection-handled, so a docHistory-OFF project no longer
    // needs the dep at all — including bodyFootUtil-only projects, since
    // scaffold() already normalizes bodyFootUtil into docHistory before this
    // function runs (see the co-enable block near the top of scaffold()).
    // assetViewer alone does not reach this import and must not carry it
    // (#4206 / #4209; it was an unconditional base dep before this fix).
    deps.diff = "^8.0.4 || ^9.0.0";
  }

  if (choices.features.includes("designTokenPanel")) {
    // Only the design-token-panel feature graph reaches @takazudo/zdtp: the
    // panel payload loads through a rejection-handled `import("@takazudo/zdtp")`
    // at first toggle, and this feature's global.css injection is what pulls in
    // `@takazudo/zdtp/styles.css` (see features/design-token-panel.ts). Both are
    // no-ops with the feature off, so an OFF project must not carry the dep
    // (#4009 / #4018 — it was unconditional until then, see the `deps` block).
    // zdtp 0.9.0 renders with its own bundled zudo-react runtime and depends on
    // no Preact at all (0.8.6-0.8.7 owned it as a dependency; through 0.8.5 it
    // was a peer), so a generated project never declares Preact.
    deps["@takazudo/zdtp"] = "0.11.2";
  }

  if (
    choices.features.includes("docHistory") ||
    choices.features.includes("assetViewer")
  ) {
    // (`diff` is gated separately, on docHistory alone — see the block just
    // above this one. assetViewer does not reach the Compare view's
    // `import("diff")`, so it must not add the dep on its own; #4206 / #4209.)
    //
    // @takazudo/zudo-doc-history-server is gated HERE because docHistory and
    // assetViewer are the only feature graphs that reach it. The doc-history
    // plugin imports `/git-history` at plugin-init time; the asset viewer loads
    // that same subpath lazily to populate Created/Updated/Author metadata.
    // It is an optional peerDependency of @takazudo/zudo-doc and is not
    // auto-installed for those feature graphs, so either feature must declare
    // it directly. The pin stays lockstep
    // with the root version (parity-guarded — INTERNAL_PINNED_PACKAGES in
    // scripts/check-pin-parity.mjs, and rewritten at release time by
    // scripts/release-create-zudo-doc.sh step 2d).
    //
    // It was briefly unconditional (#3080) because doc-history-area imported
    // `/exclude` at module scope from the always-bundled chrome graph; #3110
    // moved compileExclude into @takazudo/zudo-doc, so projects with both
    // docHistory and assetViewer off no longer need the package at all.
    deps["@takazudo/zudo-doc-history-server"] = "^17.1.0";
    // tsx is no longer needed here: the relocated package plugin imports the
    // runner directly (no `tsx -e` spawn) since the package ships compiled
    // dist/ — package-first migration #2321 (#2337).
  }

  // check:html and gen:z-index/check:z-index are DROPPED from the default
  // scaffold (locked decision, epic #2651 #2660 work item 6):
  //   - `.htmlvalidate.json` no longer ships — html-validate becomes an
  //     opt-in extend step (documented in #2664).
  //   - z-index tokens ship unconditionally from `@takazudo/zudo-doc/theme.css`
  //     (13 default tiers, epic #2655) — a project only needs its own
  //     `src/config/z-index-tokens.ts` + codegen scripts when it overrides a
  //     tier, which is an eject-time decision, not a scaffold-time one.
  const scripts: Record<string, string> = {
    dev: "zfb dev",
    build: "zfb build",
    preview: "zfb preview",
    check: "zfb check",
    "check:links": "node scripts/check-links.js",
    "check:images": "zudo-doc check images",
  };

  // Dev sidecars that must run beside `zfb dev`:
  //   - dev:history — a docHistory-enabled project needs the doc-history API
  //     server (:4322, proxied by the zfb doc-history plugin) running
  //     concurrently, otherwise the Created/Updated/Author block silently never
  //     appears in dev (#2926). `doc-history-server` is the bin shipped by the
  //     @takazudo/zudo-doc-history-server dep added above.
  //   - dev:sources — a project with docSources entries needs
  //     `zudo-doc sources watch` (a bin subcommand of @takazudo/zudo-doc) so
  //     edits to `.claude/`, `.codex/`, `CLAUDE.md` or `AGENTS.md` regenerate
  //     their pages while `zfb dev` runs; the build plugin only bakes them once.
  // `run-parallel` runs them together. It is a bin shipped by @takazudo/zudo-doc
  // — an unconditional dep added above — so concurrency costs this project no
  // extra devDependency. It replaced npm-run-all2's `run-p`, which was the sole
  // source of four advisories (shell-quote DoS; brace-expansion@2 DoS x3).
  const devSidecars: string[] = [];
  if (choices.features.includes("docHistory")) devSidecars.push("dev:history");
  if (resolveDocSources(choices.features).length > 0) {
    devSidecars.push("dev:sources");
    scripts["dev:sources"] = "zudo-doc sources watch";
  }
  if (devSidecars.length > 0) {
    scripts.dev = ["run-parallel", "dev:zfb", ...devSidecars].join(" ");
    scripts["dev:zfb"] = "zfb dev";
    // Neither runner forwards trailing args, but they differ in how loudly: run-p
    // SILENTLY ignored `pnpm dev -- --host 0.0.0.0` (verified in issue #2940),
    // whereas run-parallel rejects it with an error naming the remedy — silence
    // about a flag the user clearly meant is the "quiet lie" #3129 argues against.
    // Either way dev:network is the LAN-bound script
    // instead. Only zfb binds 0.0.0.0; the history server stays loopback-only
    // and LAN clients reach it through zfb's `/doc-history/*` dev proxy.
    scripts["dev:zfb:network"] = "zfb dev --host 0.0.0.0";
    scripts["dev:network"] = [
      "run-parallel",
      "dev:zfb:network",
      ...devSidecars,
    ].join(" ");
  }

  if (choices.features.includes("docHistory")) {
    // Relative --content-dir/--locale paths are resolved by resolveContentPath
    // (packages/doc-history-server/src/args.ts) against INIT_CWD (falling back
    // to process.cwd()) — correct for the supported invocation (`<pm> dev` /
    // `<pm> run dev` from the project root, which is what run-parallel's child
    // processes inherit). It resolves against the WRONG directory only if this
    // generated project is itself nested inside a larger pnpm/npm workspace
    // and dev:history is invoked via `<pm> --filter <this-package> ...` from
    // that outer workspace root — an unsupported, non-generator invocation
    // path, not the default `<pm> dev`.
    let devHistoryScript =
      "doc-history-server --port 4322 --content-dir src/content/docs";
    for (const locale of localePlan.additionalLangs) {
      devHistoryScript += ` --locale ${locale}:src/content/docs-${locale}`;
    }
    scripts["dev:history"] = devHistoryScript;
  }

  if (choices.features.includes("tagGovernance")) {
    // Both package-owned bins load the same explicit project config. `--`
    // supplied by pnpm/npm is preserved by the runners for forwarded options.
    scripts["tags:audit"] =
      "tags-audit --config src/config/tag-vocabulary.ts";
    scripts["tags:suggest"] =
      "tags-suggest --config src/config/tag-vocabulary.ts";
  }

  if (choices.features.includes("skillSymlinker")) {
    // Deliberately omit --no-link-tracked-skills here: automatic tracked-skill
    // linking (#3152) is the intended default for generated projects. Only the
    // zudo-doc monorepo's own root package.json passes the opt-out, because it
    // has 20 directories under `.claude/skills/` and a blanket loop would export
    // 19 project-specific skills into the maintainer's global skills dir (#3157).
    scripts["setup:doc-skill"] = "bash scripts/setup-doc-skill.sh";
    scripts["setup:doc-skill-silent"] =
      "bash scripts/setup-doc-skill.sh --silent";
    scripts["setup:doc-skill:claude"] =
      "bash scripts/setup-doc-skill.sh --target claude";
    scripts["setup:doc-skill:codex"] =
      "bash scripts/setup-doc-skill.sh --target codex";
    scripts["setup:doc-skill:both"] =
      "bash scripts/setup-doc-skill.sh --target both";
  }

  const pm = choices.packageManager;

  if (choices.features.includes("mcp")) {
    // zfb 9 previews and deploys the packaged Cloudflare Build Output under
    // .cloudflare/output/v1/, produced from the completed dist/ by the
    // adapter's `package` subcommand (modes select cloudflare.config.ts
    // values).
    scripts.build += " && node scripts/stage-cloudflare-base.mjs";
    scripts.preview =
      "zfb-adapter-cloudflare package --mode preview && zfb preview";
    scripts.deploy = `${pmRunCommand(pm, "build")} && zfb-adapter-cloudflare package --mode production && cf deploy --prebuilt --mode production`;
  }

  // claudeSkills ships the zudo-doc-version-bump skill, whose release workflow
  // calls `<pm> b4push`. Emit a minimal stub so the skill does not hit a
  // "script not found" error on freshly scaffolded projects. Consumers are
  // free to expand this into a richer pre-push pipeline later.
  if (choices.features.includes("claudeSkills")) {
    scripts["b4push"] = `${pmRunCommand(pm, "check")} && ${pmRunCommand(pm, "build")}`;
  }

  return {
    name: choices.projectName,
    version: "0.0.1",
    private: true,
    type: "module",
    // Node.js 26.15.0 is the floor. No upper cap, so a newer Node line installs
    // without an engines refusal.
    engines: { node: ">=26.15.0" },
    scripts,
    dependencies: deps,
    devDependencies: devDeps,
  };
}
