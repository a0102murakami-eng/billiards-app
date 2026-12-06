# 管理者向け保守・復旧手順

## 対象と禁止事項

開発用Worker/D1はbilliards-notebook-staging。本番設定は含めていません。既存GitHub Pagesはmainから公開中です。featureブランチへの保存だけではmainの公開内容は変わりません。mainへのマージ、本番用Workerの作成、既存サイト変更は別途承認が必要です。

カード登録、課金紐付け、Blaze移行、既存データ削除、Windows保護の無効化は行いません。

## Firebase設定と利用者の変更

billiards-notebook-dev-a0102でFirebase設定・Googleプロバイダー有効化・開発ドメイン登録を完了しています。Sparkは管理画面で確認済み、課金アカウント未接続もAPIで再確認しました。確認用管理者のGoogleログイン、固定UID、確認済みメール、実D1同期を確認済みです。以前のFirebase追加403は解消済みです。電話/SMS等は追加しません。

正式なお客様は未登録です。納品前に利用するGoogleアカウントを本人と確定し、変更の承認を得て許可UID/メールを更新します。管理者とお客様を同時に無制限許可しません。別UIDでは別のデータ領域になるため、管理者の検証記録を顧客データとして移しません。旧データはJSONで退避し、本人の端末で追加取り込み・同期・件数確認を行います。

Webアプリの公開設定を.wrangler/firebase-config.jsonへ保存し、許可した利用者の初回Googleログイン後にFirebase AuthenticationでUIDを確認します。.wrangler/allowed-user.jsonに{"email":"許可メール","uid":"確認したUID"}を保存します。値はチャット・ログ・Gitに表示しません。許可対象が未確定ならAPIは閉じたままにします。

npm run build後、node scripts/configure-auth.mjsで秘密設定ファイルを生成します。wrangler secret bulk .wrangler/staging-secrets.json --env stagingで開発用Workerだけに登録し、node scripts/staging.mjs --confirm-stagingで更新します。FIREBASE_PUBLIC_CONFIGはFirebaseの公開用識別設定ですが、GitやCLIログへ実値を出さない運用にしています。サービスアカウントの秘密鍵は不要です。

## 無料枠

FirebaseはSparkで課金アカウント未接続を維持します。Workers/D1もFreeを管理画面で確認します。D1の無料枠は1日500万行読み取り・10万行書き込み、合計5GB、1DB最大500MB。Workerは1日10万リクエスト、CPU10ms等の制限があります。1名でも利用回数やバックアップ容量を定期確認します。

アプリのクラウドリクエスト上限は1MiB、履歴本文合計256MiBで新規保存を止めます。DBの索引等は別に容量を使うため、実DB容量の監視も必要です。保存頻度によって履歴量が増えます。無料枠を超えたらエラー対応とバックアップを優先し、課金を有効化しません。

## 認証・セキュリティ

Firebase IDトークンのRS256署名、発行者、プロジェクトaudience、期限、発行時刻、auth_time、Googleプロバイダー、確認済みメール、固定UIDをWorkerで検証します。認証トークンはブラウザのメモリだけに保持し、localStorageやJSONには保存しません。ログアウトしても盗まれた発行済みトークンを即時失効させる仕組みではなく、有効期限までは利用可能な点に注意します。緊急時は許可UIDを変更・無効値にするかAUTH_VALID_AFTERを更新してAPIを閉じ、Firebaseで該当利用者も無効化します。通常のログアウトや認証失敗で保存データは削除しません。

CSP、no-store、nosniff、CSRFのOrigin/独自ヘッダー検証、入力検証とパラメータ化SQLを使用します。DBのownerは検証済みIDから計算し、クライアント指定のownerを信頼しません。APIに削除処理はありません。通信再試行は同じrequestIdを使い、版番号の不一致は409で停止します。

## バックアップ・復旧

日常のバックアップはお客様のJSON書き出しとD1の追記履歴です。最新100版を画面で選択できます。過去版を追加復元しても現在の記録は残ります。

D1 Time TravelのFree保持は7日です。データ障害時はまず現在のJSON/DBを退避し、復元対象と影響を確認します。DB全体の復元は現在のデータも巻き戻すため、今回は実行しません。必要時は別DBへの復元・個別救出を設計し、事前承認を取ります。長期の暗号化バックアップ保管先・保持期間・担当者はまだ決まっていません。JSONは平文のため、端末や保管先の暗号化を使って保管します。

## Windows開発環境

workerd 1.20261201.1は公式npmアーカイブとlockfileのSHA-512が一致し、実行ファイルのSHA-256も一致しました。WindowsのCode Integrity 3077/3033と未署名状態を確認しています。公式配布物との一致はマルウェア不存在の保証ではありません。保護は無効化せず、npm run dev:nodeでNode.js 24＋SQLiteのローカル環境を使います。workerdそのものの起動拒否は未解消です。実Cloudflareランタイムとの互換性は開発Workerで確認します。

## 日常の確認

npm ci、npm test、npm run deploy:check、npm audit。公開後は/と/healthの200、ログイン前のAPI拒否、許可利用者の保存/取得、未許可利用者の拒否、2端末での共有を確認します。ログにトークン・配置本文・メールを出しません。

参考: https://firebase.google.com/docs/auth/admin/verify-id-tokens 、https://firebase.google.com/docs/projects/billing/firebase-pricing-plans 、https://developers.cloudflare.com/d1/reference/time-travel/

## 納品と復旧の担当

配布物はGitHubのfeatureブランチ、USER-GUIDE、検証記録、納品前確認表です。開発URLは検証専用です。mainへのマージは旧GitHub Pagesの本番公開を起動するので、承認前に行いません。本番URL・Google許可ドメイン・本番専用DB/許可利用者・バックアップ担当を確定してから公開手順を別途作成します。

推奨する運用案は、利用者が週1回と機種変更前にJSONを書き出し、暗号化された保管先へ保存することです。管理者が月1回容量と復元を確認します。保持期間・保管先・担当者はお客様との合意待ちです。復元は既存データを退避して追加取り込みし、件数・球配置・メモを確認します。原本や履歴を自動削除しません。
