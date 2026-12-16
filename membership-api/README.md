# Membership API

Small server that checks whether an email has a current Waffo subscription for the Astra 6.3 Blender Prompt Membership. The public site is static GitHub Pages and does not run this process. It is not deployed.

The check is for this product only:

- Store: `STO_45WR01iJsxzVFQUeGey1aD`
- Product: `PROD_57HlmvonAZFhBQqN8n7m4i`
- Price: 1.00 USD per month

A different product, including the separate “ai助手” plan at US$9.90 per month, does not unlock the generator.

## Required environment variables

Waffo API key authentication is a merchant id plus an RSA private key. The docs sign `POST /v1/graphql` with `X-Merchant-Id`, `X-Timestamp`, and `X-Signature`. Both values stay on the server. Do not commit them, and do not put them in the site’s JavaScript.

| Name | Required | Purpose |
| --- | --- | --- |
| `WAFFO_MERCHANT_ID` | Yes | Merchant id, such as `MER_...` |
| `WAFFO_PRIVATE_KEY` | Yes | PEM private key. A `\n` sequence in the value is treated as a newline. |

If either value is missing, the server fails closed. `/health` returns 503 and `POST /v1/membership` does not unlock anyone.

## Optional environment variables

| Name | Purpose |
| --- | --- |
| `PORT` | Port to listen on. Defaults to `8787`. Render sets this when the service is hosted later. The process binds `0.0.0.0`. |
| `TRUST_PROXY` | Set to `1` behind Render so the rate limit uses the last address in `X-Forwarded-For`. Leave it unset when running locally. |
| `WAFFO_GRAPHQL_URL` | Override for the GraphQL endpoint. Defaults to `https://api.waffo.ai/v1/graphql`. |

## Run locally

From this folder:

```bash
export WAFFO_MERCHANT_ID="MER_..."
export WAFFO_PRIVATE_KEY="$(cat /path/to/private-key.pem)"
node server.js
```

`POST /v1/membership` with `{ "email": "buyer@example.com" }` returns `{ "member": true }` or `{ "member": false }`. The JSON does not say whether that address exists at Waffo beyond that. Browser calls are accepted only from `https://longlongagi.xyz` and `https://www.longlongagi.xyz`.

The homepage sets `window.ASTRA_MEMBERSHIP_API` in `js/membership-config.js` to `https://longlongagi-membership-api.onrender.com`. If that value is empty, a check does not unlock the generator. A failed or unavailable check does not unlock anyone.

## What the check treats as a member

Waffo subscription statuses are `pending`, `active`, `trialing`, `canceling`, `past_due`, `canceled`, and `expired`.

- `active` for this product unlocks.
- `canceling` unlocks only while `currentPeriodEnd` is present and still in the future. A date-only value lasts through that UTC day.
- `pending`, `trialing`, `past_due`, `canceled`, and `expired` do not unlock. This product has no trial.

The query asks Waffo only for `active` and `canceling` subscriptions in the store, then compares the email without regard to case and requires `subscriptionProduct.id` to be `PROD_57HlmvonAZFhBQqN8n7m4i`. Those fields are the ones documented for subscription orders. Renewals stay `active`, so a later check keeps access. A later check after cancel or expiry locks the browser again.

## Tests

```bash
node --test
```

The tests use a mocked Waffo response. They do not call Waffo and they do not make a payment.

## Hosting

GitHub Pages does not run this folder. The checker is hosted at `https://longlongagi-membership-api.onrender.com`. The page calls that origin. The private key and merchant id stay in that host’s environment, not in this repository.

A saved unlock in the browser is only a convenience. It is re-checked when the page loads and again during a long visit. Clearing site data, editing local storage, or using another browser bypasses the page. This server cannot see those visits.
