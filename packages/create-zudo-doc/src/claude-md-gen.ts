import { resolveDocSources } from "./doc-sources.js";
import type { UserChoices } from "./prompts.js";
import type { LocalePlan } from "./locale-plan.js";
import { resolveLocalePlan } from "./locale-plan.js";
import { capitalize, getLangLabel, pmRunCommand } from "./utils.js";
import { documentationStructureSection } from "./authoring-gen.js";

/**
 * Generate the per-project `CLAUDE.md` (minimal-scaffold shape, epic
 * zudolab/zudo-doc#2651, Wave 6 #2660). Rewritten from scratch — the old
 * generator described a 64-file project (`src/components/admonitions/`,
 * `src/layouts/`, `src/utils/`, per-page `pages/lib/*` wiring) that no
 * longer exists. The scaffolded project is now ~13 files; almost
 * everything referenced here lives in `node_modules/@takazudo/zudo-doc`.
 */
export function generateCLAUDEFile(
  choices: UserChoices,
  localePlan: LocalePlan = resolveLocalePlan({
    defaultLang: choices.defaultLang,
    additionalLangs: choices.additionalLangs,
    i18n: choices.features.includes("i18n"),
    i18nExplicitlyDisabled:
      choices.explicitlyDisabledFeatures?.includes("i18n"),
  }),
): string {
  const siteName = capitalize(choices.projectName.replace(/-/g, " "));
  const lines: string[] = [];

  const localeDisplayName = (locale: string): string => {
    if (locale === "en") return "English";
    if (locale === "ja") return "Japanese";
    return getLangLabel(locale);
  };

  const localeStarterNote = (locale: string): string => {
    if (locale === "ja") return "Japanese starter prose";
    if (locale === "en") return "English starter prose";
    return "English placeholder prose pending translation";
  };

  const defaultLocaleLabel = localeDisplayName(localePlan.defaultLang);
  const additionalLocales = localePlan.i18n ? localePlan.additionalLangs : [];
  const componentsReference = choices.features.includes("mcp")
    ? "https://github.com/zudolab/zudo-doc/tree/main/src/content/docs/components/"
    : "https://zudo-doc.zudolab.dev/docs/components/";

  lines.push(`# ${siteName}`);
  lines.push(``);
  lines.push(
    `Documentation site built with [zudo-doc](https://github.com/zudolab/zudo-doc) — a zfb-based documentation framework with MDX, zudo-react, and zudo-wind. This project is intentionally minimal: one config file (\`zfb.config.ts\`) plus markdown content — layout, chrome, and islands all ship from \`@takazudo/zudo-doc\` in \`node_modules\`.`,
  );
  lines.push(``);

  // Tech stack
  lines.push(`## Tech Stack`);
  lines.push(``);
  lines.push(`- **zfb** — documentation build framework`);
  lines.push(`- **MDX** — content format, authored under \`src/content/\``);
  lines.push(
    `- **zudo-wind** — zfb compiles the package preset's utility manifest and owned-v1 reset; \`src/styles/global.css\` imports public \`@takazudo/zudo-doc/*.css\` exports and provides a \`:root\` custom-property override slot. Override the preset through top-level \`wind\` in \`zfb.config.ts\`; no separate safelist or reset stylesheet is needed`,
  );
  lines.push(
    `- **zudo-react** — the JSX and component runtime used by package-owned routes and islands`,
  );
  lines.push(
    "- **zfb semantic highlighting** — native build-time fenced-code rendering plus lazy `@takazudo/zfb-md-wasm` for HtmlPreview; both emit `hi-*` classes resolved through `--zd-syntax-*` design tokens",
  );
  lines.push(
    `- **@takazudo/zudo-doc** — the package that owns everything: layout, chrome, islands, default design-token custom properties, and (via \`packageOwnedRoutes\`, on by default) the doc routes themselves`,
  );
  lines.push(``);

  // Commands
  lines.push(`## Commands`);
  lines.push(``);
  const pm = choices.packageManager;
  const hasDocHistory = choices.features.includes("docHistory");
  const hasDocSources = resolveDocSources(choices.features).length > 0;
  if (hasDocHistory || hasDocSources) {
    const sidecars = [
      ...(hasDocHistory
        ? [
            {
              script: "dev:history",
              label: "the doc-history API server (port 4322)",
            },
          ]
        : []),
      ...(hasDocSources
        ? [
            {
              script: "dev:sources",
              label:
                "the `docSources` watcher (`zudo-doc sources watch`, regenerates source-backed pages on edit)",
            },
          ]
        : []),
    ];
    const individually = ["dev:zfb", ...sidecars.map((s) => s.script)]
      .map((script) => `\`${pmRunCommand(pm, script)}\``)
      .join(" / ");
    lines.push(
      `- \`${pmRunCommand(pm, "dev")}\` — runs the zfb dev server (port 4321) and ${sidecars.map((s) => s.label).join(" and ")} concurrently via \`run-parallel\` (a bin from @takazudo/zudo-doc) (${individually} individually)`,
    );
    lines.push(
      hasDocHistory
        ? `- \`${pmRunCommand(pm, "dev:network")}\` — same, but zfb binds \`--host 0.0.0.0\` for LAN access (\`${pmRunCommand(pm, "dev:zfb:network")}\` individually); the doc-history server stays loopback-only and LAN clients reach it through zfb's \`/doc-history/*\` dev proxy`
        : `- \`${pmRunCommand(pm, "dev:network")}\` — same, but zfb binds \`--host 0.0.0.0\` for LAN access (\`${pmRunCommand(pm, "dev:zfb:network")}\` individually)`,
    );
    if (hasDocHistory) {
      lines.push(
        `- **Trusted networks only:** this also serves your git doc-history — including UNPUBLISHED local commits — to anyone on the LAN via the \`/doc-history/*\` proxy`,
      );
    }
    lines.push(
      `- \`run-parallel\` does not forward trailing args — it rejects them with an error. Pass other zfb flags directly: \`${pm} run dev:zfb${pm === "npm" ? " --" : ""} <flags>\``,
    );
  } else {
    lines.push(`- \`${pmRunCommand(pm, "dev")}\` — zfb dev server (port 4321)`);
  }
  lines.push(`- \`${pmRunCommand(pm, "build")}\` — static HTML export to \`dist/\``);
  lines.push(`- \`${pmRunCommand(pm, "check")}\` — TypeScript type checking`);
  if (choices.features.includes("mcp")) {
    lines.push(
      `- \`${pmRunCommand(pm, "preview")}\` — package the build as Cloudflare Build Output and run the site and MCP endpoint in the local Workerd runtime`,
    );
    lines.push(
      `- \`${pmRunCommand(pm, "deploy")}\` — build, package, and explicitly deploy this project with \`cf deploy --prebuilt\` to the Cloudflare account selected by the Cloudflare CLI`,
    );
  } else {
    lines.push(`- \`${pmRunCommand(pm, "preview")}\` — serve the built \`dist/\``);
  }
  lines.push(``);

  // Key directories
  lines.push(`## Key Directories`);
  lines.push(``);
  lines.push("```");
  lines.push(`zfb.config.ts             # THE one config file — zudoDoc({ ...only fields you chose })`);
  lines.push(`AUTHORING.md              # editorial policy: readers, categories, placement procedure`);
  lines.push(`AGENTS.md                 # pointer for Codex and other AGENTS.md readers`);
  lines.push(`README.md                 # human entry point`);
  lines.push(`pages/`);
  lines.push(`├── index.tsx             # 1-line re-export of the package home route`);
  lines.push(`└── docs/[[...slug]].tsx  # self-contained doc-route stub (required for \`${pm} dev\`)`);
  if (localePlan.i18n) {
    lines.push(`  [locale]/docs/[[...slug]].tsx  # same, for non-default locales`);
  }
  lines.push(`src/`);
  lines.push(`├── chrome-bindings.tsx   # optional typed primary chrome / named header / MDX bindings`);
  lines.push(`├── content/`);
  const defaultBranch = additionalLocales.length === 0 ? "└──" : "├──";
  lines.push(
    `│   ${defaultBranch} docs/             # ${defaultLocaleLabel} (default) MDX content (routes at /docs/; ${localeStarterNote(localePlan.defaultLang)})`,
  );
  for (const [index, locale] of additionalLocales.entries()) {
    const branch =
      index === additionalLocales.length - 1 ? "└──" : "├──";
    lines.push(
      `│   ${branch} docs-${locale}/         # ${localeDisplayName(locale)} MDX content (routes at /${locale}/docs/; ${localeStarterNote(locale)})`,
    );
  }

  lines.push(`└── styles/`);
  lines.push(`    └── global.css        # @import chain + a token-override slot — that's it`);
  lines.push("```");
  lines.push(``);
  lines.push(
    `Everything else — layout, header, sidebar, footer, doc chrome, islands, and the default design tokens — lives in \`node_modules/@takazudo/zudo-doc\`. For supported markup replacement, create \`src/chrome-bindings.tsx\` with \`defineChromeBindings\`, set \`chromeBindingsModule\`, and use the primary \`Header\` / \`Footer\` / \`Sidebar\` / \`Toc\` / \`Breadcrumb\` / \`DocPager\` slots or the named \`headerRightComponents\` registry. The generated default, locale, and doc-history route shapes already consume the same binding object; do not fork a route stub for presentational customization. \`npx zudo-doc eject <component>\` only copies source: heed its primary, nested-chrome, or content-layer remediation before expecting the copy to render. Settings you didn't set explicitly in \`zfb.config.ts\` use the package's documented defaults — hover \`zudoDoc\`'s \`ZudoDocConfig\` argument in your editor to see every field and its \`@default\`.`,
  );
  lines.push(``);

  lines.push(...documentationStructureSection());

  // Content conventions
  lines.push(`## Content Conventions`);
  lines.push(``);
  lines.push(`### Frontmatter`);
  lines.push(``);
  lines.push(`- Required: \`title\` (string)`);
  lines.push(
    `- Optional: \`description\`, \`sidebar_position\` (number), \`category\``,
  );
  lines.push(`- Sidebar order is driven by \`sidebar_position\``);
  lines.push(``);
  lines.push(`### Admonitions`);
  lines.push(``);
  lines.push(
    `Available in all MDX files without imports, via directive syntax: \`:::note\`, \`:::tip\`, \`:::info\`, \`:::warning\`, \`:::danger\`, \`:::caution\`, \`:::details\`. Each accepts an optional **bracketed** title: \`:::note[Custom Title]\`.`,
  );
  lines.push(``);
  // Agents trained on Docusaurus reach for `{title="..."}` by default, and that
  // form fails in a way the error message does not point back at: MDX parses the
  // braces as a JS expression, so the build dies with `ReferenceError: title is
  // not defined` (or, when the fence has blank lines around it, the title is
  // silently dropped). Stating the negative explicitly is the whole point of this
  // paragraph — see zudolab/zudo-doc#3104.
  lines.push(
    `Docusaurus-style \`{title="..."}\` is **NOT supported**. MDX parses the braces as a JS expression, so it either fails the build with \`ReferenceError: title is not defined\` or is silently ignored. Always use the bracketed form.`,
  );
  lines.push(``);
  lines.push(`### Headings`);
  lines.push(``);
  lines.push(
    `Do NOT use h1 (\`#\`) in doc content — the page title from frontmatter is rendered as h1. Start content headings from h2 (\`##\`).`,
  );
  lines.push(``);

  // Built-in MDX components. The seeded getting-started/index.mdx uses
  // <CategoryNav>, a package-provided global — without this section a new user
  // has no in-project pointer to what it is or which siblings exist (#2703).
  lines.push(`### Built-in MDX components`);
  lines.push(``);
  lines.push(
    `\`@takazudo/zudo-doc\` ships a few **globally-available MDX components** — usable in any \`.mdx\` file with **no import**. The seeded \`getting-started/index.mdx\` already uses one:`,
  );
  lines.push(``);
  lines.push(
    `- \`<CategoryNav category="..." />\` — a card-grid list of the pages in a docs category (this is the one seeded into \`getting-started/index.mdx\`).`,
  );
  lines.push(
    `- \`<CategoryTreeNav category="..." />\` — the same listing as a compact nested tree, better for deeper hierarchies.`,
  );
  lines.push(
    `- \`<SiteTreeNavDemo />\` — a full-site documentation tree (the MDX-available wrapper of the \`SiteTreeNav\` island).`,
  );
  lines.push(``);
  lines.push(
    `Admonitions (above), tabbed content (\`<Tabs>\` / \`<TabItem>\`, \`<CodeGroup>\`), and block math (\`<MathBlock>\`) work the same way — no import. Full reference: ${componentsReference}`,
  );
  lines.push(``);

  // i18n section
  if (localePlan.i18n) {
    lines.push(`## i18n`);
    lines.push(``);
    lines.push(
      `- ${defaultLocaleLabel} (default, \`${localePlan.defaultLang}\`): \`/docs/...\` — content in \`src/content/docs/\` (${localeStarterNote(localePlan.defaultLang)})`,
    );
    for (const locale of additionalLocales) {
      lines.push(
        `- ${localeDisplayName(locale)} (\`${locale}\`): \`/${locale}/docs/...\` — content in \`src/content/docs-${locale}/\` (${localeStarterNote(locale)})`,
      );
    }
    lines.push(`- Every additional-locale directory should mirror the default directory structure`);
    lines.push(
      `- The \`ja\` locale, when configured, receives Japanese starter prose and uses Japanese translation conventions. Other non-EN locale directories currently receive English placeholder prose pending translation; do not assume they are already translated.`,
    );
    lines.push(
      `- Both \`pages/docs/[[...slug]].tsx\` and \`pages/[locale]/docs/[[...slug]].tsx\` are self-contained doc-route stubs shipped by the generator as explicit host-owned seams. zfb also renders package-injected dynamic routes in dev; keep these files so the generated project retains route ownership and customization.`,
    );
    lines.push(``);
  }

  // Enabled features
  const featureDescriptions: Record<string, string> = {
    search: "Full-text search",
    designTokenPanel:
      "Interactive tabbed panel for tweaking spacing, font, size, and color tokens",
    sidebarResizer: "Draggable sidebar width",
    sidebarToggle: "Show/hide desktop sidebar",
    versioning: "Multi-version documentation support",
    docHistory: "Document edit history",
    llmsTxt: "Generates llms.txt for LLM consumption",
    agentExport:
      "Generates the static agent documentation manifest, search index, and Markdown pages",
    mcp: "Adds public read-only search and fetch tools through a Cloudflare Workers MCP endpoint",
    claudeCodeDocs:
      "`docSources` preset `claude-code`: `.claude/` and `CLAUDE.md` published under `/docs/claude/` (run `zudo-doc sources watch` beside `zfb dev`, wired into `dev`)",
    codexDocs:
      "`docSources` preset `codex`: `.codex/` and `AGENTS.md` published under `/docs/codex/` (run `zudo-doc sources watch` beside `zfb dev`, wired into `dev`)",
    changelog:
      choices.changelogPackages && choices.changelogPackages.length > 0
        ? `Changelog pages at \`/docs/changelog/<slug>\` — one per package: ${choices.changelogPackages.join(", ")}`
        : "Changelog page at `/docs/changelog`",
    tagGovernance:
      "Vocabulary-aware tag audit (`tags:audit`) / suggest (`tags:suggest`) scripts",
  };

  const enabledFeatures = choices.features.filter(
    (f) =>
      featureDescriptions[f] !== undefined &&
      f !== "footerNavGroup" &&
      f !== "footerCopyright" &&
      f !== "skillSymlinker",
  );

  if (enabledFeatures.length > 0) {
    lines.push(`## Enabled Features`);
    lines.push(``);
    for (const f of enabledFeatures) {
      lines.push(`- **${f}** — ${featureDescriptions[f]}`);
    }
    lines.push(``);
  }

  return lines.join("\n");
}
