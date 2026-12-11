// Use reported evidence, not merely an attempted request, to assign credit.
export const credit = Object.freeze({
  coingecko: Object.freeze({label:'Powered by CoinGecko API',url:'https://www.coingecko.com/en/api'}),
  geckoterminal: Object.freeze({label:'On-chain data provided by GeckoTerminal',url:'https://www.geckoterminal.com/'}),
  solana: Object.freeze({label:'Source: Solana mainnet RPC',url:'https://solana.com/docs/rpc/http/'})
});
const finite = v => typeof v==='number' && Number.isFinite(v);
const date = v => typeof v==='string' && Number.isFinite(Date.parse(v));
const values = (...v) => v.some(finite);
const feed = provider => provider==='CoinGecko Onchain'||provider==='CoinGecko'?'coingecko':provider==='GeckoTerminal'?'geckoterminal':null;

export function reportAttribution(d) {
  const m=d.market??{}, v=d.volatility??{}, o=d.onchain??{}, i=d.indexedHolders??{}, b=d.benchmark??{};
  return {
    // Token metadata can come from three responses; credit only the proven origin.
    token:feed(d.token?.displayNameProvider),
    market:(Array.isArray(m.pools)&&m.pools.length>0)||values(m.liquidityUsd,m.volume24hUsd)?feed(m.provider):null,
    volatility:values(v.pct)||(Array.isArray(v.points)&&v.points.filter(p=>finite(p?.close)&&p.close>0&&(finite(p.t)||date(p.t))).length>=2)
      ?(v.source==='coingecko_index'?'coingecko':feed(m.provider)):null,
    rpc:typeof o.supply==='string'||o.tokenProgram==='SPL Token'||o.tokenProgram==='Token-2022'||values(o.top10AccountSharePct,o.slot,o.decimals,o.largestAccountsSlot)||o.authorityStatus==='verified'||(Array.isArray(o.largestAccounts)&&o.largestAccounts.length>0)?'solana':null,
    indexed:values(i.top10SharePct,i.count)||date(i.updatedAt)?feed(i.provider):null,
    benchmarkIndex:values(b.coingeckoPriceUsd)||date(b.updatedAt)?'coingecko':null,
    benchmarkPool:values(b.poolPriceUsd)?feed(m.provider):null
  };
}

export function usedProviders(d) {
  return [...new Set([...Object.values(reportAttribution(d)),feed(d.token?.nameProvider),feed(d.token?.symbolProvider)].filter(Boolean))];
}
