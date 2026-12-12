import type { ReadonlySignal } from "@takazudo/zfb/zudo-react";
import type { ThemePackOrderEntry } from "./switcher-state.js";

// The pack registry and gallery belong to the body-end island. Ask for its
// live controls only while a dialog is mounted, in either hydration order.
export interface PackControls {
  entry: ReadonlySignal<ThemePackOrderEntry | null>;
  canCycle: boolean;
  cycle: (step: 1 | -1) => void;
  browse: (trigger: HTMLElement) => void;
}

const request = "zd-appearance-request";
const changed = "zd-appearance-changed";

export function providePackControls(controls: PackControls) {
  const provide = (event: Event) => {
    (event as CustomEvent<(controls: PackControls) => void>).detail(controls);
  };
  document.addEventListener(request, provide);
  document.dispatchEvent(new Event(changed));
  return () => {
    document.removeEventListener(request, provide);
    document.dispatchEvent(new Event(changed));
  };
}

export function connectPackControls(receive: (controls: PackControls | null) => void) {
  const refresh = () => {
    let available: PackControls | null = null;
    document.dispatchEvent(new CustomEvent(request, {
      detail: (controls: PackControls) => { available = controls; },
    }));
    receive(available);
  };
  document.addEventListener(changed, refresh);
  refresh();
  return () => document.removeEventListener(changed, refresh);
}
