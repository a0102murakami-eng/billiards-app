# ビリヤードノート（開発版）

球配置とメモを記録するアプリです。ブラウザ内保存に加え、JSONバックアップと、Googleログインによる1名限定のWorkers＋D1同期を実装しています。

**招待リンク方式へ変更済みです。メールの事前登録は不要で、お客様自身のGoogleログインと一度限りの招待で1名の利用者を登録します。登録済みのGoogleアカウントだけが記録へアクセスできます。**

- 通常の本番URL（初回は専用招待リンクを使用）: https://billiards-notebook-production.a0102murakami.workers.dev/
- 本番の状況: [docs/HANDOVER.md](docs/HANDOVER.md)
- 開発URL: https://billiards-notebook-staging.a0102murakami.workers.dev/
- 既存本番: GitHub Pagesのmainブランチ（今回変更しません）
- 作業・保存先: feature/invitation-enrollment-20261207
- お客様向け操作: [docs/USER-GUIDE.md](docs/USER-GUIDE.md)
- 管理・復旧: [docs/ADMIN-GUIDE.md](docs/ADMIN-GUIDE.md)
- 本番移行準備: [docs/PRODUCTION-PLAN.md](docs/PRODUCTION-PLAN.md)
- 納品前の確認表: [docs/DELIVERY-CHECKLIST.md](docs/DELIVERY-CHECKLIST.md)

## 台の仕様

9フィート台のプレー面2540×1270mm（2:1）を基準に、左から25/50/75%へヘッド/センター/フットスポットを配置。白いレールポイントは長辺各6・短辺各3で18個。長辺のサイドポケット位置には置きません。中心間隔317.5mm、クッション先端から目印中心まで93.6625mm、丸い目印は約12.2mm相当です。球と目印は共通のプレー面座標で拡縮します。
規格: https://wpapool.com/wp-content/uploads/2024/01/RECOMMENDED-EQUIPMENT-SPECIFICATIONS.pdf

## 開発・テスト

Node.js 24でnpm ci、npm test、npm run deploy:check。通常はnpm run dev:nodeでhttp://localhost:8788に起動します。ローカル専用DBは.wrangler/notebook-local.sqliteです。実利用者のブラウザデータとは独立しています。
workerdを利用できる環境ではnpm run db:localとnpm run devも使えます。Windowsのアプリ制御による起動拒否は解除しません。

CIはテスト・dry-run・依存監査のみ。Pushによるデプロイは含めません。mainはGitHub Pagesを再公開するため、承認前にマージ・Pushしません。

## 保存の保護

旧localStorageキーbilliards-notebook-v1は変更せず、既存記録を残します。JSON取り込み・クラウド移行・復元は追加型です。同じIDで内容が違う場合は別IDにして両方を保存します。ログイン後は自動同期します。保存後・通信復旧・画面復帰時と前景で約1分ごとに共有します。再読み込み後は再ログインします。

上限は1000記録、JSONファイル32MiB、クラウド同期リクエスト1MiB。クラウド履歴の合計256MiBで追加保存を停止します。履歴の自動削除はしません。保存記録は題名を確認して削除でき、削除IDを同期して古い端末・バックアップからの意図しない復活を防ぎます。過去のDB履歴を物理削除する処理はありません。台上の球の削除とは別の操作です。

Firebase認証のトークンはメモリだけに保持し、バックアップには含めません。Firebase公開設定のapiKeyはプロジェクト識別用の公開値で、管理者用の鍵ではありません。認可はWorker側の署名とUIDの検証で行います。実際の設定値はGitに含めません。

## 維持費

Firebase Sparkは支払い情報不要。課金アカウントを紐付けず、電話/SMS認証や有料機能を使いません。Workers Free＋D1 Freeの範囲内なら月額0円を想定します。無料枠の上限では処理を停止し、有料へ自動変更しません。Cloudflare Workers Free・支払い方法未登録は2026-12-07の所有者確認済みです。本番FirebaseもSpark表示・課金未接続を確認しました。

公式資料: https://firebase.google.com/docs/projects/billing/firebase-pricing-plans 、https://developers.cloudflare.com/d1/platform/pricing/ 、https://developers.cloudflare.com/d1/reference/time-travel/

## 招待リンクでの納品

招待の発行/失効/再発行は[管理手順](docs/INVITATION-ADMIN.md)、お客様への文案は[納品案内](docs/CUSTOMER-INVITATION.md)、別案件への再利用は[設計と導入手順](docs/INVITATION-REUSE.md)を参照。招待の平文はDB・Git・運用ログへ保存しない。配布用の実リンクはローカルの.wrangler/invitations内だけに保存する。
