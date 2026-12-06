# ビリヤードアプリの作業ルール

- Node.js 24でコード変更後にnpm test、Worker設定変更後にnpm run deploy:checkを実行する。
- 既存の球操作、メモ、localStorageキーbilliards-notebook-v1と既存記録を維持する。
- 2026-12-07の明示承認により、対象はbilliards-notebook-stagingと新規専用billiards-notebook-production。2026-12-07の招待方式への変更承認により、本番データはGoogle本人認証と一度限りの招待による固定UID登録後だけ許可する。招待の平文をGitや運用ログへ保存しない。既存の他Worker・本番は変更せず、既存データ削除は禁止。
- このリポジトリのmainはGitHub Pagesの本番公開元。mainへのPush・マージは本番公開とみなし、明示承認なしでは実行しない。作業はfeatureブランチへ保存する。
- Secrets、CLI認証情報、実利用者のJSONデータは表示・コミットしない。.wrangler、.dev.vars、ログ、public生成物をGit対象に含めない。
- FirebaseはSparkかつ課金未接続を維持。カード登録、Blaze、課金紐付け、Zero Trustの契約は行わない。
- Googleログインは署名・プロジェクト・UID・確認済みメール・プロバイダー・有効期限をサーバー側で検証。テスト用の認証迂回を開発用Workerへ公開しない。
- Windowsの保護を変更せず、workerdが拒否される場合はnpm run dev:nodeとSQLiteテスト、許可済み開発Workerで検証する。
- 許可済みの安全な作業はまとめて進める。未検証は完了扱いにしない。日本語で結果を報告する。
