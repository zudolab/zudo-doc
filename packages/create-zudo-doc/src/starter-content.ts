import type { StarterContentKind } from "./templates.js";
import { pmRunCommand } from "./utils.js";

export type PackageManager = "pnpm" | "npm" | "yarn" | "bun";

export interface StarterContentContext {
  /** Display name, e.g. "My docs". Escaped before it reaches Markdown prose. */
  siteName: string;
  packageManager: PackageManager;
  /** Whether the generated site ships the search feature. */
  search: boolean;
}

export interface StarterDoc {
  /** Path relative to the locale's content directory. */
  path: string;
  content: string;
}

/**
 * `legacy` is the pre-template three-page Getting Started output. It is kept
 * for callers that omit `template` and is deliberately not a public template.
 */
export type StarterContentSelection = StarterContentKind | "legacy";

/** Only `en` and `ja` have authored prose; other locales use English. */
export type StarterLang = "en" | "ja";

export function starterLang(locale: string): StarterLang {
  return locale === "ja" ? "ja" : "en";
}

/** Context handed to the builders: `siteName` is MDX-escaped for prose. */
interface SafeContext extends StarterContentContext {
  rawSiteName: string;
}

/** A double-quoted YAML scalar; JSON string syntax is valid YAML. */
function yamlString(value: string): string {
  return JSON.stringify(value);
}

/** Escape characters that Markdown or MDX would interpret in inline prose. */
export function escapeMdxText(text: string): string {
  return text.replace(/[\\`*_{}[\]()<>#+!|~]/g, (char) => `\\${char}`);
}

const PRIMARY_CONTENT_DIR = "src/content/docs";

/**
 * Build the starter pages for one locale. `contentDir` is that locale's
 * content directory; file paths quoted in the prose point at it.
 */
export function buildStarterDocs(
  selection: StarterContentSelection,
  locale: string,
  ctx: StarterContentContext,
  contentDir: string = PRIMARY_CONTENT_DIR,
): StarterDoc[] {
  const lang = starterLang(locale);
  const safe: SafeContext = {
    ...ctx,
    siteName: escapeMdxText(ctx.siteName),
    rawSiteName: ctx.siteName,
  };
  const docs =
    selection === "legacy"
      ? legacyDocs(lang, safe)
      : selection === "minimal"
        ? minimalDocs(lang, safe)
        : standardDocs(lang, safe);
  if (contentDir === PRIMARY_CONTENT_DIR) return docs;
  return docs.map((doc) => ({
    path: doc.path,
    content: doc.content.replaceAll(`${PRIMARY_CONTENT_DIR}/`, `${contentDir}/`),
  }));
}

/** Every top-level category the Standard content creates, in order. */
export const STANDARD_CATEGORIES = [
  { slug: "getting-started", label: "Getting Started", labelKey: "nav.gettingStarted" },
  { slug: "guides", label: "Guides", labelKey: "nav.guides" },
  { slug: "components", label: "Components", labelKey: "nav.components" },
] as const;

export const STANDARD_SITE_DESCRIPTION: Record<StarterLang, string> = {
  en: "A place for your project's documentation, guides, and examples.",
  ja: "プロジェクトのドキュメント、ガイド、サンプルをまとめる場所です。",
};

// ---------------------------------------------------------------------------
// Legacy (omitted template)
// ---------------------------------------------------------------------------

function legacyDocs(lang: StarterLang, ctx: SafeContext): StarterDoc[] {
  const { siteName } = ctx;
  if (lang === "ja") {
    return [
      {
        path: "getting-started/index.mdx",
        content: `---
title: はじめに
sidebar_position: 1
---

ドキュメントへようこそ。以下のトピックから始めてください。

<CategoryNav category="getting-started" />
`,
      },
      {
        path: "getting-started/introduction.mdx",
        content: `---
title: はじめに
sidebar_position: 1
---

## ${siteName} とは？

${siteName} は [zudo-doc](https://github.com/zudolab/zudo-doc) で構築されたドキュメントサイトです。zfb・zudo-react・zudo-wind・MDX を使ったミニマルなドキュメントフレームワークです。

## 主な機能

- MDX によるリッチなコンポーネントサポート
- zfb による高速な静的サイト生成
- zudo-wind のユーティリティ、パッケージ管理のリセットとデザイントークン（\`zfb.config.ts\` でプリセットを調整できます）
- i18n・検索などオプション機能も充実
`,
      },
      {
        path: "getting-started/installation.mdx",
        content: `---
title: インストール
sidebar_position: 2
---

## 動作要件

- **Node.js 26.15.0** 以降
- pnpm（推奨）、npm、yarn、または bun

## 新しいプロジェクトを作成する

スキャフォールドツールを実行して新しいプロジェクトを作成します：

\`\`\`sh
pnpm create zudo-doc my-docs
\`\`\`

## 開発サーバーを起動する

\`\`\`sh
cd my-docs
pnpm install
pnpm dev
\`\`\`

[http://localhost:4321](http://localhost:4321) を開いてドキュメントを確認してください。
`,
      },
    ];
  }
  return [
    {
      path: "getting-started/index.mdx",
      content: `---
title: Getting Started
sidebar_position: 1
---

Welcome to ${siteName}. Choose a topic below to get started.

<CategoryNav category="getting-started" />
`,
    },
    {
      path: "getting-started/introduction.mdx",
      content: `---
title: Introduction
sidebar_position: 1
---

## What is ${siteName}?

${siteName} is a documentation site built with [zudo-doc](https://github.com/zudolab/zudo-doc), a minimal documentation framework powered by zfb, zudo-react, zudo-wind, and MDX.

## Key Features

- MDX authoring with rich component support
- Fast static site generation via zfb
- zudo-wind utilities, package-owned reset, and design tokens; customize the wind preset in \`zfb.config.ts\`
- Optional i18n, search, and more
`,
    },
    {
      path: "getting-started/installation.mdx",
      content: `---
title: Installation
sidebar_position: 2
---

## Requirements

- **Node.js 26.15.0** or later
- pnpm (recommended), npm, yarn, or bun

## Create a New Project

Run the scaffolding tool to create a new project:

\`\`\`sh
pnpm create zudo-doc my-docs
\`\`\`

## Start the Dev Server

\`\`\`sh
cd my-docs
pnpm install
pnpm dev
\`\`\`

Open [http://localhost:4321](http://localhost:4321) to view your docs.
`,
    },
  ];
}

// ---------------------------------------------------------------------------
// Minimal
// ---------------------------------------------------------------------------

function minimalDocs(lang: StarterLang, ctx: SafeContext): StarterDoc[] {
  const { siteName } = ctx;
  const sample = `\`\`\`mdx title="src/content/docs/getting-started/first-page.mdx"
---
title: My First Page
sidebar_position: 2
---

Hello, world!
\`\`\``;
  if (lang === "ja") {
    return [
      {
        path: "getting-started/index.mdx",
        content: `---
title: はじめに
description: ${yamlString(`${ctx.rawSiteName} の最初のページです。`)}
sidebar_position: 1
---

${siteName} へようこそ。

これは最初のドキュメントページです。この文章をプロジェクトの紹介に書き換えてください。

## このページを編集する

エディターで \`src/content/docs/getting-started/index.mdx\` を開き、変更を保存してください。

## ページを追加する

次の内容で \`src/content/docs/getting-started/first-page.mdx\` を作成します。

${sample}

新しいページがサイドバーに表示されます。
`,
      },
    ];
  }
  return [
    {
      path: "getting-started/index.mdx",
      content: `---
title: Getting Started
description: ${yamlString(`The first page of ${ctx.rawSiteName}.`)}
sidebar_position: 1
---

Welcome to ${siteName}.

This is your first documentation page. Replace this text with an introduction to your project.

## Edit this page

Open \`src/content/docs/getting-started/index.mdx\` in your editor and save your changes.

## Add a page

Create \`src/content/docs/getting-started/first-page.mdx\` with the following content.

${sample}

Your new page will appear in the sidebar.
`,
    },
  ];
}

// ---------------------------------------------------------------------------
// Standard (shared by the Standard and Icon Navs templates)
// ---------------------------------------------------------------------------

const STANDARD_TREE = `src/content/docs/
├── getting-started/
│   ├── index.mdx
│   ├── introduction.mdx
│   └── installation.mdx
├── guides/
│   ├── index.mdx
│   ├── writing-pages.mdx
│   ├── organizing-navigation.mdx
│   └── customizing-your-site.mdx
└── components/
    ├── index.mdx
    ├── admonitions.mdx
    └── tabs.mdx`;

function installCommand(pm: PackageManager): string {
  return `${pm} install`;
}

function admonitionSamples(lang: StarterLang, search: boolean): string {
  if (lang === "ja") {
    return `:::note
開発中の変更は自動的に保存されます。
:::

:::tip
${search ? "検索ボックスを使うと、タイトルからページを探せます。" : "サイドバーを使うと、カテゴリーごとにページを探せます。"}
:::

:::warning
サイトを公開する前に、変更内容を確認してください。
:::`;
  }
  return `:::note
Changes are saved automatically during development.
:::

:::tip
${search ? "Use the search box to find a page by its title." : "Use the sidebar to find a page by its category."}
:::

:::warning
Review your changes before publishing your site.
:::`;
}

const TABS_SAMPLE = `<Tabs>
  <TabItem label="pnpm" value="pnpm" default>
    \`\`\`sh
    pnpm install
    \`\`\`
  </TabItem>
  <TabItem label="npm" value="npm">
    \`\`\`sh
    npm install
    \`\`\`
  </TabItem>
  <TabItem label="yarn" value="yarn">
    \`\`\`sh
    yarn install
    \`\`\`
  </TabItem>
  <TabItem label="Bun" value="bun">
    \`\`\`sh
    bun install
    \`\`\`
  </TabItem>
</Tabs>`;

const CONFIG_SAMPLE = (siteName: string) => `\`\`\`ts title="zfb.config.ts"
import { defineConfig } from "zfb/config";
import { zudoDoc } from "@takazudo/zudo-doc/config";

export default defineConfig(
  zudoDoc({
    siteName: ${JSON.stringify(siteName)},
    themePack: "graphite",
    colorMode: {
      defaultMode: "light",
      lightScheme: "Default Light",
      darkScheme: "Default Dark",
      respectPrefersColorScheme: true,
    },
    headerNav: [
      { label: "Getting Started", labelKey: "nav.gettingStarted", path: "/docs/getting-started", categoryMatch: "getting-started" },
      { label: "Guides", labelKey: "nav.guides", path: "/docs/guides", categoryMatch: "guides" },
      { label: "Components", labelKey: "nav.components", path: "/docs/components", categoryMatch: "components" },
    ],
    categoryIcons: {
      style: "rounded",
      bySlug: {
        "getting-started": "rocket",
        guides: "book-open",
        components: "components",
      },
      headerNav: true,
    },
  }),
);
\`\`\``;

const CONFIG_REFERENCE_URL = "https://zudo-doc.zudolab.dev/docs/guides/configuration/";
const CATEGORY_ICONS_URL = "https://zudo-doc.zudolab.dev/docs/guides/category-icons/";
const ICON_STYLES = "`fine-line`, `rounded`, `chisel`, `solid`, `duotone`, `folded`, `pixel`, `reverse`, `copper`, `prism`";

function standardDocs(lang: StarterLang, ctx: SafeContext): StarterDoc[] {
  return lang === "ja" ? standardDocsJa(ctx) : standardDocsEn(ctx);
}

function standardDocsEn(ctx: SafeContext): StarterDoc[] {
  const { siteName, packageManager: pm, search } = ctx;
  const run = (script: string) => pmRunCommand(pm, script);
  return [
    {
      path: "getting-started/index.mdx",
      content: `---
title: Getting Started
description: Set up your project and explore your first documentation site.
sidebar_position: 1
---

New here? Start with the introduction, then run the site locally and make your first change.

<CategoryNav category="getting-started" />
`,
    },
    {
      path: "getting-started/introduction.mdx",
      content: `---
title: Introduction
description: ${yamlString(`What ${ctx.rawSiteName} includes and where its content lives.`)}
sidebar_position: 1
---

${siteName} is a documentation site built with [zudo-doc](https://github.com/zudolab/zudo-doc). Its pages are written in MDX, so you can combine familiar Markdown syntax with interactive components.

## What's included

- **Navigation**: the header links to each category, and the sidebar lists every page in the current category.
${search ? "- **Search**: the search box in the header finds pages by title and content.\n" : ""}- **Light and dark themes**: the theme toggle in the header switches between them.
- **Sample pages**: guides and component examples you can edit or delete.

## Where to find your content

Every page is an \`.mdx\` file under \`src/content/docs/\`. Each directory is a category:

\`\`\`text
${STANDARD_TREE}
\`\`\`

## Where to go next

- [Installation](./installation.mdx): run the site locally and make a change.
- [Writing Pages](../guides/writing-pages.mdx): learn the page format.
- [Components](../components/index.mdx): explore richer building blocks.
`,
    },
    {
      path: "getting-started/installation.mdx",
      content: `---
title: Installation
description: Run your documentation site locally, make a change, and preview the result.
sidebar_position: 2
---

Run your documentation site locally, make a change, and preview the result.

## Install dependencies

\`\`\`sh
${installCommand(pm)}
\`\`\`

## Start the development server

\`\`\`sh
${run("dev")}
\`\`\`

Open [http://localhost:4321](http://localhost:4321) in your browser.

## Edit your first page

Open \`src/content/docs/getting-started/introduction.mdx\`, change a sentence, and save the file. The page in your browser updates automatically.

## Build for production

\`\`\`sh
${run("build")}
\`\`\`

The static site is written to \`dist/\`. Upload that directory to any static host.
`,
    },
    {
      path: "guides/index.mdx",
      content: `---
title: Guides
description: Learn how to write pages, organize content, and customize your site.
sidebar_position: 2
---

These guides cover the everyday tasks involved in maintaining your documentation.

<CategoryNav category="guides" />
`,
    },
    {
      path: "guides/writing-pages.mdx",
      content: `---
title: Writing Pages
description: Create a page with frontmatter, headings, tables, lists, links, and code.
sidebar_position: 1
---

This guide walks through a fictional page named **Keyboard Shortcuts**. The shortcuts below are examples only.

## Frontmatter

Each page starts with frontmatter. \`title\` is required, and \`sidebar_position\` sets the order in the sidebar.

\`\`\`mdx title="src/content/docs/guides/keyboard-shortcuts.mdx"
---
title: Keyboard Shortcuts
description: Work faster with keyboard shortcuts.
sidebar_position: 3
---
\`\`\`

## Headings

Start sections at \`##\`. The page title is rendered from frontmatter, and the table of contents lists \`##\` and \`###\` headings.

## Tables

| Action (example) | Shortcut (example) |
| --- | --- |
| Open search | \`/\` |
| Next page | \`n\` |
| Previous page | \`p\` |

## Ordered lists

1. Open the page you want to edit.
2. Make your change.
3. Save the file.

## Internal links

Link to another page with a relative path that includes the \`.mdx\` extension, for example [Organizing Navigation](./organizing-navigation.mdx). The link is checked at build time.

## Source

This is the Markdown for the table and list above:

\`\`\`md
| Action (example) | Shortcut (example) |
| --- | --- |
| Open search | \`/\` |

1. Open the page you want to edit.
2. Make your change.

See [Organizing Navigation](./organizing-navigation.mdx).
\`\`\`
`,
    },
    {
      path: "guides/organizing-navigation.mdx",
      content: `---
title: Organizing Navigation
description: Use directories, category indexes, and sidebar_position to shape the navigation.
sidebar_position: 2
---

The navigation follows the files in \`src/content/docs/\`.

## Directories are categories

Each directory becomes a category in the sidebar. This site has three:

\`\`\`text
${STANDARD_TREE}
\`\`\`

## Category indexes

An \`index.mdx\` file is the landing page for its category. Its \`title\` names the category, and its \`sidebar_position\` sets the category's place among the others. A \`<CategoryNav category="guides" />\` tag on an index lists the pages inside it.

## Ordering pages

Pages are sorted by \`sidebar_position\`, lowest first. Leave gaps or use decimals, such as \`2.5\`, to insert a page between two others without renumbering.

## Linking between pages

Use relative paths with the \`.mdx\` extension, such as \`[Tabs](../components/tabs.mdx)\`. The build reports a broken link instead of publishing it.

## Site tree

\`<SiteTreeNav />\` renders every category and page. Here is the live tree for this site:

<SiteTreeNav />
`,
    },
    {
      path: "guides/customizing-your-site.mdx",
      content: `---
title: Customizing Your Site
description: Change the site name, theme, color scheme, and category navigation.
sidebar_position: 3
---

All settings live in \`zfb.config.ts\`, inside the \`zudoDoc({...})\` call.

## Changing the site name

Set \`siteName\`. It appears in the header and in page titles.

## Changing theme and color scheme

\`themePack\` selects the visual theme. \`colorMode\` controls the light and dark color schemes and which one is shown first.

## Customizing category navigation

\`headerNav\` lists the links in the header. \`categoryMatch\` ties each link to a category directory, so the sidebar shows that category's pages.

\`categoryIcons\` puts an icon in front of top-level categories on the home page, in the sidebar, and in the site tree. To enable it, add the setting with one \`style\` and a \`bySlug\` map from category directory to icon name. To change an icon, edit its name; to change the look of every icon, change \`style\` to one of ${ICON_STYLES}. Add \`headerNav: true\` to also show each icon in the header link whose \`categoryMatch\` names that category. To remove the icons, delete the setting.

## Example

${CONFIG_SAMPLE(ctx.rawSiteName)}

See the [configuration reference](${CONFIG_REFERENCE_URL}) and the [Category Icons guide](${CATEGORY_ICONS_URL}) for every option.
`,
    },
    {
      path: "components/index.mdx",
      content: `---
title: Components
description: Explore reusable components for richer documentation.
sidebar_position: 3
---

Use components alongside Markdown to highlight important information and organize related examples.

<CategoryNav category="components" />
`,
    },
    {
      path: "components/admonitions.mdx",
      content: `---
title: Admonitions
description: Highlight notes, tips, and warnings.
sidebar_position: 1
---

Admonitions call out information that readers should not miss.

## Example

${admonitionSamples("en", search)}

## Source

\`\`\`md
${admonitionSamples("en", search)}
\`\`\`
`,
    },
    {
      path: "components/tabs.mdx",
      content: `---
title: Tabs
description: Switch between alternatives, such as package manager commands.
sidebar_position: 2
---

Tabs show one alternative at a time. \`<Tabs>\` and \`<TabItem>\` are available in every page without an import.

## Example

${TABS_SAMPLE}

## Source

\`\`\`\`mdx
${TABS_SAMPLE}
\`\`\`\`

The \`default\` prop selects the tab that is shown first.
`,
    },
  ];
}

function standardDocsJa(ctx: SafeContext): StarterDoc[] {
  const { siteName, packageManager: pm, search } = ctx;
  const run = (script: string) => pmRunCommand(pm, script);
  return [
    {
      path: "getting-started/index.mdx",
      content: `---
title: はじめに
description: プロジェクトをセットアップして、最初のドキュメントサイトを確認します。
sidebar_position: 1
---

はじめての方は、まず概要を読み、サイトをローカルで起動して最初の変更を加えてみましょう。

<CategoryNav category="getting-started" />
`,
    },
    {
      path: "getting-started/introduction.mdx",
      content: `---
title: 概要
description: ${yamlString(`${ctx.rawSiteName} に含まれるものと、コンテンツの置き場所。`)}
sidebar_position: 1
---

${siteName} は [zudo-doc](https://github.com/zudolab/zudo-doc) で構築されたドキュメントサイトです。ページは MDX で書かれているため、使い慣れた Markdown 記法とインタラクティブなコンポーネントを組み合わせられます。

## 含まれるもの

- **ナビゲーション**：ヘッダーから各カテゴリーへ移動でき、サイドバーには現在のカテゴリーのページが一覧表示されます。
${search ? "- **検索**：ヘッダーの検索ボックスで、タイトルや本文からページを探せます。\n" : ""}- **ライトテーマとダークテーマ**：ヘッダーのテーマ切り替えで切り替えられます。
- **サンプルページ**：編集や削除が自由なガイドとコンポーネントの例です。

## コンテンツの置き場所

すべてのページは \`src/content/docs/\` 以下の \`.mdx\` ファイルです。ディレクトリがそれぞれカテゴリーになります。

\`\`\`text
${STANDARD_TREE}
\`\`\`

## 次に読むページ

- [インストール](./installation.mdx)：サイトをローカルで起動して変更を加えます。
- [ページの書き方](../guides/writing-pages.mdx)：ページの書式を学びます。
- [コンポーネント](../components/index.mdx)：表現力を高める部品を確認します。
`,
    },
    {
      path: "getting-started/installation.mdx",
      content: `---
title: インストール
description: ドキュメントサイトをローカルで起動し、変更を加えて結果を確認します。
sidebar_position: 2
---

ドキュメントサイトをローカルで起動し、変更を加えて結果を確認します。

## 依存関係をインストールする

\`\`\`sh
${installCommand(pm)}
\`\`\`

## 開発サーバーを起動する

\`\`\`sh
${run("dev")}
\`\`\`

ブラウザーで [http://localhost:4321](http://localhost:4321) を開きます。

## 最初のページを編集する

\`src/content/docs/getting-started/introduction.mdx\` を開き、文章を変更して保存します。ブラウザーのページが自動的に更新されます。

## 本番用にビルドする

\`\`\`sh
${run("build")}
\`\`\`

静的サイトは \`dist/\` に出力されます。このディレクトリを任意の静的ホスティングにアップロードしてください。
`,
    },
    {
      path: "guides/index.mdx",
      content: `---
title: ガイド
description: ページの書き方、コンテンツの整理、サイトのカスタマイズを学びます。
sidebar_position: 2
---

ドキュメントを日々メンテナンスするための作業をまとめたガイドです。

<CategoryNav category="guides" />
`,
    },
    {
      path: "guides/writing-pages.mdx",
      content: `---
title: ページの書き方
description: フロントマター、見出し、表、リスト、リンク、コードを使ってページを作ります。
sidebar_position: 1
---

このガイドでは、**Keyboard Shortcuts** という架空のページを例に説明します。以下のショートカットはすべて例です。

## フロントマター

各ページはフロントマターから始まります。\`title\` は必須で、\`sidebar_position\` はサイドバーでの順番を決めます。

\`\`\`mdx title="src/content/docs/guides/keyboard-shortcuts.mdx"
---
title: Keyboard Shortcuts
description: Work faster with keyboard shortcuts.
sidebar_position: 3
---
\`\`\`

## 見出し

セクションは \`##\` から始めます。ページタイトルはフロントマターから表示され、目次には \`##\` と \`###\` の見出しが並びます。

## 表

| 操作（例） | ショートカット（例） |
| --- | --- |
| 検索を開く | \`/\` |
| 次のページ | \`n\` |
| 前のページ | \`p\` |

## 番号付きリスト

1. 編集したいページを開きます。
2. 変更を加えます。
3. ファイルを保存します。

## 内部リンク

別のページには \`.mdx\` 拡張子を含む相対パスでリンクします。例：[ナビゲーションの整理](./organizing-navigation.mdx)。リンクはビルド時に検証されます。

## ソース

上の表とリストの Markdown は次のとおりです。

\`\`\`md
| 操作（例） | ショートカット（例） |
| --- | --- |
| 検索を開く | \`/\` |

1. 編集したいページを開きます。
2. 変更を加えます。

[ナビゲーションの整理](./organizing-navigation.mdx) を参照してください。
\`\`\`
`,
    },
    {
      path: "guides/organizing-navigation.mdx",
      content: `---
title: ナビゲーションの整理
description: ディレクトリ、カテゴリーのインデックス、sidebar_position でナビゲーションを組み立てます。
sidebar_position: 2
---

ナビゲーションは \`src/content/docs/\` のファイル構成に従います。

## ディレクトリがカテゴリーになる

各ディレクトリはサイドバーのカテゴリーになります。このサイトには 3 つあります。

\`\`\`text
${STANDARD_TREE}
\`\`\`

## カテゴリーのインデックス

\`index.mdx\` はカテゴリーのトップページです。\`title\` がカテゴリー名になり、\`sidebar_position\` がカテゴリー同士の並び順を決めます。インデックスに \`<CategoryNav category="guides" />\` を置くと、カテゴリー内のページが一覧表示されます。

## ページの並び順

ページは \`sidebar_position\` の小さい順に並びます。番号に間をあけるか、\`2.5\` のような小数を使えば、番号を振り直さずにページを挿入できます。

## ページ間のリンク

\`[タブ](../components/tabs.mdx)\` のように、\`.mdx\` 拡張子を含む相対パスを使います。リンク切れはそのまま公開されず、ビルド時に報告されます。

## サイトツリー

\`<SiteTreeNav />\` はすべてのカテゴリーとページを表示します。このサイトの実際のツリーは次のとおりです。

<SiteTreeNav />
`,
    },
    {
      path: "guides/customizing-your-site.mdx",
      content: `---
title: サイトのカスタマイズ
description: サイト名、テーマ、カラースキーム、カテゴリーのナビゲーションを変更します。
sidebar_position: 3
---

設定はすべて \`zfb.config.ts\` の \`zudoDoc({...})\` 呼び出しの中にあります。

## サイト名を変更する

\`siteName\` を設定します。ヘッダーとページタイトルに表示されます。

## テーマとカラースキームを変更する

\`themePack\` は見た目のテーマを選びます。\`colorMode\` はライトとダークのカラースキーム、および最初に表示するモードを決めます。

## カテゴリーのナビゲーションをカスタマイズする

\`headerNav\` はヘッダーのリンクを並べます。\`categoryMatch\` で各リンクをカテゴリーのディレクトリに結び付けると、サイドバーにそのカテゴリーのページが表示されます。

\`categoryIcons\` は、ホームページ、サイドバー、サイトツリーでトップレベルのカテゴリーの前にアイコンを表示します。有効にするには、1 つの \`style\` と、カテゴリーのディレクトリ名からアイコン名への \`bySlug\` を指定します。アイコンを変えるには名前を書き換え、すべてのアイコンの見た目を変えるには \`style\` を ${ICON_STYLES} のいずれかに変更します。\`headerNav: true\` を加えると、そのカテゴリーを \`categoryMatch\` に指定したヘッダーのリンクにもアイコンを表示します。アイコンをなくすには設定を削除します。

## 設定例

${CONFIG_SAMPLE(ctx.rawSiteName)}

すべてのオプションは[設定リファレンス](https://zudo-doc.zudolab.dev/ja/docs/guides/configuration/)と[カテゴリーアイコンのガイド](https://zudo-doc.zudolab.dev/ja/docs/guides/category-icons/)を参照してください。
`,
    },
    {
      path: "components/index.mdx",
      content: `---
title: コンポーネント
description: ドキュメントを豊かにする再利用可能なコンポーネントを確認します。
sidebar_position: 3
---

Markdown と一緒にコンポーネントを使うと、重要な情報を目立たせたり、関連する例を整理したりできます。

<CategoryNav category="components" />
`,
    },
    {
      path: "components/admonitions.mdx",
      content: `---
title: アドモニション
description: 注記、ヒント、警告を目立たせます。
sidebar_position: 1
---

アドモニションは、読み手に見落としてほしくない情報を強調します。

## 例

${admonitionSamples("ja", search)}

## ソース

\`\`\`md
${admonitionSamples("ja", search)}
\`\`\`
`,
    },
    {
      path: "components/tabs.mdx",
      content: `---
title: タブ
description: パッケージマネージャーのコマンドなど、選択肢を切り替えて表示します。
sidebar_position: 2
---

タブは選択肢を 1 つずつ表示します。\`<Tabs>\` と \`<TabItem>\` はインポートなしでどのページでも使えます。

## 例

${TABS_SAMPLE}

## ソース

\`\`\`\`mdx
${TABS_SAMPLE}
\`\`\`\`

\`default\` プロパティで最初に表示するタブを指定します。
`,
    },
  ];
}
