/** @jsxRuntime automatic */
import type { JSX } from "@takazudo/zfb/zudo-react/jsx-runtime";
import { remapVersionedHrefs } from "../nav-data-prep/index.js";
import {
  NoteTrayIndex,
  type NoteTrayIndexItem,
  type NoteTrayIndexStyle,
} from "../nav-indexing/index.js";
import { findContainingNoteTray, getNoteTrayItems } from "../note-tray-model/index.js";
import type { DateFormatSetting } from "../settings.js";
import { resolveDateFormats } from "../date-format-resolve/index.js";
import type { TagView } from "../tag-helpers/index.js";

export interface NoteTrayIndexNode extends NoteTrayIndexItem {
  shape?: "note-tray";
  sortOrder?: "asc" | "desc";
  noteTrayDated?: boolean;
  children: NoteTrayIndexNode[];
}

export interface NoteTrayIndexDoc {
  id: string;
  data: {
    slug?: string;
    tags?: string[];
  };
}

export interface NoteTrayIndexSource {
  navDocs: NoteTrayIndexDoc[];
  categoryMeta: Map<string, unknown>;
}

export interface NoteTrayIndexWrapperProps {
  style?: NoteTrayIndexStyle;
  showDate?: boolean;
  category?: string;
  lang?: string;
  currentVersion?: string;
  currentSlug?: string;
}

export interface NoteTrayIndexDeps {
  defaultLocale: string;
  docTags: boolean;
  resolveNavSource: (
    lang: string,
    currentVersion: string | undefined,
    options?: { applyDefaultLocaleOnlyFilter?: boolean; keepUnlisted?: boolean },
  ) => NoteTrayIndexSource;
  buildNavTree: (
    docs: NoteTrayIndexDoc[],
    locale: string,
    categoryMeta: Map<string, unknown>,
  ) => NoteTrayIndexNode[];
  findNode: (tree: NoteTrayIndexNode[], slug: string) => NoteTrayIndexNode | undefined;
  toRouteSlug: (slug: string) => string;
  /** Validate + de-duplicate a doc's tag IDs (authored order preserved). */
  resolvePageTags: (ids: readonly string[], where?: string) => string[];
  /** `{ id, label, href }` view of a tag ID in a locale. */
  tagView: (id: string, locale: string) => TagView;
  t: (key: string, locale: string) => string;
  versionedDocsUrl: (slug: string, versionSlug: string, lang: string) => string;
  /**
   * The raw `dateFormat` setting (`ctx.settings.dateFormat`). Resolved for the
   * render locale and handed to `<NoteTrayIndex>` as `dateFormats`; the
   * note-tray parts are plain prop-driven components with no ChromeContext of
   * their own, so this prop chain is their only route to the setting (#4075).
   * Optional — omitted means every role resolves to `"locale"`.
   */
  dateFormat?: DateFormatSetting;
}

export function createNoteTrayIndexWrapper(
  deps: NoteTrayIndexDeps,
): (props: NoteTrayIndexWrapperProps) => JSX.Element | null {
  return function NoteTrayIndexWrapper({
    style = "index",
    showDate = false,
    category,
    lang = deps.defaultLocale,
    currentVersion,
    currentSlug,
  }: NoteTrayIndexWrapperProps): JSX.Element | null {
    const source = deps.resolveNavSource(lang, currentVersion, { keepUnlisted: true });
    const rawTree = deps.buildNavTree(source.navDocs, lang, source.categoryMeta);
    const tree = currentVersion
      ? remapVersionedHrefs(rawTree, currentVersion, lang, deps.versionedDocsUrl)
      : rawTree;
    const tray = category
      ? deps.findNode(tree, category)
      : currentSlug
        ? findContainingNoteTray(tree, currentSlug)
        : undefined;

    if (!tray || tray.shape !== "note-tray") return null;

    const docsBySlug = new Map(
      source.navDocs.map((doc) => [doc.data.slug ?? deps.toRouteSlug(doc.id), doc]),
    );
    const items = getNoteTrayItems(tray).map((item): NoteTrayIndexItem => {
      const doc = docsBySlug.get(item.slug);
      return {
        ...item,
        tagLinks: deps.docTags
          ? deps
              .resolvePageTags(doc?.data.tags ?? [], `the frontmatter of "${doc?.id ?? item.slug}"`)
              .map((id) => deps.tagView(id, lang))
          : undefined,
      };
    });

    return (
      <NoteTrayIndex
        items={items}
        style={style}
        showDate={showDate}
        locale={lang}
        updatedLabel={deps.t("doc.updated", lang)}
        dated={tray.noteTrayDated === true}
        order={tray.sortOrder ?? "asc"}
        tagLabels={{
          tags: deps.t("doc.tags", lang),
          taggedWith: deps.t("doc.taggedWith", lang),
        }}
        dateFormats={resolveDateFormats(deps.dateFormat, lang)}
      />
    );
  };
}
