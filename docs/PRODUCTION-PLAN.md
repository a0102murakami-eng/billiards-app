# 招待専用の本番運用（2026-12-07）

本番構築に加え、招待方式への変更・開発検証後の本番反映も明示承認済み。対象はbilliards-notebook-stagingとbilliards-notebook-productionのみ。旧GitHub Pagesとyell-cloudflare-testは変更しない。

本番は専用D1・専用Firebaseで分離。Google認証とDBの一度限りの利用者登録を合わせて認可する。CUSTOMER_ACCESS_ENABLED=trueは招待受付を動かす設定であり、未登録者へのデータ許可ではない。登録済みUID/確認済みメールに一致する人だけが保存記録へアクセスできる。事前のメール収集・手動登録は行わない。

公開前: Node24でnpm test、npm run deploy:check（両環境dry-run）。
本番公開: `npm run deploy:production:invitation`（明示production/--invite-onlyを内部で指定）。
公開確認: `node scripts/verify-production.mjs --expect-restricted`。

初回の認証表作成は`node scripts/invitations.mjs migrate --environment production --confirm-production`でCREATE IF NOT EXISTSのみを実行する。既存snapshotsの件数を前後で確認する。Firebaseの公開設定を本番Secret FIREBASE_PUBLIC_CONFIGへ登録するが、メール/UIDをあらかじめSecretsへ固定しない。旧configure-production.mjsによる事前登録は無効化済み。

利用開始はINVITATION-ADMIN.mdの発行手順とCUSTOMER-INVITATION.mdの案内文を使用する。実リンクはGitHubへ置かず個別に送る。登録後は通常URLへ同じGoogleアカウントでログインする。

緊急停止はCUSTOMER_ACCESS_ENABLED=falseにして、承認範囲を確認のうえ閉鎖版を公開する。データや登録情報を削除しない。復旧時に過去の登録・招待状態へ無条件に巻き戻さない。Pushはテスト/dry-runだけで、本番公開しない。mainへのマージは旧GitHub Pagesを公開するので行わない。
