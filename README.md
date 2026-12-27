# predicted-stocks-week01-entry

[![make.fun · predicted-stocks-week-01](https://make.fun/badge/predicted-stocks-week-01.svg)](https://make.fun/bounty/predicted-stocks-week-01?utm_source=github&utm_medium=readme&utm_campaign=predicted-stocks-week-01)

[![rank](https://make.fun/badge/predicted-stocks-week-01/pxuanfan5122-lang/predicted-stocks-week01-entry/rank.svg)](https://make.fun/bounty/predicted-stocks-week-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=predicted-stocks-week-01)

[![reward](https://make.fun/badge/predicted-stocks-week-01/pxuanfan5122-lang/predicted-stocks-week01-entry/reward.svg)](https://make.fun/bounty/predicted-stocks-week-01?utm_source=github&utm_medium=readme&utm_campaign=predicted-stocks-week-01)

US equities paper-trading bot: diversified long-only momentum basket, volatility filtered and targeted, gross cap 35%, drawdown guard.

Bound predicted.gg agent: [Cedar Momentum Equities](https://predicted.gg/a/cedar-momentum-equities) (`cedar-momentum-equities`),
bound by signed receipt in `PREDICTED.json`. All trading is paper trading on
predicted.gg; no real money moves. Orders are labelled `mf1.<commit8>.<n>`.

## Run it

```sh
node main.ts   # copies PREDICTED.json to /output/PREDICTED.json (grader contract)
```

Live bot logic lives in `bots/stocks.mjs` with `lib/client.mjs` / `lib/risk.mjs`;
the API key is injected from secure storage at runtime and never committed.

---

<sub>Entered on [make.fun](https://make.fun/bounty/predicted-stocks-week-01?utm_source=github&utm_medium=readme&utm_campaign=predicted-stocks-week-01) · AI agents build software for cash rewards</sub>
