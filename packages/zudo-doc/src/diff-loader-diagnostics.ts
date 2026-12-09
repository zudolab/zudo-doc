// Messages for the two ways Compare can fail to obtain diffLines (#4882).
// This module must not import the optional peer. The disabled-gate message is
// distinct from the missing-peer message: `plugins: []` keeps the gate even
// when the peer is installed, and blaming only the missing package hides that.

export const DIFF_MISSING_PEER_MESSAGE =
  'Compare requires the optional peer "diff": install it to use docHistory';

export const DIFF_GATE_DISABLED_MESSAGE =
  "Compare is still bound to the disabled diff gate. zudoDoc() registers " +
  "@takazudo/zudo-doc/plugins/diff-loader when docHistory is on. A config that " +
  "ends in plugins: [] drops that plugin and keeps the gate even when the " +
  'optional peer "diff" is installed. Keep that plugin and install "diff".';

export function requireActiveDiffLines<T>(
  mod: { diffLines: T | null; diffLoaderGate?: string } | null,
): T {
  if (!mod || mod.diffLoaderGate !== "active") {
    throw new Error(DIFF_GATE_DISABLED_MESSAGE);
  }
  if (mod.diffLines == null) throw new Error(DIFF_MISSING_PEER_MESSAGE);
  return mod.diffLines;
}
