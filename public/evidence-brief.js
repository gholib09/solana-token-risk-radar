import {credit,reportAttribution,usedProviders} from './attribution.js';

// All numeric inputs are measurements from this report. Never fill a missing field with zero.
const usd = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2});
const known = n => typeof n === 'number' && Number.isFinite(n) && n >= 0;
const amount = n => n > 0 && n < .01 ? 'less than $0.01' : usd.format(n);
const singleLine = s => typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,' ').trim().slice(0,120) : '';

export function makeEvidenceBrief(report) {
  const market=report.market??{}, token=report.token??{}, coverage=report.coverage??{};
  const n=market.poolCount, total=market.liquidityUsd, rest=market.remainingLiquidityUsd;
  const hasSample=Number.isSafeInteger(n)&&n>0;
  const sample=hasSample?n+' sampled Solana '+(n===1?'pool':'pools'):null;
  const stamp=typeof report.observedAt==='string'?new Date(report.observedAt):null;
  const at=stamp&&Number.isFinite(stamp.getTime())?stamp.toISOString().replace('T',' ').replace(/\.\d{3}Z$/,' UTC'):'unavailable';
  const lines=['Solana Token Risk Radar | '+(singleLine(token.name)||singleLine(token.symbol)||'Solana mint'), 'Mint: '+singleLine(report.mint)+' | Report observed: '+at];
  if(sample&&known(total)&&known(rest)&&rest<=total){
    lines.push('Across '+sample+', reported reserves totaled '+amount(total)+' USD. Excluding the largest observed pool leaves '+amount(rest)+' USD in the sample.');
  }else{
    const sampleLabel=sample?'The report identified '+sample+'. ':n===0?'The provider returned no matching pools on the sampled page. ':'The pool sample is unavailable. ';
    lines.push(sampleLabel+(sample&&known(total)?'Reported reserves totaled '+amount(total)+' USD. ':'')+'The largest-pool removal scenario is unavailable.');
  }
  lines.push('Scope: first ranked page only (up to 20 pools), not all Solana venues. Reserves are not executable exit liquidity, a slippage estimate, or investment advice.');
  const gaps=[];
  if(!known(total))gaps.push('pool reserve total');
  if(!known(market.volume24hUsd))gaps.push('24h sampled volume');
  if(!coverage.volatility)gaps.push('realized volatility');
  if(!coverage.onchain)gaps.push('verified mint state and supply');
  if(!known(report.onchain?.top10AccountSharePct))gaps.push('direct RPC top-10 token-account share');
  if(!known(report.indexedHolders?.top10SharePct))gaps.push('indexed top-10 share');
  lines.push(gaps.length?'Not measured: '+gaps.join('; ')+'. Unavailable is not zero.':'All listed measures were observed; the sample is still incomplete by design.');
  if(!known(report.onchain?.top10AccountSharePct)&&known(report.indexedHolders?.top10SharePct))lines.push('Indexed holder distribution is available separately; it is not direct RPC ownership evidence.');
  const a=reportAttribution(report),sources=usedProviders(report);
  const poolSource=a.market==='geckoterminal'?'GeckoTerminal public API':a.market==='coingecko'?'CoinGecko Onchain API':null;
  if(poolSource)lines.push('Measured pool source: '+poolSource+'.');
  if(sources.length)lines.push('Observed report sources:',...sources.map(id=>credit[id].label+': '+credit[id].url));
  return lines.join('\n');
}
