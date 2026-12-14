import { expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

it("installs and runs the packed eject CLI outside the workspace", () => {
  const root = mkdtempSync(path.join(tmpdir(), "zudo-eject-"));
  try {
    const pkg = path.resolve(import.meta.dirname, "../../packages/zudo-doc");
    const snapshot = path.join(root, "package");
    mkdirSync(snapshot);
    const manifest = JSON.parse(readFileSync(path.join(pkg, "package.json"), "utf8"));
    for (const file of manifest.files) cpSync(path.join(pkg, file), path.join(snapshot, file), { recursive: true });
    for (const hook of ["prepare", "prepack", "postpack"]) delete manifest.scripts[hook];
    writeFileSync(path.join(snapshot, "package.json"), JSON.stringify(manifest));
    const options = { cwd: root, env: { ...process.env, NODE_PATH: "" }, encoding: "utf8" as const };
    const tarball = execFileSync("npm", ["pack", "--silent", "--ignore-scripts", snapshot], options).trim();
    writeFileSync(path.join(root, "package.json"), '{"private":true}');
    execFileSync("npm", ["install", "--no-audit", "--no-fund", "--ignore-scripts", "./" + tarball], options);
    const run = () => execFileSync(path.join(root, "node_modules/.bin/zudo-doc"), ["eject", "header"], options);
    const file = path.join(root, ".zudo-doc.json");
    const host = path.join(root, "src/view.ts");
    mkdirSync(path.dirname(host));
    const source = (name: string) =>
      '// from "@takazudo/zudo-doc/header"\nconst text = \'from "@takazudo/zudo-doc/header"\';\n' +
      `import { Header } from /* keep */ "${name}";\n`;
    const original = source("@takazudo/zudo-doc/header");
    writeFileSync(host, original);
    writeFileSync(file, "{");
    expect(run).toThrow(/\.zudo-doc\.json/);
    expect(readFileSync(file, "utf8")).toBe("{");
    expect(readFileSync(host, "utf8")).toBe(original);
    const dest = path.join(root, "src/components/zudo-doc/header/index.ts");
    expect(existsSync(path.dirname(dest))).toBe(false);
    writeFileSync(file, '{"packageVersion":"old","ejected":{}}');
    expect(run()).toContain("Rewrote 1 host file");
    expect(readFileSync(host, "utf8")).toBe(source("./components/zudo-doc/header"));
    writeFileSync(dest, "// customized");
    expect(run()).toContain("already ejected");
    expect(readFileSync(dest, "utf8")).toBe("// customized");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}, 180_000);
