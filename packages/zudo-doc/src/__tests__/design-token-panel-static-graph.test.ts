import { describe, expect, it } from "vitest";
import { build } from "esbuild";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const pkgRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

describe("published bootstrap consumer graph", () => {
  it("does not reach @takazudo/zdtp from the published default graph", async () => {
    // Exercise the actual dist export a consumer imports. Rebuild the package
    // after source changes before running this contract test.
    const result = await build({
      absWorkingDir: pkgRoot,
      stdin: {
        contents: 'export { bootstrapDesignTokenPanel } from "@takazudo/zudo-doc/design-token-panel-bootstrap";',
        resolveDir: pkgRoot,
        sourcefile: "consumer.ts",
        loader: "ts",
      },
      bundle: true,
      splitting: true,
      format: "esm",
      platform: "browser",
      outdir: "graph-check",
      write: false,
      metafile: true,
    });
    const outputs = result.metafile!.outputs;
    const entry = Object.keys(outputs).find((name) => outputs[name]!.entryPoint === "consumer.ts");
    expect(entry).toBeDefined();
    function closure(start: string, includeDynamic: boolean): Set<string> {
      const seen = new Set<string>();
      function visit(name: string): void {
        if (seen.has(name)) return;
        seen.add(name);
        for (const edge of outputs[name]!.imports) {
          if (!edge.external && (includeDynamic || edge.kind !== "dynamic-import")) visit(edge.path);
        }
      }
      visit(start);
      return seen;
    }
    const eager = closure(entry!, false);
    const all = closure(entry!, true);
    const zdtpInputs = (files: Set<string>) =>
      [...new Set([...files].flatMap((name) => Object.keys(outputs[name]!.inputs)))]
        .filter((name) => name.includes("/@takazudo/zdtp/"));
    // #4009 / #4018 / #4877: the published default graph (no zfb plugin) must
    // not resolve `@takazudo/zdtp` at all. The bootstrap's dynamic import is
    // the disabled gate. The real loader, and therefore zdtp's payload, is
    // pulled in only when the preset plugin replaces that gate.
    expect(zdtpInputs(eager)).toEqual([]);
    expect(zdtpInputs(all)).toEqual([]);
    const gateChunks = result.outputFiles.filter((file) =>
      file.text.includes("@takazudo/zudo-doc/zdtp-loader-gate") ||
      file.text.includes("@takazudo/zdtp is not bundled"),
    );
    expect(gateChunks.length).toBeGreaterThan(0);
    expect(result.outputFiles.some((file) => file.text.includes("tokenpanel-shell"))).toBe(false);
  });
});
