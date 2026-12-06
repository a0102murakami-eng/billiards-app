# 検証記録 2026-12-06（最終更新）

## 実環境で確認した内容

- Firebase Spark表示を確認済み。今回もbillingEnabled=false、課金アカウント未接続をAPIで確認。Googleのみ有効、開発URL/localhostを許可。
- 本人によるGoogle認証完了後、許可UIDのGoogle連携・メール確認済みをAPIで確認。
- PCブラウザで球の配置・移動・保存、JSONダウンロード、架空記録A/Bの実D1同期、バックアップ版1/2表示を確認済み。
- 開発URLとD1 SELECTを行う/healthはHTTP200。未ログインのデータAPIは拒否、設定ファイルは404。
- 開発公開版: 6324a335-49c8-4fdf-b76a-3547347ee313。今回アプリ本体・公開設定は変更せず、検証と資料だけ追加。
- 既存Cloudflare本番の公開ID・版・公開日時が保存済み基準と一致。GitHub mainも既存のまま維持する。
- 実D1の架空専用領域で保存・読取・履歴・同時更新防止は前回検証済み。既存データ削除なし。

## 自動検証とその限界

Node.js24で27件。既存26件に、独立したlocalStorageを持つ複数ブラウザを実際のWorkerハンドラー・署名検証・SQLiteへ接続する統合テストを追加。スマホ相当からタブレット相当への同期、新規記録の逆方向共有、空の新端末への復元、JSONファイル取り込み、旧版の追加復元で新しい記録が残ることを確認する。認証鍵と利用者は架空のテスト専用。Firebase実ログイン/実ネットワーク/実D1の端末間試験の代わりにはしない。

280/700/1100pxの座標・DOM操作、3スポット・18ポイント、球操作、メモ、保存/読み込み、入力検証、署名・期限・固定UID制限、CSRF、所有者分離、通信再試行、競合409、追加復元を検証。jsdomは実描画やタッチの再現ではない。

実ブラウザの復元最終確認は確認ダイアログで安全チェックが停止したため未完了。制限回避や実利用者トークンの取り出しはせず、自動統合テストで補強した。実機でのタッチ・縦横表示と未許可Googleアカウントでの実ログイン拒否は未実施（認証拒否ロジックは自動試験済み）。

workerdは公式配布物と一致するがWindows Code Integrityで拒否。保護を維持しNode24＋SQLiteと実開発Workerで代替。起動拒否そのものは未解消。

## 料金と納品条件

Firebase Sparkは支払い方法不要。Identity Platform利用時のSparkは通常のプロバイダーで3000DAU上限。Cloudflare Workers Free/D1 Free内なら想定月額0円。D1 Freeは上限超過でクエリ失敗となる。アカウントの契約読取APIは403のためCloudflare Free契約状態の最終確認は所有者の管理画面で必要。権限拡大や有料変更は行わない。

公式資料（2026-12-06確認）:
- https://firebase.google.com/pricing
- https://firebase.google.com/docs/auth/
- https://developers.cloudflare.com/workers/platform/limits/
- https://developers.cloudflare.com/d1/platform/pricing/

旧本番の実データは未移行・未削除。本番未公開。顧客Googleアカウント、本番URL、バックアップ担当/保管先/保持期間、実機受入を確定後に本番公開の承認を得る。
