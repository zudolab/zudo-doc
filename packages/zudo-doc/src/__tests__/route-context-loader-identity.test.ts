import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  createContentRuntime,
  createHostRuntimeProvider,
  createMemoryProvider,
  createSnapshotProvider,
  type ContentObservation,
  type ContentProvider,
  type ContentRecord,
  type MemoryEntry,
} from "@takazudo/zfb/content";

import { DEFAULT_SETTINGS } from "../config.js";
import { createRouteContextLoader } from "../route-context/index.js";
import { createChromeLoader } from "../chrome/index.js";
import type { RouteContextPayload } from "../factory-context/index.js";
import type { Settings } from "../settings.js";

function payload(overrides: Partial<Settings> = {}): RouteContextPayload {
  return {
    settings: { ...DEFAULT_SETTINGS, ...overrides },
    translations: {},
    tagVocabulary: [],
    colorSchemes: null,
    themePackRegistry: null,
  };
}

function guide(title: string): MemoryEntry {
  return { id: "guide", data: { title }, raw: title };
}

function memory(title: string, extra: Record<string, readonly MemoryEntry[]> = {}) {
  return createMemoryProvider({ collections: { docs: [guide(title)], ...extra } });
}

async function viewOf(...providers: ContentProvider[]) {
  return createContentRuntime({ providers }).view();
}

function titleOf(routeCtx: { stableDocs: (name: string) => { data: { title?: string } }[] }) {
  return routeCtx.stableDocs("docs")[0]?.data.title;
}

describe("createRouteContextLoader cache identity", () => {
  it("keeps independent providers with the same revision and id apart", async () => {
    const a = await viewOf(memory("A"));
    const b = await viewOf(memory("B"));
    expect(a.revision).toBe("memory@m1");
    expect(b.revision).toBe(a.revision);

    const load = createRouteContextLoader(payload());
    const ctxA = await load(a);
    const ctxB = await load(b);
    expect(titleOf(ctxA)).toBe("A");
    expect(titleOf(ctxB)).toBe("B");
    expect(ctxB).not.toBe(ctxA);
    expect(titleOf(await load(a))).toBe("A");
    expect(await load(a)).toBe(ctxA);
  });

  it("isolates the reverse order after both providers commit", async () => {
    const providerA = memory("A");
    const providerB = memory("B");
    const load = createRouteContextLoader(payload());
    expect(titleOf(await load(await viewOf(providerA)))).toBe("A");
    expect(titleOf(await load(await viewOf(providerB)))).toBe("B");

    providerA.commit({ docs: [guide("A2")] });
    providerB.commit({ docs: [guide("B2")] });
    const b2 = await viewOf(providerB);
    const a2 = await viewOf(providerA);
    expect(a2.revision).toBe("memory@m2");
    expect(b2.revision).toBe(a2.revision);
    expect(titleOf(await load(b2))).toBe("B2");
    expect(titleOf(await load(a2))).toBe("A2");
    expect(titleOf(await load(b2))).toBe("B2");
  });

  it("reuses the context for separate views over the same generation", async () => {
    const provider = memory("A");
    const load = createRouteContextLoader(payload());
    const first = await load(await viewOf(provider));
    const second = await load(await viewOf(provider));
    expect(second).toBe(first);

    const records: ContentRecord[] = [
      { id: "guide", data: { title: "S" }, format: "md", path: "guide.md", digest: "sha256:0" },
    ];
    const snapshot = createSnapshotProvider({
      revision: "build-1",
      collections: { docs: records },
      sources: { docs: { guide: "S" } },
    });
    const snapFirst = await load(await viewOf(snapshot));
    const snapSecond = await load(await viewOf(snapshot));
    expect(titleOf(snapFirst)).toBe("S");
    expect(snapSecond).toBe(snapFirst);
  });

  it("does not reuse an old context for a new revision, and old contexts keep their data", async () => {
    const provider = memory("A");
    const load = createRouteContextLoader(payload());
    const oldCtx = await load(await viewOf(provider));
    provider.commit({ docs: [guide("A-next")] });
    const newCtx = await load(await viewOf(provider));
    expect(newCtx).not.toBe(oldCtx);
    expect(titleOf(newCtx)).toBe("A-next");
    expect(titleOf(oldCtx)).toBe("A");
  });

  it("separates locale collection sets and missing vs. empty collections", async () => {
    const settings = {
      locales: { ja: { label: "JA", dir: "src/content/docs-ja" } },
    } as unknown as Partial<Settings>;
    const load = createRouteContextLoader(payload(settings));

    // Same provider name and revision; one view lacks the `docs-ja`
    // collection, the other carries it empty, the third carries an entry.
    const missing = await viewOf(memory("A"));
    const empty = await viewOf(memory("A", { "docs-ja": [] }));
    const filled = await viewOf(memory("A", { "docs-ja": [guide("JA")] }));
    expect(new Set([missing.revision, empty.revision, filled.revision]).size).toBe(1);

    const ctxMissing = await load(missing);
    const ctxEmpty = await load(empty);
    const ctxFilled = await load(filled);
    expect(ctxEmpty).not.toBe(ctxMissing);
    expect(ctxFilled).not.toBe(ctxEmpty);
    expect(ctxMissing.stableDocs("docs-ja")).toEqual([]);
    expect(ctxEmpty.stableDocs("docs-ja")).toEqual([]);
    expect(ctxFilled.stableDocs("docs-ja")[0]?.data.title).toBe("JA");
  });

  it("separates version collection sets", async () => {
    const settings = {
      versions: [{ slug: "1.0", label: "1.0", docsDir: "src/content/docs-v1" }],
    } as unknown as Partial<Settings>;
    const load = createRouteContextLoader(payload(settings));
    const plain = await load(await viewOf(memory("A")));
    const versioned = await load(await viewOf(memory("A", { "docs-v-1.0": [guide("V1")] })));
    expect(versioned).not.toBe(plain);
    expect(plain.stableDocs("docs-v-1.0")).toEqual([]);
    expect(versioned.stableDocs("docs-v-1.0")[0]?.data.title).toBe("V1");
  });

  it("keeps at most four contexts and evicts the least recently used one", async () => {
    const load = createRouteContextLoader(payload());
    const providers = ["P0", "P1", "P2", "P3", "P4"].map((title) => memory(title));
    const views = await Promise.all(providers.map((provider) => viewOf(provider)));
    const ctx0 = await load(views[0]!);
    const ctx1 = await load(views[1]!);
    await load(views[2]!);
    await load(views[3]!);
    // Touch P0 so P1 becomes the least recently used entry.
    expect(await load(views[0]!)).toBe(ctx0);
    await load(views[4]!);
    expect(await load(views[0]!)).toBe(ctx0);
    const ctx1Again = await load(views[1]!);
    expect(ctx1Again).not.toBe(ctx1);
    expect(titleOf(ctx1Again)).toBe("P1");
  });
});

describe("createRouteContextLoader content observation", () => {
  const observations: ContentObservation[] = [];
  let previous: unknown;

  beforeEach(() => {
    observations.length = 0;
    const zfb = ((globalThis as { __zfb?: Record<string, unknown> }).__zfb ??= {});
    previous = zfb.contentObserver;
    zfb.contentObserver = (observation: ContentObservation) => observations.push(observation);
  });

  afterEach(() => {
    const zfb = (globalThis as { __zfb?: Record<string, unknown> }).__zfb!;
    zfb.contentObserver = previous;
  });

  it("lists on every call, including cache hits, and never prepares or reads sources", async () => {
    const provider = memory("A");
    const load = createRouteContextLoader(payload());
    const view = await viewOf(provider);
    await load(view);
    await load(view);
    await load(await viewOf(provider));
    expect(observations.map((o) => `${o.kind}:${o.collection}`)).toEqual([
      "list:docs",
      "list:docs",
      "list:docs",
    ]);
    expect(provider.prepareCount).toBe(0);
  });
});

describe("createRouteContextLoader with the native host provider", () => {
  let previousHost: unknown;

  beforeEach(() => {
    previousHost = (globalThis as { __zfbHost?: unknown }).__zfbHost;
  });

  afterEach(() => {
    (globalThis as { __zfbHost?: unknown }).__zfbHost = previousHost;
  });

  it("misses safely when the host opens a new generation at the same revision", async () => {
    let opens = 0;
    (globalThis as { __zfbHost?: unknown }).__zfbHost = {
      content: async (operation: string) => {
        if (operation !== "open") throw new Error(`unexpected ${operation}`);
        opens += 1;
        return JSON.stringify({
          ok: true,
          value: {
            revision: "r1",
            collections: {
              docs: [
                { id: "guide", data: { title: "H" }, format: "md", path: "guide.md", digest: "sha256:h" },
              ],
            },
          },
        });
      },
    };
    const provider = createHostRuntimeProvider({ name: "files", collections: ["docs"] });
    const load = createRouteContextLoader(payload());
    const first = await load(await viewOf(provider));
    const second = await load(await viewOf(provider));
    expect(opens).toBe(2);
    expect(titleOf(first)).toBe("H");
    expect(titleOf(second)).toBe("H");
    // Each open() is a new generation with new list arrays; ownership cannot
    // be proven from the public API, so the loader rebuilds instead of sharing.
    expect(second).not.toBe(first);
  });
});

describe("createChromeLoader isolation", () => {
  it("returns each provider's own route context and chrome", async () => {
    const a = await viewOf(memory("A"));
    const b = await viewOf(memory("B"));
    const load = createChromeLoader(payload());
    const pageA = await load(a);
    const pageB = await load(b);
    expect(titleOf(pageA.routeCtx)).toBe("A");
    expect(titleOf(pageB.routeCtx)).toBe("B");
    expect(pageB.chrome).not.toBe(pageA.chrome);
    const pageAAgain = await load(a);
    expect(pageAAgain.routeCtx).toBe(pageA.routeCtx);
    expect(pageAAgain.chrome).toBe(pageA.chrome);
  });
});
