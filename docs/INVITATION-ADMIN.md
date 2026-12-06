# 招待の発行・失効・再発行と復旧

## 日常の操作

Node.js24、Wranglerログイン済みの管理PCだけで実行する。公開Webの管理APIは設けない。Cloudflareの認証情報をブラウザやコードへ渡さない。

状態（利用者のメール/UIDは出力しない）:
`node scripts/invitations.mjs status --environment production`

7日有効の発行/再発行:
`node scripts/invitations.mjs issue --environment production --confirm-production --expires-hours 168`

失効:
`node scripts/invitations.mjs revoke --environment production --confirm-production`

実リンクは.wrangler/invitations/production-世代.jsonへ新規保存し、CLIには出力しない。Git、運用ログ、公開説明書、短縮URLサービスへ貼らない。宛先本人へ直接送る。自動プレビューや単なるクリックでは消費しない。

再発行は古い未使用リンクを原子的に無効化する。登録済み利用者がいる場合は発行を拒否し、別人への利用者置き換えを防止する。リンクの失効は登録済み利用者のアカウント無効化ではない。

## 仕組みとトラブル対応

招待は32バイト乱数、サーバー保存はSHA-256ハッシュのみ。1回のINSERTとslot=1の主キーにより、同時登録は1人だけ成功する。同じGoogle UID/メール・同じ招待での通信再試行は、登録を増やさず成功扱いにする。別ユーザー・古いリンク・期限切れ・失効は登録不可。登録時は直近5分のGoogle認証を要求する。

Googleログイン後に時間が経っていた場合は、再ログインして登録する。通信失敗時は同じ画面で再試行できる。ページを閉じて未登録のままなら、元の招待メッセージから開き直す。登録済みなら通常URLへ同じGoogleアカウントでログインする。

管理OAuthの401だけはWranglerの通常更新を一度行う。曖昧なタイムアウトの書き込みを無条件に再送しない。本人ログインが必要になったら管理者が正規の認証を行う。

## バックアップ・データ復旧

バックアップは`node scripts/backup-production.mjs --confirm-production-backup`で作成し、署名付きダウンロードURLを含むCLIの生出力を抑制する。SQLは個人情報を含み得るため暗号化された非公開の保管先へ置く。

customer_registrationとinvitation_slotも認証状態として保全する。DB全体を登録前へ戻すと使用済み招待が再び使える危険があるため、通常の過去記録の復元にはアプリの追加復元を使う。全体障害時はアクセスを閉じ、最新の登録/招待状態を退避し、別の隔離DBで記録だけを救出して検証する。登録や削除IDを消して復旧しない。利用者の置き換え・認証状態の手動変更は今回の再発行機能には含めない。

開発の実D1競合試験は`node scripts/test-invitation-d1.mjs --confirm-staging-test`。専用probeテーブルだけを作り、アプリの登録表/記録には触れない。試験テーブルを自動削除しない。
