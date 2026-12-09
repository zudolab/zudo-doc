// zfb plugin module: swap the disabled diff gate for the real loader when
// doc history is on (#4652, #4882).
//
// doc-history imports `@takazudo/zudo-doc/diff-loader-gate`, whose on-disk
// module exports `diffLines = null` and does not mention `diff`. That is the
// safe default for `plugins: []`. This plugin is listed only when `docHistory`
// is on (including dates-only `docHistoryUi: false`, which still keeps the
// feature). It replaces that ONE specifier with a re-export of
// `@takazudo/zudo-doc/diff-loader`, whose rejection-handled `import("diff")`
// stays non-fatal when the optional peer is absent. The bare `diff` is never
// touched.
//
// WHY addVirtualModule, NOT addAlias: same node_modules limitation as the
// zdtp-loader plugin (#4201).
import type { ZfbPlugin, ZfbSetupContext } from "@takazudo/zfb/plugins";

export const DIFF_LOADER_GATE_SPECIFIER = "@takazudo/zudo-doc/diff-loader-gate";

const ENABLED_LOADER_SOURCE =
  'export { diffLines, diffLoaderGate } from "@takazudo/zudo-doc/diff-loader";\n';

const plugin: ZfbPlugin = {
  name: "diff-loader",

  setup(ctx: ZfbSetupContext) {
    ctx.addVirtualModule(DIFF_LOADER_GATE_SPECIFIER, () => ENABLED_LOADER_SOURCE);
  },
};

export default plugin;
