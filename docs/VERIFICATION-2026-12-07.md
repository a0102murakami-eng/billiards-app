# 本番分離・公開検証 2026-12-07

- ユーザーの本番構築/公開承認に基づき、新規専用環境だけを作成。
- Worker: billiards-notebook-production、公開版ed12313b-043a-4450-bf30-b431f033e38d。
- D1: billiards-notebook-production、開発とは異なるUUID。snapshotsとproduction専用environment_infoを作成、顧客記録0件。
- Firebase: billiards-notebook-prod-a0102（開発とは別プロジェクト）、Webアプリ作成、Authentication初期化、Googleのみ有効。本番3ドメインのみ許可。コンソールのSpark表示、API billingEnabled=falseを確認。
- Workers Freeと支払い方法未登録、スマホ/PCの保存/同期/削除成功は所有者の確認済み事項として記録。未実施の実タブレットは納品時予定。
- Node24の42件成功（既存37+本番閉鎖/認証・DB分離/設定ガード5件）、両環境dry-run成功。
- 本番トップ/DBヘルスHTTP200、access=locked、未設定データAPI503、偽トークンのPUT503、秘密設定URL404。
- 本番空DBのSQLエクスポートを独立SQLiteへ復元し、構造・環境識別・顧客0件を確認。実顧客記録入り本番の復元試験とは区別。
- お客様のUID/メールは未登録。CUSTOMER_ACCESS_ENABLED=false。管理者の検証用アカウントも本番利用者にしない。実本番Googleログイン・本番の顧客保存/共有は未検証。
- 以前の6画面条件の成功記録を再利用。フロントの球/メモ操作コードは今回変更しない。新規本番は登録待ち案内のみ表示。
- 初回のWranglerエクスポートが空DBの1時間有効な署名付きURLをCLI出力した。顧客データは0件で、URLやSQLはGitへ保存しない。以後は生出力を捕捉するbackup-production.mjsを使用する。恒久トークンやサービスアカウント秘密鍵の表示はない。

今回の公開は登録待ちの閉鎖公開。お客様のアカウントが判明しても、固定UID等の設定と本人ログインの検証が完了するまで利用開始済みとは扱わない。
