# Submission draft: Solana Token Risk Radar

**Track:** Long Tail Hackathon, Analytics, Data & Media
**Status:** Draft for entrant review. No project has been submitted.
**Deadline:** December 15, 2026, 23:59 UTC / December 16, 2026, 06:59 WIB ([official Builder Kit](https://faint-thicket-5vqq.here.now/index.html)).

## Project description

Solana Token Risk Radar is a read-only dashboard for researching a Solana mint. It combines CoinGecko on-chain market observations with Solana RPC data to show where liquidity is concentrated, how much trading activity is reported, how prices have moved, and how much of the mint supply is in its largest token accounts.

The main question the dashboard asks is simple: **how much observed liquidity remains if you leave out the largest pool?** The calculation comes with its inputs and scope so a reader can check it. Copy evidence brief turns that result into a citable paragraph with the mint, observation time, denominator, remaining reserves, provider and gaps. The underlying report is downloadable as JSON. Market and concentration data have separate sources. If an upstream source is unavailable, the report says what it could not measure.

The product is designed for token researchers, community members and builders who need a quick first pass before looking deeper. There is no wallet connection, order placement, token endorsement or security guarantee. The liquidity view is a counterfactual across observed pools; it does not predict price impact or executable depth.

## Evidence and links

| Artifact | Status |
| --- | --- |
| Live app | [Cloudflare Workers endpoint](https://solana-token-risk-radar.mblnjt.workers.dev): a signed-out JUP lookup returned HTTP 200 with 20 CoinGecko Onchain pools after the Worker compatibility fix. Direct Solana RPC was unavailable in that run. Release-level multi-mint, desktop/mobile, and evidence-export verification remain open. |
| Public GitHub | [Solana Token Risk Radar](https://github.com/gholib09/solana-token-risk-radar) |
| English README and setup | [Install, run, data sources and limitations](../README.md); recheck the release commit before submission |
| `.env.example` | [Server configuration template](../.env.example); no real keys belong here |
| Screenshots/GIFs | Four real captures in [screenshots/](screenshots/) |
| Demo video | A 1:39 English development demo has been recorded. Final production recording and signed-out YouTube Unlisted link pending. [Narration script](DEMO-SCRIPT.md). |
| Build in public | [X progress post draft](X-POST-DRAFT.md); tags the two organizer accounts; not posted. |
| Final submission | Not submitted; awaiting entrant approval after verification |

## Builder Kit and originality

See the [Builder Kit audit](BUILDER-KIT-AUDIT.md) for the organizer checklist, a comparison with the [Tokenized stocks on Solana](https://faint-thicket-5vqq.here.now/recipes/rwa-analytics/) example, and AI tooling guidance. The example compares issuer and market coverage; Risk Radar computes a scoped largest-pool removal scenario with citable results and visible data gaps. AI assisted research, implementation and review; organizers provide [AI tooling setup](https://docs.coingecko.com/ai-integration), and none of these developer integrations are required by the running app.

The [track listing](https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data) recommends sharing progress on X with `@coingecko_api` and `@superteam`. Posting does not substitute for the live app, video, or final submission.

## Release checklist

- [ ] Confirm the live app loads signed out and returns actual CoinGecko and Solana results for a validated mint.
- [ ] Repeat on a liquid mint and a lower-coverage mint; verify an invalid mint and provider failure mode. Keep failed metrics visibly unavailable, not zero.
- [ ] Run unit tests and independent checks; record commands/outcomes against the release commit.
- [ ] Recalculate largest-pool share and remaining observed liquidity from the visible evidence; verify at least one concentration denominator, price-history window and volume scope.
- [ ] Check desktop and mobile layouts, keyboard navigation, loading and no-data states, and source links/timestamps.
- [ ] Verify that no repository files, git history, browser bundle, responses or screenshots expose upstream secrets.
- [ ] Publish and verify the public GitHub, live app, and the 2–4 screenshots/GIFs from the actual app.
- [ ] Record the release, time the demo and verify the video link signed out. Use a supported provider: YouTube, Loom, or X.
- [ ] Fill the evidence table with the verified URLs and recheck the [official requirements](COMPETITION.md).
- [ ] Get explicit approval from the entrant before final submission.

## Screenshots in this repository

1. [Desktop JUP overview](screenshots/01-jup-overview.png)
2. [JUP largest-pool removal](screenshots/02-jup-largest-pool-stress.png)
3. [USDC indexed holder evidence](screenshots/03-usdc-indexed-holders.png)
4. [Mobile JUP report](screenshots/04-mobile-jup-report.png)

These captures are from real public-data development runs, not verification of a deployed Analyst release. Refresh the representative captures after the public deployment passes.
