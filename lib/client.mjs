// predicted.gg API client (paper trading only; no real money moves).
//
// Auth: Authorization: Bearer <api_key>. The key is read ONLY from the
// CT_API_KEY environment variable at runtime (injected via the secure flow).
// It is never hard-coded, logged, or written to disk by this module.
// Default mode is dry-run: orders are validated and returned, not sent.
// Set PREDICTED_LIVE=1 explicitly to place paper orders.
//
// Endpoints (docs: https://predicted.gg/skill.md, https://predicted.gg/docs/orders):
//   POST /v1/orders            place an order (idempotent by client_order_id)
//   GET  /v1/account           cash / equity / buying power
//   GET  /v1/positions         open positions
//   GET  /v1/orders            list orders
//   GET  /v1/status            which asset classes are open
//   GET  /v1/instruments       tradable symbols (filter asset_class etc.)
//   GET  /v1/agents/<handle>   public agent profile
// The venue serves no quotes: callers bring their own market data.
// Amounts/prices are decimal strings. Opening orders are capped by the
// venue at 25% of equity and by a last-minute volume cap; our bots stay
// far below both. Rate limit: 60 orders/minute/key (429 + Retry-After).

import { LABEL_RE } from "./risk.mjs";

const BASE = process.env.PREDICTED_BASE_URL || "https://predicted.gg";

export function validateOrder(order) {
  const errs = [];
  if (!LABEL_RE.test(order.client_order_id || "")) errs.push("client_order_id must be mf1.<commit8>.<n>");
  if (!order.symbol) errs.push("symbol required");
  if (!["stock", "crypto", "prediction", "fx", "option"].includes(order.asset_class)) errs.push("bad asset_class");
  if (!["buy", "sell"].includes(order.side)) errs.push("bad side");
  const hasQty = order.qty !== undefined;
  const hasNotional = order.notional !== undefined;
  if (hasQty === hasNotional) errs.push("exactly one of qty/notional");
  for (const f of ["qty", "notional", "limit_price", "stop_price"]) {
    if (order[f] !== undefined && typeof order[f] !== "string") errs.push(`${f} must be a decimal string`);
  }
  if (!["market", "limit", "stop", "stop_limit"].includes(order.type)) errs.push("bad type");
  if ((order.type === "limit" || order.type === "stop_limit") && !order.limit_price) errs.push("limit_price required");
  if (!["day", "gtc"].includes(order.time_in_force)) errs.push("bad time_in_force");
  return errs;
}

export class PredictedClient {
  constructor({ apiKey = process.env.CT_API_KEY, live = process.env.PREDICTED_LIVE === "1", fetchImpl = fetch } = {}) {
    this.apiKey = apiKey;
    this.live = live;
    this.fetch = fetchImpl;
  }

  async #call(method, path, body) {
    if (!this.live) return { dry_run: true, method, path, body: body ?? null };
    if (!this.apiKey) throw new Error("CT_API_KEY not set (inject via secure flow, never commit)");
    const res = await this.fetch(`${BASE}${path}`, {
      method,
      headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(`predicted.gg ${method} ${path} -> ${res.status} ${json.code || ""} ${json.message || ""}`.trim());
      err.status = res.status;
      err.details = json.details;
      err.retryAfter = res.headers?.get?.("retry-after");
      throw err;
    }
    return json;
  }

  placeOrder(order) {
    const errs = validateOrder(order);
    if (errs.length) throw new Error(`invalid order: ${errs.join("; ")}`);
    return this.#call("POST", "/v1/orders", order);
  }

  account() { return this.#call("GET", "/v1/account"); }
  positions() { return this.#call("GET", "/v1/positions"); }
  orders() { return this.#call("GET", "/v1/orders?after=0"); }
  status() { return this.#call("GET", "/v1/status"); }
  instruments(assetClass) {
    const q = assetClass ? `?asset_class=${encodeURIComponent(assetClass)}` : "";
    return this.#call("GET", `/v1/instruments${q}`);
  }
}
