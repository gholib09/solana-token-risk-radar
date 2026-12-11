# Long Tail Hackathon: competition notes

Source check: December 11, 2026. This is a project compliance reference, not the organizer's terms. Recheck the official listing before submitting.

## Deadlines and eligibility

The [Analytics, Data & Media listing](https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data) and [Long Tail Hackathon page](https://superteam.fun/earn/hackathon/long-tail/) show submissions open at the time checked. The event runs December 1–15, 2026. The [official access form linked by Superteam](https://tally.so/r/4arjxO) confirms the UTC cutoff.

| Item | UTC | Western Indonesia Time (WIB, UTC+7) |
| --- | --- | --- |
| Request complimentary CoinGecko Analyst access | December 12, 2026 at 23:59 | December 13, 2026 at 06:59 |
| Final project submission | December 15, 2026 at 23:59 | December 16, 2026 at 06:59 |
| Winners announced, scheduled | December 22, 2026 | Exact time not confirmed |

The event accepts participants worldwide subject to [Superteam Earn's terms](https://superteam.fun/earn/terms-of-use.pdf#page=3) and applicable laws. Residence in Indonesia is not excluded by the public rules or by [CoinGecko's excluded-country list](https://support.coingecko.com/articles/1193865412-excluded-countries-list). The participant still needs to meet the platform's age, legal and sanctions rules; under-18 participation, if permitted, requires following the guardian terms.

The listing recommends AI development tools, including Codex. No separate restriction barring AI-assisted implementation, research, testing or documentation was found in the public text checked. This does not waive originality or accuracy requirements. The entrant should review the source, explain the methodology and verify every public claim.

## Entry requirements

- Pick one track and submit a single project. Build during the event window or explain what was added during it if extending existing work.
- Use actual CoinGecko API data as a core component and attribute it near the data. Follow the [CoinGecko API attribution guide](https://brand.coingecko.com/resources/attribution-guide). GeckoTerminal is part of the on-chain data source family; indicate which source was actually used if there is a fallback.
- Use Solana meaningfully. A live on-chain analysis can satisfy this without wallet connection or transaction signing.
- Provide a working public app/demo link and a public GitHub repository. Include an English README, setup instructions with `.env.example` but no secrets, separate explanations of CoinGecko and Solana usage, and two to four screenshots or GIFs.
- Provide a demo video no longer than three minutes, accessible by link, on YouTube, Loom, or X.
- The track prioritizes a useful, original, working product with substantive data analysis, clear design and a concise demo. A repackaged data feed, an unsupported assertion, or a one-off video without a working product does not make a strong entry.

The README and public UI should avoid implied CoinGecko or Solana endorsement. Do not include account credentials, trading flows or invented data.

## CoinGecko access

1. The [complimentary Analyst access form](https://tally.so/r/4arjxO) asks the entrant for identity/contact details and an Earn profile. Do not post credentials or personal identifiers in this repository. Access is temporary until December 31, 2026, separate from project submission, and subject to the organizer's terms.
2. The [CoinGecko Demo API guide](https://support.coingecko.com/articles/9471335603-user-guide-how-to-sign-up-for-Coingecko-demo-api-and-generate-an-api-key) and [API pricing page](https://www.coingecko.com/en/api/pricing) cover the free Demo plan and key creation. Keys belong only on the server.
3. Public upstream limits can cause gaps. A demo must accurately identify which data sources responded; it must never silently replace a denied response with fictional values.

## Competitive context

The [public TailWatch project demo](https://www.youtube.com/watch?v=aMc3wtD9PtA) self-identifies as a track entry and presents a token risk score, liquidity and holder signals, and pool survival. It is a point of comparison, not evidence of an official ranking. Risk Radar should lead with auditable evidence and visible coverage gaps, then demonstrate the largest-pool removal calculation in the same report. Avoid unsupported claims of being first or unique.

## Official links

- [Track listing and current submission control](https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data)
- [Hackathon overview](https://superteam.fun/earn/hackathon/long-tail/)
- [Superteam Earn Terms of Use](https://superteam.fun/earn/terms-of-use.pdf)
- [CoinGecko API documentation](https://docs.coingecko.com/)
- [Solana RPC reference](https://solana.com/docs/rpc)
