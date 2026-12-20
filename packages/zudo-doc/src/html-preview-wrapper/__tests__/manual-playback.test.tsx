/** @vitest-environment happy-dom */
import { describe, expect, it, vi } from "vitest";
import { flushAll, renderIsland } from "../../__tests__/helpers/zudo-react.js";
import { BEFORE_SWAP_EVENT } from "../../transitions/page-events.js";
import { HtmlPreviewWrapperInner, type HtmlPreviewWrapperProps } from "../index.js";

async function mount(overrides: Partial<HtmlPreviewWrapperProps> = {}) {
  const view = await renderIsland(HtmlPreviewWrapperInner, {
    html: "<p>Example</p>",
    loading: "manual",
    ...overrides,
  }, {
    identity: { component: "HtmlPreviewWrapperInner", build: "manual-playback" },
  });
  expect(view.diagnostics).toEqual([]);
  const button = view.root.querySelector<HTMLButtonElement>("[data-zd-html-preview-playback]")!;
  const shell = view.root.querySelector<HTMLElement>("[data-zd-html-preview-state]")!;
  const frame = () => shell.querySelector("iframe");
  const toggle = async () => {
    button.click();
    await flushAll();
  };
  return { ...view, button, shell, frame, toggle };
}

describe("manual playback in the bare hydration target", () => {
  it("keeps accessible names when overrides are blank", async () => {
    const demo = await mount({ title: "  ", labels: { run: " ", stop: "", preview: "  " } });
    try {
      expect(demo.button.textContent).toBe("Run");
      expect(demo.shell.getAttribute("aria-label")).toBe("Preview");
      await demo.toggle();
      expect(demo.button.textContent).toBe("Stop");
      expect(demo.frame()?.title).toBe("Preview");
    } finally {
      demo.dispose();
    }
  });

  it("keeps viewport and source independent before Run, after Stop and between demos", async () => {
    const demo = await mount({ height: 310, sandbox: "", fullHeight: true, preflight: false });
    const other = await mount({ showSource: false, showViewportControls: false });
    const source = demo.shell.querySelector<HTMLButtonElement>("[aria-expanded]")!;
    const mobile = demo.shell.querySelector<HTMLButtonElement>("[role=group] button")!;
    const viewport = demo.shell.querySelector<HTMLElement>(".resize-x")!;
    try {
      expect(demo.shell.dataset.zdHtmlPreviewState).toBe("idle");
      expect(demo.button.textContent).toBe("Run");
      source.click();
      mobile.click();
      window.dispatchEvent(new Event("scroll"));
      window.dispatchEvent(new Event("resize"));
      await flushAll();
      expect(viewport.style.width).toBe("320px");
      expect(source.getAttribute("aria-expanded")).toBe("true");
      expect(demo.frame()).toBeNull();
      await demo.toggle();
      const first = demo.frame()!;
      expect(demo.button.textContent).toBe("Stop");
      expect(document.activeElement).toBe(demo.button);
      expect(first.style.height).toBe("310px");
      expect(first.getAttribute("sandbox")).toBe("");
      expect(first.srcdoc).toContain("<style>html,body{height:100%}</style>");
      expect(first.srcdoc.match(/<style>/g)).toHaveLength(1);
      expect(other.frame()).toBeNull();
      first.dispatchEvent(new Event("load"));
      await flushAll();
      expect(demo.shell.dataset.zdHtmlPreviewState).toBe("running");
      await other.toggle();
      const sibling = other.frame()!;
      await demo.toggle();
      expect(document.activeElement).toBe(demo.button);
      expect(demo.button.textContent).toBe("Run");
      expect(demo.shell.dataset.zdHtmlPreviewState).toBe("stopped");
      expect(first.isConnected).toBe(false);
      expect(demo.frame()).toBeNull();
      expect(viewport.style.width).toBe("320px");
      expect(source.getAttribute("aria-expanded")).toBe("true");
      await demo.toggle();
      expect(demo.frame()).not.toBe(first);
      expect(demo.shell.querySelectorAll("iframe")).toHaveLength(1);
      expect(other.frame()).toBe(sibling);
      expect(sibling.isConnected).toBe(true);
      expect(demo.diagnostics).toEqual([]);
      expect(other.diagnostics).toEqual([]);
    } finally {
      demo.dispose();
      other.dispose();
    }
  });

  it("builds a fresh trusted document only on Run, even when source starts open", async () => {
    const demo = await mount({
      globalConfig: {
        css: "p { margin: 0; }",
        head: '<meta name="sample">',
        js: "/* global */",
      },
      css: "p { color: blue; }",
      js: "/* local */",
      lang: "ja",
      defaultOpen: true,
      labels: { run: "実行", stop: "停止", preview: "プレビュー" },
    });
    try {
      expect(demo.frame()).toBeNull();
      expect(demo.button.textContent).toBe("実行");
      expect(demo.shell.textContent).toContain("/* local */");
      expect(demo.shell.textContent).not.toContain("/* global */");
      await demo.toggle();
      const frame = demo.frame()!;
      expect(demo.button.textContent).toBe("停止");
      expect(frame.title).toBe("プレビュー");
      expect(frame.srcdoc).toContain('<html lang="ja">');
      expect(frame.srcdoc).toContain('<meta name="sample">');
      expect(frame.srcdoc).toContain("p { margin: 0; }\np { color: blue; }");
      expect(frame.srcdoc).toContain("/* global */\n/* local */");
      expect(frame.getAttribute("sandbox")).toBe("allow-scripts allow-same-origin");
      expect(demo.diagnostics).toEqual([]);
    } finally {
      demo.dispose();
    }
  });

  it("can stop a pending frame and ignore its late load event", async () => {
    const demo = await mount({ height: 270 });
    try {
      // Hold the frame detached to control when its load event occurs.
      const append = vi.spyOn(HTMLDivElement.prototype, "append").mockImplementationOnce(() => {});
      let pending: HTMLIFrameElement;
      try {
        await demo.toggle();
        pending = append.mock.calls[0]![0] as HTMLIFrameElement;
        expect(pending.tagName).toBe("IFRAME");
        expect(demo.shell.dataset.zdHtmlPreviewState).toBe("loading");
        expect(demo.button.textContent).toBe("Stop");
        expect(demo.shell.querySelector("[role=status]")?.textContent).toBe("Loading…");
      } finally {
        append.mockRestore();
      }
      await demo.toggle();
      pending.dispatchEvent(new Event("load"));
      await flushAll();
      expect(demo.shell.dataset.zdHtmlPreviewState).toBe("stopped");
      expect(demo.frame()).toBeNull();
      await demo.toggle();
      expect(demo.frame()).not.toBe(pending);
      expect(demo.shell.querySelectorAll("iframe")).toHaveLength(1);
    } finally {
      demo.dispose();
    }
  });

  it("disconnects observers, removes frame listeners and resets on Stop, page exit and disposal", async () => {
    const disconnect = vi.fn();
    class Observer {
      observe() {}
      disconnect = disconnect;
    }
    const body = document.createElement("body");
    Object.defineProperty(body, "scrollHeight", { value: 320 });
    const demo = await mount();
    try {
      for (const action of ["stop", "swap", "pagehide", "dispose"]) {
        await demo.toggle();
        const frame = demo.frame()!;
        expect(frame.style.height).toBe("200px");
        Object.defineProperties(frame, {
          contentDocument: { value: { body, documentElement: body } },
          contentWindow: { value: { ResizeObserver: Observer } },
        });
        frame.dispatchEvent(new Event("load"));
        await flushAll();
        expect(frame.style.height).toBe("336px");
        const remove = vi.spyOn(frame, "removeEventListener");
        disconnect.mockClear();
        if (action === "stop") await demo.toggle();
        if (action === "swap") document.dispatchEvent(new Event(BEFORE_SWAP_EVENT));
        if (action === "pagehide") window.dispatchEvent(new Event("pagehide"));
        if (action === "dispose") demo.handle?.dispose();
        await flushAll();
        expect(frame.isConnected).toBe(false);
        expect(remove).toHaveBeenCalledWith("load", expect.any(Function));
        expect(disconnect).toHaveBeenCalledOnce();
        if (action !== "dispose") {
          expect(demo.shell.dataset.zdHtmlPreviewState).toBe(action === "stop" ? "stopped" : "idle");
        }
      }
      expect(demo.diagnostics).toEqual([]);
    } finally {
      demo.dispose();
    }
  });
});
