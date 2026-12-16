import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import { isPlausibleEmail, normalizeEmail } from "./lib/access.js";
import { memberByEmail } from "./lib/waffo.js";

const ALLOWED_ORIGINS = new Set([
  "https://longlongagi.xyz",
  "https://www.longlongagi.xyz"
]);

export function createMembershipServer(options) {
  const settings = options || {};
  const env = settings.env || process.env;
  const rate = settings.rateLimit || { max: 8, windowMs: 15 * 60 * 1000 };
  const buckets = new Map();

  function allow(ip, now) {
    const windowMs = rate.windowMs;
    const recent = (buckets.get(ip) || []).filter(function (stamp) {
      return now - stamp < windowMs;
    });
    if (recent.length >= rate.max) {
      buckets.set(ip, recent);
      return false;
    }
    recent.push(now);
    buckets.set(ip, recent);
    if (buckets.size > 5000) {
      const oldest = buckets.keys().next().value;
      buckets.delete(oldest);
    }
    return true;
  }

  return createServer(function (req, res) {
    const origin = typeof req.headers.origin === "string" ? req.headers.origin : "";
    if (ALLOWED_ORIGINS.has(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    }
    res.setHeader("Cache-Control", "no-store");

    if (req.method === "OPTIONS") {
      res.statusCode = ALLOWED_ORIGINS.has(origin) ? 204 : 403;
      res.end();
      return;
    }

    if (req.method === "GET" && req.url.split("?")[0] === "/health") {
      const missing = !String(env.WAFFO_MERCHANT_ID || "").trim() || !String(env.WAFFO_PRIVATE_KEY || "").trim();
      sendJson(res, missing ? 503 : 200, missing ? { ok: false } : { ok: true });
      return;
    }

    const path = req.url.split("?")[0];
    if (req.method !== "POST" || path !== "/v1/membership") {
      sendJson(res, 404, { member: false, error: "unavailable" });
      return;
    }

    const ip = clientIp(req, env);
    if (!allow(ip, Date.now())) {
      res.setHeader("Retry-After", "60");
      sendJson(res, 429, { member: false, error: "unavailable" });
      return;
    }

    readJson(req).then(function (body) {
      const email = body && typeof body.email === "string" ? normalizeEmail(body.email) : "";
      if (!isPlausibleEmail(email)) {
        sendJson(res, 200, { member: false });
        return null;
      }
      return memberByEmail(email, {
        env: env,
        fetchImpl: settings.fetchImpl,
        now: settings.now
      }).then(function (result) {
        if (result.error) {
          sendJson(res, 503, { member: false, error: "unavailable" });
          return;
        }
        sendJson(res, 200, { member: result.member === true });
      });
    }).catch(function () {
      sendJson(res, 400, { member: false, error: "unavailable" });
    });
  });
}

function clientIp(req, env) {
  if (String(env.TRUST_PROXY || "") === "1") {
    const header = req.headers["x-forwarded-for"];
    if (typeof header === "string") {
      const parts = header.split(",").map(function (part) { return part.trim(); }).filter(Boolean);
      if (parts.length) return parts[parts.length - 1];
    }
  }
  return req.socket.remoteAddress || "unknown";
}

function readJson(req) {
  return new Promise(function (resolve, reject) {
    const chunks = [];
    let size = 0;
    req.on("data", function (chunk) {
      size += chunk.length;
      if (size > 2048) {
        reject(new Error("body too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", function () {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "null"));
      } catch (error) {
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, status, body) {
  if (res.writableEnded) return;
  const payload = JSON.stringify(body);
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Content-Length", Buffer.byteLength(payload));
  res.end(payload);
}

function isDirectRun() {
  const entry = process.argv[1];
  return Boolean(entry) && import.meta.url === pathToFileURL(entry).href;
}

if (isDirectRun()) {
  const port = Number(process.env.PORT) || 8787;
  const server = createMembershipServer();
  server.listen(port, "0.0.0.0", function () {
    console.log("membership-api listening on 0.0.0.0:" + port);
  });
}
