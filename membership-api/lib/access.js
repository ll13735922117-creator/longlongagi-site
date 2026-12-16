/* Decides membership from subscription rows already returned by Waffo.
   Status rules follow the documented set: pending, active, trialing,
   canceling, past_due, canceled, expired. This product has no trial. */

export const STORE_ID = "STO_45WR01iJsxzVFQUeGey1aD";
export const PRODUCT_ID = "PROD_57HlmvonAZFhBQqN8n7m4i";

export function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

export function isPlausibleEmail(value) {
  const email = normalizeEmail(value);
  if (!email || email.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/* A date-only period end lasts through that UTC day. A timestamp is compared
   directly. An unreadable value does not grant access. */
export function periodStillOpen(currentPeriodEnd, now) {
  if (typeof currentPeriodEnd !== "string") return false;
  const value = currentPeriodEnd.trim();
  if (!value) return false;
  const instant = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? Date.parse(value + "T23:59:59.999Z")
    : Date.parse(value);
  return Number.isFinite(instant) && now.getTime() <= instant;
}

export function orderGrantsAccess(order, email, now) {
  if (!order || typeof order !== "object") return false;
  const buyer = normalizeEmail(order.buyerEmail);
  if (!buyer || buyer !== normalizeEmail(email)) return false;
  const productId = order.subscriptionProduct && order.subscriptionProduct.id;
  if (productId !== PRODUCT_ID) return false;
  const status = String(order.status || "").trim().toLowerCase();
  if (status === "active") return true;
  if (status === "canceling") return periodStillOpen(order.currentPeriodEnd, now);
  return false;
}

export function listGrantsAccess(orders, email, now) {
  if (!Array.isArray(orders)) return false;
  return orders.some(function (order) {
    return orderGrantsAccess(order, email, now);
  });
}
