import { describe, it, expect } from "vitest";
import {
  FEATURES,
  buildCliCommand,
  buildJson,
  DEFAULT_HEADER_RIGHT_ITEMS,
  DEFAULT_META_TAGS,
  TEMPLATE_IDS,
  templateDefaultFeatures,
  type FormState,
} from "../lib/preset-generator-logic";
import { parseArgs, validateArgs } from "../../packages/create-zudo-doc/src/cli";
import {
  parseContentSignals,
  presetToChoices,
  validatePreset,
} from "../../packages/create-zudo-doc/src/preset";

/**
 * Split a CLI command string (as produced by buildCliCommand) into an argv
 * array, correctly handling double-quoted arguments.
 * Strips the leading "{pm} create zudo-doc" prefix (3 tokens).
 */
function cliCommandToArgv(command: string): string[] {
  // Strip trailing/leading shell-comment lines (e.g. the headerRightItems
  // documentation hint) — these are documentation only, not parsable args.
  const commandLine = command
    .split("\n")
    .filter((line) => !line.trimStart().startsWith("#"))
    .join(" ")
    .trim();

  const tokens: string[] = [];
  let current = "";
  let inQuotes = false;

  for (const ch of commandLine) {
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === " " && !inQuotes) {
      if (current) tokens.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  if (current) tokens.push(current);

  // Strip prefix: "{pm} create zudo-doc" = 3 tokens
  return tokens.slice(3);
}

function makeState(overrides: Partial<FormState> = {}): FormState {
  return {
    projectName: "my-docs",
    defaultLang: "en",
    additionalLangs: "",
    colorSchemeMode: "single",
    singleScheme: "Default Dark",
    lightScheme: "Default Light",
    darkScheme: "Default Dark",
    defaultMode: "dark",
    respectPrefersColorScheme: true,
    themePack: "classic",
    features: FEATURES.filter((f) => f.default).map((f) => f.value),
    cjkFriendly: false,
    packageManager: "pnpm",
    headerRightItems: [...DEFAULT_HEADER_RIGHT_ITEMS],
    ...overrides,
  };
}

function verifyRoundtrip(state: FormState) {
  const command = buildCliCommand(state);
  const argv = cliCommandToArgv(command);
  const parsed = parseArgs(argv);
  const expectedI18n = Boolean(state.additionalLangs.trim());

  // #4023: the positional argument parses as the DESTINATION, not `name`.
  // buildCliCommand emits the project name positionally and never emits
  // --name, so the derived name comes from the destination's final segment.
  expect(parsed.destination).toBe(state.projectName || "my-docs");
  expect(parsed.name).toBeUndefined();
  expect(parsed.lang).toBe(state.defaultLang.trim().toLowerCase());
  expect(parsed.colorSchemeMode).toBe(state.colorSchemeMode);
  expect(parsed.pm).toBe(state.packageManager);
  expect(parsed.yes).toBe(true);
  expect(parsed.themePack).toBe(state.themePack);
  expect(parsed.template).toBe(state.template);
  if (!/\s/.test(state.projectName)) {
    expect(validateArgs(parsed)).toBeNull();
  }

  if (state.additionalLangs.trim()) {
    expect(parsed.additionalLangs).toEqual(
      state.additionalLangs.split(",").map((locale) => locale.trim().toLowerCase()),
    );
  } else {
    expect(parsed.additionalLangs).toBeUndefined();
  }

  if (state.colorSchemeMode === "single") {
    expect(parsed.scheme).toBe(state.singleScheme);
  } else {
    expect(parsed.lightScheme).toBe(state.lightScheme);
    expect(parsed.darkScheme).toBe(state.darkScheme);
    expect(parsed.defaultMode).toBe(state.defaultMode);
    expect(parsed.respectSystemPreference).toBe(state.respectPrefersColorScheme);
  }

  for (const f of FEATURES) {
    const expected = f.value === "i18n"
      ? expectedI18n
      : state.features.includes(f.value) ||
        (f.value === "agentExport" && state.features.includes("mcp"));
    expect(
      parsed[f.value as keyof typeof parsed],
      `Feature ${f.value} (--${f.cliFlag}): expected ${expected}`,
    ).toBe(expected);
  }
  expect(parsed.mcpDeploy).toBe(
    state.features.includes("mcp") ? "cloudflare" : undefined,
  );
}

describe("roundtrip: buildCliCommand → parseArgs", () => {
  it("default state (11 default-on features)", () => {
    verifyRoundtrip(makeState());
  });

  it("all features enabled, single scheme", () => {
    verifyRoundtrip(makeState({
      features: FEATURES.map((f) => f.value),
      additionalLangs: "ja",
      colorSchemeMode: "single",
      singleScheme: "Default Light",
    }));
  });

  it("all features disabled, light-dark scheme", () => {
    verifyRoundtrip(makeState({
      features: [],
      colorSchemeMode: "light-dark",
      lightScheme: "Default Light",
      darkScheme: "Default Dark",
    }));
  });

  it("mixed features", () => {
    const half = FEATURES.slice(0, 7).map((f) => f.value);
    verifyRoundtrip(makeState({ features: half }));
  });

  it("MCP selection adds agent export and the Cloudflare target", () => {
    verifyRoundtrip(makeState({ features: ["mcp"] }));
  });

  it("project name with spaces", () => {
    verifyRoundtrip(makeState({ projectName: "my cool docs" }));
  });

  it("non-default theme pack (ADR #2818 / #2823)", () => {
    verifyRoundtrip(makeState({ themePack: "foundry" }));
  });

  it("Graphite and Classic packs in both color-scheme modes", () => {
    for (const colorSchemeMode of ["single", "light-dark"] as const) {
      verifyRoundtrip(makeState({ colorSchemeMode, themePack: "graphite" }));
      verifyRoundtrip(makeState({ colorSchemeMode, themePack: "classic" }));
    }
  });

  it("light-dark scheme names with spaces roundtrip correctly", () => {
    verifyRoundtrip(makeState({
      colorSchemeMode: "light-dark",
      lightScheme: "Default Light",
      darkScheme: "Default Dark",
      respectPrefersColorScheme: false,
    }));
  });

  it("additional languages normalize, imply i18n, and roundtrip through the CLI parser", () => {
    verifyRoundtrip(makeState({
      defaultLang: " EN ",
      additionalLangs: " JA , de-DE ",
      colorSchemeMode: "light-dark",
      lightScheme: "Default Light",
      darkScheme: "Default Dark",
    }));
  });

  describe("each feature individually", () => {
    it.each(FEATURES.map((f) => [f.value, f.cliFlag]))(
      "only %s enabled roundtrips correctly",
      (value) => {
        verifyRoundtrip(makeState({
          features: [value],
          additionalLangs: value === "i18n" ? "ja" : "",
        }));
      },
    );
  });
});

describe("roundtrip: starter template", () => {
  it.each(TEMPLATE_IDS)("%s reaches create-zudo-doc through the CLI and the JSON preset", (template) => {
    const state = makeState({
      template,
      features: templateDefaultFeatures(template),
      metaTags: { ...DEFAULT_META_TAGS },
    });
    verifyRoundtrip(state);
    const json = buildJson(state);
    expect(validatePreset(json)).toBeNull();
    const choices = presetToChoices(json);
    expect(choices.template).toBe(template);
    // The exported features list is explicit, so the template's defaults never replace it.
    for (const f of FEATURES) {
      expect(choices.features?.[f.value]).toBe(
        f.value === "i18n" ? false : templateDefaultFeatures(template).includes(f.value),
      );
    }
  });

  it("a preset exported before templates existed still imports without a template", () => {
    const json = buildJson(makeState({ metaTags: { ...DEFAULT_META_TAGS } }));
    expect(json).not.toHaveProperty("template");
    expect(validatePreset(json)).toBeNull();
    expect(presetToChoices(json).template).toBeUndefined();
  });
});

describe("roundtrip: content signals", () => {
  it("the CLI flag and the JSON preset reach create-zudo-doc as the same signals", () => {
    const state = makeState({
      metaTags: { ...DEFAULT_META_TAGS },
      contentSignals: { search: "yes", aiInput: "yes", aiTrain: "no" },
    });
    const parsed = parseArgs(cliCommandToArgv(buildCliCommand(state)));
    expect(validateArgs(parsed)).toBeNull();
    const fromCli = parseContentSignals(parsed.contentSignals!).signals;
    const json = buildJson(state);
    expect(validatePreset(json)).toBeNull();
    expect(presetToChoices(json).contentSignals).toEqual(fromCli);
    expect(fromCli).toEqual({ search: true, aiInput: true, aiTrain: false });
  });
});

