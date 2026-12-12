import { computed, getScope, signal, type Ref } from "@takazudo/zfb/zudo-react";
import { Close, FileCode, History } from "../icons/index.js";
import { BEFORE_SWAP_EVENT } from "../transitions/page-events.js";

interface MenuProps {
  labels: { more: string; history: string; source: string; frontmatter: string; close: string };
  sourceUrl?: string;
  frontmatter?: string;
  openHistory?: (trigger: HTMLElement) => void;
  buttonClass: string;
}

const item = "flex w-full min-h-[44px] sm:min-h-[40px] items-center gap-hsp-md px-hsp-sm rounded text-small font-medium text-fg hover:text-accent focus-visible:text-accent hover:bg-accent/5 focus-visible:bg-accent/5";
const icon = "h-icon-sm w-icon-sm shrink-0";

export function ActionMenu({ labels, sourceUrl, frontmatter, openHistory, buttonClass }: MenuProps) {
  const scope = getScope();
  const more: Ref<HTMLButtonElement> = { current: null };
  const menu: Ref<HTMLDivElement> = { current: null };
  const dialog: Ref<HTMLDialogElement> = { current: null };
  const expanded = signal(false);
  const items = () => Array.from(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);

  function close(restore = true) {
    if (menu.current) menu.current.hidden = true;
    expanded.value = false;
    if (restore) more.current?.focus({ preventScroll: true });
  }

  function open(last = false) {
    const panel = menu.current;
    const trigger = more.current;
    if (!panel || !trigger) return;
    panel.hidden = false;
    expanded.value = true;
    const rect = trigger.getBoundingClientRect();
    const below = window.innerHeight - rect.bottom;
    const above = below < panel.scrollHeight + 12 && rect.top > below;
    panel.toggleAttribute("data-above", above);
    panel.style.maxHeight = Math.max(0, (above ? rect.top : below) - 12) + "px";
    const target = items().at(last ? -1 : 0);
    target?.focus({ preventScroll: true });
    if (target) panel.scrollTop = last ? panel.scrollHeight : 0;
  }

  function navigate(event: KeyboardEvent) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    const options = items();
    const current = options.indexOf(event.target as HTMLElement);
    const n = options.length;
    const next = {
      Home: 0,
      End: n - 1,
      ArrowDown: (current + 1) % n,
      ArrowUp: (current + n - 1) % n,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    options[next]?.focus({ preventScroll: true });
    options[next]?.scrollIntoView({ block: "nearest" });
  }

  scope.onActivate(() => {
    const outside = (event: Event) => {
      const target = event.target as Node;
      if (expanded.value && !menu.current?.contains(target) && !more.current?.contains(target)) close(false);
    };
    const reset = () => {
      close(false);
      dialog.current?.close();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener(BEFORE_SWAP_EVENT, reset);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener(BEFORE_SWAP_EVENT, reset);
    };
  });

  return (
    <>
      <button type="button" ref={more} aria-label={labels.more} aria-haspopup="menu"
        aria-expanded={computed(() => expanded.value ? "true" : "false")}
        class={`zd-article-more ${buttonClass}`}
        on:click={() => expanded.value ? close() : open()}
        on:keydown={(event: KeyboardEvent) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            open(event.key === "ArrowUp");
          } else if (event.key === "Escape") close();
        }}>
        <svg class="h-icon-md w-icon-md" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
          <circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" />
        </svg>
      </button>
      <div hidden ref={menu} role="menu" aria-label={labels.more} on:keydown={navigate}
        class="zd-article-menu absolute z-popover rounded-lg shadow-lg border border-muted bg-surface overflow-auto p-vsp-3xs">
        {openHistory && (
          <button type="button" role="menuitem" tabindex={-1} class={item}
            on:click={() => { close(); if (more.current) openHistory(more.current); }}>
            <History class={icon} />{labels.history}
          </button>
        )}
        {sourceUrl && (
          <a role="menuitem" tabindex={-1} href={sourceUrl} target="_blank" rel="noopener noreferrer"
            class={`${item} hover:underline focus-visible:underline`} on:click={() => close()}>
            <svg class={icon} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16" />
            </svg>{labels.source}
          </a>
        )}
        {frontmatter && (
          <button type="button" role="menuitem" tabindex={-1} class={item}
            on:click={() => { close(); dialog.current?.showModal(); }}>
            <FileCode class={icon} />{labels.frontmatter}
          </button>
        )}
      </div>
      {frontmatter && (
        <dialog ref={dialog} aria-label={labels.frontmatter}
          class="zd-article-frontmatter m-auto rounded-lg border border-muted bg-surface text-fg shadow-lg overflow-auto"
          on:click={(event: Event) => { if (event.target === dialog.current) dialog.current?.close(); }}
          on:close={() => more.current?.focus({ preventScroll: true })}>
          <div class="flex items-center gap-hsp-sm border-b border-muted px-hsp-lg py-vsp-xs text-body font-semibold">
            <FileCode class="h-icon-md w-icon-md" />{labels.frontmatter}
            <button type="button" aria-label={labels.close} class="ml-auto flex h-[36px] w-[36px] items-center justify-center rounded text-muted hover:text-fg focus-visible:outline-2 focus-visible:outline-accent"
              on:click={() => dialog.current?.close()}>
              <Close class={icon} />
            </button>
          </div>
          {sourceUrl && <div class="text-caption text-muted px-hsp-lg py-vsp-xs">{sourceUrl.split("/blob/HEAD/").at(-1)}</div>}
          <pre class="m-0 bg-bg font-mono text-caption px-hsp-lg py-vsp-sm whitespace-pre-wrap">{frontmatter}</pre>
        </dialog>
      )}
    </>
  );
}
