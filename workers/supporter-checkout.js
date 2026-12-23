// 東雲火山サポーター 申し込み用 Checkout Session 発行 Worker
//
// Cloudflare Workers にデプロイして使う。
// Worker 名: supporter-checkout
// 必要なシークレット: STRIPE_API_KEY（Checkout Sessions / Customers / Subscriptions の
// 書き込み権限のみを持つ Stripe 制限付きキー）
// エンドポイント: https://supporter-checkout.green-firefly-b167.workers.dev/
// （shinonomekazan.com のゾーンは Cloudflare 管理外のため、ルートではなく workers.dev を使用）
//
// 申し込みページ（public/pages/supporter.html）のフォームから POST を受け、
// 利用規約への同意を確認したうえで Stripe Checkout Session を作成し、
// 決済ページへ 303 リダイレクトする。同意の証跡は Session と Subscription の
// メタデータ（terms_agreed / terms_version / agreed_at）に残す。

const PRICE_ID = "price_1UoxSLIqWvGaPk4CIIXQ4SNK";
const TERMS_VERSION = "2026-12-23";
const LANDING_URL = "https://shinonomekazan.com/pages/supporter.html";
const SUCCESS_URL = "https://shinonomekazan.com/pages/supporter-thanks.html?session_id={CHECKOUT_SESSION_ID}";

export default {
	async fetch(request, env) {
		if (request.method === "GET") {
			return Response.redirect(LANDING_URL, 302);
		}
		if (request.method !== "POST") {
			return new Response("Method Not Allowed", { status: 405 });
		}
		let form;
		try {
			form = await request.formData();
		} catch {
			return Response.redirect(LANDING_URL + "?error=terms", 302);
		}
		if (form.get("terms_agreed") !== "yes") {
			return Response.redirect(LANDING_URL + "?error=terms", 302);
		}
		const now = new Date().toISOString();
		const params = new URLSearchParams();
		params.set("mode", "subscription");
		params.set("line_items[0][price]", PRICE_ID);
		params.set("line_items[0][quantity]", "1");
		params.set("success_url", SUCCESS_URL);
		params.set("cancel_url", LANDING_URL);
		params.set("locale", "ja");
		params.set("automatic_tax[enabled]", "true");
		params.set("custom_fields[0][key]", "supporter_name");
		params.set("custom_fields[0][label][type]", "custom");
		params.set("custom_fields[0][label][custom]", "お名前");
		params.set("custom_fields[0][type]", "text");
		params.set("custom_fields[0][optional]", "false");
		params.set("metadata[terms_agreed]", "true");
		params.set("metadata[terms_version]", TERMS_VERSION);
		params.set("metadata[agreed_at]", now);
		params.set("subscription_data[metadata][terms_agreed]", "true");
		params.set("subscription_data[metadata][terms_version]", TERMS_VERSION);
		params.set("subscription_data[metadata][agreed_at]", now);
		const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
			method: "POST",
			headers: {
				Authorization: "Bearer " + env.STRIPE_API_KEY,
				"Content-Type": "application/x-www-form-urlencoded",
			},
			body: params.toString(),
		});
		const data = await res.json();
		if (!res.ok || !data.url) {
			return new Response("決済ページの作成に失敗しました。時間をおいて再度お試しください。", {
				status: 502,
				headers: { "Content-Type": "text/plain; charset=utf-8" },
			});
		}
		return Response.redirect(data.url, 303);
	},
};
