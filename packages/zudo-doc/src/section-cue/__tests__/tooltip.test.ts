/** @vitest-environment happy-dom */
import { afterEach, describe, expect, it, vi } from "vitest";
import { AFTER_NAVIGATE_EVENT } from "../../transitions/index.js";
import { clearSectionCueTooltips, retainSectionCueTooltips } from "../tooltip.js";

function trigger(text: string): HTMLAnchorElement {
  const link = document.createElement("a");
  link.href = "/docs/markdown-features/";
  link.textContent = "Signposted page";
  link.setAttribute("data-zd-section-cue", text);
  link.tabIndex = 0;
  document.body.append(link);
  return link;
}

function pointer(type: "pointerover" | "pointerout", target: Element, pointerType: string, related?: EventTarget | null) {
  const event = new Event(type, { bubbles: true });
  Object.defineProperty(event, "pointerType", { value: pointerType });
  Object.defineProperty(event, "relatedTarget", { value: related ?? null });
  target.dispatchEvent(event);
}

const tip = () => document.querySelector<HTMLElement>("[data-zd-section-cue-tooltip]");

describe("section cue tooltip", () => {
  let release: (() => void) | undefined;

  afterEach(() => {
    release?.();
    release = undefined;
    document.body.replaceChildren();
  });

  it("shows on mouse and keyboard focus, ignores touch, and consumes one Escape", () => {
    vi.useFakeTimers();
    release = retainSectionCueTooltips();
    const link = trigger('Move to another category, "Markdown Features"');
    const icon = document.createElement("svg");
    icon.setAttribute("data-zd-section-cue-icon", "");
    link.append(icon);

    pointer("pointerover", link, "touch");
    vi.advanceTimersByTime(300);
    expect(tip()?.hidden).not.toBe(false);

    pointer("pointerover", link, "mouse");
    vi.advanceTimersByTime(249);
    expect(tip()?.hidden).not.toBe(false);
    vi.advanceTimersByTime(1);
    expect(tip()?.hidden).toBe(false);
    expect(tip()?.textContent).toBe('Move to another category, "Markdown Features"');
    expect(tip()?.getAttribute("aria-hidden")).toBe("true");

    const tooltip = tip()!;
    pointer("pointerout", link, "mouse", tooltip);
    vi.advanceTimersByTime(200);
    expect(tooltip.hidden).toBe(false);

    clearSectionCueTooltips();
    expect(tooltip.hidden).toBe(true);

    link.focus();
    Object.defineProperty(link, "matches", {
      value: (selector: string) => selector === ":focus-visible",
    });
    link.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    expect(tip()?.hidden).toBe(false);

    const consumed = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    document.dispatchEvent(consumed);
    expect(consumed.defaultPrevented).toBe(true);
    expect(tip()?.hidden).toBe(true);
    expect(document.activeElement).toBe(link);

    const passed = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    document.dispatchEvent(passed);
    expect(passed.defaultPrevented).toBe(false);
    vi.useRealTimers();
  });

  it("clears on navigation and removes the tooltip when the last owner unmounts", () => {
    release = retainSectionCueTooltips();
    const link = trigger("Move");
    link.focus();
    document.dispatchEvent(new Event(AFTER_NAVIGATE_EVENT));
    expect(tip()?.hidden).toBe(true);
    release();
    release = undefined;
    expect(tip()).toBeNull();
  });
});
