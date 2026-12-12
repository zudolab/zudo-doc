## 概要

`CategoryTreeNav`は、カテゴリの子ページをネストされたツリー形式のリンク（`ul > li > ul > li`パターン）で表示する、サーバーレンダリングのzudo-reactコンポーネントです。カードグリッドスタイルの`CategoryNav`の代替として、より深いネストを持つカテゴリに適したコンパクトな表示を提供します。

**Info**

`CategoryTreeNav`はすべてのMDXドキュメントページでグローバルに利用できます — インポートは不要です。アドモニションコンポーネント（`Note`、`Tip`など）と同様に、ドキュメントページルートで登録されています。

## ライブデモ

以下は`CategoryTreeNav`で「ガイド」カテゴリを表示した例です：

- [設定](https://zudo-doc.zudolab.dev/ja/docs/guides/configuration/)
- [カスタムコンポーネント](https://zudo-doc.zudolab.dev/ja/docs/guides/custom-components/)
- [フロントマター](https://zudo-doc.zudolab.dev/ja/docs/guides/frontmatter/)
- [サイドバー](https://zudo-doc.zudolab.dev/ja/docs/guides/sidebar/)
- [ノートトレイ](https://zudo-doc.zudolab.dev/ja/docs/guides/note-tray/)
- [編集上のナビゲーション](https://zudo-doc.zudolab.dev/ja/docs/guides/editorial-navigation/)
- [文書構造を維持する](https://zudo-doc.zudolab.dev/ja/docs/guides/maintaining-documentation-structure/)
- [ヘッダーナビゲーション](https://zudo-doc.zudolab.dev/ja/docs/guides/header-navigation/)
- [サイドバーフィルター](https://zudo-doc.zudolab.dev/ja/docs/guides/sidebar-filter/)
- [ヘッダー右側アイテム](https://zudo-doc.zudolab.dev/ja/docs/guides/header-right-items/)
- [サイト検索](https://zudo-doc.zudolab.dev/ja/docs/guides/search/)
- [タグ](https://zudo-doc.zudolab.dev/ja/docs/guides/tags/)
- [タグガバナンス](https://zudo-doc.zudolab.dev/ja/docs/guides/tag-governance/)
- [タグ監査](https://zudo-doc.zudolab.dev/ja/docs/guides/tags-audit/)
- [タグサジェスト](https://zudo-doc.zudolab.dev/ja/docs/guides/tags-suggest/)
- [フッタータグリスト](https://zudo-doc.zudolab.dev/ja/docs/guides/footer-taglist/)
- [ドキュメント履歴](https://zudo-doc.zudolab.dev/ja/docs/guides/doc-history/)
- [Body Foot Util エリア](https://zudo-doc.zudolab.dev/ja/docs/guides/body-foot-util-area/)
- [アセットビューアー](https://zudo-doc.zudolab.dev/ja/docs/guides/asset-viewer/)
- [国際化（i18n）](https://zudo-doc.zudolab.dev/ja/docs/guides/i18n/)
- [ドキュメントソース](https://zudo-doc.zudolab.dev/ja/docs/guides/doc-sources/)
- [llms.txt](https://zudo-doc.zudolab.dev/ja/docs/guides/llms-txt/)
- [SEO とソーシャルカード](https://zudo-doc.zudolab.dev/ja/docs/guides/seo/)
- [ロボットインデックス回避](https://zudo-doc.zudolab.dev/ja/docs/guides/avoid-robots-indexing/)
- [ドキュメントスキルシムリンカー](https://zudo-doc.zudolab.dev/ja/docs/guides/doc-skill-symlinker/)
- [バージョニング](https://zudo-doc.zudolab.dev/ja/docs/guides/versioning/)
- [ダイナミックページトランジション](https://zudo-doc.zudolab.dev/ja/docs/guides/dynamic-page-transitions/)
- [Claudeスキル](https://zudo-doc.zudolab.dev/ja/docs/guides/claude-skills/)
- [カラースキームプレビュー](https://zudo-doc.zudolab.dev/ja/docs/guides/color-scheme-preview/)
- [フッター](https://zudo-doc.zudolab.dev/ja/docs/guides/footer/)
- [変更履歴](https://zudo-doc.zudolab.dev/ja/docs/guides/changelog/)
- [AI Assistant](https://zudo-doc.zudolab.dev/ja/docs/guides/ai-assistant/)
- [ブラウザーへの埋め込み](https://zudo-doc.zudolab.dev/ja/docs/guides/browser-embedding/)
- [開発ワークフロー](https://zudo-doc.zudolab.dev/ja/docs/guides/development-workflow/)
- [デプロイ](https://zudo-doc.zudolab.dev/ja/docs/guides/deployment/)
- [エージェント向けエクスポート](https://zudo-doc.zudolab.dev/ja/docs/guides/agent-export/)
- [読み取り専用MCPサーバー](https://zudo-doc.zudolab.dev/ja/docs/guides/mcp-server/)
- [zudo-doc 3 からの移行](https://zudo-doc.zudolab.dev/ja/docs/guides/migrating-from-zudo-doc-3/)
- [zudo-doc 6 への移行](https://zudo-doc.zudolab.dev/ja/docs/guides/migrating-to-zudo-doc-6/)
- [レイアウトパターンデモ](https://zudo-doc.zudolab.dev/ja/docs/guides/layout-demos/)
  - [サイドバー非表示](https://zudo-doc.zudolab.dev/ja/docs/guides/layout-demos/hide-sidebar/)
  - [目次非表示](https://zudo-doc.zudolab.dev/ja/docs/guides/layout-demos/hide-toc/)
  - [サイドバー＆目次非表示](https://zudo-doc.zudolab.dev/ja/docs/guides/layout-demos/hide-both/)
  - [ワイドレイアウト](https://zudo-doc.zudolab.dev/ja/docs/guides/layout-demos/wide/)

## 使い方

カテゴリの`index.mdx`で`CategoryTreeNav`を使用してコンパクトなツリー形式のリストを作成します：

```mdx
---
title: Getting Started
sidebar_position: 0
---

Welcome to the Getting Started section.

<CategoryTreeNav category="getting-started" />
```

`CategoryTreeNav`は完全にサーバー側でレンダリングされ、クライアントサイドJavaScriptはゼロです — ハイドレートディレクティブは不要です。

## CategoryNavとの比較

| 特徴 | CategoryNav | CategoryTreeNav |
|---------|-------------|-----------------|
| レイアウト | 2カラムカードグリッド | ネストされたツリーリスト |
| 説明文 | 各カード内に表示 | タイトルの後にインラインで表示 |
| ネスト | フラット（子のみ） | 無制限（フルデプス） |
| 最適な用途 | ランディングページ、概要 | 深い階層構造、コンパクトな一覧 |

## プロップ

| プロップ | 型 | デフォルト | 説明 |
|------|------|---------|-------------|
| `category` | `string` | （必須） | カテゴリスラッグ（例：`"guides"`、`"reference"`） |
| `lang` | `Locale` | 自動検出 | コンテンツコレクションのロケールを上書き |

`lang`プロップは現在のURLパスから自動的に検出されるため、通常は設定する必要はありません。

## ソース

コンポーネントのレンダリングロジックはパッケージの`@takazudo/zudo-doc/category-tree-nav`から提供され、パッケージ所有ルート（`packageOwnedRoutes`、デフォルトで有効）を通じてすべてのMDXドキュメントページに自動的に組み込まれます — プロジェクト側で保守すべきファイルはありません。