import {
  afterEach,
  beforeEach,
  describe,
  expect,
  expectTypeOf,
  it,
  vi,
} from "vitest";
import type { PanelConfig } from "@takazudo/zdtp";
import { READABLE_STATE_KEY_SUFFIXES } from "@takazudo/zdtp/constants";

const zdtp = vi.hoisted(() => ({
  /**
   * Times the mock module factory evaluated — the unit-observable stand-in
   * for "the dynamic `import("@takazudo/zdtp")` actually ran" (acceptance
   * criterion 4: zdtp — and therefore its window globals — must not exist
   * until the first toggle or probe hit).
   */
  evaluations: 0,
  /** When true, the next factory evaluation throws → `import()` rejects. */
  failNextImport: false,
  configurePanel: vi.fn(),
  configurePanelIfActive: vi.fn(),
  reapplyPersistedOverrides: vi.fn(),
  setLifecycleAdapter: vi.fn(),
  showDesignTokenPanel: vi.fn(),
}));

// The mock intercepts the island's DYNAMIC
// `import("@takazudo/zudo-doc/zdtp-loader-gate")`. With bundling on, the
// zdtp-loader plugin swaps that specifier for the real zdtp re-export; the
// controller itself carries no top-level value import of zdtp. The factory
// counts evaluations and can simulate a rejected chunk load. It is armed via
// `vi.doMock` in beforeEach — NOT a hoisted `vi.mock` — because a hoisted
// mock's module is cached in the mock registry after its first evaluation
// (and `vi.resetModules` does not clear that registry), which would freeze
// `evaluations` / `failNextImport` after the first test. `vi.doMock` re-arms
// the factory for the NEXT dynamic import, giving each test a fresh
// evaluation to observe.
const zdtpFactory = () => {
  if (zdtp.failNextImport) {
    zdtp.failNextImport = false;
    throw new Error("simulated chunk load failure");
  }
  zdtp.evaluations += 1;
  return zdtp;
};

import {
  bootstrapDesignTokenPanel,
  withPackScopedStoragePrefix,
  type PanelConfigBuilder,
} from "../design-token-panel-bootstrap.js";

// Named-deadline headroom for the 39 `vi.waitFor()` calls below (#3465,
// #3452 Wave 1 diagnosis): kept strictly inside the package testTimeout
// (30_000, vitest.config.ts) so on expiry `vi.waitFor` rethrows the last
// failing `expect(...)` — naming the exact awaited condition instead of a
// blunt anonymous test timeout.
const WAIT_FOR_OPTS = { timeout: 10_000, interval: 50 } as const;

beforeEach(() => {
  vi.doMock("@takazudo/zudo-doc/zdtp-loader-gate", zdtpFactory);
  zdtp.evaluations = 0;
  zdtp.failNextImport = false;
  zdtp.configurePanelIfActive.mockImplementation(
    (signal: AbortSignal | undefined, config: PanelConfig) => {
      if (signal?.aborted) return null;
      return zdtp.configurePanel(config);
    },
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function installBrowser(
  mode: "light" | "dark" = "light",
  pack: string = "classic",
) {
  let currentMode = mode;
  let currentPack = pack;
  const windowTarget = new EventTarget() as EventTarget & {
    __zdtpReadyClicks?: () => void;
    zdtp?: unknown;
    __zudoDesignTokenPanelLifecycle?: unknown;
    __zudoDesignTokenPanelInstanceBindings?: unknown;
  };
  const readyClicks = vi.fn();
  windowTarget.__zdtpReadyClicks = readyClicks;

  const styleValues = new Map<string, string>();
  const removeProperty = vi.fn((name: string) => {
    const previous = styleValues.get(name) ?? "";
    styleValues.delete(name);
    return previous;
  });
  const setProperty = vi.fn((name: string, value: string) => {
    styleValues.set(name, value);
  });
  const getPropertyValue = vi.fn((name: string) => styleValues.get(name) ?? "");
  const documentTarget = new EventTarget() as EventTarget & {
    documentElement: {
      getAttribute: (name: string) => string | null;
      style: {
        removeProperty: (name: string) => string;
        setProperty: (name: string, value: string) => void;
        getPropertyValue: (name: string) => string;
      };
    };
  };
  documentTarget.documentElement = {
    getAttribute: (name) =>
      name === "data-theme"
        ? currentMode
        : name === "data-theme-pack"
          ? currentPack
          : null,
    style: { removeProperty, setProperty, getPropertyValue },
  };

  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    // The persisted-state probe iterates keys via length/key(i).
    key: (index: number) => [...values.keys()][index] ?? null,
    get length() {
      return values.size;
    },
  };

  vi.stubGlobal("window", windowTarget);
  vi.stubGlobal("document", documentTarget);
  vi.stubGlobal("localStorage", storage);

  return {
    windowTarget,
    readyClicks,
    storage,
    values,
    removeProperty,
    styleValues,
    setProperty,
    getPropertyValue,
    setMode(nextMode: "light" | "dark") {
      currentMode = nextMode;
    },
    setPack(nextPack: string) {
      currentPack = nextPack;
    },
  };
}

function dispatchToggle(target: EventTarget): void {
  target.dispatchEvent(new Event("toggle-design-token-panel"));
}

/** Dispatch on an arbitrary toggle channel (custom / derived / shared). */
function dispatchOn(target: EventTarget, channel: string): void {
  target.dispatchEvent(new Event(channel));
}

/**
 * Flush the interim-listener → dynamic-import → configure promise chain
 * (REAL timers only). Used where nothing is expected to happen — positive
 * paths await `vi.waitFor` on a concrete assertion instead.
 */
async function settle(): Promise<void> {
  for (let i = 0; i < 20; i++) {
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
  }
}

/** Bootstrap + activate via a toggle, resolving once configure has run. */
async function activateViaToggle(
  browser: ReturnType<typeof installBrowser>,
  builder: PanelConfigBuilder,
): Promise<void> {
  bootstrapDesignTokenPanel(builder);
  dispatchToggle(browser.windowTarget);
  await vi.waitFor(() => expect(zdtp.configurePanel).toHaveBeenCalled(), WAIT_FOR_OPTS);
}

describe("bootstrapDesignTokenPanel — lazy zdtp load", () => {
  it("accepts only the current mode-scoped PanelConfigBuilder call shape", () => {
    expectTypeOf(bootstrapDesignTokenPanel)
      .parameter(0)
      .toEqualTypeOf<PanelConfigBuilder>();
  });

  it("is inert during SSR", () => {
    const builder = vi.fn<PanelConfigBuilder>();
    bootstrapDesignTokenPanel(builder);
    expect(builder).not.toHaveBeenCalled();
    expect(zdtp.configurePanel).not.toHaveBeenCalled();
    expect(zdtp.evaluations).toBe(0);
  });

  it("does not import or configure zdtp at mount with clean storage (criterion 4)", async () => {
    const browser = installBrowser("dark");
    const config = { storagePrefix: "test-panel" } as unknown as PanelConfig;
    const builder = vi.fn<PanelConfigBuilder>(() => config);

    bootstrapDesignTokenPanel(builder);
    await settle();

    // The click queue is drained and the probe computed its prefix from the
    // builder — but zdtp itself was never imported, so none of its window
    // globals can exist yet.
    expect(browser.readyClicks).toHaveBeenCalledOnce();
    expect(builder).toHaveBeenCalledExactlyOnceWith("dark");
    expect(zdtp.evaluations).toBe(0);
    expect(zdtp.configurePanel).not.toHaveBeenCalled();
    expect(zdtp.setLifecycleAdapter).not.toHaveBeenCalled();
    expect(browser.windowTarget.zdtp).toBeUndefined();
    expect(browser.windowTarget.__zudoDesignTokenPanelLifecycle).toBeUndefined();
    expect(
      browser.windowTarget.__zudoDesignTokenPanelInstanceBindings,
    ).toBeUndefined();
  });

  it("first toggle imports zdtp once and runs configure → reapply → adapter, then shows", async () => {
    const browser = installBrowser("dark");
    const config = { storagePrefix: "test-panel" } as unknown as PanelConfig;
    const builder = vi.fn<PanelConfigBuilder>(() => config);
    zdtp.configurePanel.mockReturnValue({
      instanceId: "test-panel",
      destroy: vi.fn(),
    });

    bootstrapDesignTokenPanel(builder);
    dispatchToggle(browser.windowTarget);
    await vi.waitFor(
      () => expect(zdtp.showDesignTokenPanel).toHaveBeenCalledOnce(),
      WAIT_FOR_OPTS,
    );

    expect(zdtp.evaluations).toBe(1);
    // Builder ran twice: once for the probe prefix at mount, once for the
    // configure body (which re-reads mode live).
    expect(builder.mock.calls.map(([mode]) => mode)).toEqual(["dark", "dark"]);
    expect(zdtp.configurePanel).toHaveBeenCalledExactlyOnceWith(config);
    expect(zdtp.reapplyPersistedOverrides).toHaveBeenCalledOnce();
    expect(zdtp.setLifecycleAdapter).toHaveBeenCalledOnce();
    // Spec order: configurePanel → reapplyPersistedOverrides →
    // setLifecycleAdapter → show (net intent).
    const order = [
      zdtp.configurePanel,
      zdtp.reapplyPersistedOverrides,
      zdtp.setLifecycleAdapter,
      zdtp.showDesignTokenPanel,
    ].map((fn) => fn.mock.invocationCallOrder[0]!);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("configure reads the mode live at configure time, not the mount-time mode", async () => {
    const browser = installBrowser("light");
    const builder = vi.fn<PanelConfigBuilder>(
      (mode) => ({ storagePrefix: `test-panel-${mode}` }) as unknown as PanelConfig,
    );
    zdtp.configurePanel.mockReturnValue({
      instanceId: "test-panel-dark",
      destroy: vi.fn(),
    });

    bootstrapDesignTokenPanel(builder);
    browser.setMode("dark");
    dispatchToggle(browser.windowTarget);
    await vi.waitFor(() => expect(zdtp.configurePanel).toHaveBeenCalled(), WAIT_FOR_OPTS);

    expect(builder).toHaveBeenLastCalledWith("dark");
    expect(zdtp.configurePanel).toHaveBeenCalledWith(
      expect.objectContaining({ storagePrefix: "test-panel-dark" }),
    );
  });

  it("a queued pre-hydration click re-dispatched by the shim drain starts the lazy load", async () => {
    const browser = installBrowser();
    const builder = vi.fn<PanelConfigBuilder>(
      () => ({ storagePrefix: "test-panel" }) as unknown as PanelConfig,
    );
    zdtp.configurePanel.mockReturnValue({
      instanceId: "test-panel",
      destroy: vi.fn(),
    });
    // Mimic the real SSR shim: the drain re-dispatches the captured click
    // synchronously. The interim listener must already be registered (i.e.
    // registration happens BEFORE the drain) for this to count.
    browser.windowTarget.__zdtpReadyClicks = () =>
      dispatchToggle(browser.windowTarget);

    bootstrapDesignTokenPanel(builder);
    await vi.waitFor(
      () => expect(zdtp.showDesignTokenPanel).toHaveBeenCalledOnce(),
      WAIT_FOR_OPTS,
    );

    expect(zdtp.configurePanel).toHaveBeenCalledOnce();
  });

  it("coalesces pending toggles while the import is in flight: one configure, odd intent shows once", async () => {
    const browser = installBrowser();
    const builder = vi.fn<PanelConfigBuilder>(
      () => ({ storagePrefix: "test-panel" }) as unknown as PanelConfig,
    );
    zdtp.configurePanel.mockReturnValue({
      instanceId: "test-panel",
      destroy: vi.fn(),
    });

    bootstrapDesignTokenPanel(builder);
    // Three synchronous dispatches — the import cannot have resolved between
    // them, so all three land while it is in flight.
    dispatchToggle(browser.windowTarget);
    dispatchToggle(browser.windowTarget);
    dispatchToggle(browser.windowTarget);
    await vi.waitFor(
      () => expect(zdtp.showDesignTokenPanel).toHaveBeenCalledOnce(),
      WAIT_FOR_OPTS,
    );

    expect(zdtp.evaluations).toBe(1);
    expect(zdtp.configurePanel).toHaveBeenCalledOnce();
    expect(zdtp.showDesignTokenPanel).toHaveBeenCalledOnce();
  });

  it("net-even toggle intent configures once but does not show", async () => {
    const browser = installBrowser();
    const builder = vi.fn<PanelConfigBuilder>(
      () => ({ storagePrefix: "test-panel" }) as unknown as PanelConfig,
    );
    zdtp.configurePanel.mockReturnValue({
      instanceId: "test-panel",
      destroy: vi.fn(),
    });

    bootstrapDesignTokenPanel(builder);
    dispatchToggle(browser.windowTarget);
    dispatchToggle(browser.windowTarget);
    await vi.waitFor(() => expect(zdtp.configurePanel).toHaveBeenCalledOnce(), WAIT_FOR_OPTS);
    await settle();

    expect(zdtp.showDesignTokenPanel).not.toHaveBeenCalled();
  });

  it("after configure the interim listener no-ops: a later toggle neither reconfigures nor re-shows", async () => {
    const browser = installBrowser();
    const builder = vi.fn<PanelConfigBuilder>(
      () => ({ storagePrefix: "test-panel" }) as unknown as PanelConfig,
    );
    zdtp.configurePanel.mockReturnValue({
      instanceId: "test-panel",
      destroy: vi.fn(),
    });

    await activateViaToggle(browser, builder);
    await vi.waitFor(
      () => expect(zdtp.showDesignTokenPanel).toHaveBeenCalledOnce(),
      WAIT_FOR_OPTS,
    );

    // Post-configure dispatches belong to zdtp's own module-scope listener
    // (mocked away here) — the interim listener must not double-handle them.
    dispatchToggle(browser.windowTarget);
    await settle();

    expect(zdtp.configurePanel).toHaveBeenCalledOnce();
    expect(zdtp.showDesignTokenPanel).toHaveBeenCalledOnce();
  });

  it("an import rejection resets the memo; the next toggle retries with fresh intent", async () => {
    const browser = installBrowser();
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const builder = vi.fn<PanelConfigBuilder>(
      () => ({ storagePrefix: "test-panel" }) as unknown as PanelConfig,
    );
    zdtp.configurePanel.mockReturnValue({
      instanceId: "test-panel",
      destroy: vi.fn(),
    });
    zdtp.failNextImport = true;

    bootstrapDesignTokenPanel(builder);
    dispatchToggle(browser.windowTarget);
    await vi.waitFor(() => expect(errorSpy).toHaveBeenCalledOnce(), WAIT_FOR_OPTS);

    expect(zdtp.configurePanel).not.toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalledOnce();

    // Browsers do not cache a FAILED dynamic import — the next `import()`
    // re-fetches. Vitest caches the failed evaluation, so re-arm the mock to
    // model the browser behavior for the retry.
    vi.doMock("@takazudo/zudo-doc/zdtp-loader-gate", zdtpFactory);
    dispatchToggle(browser.windowTarget);
    await vi.waitFor(
      () => expect(zdtp.showDesignTokenPanel).toHaveBeenCalledOnce(),
      WAIT_FOR_OPTS,
    );

    // The retry toggle carries fresh intent (count restarted at 1 → shown).
    expect(zdtp.configurePanel).toHaveBeenCalledOnce();
    errorSpy.mockRestore();
  });

  it("a configure-phase failure surfaces loudly and is NOT retried", async () => {
    const browser = installBrowser();
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const builder = vi.fn<PanelConfigBuilder>(
      () => ({ storagePrefix: "test-panel" }) as unknown as PanelConfig,
    );
    zdtp.configurePanel.mockImplementation(() => {
      throw new Error("bad host config");
    });

    bootstrapDesignTokenPanel(builder);
    dispatchToggle(browser.windowTarget);
    await vi.waitFor(() => expect(errorSpy).toHaveBeenCalledOnce(), WAIT_FOR_OPTS);

    expect(zdtp.configurePanel).toHaveBeenCalledOnce();
    expect(zdtp.showDesignTokenPanel).not.toHaveBeenCalled();

    // Even with a now-working configurePanel, further toggles must not retry
    // — a configure failure is a programming/config error, not transient.
    zdtp.configurePanel.mockReturnValue({
      instanceId: "test-panel",
      destroy: vi.fn(),
    });
    dispatchToggle(browser.windowTarget);
    await settle();

    expect(zdtp.configurePanel).toHaveBeenCalledOnce();
    expect(zdtp.showDesignTokenPanel).not.toHaveBeenCalled();
    expect(zdtp.setLifecycleAdapter).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});

// ---------------------------------------------------------------------------
// Persisted-state probe (#3282): saved tweaks / a previously-open panel load
// zdtp eagerly at mount so overrides do not silently revert.
// ---------------------------------------------------------------------------

/**
 * A `-state*` envelope carrying at least one override. Seeded wherever a test
 * needs the probe's state branch to FIRE: since #3314 the branch is
 * content-based, so `"{}"` no longer triggers it and would silently turn any
 * such test into a no-op assertion.
 */
const NON_EMPTY_ENVELOPE = '{"--zd-accent":"#f00"}';

describe("bootstrapDesignTokenPanel — persisted-state probe", () => {
  function makeBuilder(prefix = "test-panel") {
    return vi.fn<PanelConfigBuilder>(
      () => ({ storagePrefix: prefix }) as unknown as PanelConfig,
    );
  }

  beforeEach(() => {
    zdtp.configurePanel.mockImplementation((cfg: PanelConfig) => ({
      instanceId: cfg.storagePrefix,
      destroy: vi.fn(),
    }));
  });

  it("a seeded non-empty -state-v4 key triggers an eager configure without any toggle (and no show)", async () => {
    const browser = installBrowser();
    browser.values.set("test-panel-state-v4", NON_EMPTY_ENVELOPE);

    bootstrapDesignTokenPanel(makeBuilder());
    await vi.waitFor(() => expect(zdtp.configurePanel).toHaveBeenCalledOnce(), WAIT_FOR_OPTS);
    await settle();

    expect(zdtp.evaluations).toBe(1);
    // No toggle intent: re-opening a previously-open panel is zdtp's parked
    // post-configure hook's job, never an explicit show() from the probe.
    expect(zdtp.showDesignTokenPanel).not.toHaveBeenCalled();
    expect(zdtp.reapplyPersistedOverrides).toHaveBeenCalledOnce();
    expect(zdtp.setLifecycleAdapter).toHaveBeenCalledOnce();
  });

  it("an unversioned -state key triggers the eager configure (version-agnostic stem match)", async () => {
    const browser = installBrowser();
    browser.values.set("test-panel-state", NON_EMPTY_ENVELOPE);

    bootstrapDesignTokenPanel(makeBuilder());
    await vi.waitFor(() => expect(zdtp.configurePanel).toHaveBeenCalledOnce(), WAIT_FOR_OPTS);
  });

  it("-open == \"1\" triggers the eager configure", async () => {
    const browser = installBrowser();
    browser.values.set("test-panel-open", "1");

    bootstrapDesignTokenPanel(makeBuilder());
    await vi.waitFor(() => expect(zdtp.configurePanel).toHaveBeenCalledOnce(), WAIT_FOR_OPTS);
    await settle();
    expect(zdtp.showDesignTokenPanel).not.toHaveBeenCalled();
  });

  it("probes the pack-scoped prefix when a non-default pack is active", async () => {
    const browser = installBrowser("light", "foundry");
    browser.values.set("test-panel--foundry-state-v4", NON_EMPTY_ENVELOPE);

    bootstrapDesignTokenPanel(makeBuilder());
    await vi.waitFor(() => expect(zdtp.configurePanel).toHaveBeenCalledOnce(), WAIT_FOR_OPTS);

    expect(zdtp.configurePanel).toHaveBeenCalledWith(
      expect.objectContaining({ storagePrefix: "test-panel--foundry" }),
    );
  });

  it.each([":autoload", "-elpath-enabled"])(
    "a persisted %s == \"1\" owner-mode flag triggers the eager configure",
    async (suffix) => {
      const browser = installBrowser();
      // zdtp's parked hook mounts machinery for these flags even with the
      // panel closed — parity with the eager era needs the load (review
      // finding).
      browser.values.set(`test-panel${suffix}`, "1");

      bootstrapDesignTokenPanel(makeBuilder());
      await vi.waitFor(() => expect(zdtp.configurePanel).toHaveBeenCalledOnce(), WAIT_FOR_OPTS);
    },
  );

  it.each([false, true])(
    "DOM Tweaker gate requires active config (configured=%s)",
    async (configured) => {
      const browser = installBrowser();
      browser.values.set("test-panel-domtweaker-enabled", "1");
      bootstrapDesignTokenPanel(() => ({
        storagePrefix: "test-panel",
        ...(configured ? { domTweaker: {} } : {}),
      }) as PanelConfig);
      if (configured) {
        await vi.waitFor(() => expect(zdtp.configurePanel).toHaveBeenCalledOnce(), WAIT_FOR_OPTS);
      } else {
        await settle();
        expect(zdtp.evaluations).toBe(0);
      }
    },
  );

  it("re-probes DOM Tweaker with the current config on a pending pack switch", async () => {
    const browser = installBrowser();
    browser.values.set("test-panel-domtweaker-enabled", "1");
    browser.values.set("test-panel--foundry-domtweaker-enabled", "1");
    let configured = false;
    bootstrapDesignTokenPanel(() => ({
      storagePrefix: "test-panel",
      ...(configured ? { domTweaker: {} } : {}),
    }) as PanelConfig);
    await settle();
    expect(zdtp.evaluations).toBe(0);

    configured = true;
    browser.setPack("foundry");
    browser.windowTarget.dispatchEvent(new Event("theme-pack-changed"));
    await vi.waitFor(() => expect(zdtp.configurePanel).toHaveBeenCalledOnce(), WAIT_FOR_OPTS);
    expect(zdtp.configurePanel).toHaveBeenCalledWith(
      expect.objectContaining({ storagePrefix: "test-panel--foundry", domTweaker: {} }),
    );
  });

  it("an owner-mode flag persisted as \"0\" does not trigger the load", async () => {
    const browser = installBrowser();
    browser.values.set("test-panel:autoload", "0");
    browser.values.set("test-panel-elpath-enabled", "0");

    bootstrapDesignTokenPanel(makeBuilder());
    await settle();

    expect(zdtp.evaluations).toBe(0);
    expect(zdtp.configurePanel).not.toHaveBeenCalled();
  });

  it(":autoload == \"auto\" does not trigger — the sanctioned === \"1\" provenance probe", async () => {
    const browser = installBrowser();
    // zdtp stores the flag's PROVENANCE in its value: `'1'` for a deliberate
    // `enableAutoload()`, `'auto'` when merely opening the panel
    // auto-remembered it. `dist/state/autoload-state.d.ts` documents the split
    // as existing so a downstream host can "keep an `=== '1'` probe and stop
    // eagerly fetching the panel bundle for a visitor who clicked a panel
    // button once months ago" — this probe is that host. Widening to `'auto'`
    // would eagerly load zdtp for every casual visitor who ever opened it.
    browser.values.set("test-panel:autoload", "auto");

    bootstrapDesignTokenPanel(makeBuilder());
    await settle();

    expect(zdtp.evaluations).toBe(0);
    expect(zdtp.configurePanel).not.toHaveBeenCalled();
  });

  it.each([
    ["-size", '{"width":420,"height":600}'],
    ["-dock", "right"],
    ["-dock-size", '{"right":440,"bottom":340}'],
    ["-density", "1"],
    ["-ghost", "1"],
    ["-specimen", '{"text":"Aa","preset":"body","overridden":false,"width":420}'],
    ["-on-page-specimen", "1"],
    ["-snapshot-a", '{"state":{},"identity":"light","savedAt":0,"edits":0}'],
    ["-snapshot-b", '{"state":{},"identity":"light","savedAt":0,"edits":0}'],
    ["-last-applied", "{}"],
    ["-position", '{"x":12,"y":12}'],
    ["-highlight-slots", '["#f00"]'],
    ["-highlight-outline-width", "2"],
    ["-highlight-active", '{"--zd-accent":0}'],
  ])(
    "a persisted %s PREFERENCE key does not trigger the eager load",
    async (suffix, value) => {
      const browser = installBrowser();
      // zdtp PORTABLE-CONTRACT.md §6.2 lists exactly six eager-load gate
      // signals; none of these persisted keys is one of them, and zdtp's own
      // reference gate (`dist/astro/host-adapter.js`) never reads them. Adding
      // any of them to ACTIVATION_FLAG_KEY_SUFFIXES would force a bundle load
      // for a user who merely resized, docked, or recoloured the panel once.
      browser.values.set(`test-panel${suffix}`, value);

      bootstrapDesignTokenPanel(makeBuilder());
      await settle();

      expect(zdtp.evaluations).toBe(0);
      expect(zdtp.configurePanel).not.toHaveBeenCalled();
    },
  );

  it("a persisted :visible == \"1\" alone triggers the eager configure (and no show)", async () => {
    const browser = installBrowser();
    // This package's integration writes an `:autoload` value alongside a
    // visible panel, but a foreign/older persisted state may carry the
    // `:visible` gate alone — zdtp's parked hook still consumes it.
    browser.values.set("test-panel:visible", "1");

    bootstrapDesignTokenPanel(makeBuilder());
    await vi.waitFor(() => expect(zdtp.configurePanel).toHaveBeenCalledOnce(), WAIT_FOR_OPTS);
    await settle();

    expect(zdtp.showDesignTokenPanel).not.toHaveBeenCalled();
  });

  it("a persisted :visible == \"0\" alone stays lazy until a toggle", async () => {
    const browser = installBrowser();
    browser.values.set("test-panel:visible", "0");

    bootstrapDesignTokenPanel(makeBuilder());
    await settle();

    expect(zdtp.evaluations).toBe(0);
    expect(zdtp.configurePanel).not.toHaveBeenCalled();

    dispatchToggle(browser.windowTarget);
    await vi.waitFor(() => expect(zdtp.configurePanel).toHaveBeenCalledOnce(), WAIT_FOR_OPTS);
  });

  it(":autoload == \"1\" with :visible == \"0\" still triggers — the documented owner-mode-armed steady state", async () => {
    const browser = installBrowser();
    // zdtp README §10.1: `disableAutoload()` clears `:autoload`, `:visible`,
    // `-elpath-enabled` and the open-state key TOGETHER, so this pair is an
    // owner with the panel mounted closed — not a stale flag. Reviewed and
    // deliberately left triggering in #3313; a `:visible=0` veto would break
    // exactly this case (upstream: Takazudo/zudo-design-token-panel#565).
    browser.values.set("test-panel:autoload", "1");
    browser.values.set("test-panel:visible", "0");

    bootstrapDesignTokenPanel(makeBuilder());
    await vi.waitFor(() => expect(zdtp.configurePanel).toHaveBeenCalledOnce(), WAIT_FOR_OPTS);
    await settle();

    // Armed, not opened: the probe never issues an explicit show().
    expect(zdtp.showDesignTokenPanel).not.toHaveBeenCalled();
  });

  it("a pre-load pack switch onto a namespace with saved state triggers the eager load", async () => {
    const browser = installBrowser("light", "classic");
    // The boot-time (default-pack) namespace is clean, but the foundry
    // namespace has saved overrides.
    browser.values.set("test-panel--foundry-state-v4", NON_EMPTY_ENVELOPE);

    bootstrapDesignTokenPanel(makeBuilder());
    await settle();
    expect(zdtp.configurePanel).not.toHaveBeenCalled();

    browser.setPack("foundry");
    browser.windowTarget.dispatchEvent(new Event("theme-pack-changed"));
    await vi.waitFor(() => expect(zdtp.configurePanel).toHaveBeenCalledOnce(), WAIT_FOR_OPTS);

    // Configure read the pack live: the new namespace is bound directly, and
    // the configure body's own pack listener did not double-run for the
    // pre-configure event.
    expect(zdtp.configurePanel).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ storagePrefix: "test-panel--foundry" }),
    );
    expect(zdtp.showDesignTokenPanel).not.toHaveBeenCalled();
  });

  it("a pre-load pack switch onto a clean namespace stays lazy", async () => {
    const browser = installBrowser("light", "classic");

    bootstrapDesignTokenPanel(makeBuilder());
    browser.setPack("foundry");
    browser.windowTarget.dispatchEvent(new Event("theme-pack-changed"));
    await settle();

    expect(zdtp.evaluations).toBe(0);
    expect(zdtp.configurePanel).not.toHaveBeenCalled();
  });

  it("does NOT probe a sibling namespace: default-pack keys stay invisible under another pack", async () => {
    const browser = installBrowser("light", "foundry");
    // Saved tweaks exist, but only under the DEFAULT pack's namespace — the
    // active (foundry-scoped) namespace has nothing to restore.
    browser.values.set("test-panel-state-v4", NON_EMPTY_ENVELOPE);

    bootstrapDesignTokenPanel(makeBuilder());
    await settle();

    expect(zdtp.evaluations).toBe(0);
    expect(zdtp.configurePanel).not.toHaveBeenCalled();
  });

  it("ignores unrelated apps' keys — no whole-localStorage suffix scan", async () => {
    installBrowser();
    const browser = installBrowser();
    browser.values.set("other-app-state-v4", NON_EMPTY_ENVELOPE);
    browser.values.set("test-panel-open", "0");

    bootstrapDesignTokenPanel(makeBuilder());
    await settle();

    expect(zdtp.evaluations).toBe(0);
    expect(zdtp.configurePanel).not.toHaveBeenCalled();
  });

  it("a toggle while the probe-initiated import is in flight coalesces into the same configure", async () => {
    const browser = installBrowser();
    browser.values.set("test-panel-state-v4", NON_EMPTY_ENVELOPE);

    bootstrapDesignTokenPanel(makeBuilder());
    dispatchToggle(browser.windowTarget);
    await vi.waitFor(
      () => expect(zdtp.showDesignTokenPanel).toHaveBeenCalledOnce(),
      WAIT_FOR_OPTS,
    );

    expect(zdtp.configurePanel).toHaveBeenCalledOnce();
    expect(zdtp.evaluations).toBe(1);
  });

  it("a throwing localStorage neither crashes the probe nor blocks the toggle path", async () => {
    const browser = installBrowser();
    vi.stubGlobal(
      "localStorage",
      new Proxy(
        {},
        {
          get() {
            throw new Error("storage access denied");
          },
        },
      ),
    );

    expect(() => bootstrapDesignTokenPanel(makeBuilder())).not.toThrow();
    await settle();
    expect(zdtp.evaluations).toBe(0);
    expect(zdtp.configurePanel).not.toHaveBeenCalled();

    // The lazy toggle path must still work with storage disabled.
    dispatchToggle(browser.windowTarget);
    await vi.waitFor(() => expect(zdtp.configurePanel).toHaveBeenCalledOnce(), WAIT_FOR_OPTS);
  });
});

// ---------------------------------------------------------------------------
// Envelope-content policy (#3314, locked by the #3313 decision): the
// `${prefix}-state*` branch of the probe tests CONTENT, not key presence.
// Organizing principle — trigger unless the value is PROVABLY empty, where
// provably empty is raw blank, `{}`, `[]`, and the literal `null`.
// ---------------------------------------------------------------------------

describe("bootstrapDesignTokenPanel — persisted-state probe envelope policy", () => {
  function makeBuilder(prefix = "test-panel") {
    return vi.fn<PanelConfigBuilder>(
      () => ({ storagePrefix: prefix }) as unknown as PanelConfig,
    );
  }

  beforeEach(() => {
    zdtp.configurePanel.mockImplementation((cfg: PanelConfig) => ({
      instanceId: cfg.storagePrefix,
      destroy: vi.fn(),
    }));
  });

  /** Every row of the locked table, keyed by the RAW persisted value. */
  const ENVELOPE_TRUTH_TABLE: ReadonlyArray<{
    label: string;
    raw: string;
    triggers: boolean;
  }> = [
    { label: "an empty object", raw: "{}", triggers: false },
    { label: "an empty array", raw: "[]", triggers: false },
    { label: "the literal null", raw: "null", triggers: false },
    { label: "a non-empty object", raw: '{"--zd-accent":"#f00"}', triggers: true },
    { label: "a non-empty array", raw: '["--zd-accent"]', triggers: true },
    { label: "a string primitive", raw: '"x"', triggers: true },
    // `0` and `false` are the traps: falsy, but not containers we can PROVE
    // are empty, so the conservative branch keeps them triggering.
    { label: "the number 0", raw: "0", triggers: true },
    { label: "the boolean false", raw: "false", triggers: true },
    // Malformed values are handed to zdtp to migrate or reject rather than
    // silently discarded here — the `catch` returns "not empty". Inverting
    // this branch is the single easiest mistake to make in the predicate.
    { label: "malformed JSON", raw: "{not json", triggers: true },
    { label: "the raw empty string", raw: "", triggers: false },
    { label: "a JSON empty string", raw: '""', triggers: true },
  ];

  it.each(ENVELOPE_TRUTH_TABLE.filter((row) => row.triggers))(
    "a -state-v4 envelope holding $label triggers the eager configure",
    async ({ raw }) => {
      const browser = installBrowser();
      browser.values.set("test-panel-state-v4", raw);

      bootstrapDesignTokenPanel(makeBuilder());
      await vi.waitFor(() => expect(zdtp.configurePanel).toHaveBeenCalledOnce(), WAIT_FOR_OPTS);
    },
  );

  it.each(ENVELOPE_TRUTH_TABLE.filter((row) => !row.triggers))(
    "a -state-v4 envelope holding $label stays lazy until a toggle",
    async ({ raw }) => {
      const browser = installBrowser();
      browser.values.set("test-panel-state-v4", raw);

      bootstrapDesignTokenPanel(makeBuilder());
      await settle();

      expect(zdtp.evaluations).toBe(0);
      expect(zdtp.configurePanel).not.toHaveBeenCalled();

      // Narrowed, not disabled: the toggle path still activates.
      dispatchToggle(browser.windowTarget);
      await vi.waitFor(() => expect(zdtp.configurePanel).toHaveBeenCalledOnce(), WAIT_FOR_OPTS);
    },
  );

  // Positive cases are derived from zdtp's own registry rather than hardcoded
  // here, so a future storage-format bump (which must update the upstream
  // registry per its own contract — see READABLE_STATE_KEY_SUFFIXES's
  // docblock) keeps this list in sync automatically instead of silently
  // going stale like the pre-0.5.1 hardcoded suffix list did.
  it.each(Object.values(READABLE_STATE_KEY_SUFFIXES))(
    "accepts readable state family %s with a regex-significant prefix",
    async (suffix) => {
      const browser = installBrowser();
      const prefix = "panel.[a]+($)";
      browser.values.set(`${prefix}${suffix}`, NON_EMPTY_ENVELOPE);
      bootstrapDesignTokenPanel(makeBuilder(prefix));
      await vi.waitFor(() => expect(zdtp.configurePanel).toHaveBeenCalledOnce(), WAIT_FOR_OPTS);
    },
  );

  // Negative counterpart (zdtp 0.5.1, #4001): the eager-load gate is bounded
  // to exactly the registry above — a numeric suffix that merely LOOKS like a
  // state key must NOT trigger eager configure. Locks in the bounded
  // behavior deliberately instead of leaving it untested.
  it.each(["-state-v0", "-state-v123", "-state-v01"])(
    "does not accept unregistered numeric state suffix %s, even with a regex-significant prefix",
    async (suffix) => {
      const browser = installBrowser();
      const prefix = "panel.[a]+($)";
      browser.values.set(`${prefix}${suffix}`, NON_EMPTY_ENVELOPE);
      bootstrapDesignTokenPanel(makeBuilder(prefix));
      await settle();
      expect(zdtp.evaluations).toBe(0);
      expect(zdtp.configurePanel).not.toHaveBeenCalled();
    },
  );

  it("treats regex metacharacters in the prefix literally", async () => {
    const browser = installBrowser();
    browser.values.set("panelXa-state-v4", NON_EMPTY_ENVELOPE);
    bootstrapDesignTokenPanel(makeBuilder("panel.[a]+"));
    await settle();
    expect(zdtp.evaluations).toBe(0);
  });

  it.each([
    "-state-junk", "-state-v", "-state-vx", "-state-v2-extra",
    "-state-v2.5", "-state-v-1", "--sibling-state-v4",
  ])(
    "rejects unrelated suffix %s",
    async (suffix) => {
      const browser = installBrowser();
      browser.values.set(`test-panel${suffix}`, NON_EMPTY_ENVELOPE);
      bootstrapDesignTokenPanel(makeBuilder());
      await settle();
      expect(zdtp.evaluations).toBe(0);
    },
  );

  it("nothing persisted at all stays lazy (the absent-key row)", async () => {
    installBrowser();

    bootstrapDesignTokenPanel(makeBuilder());
    await settle();

    expect(zdtp.evaluations).toBe(0);
    expect(zdtp.configurePanel).not.toHaveBeenCalled();
  });

  it("ORs across every matching key: an empty -state-v4 does not stop the scan reaching a non-empty -state-v3", async () => {
    const browser = installBrowser();
    // ACCEPTED FALSE POSITIVE, asserted as INTENDED behaviour so it cannot be
    // silently "fixed": zdtp README §9 says an empty v4 key shadows the legacy
    // v3 chain, so nothing would actually be applied here. Recognising that
    // would require the probe to learn the version precedence, which the
    // #3282 schema-agnostic mandate forbids — the OR stays version-blind.
    // Insertion order matters: the empty v4 key is scanned FIRST.
    browser.values.set("test-panel-state-v4", "{}");
    browser.values.set("test-panel-state-v3", NON_EMPTY_ENVELOPE);

    bootstrapDesignTokenPanel(makeBuilder());
    await vi.waitFor(() => expect(zdtp.configurePanel).toHaveBeenCalledOnce(), WAIT_FOR_OPTS);
  });

  it("several empty envelopes across versions still stay lazy", async () => {
    const browser = installBrowser();
    browser.values.set("test-panel-state-v4", "{}");
    browser.values.set("test-panel-state-v3", "{}");

    bootstrapDesignTokenPanel(makeBuilder());
    await settle();

    expect(zdtp.evaluations).toBe(0);
    expect(zdtp.configurePanel).not.toHaveBeenCalled();
  });

  it("a sibling pack's non-empty envelope never matches the base prefix stem", async () => {
    const browser = installBrowser("light", "classic");
    // The `--<slug>` separator keeps sibling namespaces out of the
    // `<prefix>-state` stem — unchanged by the content narrowing, so a
    // NON-EMPTY value is what makes this assertion meaningful.
    browser.values.set("test-panel--foundry-state-v4", NON_EMPTY_ENVELOPE);

    bootstrapDesignTokenPanel(makeBuilder());
    await settle();

    expect(zdtp.evaluations).toBe(0);
    expect(zdtp.configurePanel).not.toHaveBeenCalled();
  });

  it("a non-empty envelope is still ignored when storage throws", async () => {
    installBrowser();
    vi.stubGlobal("localStorage", {
      getItem: () => NON_EMPTY_ENVELOPE,
      key: () => {
        throw new Error("storage access denied");
      },
      get length(): number {
        throw new Error("storage access denied");
      },
    });

    bootstrapDesignTokenPanel(makeBuilder());
    await settle();

    expect(zdtp.evaluations).toBe(0);
    expect(zdtp.configurePanel).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// Resolved toggle channel (#3315, fixing #3292): the interim pre-import
// listener binds the shared `toggle-design-token-panel` constant PLUS exactly
// one resolved instance channel — `config.toggleEvent ?? toggle-${prefix}`,
// mirroring zdtp's own `toggleEventName()` (README §5.3). A configured
// `toggleEvent` REPLACES the derived name; the pair is never a union.
// ---------------------------------------------------------------------------

describe("bootstrapDesignTokenPanel — resolved toggle channel", () => {
  function makeBuilder(config: Record<string, unknown>) {
    return vi.fn<PanelConfigBuilder>(() => config as unknown as PanelConfig);
  }

  /** A builder whose prefix (and therefore derived channel) follows the mode. */
  function makeModeBuilder() {
    return vi.fn<PanelConfigBuilder>(
      (mode) => ({ storagePrefix: `test-panel-${mode}` }) as unknown as PanelConfig,
    );
  }

  beforeEach(() => {
    zdtp.configurePanel.mockImplementation((cfg: PanelConfig) => ({
      instanceId: cfg.storagePrefix,
      destroy: vi.fn(),
    }));
  });

  it("a host-configured custom toggleEvent triggers the dynamic import before load", async () => {
    const browser = installBrowser();

    bootstrapDesignTokenPanel(
      makeBuilder({ storagePrefix: "test-panel", toggleEvent: "acme-open-tokens" }),
    );
    dispatchOn(browser.windowTarget, "acme-open-tokens");
    await vi.waitFor(() => expect(zdtp.configurePanel).toHaveBeenCalledOnce(), WAIT_FOR_OPTS);

    expect(zdtp.evaluations).toBe(1);
    expect(zdtp.showDesignTokenPanel).toHaveBeenCalledOnce();
  });

  it("the derived toggle-<storagePrefix> channel triggers it when no toggleEvent is configured", async () => {
    const browser = installBrowser();

    bootstrapDesignTokenPanel(makeBuilder({ storagePrefix: "test-panel" }));
    dispatchOn(browser.windowTarget, "toggle-test-panel");
    await vi.waitFor(() => expect(zdtp.configurePanel).toHaveBeenCalledOnce(), WAIT_FOR_OPTS);

    expect(zdtp.showDesignTokenPanel).toHaveBeenCalledOnce();
  });

  it("derives the channel from the PACK-SCOPED prefix when a non-default pack is active at boot", async () => {
    const browser = installBrowser("light", "foundry");

    bootstrapDesignTokenPanel(makeBuilder({ storagePrefix: "test-panel" }));
    // The unscoped name belongs to a namespace that is not active — inert.
    dispatchOn(browser.windowTarget, "toggle-test-panel");
    await settle();
    expect(zdtp.evaluations).toBe(0);

    dispatchOn(browser.windowTarget, "toggle-test-panel--foundry");
    await vi.waitFor(() => expect(zdtp.configurePanel).toHaveBeenCalledOnce(), WAIT_FOR_OPTS);
  });

  it("a configured toggleEvent REPLACES the derived name: the derived channel is not registered", async () => {
    const browser = installBrowser();

    bootstrapDesignTokenPanel(
      makeBuilder({ storagePrefix: "test-panel", toggleEvent: "acme-open-tokens" }),
    );
    // zdtp would not honour `toggle-test-panel` for this instance either, so
    // activating on it here would make the pre- and post-import channels
    // disagree (the union hazard #3315 rules out).
    dispatchOn(browser.windowTarget, "toggle-test-panel");
    await settle();

    expect(zdtp.evaluations).toBe(0);
    expect(zdtp.configurePanel).not.toHaveBeenCalled();
  });

  it("keeps the shared channel live alongside a custom toggleEvent (no regression)", async () => {
    const browser = installBrowser();

    bootstrapDesignTokenPanel(
      makeBuilder({ storagePrefix: "test-panel", toggleEvent: "acme-open-tokens" }),
    );
    dispatchToggle(browser.windowTarget);
    await vi.waitFor(() => expect(zdtp.configurePanel).toHaveBeenCalledOnce(), WAIT_FOR_OPTS);

    expect(zdtp.showDesignTokenPanel).toHaveBeenCalledOnce();
  });

  it("ignores a custom toggleEvent for zdtp's OWN default prefix — that instance keeps the shared name", async () => {
    const browser = installBrowser();
    // zdtp's `toggleEventName()` short-circuits on the default storagePrefix
    // and returns the historical shared name, discarding `toggleEvent`
    // entirely (README §5.3; verified against the 0.4.9 bundle).
    bootstrapDesignTokenPanel(
      makeBuilder({
        storagePrefix: "zudo-design-token-panel",
        toggleEvent: "acme-open-tokens",
      }),
    );

    dispatchOn(browser.windowTarget, "acme-open-tokens");
    await settle();
    expect(zdtp.evaluations).toBe(0);

    dispatchToggle(browser.windowTarget);
    await vi.waitFor(() => expect(zdtp.configurePanel).toHaveBeenCalledOnce(), WAIT_FOR_OPTS);
    expect(zdtp.showDesignTokenPanel).toHaveBeenCalledOnce();
  });

  it("a toggleEvent equal to the shared constant binds ONE listener: one dispatch, one net show", async () => {
    const browser = installBrowser();
    // The observable discriminator for double registration, asserted instead
    // of the closure-local `pendingToggles`: two bindings would count ONE
    // dispatch as TWO intents, making the net intent EVEN — configure would
    // still run, but the panel would never be shown.
    bootstrapDesignTokenPanel(
      makeBuilder({
        storagePrefix: "test-panel",
        toggleEvent: "toggle-design-token-panel",
      }),
    );
    dispatchToggle(browser.windowTarget);
    await vi.waitFor(() => expect(zdtp.configurePanel).toHaveBeenCalledOnce(), WAIT_FOR_OPTS);
    await settle();

    expect(zdtp.showDesignTokenPanel).toHaveBeenCalledOnce();
  });

  it("two dispatches on two DISTINCT channels stay two intents (net even → no show)", async () => {
    const browser = installBrowser();

    bootstrapDesignTokenPanel(makeBuilder({ storagePrefix: "test-panel" }));
    // Genuinely two toggle intents — the dedupe Set guards registration, never
    // dispatch counting, so these must NOT collapse into one.
    dispatchToggle(browser.windowTarget);
    dispatchOn(browser.windowTarget, "toggle-test-panel");
    await vi.waitFor(() => expect(zdtp.configurePanel).toHaveBeenCalledOnce(), WAIT_FOR_OPTS);
    await settle();

    expect(zdtp.showDesignTokenPanel).not.toHaveBeenCalled();
  });

  it("a pack switch while pending rebinds the instance channel AND unbinds the old pack's", async () => {
    const browser = installBrowser("light", "classic");
    const builder = makeBuilder({ storagePrefix: "test-panel" });

    bootstrapDesignTokenPanel(builder);
    browser.setPack("foundry");
    browser.windowTarget.dispatchEvent(new Event("theme-pack-changed"));
    await settle();
    // Clean storage: the pack switch refreshed the channel without activating.
    expect(zdtp.evaluations).toBe(0);

    // STALE-CHANNEL REMOVAL, asserted explicitly: the pre-switch pack's channel
    // must be gone, or it would keep starting an import for a namespace the
    // user has left.
    dispatchOn(browser.windowTarget, "toggle-test-panel");
    await settle();
    expect(zdtp.evaluations).toBe(0);
    expect(zdtp.configurePanel).not.toHaveBeenCalled();

    dispatchOn(browser.windowTarget, "toggle-test-panel--foundry");
    await vi.waitFor(() => expect(zdtp.configurePanel).toHaveBeenCalledOnce(), WAIT_FOR_OPTS);
    expect(zdtp.configurePanel).toHaveBeenCalledWith(
      expect.objectContaining({ storagePrefix: "test-panel--foundry" }),
    );
  });

  it("a color-scheme change while pending rebinds a mode-dependent channel AND unbinds the old mode's", async () => {
    const browser = installBrowser("light");
    const builder = makeModeBuilder();

    bootstrapDesignTokenPanel(builder);
    browser.setMode("dark");
    browser.windowTarget.dispatchEvent(new Event("color-scheme-changed"));
    await settle();
    expect(zdtp.evaluations).toBe(0);

    dispatchOn(browser.windowTarget, "toggle-test-panel-light");
    await settle();
    expect(zdtp.evaluations).toBe(0);
    expect(zdtp.configurePanel).not.toHaveBeenCalled();

    dispatchOn(browser.windowTarget, "toggle-test-panel-dark");
    await vi.waitFor(() => expect(zdtp.configurePanel).toHaveBeenCalledOnce(), WAIT_FOR_OPTS);
    expect(zdtp.configurePanel).toHaveBeenCalledWith(
      expect.objectContaining({ storagePrefix: "test-panel-dark" }),
    );
  });

  it("switching back to the boot pack rebinds its channel rather than accumulating a third", async () => {
    const browser = installBrowser("light", "classic");

    bootstrapDesignTokenPanel(makeBuilder({ storagePrefix: "test-panel" }));
    browser.setPack("foundry");
    browser.windowTarget.dispatchEvent(new Event("theme-pack-changed"));
    browser.setPack("classic");
    browser.windowTarget.dispatchEvent(new Event("theme-pack-changed"));
    await settle();

    dispatchOn(browser.windowTarget, "toggle-test-panel--foundry");
    await settle();
    expect(zdtp.evaluations).toBe(0);

    dispatchOn(browser.windowTarget, "toggle-test-panel");
    await vi.waitFor(() => expect(zdtp.configurePanel).toHaveBeenCalledOnce(), WAIT_FOR_OPTS);
    // One dispatch reached exactly one live binding → odd net intent.
    expect(zdtp.showDesignTokenPanel).toHaveBeenCalledOnce();
  });

  it("the shared channel survives a refresh whose resolved name equals it", async () => {
    const browser = installBrowser("light", "classic");
    // The instance channel resolves to the shared constant at boot, then moves
    // away on the pack switch. The removal branch must leave the shared
    // registration alone — it is bound for the whole pending phase.
    let hostToggleEvent = "toggle-design-token-panel";
    const builder = vi.fn<PanelConfigBuilder>(
      () =>
        ({
          storagePrefix: "test-panel",
          toggleEvent: hostToggleEvent,
        }) as unknown as PanelConfig,
    );

    bootstrapDesignTokenPanel(builder);
    hostToggleEvent = "acme-open-tokens";
    browser.setPack("foundry");
    browser.windowTarget.dispatchEvent(new Event("theme-pack-changed"));
    await settle();

    dispatchToggle(browser.windowTarget);
    await vi.waitFor(() => expect(zdtp.configurePanel).toHaveBeenCalledOnce(), WAIT_FOR_OPTS);
    expect(zdtp.showDesignTokenPanel).toHaveBeenCalledOnce();
  });

  it("the pre-hydration click-queue drain still counts exactly one toggle with both channels bound", async () => {
    const browser = installBrowser();
    // The drain re-dispatches the shared event synchronously — both channels
    // are already bound by then (registration precedes the drain), and the
    // single dispatch must still net exactly one show.
    browser.windowTarget.__zdtpReadyClicks = () =>
      dispatchToggle(browser.windowTarget);

    bootstrapDesignTokenPanel(makeBuilder({ storagePrefix: "test-panel" }));
    await vi.waitFor(
      () => expect(zdtp.showDesignTokenPanel).toHaveBeenCalledOnce(),
      WAIT_FOR_OPTS,
    );

    expect(zdtp.configurePanel).toHaveBeenCalledOnce();
  });

  it("every channel becomes a no-op once configurePhase leaves pending", async () => {
    const browser = installBrowser();

    bootstrapDesignTokenPanel(
      makeBuilder({ storagePrefix: "test-panel", toggleEvent: "acme-open-tokens" }),
    );
    dispatchToggle(browser.windowTarget);
    await vi.waitFor(
      () => expect(zdtp.showDesignTokenPanel).toHaveBeenCalledOnce(),
      WAIT_FOR_OPTS,
    );

    // Post-configure dispatches belong to the listeners zdtp binds itself;
    // handling them here too would double-toggle every click.
    dispatchToggle(browser.windowTarget);
    dispatchOn(browser.windowTarget, "acme-open-tokens");
    dispatchOn(browser.windowTarget, "toggle-test-panel");
    await settle();

    expect(zdtp.configurePanel).toHaveBeenCalledOnce();
    expect(zdtp.showDesignTokenPanel).toHaveBeenCalledOnce();
    expect(zdtp.evaluations).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// Color-scheme rebuild (post-import path)
// ---------------------------------------------------------------------------

describe("bootstrapDesignTokenPanel — color-scheme rebuild", () => {
  it("coalesces theme changes and rebuilds from the latest mode", async () => {
    const browser = installBrowser("light");
    const destroy = vi.fn();
    const builder = vi.fn<PanelConfigBuilder>(
      (mode) => ({ storagePrefix: `test-panel-${mode}` }) as unknown as PanelConfig,
    );
    zdtp.configurePanel.mockImplementation((cfg: PanelConfig) => ({
      instanceId: cfg.storagePrefix,
      destroy,
    }));
    // Seeded open state (under the mount-mode prefix — this builder derives
    // the prefix from the mode) activates via the probe (no toggle intent)
    // AND makes the rebuild reopen the panel.
    browser.values.set("test-panel-light-open", "1");

    bootstrapDesignTokenPanel(builder);
    await vi.waitFor(() => expect(zdtp.configurePanel).toHaveBeenCalledOnce(), WAIT_FOR_OPTS);

    vi.useFakeTimers();
    browser.setMode("dark");
    browser.windowTarget.dispatchEvent(new Event("color-scheme-changed"));
    browser.setMode("light");
    browser.windowTarget.dispatchEvent(new Event("color-scheme-changed"));
    vi.runAllTimers();

    // probe + initial configure + single coalesced rebuild, all on the latest
    // ("light") mode.
    expect(builder.mock.calls.map(([mode]) => mode)).toEqual([
      "light",
      "light",
      "light",
    ]);
    expect(destroy).toHaveBeenCalledOnce();
    expect(zdtp.configurePanel).toHaveBeenCalledTimes(2);
    expect(zdtp.showDesignTokenPanel).toHaveBeenCalledOnce();
  });
});

// ---------------------------------------------------------------------------
// Theme-pack integration (ADR docs/adr/theme-packs.md Decision 4, #2822)
// ---------------------------------------------------------------------------

describe("withPackScopedStoragePrefix", () => {
  it("keeps the builder's prefix BYTE-UNCHANGED for the default pack (carry-over guarantee)", () => {
    const config = { storagePrefix: "zudo-doc-tweak" } as unknown as PanelConfig;
    // Same reference — not even a shallow copy — so the default path is
    // provably untouched.
    expect(withPackScopedStoragePrefix(config, "classic")).toBe(config);
  });

  it("rewrites the prefix to <prefix>--<slug> for any other pack", () => {
    const config = { storagePrefix: "zudo-doc-tweak" } as unknown as PanelConfig;
    expect(withPackScopedStoragePrefix(config, "foundry").storagePrefix).toBe(
      "zudo-doc-tweak--foundry",
    );
    // Host builders with custom prefixes scope the same way (enforced
    // centrally — the builder cannot cross-contaminate namespaces).
    const hostConfig = { storagePrefix: "acme-tweaks" } as unknown as PanelConfig;
    expect(withPackScopedStoragePrefix(hostConfig, "mono").storagePrefix).toBe(
      "acme-tweaks--mono",
    );
  });
});

describe("bootstrapDesignTokenPanel — theme-pack interplay", () => {
  /** A PanelConfig with a real tabs/tiers/items (+ colorExtras.baseRoles)
   *  shape so the config-driven clear has token names to enumerate. */
  function makeTokenConfig(
    storagePrefix: string,
    extras: Record<string, unknown> = {},
  ): PanelConfig {
    return {
      storagePrefix,
      tabs: [
        {
          id: "color",
          label: "Color",
          tiers: [
            {
              id: "semantic",
              label: "Semantic",
              items: [
                { id: "accent", cssVar: "--zd-accent" },
                { id: "bg", cssVar: "--zd-bg" },
              ],
            },
          ],
          // zdtp applies these base-role vars inline too — they are NOT
          // represented by any TierItem.cssVar, so the clear must include
          // them (review finding).
          colorExtras: {
            baseRoles: { background: "--zdtp-role-bg", foreground: "--zdtp-role-fg" },
          },
        },
        {
          id: "spacing",
          label: "Spacing",
          tiers: [
            {
              id: "hsp",
              label: "hsp",
              items: [{ id: "hsp-md", cssVar: "--spacing-hsp-md" }],
            },
          ],
        },
      ],
      ...extras,
    } as unknown as PanelConfig;
  }

  /** The full clear set makeTokenConfig declares, in traversal order. */
  const DECLARED_TOKEN_NAMES = [
    "--zd-accent",
    "--zd-bg",
    "--zdtp-role-bg",
    "--zdtp-role-fg",
    "--spacing-hsp-md",
  ];

  /**
   * Activate via a seeded `-state` key (probe path) so `showDesignTokenPanel`
   * stays untouched by the activation itself — the pack-switch assertions
   * about reopen behavior remain as sharp as in the eager-configure era.
   */
  async function activateViaProbe(
    browser: ReturnType<typeof installBrowser>,
    builder: PanelConfigBuilder,
    activePrefix: string,
  ): Promise<void> {
    browser.values.set(`${activePrefix}-state-v4`, NON_EMPTY_ENVELOPE);
    bootstrapDesignTokenPanel(builder);
    await vi.waitFor(() => expect(zdtp.configurePanel).toHaveBeenCalledOnce(), WAIT_FOR_OPTS);
  }

  it("configures with the pack-scoped prefix when a non-default pack is already active at boot", async () => {
    const browser = installBrowser("light", "foundry");
    const builder = vi.fn<PanelConfigBuilder>(() => makeTokenConfig("zudo-doc-tweak"));
    zdtp.configurePanel.mockReturnValue({
      instanceId: "zudo-doc-tweak--foundry",
      destroy: vi.fn(),
    });

    await activateViaToggle(browser, builder);

    expect(zdtp.configurePanel).toHaveBeenCalledWith(
      expect.objectContaining({ storagePrefix: "zudo-doc-tweak--foundry" }),
    );
  });

  it("runs the ADR switch sequence and reapplies the incoming pack's CSS-variable spacing", async () => {
    const browser = installBrowser("dark", "classic");
    const destroy = vi.fn();
    const builder = vi.fn<PanelConfigBuilder>(() => makeTokenConfig("zudo-doc-tweak"));
    zdtp.configurePanel.mockImplementation((cfg: PanelConfig) => {
      const spacing = cfg.storagePrefix?.endsWith("--foundry") ? "2rem" : "1rem";
      browser.setProperty("--spacing-hsp-md", spacing);
      return { instanceId: cfg.storagePrefix, destroy };
    });
    // The panel is open under the OUTGOING (default-pack) instance's key —
    // this also probe-activates the lazy load at mount, with no show() (the
    // reopen on a fresh boot is zdtp's parked hook's job).
    browser.values.set("zudo-doc-tweak-open", "1");

    bootstrapDesignTokenPanel(builder);
    await vi.waitFor(() => expect(zdtp.configurePanel).toHaveBeenCalledOnce(), WAIT_FOR_OPTS);
    expect(browser.getPropertyValue("--spacing-hsp-md")).toBe("1rem");

    vi.useFakeTimers();
    browser.setPack("foundry");
    browser.windowTarget.dispatchEvent(new Event("theme-pack-changed"));
    vi.runAllTimers();

    // destroy happened, then the clear, then the reconfigure (ADR order).
    expect(destroy).toHaveBeenCalledOnce();
    expect(destroy.mock.invocationCallOrder[0]!).toBeLessThan(
      browser.removeProperty.mock.invocationCallOrder[0]!,
    );
    // Config-driven clear: EXACTLY the outgoing config's declared token names
    // (tier items + colorExtras.baseRoles values).
    expect(browser.removeProperty.mock.calls.map(([name]) => name)).toEqual(
      DECLARED_TOKEN_NAMES,
    );
    // Never a blanket sweep: foreign inline props stay untouched.
    expect(browser.removeProperty).not.toHaveBeenCalledWith("--zd-sidebar-w");
    // Reconfigured with the NEW pack's scoped prefix; mode still respected.
    expect(
      zdtp.configurePanel.mock.calls.map(([cfg]) => (cfg as PanelConfig).storagePrefix),
    ).toEqual(["zudo-doc-tweak", "zudo-doc-tweak--foundry"]);
    expect(builder).toHaveBeenLastCalledWith("dark");
    // The incoming namespace's persisted overrides are pushed back onto :root
    // AFTER the reconfigure — configurePanel alone does not (ADR Decision 4
    // invariant (b); regression the #2826 zdtp-interplay e2e caught). The
    // first reapply call is the configure body's own (lazy-load contract);
    // the pack switch adds the second, ordered after the last reconfigure.
    expect(zdtp.reapplyPersistedOverrides).toHaveBeenCalledTimes(2);
    const lastConfigureOrder = Math.max(
      ...zdtp.configurePanel.mock.invocationCallOrder,
    );
    expect(
      zdtp.reapplyPersistedOverrides.mock.invocationCallOrder.at(-1)!,
    ).toBeGreaterThan(lastConfigureOrder);
    // Open state restored.
    expect(zdtp.showDesignTokenPanel).toHaveBeenCalledOnce();
    expect(browser.getPropertyValue("--spacing-hsp-md")).toBe("2rem");
  });

  it("routes the pack-switch clear through the config's applySink when one is configured", async () => {
    const browser = installBrowser("light", "classic");
    const destroy = vi.fn();
    const sinkClear = vi.fn();
    const builder = vi.fn<PanelConfigBuilder>(() =>
      makeTokenConfig("zudo-doc-tweak", {
        applySink: { apply: vi.fn(), clear: sinkClear },
      }),
    );
    zdtp.configurePanel.mockImplementation((cfg: PanelConfig) => ({
      instanceId: cfg.storagePrefix,
      destroy,
    }));

    await activateViaProbe(browser, builder, "zudo-doc-tweak");

    vi.useFakeTimers();
    browser.setPack("foundry");
    browser.windowTarget.dispatchEvent(new Event("theme-pack-changed"));
    vi.runAllTimers();

    // The overrides live in the sink's target, not on the document root —
    // clear through the SAME sink, never removeProperty on documentElement.
    expect(sinkClear).toHaveBeenCalledExactlyOnceWith(DECLARED_TOKEN_NAMES);
    expect(browser.removeProperty).not.toHaveBeenCalled();
    expect(
      zdtp.configurePanel.mock.calls.map(([cfg]) => (cfg as PanelConfig).storagePrefix),
    ).toEqual(["zudo-doc-tweak", "zudo-doc-tweak--foundry"]);
  });

  it("a throwing applySink.clear is non-fatal — the rebuild still completes", async () => {
    const browser = installBrowser("light", "classic");
    const destroy = vi.fn();
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const builder = vi.fn<PanelConfigBuilder>(() =>
      makeTokenConfig("zudo-doc-tweak", {
        applySink: {
          apply: vi.fn(),
          clear: () => {
            throw new Error("sink target detached");
          },
        },
      }),
    );
    zdtp.configurePanel.mockImplementation((cfg: PanelConfig) => ({
      instanceId: cfg.storagePrefix,
      destroy,
    }));

    await activateViaProbe(browser, builder, "zudo-doc-tweak");

    vi.useFakeTimers();
    browser.setPack("foundry");
    browser.windowTarget.dispatchEvent(new Event("theme-pack-changed"));
    vi.runAllTimers();

    expect(warnSpy).toHaveBeenCalledOnce();
    expect(
      zdtp.configurePanel.mock.calls.map(([cfg]) => (cfg as PanelConfig).storagePrefix),
    ).toEqual(["zudo-doc-tweak", "zudo-doc-tweak--foundry"]);
    warnSpy.mockRestore();
  });

  it("still rebuilds on pack switch when localStorage dies mid-session (open state treated as closed)", async () => {
    const browser = installBrowser("light", "classic");
    const destroy = vi.fn();
    const builder = vi.fn<PanelConfigBuilder>(() => makeTokenConfig("zudo-doc-tweak"));
    zdtp.configurePanel.mockImplementation((cfg: PanelConfig) => ({
      instanceId: cfg.storagePrefix,
      destroy,
    }));

    await activateViaProbe(browser, builder, "zudo-doc-tweak");

    // Storage dies mid-session (private mode / policy). The engine still
    // commits pack switches (best-effort persistence), so the panel MUST
    // still rebind to the new pack's namespace.
    browser.storage.getItem = () => {
      throw new Error("storage disabled");
    };
    vi.useFakeTimers();
    browser.setPack("foundry");
    browser.windowTarget.dispatchEvent(new Event("theme-pack-changed"));
    vi.runAllTimers();

    expect(destroy).toHaveBeenCalledOnce();
    expect(
      zdtp.configurePanel.mock.calls.map(([cfg]) => (cfg as PanelConfig).storagePrefix),
    ).toEqual(["zudo-doc-tweak", "zudo-doc-tweak--foundry"]);
    // Unreadable open state is treated as closed — no spurious reopen (the
    // probe activation carries no toggle intent, so no show() before either).
    expect(zdtp.showDesignTokenPanel).not.toHaveBeenCalled();
  });

  it("coalesces rapid pack switches into one destroy/reconfigure targeting the LATEST pack", async () => {
    const browser = installBrowser("light", "classic");
    const destroy = vi.fn();
    const builder = vi.fn<PanelConfigBuilder>(() => makeTokenConfig("zudo-doc-tweak"));
    zdtp.configurePanel.mockImplementation((cfg: PanelConfig) => ({
      instanceId: cfg.storagePrefix,
      destroy,
    }));

    await activateViaProbe(browser, builder, "zudo-doc-tweak");

    vi.useFakeTimers();
    browser.setPack("foundry");
    browser.windowTarget.dispatchEvent(new Event("theme-pack-changed"));
    browser.setPack("mono");
    browser.windowTarget.dispatchEvent(new Event("theme-pack-changed"));
    vi.runAllTimers();

    expect(destroy).toHaveBeenCalledOnce();
    expect(
      zdtp.configurePanel.mock.calls.map(([cfg]) => (cfg as PanelConfig).storagePrefix),
    ).toEqual(["zudo-doc-tweak", "zudo-doc-tweak--mono"]);
    // The panel was closed — no spurious reopen.
    expect(zdtp.showDesignTokenPanel).not.toHaveBeenCalled();
  });

  it("switch-back to default restores the byte-unchanged prefix; mode toggles keep the pack scope", async () => {
    const browser = installBrowser("light", "foundry");
    const destroy = vi.fn();
    const builder = vi.fn<PanelConfigBuilder>(() => makeTokenConfig("zudo-doc-tweak"));
    zdtp.configurePanel.mockImplementation((cfg: PanelConfig) => ({
      instanceId: cfg.storagePrefix,
      destroy,
    }));

    // Boot on foundry: the active namespace is the pack-scoped one.
    await activateViaProbe(browser, builder, "zudo-doc-tweak--foundry");

    vi.useFakeTimers();
    // A light/dark toggle while foundry is active must KEEP the pack scope.
    browser.setMode("dark");
    browser.windowTarget.dispatchEvent(new Event("color-scheme-changed"));
    vi.runAllTimers();

    // Then switching back to the default pack restores the original prefix.
    browser.setPack("classic");
    browser.windowTarget.dispatchEvent(new Event("theme-pack-changed"));
    vi.runAllTimers();

    expect(
      zdtp.configurePanel.mock.calls.map(([cfg]) => (cfg as PanelConfig).storagePrefix),
    ).toEqual([
      "zudo-doc-tweak--foundry", // boot on foundry
      "zudo-doc-tweak--foundry", // mode toggle keeps pack scope
      "zudo-doc-tweak", // switch-back to default: byte-unchanged
    ]);
  });
});
