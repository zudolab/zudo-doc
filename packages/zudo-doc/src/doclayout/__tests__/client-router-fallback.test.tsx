/** @vitest-environment happy-dom */
/** @jsxRuntime automatic */
import type { ClientRouterProps } from "@takazudo/zfb-runtime";
import { describe, expect, expectTypeOf, it } from "vitest";
import { renderSsr } from "../../__tests__/helpers/zudo-react.js";
import { DocLayout, type DocLayoutProps, DocLayoutWithDefaults } from "../index.js";

describe("DocLayout client router fallback", () => {
  it("keeps the runtime default when omitted", () => {
    expectTypeOf<DocLayoutProps["clientRouterFallback"]>().toEqualTypeOf<ClientRouterProps["fallback"]>();
    const html = renderSsr(<DocLayout title="Docs" header={<header />} main={<p />} />);
    expect(html).toContain('name="zfb-view-transitions-fallback" content="animate"');
  });

  it.each(["animate", "swap", "none"] as const)("passes %s to the single router before host head content", (fallback) => {
    const html = renderSsr(
      <DocLayoutWithDefaults
        title="Docs"
        clientRouterFallback={fallback}
        headerOverride={<header />}
        sidebarOverride={false}
        head={<meta name="host" content="host" />}
      >
        <p>Body</p>
      </DocLayoutWithDefaults>,
    );
    const doc = new DOMParser().parseFromString(html, "text/html");
    const metadata = Array.from(doc.querySelectorAll('meta[name^="zfb-"], meta[name="host"]'));
    expect(metadata.map((tag) => [tag.getAttribute("name"), tag.getAttribute("content")])).toEqual([
      ["zfb-view-transitions-enabled", "true"],
      ["zfb-view-transitions-fallback", fallback],
      ["zfb-preserve-html-attrs", "data-sidebar-hidden data-theme data-theme-pack style data-toc-hidden data-asset-details-hidden"],
      ["host", "host"],
    ]);
    expect(html.match(/document\.__zdChromeTransitionPolicy=true/g)).toHaveLength(1);
    expect(html.indexOf("document.__zdChromeTransitionPolicy")).toBeGreaterThan(html.indexOf('name="host"'));
  });

  it("keeps metadata, announcer and bootstrap absent when disabled", () => {
    const html = renderSsr(
      <DocLayout title="Docs" header={<header />} main={<p />} enableClientRouter={false} clientRouterFallback="swap" />,
    );
    expect(html).not.toMatch(/zfb-view-transitions|zfb-preserve-html-attrs|route-announcer|__zdChromeTransitionPolicy/);
  });

  it.each([true, false])("rejects invalid direct props with enableClientRouter=%s", (enabled) => {
    const props: DocLayoutProps = {
      title: "Docs",
      header: <header />,
      main: <p />,
      enableClientRouter: enabled,
      // @ts-expect-error Simulate an untyped layout consumer.
      clientRouterFallback: "custom",
    };
    expect(() => renderSsr(<DocLayout {...props} />)).toThrow(/clientRouterFallback/);
  });
});
