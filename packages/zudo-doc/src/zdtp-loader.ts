// The real `@takazudo/zdtp` loader (#4201, #4877). Not on the default chrome
// graph: `loadZdtp()` imports `@takazudo/zudo-doc/zdtp-loader-gate`, and the
// preset's plugin replaces that gate with a re-export of THIS module only
// when zdtp is bundled (`bundleZdtp ?? designTokenPanel`). Keeping the peer
// import out of the gate means `plugins: []` never resolves `@takazudo/zdtp`.
// The bare package is never aliased, so a host's own zdtp imports are intact.
import { configurePanel } from "@takazudo/zdtp";
import type { PanelConfig, PanelInstanceHandle } from "@takazudo/zdtp";

export * from "@takazudo/zdtp";

/**
 * Mount zdtp's opaque panel root only while the activating island still owns
 * the pending import. Once configured, zdtp keeps its document-lifetime root
 * and its existing navigation cleanup semantics.
 */
export function configurePanelIfActive(
  signal: AbortSignal | undefined,
  config: PanelConfig,
): PanelInstanceHandle | null {
  if (signal?.aborted) return null;
  return configurePanel(config);
}
