リリース日: 2026-12-12

### 破壊的変更

- MCP プリセットは ZFB 9 の Cloudflare プレビューに従います。`wrangler.jsonc` の代わりに `cloudflare.config.ts` を生成し、Wrangler の代わりに Cloudflare CLI の `cf` 1.1.0 をピン留めします。`pnpm preview` は `zfb-adapter-cloudflare package --mode preview && zfb preview` を実行し、パッケージ化した `.cloudflare/output/v1/` を Workerd で配信します。`preview:worker` スクリプトは削除されました。`deploy` はビルド、`zfb-adapter-cloudflare package --mode production`、`cf deploy --prebuilt --mode production` を実行します。認証には `wrangler login` ではなく `cf auth login` を使います。生成される `.gitignore` には `.wrangler/` の代わりに `.cloudflare/` が入ります。

### その他の変更

- デザイントークンパネルを含むプロジェクトは `@takazudo/zdtp` 0.11.0 を pin します。
- 新しいプロジェクトは ZFB ファミリーを 9.0.1 にピン留めします。対象は `@takazudo/zfb`、`@takazudo/zfb-runtime`、`@takazudo/zfb-md-wasm`、MCP プリセット選択時の `@takazudo/zfb-adapter-cloudflare` です。静的プロジェクトには設定変更は不要です。