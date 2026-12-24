import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const promptMocks = vi.hoisted(() => ({
  select: vi.fn(),
  multiselect: vi.fn(),
  info: vi.fn(),
  cancel: vi.fn(),
  isCancel: vi.fn(() => false),
}));

vi.mock("@clack/prompts", () => ({
  select: promptMocks.select,
  multiselect: promptMocks.multiselect,
  isCancel: promptMocks.isCancel,
  cancel: promptMocks.cancel,
  log: { info: promptMocks.info },
}));

import { cancelAndExit, runPrompts } from "../prompts.js";

// #4988 — a cancelled wizard used to exit 0 silently.
describe("runPrompts — cancel", () => {
  beforeEach(() => {
    promptMocks.select.mockReset().mockResolvedValue(Symbol("cancel"));
    promptMocks.cancel.mockReset();
    promptMocks.isCancel.mockReset().mockReturnValue(true);
  });
  afterEach(() => {
    promptMocks.isCancel.mockReset().mockReturnValue(false);
  });

  it('prints "Cancelled." and exits 1', async () => {
    const exit = vi.spyOn(process, "exit").mockImplementation(((code?: number) => {
      throw new Error(`exit ${code}`);
    }) as never);
    try {
      await expect(runPrompts({ projectName: "my-docs" })).rejects.toThrow("exit 1");
      expect(promptMocks.cancel).toHaveBeenCalledWith("Cancelled.");
      expect(exit).toHaveBeenCalledWith(1);
    } finally {
      exit.mockRestore();
    }
  });

  it("appends the follow-up detail when given", () => {
    const exit = vi.spyOn(process, "exit").mockImplementation(((code?: number) => {
      throw new Error(`exit ${code}`);
    }) as never);
    try {
      expect(() => cancelAndExit("Run pnpm install.")).toThrow("exit 1");
      expect(promptMocks.cancel).toHaveBeenCalledWith("Cancelled. Run pnpm install.");
    } finally {
      exit.mockRestore();
    }
  });
});

describe("runPrompts — theme pack", () => {
  beforeEach(() => {
    promptMocks.select.mockReset().mockResolvedValue("graphite");
    promptMocks.multiselect.mockReset();
    promptMocks.info.mockReset();
  });

  it('describes "default" as an alias of Graphite and Classic as "classic"', async () => {
    const choices = await runPrompts({
      projectName: "my-docs",
      defaultLang: "en",
      template: null,
      colorSchemeMode: "single",
      singleScheme: "Default Dark",
      features: {},
      packageManager: "pnpm",
      githubUrl: "",
    });

    expect(choices.themePack).toBe("graphite");
    expect(promptMocks.select).toHaveBeenCalledTimes(1);
    const prompt = promptMocks.select.mock.calls[0]?.[0] as {
      message: string;
      options: Array<{ value: string; label: string; hint: string }>;
    };
    expect(prompt.message).toContain('"default" is an alias of Graphite');
    expect(prompt.message).toContain('Classic is "classic"');
    expect(prompt.message).not.toContain('"default" = Classic');
    const graphite = prompt.options.find((option) => option.value === "graphite");
    const classic = prompt.options.find((option) => option.value === "classic");
    expect(graphite?.hint).toContain('"default" is an alias of Graphite');
    expect(classic?.hint).toContain('slug "classic"');
  });
});

describe("runPrompts — agent export and MCP", () => {
  beforeEach(() => {
    promptMocks.select.mockReset().mockResolvedValue("cloudflare");
    promptMocks.multiselect.mockReset().mockResolvedValue(["mcp"]);
    promptMocks.info.mockReset();
  });

  it("visibly enables agent export and asks for the Cloudflare preset", async () => {
    const choices = await runPrompts({
      projectName: "my-docs",
      defaultLang: "en",
      template: null,
      colorSchemeMode: "single",
      singleScheme: "Default Dark",
      themePack: "classic",
      packageManager: "pnpm",
      githubUrl: "",
    });

    expect(choices.features).toEqual(["agentExport", "mcp"]);
    expect(choices.mcpDeploy).toBe("cloudflare");
    expect(promptMocks.select).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "MCP deployment preset:",
        options: [
          expect.objectContaining({ value: "cloudflare" }),
        ],
      }),
    );
    expect(promptMocks.info).toHaveBeenCalledWith(
      expect.stringContaining("enabling the static agent-readable documentation export"),
    );
  });

  it("rejects a CLI-disabled export before asking for an MCP deployment", async () => {
    await expect(
      runPrompts({
        projectName: "my-docs",
        defaultLang: "en",
        template: null,
        colorSchemeMode: "single",
        singleScheme: "Default Dark",
        themePack: "classic",
        packageManager: "pnpm",
        githubUrl: "",
        features: { mcp: true },
        explicitlyDisabledFeatures: ["agentExport"],
      }),
    ).rejects.toThrow(
      "MCP requires agentExport: true. Remove the explicit agent export disable or disable MCP.",
    );
    expect(promptMocks.select).not.toHaveBeenCalled();
  });
});

describe("runPrompts — retired Tauri features", () => {
  beforeEach(() => {
    promptMocks.select.mockReset().mockResolvedValue("graphite");
    promptMocks.multiselect.mockReset().mockResolvedValue([]);
    promptMocks.info.mockReset();
  });

  it("does not offer either Tauri choice in the features multiselect", async () => {
    await runPrompts({
      projectName: "my-docs",
      defaultLang: "en",
      template: null,
      colorSchemeMode: "single",
      singleScheme: "Default Dark",
      themePack: "classic",
      packageManager: "pnpm",
      githubUrl: "",
    });
    const prompt = promptMocks.multiselect.mock.calls[0]?.[0] as {
      options: Array<{ value: string; label: string }>;
    };
    expect(prompt.options.length).toBeGreaterThan(0);
    for (const option of prompt.options) {
      expect(option.value).not.toMatch(/tauri/i);
      expect(option.label).not.toMatch(/tauri/i);
    }
  });
});
