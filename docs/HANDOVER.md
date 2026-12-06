# 本番環境と納品引き渡し（2026-12-07）

## 納品用リンク

https://billiards-notebook-production.a0102murakami.workers.dev/

URLは作成・公開済み。ただし利用者未確定のため、今は「ご利用開始の設定中」の案内のみ。データAPIを閉じ、第三者にも管理者の開発用アカウントにも記録の読取・保存を許可していない。利用開始後も同じURLを使う。

## 実際に完了したこと

| 項目 | 開発 | 本番 |
|---|---|---|
| Worker | billiards-notebook-staging | billiards-notebook-production |
| D1 | billiards-notebook-staging | billiards-notebook-production（新規・空） |
| Firebase | billiards-notebook-dev-a0102 | billiards-notebook-prod-a0102（新規・Spark） |
| 利用者許可 | 管理者の検証用アカウント | 未設定、アクセス無効 |

本番専用DBの環境識別テーブルにより、誤って開発DBを接続しても本番APIを停止する。公開コマンドもWorker名・DB名・DB ID分離を検証する。Googleの発行元/署名/プロジェクト/固定UID/確認済みメール/プロバイダー/期限を検証し、開発用トークンは本番で拒否する。管理者のサポートメールはGoogleプロジェクトの連絡先であり、アプリの利用許可ではない。

Googleプロバイダーは本番Firebaseで有効化済み。許可ドメインは本番Workerと本番Firebaseの標準ドメインのみで、開発URLとlocalhostは含めない。Cloudflare Free・支払い方法未登録は所有者の2026-12-07報告で確認。本番FirebaseのSpark表示とbillingEnabled=falseを確認した。カード・課金・有料プランの変更はない。無料枠内で月額0円想定。

## 検証

Node24の自動テスト42件成功、開発/本番のdry-run成功。追加試験は本番閉鎖、開発DB誤接続拒否、開発用Googleトークン拒否、独立DBへの保存と非混入。署名鍵・利用者・保存データは試験専用。実際の本番DBには顧客記録を入れず0件を維持した。

本番トップ/DBヘルス200、利用者未設定のデータAPI503、偽トークンの保存拒否、設定ファイル404を確認。空の本番D1をエクスポートし、独立SQLiteで構造・環境識別・0件の復元に成功。顧客データ入りの実本番復元とは区別する。

スマホ/PC間の保存・同期・削除は所有者確認済み。6画面の既存エミュレーション試験は再利用し、実タブレットは納品時に本人確認予定。お客様の実Googleログインと利用開始後の本番保存/同期は、利用者未確定のため未実施。

## 本人に必要な最後の事項

1. お客様が利用するGoogleメールアドレスを確認する。パスワードやコードは不要。
2. 管理者が本番Firebaseの対象UIDを確認/登録し、その1名だけをWorkerの本番Secretsへ固定する。手順はPRODUCTION-PLAN.md。最初にアクセスした人を自動で許可する処理はない。
3. 利用者設定完了後、本人が実Googleログイン・本番保存/同期・バックアップ・納品時のタブレット動作を確認する。
4. バックアップ保管先/期間/担当者と障害連絡先を合意する。

本番構築・公開の承認は2026-12-07に受領済み。未確定の利用者を推測して開放しない。現時点のリンクは準備済みであり、まだ利用開始済みの案内を送らない。

## 引き渡し資料

USER-GUIDE.md: 簡単な操作、CUSTOMER-INVITATION.md: 利用開始後の送付文案、ADMIN-GUIDE.md: 保守/障害/復旧、PRODUCTION-PLAN.md: 登録と開放の手順、VERIFICATION-2026-12-07.md: 今回の検証。
