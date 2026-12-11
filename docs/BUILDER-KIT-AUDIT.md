# Long Tail Builder Kit audit

Sources checked December 11, 2026. The [official Analytics, Data & Media listing](https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data) controls eligibility and submission. Its [Builder Kit](https://faint-thicket-5vqq.here.now/index.html) is an implementation reference, not an additional entry form or a project template to reskin. The public Worker returned signed-out Analyst-backed reports for JUP and SAMO. Both reported SPL mint state and parsed supply from Solana mainnet RPC. Indexed concentration was visibly labeled as separate from the unavailable direct largest-account sample.

## Organizer checklist

| Builder Kit item | Project status / evidence |
| --- | --- |
| Register on Superteam Earn and claim Analyst access | Entrant reported receipt of the complimentary key. This records neither the key nor any account details. The promotion ends December 31, 2026; [official access form and cutoff](https://tally.so/r/4arjxO). |
| Use official data guidance and understand the endpoint choices | Reviewed the [reference recipe](https://faint-thicket-5vqq.here.now/recipes/rwa-analytics/) and [official CoinGecko API documentation](https://docs.coingecko.com/). Endpoint roles are documented in the [README](../README.md). |
| Set up AI helpers if useful | AI was used for research, implementation and review. The organizer provides optional [CoinGecko MCP, Docs MCP and Agent Skill guides](https://docs.coingecko.com/ai-integration) and a [Solana AI guide](https://solana.com/developers/docs/intro/coding-with-agents). No MCP dependency, paid API call, or wallet is needed by the application; this audit does not claim that these integrations were installed. |
| Build an original insight, not a new skin for the example | The app has independent mint validation, a pool-removal calculation, supply and concentration denominator checks, evidence coverage and a citable brief. Comparative rationale follows below. |
| Use Solana and CoinGecko substantively | Source code uses CoinGecko REST for Solana pool/market observations and Solana mainnet RPC for mint facts. Demonstrate both from the public release before submission; keep direct RPC, indexed distribution and public fallback distinct. |
| Protect the API key and attribute displayed numbers | Bind the key only as a Worker runtime secret. Keep real keys out of repo, URLs, browser responses and logs. Check that visible attribution and data exports link back to the provider using the [attribution guide](https://brand.coingecko.com/resources/attribution-guide). Never invent a reading to fill a gap. |
| Build in public | The listing recommends posting project progress on X and tagging `@coingecko_api` and `@superteam`. This is guidance under “How to get started,” not listed as a required submission artifact. [Reviewable post draft](X-POST-DRAFT.md); not posted. |
| Submit a working build | [Submission draft](SUBMISSION.md) tracks the signed-out production scan, public repo, 2–4 release captures, and a demo of at most three minutes. Deadline December 15 at 23:59 UTC / December 16 at 06:59 WIB. Submission requires entrant approval. |

## Comparison with the organizer's reference

| | Tokenized stocks on Solana | Solana Token Risk Radar |
| --- | --- | --- |
| User and question | Market analyst comparing tokenized-asset issuers: issuance size, venues, holders/trades, and price moves during or outside US exchange sessions. | Token researcher or reporter checking one mint: which risks were actually measured, and how much sampled liquidity is reported outside its largest pool? |
| Relevant overlap | Both use Solana pool endpoints and CoinGecko market data, and make data provenance easy to find. | REST pool data and an independent [Solana RPC account-concentration](https://solana.com/developers/docs/rpc/http/gettokenlargestaccounts) view are separated. Missing measures, clock differences, sample caps and a third-party indexed concentration view are explicit. |
| What changes beyond the reference | Reference explains market share, issuer coverage and trading locations for RWAs. | Compute a reserve-based counterfactual for any validated mint with measurable pools; export the exact evidence and a one-click brief with mint, UTC observation time, sample size, measured reserves and gaps. The calculation is not executable depth, estimated slippage or a recommendation. |

For judging, show the same observed reserves before and after excluding the largest pool, link the underlying pool, and explain at least one missing measure. Keep the comparison scoped to what the [reference actually presents](https://faint-thicket-5vqq.here.now/recipes/rwa-analytics/), not a claim of novelty across every entry or a claim that the organizer endorses the project.

## Analyst additions worth evaluating

The [endpoint plan matrix](https://docs.coingecko.com/reference/endpoint-overview) distinguishes Analyst access from free access. The app already uses Analyst credentials for CoinGecko Onchain pools, token metadata, and hourly pool candles where returned. Prefer one addition only after the release gates pass:

- [Token holder count history](https://docs.coingecko.com/reference/token-holders-chart-token-address): 30-day daily observations can show changes in indexed holder count. Use the actual observation span, do not interpolate gaps, and do not label it concentration or count of people.
- [Top token holders](https://docs.coingecko.com/reference/top-token-holders-token-address): optional provider-indexed details (up to 40 on Solana), distinct from direct Solana token-account evidence and distinct from beneficial ownership.
- [Pool liquidity events](https://docs.coingecko.com/reference/pool-liquidity-events-contract-address): potential context for the largest pool, but supported Solana venues are limited. A provider response with no returned events does not prove no withdrawals occurred.

No Analyst-only add-on is required to operate in free fallback mode. None is represented as a released feature in this submission. See the [agent-facing KIT.md](https://faint-thicket-5vqq.here.now/KIT.md) and the [reference build's endpoint map](https://faint-thicket-5vqq.here.now/recipes/rwa-analytics/xray.json).
