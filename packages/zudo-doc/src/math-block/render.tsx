/** @jsxRuntime automatic */
// Shared MathBlock body. The public entry loads the real katex loader so a
// direct Node import renders when the peer is installed. The MDX entry loads
// the disabled gate, which the math plugin swaps only when it is registered.

import type { Child } from "@takazudo/zfb/zudo-react";

export interface KatexLike {
  renderToString(
    latex: string,
    options: { displayMode: boolean; throwOnError: boolean },
  ): string;
}

export const KATEX_MISSING_PEER_MESSAGE =
  'MathBlock requires the optional peer "katex": install it and set math: true';

export const KATEX_GATE_DISABLED_MESSAGE =
  "MathBlock is still bound to the disabled katex gate. zudoDoc() registers " +
  "@takazudo/zudo-doc/plugins/katex-loader when math is true. A config that " +
  "ends in plugins: [] drops that plugin and keeps the gate even when the " +
  'optional peer "katex" is installed. Keep that plugin and install "katex".';

export interface MathBlockProps {
  /** Raw LaTeX source string. */
  latex: string;
  /** When true, renders as a block (display) equation; otherwise inline. */
  block?: boolean;
}

export function renderMathBlock(
  katex: KatexLike | null,
  gateActive: boolean,
  { latex, block = false }: MathBlockProps,
): Child {
  if (!gateActive) throw new Error(KATEX_GATE_DISABLED_MESSAGE);
  if (!katex) throw new Error(KATEX_MISSING_PEER_MESSAGE);
  const html = katex.renderToString(latex, {
    displayMode: block,
    // Never throw — malformed LaTeX renders a visible error span instead
    // of crashing the entire page build.
    throwOnError: false,
  });

  if (block) {
    return (
      <div
        data-math="display"
        // eslint-disable-next-line react/no-danger
        rawHtml={html}
      />
    );
  }

  return (
    <span
      data-math="inline"
      // eslint-disable-next-line react/no-danger
      rawHtml={html}
    />
  );
}
