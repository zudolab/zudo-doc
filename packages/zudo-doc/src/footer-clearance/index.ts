import { AFTER_NAVIGATE_EVENT } from "../transitions/index.js";

/** How far a viewport-bottom handle must rise so it stays off the footer. */
export function footerLift(viewportHeight: number, footerTop: number): number {
  // Half the viewport is the ceiling, so a very tall footer cannot push the
  // handle under the header.
  return Math.round(Math.min(Math.max(0, viewportHeight - footerTop), viewportHeight / 2));
}

function pageFooter(): Element | undefined {
  // A custom footer slot may omit `data-footer`; a footer inside content is not the page's.
  return (
    document.querySelector("[data-footer]") ??
    [...document.querySelectorAll("footer")].find((el) => !el.closest("main, article"))
  );
}

/**
 * Keep the fixed handles matching `selector` above the page footer while it is
 * in view. Uses `translate`, so the handle's own offsets and transitions stay
 * untouched. Returns the cleanup function.
 */
export function keepAboveFooter(selector: string): () => void {
  const update = () => {
    const footer = pageFooter();
    const lift = footer ? footerLift(window.innerHeight, footer.getBoundingClientRect().top) : 0;
    for (const handle of document.querySelectorAll<HTMLElement>(selector)) {
      handle.style.translate = lift > 0 ? `0 ${-lift}px` : "";
    }
  };
  update();
  // Content height changes (details, tabs, images) move the footer without a scroll.
  const resize = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(update);
  resize?.observe(document.body);
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  document.addEventListener(AFTER_NAVIGATE_EVENT, update);
  return () => {
    resize?.disconnect();
    window.removeEventListener("scroll", update);
    window.removeEventListener("resize", update);
    document.removeEventListener(AFTER_NAVIGATE_EVENT, update);
  };
}
