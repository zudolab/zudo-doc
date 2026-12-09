import { describe, expect, it } from "vitest";
import {
  closeSearch,
  openSearch,
  refreshSearch,
  SEARCH_COMMAND_EVENT,
} from "../index.js";

describe("search widget host commands without a browser", () => {
  it("imports and can be called when document is absent", () => {
    expect(typeof document).toBe("undefined");
    expect(SEARCH_COMMAND_EVENT).toBe("zudo-doc:search-command");
    expect(() => openSearch()).not.toThrow();
    expect(() => openSearch({ refresh: false })).not.toThrow();
    expect(() => closeSearch()).not.toThrow();
    expect(() => refreshSearch()).not.toThrow();
  });
});
