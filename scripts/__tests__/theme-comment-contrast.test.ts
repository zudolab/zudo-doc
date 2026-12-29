import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { wcagContrast } from "culori";
import { describe, expect, it } from "vitest";

const packs = resolve(import.meta.dirname, "../../packages/zudo-doc/src/theme-packs");
const stylesheets = readdirSync(packs).filter((slug) => existsSync(join(packs, slug, "pack.css")));

function colors(css: string, token: string) {
  // Packs use both hex and oklch() inside light-dark().
  const pair = css.match(new RegExp(token + ":\\s*light-dark\\(([^,]+),\\s*([^;]+)\\);"));
  if (!pair) throw new Error(`Missing light-dark pair for ${token}`);
  return { light: pair[1]!, dark: pair[2]! };
}

describe.each(stylesheets)("%s syntax comments", (slug) => {
  const css = readFileSync(join(packs, slug, "pack.css"), "utf8");
  const ink = colors(css, "--zd-syntax-comment");
  const background = colors(css, "--zd-code-bg");

  it.each(["light", "dark"] as const)("meets AA on the %s code background", (mode) => {
    expect(wcagContrast(ink[mode], background[mode])).toBeGreaterThanOrEqual(4.5);
  });
});

it("matches Foundry's theme picker in both modes", () => {
  const dir = join(packs, "foundry");
  const ink = colors(readFileSync(join(dir, "pack.css"), "utf8"), "--zd-syntax-comment");
  const { preview } = JSON.parse(readFileSync(join(dir, "meta.json"), "utf8"));
  expect(ink).toEqual({ light: preview.light.syntax.comment, dark: preview.dark.syntax.comment });
});
