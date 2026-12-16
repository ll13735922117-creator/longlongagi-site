import { createHash, sign } from "node:crypto";
import { listGrantsAccess, PRODUCT_ID, STORE_ID } from "./access.js";

/* Fields below are the ones Waffo documents on subscription orders:
   https://docs.waffo.ai/api-reference/endpoints/graphql/orders-and-payments
   buyerEmail, status, and currentPeriodEnd are on the list examples.
   subscriptionProduct { id } is on the subscription order detail example
   in the official SDK GraphQL guide. status `in` is a documented StringFilter.
   buyerEmail is not a documented filter on this query, so the email and
   product are matched here after the list returns. */
export const GRAPHQL_PATH = "/v1/graphql";
export const DEFAULT_GRAPHQL_URL = "https://api.waffo.ai/v1/graphql";
export const PAGE_SIZE = 50;
export const MAX_PAGES = 40;

export const SUBSCRIPTION_QUERY = `query ($storeId: String!, $offset: Int!) {
  subscriptionOrders(
    storeId: $storeId
    limit: ${PAGE_SIZE}
    offset: $offset
    filter: { status: { in: ["active", "canceling"] } }
  ) {
    buyerEmail
    status
    currentPeriodEnd
    subscriptionProduct { id }
  }
}`;

export function normalizePrivateKey(value) {
  return String(value || "").replace(/\\n/g, "\n").trim();
}

export function credentialsFromEnv(env) {
  const merchantId = String(env.WAFFO_MERCHANT_ID || "").trim();
  const privateKey = normalizePrivateKey(env.WAFFO_PRIVATE_KEY);
  if (!merchantId || !privateKey) return null;
  return { merchantId: merchantId, privateKey: privateKey };
}

export function signGraphqlBody(body, privateKey, timestamp) {
  const bodyHash = createHash("sha256").update(body).digest("base64");
  const canonical = ["POST", GRAPHQL_PATH, timestamp, bodyHash].join("\n");
  return sign("sha256", Buffer.from(canonical), privateKey).toString("base64");
}

export async function memberByEmail(email, options) {
  const env = options.env || {};
  const credentials = credentialsFromEnv(env);
  if (!credentials) {
    return { member: false, error: "unavailable" };
  }
  const fetchImpl = options.fetchImpl || fetch;
  const now = options.now ? options.now() : new Date();
  const url = String(env.WAFFO_GRAPHQL_URL || DEFAULT_GRAPHQL_URL);
  try {
    const orders = await loadSubscriptionOrders(fetchImpl, url, credentials);
    return { member: listGrantsAccess(orders, email, now) };
  } catch (error) {
    return { member: false, error: "unavailable" };
  }
}

async function loadSubscriptionOrders(fetchImpl, url, credentials) {
  const orders = [];
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const batch = await queryPage(fetchImpl, url, credentials, page * PAGE_SIZE);
    orders.push.apply(orders, batch);
    if (batch.length < PAGE_SIZE) return orders;
  }
  throw new Error("subscription list exceeded the page cap");
}

async function queryPage(fetchImpl, url, credentials, offset) {
  const body = JSON.stringify({
    query: SUBSCRIPTION_QUERY,
    variables: { storeId: STORE_ID, offset: offset }
  });
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = signGraphqlBody(body, credentials.privateKey, timestamp);
  const response = await fetchImpl(url, {
    method: "POST",
    redirect: "error",
    headers: {
      "Content-Type": "application/json",
      "X-Merchant-Id": credentials.merchantId,
      "X-Timestamp": timestamp,
      "X-Signature": signature
    },
    body: body
  });
  if (!response.ok) throw new Error("waffo status " + response.status);
  const payload = await response.json();
  if (!payload || payload.errors || !payload.data || !Array.isArray(payload.data.subscriptionOrders)) {
    throw new Error("waffo payload");
  }
  return payload.data.subscriptionOrders;
}

export { PRODUCT_ID, STORE_ID };
