// Single source for the disabled-gate diagnostic (#4877). The gate module
// throws it; the zdtp-loader plugin re-exports the prefix for build tests.
// This module must not import `@takazudo/zdtp` — it is on the default graph.

export const ZDTP_DISABLED_MESSAGE_PREFIX = "@takazudo/zdtp is not bundled";

export const ZDTP_DISABLED_MESSAGE =
  `${ZDTP_DISABLED_MESSAGE_PREFIX}: designTokenPanel is false and ` +
  "bundleZdtp is not set, so this build uses the disabled " +
  "@takazudo/zudo-doc/zdtp-loader-gate. If you reached this through " +
  "@takazudo/zudo-doc/design-token-panel-bootstrap to mount your own panel, " +
  "set bundleZdtp: true and install @takazudo/zdtp. zudoDoc() registers " +
  "@takazudo/zudo-doc/plugins/zdtp-loader in that case, which swaps this gate " +
  "for the real @takazudo/zudo-doc/zdtp-loader. A config that ends with " +
  "plugins: [] drops that plugin and keeps this gate.";
