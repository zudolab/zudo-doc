設定で `math` が有効になっている場合（デフォルト：`false`）、`<MathBlock>` JSX コンポーネントを使用して KaTeX で数式をレンダリングできます。

**Note**

`math: true` にするにはオプショナルピア `katex` のインストールが必要です（`pnpm add katex@^0.19.0`）— `create-zudo-doc` は自動で追加しません。オプショナルピアの契約全体（数式には `katex`、[ドキュメント履歴](https://zudo-doc.zudolab.dev/ja/docs/guides/doc-history/)には `diff`）については、[設定 — math](https://zudo-doc.zudolab.dev/ja/docs/guides/configuration/#%E3%82%B3%E3%83%B3%E3%83%86%E3%83%B3%E3%83%84%E3%81%A8-i18n-math) を参照してください。

**Info**

`$...$`、`$$...$$`、および `` ```math `` フェンスは **zfb では非対応です**。zfb の Rust MDX エミッタはこれらの構文を処理しません — 代わりに `<MathBlock latex="..." />` を使用してください（パッケージが公開する [`@takazudo/zudo-doc/math-block`](https://github.com/zudolab/zudo-doc/blob/main/packages/zudo-doc/src/math-block) を参照）。

## インライン数式

`<MathBlock latex="..." />`（`block` プロップなし）を使用して、テキスト内に数式を埋め込みます。

数式 [Dynamic content unavailable in text export: MathBlock] はインラインで表示されます。

```mdx
数式 <MathBlock latex="E = mc^2" /> はインラインで表示されます。
```

## ブロック数式

`block` プロップを追加すると、中央揃えのディスプレイ数式をレンダリングできます。

[Dynamic content unavailable in text export: MathBlock]

```mdx
<MathBlock latex="\int_{-\infty}^{\infty} e^{-x^2} dx = \sqrt{\pi}" block />
```

## 修正済み KaTeX のセットアップ

未リリースのパッケージはオプショナルピア `^0.18.2 || ^0.19.0` をサポートし、コンシューマーの検証対象は 0.18.2、0.18.11、0.19.0 です。互換性の下限は 0.16.x から引き上げられます。0.18.2 未満は [GHSA-238p-pmpm-9mq7](https://github.com/KaTeX/KaTeX/security/advisories/GHSA-238p-pmpm-9mq7) の影響を受け、0.20 以降はこの契約の対象外です。このソース変更はまだ npm に公開されていません。

数式を使うプロジェクトだけに KaTeX をインストールします。

```sh
pnpm add katex@^0.19.0
```

`src/styles/global.css` の既存の `features.css` インポートより前に、インストールしたバージョンのスタイルシートを追加します。ビルドは CSS とフォントをローカルにまとめるため、CDN やクライアントレンダラーは不要です。

```css
@import "katex/dist/katex.min.css";
@import "@takazudo/zudo-doc/features.css";
```

KaTeX 0.18 で内部クラス `.base` が `.katex-base` に変わりました。パッケージのスタイルはトークンの色とブロック数式内の横スクロールを保ちながら、この変更に対応します。レンダリングはサーバー側で行い、デフォルトで trust を無効のまま保ち、不正な数式をエラーテキストとして表示します。`MathBlock` を使わないプロジェクトには KaTeX もそのスタイルシートも不要です。ピアがなくてもモジュールの読み込みと数式なしのビルドは成功しますが、`MathBlock` をレンダリングすると SSR・ビルド時にピア不足のエラーが出ます。

## 設定

数式サポートは `zfb.config.ts` の `math` フィールドで制御されます：

```ts title="zfb.config.ts"
export default defineConfig(
  zudoDoc({
    // ...
    math: true, // デフォルトでは無効。加えて `pnpm add katex@^0.19.0` が必要
  }),
);
```

## その他の例

### 二次方程式の解の公式

[Dynamic content unavailable in text export: MathBlock]

```mdx
<MathBlock latex="x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}" block />
```

### 総和

[Dynamic content unavailable in text export: MathBlock]

```mdx
<MathBlock latex="\sum_{i=1}^{n} i = \frac{n(n+1)}{2}" block />
```

### 行列

[Dynamic content unavailable in text export: MathBlock]

```mdx
<MathBlock latex="\begin{bmatrix} a & b \\ c & d \end{bmatrix} \begin{bmatrix} x \\ y \end{bmatrix} = \begin{bmatrix} ax + by \\ cx + dy \end{bmatrix}" block />
```