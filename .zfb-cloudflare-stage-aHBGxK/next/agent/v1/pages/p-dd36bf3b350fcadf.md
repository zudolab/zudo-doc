リリース日: 2026-09-20

### その他の変更

- `@takazudo/zfb`、`@takazudo/zfb-runtime`、`@takazudo/zfb-md-wasm` の peer dependency 下限を `^2.20.0` に更新しました。zfb 2.20 では、bundler のエラーテキストをバイト単位で維持したまま `allocate_build_tempdir` のエラーコンテキストを限定しています。runtime にはパッケージ固有の変更はなく、md-wasm は成果物のサイズを変えずに、上限超過を許可するビルド時の任意機能を環境変数から `--allow-over-ceiling` へ移行しました。zudo-doc の設定移行は不要です。 (684014b4d)