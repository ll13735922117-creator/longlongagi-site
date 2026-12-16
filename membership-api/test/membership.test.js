import assert from "node:assert/strict";
import { createHash, createVerify, generateKeyPairSync } from "node:crypto";
import test from "node:test";
import { listGrantsAccess, PRODUCT_ID } from "../lib/access.js";
import { PAGE_SIZE, signGraphqlBody, SUBSCRIPTION_QUERY } from "../lib/waffo.js";
import { createMembershipServer } from "../server.js";

const NOW = new Date("2026-06-15T12:00:00.000Z");
const EMAIL = "Buyer@Example.com";
const OTHER_PRODUCT = "PROD_ai_assistant_990";

function order(overrides) {
  return Object.assign({
    buyerEmail: "buyer@example.com",
    status: "active",
    currentPeriodEnd: "2026-07-15T12:00:00.000Z",
    subscriptionProduct: { id: PRODUCT_ID }
  }, overrides);
}

function listen(server) {
  return new Promise(function (resolve) {
    server.listen(0, "127.0.0.1", function () {
      resolve(server.address().port);
    });
  });
}

function close(server) {
  return new Promise(function (resolve, reject) {
    server.close(function (error) { if (error) reject(error); else resolve(); });
  });
}

function pemKey() {
  const pair = generateKeyPairSync("rsa", { modulusLength: 2048 });
  return {
    privateKey: pair.privateKey.export({ type: "pkcs1", format: "pem" }).toString(),
    publicKey: pair.publicKey
  };
}

function mockWaffo(pages) {
  const calls = [];
  const fetchImpl = async function (url, init) {
    const body = JSON.parse(init.body);
    calls.push({ url: url, init: init, body: body });
    const offset = body.variables.offset;
    const batch = pages[offset] || [];
    return {
      ok: true,
      status: 200,
      json: async function () { return { data: { subscriptionOrders: batch } }; }
    };
  };
  return { fetchImpl: fetchImpl, calls: calls };
}

async function post(port, body, headers) {
  const response = await fetch("http://127.0.0.1:" + port + "/v1/membership", {
    method: "POST",
    headers: Object.assign({ "Content-Type": "application/json" }, headers || {}),
    body: JSON.stringify(body)
  });
  const text = await response.text();
  return { status: response.status, json: JSON.parse(text), text: text, headers: response.headers };
}

test("active matching product unlocks, including a different email case", function () {
  assert.equal(listGrantsAccess([order()], EMAIL, NOW), true);
});

test("wrong product, unknown email, and inactive statuses do not unlock", function () {
  assert.equal(listGrantsAccess([order({ subscriptionProduct: { id: OTHER_PRODUCT, name: "ai助手" } })], EMAIL, NOW), false);
  assert.equal(listGrantsAccess([order()], "someone-else@example.com", NOW), false);
  for (const status of ["pending", "trialing", "past_due", "canceled", "expired", "closed"]) {
    assert.equal(listGrantsAccess([order({ status: status })], EMAIL, NOW), false, status);
  }
});

test("canceling unlocks only while currentPeriodEnd is still open", function () {
  assert.equal(listGrantsAccess([order({ status: "canceling", currentPeriodEnd: "2026-06-20T00:00:00.000Z" })], EMAIL, NOW), true);
  assert.equal(listGrantsAccess([order({ status: "canceling", currentPeriodEnd: "2026-06-15" })], EMAIL, NOW), true);
  assert.equal(listGrantsAccess([order({ status: "canceling", currentPeriodEnd: "2026-06-14" })], EMAIL, NOW), false);
  assert.equal(listGrantsAccess([order({ status: "canceling", currentPeriodEnd: "2026-06-15T00:00:00.000Z" })], EMAIL, NOW), false);
  assert.equal(listGrantsAccess([order({ status: "canceling", currentPeriodEnd: null })], EMAIL, NOW), false);
  assert.equal(listGrantsAccess([order({ status: "canceling", currentPeriodEnd: undefined })], EMAIL, NOW), false);
  assert.equal(listGrantsAccess([order({ status: "canceling", currentPeriodEnd: "" })], EMAIL, NOW), false);
});

test("a later active renewal still unlocks and a canceled row does not", function () {
  const rows = [
    order({ status: "canceled", currentPeriodEnd: "2026-05-01T00:00:00.000Z" }),
    order({ status: "active", currentPeriodEnd: "2026-08-15T00:00:00.000Z" })
  ];
  assert.equal(listGrantsAccess(rows, EMAIL, NOW), true);
  assert.equal(listGrantsAccess([order({ status: "canceled" })], EMAIL, NOW), false);
});

test("the query asks only for active and canceling rows of this store and reads the product id", function () {
  assert.match(SUBSCRIPTION_QUERY, /status: \{ in: \["active", "canceling"\] \}/);
  assert.match(SUBSCRIPTION_QUERY, /subscriptionProduct \{ id \}/);
  assert.match(SUBSCRIPTION_QUERY, /buyerEmail/);
  assert.match(SUBSCRIPTION_QUERY, /currentPeriodEnd/);
  assert.doesNotMatch(SUBSCRIPTION_QUERY, /buyerEmail: \{/);
});

test("missing API credentials do not unlock and do not call Waffo", async function () {
  let called = false;
  const server = createMembershipServer({
    env: {},
    fetchImpl: async function () { called = true; throw new Error("should not be called"); },
    now: function () { return NOW; }
  });
  const port = await listen(server);
  try {
    const health = await fetch("http://127.0.0.1:" + port + "/health");
    assert.equal(health.status, 503);
    const result = await post(port, { email: EMAIL });
    assert.equal(result.status, 503);
    assert.deepEqual(result.json, { member: false, error: "unavailable" });
    assert.equal(called, false);
  } finally {
    await close(server);
  }
});

test("server grants access only for a matching active subscription", async function () {
  const keys = pemKey();
  const filler = [];
  for (let i = 0; i < PAGE_SIZE; i += 1) {
    filler.push(order({ buyerEmail: "other" + i + "@example.com" }));
  }
  filler[1] = order({ subscriptionProduct: { id: OTHER_PRODUCT, name: "ai助手" } });
  const pages = {
    0: filler,
    50: [order({ buyerEmail: "buyer@example.com", status: "active" })]
  };
  const waffo = mockWaffo(pages);
  const server = createMembershipServer({
    env: {
      WAFFO_MERCHANT_ID: "MER_test",
      WAFFO_PRIVATE_KEY: keys.privateKey.replace(/\n/g, "\\n")
    },
    fetchImpl: waffo.fetchImpl,
    now: function () { return NOW; }
  });
  const port = await listen(server);
  try {
    const yes = await post(port, { email: "  BUYER@example.com " }, { Origin: "https://longlongagi.xyz" });
    assert.equal(yes.status, 200);
    assert.deepEqual(yes.json, { member: true });
    assert.equal(yes.headers.get("access-control-allow-origin"), "https://longlongagi.xyz");
    assert.equal(yes.text.includes("buyer@example.com"), false);
    assert.equal(waffo.calls.length, 2);
    assert.equal(waffo.calls[0].url, "https://api.waffo.ai/v1/graphql");
    assert.equal(waffo.calls[0].body.variables.storeId, "STO_45WR01iJsxzVFQUeGey1aD");
    assert.equal(waffo.calls[0].body.variables.offset, 0);
    assert.equal(waffo.calls[1].body.variables.offset, 50);
    const signature = waffo.calls[0].init.headers["X-Signature"];
    const timestamp = waffo.calls[0].init.headers["X-Timestamp"];
    const bodyHash = createHash("sha256").update(waffo.calls[0].init.body).digest("base64");
    const canonical = ["POST", "/v1/graphql", timestamp, bodyHash].join("\n");
    assert.equal(createVerify("RSA-SHA256").update(canonical).verify(keys.publicKey, signature, "base64"), true);
    assert.equal(signGraphqlBody(waffo.calls[0].init.body, keys.privateKey, timestamp), signature);

    const no = await post(port, { email: "missing@example.com" }, { Origin: "https://www.longlongagi.xyz" });
    assert.deepEqual(no.json, { member: false });
    assert.equal(no.headers.get("access-control-allow-origin"), "https://www.longlongagi.xyz");

    const foreign = await post(port, { email: EMAIL }, { Origin: "https://evil.example" });
    assert.equal(foreign.headers.get("access-control-allow-origin"), null);

    const inactive = await post(port, { email: "past-due@example.com" });
    assert.equal(inactive.json.member, false);
  } finally {
    await close(server);
  }
});

test("canceling, wrong product, and Waffo errors stay locked through the HTTP check", async function () {
  const keys = pemKey();
  const cases = [
    { rows: [order({ status: "canceling", currentPeriodEnd: "2026-06-20T00:00:00.000Z" })], email: EMAIL, member: true },
    { rows: [order({ status: "canceling", currentPeriodEnd: "2026-06-01T00:00:00.000Z" })], email: EMAIL, member: false },
    { rows: [order({ status: "pending" })], email: EMAIL, member: false },
    { rows: [order({ subscriptionProduct: { id: OTHER_PRODUCT } })], email: EMAIL, member: false }
  ];
  for (const item of cases) {
    const server = createMembershipServer({
      env: { WAFFO_MERCHANT_ID: "MER_test", WAFFO_PRIVATE_KEY: keys.privateKey },
      fetchImpl: mockWaffo({ 0: item.rows }).fetchImpl,
      now: function () { return NOW; }
    });
    const port = await listen(server);
    try {
      const result = await post(port, { email: item.email });
      assert.equal(result.json.member, item.member, item.rows[0].status + " " + item.rows[0].currentPeriodEnd);
      assert.equal(result.text.includes("@"), false);
    } finally {
      await close(server);
    }
  }

  const broken = createMembershipServer({
    env: { WAFFO_MERCHANT_ID: "MER_test", WAFFO_PRIVATE_KEY: keys.privateKey },
    fetchImpl: async function () {
      return { ok: false, status: 500, json: async function () { return { errors: [{ message: "no" }] }; } };
    },
    now: function () { return NOW; }
  });
  const port = await listen(broken);
  try {
    const result = await post(port, { email: EMAIL });
    assert.equal(result.status, 503);
    assert.deepEqual(result.json, { member: false, error: "unavailable" });
  } finally {
    await close(broken);
  }
});

test("rate limit and disallowed preflight do not unlock", async function () {
  const keys = pemKey();
  const server = createMembershipServer({
    env: { WAFFO_MERCHANT_ID: "MER_test", WAFFO_PRIVATE_KEY: keys.privateKey },
    fetchImpl: mockWaffo({ 0: [] }).fetchImpl,
    now: function () { return NOW; },
    rateLimit: { max: 2, windowMs: 60 * 1000 }
  });
  const port = await listen(server);
  try {
    assert.equal((await post(port, { email: "a@example.com" })).status, 200);
    assert.equal((await post(port, { email: "b@example.com" })).status, 200);
    const limited = await post(port, { email: EMAIL });
    assert.equal(limited.status, 429);
    assert.deepEqual(limited.json, { member: false, error: "unavailable" });

    const preflight = await fetch("http://127.0.0.1:" + port + "/v1/membership", {
      method: "OPTIONS",
      headers: { Origin: "http://127.0.0.1:8765", "Access-Control-Request-Method": "POST" }
    });
    assert.equal(preflight.status, 403);
    assert.equal(preflight.headers.get("access-control-allow-origin"), null);

    const allowed = await fetch("http://127.0.0.1:" + port + "/v1/membership", {
      method: "OPTIONS",
      headers: { Origin: "https://longlongagi.xyz", "Access-Control-Request-Method": "POST" }
    });
    assert.equal(allowed.status, 204);
    assert.equal(allowed.headers.get("access-control-allow-origin"), "https://longlongagi.xyz");
  } finally {
    await close(server);
  }
});
