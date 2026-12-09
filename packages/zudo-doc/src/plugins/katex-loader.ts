// zfb plugin module: swap the disabled katex gate for the real loader when
// math is on (#4651). Same default-gate shape as #4877 / #4882.
//
// math-block imports `@takazudo/zudo-doc/katex-loader-gate`, whose on-disk
// module exports `katex = null` and does not mention `katex`. That is the
// safe default for `plugins: []`. This plugin is listed only when `math` is
// on. It replaces that ONE specifier with a re-export of
// `@takazudo/zudo-doc/katex-loader`, whose rejection-handled `import("katex")`
// stays non-fatal when the optional peer is absent. The bare `katex` is never
// touched.
//
// WHY addVirtualModule, NOT addAlias: same node_modules limitation as the
// zdtp-loader plugin (#4201). Never put a static `export … from "katex"` in
// the real loader: with `math: true` and katex absent that edge would be
// build-fatal.
import type { ZfbPlugin, ZfbSetupContext } from "@takazudo/zfb/plugins";

export const KATEX_LOADER_GATE_SPECIFIER = "@takazudo/zudo-doc/katex-loader-gate";

const ENABLED_LOADER_SOURCE =
  'export { katex, katexLoaderGate } from "@takazudo/zudo-doc/katex-loader";\n';

const plugin: ZfbPlugin = {
  name: "katex-loader",

  setup(ctx: ZfbSetupContext) {
    ctx.addVirtualModule(KATEX_LOADER_GATE_SPECIFIER, () => ENABLED_LOADER_SOURCE);
  },
};

export default plugin;
