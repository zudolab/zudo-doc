/** @jsxRuntime automatic */
// Public MathBlock entry (`@takazudo/zudo-doc/math-block`).
//
// A direct import — the installed-consumer probe, a host page, a unit test —
// loads the real katex loader. That loader's rejection-handled `import("katex")`
// renders when the peer is installed and returns null when it is not (#4572).
//
// This file is NOT on the always-bundled chrome/MDX graph. MDX uses
// `./bundled.tsx`, which imports the disabled gate so a `plugins: []` build
// never asks the bundler to resolve katex (#4877, #4651).

import { katex, katexLoaderGate } from "../katex-loader.js";
import { renderMathBlock, type MathBlockProps } from "./render.js";

export type { MathBlockProps };

export function MathBlock(props: MathBlockProps) {
  return renderMathBlock(katex, katexLoaderGate === "active", props);
}
