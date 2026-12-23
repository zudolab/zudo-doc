/** @vitest-environment happy-dom */
import { afterEach, describe, expect, it, vi } from "vitest";
import { footerLift, keepAboveFooter } from "../index.js";

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe("footerLift", () => {
  it("is zero while the footer is below the fold", () => {
    expect(footerLift(1000, 1000)).toBe(0);
    expect(footerLift(1000, 3000)).toBe(0);
  });

  it("matches the visible footer height, capped at half the viewport", () => {
    expect(footerLift(1000, 712)).toBe(288);
    expect(footerLift(1000, 100)).toBe(500);
  });
});

describe("keepAboveFooter", () => {
  it("lifts the handle as the footer scrolls in, and stops after cleanup", () => {
    document.body.innerHTML = '<button class="handle"></button><footer data-footer></footer>';
    const handle = document.querySelector<HTMLElement>(".handle")!;
    let top = window.innerHeight + 200;
    vi.spyOn(document.querySelector("footer")!, "getBoundingClientRect").mockImplementation(
      () => ({ top }) as DOMRect,
    );

    const stop = keepAboveFooter(".handle");
    expect(handle.style.translate).toBe("");

    top = window.innerHeight - 100;
    window.dispatchEvent(new Event("scroll"));
    expect(handle.style.translate).toBe("0 -100px");

    top = window.innerHeight + 1;
    window.dispatchEvent(new Event("scroll"));
    expect(handle.style.translate).toBe("");

    stop();
    top = window.innerHeight - 100;
    window.dispatchEvent(new Event("scroll"));
    expect(handle.style.translate).toBe("");
  });
});
