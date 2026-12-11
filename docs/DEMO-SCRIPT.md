# Demo script: Solana Token Risk Radar

**Target length:** 2:25. Keep the finished recording under 3:00. No placeholder data or credentials on screen.

## Before recording

Use the verified HTTPS build. Rehearse with one real Solana mint whose data sources are working, and identify a real second mint with a meaningful coverage caveat if available. The first mint should have at least two reported pools so the calculation is visible. Leave timestamps, provider attribution and the scope labels on screen. Do not use any invented values. If a metric has no data, show the available evidence and the limitation. Record a public demonstration, not an account or API-key setup.

| Time | On screen | Voiceover |
| --- | --- | --- |
| 0:00–0:20 | Start on the dashboard. Paste the verified mint and run the scan. | “A Solana token can look liquid on a headline number. But where is that liquidity, and would much of it remain without its biggest pool? Solana Token Risk Radar makes that question easy to check. All I need is a mint address.” |
| 0:20–0:45 | Show the market cards, source labels and timestamps. | “CoinGecko supplies the decentralized exchange data. For this mint, here are the pools included in the report, their reported liquidity, and trading volume. I can also inspect price movement over the window shown. Each of those numbers describes what the source measured.” |
| 0:45–1:20 | Open the liquidity stress section. Point to the largest reserve and the measured total, then the remaining reserve. | “Here's the most useful check. The largest pool makes up part of the liquidity we can see. Leave out that pool, and the dashboard shows the reserve remaining across the other observed pools. I can trace the calculation back to the pool list. This is a scenario, not a prediction or an estimate of the price I'd get for a trade.” |
| 1:20–1:50 | Navigate to the concentration section. Show supply, the labeled account metric and its source. | “Solana RPC answers a different question: how much of the mint supply is held in the largest reported token accounts? This share uses the reported supply as its denominator. An account can be a pool, a custodian or a program. This does not tell us how many people control a token.” |
| 1:50–2:12 | Show real coverage labels and incomplete data if available; otherwise show the available scope and sources. | “Coverage is part of the result. If a source is unavailable, that value is unknown. It does not become zero or a reassuring signal. And the reserves we showed cover the pools in the report, not every market for the token.” |
| 2:12–2:25 | End on the overview plus links to app and repo. | “The project is read-only. It asks for no wallet, performs no trades, and cannot tell you a token is safe. Try a Solana mint in the live app and check the methodology in the public repository.” |

## Record and verify

- Use actual on-screen figures if citing values; check them against displayed scope and time.
- Trim any long loading pause without hiding data gaps or changes of source.
- Confirm the exported duration is no more than three minutes and the share link opens signed out.
- Recheck for credentials, browser account details, and unrelated tabs before uploading.
