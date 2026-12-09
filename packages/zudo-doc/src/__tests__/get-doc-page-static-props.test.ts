import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, expectTypeOf, it } from "vitest";
import {
  createContentRuntime,
  createMemoryProvider,
  type ContentHeading,
  type ContentView,
  type StaticPropsContext,
} from "@takazudo/zfb/content";
import type {
  DocPageAutoIndexProps,
  DocPageFrontmatter,
  DocRouteEntryProps,
  DocRouteProps,
} from "@takazudo/zudo-doc/doc-page-props";
import {
  getDocPageStaticProps,
  type DocPageStaticPropsContext,
  type DocPageTocSettings,
  type PreparedDocPageProps,
} from "@takazudo/zudo-doc/route-context";

// Compile-time regression for #4875. These calls are the public contract:
// both DocRouteProps variants, a paths() item, a locale intersection, and a
// zfb StaticPropsContext. None of them cast props.

type Input = Parameters<typeof getDocPageStaticProps>[0];
type IsAny<T> = 0 extends 1 & T ? true : false;

declare const content: ContentView;
declare const ctx: StaticPropsContext;
declare const entryProps: DocRouteEntryProps;
declare const autoProps: DocPageAutoIndexProps;
declare const routeProps: DocRouteProps;
declare const withLocale: DocRouteProps & { locale: string };
declare const toc: DocPageTocSettings;
declare const pathsResult: ReadonlyArray<{
  params: { slug: string[] };
  props: DocRouteProps;
}>;

/** Typechecked and never called. `declare` bindings are erased, so calling them at load would throw. */
export function compileTimeContract(): void {
  void getDocPageStaticProps(ctx, toc);
  void getDocPageStaticProps({ content, props: entryProps }, toc);
  void getDocPageStaticProps({ content, props: autoProps }, toc);
  void getDocPageStaticProps({ content, props: routeProps }, toc);
  void getDocPageStaticProps({ content, props: withLocale }, toc);
  const aliasItem = pathsResult[0];
  if (aliasItem) void getDocPageStaticProps({ content, props: aliasItem.props }, toc);
}

type _InputMatchesNamed = Input extends DocPageStaticPropsContext
  ? DocPageStaticPropsContext extends Input
    ? true
    : false
  : false;
type _ContextAssignable = StaticPropsContext extends DocPageStaticPropsContext ? true : false;
type _EntryAssignable = DocRouteEntryProps extends DocPageStaticPropsContext["props"] ? true : false;
type _AutoAssignable = DocPageAutoIndexProps extends DocPageStaticPropsContext["props"] ? true : false;
type _LocaleAssignable = DocRouteProps & { locale: string } extends DocPageStaticPropsContext["props"]
  ? true
  : false;
type _PropsNotAny = IsAny<DocPageStaticPropsContext["props"]> extends false ? true : false;
type _Result = Awaited<ReturnType<typeof getDocPageStaticProps>> extends {
  props: PreparedDocPageProps | Record<string, never>;
}
  ? true
  : false;

const _types = {
  input: true as _InputMatchesNamed,
  context: true as _ContextAssignable,
  entry: true as _EntryAssignable,
  auto: true as _AutoAssignable,
  locale: true as _LocaleAssignable,
  notAny: true as _PropsNotAny,
  result: true as _Result,
};

const headings: readonly ContentHeading[] = [
  { depth: 2, text: "Intro", slug: "intro" },
  { depth: 5, text: "Deep", slug: "deep" },
  { depth: 2, text: "Blank", slug: "" },
  { depth: 3, text: "Detail", slug: "detail" },
];

function guideCorpus() {
  const provider = createMemoryProvider({
    collections: {
      docs: [
        {
          id: "guide",
          data: { title: "Guide" },
          prepared: {
            kind: "static",
            document: { tags: ["p"], components: [], root: ["Guide body"] },
            headings,
          },
        },
        {
          id: "other",
          data: { title: "Other" },
          prepared: {
            kind: "static",
            document: { tags: ["p"], components: [], root: ["Other body"] },
            headings: [{ depth: 2, text: "Other", slug: "other" }],
          },
        },
      ],
    },
  });
  return provider;
}

async function openGuide() {
  const provider = guideCorpus();
  const contentView = await createContentRuntime({ providers: [provider] }).view();
  const listed = await contentView.list<"docs", DocPageFrontmatter>("docs");
  const entry = listed.find((item) => item.id === "guide");
  if (!entry) throw new Error("missing guide entry");
  const entryRoute: DocRouteEntryProps = {
    kind: "entry",
    entry,
    breadcrumbs: [],
    prev: null,
    next: null,
  };
  return { provider, content: contentView, entryRoute };
}

const autoRoute: DocPageAutoIndexProps = {
  kind: "autoIndex",
  autoIndex: {
    slug: "guides",
    label: "Guides",
    position: 1,
    hasPage: false,
    children: [],
  },
  breadcrumbs: [],
  prev: null,
  next: null,
};

describe("getDocPageStaticProps route props (#4875)", () => {
  it("keeps both props variants and StaticPropsContext assignable, and not any", () => {
    expectTypeOf(_types.input).toEqualTypeOf<true>();
    expectTypeOf(_types.context).toEqualTypeOf<true>();
    expectTypeOf(_types.entry).toEqualTypeOf<true>();
    expectTypeOf(_types.auto).toEqualTypeOf<true>();
    expectTypeOf(_types.locale).toEqualTypeOf<true>();
    expectTypeOf(_types.notAny).toEqualTypeOf<true>();
    expectTypeOf(_types.result).toEqualTypeOf<true>();
    expectTypeOf<DocRouteEntryProps>().toMatchTypeOf<DocPageStaticPropsContext["props"]>();
    expectTypeOf<DocPageAutoIndexProps>().toMatchTypeOf<DocPageStaticPropsContext["props"]>();
    expectTypeOf<StaticPropsContext>().toMatchTypeOf<DocPageStaticPropsContext>();
    expectTypeOf(compileTimeContract).toBeFunction();
  });

  it("publishes the corrected signature on the emitted declaration", () => {
    const dts = readFileSync(
      resolve(import.meta.dirname, "../../dist/route-context/index.d.ts"),
      "utf8",
    );
    expect(dts).toContain("export type DocPageStaticPropsContext = {");
    expect(dts).toContain("props: DocRouteProps | StaticPropsContext[\"props\"];");
    expect(dts).toContain("ctx: DocPageStaticPropsContext");
    expect(dts).not.toContain(
      'getDocPageStaticProps(ctx: Pick<StaticPropsContext, "content" | "props">',
    );
  });

  it("prepares the matched entry and selects TOC headings", async () => {
    const { provider, content: contentView, entryRoute } = await openGuide();
    const result = await getDocPageStaticProps(
      { content: contentView, props: entryRoute },
      { tocMinDepth: 2, tocMaxDepth: 3 },
    );
    expect(provider.prepareCount).toBe(1);
    expect(result.props).toEqual({
      prepared: expect.objectContaining({
        representation: "static",
        meta: expect.objectContaining({ id: "guide", collection: "docs" }),
        headings,
      }),
      headings: [
        { depth: 2, slug: "intro", text: "Intro" },
        { depth: 3, slug: "detail", text: "Detail" },
      ],
    });
  });

  it("prepares an alias paths() item, including an extra locale field, with no cast", async () => {
    const { provider, content: contentView, entryRoute } = await openGuide();
    const localized: DocRouteProps & { locale: string } = { ...entryRoute, locale: "ja" };
    const items = [{ params: { slug: [] as string[] }, props: localized }];
    const item = items.find((entry) => entry.params.slug.length === 0);
    if (!item) throw new Error("missing alias item");
    const result = await getDocPageStaticProps(
      { content: contentView, props: item.props },
      { tocMinDepth: 2, tocMaxDepth: 3 },
    );
    expect(provider.prepareCount).toBe(1);
    expect("prepared" in result.props && result.props.prepared.meta.id).toBe("guide");
    expect("headings" in result.props && result.props.headings).toEqual([
      { depth: 2, slug: "intro", text: "Intro" },
      { depth: 3, slug: "detail", text: "Detail" },
    ]);
  });

  it("returns an empty added-props object for an auto-index and does not prepare", async () => {
    const { provider, content: contentView } = await openGuide();
    const result = await getDocPageStaticProps(
      { content: contentView, props: autoRoute },
      { tocMinDepth: 2, tocMaxDepth: 3 },
    );
    expect(result).toEqual({ props: {} });
    expect(provider.prepareCount).toBe(0);
  });

  it("still accepts a StaticPropsContext and ignores a non-entry record", async () => {
    const { provider, content: contentView, entryRoute } = await openGuide();
    // zfb's props field is still a string-indexed record. Building that
    // context is the engine boundary; the call itself takes the context as-is.
    const ctx: StaticPropsContext = {
      content: contentView,
      params: { slug: "" },
      request: new Request("https://example.test/docs/"),
      props: entryRoute as unknown as StaticPropsContext["props"],
    };
    const prepared = await getDocPageStaticProps(ctx, { tocMinDepth: 2, tocMaxDepth: 4 });
    expect(provider.prepareCount).toBe(1);
    expect("prepared" in prepared.props && prepared.props.prepared.meta.id).toBe("guide");

    const skipped = await getDocPageStaticProps(
      { content: contentView, props: { kind: "autoIndex" } },
      {},
    );
    expect(skipped).toEqual({ props: {} });
    expect(provider.prepareCount).toBe(1);
  });
});
