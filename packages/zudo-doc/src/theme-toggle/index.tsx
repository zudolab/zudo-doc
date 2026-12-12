"use client";

import { computed, getScope, Show, signal, type ReadonlySignal, type Ref } from "@takazudo/zfb/zudo-react";
import { Close, ChevronLeft, ChevronRight } from "../icons/index.js";
import { modalDialog } from "../use-modal-dialog/index.js";
import { connectPackControls, type PackControls } from "../theme-pack-switcher/appearance-controls.js";
import { hydrationPending } from "../hydration-pending.js";
import { AFTER_NAVIGATE_EVENT } from "../transitions/index.js";
import {
  applyThemePreference,
  readThemePreference,
  subscribeColorSchemeChanged,
  subscribeThemePreferenceChanged,
  type ColorSchemeMode,
  type ThemePreference,
} from "./color-scheme-sync.js";

const preferences: ThemePreference[] = ["light", "dark", "system"];
let menuSequence = 0;

function PreferenceIcon({ preference }: { preference: ThemePreference }) {
  return (
    <svg aria-hidden="true" width="20" height="20"
      viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2"
      stroke-linecap="square" stroke-linejoin="miter">
      <Show when={computed(() => preference === "light")}>{() => <><circle cx="12" cy="12" r="3.6" /><path d="M12 2.5V6M12 18V21.5M2.5 12H6M18 12H21.5M5.3 5.3L7.8 7.8M16.2 16.2L18.7 18.7M5.3 18.7L7.8 16.2M16.2 7.8L18.7 5.3" /></>}</Show>
      <Show when={computed(() => preference === "dark")}>{() => <path d="M10.2 2.9C5.7 3.9 2.6 7.9 3 12.6C3.4 17.7 7.9 21.5 13 21.1C16.9 20.7 20.1 17.9 21 14.1C18.6 15.7 15.6 15.8 13.2 14.3C9.3 12 8 6.8 10.2 2.9Z" />}</Show>
      <Show when={computed(() => preference === "system")}>{() => <path d="M2.5 3.5H21.5V16.5H2.5ZM12 16.5V20.5M7.5 20.5H16.5" />}</Show>
    </svg>
  );
}

export interface ThemeToggleLabels {
  close?: string;
  scheme?: string;
  pack?: string;
  browse?: string;
  browseLabel?: string;
  previous?: string;
  next?: string;
  appearance: string;
  light: string;
  dark: string;
  system: string;
  systemHelper: string;
}

const englishLabels: Required<ThemeToggleLabels> = {
  close: "Close",
  scheme: "Color scheme",
  pack: "Theme pack",
  browse: "Browse all",
  browseLabel: "Browse all theme packs",
  previous: "Previous theme pack",
  next: "Next theme pack",
  appearance: "Appearance",
  light: "Light",
  dark: "Dark",
  system: "System",
  systemHelper: "Follows device · currently {mode}",
};

export interface ThemeToggleProps {
  defaultMode?: ColorSchemeMode;
  respectPrefersColorScheme?: boolean;
  labels?: ThemeToggleLabels;
  /** Keep activation pending until the first successful mount. @default true */
  pendingUntilHydrated?: boolean;
}

interface AppearanceDialogProps {
  id: string;
  labels: Required<ThemeToggleLabels>;
  preference: ReadonlySignal<ThemePreference>;
  deviceMode: ReadonlySignal<ColorSchemeMode>;
  activeIndex: ReadonlySignal<number>;
  triggerRef: Ref<HTMLButtonElement>;
  open: ReadonlySignal<boolean>;
  close: (restoreFocus?: boolean) => void;
  select: (next: ThemePreference) => void;
  move: (index: number) => void;
}

const iconButton = "flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded text-muted hover:bg-surface hover:text-fg focus-visible:outline-2 focus-visible:outline-accent";

function AppearanceDialog({ id, labels, preference, deviceMode, activeIndex, triggerRef, open, close, select, move }: AppearanceDialogProps) {
  const scope = getScope();
  const packs = signal<PackControls | null>(null);
  const items: Ref<HTMLButtonElement>[] = preferences.map(() => ({ current: null }));
  const description = `${id}-system-desc`;
  const helper = computed(() => labels.systemHelper.replace("{mode}", labels[deviceMode.value]));
  const { dialogRef, handleBackdropClick } = modalDialog(scope, {
    isOpen: open,
    onClose: () => close(true),
    navigateEvent: AFTER_NAVIGATE_EVENT,
    backdropClickClose: true,
  });
  const focusChoice = () => items[activeIndex.value]?.current?.focus({ preventScroll: true });
  scope.onActivate(() => {
    const disconnect = connectPackControls((controls) => { packs.value = controls; });
    const frame = requestAnimationFrame(focusChoice);
    return () => { cancelAnimationFrame(frame); disconnect(); };
  });

  const browse = () => {
    const trigger = triggerRef.current;
    if (!trigger || !packs.value) return;
    const controls = packs.value;
    dialogRef.current?.close();
    close();
    controls.browse(trigger);
  };
  const onKeyDown = (event: Event) => {
    const keyboard = event as KeyboardEvent;
    if (keyboard.isComposing) return;
    if (keyboard.key === "Escape") {
      keyboard.preventDefault();
      keyboard.stopPropagation();
      close(true);
      return;
    }
    if (keyboard.key === "Tab") {
      const buttons = dialogRef.current?.querySelectorAll<HTMLButtonElement>('button:not([disabled]):not([tabindex="-1"])');
      if (!buttons?.length) return;
      const first = buttons[0]!;
      const last = buttons[buttons.length - 1]!;
      if (keyboard.target === (keyboard.shiftKey ? first : last)) {
        keyboard.preventDefault();
        (keyboard.shiftKey ? last : first).focus();
      }
      return;
    }
    if (!(keyboard.target instanceof Element && keyboard.target.closest('[role="radio"]'))) return;
    switch (keyboard.key) {
      case "Home": move(0); break;
      case "End": move(preferences.length - 1); break;
      case "ArrowRight":
      case "ArrowDown": move(activeIndex.value + 1); break;
      case "ArrowLeft":
      case "ArrowUp": move(activeIndex.value - 1); break;
      default: return;
    }
    keyboard.preventDefault();
    focusChoice();
    select(preferences[activeIndex.value]!);
  };
  return (
    <dialog ref={dialogRef} id={id} aria-label={labels.appearance} data-zd-appearance=""
      on:click={handleBackdropClick} on:keydown={onKeyDown}
      class="z-modal m-auto max-h-[calc(100dvh_-_2rem)] w-[26.5rem] max-w-[calc(100vw_-_2rem)] overscroll-contain rounded-lg border border-muted bg-surface p-0 text-small text-fg shadow-lg backdrop:z-modal-backdrop backdrop:bg-bg/80">
      <div class="flex items-center gap-hsp-sm border-b border-muted px-hsp-lg py-vsp-xs">
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <path d="M12 2v3m7 0-2 2m5 5h-3M8 8a7 7 0 1 0 8 8 7 7 0 0 1-8-8Z" />
        </svg>
        <h2 class="flex-1 text-body font-semibold">{labels.appearance}</h2>
        <button type="button" aria-label={labels.close} class={iconButton} on:click={() => close(true)}>
          <Close class="h-icon-sm w-icon-sm" />
        </button>
      </div>
      <div class="flex flex-col gap-vsp-sm p-hsp-lg">
        <div role="radiogroup" aria-label={labels.scheme}
          class="grid grid-cols-3 gap-hsp-2xs rounded-lg border border-muted bg-bg p-hsp-2xs">
          {preferences.map((option, index) => (
            <button type="button" ref={items[index]} role="radio"
              tabindex={computed(() => activeIndex.value === index ? 0 : -1)}
              aria-checked={computed(() => preference.value === option)}
              aria-describedby={option === "system" ? description : undefined}
              title={option === "system" ? helper : undefined}
              on:focus={() => move(index)} on:click={() => { move(index); select(option); }}
              class={computed(() => `flex min-h-[40px] min-w-0 items-center justify-center gap-hsp-xs rounded text-small focus-visible:outline-2 focus-visible:outline-accent ${preference.value === option ? "border border-muted bg-surface font-semibold text-accent" : "text-muted hover:text-fg"}`)}>
              <PreferenceIcon preference={option} />
              <span class="min-w-0 break-words">{labels[option]}</span>
              {option === "system" ? <span hidden data-zd-device-mode="">{computed(() => labels[deviceMode.value])}</span> : null}
            </button>
          ))}
          <span id={description} hidden>{helper}</span>
        </div>
        <Show when={computed(() => !!packs.value?.entry.value)}>{() => (
          <section data-switcher-card="" aria-label={labels.pack}>
            <div class="flex items-center justify-between gap-hsp-sm">
              <span class="font-semibold">{labels.pack}</span>
              <button type="button" aria-label={labels.browseLabel} on:click={browse}
                class="flex min-h-[32px] items-center gap-hsp-xs text-caption text-accent hover:underline focus-visible:underline focus-visible:outline-accent">
                <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
                  <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" />
                </svg>
                {labels.browse}
              </button>
            </div>
            <div class="mt-vsp-2xs flex items-center rounded-lg border border-muted bg-bg p-hsp-2xs">
              <button type="button" aria-label={labels.previous} class={iconButton}
                disabled={computed(() => !packs.value?.canCycle)} on:click={() => packs.value?.cycle(-1)}>
                <ChevronLeft class="h-icon-sm w-icon-sm" />
              </button>
              <button type="button" on:click={browse} title={labels.browseLabel}
                class="flex min-h-[42px] min-w-0 flex-1 items-center justify-center gap-hsp-xs rounded hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent">
                <span aria-hidden="true" class="zd-appearance-swatches">
                  <span class="bg-bg" /><span class="bg-fg" /><span class="bg-accent" />
                </span>
                <span aria-live="polite" class="min-w-0 break-words">{computed(() => packs.value?.entry.value?.name)}</span>
              </button>
              <button type="button" aria-label={labels.next} class={iconButton}
                disabled={computed(() => !packs.value?.canCycle)} on:click={() => packs.value?.cycle(1)}>
                <ChevronRight class="h-icon-sm w-icon-sm" />
              </button>
            </div>
            <p class="mt-vsp-xs break-words text-caption leading-relaxed text-muted">{computed(() => packs.value?.entry.value?.description)}</p>
          </section>
        )}</Show>
      </div>
    </dialog>
  );
}

// Keep the named export: zfb's island scanner keys on the ThemeToggle name.
export function ThemeToggle({ defaultMode = "dark", respectPrefersColorScheme = true, labels = englishLabels, pendingUntilHydrated = true }: ThemeToggleProps) {
  const scope = getScope();
  const pending = hydrationPending(scope, pendingUntilHydrated);
  const translated = { ...englishLabels, ...labels };
  const triggerRef: Ref<HTMLButtonElement> = { current: null };
  const preference = signal<ThemePreference>(respectPrefersColorScheme ? "system" : defaultMode);
  const deviceMode = signal<ColorSchemeMode>(defaultMode);
  const open = signal(false);
  const activeIndex = signal(0);
  let menuId = "";
  const ensureMenuId = () => { if (!menuId) menuId = `zd-appearance-${++menuSequence}`; };

  scope.onActivate(() => {
    const sync = () => { preference.value = readThemePreference(defaultMode, respectPrefersColorScheme); };
    sync();
    // The device mode is independent of the page theme: it stays truthful under a manual Light/Dark choice.
    const deviceQuery = window.matchMedia?.("(prefers-color-scheme: dark)");
    const syncDevice = () => { deviceMode.value = deviceQuery?.matches ? "dark" : "light"; };
    if (deviceQuery) syncDevice();
    deviceQuery?.addEventListener?.("change", syncDevice);
    const unsubscribePreference = subscribeThemePreferenceChanged(sync);
    const unsubscribeScheme = subscribeColorSchemeChanged(sync);
    return () => { unsubscribePreference(); unsubscribeScheme(); deviceQuery?.removeEventListener?.("change", syncDevice); };
  });

  const close = (restoreFocus = false) => {
    open.value = false;
    if (restoreFocus) requestAnimationFrame(() => {
      if (!scope.abortSignal.aborted && !open.value) triggerRef.current?.focus({ preventScroll: true });
    });
  };
  const select = (next: ThemePreference) => {
    applyThemePreference(next);
    preference.value = next;
  };
  const move = (index: number) => { activeIndex.value = (index + preferences.length) % preferences.length; };
  const show = (index: number) => { ensureMenuId(); move(index); open.value = true; };

  return <div class="relative inline-flex" data-zd-theme-menu="">
    <button ref={triggerRef} type="button" aria-haspopup="dialog" aria-expanded={open}
      aria-controls={computed(() => open.value ? menuId : undefined)}
      aria-label={computed(() => `${labels.appearance}: ${labels[preference.value]}`)}
      aria-disabled={computed(() => pending.value ? "true" : undefined)}
      data-zd-pending={computed(() => pending.value ? "" : undefined)}
      on:click={() => { if (pending.value) return; if (open.value) close(true); else show(preferences.indexOf(preference.value)); }}
      on:keydown={(event: Event) => {
        const keyboard = event as KeyboardEvent;
        if (keyboard.isComposing) return;
        if (pending.value) { if (keyboard.key === "Enter" || keyboard.key === " ") keyboard.preventDefault(); return; }
        if (keyboard.key === "ArrowDown" || keyboard.key === "ArrowUp") {
          keyboard.preventDefault(); show(keyboard.key === "ArrowDown" ? 0 : 2);
        } else if (keyboard.key === "Escape" && open.value) {
          keyboard.preventDefault(); keyboard.stopPropagation(); close(true);
        }
      }}
      class="inline-flex h-[40px] w-[40px] shrink-0 items-center justify-center text-muted hover:text-fg focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2">
      <Show when={computed(() => preference.value === "light")}>{() => <PreferenceIcon preference="light" />}</Show>
      <Show when={computed(() => preference.value === "dark")}>{() => <PreferenceIcon preference="dark" />}</Show>
      <Show when={computed(() => preference.value === "system")}>{() => <PreferenceIcon preference="system" />}</Show>
    </button>
    <Show when={open}>{() => <AppearanceDialog id={menuId} labels={translated} preference={preference} deviceMode={deviceMode} activeIndex={activeIndex} triggerRef={triggerRef} open={open} close={close} select={select} move={move} />}</Show>
  </div>;
}
ThemeToggle.displayName = "ThemeToggle";
