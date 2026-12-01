// zfb plugin module: doc-history.
//
// Wires three lifecycle hooks for the doc-history integration:
//
//   preBuild  — emits `.zfb/doc-history-meta.json` (per-page git metadata
//               consumed at bundle time). Calls `runDocHistoryMetaStep`
//               directly; honours `SKIP_DOC_HISTORY=1` via the runner's
//               own env check.
//
//   postBuild — invokes `runDocHistoryPostBuild` to write
//               `<outDir>/doc-history/<slug>.json` files when the `ui` option
//               is enabled. Skipped by default on local builds (opt in with
//               `GEN_DOC_HISTORY=1`); always runs in CI; `SKIP_DOC_HISTORY=1`
//               suppresses it everywhere. The environment gating lives in
//               `shouldGeneratePostBuild` (#1986).
//
//   devMiddleware — reverse-proxies `/doc-history/*` requests to the
//               standalone `@takazudo/zudo-doc-history-server` on port 4322.
//
// Inline functions are not supported by zfb's plugin runtime — see
// `@takazudo/zfb/plugins` source comment. Plugins must be authored as
// standalone modules and referenced from `zfb.config.ts` by `name`.

import type { ZfbBuildHookContext, ZfbDevMiddlewareContext, ZfbPlugin } from "@takazudo/zfb/plugins";
import type { DocHistoryOptions } from "./internal/doc-history/index.js";
import {
  runDocHistoryMetaStep,
  runDocHistoryPostBuild,
  createDocHistoryDevMiddleware,
} from "./internal/doc-history/index.js";
import { connectToZfbHandler } from "./connect-adapter.js";

const plugin: ZfbPlugin = {
  name: "doc-history",

  async preBuild(ctx: ZfbBuildHookContext) {
    const { docsDir, locales, exclude } = ctx.options;
    // Validate each locale entry before passing downstream so a misconfigured
    // locales map surfaces a clear error instead of a confusing runtime crash.
    if (locales != null) {
      for (const [key, entry] of Object.entries(locales as Record<string, unknown>)) {
        if (
          entry == null ||
          typeof entry !== "object" ||
          typeof (entry as Record<string, unknown>)["dir"] !== "string" ||
          ((entry as Record<string, unknown>)["dir"] as string).length === 0
        ) {
          throw new Error(
            `[doc-history] invalid locales entry "${key}": expected { dir: string }`,
          );
        }
      }
    }
    if (
      exclude != null &&
      (!Array.isArray(exclude) ||
        exclude.some((pattern) => typeof pattern !== "string"))
    ) {
      throw new Error("[doc-history] invalid exclude: expected string[]");
    }
    await runDocHistoryMetaStep({
      projectRoot: ctx.projectRoot,
      docsDir: typeof docsDir === "string" ? docsDir : "src/content/docs",
      locales:
        locales != null
          ? (locales as Record<string, { dir: string }>)
          : undefined,
      exclude: exclude as string[] | undefined,
    });
  },

  async postBuild(ctx: ZfbBuildHookContext) {
    const options = ctx.options as unknown as DocHistoryOptions;
    // Keep the preBuild manifest available for doc metadata while disabling
    // every history UI artifact. This gate intentionally precedes the
    // environment-based postBuild decision table (CI / GEN_DOC_HISTORY).
    if (options.ui === false) return;

    try {
      await runDocHistoryPostBuild(options, {
        outDir: ctx.outDir,
        logger: ctx.logger,
      });
    } catch (err) {
      // postBuild dropdown JSON is redundant: the parallel build-history CI job
      // is the deployed source of truth. Downgrade failures to a warning so a
      // transient git/CLI error does not red the build-site job.
      const msg = err instanceof Error ? err.message : String(err);
      if (ctx.logger?.warn) {
        ctx.logger.warn(`[doc-history] postBuild failed (non-fatal): ${msg}`);
      } else {
        console.warn(`[doc-history] postBuild failed (non-fatal): ${msg}`);
      }
    }
  },

  devMiddleware(ctx: ZfbDevMiddlewareContext) {
    const options = ctx.options as unknown as DocHistoryOptions;
    // `ui: false` is the dates-only mode: do not mount the proxy at all.
    if (options.ui === false) return;

    const middleware = createDocHistoryDevMiddleware(
      options,
      ctx.logger,
    );
    // ZFB mounts project-relative registrations under the configured site base.
    ctx.register("/doc-history", connectToZfbHandler(middleware));
  },
};

export default plugin;
