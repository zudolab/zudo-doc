/** @jsxRuntime automatic */
import {
  computed,
  getScope,
  signal,
  Show,
  type Child,
  type Ref,
} from "@takazudo/zfb/zudo-react";
import { HighlightedCode } from "./highlighted-code.js";
import { createPreviewAutoHeightController } from "./preview-auto-height.js";
import { BEFORE_SWAP_EVENT } from "../transitions/page-events.js";

export interface CodeBlockData {
  language: string;
  title: string;
  code: string;
}

/**
 * Localized strings rendered by the HTML preview controls.
 *
 * Each public layer accepts a partial bag and resolves missing values against
 * the English defaults before rendering or forwarding the preview.
 */
export interface HtmlPreviewLabels {
  mobile: string;
  tablet: string;
  full: string;
  viewportSize: string;
  showCode: string;
  hideCode: string;
  preview: string;
  run?: string;
  stop?: string;
  loading?: string;
  ready?: string;
  stopped?: string;
}

export interface PreviewBaseProps {
  title?: string;
  height?: number;
  srcdoc: string;
  sandbox?: string;
  syncDelay: number;
  codeBlocks: CodeBlockData[];
  defaultOpen?: boolean;
  labels?: Partial<HtmlPreviewLabels>;
  showSource?: boolean;
  showViewportControls?: boolean;
  /** Internal opt-out for documents whose height derives from the iframe. */
  autoHeight?: boolean;
}

type Viewport = { label: string; width: string };

const DEFAULT_LABELS: Required<HtmlPreviewLabels> = {
  mobile: "Mobile",
  tablet: "Tablet",
  full: "Full",
  viewportSize: "Viewport size",
  showCode: "Show code",
  hideCode: "Hide code",
  preview: "Preview",
  run: "Run",
  stop: "Stop",
  loading: "Loading…",
  ready: "Ready to run",
  stopped: "Stopped",
};

function resolveLabels(
  labels?: Partial<HtmlPreviewLabels>,
): Required<HtmlPreviewLabels> {
  return {
    mobile: labels?.mobile ?? DEFAULT_LABELS.mobile,
    tablet: labels?.tablet ?? DEFAULT_LABELS.tablet,
    full: labels?.full ?? DEFAULT_LABELS.full,
    viewportSize: labels?.viewportSize ?? DEFAULT_LABELS.viewportSize,
    showCode: labels?.showCode ?? DEFAULT_LABELS.showCode,
    hideCode: labels?.hideCode ?? DEFAULT_LABELS.hideCode,
    preview: labels?.preview?.trim() ? labels.preview : DEFAULT_LABELS.preview,
    run: labels?.run?.trim() ? labels.run : DEFAULT_LABELS.run,
    stop: labels?.stop?.trim() ? labels.stop : DEFAULT_LABELS.stop,
    loading: labels?.loading?.trim() ? labels.loading : DEFAULT_LABELS.loading,
    ready: labels?.ready?.trim() ? labels.ready : DEFAULT_LABELS.ready,
    stopped: labels?.stopped?.trim() ? labels.stopped : DEFAULT_LABELS.stopped,
  };
}

function buildViewports(labels: HtmlPreviewLabels): Viewport[] {
  return [
    { label: labels.mobile, width: "320px" },
    { label: labels.tablet, width: "768px" },
    { label: labels.full, width: "100%" },
  ];
}

const DEFAULT_VIEWPORTS: Viewport[] = buildViewports(DEFAULT_LABELS);

/**
 * Interactive preview base: iframe viewport switcher + collapsible code
 * section.
 *
 * The native iframe is rendered during SSR and hydrated by zudo-react.
 */
export function PreviewBase(props: PreviewBaseProps): Child {
  return PreviewContent(props);
}

const frameClass = "block w-full border-none bg-[#fff] rounded zd-preview-shadow";
type PlaybackState = "idle" | "loading" | "running" | "stopped";

/** A factory stays inside this island and is only called by the Run button. */
export function PreviewContent({
  title,
  height,
  srcdoc,
  sandbox,
  syncDelay,
  codeBlocks,
  defaultOpen,
  labels,
  showSource,
  showViewportControls,
  autoHeight,
}: Omit<PreviewBaseProps, "srcdoc"> & { srcdoc: string | (() => string) }): Child {
  const resolvedLabels = resolveLabels(labels);
  const sourceVisible = showSource ?? true;
  const viewportControlsVisible = showViewportControls ?? true;
  const viewports = viewportControlsVisible
    ? buildViewports(resolvedLabels)
    : DEFAULT_VIEWPORTS;
  const scope = getScope();
  const activeViewport = signal(2); // default: Full
  const codeOpen = signal(sourceVisible && (defaultOpen ?? false));
  const manual = typeof srcdoc === "function";
  const previewTitle = manual && !title?.trim() ? resolvedLabels.preview : title;
  const initialHeight = manual && height != null && height <= 0 ? 200 : (height ?? 200);
  const iframeHeight = signal(initialHeight);
  const iframeRef: Ref<HTMLIFrameElement> = { current: null };
  const autoHeightEnabled = (autoHeight ?? true) && height == null;
  let controller: ReturnType<typeof createPreviewAutoHeightController> | null = null;

  const playback = signal<PlaybackState>("idle");
  const active = computed(() => playback.value === "loading" || playback.value === "running");
  const playbackButton: Ref<HTMLButtonElement> = { current: null };
  const frameHost: Ref<HTMLDivElement> = { current: null };
  let releaseFrame: (() => void) | undefined;

  function bindFrame(frame: HTMLIFrameElement) {
    if (autoHeightEnabled) {
      controller = createPreviewAutoHeightController({
        iframe: frame,
        syncDelay,
        getCurrentHeight: () => iframeHeight.value,
        setHeight: (nextHeight) => {
          iframeHeight.value = nextHeight;
          if (manual) frame.style.height = `${nextHeight}px`;
        },
      });
    }
    const onLoad = () => {
      if (manual) playback.value = "running";
      controller?.handleLoad();
    };
    frame.addEventListener("load", onLoad);
    if (!manual) {
      // SSR frames can finish loading before hydration. A new manual
      // frame must wait for its actual document, even for opaque origins.
      try {
        if (frame.contentDocument?.readyState === "complete") onLoad();
      } catch {
        // Opaque documents may still emit a later load.
      }
    }
    return () => {
      frame.removeEventListener("load", onLoad);
      controller?.destroy();
      controller = null;
      if (manual) frame.remove();
    };
  }

  function stop(next: "idle" | "stopped") {
    releaseFrame?.();
    releaseFrame = undefined;
    iframeHeight.value = initialHeight;
    playback.value = next;
  }

  function togglePlayback() {
    const host = frameHost.current;
    if (!host || !manual) return;
    if (releaseFrame) {
      stop("stopped");
    } else {
      // Configure the detached element first. In particular, sandbox=""
      // must be present before the document can load.
      const frame = host.ownerDocument.createElement("iframe");
      frame.className = frameClass;
      frame.title = previewTitle ?? resolvedLabels.preview;
      frame.style.height = `${initialHeight}px`;
      if (sandbox !== undefined) frame.setAttribute("sandbox", sandbox);
      frame.srcdoc = srcdoc();
      playback.value = "loading";
      releaseFrame = bindFrame(frame);
      host.append(frame);
    }
    playbackButton.current?.focus({ preventScroll: true });
  }

  scope.onActivate(() => {
    if (!manual) {
      const frame = iframeRef.current;
      if (frame && autoHeightEnabled) return bindFrame(frame);
      return;
    }
    const reset = () => {
      stop("idle");
      codeOpen.value = sourceVisible && (defaultOpen ?? false);
      activeViewport.value = 2;
    };
    document.addEventListener(BEFORE_SWAP_EVENT, reset);
    window.addEventListener("pagehide", reset);
    return () => {
      document.removeEventListener(BEFORE_SWAP_EVENT, reset);
      window.removeEventListener("pagehide", reset);
      releaseFrame?.();
    };
  });

  scope.effect(() => {
    activeViewport.value;
    if (autoHeightEnabled) controller?.schedule();
  });

  const containerWidth = computed(() =>
    viewportControlsVisible ? viewports[activeViewport.value]?.width ?? "100%" : "100%",
  );

  return (
    <div
      class="border border-muted rounded-lg overflow-hidden my-vsp-md"
      {...(manual ? {
        "data-zd-html-preview-state": playback,
        role: "region",
        "aria-label": previewTitle,
      } : {})}
    >
      {/* Title bar with viewport buttons */}
      {(manual || viewportControlsVisible || title) && (
        <div class="flex items-center justify-between px-hsp-md py-hsp-sm bg-surface border-b border-muted gap-hsp-sm flex-wrap">
          {previewTitle && (
            <span class={manual
              ? "min-w-0 break-words text-caption font-semibold text-fg"
              : "text-caption font-semibold text-fg"
            }>{previewTitle}</span>
          )}
          {manual && (
            <button
              ref={playbackButton}
              type="button"
              data-zd-html-preview-playback
              class="min-h-[44px] min-w-[44px] px-hsp-md py-hsp-2xs text-caption font-semibold border rounded-full cursor-pointer leading-snug bg-fg text-bg border-fg hover:bg-accent-hover hover:border-accent-hover focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2"
              on:click={togglePlayback}
            >
              {computed(() => active.value ? resolvedLabels.stop : resolvedLabels.run)}
            </button>
          )}
          {viewportControlsVisible && (
            <div
              class={manual ? "flex flex-wrap gap-hsp-2xs" : "flex gap-hsp-2xs"}
              role="group"
              aria-label={resolvedLabels.viewportSize}
            >
              {viewports.map((vp, i) => (
                <button
                  type="button"
                  class={computed(() => `min-h-[44px] min-w-[44px] px-hsp-sm py-hsp-2xs text-caption border rounded-full cursor-pointer transition-[background,color,border-color] duration-150 leading-snug ${
                    i === activeViewport.value
                      ? "bg-accent text-bg border-accent hover:bg-accent-hover hover:border-accent-hover"
                      : "bg-transparent text-muted border-muted hover:text-fg hover:bg-[color-mix(in_srgb,var(--color-surface)_80%,var(--color-fg)_20%)]"
                  }`)}
                  aria-pressed={computed(() => i === activeViewport.value)}
                  on:click={() => { activeViewport.value = i; }}
                >
                  {vp.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Preview area */}
      <div class="bg-surface p-hsp-lg">
        <div
          class="resize-x overflow-auto max-w-full mx-auto"
          style={computed(() => ({ width: containerWidth.value }))}
        >
          {manual ? (
            <div class="relative" style={computed(() => ({ height: `${iframeHeight.value}px` }))}>
              <div ref={frameHost} />
              <div
                role="status"
                class={computed(() => playback.value === "running"
                  ? "hidden"
                  : "absolute inset-0 grid place-items-center rounded border border-muted bg-bg text-caption text-muted"
                )}
              >
                {computed(() => {
                  switch (playback.value) {
                    case "idle": return resolvedLabels.ready;
                    case "loading": return resolvedLabels.loading;
                    case "stopped": return resolvedLabels.stopped;
                    case "running": return "";
                  }
                })}
              </div>
            </div>
          ) : (
            <iframe
              ref={iframeRef}
              class={frameClass}
              title={title ?? resolvedLabels.preview}
              {...(sandbox !== undefined ? { sandbox } : {})}
              srcdoc={srcdoc}
              style={computed(() => ({ height: `${iframeHeight.value}px` }))}
            />
          )}
        </div>
      </div>

      {/* Code section */}
      {sourceVisible && (
        <div class="border-t border-muted">
          <button
            type="button"
            class="flex min-h-[44px] min-w-[44px] items-center w-full px-hsp-md py-hsp-sm text-caption font-medium text-muted bg-surface border-none cursor-pointer gap-hsp-xs hover:text-fg hover:bg-[color-mix(in_srgb,var(--color-surface)_80%,var(--color-fg)_20%)]"
            on:click={() => { codeOpen.value = !codeOpen.value; }}
            aria-expanded={codeOpen}
          >
            <span
              class={computed(() => `text-caption transition-transform duration-200 ${codeOpen.value ? "rotate-90" : ""}`)}
              aria-hidden="true"
            >
              &#9654;
            </span>
            {computed(() => codeOpen.value ? resolvedLabels.hideCode : resolvedLabels.showCode)}
          </button>
          <Show when={codeOpen}>
            {() => <div>
              {codeBlocks.map((block, idx) => (
                <div
                  class={`overflow-x-auto ${idx > 0 ? "border-t border-muted" : ""}`}
                >
                  <span class="block px-hsp-md py-hsp-xs text-caption font-semibold text-muted bg-surface border-b border-muted uppercase tracking-wider">
                    {block.title}
                  </span>
                  <HighlightedCode code={block.code} language={block.language} />
                </div>
              ))}
            </div>}
          </Show>
        </div>
      )}
    </div>
  );
}
