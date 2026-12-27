// Shared risk helpers for the three predicted.gg paper-trading bots.
// Pure functions only: no network, no clock, no randomness, no secrets.

export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

export function returns(closes) {
  const out = [];
  for (let i = 1; i < closes.length; i++) {
    if (closes[i - 1] > 0 && closes[i] > 0) out.push(Math.log(closes[i] / closes[i - 1]));
  }
  return out;
}

export function stdev(xs) {
  if (xs.length < 2) return 0;
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1));
}

/** Annualised volatility from a close series sampled `periodsPerYear` times/year. */
export function annVol(closes, periodsPerYear = 252) {
  return stdev(returns(closes)) * Math.sqrt(periodsPerYear);
}

export function momentum(closes, lookback) {
  if (closes.length <= lookback) return 0;
  const a = closes[closes.length - 1 - lookback];
  const b = closes[closes.length - 1];
  return a > 0 ? b / a - 1 : 0;
}

export function ema(closes, span) {
  if (!closes.length) return 0;
  const k = 2 / (span + 1);
  let e = closes[0];
  for (let i = 1; i < closes.length; i++) e = closes[i] * k + e * (1 - k);
  return e;
}

/**
 * Drawdown guard: full size at 0% drawdown, linearly to zero at `haltAt`.
 * MPPM(gamma=10) punishes variance hard, so protecting the path matters
 * more than squeezing return.
 */
export function drawdownScale(drawdown, haltAt = 0.04) {
  if (!(drawdown > 0)) return 1;
  return clamp(1 - drawdown / haltAt, 0, 1);
}

/** Volatility-targeted weight for one name, capped. */
export function volTargetWeight(vol, targetVol, cap) {
  if (!(vol > 0)) return 0;
  return clamp(targetVol / vol, 0, cap);
}

/** Scale a weight map so gross exposure does not exceed `grossCap`. */
export function capGross(weights, grossCap) {
  const gross = Object.values(weights).reduce((a, w) => a + Math.abs(w), 0);
  if (gross <= grossCap || gross === 0) return { ...weights };
  const s = grossCap / gross;
  return Object.fromEntries(Object.entries(weights).map(([k, w]) => [k, w * s]));
}

/**
 * Race-order label required by make.fun: mf1.<commit8>.<n>
 * At least 80% of accepted orders must carry it; we label 100%.
 */
export function makeLabel(commit8, n) {
  if (!/^[0-9a-f]{8}$/i.test(commit8)) throw new Error("commit8 must be 8 hex chars");
  if (!Number.isInteger(n) || n < 0) throw new Error("label counter must be a non-negative integer");
  return `mf1.${commit8.toLowerCase()}.${n}`;
}

export const LABEL_RE = /^mf1\.[0-9a-f]{8}\.\d+$/;

/** Decimal string for the API (amounts are never JSON numbers). */
export function dec(x, places = 2) {
  return Number(x).toFixed(places);
}

/**
 * Turn target weights into rebalance orders vs current position notionals.
 * Skips trades below `minTradeFrac` of equity (low turnover / fee control).
 */
export function rebalanceOrders({ equity, targets, positions = {}, commit8, seqStart = 0, minTradeFrac = 0.015, assetClass, type = "market", timeInForce = "day" }) {
  const orders = [];
  let n = seqStart;
  const symbols = new Set([...Object.keys(targets), ...Object.keys(positions)]);
  for (const symbol of [...symbols].sort()) {
    const targetUsd = (targets[symbol] ?? 0) * equity;
    const currentUsd = positions[symbol] ?? 0;
    const delta = targetUsd - currentUsd;
    if (Math.abs(delta) < minTradeFrac * equity) continue;
    orders.push({
      client_order_id: makeLabel(commit8, n++),
      symbol,
      asset_class: assetClass,
      side: delta > 0 ? "buy" : "sell",
      notional: dec(Math.abs(delta)),
      type,
      time_in_force: timeInForce,
    });
  }
  return orders;
}
