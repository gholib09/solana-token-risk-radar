# Submission draft: Solana Token Risk Radar

**Track:** Long Tail Hackathon, Analytics, Data & Media
**Status:** Draft for entrant review. No project has been submitted.

## Project description

Solana Token Risk Radar is a read-only dashboard for researching a Solana mint. It combines CoinGecko on-chain market observations with Solana RPC data to show where liquidity is concentrated, how much trading activity is reported, how prices have moved, and how much of the mint supply is in its largest token accounts.

The main question the dashboard asks is simple: **how much observed liquidity remains if you leave out the largest pool?** The calculation comes with its inputs and scope so a reader can check it. Market and concentration data have separate sources. If an upstream source is unavailable, the report says what it could not measure.

The product is designed for token researchers, community members and builders who need a quick first pass before looking deeper. There is no wallet connection, order placement, token endorsement or security guarantee. The liquidity view is a counterfactual across observed pools; it does not predict price impact or executable depth.

## Evidence and links

| Artifact | Status |
| --- | --- |
| Live app | Pending HTTPS deployment and signed-out smoke test |
| Public GitHub | Pending repository publication and verification |
| English README and setup | Draft in [the README](../README.md); validate against a clean clone |
| `.env.example` | Confirm final runtime variables, no actual keys |
| Screenshots/GIFs | Four real captures in [screenshots/](screenshots/) |
| Demo video | 1:39 English demo recorded; public share link pending. [Narration script](DEMO-SCRIPT.md). |
| Final submission | Not submitted; awaiting entrant approval after verification |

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

## Screenshot shot list

1. Desktop overview showing one successful mint report and the two data sources.
2. Liquidity stress view with the largest pool's reserve, the measured total, and the remaining reserve.
3. Mobile or low-coverage view demonstrating a real limitation without losing valid data.

These are planned captures. Do not treat them as submission artifacts until the images exist and are reviewed.
