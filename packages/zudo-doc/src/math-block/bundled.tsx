/** @jsxRuntime automatic */
// MathBlock binding on the always-bundled MDX graph.
//
// Imports the disabled gate, never the real loader and never katex. The gate
// exports null and does not mention katex, so a math-off build — including
// `plugins: []` — emits no unresolved-import warning (#4651, #4877). With
// `math: true`, the preset plugin replaces the gate specifier with
// `@takazudo/zudo-doc/katex-loader`. If that plugin is absent, `katexLoaderGate`
// stays `"disabled"` and rendering names the dropped plugin instead of telling
// the host to install a peer that may already be present.

import { renderMathBlock, type MathBlockProps } from "./render.js";

export type { MathBlockProps };

const loaded = await import("@takazudo/zudo-doc/katex-loader-gate").then(
  (m) => m,
  () => null,
);

export function MathBlock(props: MathBlockProps) {
  return renderMathBlock(
    loaded?.katex ?? null,
    loaded?.katexLoaderGate === "active",
    props,
  );
}
