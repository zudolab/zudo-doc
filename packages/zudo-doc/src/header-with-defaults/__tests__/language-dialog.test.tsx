/** @jsxRuntime automatic */
import { describe, expect, it } from "vitest";
import { Window } from "happy-dom";
import { renderSsr } from "../../__tests__/helpers/zudo-react.js";
import { makeFakeChromeContext } from "../../__tests__/fixtures/fake-chrome-context.js";
import "./island-metadata.js";
import { createHeaderWithDefaults } from "../index.js";

describe("HeaderWithDefaults language dialog", () => {
  it("shares native labels with the drawer and changes persistence when translations disappear", () => {
    const links = [
      { code: "en", label: "EN", active: true, href: "/docs/" },
      { code: "ja", label: "JA", active: false, href: "/ja/docs/" },
      { code: "fr", label: "Français personnalisé", active: false, href: "/fr/docs/" },
    ];
    const Header = createHeaderWithDefaults(makeFakeChromeContext({
      settings: {
        locales: { ja: {}, fr: {} },
        headerRightItems: [{ type: "component", component: "language-switcher" }],
      },
      overrides: {
        locales: links.map(({ code }) => code),
        buildLocaleLinks: (path) => path === "/docs/only/" ? links.slice(0, 1) : links,
      },
    }));
    const host = new Window().document.createElement("div");
    host.innerHTML = renderSsr(<Header lang="en" currentPath="/docs/" />);
    const dialogs = host.querySelectorAll("dialog[data-language-menu]");
    expect(dialogs).toHaveLength(2);
    expect(dialogs[0]?.id).not.toEqual(dialogs[1]?.id);
    for (const dialog of dialogs) {
      expect([...dialog.querySelectorAll("[lang]")].map((row) => row.textContent))
        .toEqual(["English", "日本語", "Français personnalisé"]);
    }
    const key = host.querySelector("header")?.getAttribute("data-zfb-transition-persist");
    expect(key).toBe("header-en");
    host.innerHTML = renderSsr(<Header lang="en" currentPath="/docs/only/" />);
    expect(host.querySelector("[data-language-toggle]")).toBeNull();
    expect(host.querySelector("header")?.getAttribute("data-zfb-transition-persist")).not.toBe(key);
  });
});
