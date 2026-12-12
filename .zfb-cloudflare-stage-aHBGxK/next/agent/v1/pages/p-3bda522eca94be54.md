## 概要

フッタータグリストは、既存のフッターグリッドの中にレンダリングされるタグの索引です。読者は今開いているドキュメントから離れずに、常にすべてのタグページへアクセスできるようになります。

この機能は**デフォルトでオフ**です。`zfb.config.ts`で`footer.taglist.enabled`を`true`にするまで、フッターの見た目は従来と変わりません。ページごとのタグバッジ行やトップページの"All Tags"セクションも影響を受けません。

## 有効化

既存の`footer`設定に`taglist`ブロックを追加します。

```ts
footer: {
  links: [
    // ...existing footer link columns
  ],
  copyright: `Copyright © ${new Date().getFullYear()} Your Project.`,
  taglist: {
    enabled: true,
    title: "Tags",
    groupBy: "group",
    groupTitles: {
      topic: "By topic",
      type: "By type",
      level: "By level",
    },
    locales: {
      ja: {
        title: "タグ",
        groupTitles: {
          topic: "トピック別",
          type: "種類別",
          level: "レベル別",
        },
      },
    },
  },
},
```

`enabled`以外のフィールドはすべて任意です。省略した項目には妥当なデフォルトが適用されます。

タグリストは`/docs/tags/`ページと同じロケールごとのタグデータを読むため、chrome binding は不要です。ロケールごとのラベルとグループ別カラムを表示するには、ボキャブラリを`zudoDoc()`に渡します。

```ts title="zfb.config.ts"
import { defineConfig } from "zfb/config";
import { zudoDoc } from "@takazudo/zudo-doc/config";
import { tagVocabulary } from "./src/tag-vocabulary";

export default defineConfig(
  zudoDoc({
    // ...your settings, including footer.taglist.enabled: true
    tagVocabulary: true,
    tagVocabularyEntries: tagVocabulary,
  }),
);
```

## `groupBy: "group"`と`"flat"`

タグリストは2つのモードでレンダリングできます。

- **`groupBy: "group"`** — ボキャブラリの`group`ごとに1カラム。順序はその group が最初に登場する順です。ボキャブラリのメタデータが有効なとき(`tagVocabulary: true`)は、どの`tagGovernance`モードでもこれがデフォルトです。各カラムのタイトルは`groupTitles[<group>]`から取られ、未指定なら group 名を先頭大文字にしたもの(`topic` → `Topic`)にフォールバックします。`group`のないタグや、ボキャブラリに登録されていない有効な ID は、`title`を見出しにした最後のカラムに入ります。
- **`groupBy: "flat"`** — `title`を見出しにした単一のカラム。`tagVocabulary`が`false`のときは強制的にこれになります。タグがほんの少ししかなくグループ表示ではスカスカになる場合にも便利です。

各カラム内のタグは、ページのロケールでのラベル順に並び、同じラベルは ID 順になります。

タグが増えてグループ表示で topic と type が実際に分離されるようになったら`"group"`へ切り替えます。それまでは`"flat"`で十分です。

このリポジトリの`src/config/tag-vocabulary.ts`はショーケース専用の実装例です。新しいscaffoldには`src/config/`ディレクトリがありません。プロジェクトに合う場所にボキャブラリを作成し、上記のように`tagVocabularyEntries`を通して配線してください。

## ロケールオーバーライド

タグリストが表示する文字列はカラムタイトルだけなので、ロケールオーバーライドは小さく保てます。`locales`マップは[設定の`locales`](https://zudo-doc.zudolab.dev/ja/docs/guides/configuration/)と同じロケールコードをキーにします。

```ts
taglist: {
  enabled: true,
  title: "Tags",
  groupTitles: { topic: "By topic", type: "By type", level: "By level" },
  locales: {
    ja: {
      title: "タグ",
      groupTitles: { topic: "トピック別", type: "種類別", level: "レベル別" },
    },
  },
},
```

ロケールオブジェクトに存在するキーだけがデフォルトロケールの文字列を上書きし、無いキーはフォールバックします。タグのラベルはここではなくボキャブラリ自体(`locales.<code>.label`)で翻訳します。タグ ID と URL は翻訳されません——[タグガバナンス](https://zudo-doc.zudolab.dev/ja/docs/guides/tag-governance/#id-%E3%81%A8%E3%83%A9%E3%83%99%E3%83%AB)を参照してください。

## 読者に見える内容

少なくとも1つのドラフトでも unlisted でもないページから参照されているタグは、`#<ラベル>`としてページ数とともに表示され、そのタグのページ(`/docs/tags/<id>/`または`/{locale}/docs/tags/<id>/`)へリンクします。空のグループは折りたたまれ、埋めたカラムぶんだけ場所を取ります。

## 関連

- [タグガバナンス](https://zudo-doc.zudolab.dev/ja/docs/guides/tag-governance/) — タグリストを形作るボキャブラリと group 宣言。
- [タグ](https://zudo-doc.zudolab.dev/ja/docs/guides/tags/) — ページごとのタグバッジ行とトップページのタグインデックス。
- [フッター](https://zudo-doc.zudolab.dev/ja/docs/guides/footer/) — フッター設定の残りの部分。