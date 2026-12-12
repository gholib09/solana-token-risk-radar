# Submission draft: Solana Token Risk Radar

**Track:** Long Tail Hackathon, Analytics, Data & Media
**Status:** Draft for entrant review. No project has been submitted.
**Deadline:** December 15, 2026, 23:59 UTC / December 16, 2026, 06:59 WIB ([official Builder Kit](https://faint-thicket-5vqq.here.now/index.html)).

## Project description

Solana Token Risk Radar is a read-only dashboard for researching a Solana mint. It combines CoinGecko on-chain market observations with Solana RPC data to show where liquidity is concentrated, how much trading activity is reported, how prices have moved, and how much of the mint supply is in its largest token accounts.

The main question the dashboard asks is simple: **how much observed liquidity remains if you leave out the largest pool?** The calculation comes with its inputs and scope so a reader can check it. Copy evidence brief turns that result into a citable paragraph with the mint, observation time, denominator, remaining reserves, provider and gaps. The underlying report is downloadable as JSON. Market and concentration data have separate sources. If an upstream source is unavailable, the report says what it could not measure.

The product is designed for token researchers, community members and builders who need a quick first pass before looking deeper. There is no wallet connection, order placement, token endorsement or security guarantee. The liquidity view is a counterfactual across observed pools; it does not predict price impact or executable depth.

## Case study: JUP vs SAMO without their largest pools

**A higher share remaining does not mean more dollars remain.** In these two scans, SAMO retained 63.64% of its sampled reserves, versus 55.35% for JUP. Yet JUP retained about $1.67M versus $132.85K for SAMO. Percentage dependence and absolute reserves answer different questions; neither is a token safety signal.

| Mint | Report time, Dec 12, 2026 (UTC) | Sampled pools | Observed reserves | Largest pool share | Observed reserves remaining |
| --- | --- | ---: | ---: | ---: | ---: |
| JUP | 02:41:51 | 20 | $3.02M | 44.65% | $1.67M (55.35%) |
| SAMO | 02:41:58 | 20 | $208.75K | 36.36% | $132.85K (63.64%) |

**Source:** [Powered by CoinGecko API](https://www.coingecko.com/en/api), as displayed in the production Risk Radar. The dates are report observation times, not synchronized upstream updates. Values are rounded as shown in the app. Each row subtracts the largest pool by USD reserve from that mint’s sampled reserves; the remaining percentage is 100% minus that pool’s share. The sample is not all liquidity. These are dated observations, not executable depth, a slippage estimate, or evidence that either token is safe.

**Try it in under a minute:** Open the [live app](https://solana-token-risk-radar.mblnjt.workers.dev), review and accept its data-use terms, and select **JUP**, then **SAMO**. For each result, open **If the largest pool disappeared** and use **Copy evidence brief** for the timestamped sources and caveats. Current values will differ from this snapshot; the video was recorded on a separate run.

## Evidence and links

| Artifact | Status |
| --- | --- |
| Live app | [Cloudflare Workers endpoint](https://solana-token-risk-radar.mblnjt.workers.dev): signed-out JUP and SAMO each returned HTTP 200 with 20 CoinGecko Onchain pools. Both returned an SPL mint and parsed supply from direct Solana mainnet RPC. Displayed concentration came from the separate CoinGecko index because direct largest-account observations were unavailable. Independent desktop/mobile QA verified lookup, attribution, stress calculations, copy and JSON export. |
| Public GitHub | [Solana Token Risk Radar](https://github.com/gholib09/solana-token-risk-radar) |
| English README and setup | [Install, run, data sources and limitations](../README.md) |
| `.env.example` | [Server configuration template](../.env.example); no real keys belong here |
| Screenshots/GIFs | Four real captures in [screenshots/](screenshots/) |
| Demo video | [YouTube Unlisted demo](https://youtu.be/buNWkXDB0nM), 1:51, in English, recorded from live production. YouTube displays the Unlisted badge. Signed-out playback was confirmed on December 12, 2026. [Narration script](DEMO-SCRIPT.md). |
| Build in public | [X progress post draft](X-POST-DRAFT.md); tags the two organizer accounts; not posted. |
| Final submission | Not submitted; awaiting entrant approval after verification |

## Builder Kit and originality

See the [Builder Kit audit](BUILDER-KIT-AUDIT.md) for the organizer checklist, a comparison with the [Tokenized stocks on Solana](https://faint-thicket-5vqq.here.now/recipes/rwa-analytics/) example, and AI tooling guidance. The example compares issuer and market coverage; Risk Radar computes a scoped largest-pool removal scenario with citable results and visible data gaps. AI assisted research, implementation and review; organizers provide [AI tooling setup](https://docs.coingecko.com/ai-integration), and none of these developer integrations are required by the running app.

The [track listing](https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data) recommends sharing progress on X with `@coingecko_api` and `@superteam`. Posting does not substitute for the live app, video, or final submission.

## Release checklist

- [x] Confirm the live app loads signed out and returns actual CoinGecko and Solana results for a validated mint.
- [x] Repeat on distinct mints (JUP and SAMO); verify an invalid mint and provider failure mode. Keep failed metrics visibly unavailable, not zero.
- [x] Run unit tests and independent checks: 33 tests with `node --test`; signed-out mobile/desktop and exact JSON export tested.
- [x] Recalculate largest-pool share and remaining observed liquidity from the visible evidence; verify at least one concentration denominator, price-history window and volume scope.
- [x] Check desktop and mobile layouts, keyboard navigation, loading and no-data states, and source links/timestamps.
- [x] Scan the repository for credential patterns; inspect browser, reports and screenshots; verify the encrypted binding and synthetic-key non-disclosure tests. Production upstream logging stays disabled.
- [x] Verify the public repository, live app, and four screenshots from the actual app.
- [x] Record a 1:51 English demo of the production release.
- [x] Add the YouTube Unlisted demo link.
- [x] Verify playback while signed out (entrant’s Incognito check, Dec 12, 2026).
- [x] Fill the evidence table with the verified URLs and recheck the [official requirements](COMPETITION.md).
- [ ] Get explicit approval from the entrant before final submission.

## Screenshots from the public release

1. [JUP desktop overview and data coverage](screenshots/production-jup-overview.png)
2. [JUP largest-pool stress and copyable evidence brief](screenshots/production-jup-stress-and-brief.png)
3. [JUP pool evidence and direct-versus-indexed concentration](screenshots/production-jup-ledger.png)
4. [JUP mobile report](screenshots/production-jup-mobile.png)

Captured from a signed-out production run on December 11, 2026 UTC. These are dated observations, not live quotes.
