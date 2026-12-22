# Cloudflare Workers

このリポジトリで管理する Cloudflare Worker のコード置き場。サイト本体（静的ページ）とは別に、Cloudflare へデプロイして使う小さな中継・発行処理を置く。

## supporter-checkout

東雲火山サポーター申し込み用の Stripe Checkout Session 発行 Worker。

- コード：[supporter-checkout.js](supporter-checkout.js)
- エンドポイント：https://supporter-checkout.green-firefly-b167.workers.dev/
  - shinonomekazan.com のゾーン（DNS）は Cloudflare 管理外のため、カスタムルートではなく workers.dev を使用する。申し込みページ（public/pages/supporter.html）のフォーム送信先もこのURL。
- 必要なシークレット：`STRIPE_API_KEY`
  - Stripe の制限付きキー（Checkout Sessions / Customers / Subscriptions の作成のみ書き込み可、連結アカウントは権限なし）。値は Cloudflare ダッシュボードの Worker「設定 → 変数とシークレット」に Production の Secret として設定する。リポジトリやチャットには書かない。
- 動作：申し込みフォームの POST を受け、利用規約への同意（`terms_agreed=yes`）を確認したうえで Stripe Checkout Session（サブスクリプション）を作成し、決済ページへ 303 リダイレクトする。同意の証跡は Session と Subscription のメタデータ（`terms_agreed` / `terms_version` / `agreed_at`）に残す。同意なし・本文なしの送信は申し込みページへ `?error=terms` 付きで 302 で戻す。GET は申し込みページへ 302。

### デプロイ

現行は Cloudflare ダッシュボードへの貼り付けデプロイ。コードを変更したら、このリポジトリの `supporter-checkout.js` を正として、ダッシュボードのエディタへ全文を貼り替えて「保存してデプロイ」する。ダッシュボード側だけを直接編集しない（リポジトリと本番がずれるため）。

将来 Cloudflare の Git 連携（Workers Builds）に切り替える場合は、同梱の `wrangler.toml` を使う。接続は Cloudflare ダッシュボード側でリポジトリとブランチを指定して行う。

### 動作確認

デプロイ後は次を確認する（実際の支払いは発生しない範囲）。

1. GET で申し込みページへリダイレクトされる。
2. 同意なしの POST が申し込みページへエラー付きで戻る。
3. 本文のない POST でも 500 にならず、同意エラーとして戻る。
4. 同意ありの送信で Stripe の決済ページ（本番セッション）が発行される。

### 経緯

- 2026-12-21：作成・デプロイ。規約同意を Stripe アカウント共通のチェックボックス枠ではなく自前で持つため、申し込みページ＋Worker＋Checkout Sessions の形にした。同意はチェックボックスなしのみなし同意（規約リンク付き）。
- 2026-12-21：本文のない POST で 500 になる穴を修正（フォーム解析失敗を同意エラーとして扱う）。本番アクティブバージョン 985ba07b で確認済み。
