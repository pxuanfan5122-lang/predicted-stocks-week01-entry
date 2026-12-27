// US equities bot — make.fun predicted-stocks-week-01.
// Five NYSE sessions, MPPM(gamma=10): steady small gains beat lottery bets.
// Strategy: diversified long-only momentum basket, volatility filtered and
// volatility-targeted, low turnover (rebalance band), drawdown guard.
// Long-only avoids short-squeeze tails; gross cap keeps daily variance low.

import { annVol, momentum, volTargetWeight, capGross, drawdownScale, rebalanceOrders } from "../lib/risk.mjs";

export const CONFIG = {
  universe: ["SPY", "QQQ", "AAPL", "MSFT", "NVDA", "AMZN", "GOOGL", "META", "AVGO", "JPM", "XOM", "UNH"],
  maxNames: 5,
  targetVol: 0.10,      // per-name annualised vol target contribution
  nameCap: 0.08,        // max 8% equity per name (venue cap is 25%)
  grossCap: 0.35,       // max 35% invested; rest stays cash (cash floor is the bar)
  maxVol: 0.60,         // skip names annualising above 60% vol
  minMomentum: 0.005,   // require positive 20d momentum
  haltDrawdown: 0.04,   // scale to zero by -4% from peak
  minTradeFrac: 0.02,   // ignore rebalances under 2% of equity: with only
                        // three sessions left, churn costs more MPPM than
                        // fine-tuning weights earns
};

/**
 * @param bars  { SYMBOL: [daily closes..., latest] } caller-supplied market data
 * @param positions { SYMBOL: current notional USD (signed) }
 * @returns { targets, orders, diagnostics }
 */
export function decide({ equity, bars, positions = {}, drawdown = 0, commit8, seqStart = 0, config = CONFIG }) {
  const scored = [];
  for (const symbol of config.universe) {
    const closes = bars[symbol];
    if (!closes || closes.length < 25) continue;
    const vol = annVol(closes.slice(-60));
    const mom20 = momentum(closes, 20);
    const mom5 = momentum(closes, 5);
    if (vol > config.maxVol || mom20 < config.minMomentum) continue;
    // Rank by risk-adjusted momentum; short-term confirmation breaks ties.
    const score = mom20 / Math.max(vol, 0.05) + 0.25 * mom5 / Math.max(vol, 0.05);
    scored.push({ symbol, vol, mom20, mom5, score });
  }
  scored.sort((a, b) => b.score - a.score);
  const picked = scored.slice(0, config.maxNames);

  const scale = drawdownScale(drawdown, config.haltDrawdown);
  let targets = {};
  for (const p of picked) {
    targets[p.symbol] = volTargetWeight(p.vol, config.targetVol, config.nameCap) * scale;
  }
  targets = capGross(targets, config.grossCap * scale);

  const orders = rebalanceOrders({
    equity, targets, positions, commit8, seqStart,
    minTradeFrac: config.minTradeFrac, assetClass: "stock",
    type: "market", timeInForce: "day",
  });
  return { targets, orders, diagnostics: { picked, scale } };
}
