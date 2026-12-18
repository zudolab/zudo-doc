import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ICON_TYPES_PATH, renderIconTypes } from "../../../scripts/gen-icon-types.mjs";

// The published declarations carry a local copy of the icon types so they never
// import @takazudo/zudo-icons (#4934). This keeps that copy equal to the
// installed package's validate.d.ts.
describe("category icon type mirror (#4934)", () => {
  it("matches the installed @takazudo/zudo-icons/validate.d.ts", () => {
    expect(readFileSync(ICON_TYPES_PATH, "utf-8"), "run node scripts/gen-icon-types.mjs").toBe(renderIconTypes());
  });

  it("is type-only and imports nothing", () => {
    const source = readFileSync(ICON_TYPES_PATH, "utf-8");
    expect(source).not.toMatch(/^\s*import\b/m);
    expect(source).not.toMatch(/\bdeclare function\b/);
    for (const name of ["Family", "Drawable", "Leaf", "VectorNode", "Selection"]) {
      expect(source).toMatch(new RegExp(`^export type ${name}\\b`, "m"));
    }
  });
});
