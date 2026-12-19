/** @vitest-environment happy-dom */
/** @jsxRuntime automatic */
import { describe, expect, it } from "vitest";
import { renderSsr } from "../../__tests__/helpers/zudo-react.js";
import { DocLayout } from "../doc-layout.js";

function classesOf(el: Element | null | undefined): string[] {
  return (el?.getAttribute("class") ?? "").split(/\s+/).filter(Boolean);
}

function render(props: { hideSidebar?: boolean } = {}) {
  const html = renderSsr(
    <DocLayout
      title="Viewport footer"
      header={<header>Header</header>}
      sidebar={<nav>Sidebar</nav>}
      hideSidebar={props.hideSidebar}
      main={<p>Body</p>}
      footer={<footer data-footer>Footer</footer>}
    />,
  );
  const doc = new DOMParser().parseFromString(html, "text/html");
  const wrapper = doc.querySelector(".zd-sidebar-content-wrapper");
  return { doc, wrapper, contentRow: wrapper?.firstElementChild };
}

describe("DocLayout viewport-aware footer shell (zudolab/zudo-doc#4955)", () => {
  it("makes the body a viewport-tall flex column", () => {
    const body = classesOf(render().doc.body);
    expect(body).toEqual(expect.arrayContaining(["flex", "flex-col", "min-h-dvh"]));
    expect(body).not.toContain("min-h-screen");
  });

  it.each([false, true])("grows the content region instead of reserving a viewport-tall row (hideSidebar=%s)", (hideSidebar) => {
    const { wrapper, contentRow } = render({ hideSidebar });
    expect(classesOf(wrapper)).toEqual(expect.arrayContaining(["flex", "flex-col", "grow"]));
    expect(classesOf(contentRow)).toEqual(expect.arrayContaining(["flex", "grow", "justify-center"]));
    expect(contentRow?.querySelector("main")).not.toBeNull();
    expect(classesOf(contentRow).some((c) => c.startsWith("min-h-"))).toBe(false);
  });

  it("keeps the footer an intrinsic sibling after the growing content row", () => {
    const { wrapper, contentRow } = render();
    const footer = contentRow?.nextElementSibling;
    expect(footer?.tagName).toBe("FOOTER");
    expect(footer?.parentElement).toBe(wrapper);
    expect(classesOf(footer).some((c) => c === "grow" || c.startsWith("flex-1") || c.startsWith("fixed"))).toBe(false);
  });

  it("sizes no in-flow layout box from 100vh", () => {
    const { doc } = render({ hideSidebar: true });
    const viewportSized = [...doc.body.querySelectorAll("[class]")].filter((el) =>
      classesOf(el).some((c) => c.includes("100vh") || c === "min-h-screen" || c === "h-screen"),
    );
    expect(viewportSized).toEqual([]);
  });
});
