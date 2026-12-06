# 別案件へ招待方式を再利用する

想定は1アプリ/専用D1/1利用者。複数顧客へ同じDBの登録枠を共有する設計ではない。

再利用する本体:
- server/invitations.mjs: ハッシュ確認、原子的な初回登録、発行/失効SQL
- server/auth.mjs: Google署名と確認済みメールの検証、登録UIDへの認可
- migrations/0002_invitations.sql: 2つの認証表（既存データを削除しない）
- invite.js/auth-client.mjsとindex.htmlの登録欄: URL除去、Googleログイン、明示登録
- scripts/cloudflare-admin.mjsとinvitations.mjs: 管理PCだけの発行・失効・再発行
- test/invitations.test.mjs、invite-client.test.cjs: セキュリティと競合の回帰試験

新案件では専用Worker/D1/Firebaseを作り、FirebaseのGoogleだけを有効化する。APP_URL、期待するWorker/DB名・DB ID・Firebaseプロジェクトをその案件に合わせ、許可ドメインも専用にする。管理CLIのアカウントIDは環境変数CLOUDFLARE_ACCOUNT_ID、または無視対象のローカルリソース情報から読む。Wranglerの正常なログインを使い、APIトークンをコピーしない。

本番はAUTH_MODE=invitation、CUSTOMER_ACCESS_ENABLED=trueと本番専用の公開Firebase設定を使用する。公開APIキーは識別用であり、アクセス制限は検証済みGoogleトークンとDBの登録情報で行う。本番の手動ALLOWED_UID/EMAILによる例外を設けない。開発の既存管理者互換は開発だけに限定する。

招待の有効期限は最大168時間。平文はローカルの配布用ファイルだけへ保存し、Gitやログへ含めない。#フラグメントを使い、解析直後にURLから除く。GET/プレビューで登録しない。POST、同一Origin、独自ヘッダー、JSON、1KB制限、Google本人認証と明示登録を組み合わせる。

最低限、違うGoogleプロジェクト/不正署名/未確認メール/未登録者の拒否、期限/失効/再発行、同時登録で勝者1名、同一利用者の再試行、別端末アクセス、バックアップと削除情報保持を検証する。実Google本人操作は人工署名のテストと区別する。課金・メール配信・SMSサービスは不要。

参考: https://firebase.google.com/docs/auth/admin/verify-id-tokens 、https://developers.cloudflare.com/d1/best-practices/read-replication/
