// zfb plugin module: search-index.
//
// Wires two lifecycle hooks for the search-index integration:
//
//   postBuild — invokes `emitSearchIndex` to write `dist/search-index.json`.
//               There is no settings gate — the index is always emitted,
//               matching the legacy Astro behaviour.
//
//   devMiddleware — rebuilds the in-memory search index from disk on every
//               request so authoring edits surface without a dev-server
//               restart. Registered at `/search-index.json`.
//
// `options` carries `{ docsDir, locales, base }` from the matching entry
// in `zfb.config.ts`.
//
// Inline functions are not supported by zfb's plugin runtime; see the
// sibling `doc-history.ts` for the rationale.

import type { ZfbBuildHookContext, ZfbDevMiddlewareContext, ZfbPlugin } from "@takazudo/zfb/plugins";
import type { SearchIndexBuildOptions, SearchIndexConfig } from "./internal/search-index/index.js";
import { emitSearchIndex, createSearchIndexDevMiddleware } from "./internal/search-index/index.js";
import { connectToZfbHandler } from "./connect-adapter.js";

const plugin: ZfbPlugin = {
  name: "search-index",

  async postBuild(ctx: ZfbBuildHookContext) {
    await emitSearchIndex({
      ...(ctx.options as unknown as SearchIndexBuildOptions),
      // `projectRoot` cannot cross the preset's serialized options boundary;
      // inject the runtime value supplied by zfb immediately before the
      // internal emitter is called.
      projectRoot: ctx.projectRoot,
      outDir: ctx.outDir,
      logger: ctx.logger,
    });
  },

  devMiddleware(ctx: ZfbDevMiddlewareContext) {
    const middleware = createSearchIndexDevMiddleware(
      {
        ...(ctx.options as unknown as SearchIndexConfig),
        // Keep dev and postBuild on the same runtime project root. The
        // serialized projection intentionally never carries this path.
        projectRoot: ctx.projectRoot,
      },
    );
    // ZFB mounts project-relative registrations under the configured site base.
    ctx.register("/search-index.json", connectToZfbHandler(middleware));
  },
};

export default plugin;
