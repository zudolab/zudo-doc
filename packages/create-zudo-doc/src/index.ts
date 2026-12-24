import * as p from "@clack/prompts";
import pc from "picocolors";
import {
  layerAdditionalLangs,
  parseArgs,
  printHelp,
  readPackageVersion,
  validateArgs,
} from "./cli.js";
import { FEATURES, DEFAULT_THEME_PACK_CHOICE } from "./constants.js";
import {
  loadPreset,
  normalizeAgentMcpChoices,
  parseContentSignals,
} from "./preset.js";
import {
  cancelAndExit,
  runPrompts,
  type PartialChoices,
} from "./prompts.js";
import { templateFeatureDefaults } from "./templates.js";
import { scaffold } from "./scaffold.js";
import {
  destinationLabel,
  formatExecError,
  initGitRepo,
  installCommand,
  installDependencies,
  normalizeDestination,
  pmExecCommand,
  pmRunCommand,
  resolveTargetDir,
} from "./utils.js";

async function main() {
  const args = parseArgs();

  // A retired feature request fails even alongside --help, so no invocation
  // that names one can exit 0.
  if (args.retiredFlagError) {
    console.error(pc.red(`Error: ${args.retiredFlagError}`));
    process.exit(1);
  }

  // Unknown flags, missing values and extra positionals fail even alongside
  // --help, for the same reason: a mistyped command must not exit 0.
  if (args.argError) {
    console.error(pc.red(`Error: ${validateArgs(args) ?? args.argError}`));
    process.exit(1);
  }

  // Handle --help
  if (args.help) {
    printHelp();
    process.exit(0);
  }

  if (args.version) {
    console.log(readPackageVersion());
    process.exit(0);
  }

  // Validate args
  const error = validateArgs(args);
  if (error) {
    console.error(pc.red(`Error: ${error}`));
    process.exit(1);
  }

  // Without a terminal the wizard cannot read answers: clack would render the
  // first prompt and exit as if cancelled. --yes and --preset answer every
  // prompt (including "Install dependencies?") from defaults.
  if (!args.yes && !args.preset && !process.stdin.isTTY) {
    console.error(
      pc.red(
        "Error: stdin is not a terminal, so the interactive wizard cannot run. Pass --yes (with any flags you need) or --preset <file> to scaffold non-interactively.",
      ),
    );
    process.exit(1);
  }

  console.log();
  p.intro(pc.bgCyan(pc.black(" create-zudo-doc ")));

  // Build PartialChoices: preset first, then CLI args override
  const prefilled: PartialChoices = {};

  // Load preset if provided (base layer — CLI flags override below)
  if (args.preset) {
    try {
      const presetChoices = loadPreset(args.preset);
      Object.assign(prefilled, presetChoices);
    } catch (err) {
      p.log.error(
        `Failed to load preset: ${err instanceof Error ? err.message : String(err)}`,
      );
      process.exit(1);
    }
  }

  // CLI args override preset values
  if (args.destination !== undefined) {
    // validateArgs() already rejected a destination with no usable final
    // segment, so this only fails on an input that never reaches here.
    const dest = normalizeDestination(args.destination);
    if (dest.ok) {
      prefilled.destination = dest.destination;
      prefilled.projectName = dest.finalSegment;
    }
  }
  // --name is a deliberate override of the name derived from the destination's
  // last segment; the positional keeps supplying the directory either way.
  if (args.name) prefilled.projectName = args.name;
  if (args.lang) prefilled.defaultLang = args.lang;
  prefilled.additionalLangs = layerAdditionalLangs(
    prefilled.additionalLangs,
    args.additionalLangs,
  );
  if (args.colorSchemeMode) prefilled.colorSchemeMode = args.colorSchemeMode;
  if (args.scheme) {
    prefilled.colorSchemeMode = prefilled.colorSchemeMode ?? "single";
    prefilled.singleScheme = args.scheme;
  }
  if (args.lightScheme) prefilled.lightScheme = args.lightScheme;
  if (args.darkScheme) prefilled.darkScheme = args.darkScheme;
  if (args.defaultMode !== undefined) prefilled.defaultMode = args.defaultMode;
  if (args.respectSystemPreference !== undefined) {
    prefilled.respectPrefersColorScheme = args.respectSystemPreference;
  }
  if (args.themePack) prefilled.themePack = args.themePack;
  if (args.template) prefilled.template = args.template;
  if (args.pm) prefilled.packageManager = args.pm;
  if (args.githubUrl !== undefined) prefilled.githubUrl = args.githubUrl;
  if (args.changelogPackages !== undefined) {
    prefilled.changelogPackages = args.changelogPackages;
  }
  if (args.mcpDeploy !== undefined) {
    prefilled.mcpDeploy = args.mcpDeploy as "cloudflare";
  }
  if (args.contentSignals !== undefined) {
    // validateArgs() already rejected an unparseable value.
    prefilled.contentSignals =
      parseContentSignals(args.contentSignals).signals ?? undefined;
  }

  // Build feature overrides from explicit flags — driven by FEATURES constant
  const featureFlags: Partial<Record<string, boolean>> = {};
  for (const f of FEATURES) {
    const val = args[f.value as keyof typeof args];
    if (val !== undefined) featureFlags[f.value] = val as boolean;
  }
  if (Object.keys(featureFlags).length > 0) {
    prefilled.features = { ...prefilled.features, ...featureFlags };
  }
  // Record which features were explicitly disabled via --no-<flag> so
  // scaffold.ts can warn when an auto-enable overrides that explicit choice.
  const explicitlyDisabled = Object.entries(featureFlags)
    .filter(([, v]) => v === false)
    .map(([k]) => k);
  if (explicitlyDisabled.length > 0) {
    prefilled.explicitlyDisabledFeatures = explicitlyDisabled;
  }

  // With --yes or --preset: fill all unspecified options with defaults
  if (args.yes || args.preset) {
    prefilled.projectName ??= "my-docs";
    prefilled.defaultLang ??= "en";
    // No template named: keep the original non-interactive output.
    if (prefilled.template === undefined) prefilled.template = null;
    prefilled.colorSchemeMode ??= "light-dark";
    if (prefilled.colorSchemeMode === "light-dark") {
      prefilled.lightScheme ??= "Default Light";
      prefilled.darkScheme ??= "Default Dark";
      prefilled.defaultMode ??= "dark";
      prefilled.respectPrefersColorScheme ??= true;
    } else {
      prefilled.singleScheme ??= "Default Dark";
    }
    prefilled.themePack ??= DEFAULT_THEME_PACK_CHOICE;
    prefilled.packageManager ??= "pnpm";
    prefilled.githubUrl ??= "";
    // A blank package list is the explicit non-interactive choice for the
    // existing single-page changelog. A non-empty CLI/preset list above wins.
    prefilled.changelogPackages ??= [];
    // For features: set defaults for any not explicitly specified
    const featureDefaults: Partial<Record<string, boolean>> =
      templateFeatureDefaults(prefilled.template ?? undefined);
    prefilled.features = { ...featureDefaults, ...prefilled.features };
  }

  // Presets and --yes run without further input, so resolve MCP's sole
  // deployment target before runPrompts() sees the prefilled choices. Keep an
  // interactive --mcp invocation's target unset so it receives the visible
  // Cloudflare follow-up prompt.
  const prefilledAgentMcp = normalizeAgentMcpChoices({
    agentExport: prefilled.explicitlyDisabledFeatures?.includes("agentExport")
      ? false
      : prefilled.features?.agentExport === true
        ? true
        : undefined,
    mcp: prefilled.features?.mcp,
    mcpDeploy: prefilled.mcpDeploy,
  });
  if (prefilledAgentMcp.error) {
    p.log.error(prefilledAgentMcp.error);
    process.exit(1);
  }
  if (args.yes || args.preset) {
    if (prefilled.features && prefilledAgentMcp.agentExport === true) {
      prefilled.features.agentExport = true;
    }
    prefilled.mcpDeploy = prefilledAgentMcp.mcpDeploy;
  }

  let choices: Awaited<ReturnType<typeof runPrompts>>;
  try {
    choices = await runPrompts(prefilled);
  } catch (err) {
    p.log.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }

  // Keep the CLI orchestration boundary guarded as well as the prompt/API
  // entry points: all validation completes before scaffold() can write files.
  const agentMcp = normalizeAgentMcpChoices({
    agentExport: choices.features.includes("agentExport") ? true : undefined,
    mcp: choices.features.includes("mcp"),
    mcpDeploy: choices.mcpDeploy,
  });
  if (agentMcp.error) {
    p.log.error(agentMcp.error);
    process.exit(1);
  }
  if (agentMcp.agentExport === true && !choices.features.includes("agentExport")) {
    choices.features = [...choices.features, "agentExport"];
  }
  choices.mcpDeploy = agentMcp.mcpDeploy;
  const targetDir = resolveTargetDir(choices);
  const destination = destinationLabel(choices);
  // A destination may now contain spaces (only its LAST segment goes through
  // the project-name grammar), so the `cd` we print has to stay copy-pastable.
  const cdTarget = /\s/.test(destination) ? `"${destination}"` : destination;

  const s = p.spinner();
  s.start("Scaffolding project...");

  try {
    await scaffold(choices);
    s.stop("Project scaffolded!");
  } catch (err) {
    s.stop("Scaffolding failed!");
    p.log.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }

  // Install dependencies
  let shouldInstall: boolean;
  if (args.install !== undefined) {
    shouldInstall = args.install;
  } else if (args.yes || args.preset) {
    // In non-interactive mode, default to installing dependencies
    shouldInstall = true;
  } else {
    const result = await p.confirm({
      message: "Install dependencies?",
      initialValue: true,
    });

    if (p.isCancel(result)) {
      cancelAndExit(
        `The project was scaffolded at ${destination}; run "${installCommand(choices.packageManager)}" there to install dependencies.`,
      );
    }
    shouldInstall = result;
  }

  let installFailed = false;
  if (shouldInstall) {
    const s2 = p.spinner();
    s2.start(`Installing dependencies with ${choices.packageManager}...`);
    try {
      installDependencies(targetDir, choices.packageManager);
      s2.stop("Dependencies installed!");
    } catch (err) {
      installFailed = true;
      s2.error(
        `Installation failed: "${installCommand(choices.packageManager)}" exited with an error.`,
      );
      p.log.error(formatExecError(err));
    }
  }

  // Initialize a git repository (default on; --no-git to opt out). doc-history
  // reads `git log` for each page's Created/Updated/Author block, so a project
  // without git renders empty history. Runs after install so the lockfile is
  // part of the initial commit; auto-skips if the target is already inside a
  // repo or if git is unavailable.
  const shouldInitGit = args.git ?? true;
  if (shouldInitGit) {
    const s3 = p.spinner();
    s3.start("Initializing git repository...");
    const result = initGitRepo(targetDir);
    switch (result.status) {
      case "ok":
        s3.stop("Initialized git repository with an initial commit.");
        break;
      case "skipped-existing-repo":
        s3.stop("Already inside a git repository — skipped git init.");
        break;
      case "skipped-no-git":
        s3.stop("git not found — skipped git init.");
        break;
      case "failed":
        s3.stop("Could not initialize git — continuing without it.");
        p.log.warn(result.message);
        break;
    }
  }

  if (installFailed) {
    p.outro(
      `${pc.red("Dependency installation failed.")} The project files are at ${pc.cyan(destination)}.`,
    );
  } else {
    p.outro(
      `${pc.green("Done!")} Your project is ready at ${pc.cyan(destination)}`,
    );
  }

  const pm = choices.packageManager;
  console.log();
  console.log(`  ${pc.bold("Next steps:")}`);
  console.log(`  cd ${cdTarget}`);
  if (choices.features.includes("mcp")) {
    console.log(`  ${installCommand(pm)}`);
    console.log(`  ${pmRunCommand(pm, "build")}`);
    console.log(`  ${pmRunCommand(pm, "preview")}  # verify locally`);
    console.log(
      `  Set siteUrl in zfb.config.ts, then run "${pmExecCommand(pm, "cf auth login")}" and "${pmRunCommand(pm, "deploy")}" to deploy to your Cloudflare account.`,
    );
    console.log(
      `  Connect your MCP client to <siteUrl><base>/mcp (for example, https://docs.example.com/mcp).`,
    );
    console.log(`  See README.md for setup details and the public-docs-only warning.`);
  } else {
    if (!shouldInstall || installFailed) console.log(`  ${installCommand(pm)}`);
    console.log(`  ${pmRunCommand(pm, "dev")}`);
  }
  console.log();
  // Exit non-zero so scripts and CI notice; the scaffolded files stay in place.
  if (installFailed) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
