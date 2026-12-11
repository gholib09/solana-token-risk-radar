# Solana Token Risk Radar

A read-only research dashboard for Solana tokens. Paste a mint address to inspect the liquidity, trading activity, price volatility, and token-account concentration behind it. Each indicator answers three questions: what was measured, where did it come from, and what might the data miss?

**Featured view: liquidity stress.** Where there is pool-level coverage, remove the largest observed pool from the calculation and see how much reported liquidity remains. This is a counterfactual over the observed pools, not a prediction, an executable quote, or an estimate of what would happen to price. Use **Copy evidence brief** in that panel for a plain-text citation: mint, UTC observation time, sample size, reported USD reserves before and after the subtraction, data sources and unmeasured indicators. **Preview evidence brief** shows exactly what will be copied; **Export evidence** provides the underlying JSON.

> Research only. This project does not certify a token as safe, give financial advice, or execute transactions. A low measured signal is not an all-clear.

## Quick start

Requires Node.js 22 or newer and npm. From the project root:

```sh
npm install
cp .env.example .env
npm test
npm start
```

Open `http://localhost:3000` (or the port you set). On Windows PowerShell, use `Copy-Item .env.example .env` in place of `cp`.

| Environment variable | Purpose |
| --- | --- |
| `COINGECKO_DEMO_API_KEY` | Optional server-side key for the [free Demo plan](https://support.coingecko.com/articles/9471335603-user-guide-how-to-sign-up-for-Coingecko-demo-api-and-generate-an-api-key). |
| `COINGECKO_PRO_API_KEY` | Server-side key for Analyst or another eligible Pro-API plan, including complimentary hackathon Analyst access. |
| `COINGECKO_API_KEY` + `COINGECKO_PLAN` | Alternative to the two explicit key variables. Set the plan to `demo`, `analyst`, or `pro` to match the key. |
| `SOLANA_RPC_URL` | Optional HTTPS Solana mainnet RPC endpoint. A public node may rate-limit the report or disable some methods. |
| `PORT` | Local server port; defaults to `3000`. |

Choose one CoinGecko key configuration. Keep real keys or credential-bearing RPC URLs only in your local server environment or deployment secret store. Never commit `.env` or `.dev.vars` and never place a key in frontend code or an example. See [the submission checklist](docs/SUBMISSION.md) for what has and has not been verified.

The server exposes `GET /api/health` and `GET /api/radar?mint=<BASE58_MINT>`. The app can return a partial report when a provider does not supply every required field.

## How CoinGecko API is used

CoinGecko's on-chain data provides the DEX pool and trading side of the report. Pool reserves, reported volume, and price history are venue observations rather than token ownership facts. The dashboard uses its market data to show observed liquidity and trading activity, flag dependence on a single pool, and display volatility when it has sufficient price observations. The data can be delayed or incomplete, particularly for a newly launched mint. Pool aggregates use unique mint-matching pools on the first ranked page (up to 20). An optional CoinGecko contract lookup provides a broader market benchmark, identified separately from the deepest observed pool. If a direct on-chain API call is unavailable and a public GeckoTerminal fallback responds, the report identifies the alternate source rather than presenting it as a direct CoinGecko API response.

[Powered by CoinGecko API](https://www.coingecko.com/en/api) · [CoinGecko API documentation](https://docs.coingecko.com/) · [GeckoTerminal](https://www.geckoterminal.com/solana)

## How Solana is used

The mint address identifies the token on Solana mainnet. Read-only Solana RPC methods, such as [`getTokenSupply`](https://solana.com/docs/rpc/http/gettokensupply) and [`getTokenLargestAccounts`](https://solana.com/docs/rpc/http/gettokenlargestaccounts), provide on-chain facts for the concentration calculation. Concentration is the balance in the reported largest **token accounts** relative to the reported mint supply. A token account can represent custody, a pool, or a program, and one entity can control multiple accounts. This is not beneficial ownership, and mint supply is not necessarily circulating supply. No wallet, account connection, private key, signature, transaction, or trading is needed.

## Reading the report

| Indicator | How to interpret it |
| --- | --- |
| Observed liquidity | Reported USD reserves across the included pools. This is not executable depth or a guaranteed sell price. |
| Largest-pool dependence | The largest observed reserve divided by observed total reserves. Subtract the largest reserve to see what remains in the rest of the measured set. |
| Trading activity | Sum of valid 24-hour reported volumes over the included, deduplicated pools. Reported volume does not establish tradability or rule out wash trading. |
| Price volatility | For the dominant pool, sample standard deviation of 12–24 consecutive hourly log price returns × √24 × 100. This is reported as a daily-scaled percentage, not annualized. The current UTC hour is excluded. Prices use the mint's side of the pair; sparse or missing samples do not mean volatility is low. |
| Token-account concentration | Balance held by the displayed largest token accounts as a share of reported supply. It is not a count or ranking of people. |

Read timing and coverage alongside the figures. Missing, throttled, stale, and unsupported data must be labeled rather than substituted with plausible example numbers. Liquidity and concentration describe different kinds of evidence and can disagree. Source labels identify CoinGecko and Solana separately. Neither source endorses this project.

## What makes it different

Tools such as [TailWatch](https://www.youtube.com/watch?v=aMc3wtD9PtA) also surface liquidity and concentration. Risk Radar's focus is inspecting the evidence behind a signal: an explicit denominator, which pools were observed, what would remain without the largest one, and where data is missing. That makes each number easier to challenge or follow up on.

## Deployment

The intended deployment is one [Cloudflare Worker on the free plan](https://developers.cloudflare.com/workers/platform/pricing/) serving the browser app and read-only API together. Keep upstream credentials in [Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/), not public variables. Do not enable paid services or attach a billing plan. A signed-out JUP lookup on the [public Worker](https://solana-token-risk-radar.mblnjt.workers.dev) returned real CoinGecko Onchain observations. Provider coverage varies; the report explicitly labels unavailable metrics and the release checklist distinguishes confirmed checks from those still pending.

### Free operation after Analyst access ends

Complimentary Analyst access ends **December 31, 2026**. No paid upgrade is required. Before or when it expires:

1. In the Worker’s **Settings → Variables and Secrets**, delete the expired `COINGECKO_PRO_API_KEY`. If using the generic pair instead, remove the Analyst `COINGECKO_API_KEY` and `COINGECKO_PLAN`. Never paste the value into an issue, chat, frontend setting, build log, or README.
2. Optionally create a separate [free Demo API key](https://docs.coingecko.com/demo/reference/authentication) and save it in the production Worker as a **Secret** named `COINGECKO_DEMO_API_KEY`. Or leave all CoinGecko key variables unset for keyless public access. Apply the Worker change and start a fresh lookup. Use the provider labels in the resulting report to check the active data sources. Leave overage off and do not enable any paid plan.
3. Free access has [lower quotas](https://www.coingecko.com/en/api/pricing) and may not expose the same endpoints. In keyless mode GeckoTerminal supplies public pool observations and CoinGecko’s public contract endpoint is queried for the market benchmark; public Solana RPC is independent of either. A free report can be partial. A rate limit is **not** a reason to rotate keys or retry on another host to bypass it.

## Project notes

- [Competition and data-source references](docs/COMPETITION.md)
- [Builder Kit audit, reference comparison, and Analyst endpoint candidates](docs/BUILDER-KIT-AUDIT.md)
- [Production verification checklist](docs/PRODUCTION-CHECKLIST.md)
- [Submission draft and release checklist](docs/SUBMISSION.md)
- [Demo run of show](docs/DEMO-SCRIPT.md)
- [Privacy and data-use notice](docs/PRIVACY-AND-TERMS.md)

## Screenshots

Four images from a real signed-out production run (dated observations, not live quotes):

- [JUP desktop overview and coverage](docs/screenshots/production-jup-overview.png)
- [Largest-pool removal and evidence brief](docs/screenshots/production-jup-stress-and-brief.png)
- [Observed pools and direct-versus-indexed holder evidence](docs/screenshots/production-jup-ledger.png)
- [JUP mobile report](docs/screenshots/production-jup-mobile.png)
