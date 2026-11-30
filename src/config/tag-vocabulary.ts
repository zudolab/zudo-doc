import type { TagCliConfig } from "@takazudo/zudo-doc/tags-audit";
import type { TagVocabularyEntry } from "@takazudo/zudo-doc/settings";
import { settings } from "./settings";

/**
 * Tag vocabulary for this documentation base.
 *
 * `id` is the stable machine identifier that frontmatter `tags` reference and
 * that tag-page URLs use verbatim (`/docs/tags/<id>/`). IDs must match
 * `^[a-z0-9]+(?:-[a-z0-9]+)*$`. `label` (plus optional `locales.<code>.label`)
 * is display text only — it may contain spaces, punctuation and Unicode and
 * never affects identity, membership or URLs.
 *
 * `group` is explicit classification metadata (the footer taglist columns):
 * - `topic`  — subject-matter tags (ai, search, i18n, …)
 * - `type`   — content-type tags (guide, reference, tutorial)
 * - `level`  — reader-level tags (beginner, advanced)
 *
 * Renaming an ID changes its URL: update every referencing page in the same
 * change. There are no aliases or redirects for retired IDs.
 */
export const tagVocabulary: readonly TagVocabularyEntry[] = [
  // ── topic ─────────────────────────────────────────────────────────
  {
    id: "ai",
    label: "AI",
    description: "AI assistant, chat worker, LLM integration.",
    group: "topic",
    locales: { ja: { description: "AI アシスタント、チャットワーカー、LLM 連携。" } },
  },
  {
    id: "cloudflare-worker",
    label: "Cloudflare Worker",
    description: "Cloudflare Workers used by zudo-doc features.",
    group: "topic",
    locales: { ja: { description: "zudo-doc の機能が使う Cloudflare Workers。" } },
  },
  {
    id: "content",
    label: "Content",
    description: "Authoring content, frontmatter, MDX conventions.",
    group: "topic",
    locales: {
      ja: { label: "コンテンツ", description: "コンテンツ執筆、フロントマター、MDX の規約。" },
    },
  },
  {
    id: "customization",
    label: "Customization",
    description: "Theme, layout, and navigation customization.",
    group: "topic",
    locales: {
      ja: { label: "カスタマイズ", description: "テーマ、レイアウト、ナビゲーションのカスタマイズ。" },
    },
  },
  {
    id: "design-system",
    label: "Design System",
    description: "Design tokens, color schemes, typography rules.",
    group: "topic",
    locales: {
      ja: { label: "デザインシステム", description: "デザイントークン、カラースキーム、タイポグラフィ規則。" },
    },
  },
  {
    id: "doc-history",
    label: "Doc History",
    description: "Per-document git history tracking.",
    group: "topic",
    locales: {
      ja: { label: "ドキュメント履歴", description: "ドキュメントごとの git 履歴の追跡。" },
    },
  },
  {
    id: "i18n",
    label: "i18n",
    description: "Internationalization and locale routing.",
    group: "topic",
    locales: {
      ja: { label: "多言語対応", description: "国際化とロケールごとのルーティング。" },
    },
  },
  {
    id: "search",
    label: "Search",
    description: "Search UI, indexing, and worker API.",
    group: "topic",
    locales: {
      ja: { label: "検索", description: "検索 UI、インデックス作成、ワーカー API。" },
    },
  },
  {
    id: "seo",
    label: "SEO",
    description: "Search engine optimization, social share cards, and sitemaps.",
    group: "topic",
    locales: { ja: { description: "検索エンジン最適化、SNS 共有カード、サイトマップ。" } },
  },

  // ── type ──────────────────────────────────────────────────────────
  {
    id: "type-guide",
    label: "Guide",
    description: "Task-oriented walkthrough of a feature.",
    group: "type",
    locales: { ja: { label: "ガイド", description: "機能の使い方を説明するガイド。" } },
  },
  {
    id: "type-reference",
    label: "Reference",
    description: "Exhaustive reference material for a subsystem.",
    group: "type",
    locales: {
      ja: { label: "リファレンス", description: "サブシステムを網羅的に説明するリファレンス。" },
    },
  },
  {
    id: "type-tutorial",
    label: "Tutorial",
    description: "Step-by-step learn-by-doing content.",
    group: "type",
    locales: {
      ja: { label: "チュートリアル", description: "手を動かしながら段階的に学ぶコンテンツ。" },
    },
  },

  // ── level ─────────────────────────────────────────────────────────
  {
    id: "level-beginner",
    label: "Beginner",
    description: "Introductory material; no prior knowledge assumed.",
    group: "level",
    locales: { ja: { label: "初級", description: "前提知識を必要としない入門向けの内容。" } },
  },
  {
    id: "level-advanced",
    label: "Advanced",
    description: "Assumes familiarity with the underlying concepts.",
    group: "level",
    locales: { ja: { label: "上級", description: "基礎となる概念を理解している読者向けの内容。" } },
  },
];

const tagCliConfig = {
  contentDirs: [
    settings.docsDir,
    ...Object.values(settings.locales).map((locale) => locale.dir),
  ],
  vocabulary: tagVocabulary,
  governance: settings.tagGovernance,
  // Vocabulary metadata availability; governance decides membership findings.
  vocabularyActive: settings.tagVocabulary,
} satisfies TagCliConfig;

export default tagCliConfig;
