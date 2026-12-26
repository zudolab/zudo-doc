import type { ZfbBuildHookContext } from "@takazudo/zfb/plugins";
import type { SearchIndexBuildResult } from "./search-index/build-emitter.js";

// The manifest cannot tell which content a custom page serves. Even a single
// page (including a dynamic or SSR route) could be the entire host docs site.
export function warnIfNoHostPages(
  ctx: Pick<ZfbBuildHookContext, "options" | "routes" | "logger" | "config">,
  index: Pick<SearchIndexBuildResult, "entries">,
): void {
  if (ctx.options.packageOwnedRoutes !== false || !ctx.routes) return;
  // ZFB can omit even an active SSR catch-all from the manifest (#4998).
  if (ctx.config.adapter && ctx.config.adapter !== "none") return;
  if (ctx.routes.routes.some((route) => route.extension === "html" || !route.prerender)) return;
  if (!index.entries.some((entry) => !entry.id.startsWith("asset:"))) return;

  ctx.logger.warn(
    "zudo-doc: documents were indexed but the build produced no HTML pages. " +
      "Add host pages for your documents or enable packageOwnedRoutes.",
  );
}
