/** @jsxRuntime automatic */
import { expect, it } from "vitest";
import { Window } from "happy-dom";
import { renderSsr } from "../../__tests__/helpers/zudo-react.js";
import { makeFakeChromeContext } from "../../__tests__/fixtures/fake-chrome-context.js";
import { SearchWidget } from "../../search-widget/index.js";
import { defineChromeBindings, type SearchWidgetSlotProps } from "../../chrome-bindings.js";
import "./island-metadata.js";
import { createHeaderWithDefaults } from "../index.js";

it("passes search filters and locale prefixes through the host widget wrapper", () => {
  const Header = createHeaderWithDefaults(makeFakeChromeContext({
    settings: { headerRightItems: [{ type: "component", component: "search" }] },
    overrides: {
      locales: ["en", "ja", "fr"],
      t: (key, locale) => locale + "." + key,
      hostBindings: defineChromeBindings({ SearchWidget: (props: SearchWidgetSlotProps) => <SearchWidget {...props} base="/manual/" /> }),
    },
  }));
  const host = new Window().document.createElement("div");
  host.innerHTML = renderSsr(<Header lang="fr" currentPath="/fr/docs/" />);
  expect(host.querySelector("site-search")?.getAttribute("data-search-locales")).toBe("ja fr");
  expect(host.querySelector('[data-search-category="docs"]')?.textContent).toBe("fr.search.docs");
  expect(host.querySelector("[data-search-guide]")?.textContent).toContain("fr.search.navigate");
});
