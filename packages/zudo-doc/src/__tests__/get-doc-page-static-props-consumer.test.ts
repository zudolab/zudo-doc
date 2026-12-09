import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Installed-package proof for #4875. Packs the current dist (no rebuild, so it
 * cannot race the rest of the suite) and typechecks an alias route against
 * that tarball with the workspace's ZFB 8.3.0 install.
 */
describe("installed getDocPageStaticProps consumer (#4875)", () => {
  it("typechecks an alias route against the packed public declarations", () => {
    const packageRoot = resolve(import.meta.dirname, "../..");
    const repoRoot = resolve(packageRoot, "../..");
    const work = mkdtempSync(join(tmpdir(), "zudo-doc-route-props-"));
    try {
      const packDir = join(work, "pack");
      mkdirSync(packDir);
      execFileSync("npm", ["pack", "--ignore-scripts", "--pack-destination", packDir], {
        cwd: packageRoot,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      });
      const tarballName = readdirSync(packDir).find((name) => name.endsWith(".tgz"));
      if (!tarballName) throw new Error(`no tarball in ${packDir}`);

      const consumer = join(work, "consumer");
      const scope = join(consumer, "node_modules/@takazudo");
      mkdirSync(scope, { recursive: true });
      execFileSync("tar", ["-xzf", join(packDir, tarballName), "-C", scope], {
        stdio: ["ignore", "pipe", "pipe"],
      });
      execFileSync("mv", [join(scope, "package"), join(scope, "zudo-doc")]);
      for (const name of ["@takazudo/zfb", "@takazudo/zfb-runtime", "zod"]) {
        const from = join(repoRoot, "node_modules", name);
        const to = join(consumer, "node_modules", name);
        mkdirSync(resolve(to, ".."), { recursive: true });
        symlinkSync(from, to, "dir");
      }

      const declaration = readFileSync(
        join(scope, "zudo-doc/dist/route-context/index.d.ts"),
        "utf8",
      );
      expect(declaration).toContain("ctx: DocPageStaticPropsContext");
      expect(declaration).toContain('DocRouteProps | StaticPropsContext["props"]');
      expect(declaration).not.toContain(
        'getDocPageStaticProps(ctx: Pick<StaticPropsContext, "content" | "props">',
      );

      writeFileSync(join(consumer, "alias-route.ts"), ALIAS_ROUTE);
      const tsconfig = join(consumer, "tsconfig.json");
      writeFileSync(
        tsconfig,
        JSON.stringify(
          {
            compilerOptions: {
              strict: true,
              module: "ESNext",
              moduleResolution: "bundler",
              target: "ES2022",
              noEmit: true,
              skipLibCheck: true,
              verbatimModuleSyntax: true,
              types: [],
            },
            files: ["alias-route.ts"],
          },
          null,
          2,
        ),
      );
      execFileSync(join(repoRoot, "node_modules/.bin/tsc"), ["--noEmit", "-p", tsconfig], {
        cwd: consumer,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      });
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  }, 120_000);
});

const ALIAS_ROUTE = `import type { ContentView, StaticPropsContext } from "@takazudo/zfb/content";
import type {
  DocPageAutoIndexProps,
  DocRouteEntryProps,
  DocRouteProps,
} from "@takazudo/zudo-doc/doc-page-props";
import {
  getDocPageStaticProps,
  type DocPageStaticPropsContext,
  type DocPageTocSettings,
} from "@takazudo/zudo-doc/route-context";

export async function aliasRoute(
  content: ContentView,
  items: ReadonlyArray<{ params: { slug: string[] }; props: DocRouteProps }>,
  settings: DocPageTocSettings,
) {
  const item = items.find((entry) => entry.params.slug.length === 0);
  if (!item) throw new Error("The canonical /docs/ route is missing");
  return getDocPageStaticProps({ content, props: item.props }, settings);
}

export function directVariants(
  content: ContentView,
  entry: DocRouteEntryProps,
  auto: DocPageAutoIndexProps,
  settings: DocPageTocSettings,
) {
  return Promise.all([
    getDocPageStaticProps({ content, props: entry }, settings),
    getDocPageStaticProps({ content, props: auto }, settings),
  ]);
}

export function fromContext(ctx: StaticPropsContext, settings: DocPageTocSettings) {
  return getDocPageStaticProps(ctx, settings);
}

type ContextAssignable = StaticPropsContext extends DocPageStaticPropsContext ? true : false;
export const contextAssignable: ContextAssignable = true;
`;
