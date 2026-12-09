// zfb plugin module: swap the disabled zdtp gate for the real loader when
// zdtp is bundled (#4201, #4261, #4877).
//
// The always-bundled bootstrap imports `@takazudo/zudo-doc/zdtp-loader-gate`,
// whose on-disk module throws and does not mention `@takazudo/zdtp`. That is
// the safe default for `plugins: []`. This plugin is listed only when
// `bundleZdtp ?? designTokenPanel` is true. It replaces that ONE specifier
// with a re-export of `@takazudo/zudo-doc/zdtp-loader` (the static zdtp
// re-export). The bare `@takazudo/zdtp` is never touched, so a host's own
// zdtp imports keep resolving normally.
//
// WHY addVirtualModule, NOT addAlias: zfb implements `addAlias` as a synthetic
// tsconfig `compilerOptions.paths` entry, and the bundler ignores tsconfig
// paths for importers under `node_modules` — i.e. for every real npm install
// of this package. Virtual modules are not node_modules-gated.
import type { ZfbPlugin, ZfbSetupContext } from "@takazudo/zfb/plugins";

import { ZDTP_DISABLED_MESSAGE_PREFIX } from "../zdtp-loader-disabled-message.js";

export { ZDTP_DISABLED_MESSAGE_PREFIX };

export const ZDTP_LOADER_GATE_SPECIFIER = "@takazudo/zudo-doc/zdtp-loader-gate";

const ENABLED_LOADER_SOURCE =
  'export * from "@takazudo/zudo-doc/zdtp-loader";\n';

const plugin: ZfbPlugin = {
  name: "zdtp-loader",

  setup(ctx: ZfbSetupContext) {
    ctx.addVirtualModule(ZDTP_LOADER_GATE_SPECIFIER, () => ENABLED_LOADER_SOURCE);
  },
};

export default plugin;
