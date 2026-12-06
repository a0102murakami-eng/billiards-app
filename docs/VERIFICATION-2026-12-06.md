# 検証記録 2026-12-06

## 実施済み

- Node.js 24の自動テスト26件すべて成功。
- GitHub ActionsのUbuntu環境でもテスト・dry-run・本番依存監査が成功。
  https://github.com/a0102murakami-eng/billiards-app/actions/runs/47618801386
- ローカルの全依存npm auditは検出0件。検出された開発用WebSocketと未使用Firestore経由のgRPC依存は互換修正版へ更新済み。
- Git候補34ファイルの秘密鍵・Google APIキー・GitHubトークン・OAuthアクセストークン・固定JWT・確認用個人メールのパターン照合で検出0件。.wrangler、認証ログ、生成物は除外。
- 新規開発Workerの公開版be8565a8-d4b1-4e6e-9499-913d3cc92650。/と/healthは200。/healthはWorkerからD1へのSELECTを実行。
- /api/session、/api/data、/api/backupsは認証未設定のため503。秘密設定・Wrangler設定・SQLファイルのURLは404。
- scripts/verify-staging.mjsで上記公開確認を再現可能。HTTP200確認は5回までの再試行と10秒タイムアウト付き。
- 実際の開発D1にも、顧客UIDと一致しない専用の架空テスト領域で書き込み・読み取り・履歴参照・2リクエストの競合保護を確認。既存データ削除は0件。
- GitHub Pagesの公開元はmain。mainは7c63b9a1f279470c18e5c5e1b36ae66a54bba0c6のまま。変更はfeature/cloud-backup-staging-20261206へ保存。
- 既存Cloudflare Workerの公開ID・公開日時が開発Worker作成前の記録と一致。
- Google開発プロジェクトbilliards-notebook-dev-a0102はbillingEnabled=false、課金アカウント未接続。カード・課金設定の変更なし。
- workerd 1.20261201.1の公式アーカイブSHA-512はlockfileと一致。実行ファイルSHA-256は29cfd32832ea95885a358fe7f28bc95a65a8bbc72fd79f741b16c9491552f34cで公式配布物と一致。未署名とCode Integrity 3077/3033による拒否を確認。保護は変更せず、Node.js＋SQLiteサーバーの代替で起動・HTTP確認。

## 未完了

Firebaseの追加は、権限4項目、管理API有効化、Google 2段階認証後のCLI再認証、公式CLIの再試行を行っても403（The caller does not have permission）。原因は断定できていません。規約未同意を示す専用エラーは取得できていません。

Firebaseの実Googleログイン、固定UID設定、未許可の実アカウントでの拒否、アプリ経由の実クラウド同期・機種変更・復元は未検証です。署名付き架空トークンでの自動テスト成功とは区別します。

画面幅280/700/1100pxでの座標とDOM操作はjsdomで検証しました。実際のスマホ/タブレット/PCの描画・タッチ操作・スポットやレール目印の目視は未検証です。

CloudflareのFree状態の管理画面確認、長期バックアップ保管先と担当の決定、お客様のGoogleアカウント確定、旧本番データの実移行も残っています。現状を納品完了として扱いません。
