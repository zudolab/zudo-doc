import { AFTER_NAVIGATE_EVENT, BEFORE_NAVIGATE_EVENT } from "../transitions/index.js";

const TRIGGER_SELECTOR = "[data-zd-section-cue]";
const POINTER_SHOW_DELAY_MS = 250;
const HIDE_DELAY_MS = 120;
const GAP_PX = 6;
const VIEWPORT_MARGIN_PX = 8;

const isHoverPointer = (event: Event) => {
  const type = (event as PointerEvent).pointerType;
  return type === "mouse" || type === "pen";
};

const isFocusVisible = (element: Element) => {
  try {
    return element.matches(":focus-visible");
  } catch {
    return true;
  }
};

/**
 * One page-level tooltip for every cross-section signpost.
 *
 * Sidebar islands and the doc shell share this controller. Touch does not
 * open it, so the first tap follows the link. Escape dismisses it in the
 * capture phase and marks the event handled before a drawer sees it.
 */
let users = 0;
let stop: (() => void) | undefined;
let hideCurrent: (() => void) | undefined;

export function clearSectionCueTooltips(): void {
  hideCurrent?.();
}

export function retainSectionCueTooltips(): () => void {
  if (typeof document === "undefined") return () => {};
  if (users++ === 0) stop = installSectionCueTooltips();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--users === 0) {
      stop?.();
      stop = undefined;
      hideCurrent = undefined;
    }
  };
}

function installSectionCueTooltips(): () => void {
  const tip = document.createElement("div");
  tip.setAttribute("role", "tooltip");
  tip.setAttribute("data-zd-section-cue-tooltip", "");
  tip.setAttribute("aria-hidden", "true");
  tip.hidden = true;
  document.body.append(tip);

  let owner: HTMLElement | null = null;
  let showTimer: ReturnType<typeof setTimeout> | undefined;
  let hideTimer: ReturnType<typeof setTimeout> | undefined;
  let lastPointer: string | null = null;

  const hide = () => {
    clearTimeout(showTimer);
    clearTimeout(hideTimer);
    owner = null;
    tip.hidden = true;
  };
  hideCurrent = hide;

  const place = (trigger: HTMLElement) => {
    tip.style.left = "0px";
    tip.style.top = "0px";
    const icon = trigger.querySelector("[data-zd-section-cue-icon]");
    const anchor = (icon ?? trigger).getBoundingClientRect();
    const box = tip.getBoundingClientRect();
    const maxLeft = window.innerWidth - box.width - VIEWPORT_MARGIN_PX;
    let left = anchor.left;
    let top = anchor.bottom + GAP_PX;
    if (top + box.height > window.innerHeight - VIEWPORT_MARGIN_PX) {
      top = anchor.top - GAP_PX - box.height;
    }
    top = Math.max(VIEWPORT_MARGIN_PX, Math.min(top, window.innerHeight - box.height - VIEWPORT_MARGIN_PX));
    left = Math.max(VIEWPORT_MARGIN_PX, Math.min(left, Math.max(VIEWPORT_MARGIN_PX, maxLeft)));
    tip.style.left = `${Math.round(left)}px`;
    tip.style.top = `${Math.round(top)}px`;
  };

  const show = (trigger: HTMLElement) => {
    if (trigger.closest("[inert]")) return;
    clearTimeout(hideTimer);
    if (owner === trigger && !tip.hidden) return;
    owner = trigger;
    tip.textContent = trigger.getAttribute("data-zd-section-cue") ?? "";
    tip.hidden = false;
    place(trigger);
  };

  const scheduleHide = () => {
    clearTimeout(showTimer);
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hide, HIDE_DELAY_MS);
  };

  const triggerOf = (target: EventTarget | null) => {
    if (!(target instanceof Element)) return null;
    return target.closest<HTMLElement>(TRIGGER_SELECTOR);
  };

  const onPointerOver = (event: Event) => {
    const pointer = event as PointerEvent;
    lastPointer = pointer.pointerType ?? lastPointer;
    const trigger = triggerOf(event.target);
    if (!trigger || !isHoverPointer(event) || trigger.contains(pointer.relatedTarget as Node | null)) return;
    clearTimeout(hideTimer);
    clearTimeout(showTimer);
    if (owner === trigger && !tip.hidden) return;
    showTimer = setTimeout(() => show(trigger), POINTER_SHOW_DELAY_MS);
  };

  const onPointerOut = (event: Event) => {
    const trigger = triggerOf(event.target);
    const next = (event as PointerEvent).relatedTarget as Node | null;
    if (!trigger || trigger.contains(next) || (next && tip.contains(next))) return;
    if (owner === trigger && trigger === document.activeElement && isFocusVisible(trigger)) return;
    if (owner === trigger) scheduleHide();
  };

  const onFocusIn = (event: Event) => {
    if (lastPointer === "touch") return;
    const trigger = triggerOf(event.target);
    if (!trigger || !isFocusVisible(trigger)) return;
    clearTimeout(showTimer);
    show(trigger);
  };

  const onFocusOut = (event: Event) => {
    const trigger = triggerOf(event.target);
    if (!trigger || owner !== trigger) return;
    const next = (event as FocusEvent).relatedTarget;
    if (next instanceof Node && tip.contains(next)) return;
    scheduleHide();
  };

  const onTipEnter = () => clearTimeout(hideTimer);
  const onTipLeave = (event: Event) => {
    const next = (event as PointerEvent).relatedTarget as Node | null;
    if (owner && next && owner.contains(next)) return;
    if (owner && owner === document.activeElement && isFocusVisible(owner)) return;
    scheduleHide();
  };

  const onKeyDown = (event: Event) => {
    const key = event as KeyboardEvent;
    if (key.key !== "Escape" || key.isComposing || tip.hidden) {
      if (key.key !== "Escape") lastPointer = null;
      return;
    }
    key.preventDefault();
    key.stopPropagation();
    hide();
  };

  let scrollFrame = 0;
  const onScroll = () => {
    if (tip.hidden || scrollFrame) return;
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0;
      if (tip.hidden) return;
      if (owner?.isConnected) place(owner);
      else hide();
    });
  };

  const drawer = document.querySelector("[data-zd-mobile-sidebar]");
  const observer = drawer
    ? new MutationObserver(() => {
        if (drawer.hasAttribute("inert") && owner && drawer.contains(owner)) hide();
      })
    : undefined;
  observer?.observe(drawer!, { attributes: true, attributeFilter: ["inert"] });

  const media = window.matchMedia?.("(min-width: 1024px)");
  const onBreakpoint = () => hide();
  media?.addEventListener?.("change", onBreakpoint);

  const onNavigate = () => hide();
  document.addEventListener("pointerover", onPointerOver);
  document.addEventListener("pointerout", onPointerOut);
  document.addEventListener("focusin", onFocusIn);
  document.addEventListener("focusout", onFocusOut);
  document.addEventListener("keydown", onKeyDown, true);
  document.addEventListener("scroll", onScroll, true);
  document.addEventListener(BEFORE_NAVIGATE_EVENT, onNavigate);
  document.addEventListener(AFTER_NAVIGATE_EVENT, onNavigate);
  tip.addEventListener("pointerenter", onTipEnter);
  tip.addEventListener("pointerleave", onTipLeave);

  return () => {
    cancelAnimationFrame(scrollFrame);
    hide();
    observer?.disconnect();
    media?.removeEventListener?.("change", onBreakpoint);
    document.removeEventListener("pointerover", onPointerOver);
    document.removeEventListener("pointerout", onPointerOut);
    document.removeEventListener("focusin", onFocusIn);
    document.removeEventListener("focusout", onFocusOut);
    document.removeEventListener("keydown", onKeyDown, true);
    document.removeEventListener("scroll", onScroll, true);
    document.removeEventListener(BEFORE_NAVIGATE_EVENT, onNavigate);
    document.removeEventListener(AFTER_NAVIGATE_EVENT, onNavigate);
    tip.remove();
    if (hideCurrent === hide) hideCurrent = undefined;
  };
}
