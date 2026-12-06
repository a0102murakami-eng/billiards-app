# 本番運用と利用開始手順（2026-12-07）

## 承認と構築済み対象

2026-12-07に本番構築・公開を明示承認済み。対象は新規billiards-notebook-productionのみ。既存GitHub Pages、yell-cloudflare-test、開発Workerの公開版は変更しない。mainへマージしない。

本番Workerと本番専用D1、専用Firebase billiards-notebook-prod-a0102を作成済み。Googleプロバイダーと本番許可ドメインは設定済み。Firebase Spark、課金未接続を維持。データ移行はせず本番DBは空。

## 現在の閉鎖ガード

wrangler.jsoncのproductionはCUSTOMER_ACCESS_ENABLED=false。トップは設定中の案内だけを返し、データAPIとFirebase公開設定を503で閉じる。trueに変更しても、固定UID/メールと本番Firebase設定が揃わなければ閉じる。環境識別テーブルのないDBも拒否する。開発用Googleプロジェクトは本番に使用できない。

公開を繰り返す場合は、Node24でnpm test、npm run deploy:checkの後、承認範囲を確認してnpm run deploy:production:lockedを実行する。Pushはテスト/dry-runのみで公開しない。

## お客様確定後の開放（今は実行しない）

1. 本人が使用するGoogleメールを確認する。管理者の検証用アドレスを代わりに登録しない。
2. 本番Firebase Authenticationの該当ユーザーを確認する。未登録なら、管理者APIで本人メール・固定UIDをパスワードなしで事前登録し、Google本人認証でメール確認と同一UIDへのリンクを検証する。サービスアカウント秘密鍵は作らない。
3. .wrangler/production-allowed-user.jsonへemail、uid、customerConfirmed:trueをローカル保存する。値はチャットやGitに出さない。本番Web設定は.wrangler/production-firebase-config.jsonに作成済み。
4. node scripts/configure-production.mjsで本番専用Secretsファイルを作る。wrangler secret bulk .wrangler/production-secrets.json --env productionで本番だけへ登録する。開発/既存本番Secretsを変更しない。CLI出力を確認する際は秘密値や署名付きURLを表示しない。
5. productionのCUSTOMER_ACCESS_ENABLEDだけをtrueにする。許可対象・本番専用設定・SHAを確認し、Node24で全テストと両環境のdry-runを行う。
6. 承認対象が一致する場合だけnode scripts/production.mjs --confirm-production --customer-approvedで公開する。秘密ファイルを検証できない場合は公開しない。
7. node scripts/verify-production.mjs --expect-restrictedで未認証/偽認証の拒否を確認し、本人の実Googleログイン、保存/読み込み、2端末同期、バックアップを確認する。実Googleの本人操作は代行しない。
8. 本番データが空から始まることを確認し、開発のA/B等や「あ」を丸ごとコピーしない。移行は本人が選んだ元データを退避し、必要な記録だけを追加する。原本は消さない。
9. 同じ本番URLと操作説明書、案内文、バックアップ担当/保管先/連絡先を引き渡し、タブレットの受入を行う。

## バックアップと復旧

管理者はnode scripts/backup-production.mjs --confirm-production-backupで本番D1を.wrangler/production-backupsへエクスポートできる。署名付きダウンロードURLを含む生のCLI出力は抑制する。バックアップをGitへ追加しない。暗号化された保管先へ移す運用を合意する。

アプリの旧版追加復元は現在の記録を保持し、削除済みIDは通常の取り込みでは復活させない。誤削除救出は本人の対象確認と原本退避後、管理者が過去履歴から別IDとして個別に検証する。D1全体の巻き戻しは削除情報や新しい記録も戻すため、無断実行しない。
