// All reported measurements originate in upstream responses. Missing is never zero.
export const BASE58='123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
export const TOKEN_PROGRAMS=new Set(['TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA','TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb']);
export function validMint(s){
  if(typeof s!=='string'||s.length<32||s.length>44)return false;
  let n=0n; for(const c of s){const d=BASE58.indexOf(c);if(d<0)return false;n=n*58n+BigInt(d);}
  let bytes=0; for(let i=n;i>0n;i>>=8n)bytes++;
  return (s.match(/^1*/)[0].length+bytes)===32;
}
export const cleanText=(v,n=120)=>typeof v==='string'?v.trim().slice(0,n)||null:null;
export function num(x){if(typeof x!=='number'&&(typeof x!=='string'||!x.trim()))return null;const n=Number(x);return Number.isFinite(n)&&n>=0?n:null;}
export function int(x){const n=num(x);return Number.isSafeInteger(n)?n:null;}
export function percentage(x){const n=num(x);return n!==null&&n<=100?n:null;}
export function iso(x){if(typeof x!=='string')return null;const ms=Date.parse(x);return Number.isFinite(ms)?new Date(ms).toISOString():null;}
const positive=(v)=>{const n=num(v);return n>0?n:null;};
const allSum=(rows,k)=>rows.length&&rows.every(r=>r[k]!==null)?rows.reduce((a,r)=>a+r[k],0):null;
const relationship=(p,k)=>p?.relationships?.[k]?.data?.id;
export function parsePools(j,mint,provider=null,warnings=[]){
  const rows=Array.isArray(j?.data)?j.data:null;
  const byAddress=new Map(), id='solana_'+mint;
  let discarded=0;
  for(const p of (rows||[]).slice(0,20)){
    const a=p?.attributes, side=relationship(p,'base_token')===id?'base':relationship(p,'quote_token')===id?'quote':null;
    const address=a?.address;
    if(!side||!validMint(address)){discarded++;continue}
    if(byAddress.has(address))continue;
    byAddress.set(address,{address,name:cleanText(a.name),dex:cleanText(relationship(p,'dex')),liquidityUsd:num(a.reserve_in_usd),volume24hUsd:num(a.volume_usd?.h24),priceUsd:positive(a[side+'_token_price_usd']),side,url:'https://www.geckoterminal.com/solana/pools/'+address});
  }
  const pools=[...byAddress.values()].sort((a,b)=>(b.liquidityUsd??-1)-(a.liquidityUsd??-1)||a.address.localeCompare(b.address));
  if(discarded)warnings.push('Some pool rows were excluded: missing or mismatched mint relationship or pool address.');
  const liquidityUsd=allSum(pools,'liquidityUsd'), volume24hUsd=allSum(pools,'volume24hUsd'),lead=pools[0];
  if(pools.length&&liquidityUsd===null)warnings.push('Observed reserve sum unavailable: at least one sampled pool omitted a usable USD reserve.');
  if(pools.length&&volume24hUsd===null)warnings.push('Observed volume sum unavailable: at least one sampled pool omitted a usable 24-hour USD volume.');
  return {provider:rows?provider:null,scope:'First ranked page, up to 20 returned pools. Not all Solana liquidity; reserve is not executable depth.',liquidityUsd,volume24hUsd,poolCount:rows?pools.length:null,largestPoolSharePct:liquidityUsd>0?100*(lead.liquidityUsd/liquidityUsd):null,remainingLiquidityUsd:liquidityUsd!==null?allSum(pools.slice(1),'liquidityUsd')??0:null,pools};
}
export function poolTokenLabel(j,mint){
  const row=Array.isArray(j?.included)?j.included.find(r=>r?.type==='token'&&r?.id==='solana_'+mint):null;
  return {name:cleanText(row?.attributes?.name),symbol:cleanText(row?.attributes?.symbol,30)};
}
export function parseVol(j,now){
  const latestCompleted=Math.floor(now/3600000)*3600-3600;
  const entries=new Map();
  for (const row of (Array.isArray(j?.data?.attributes?.ohlcv_list)?j.data.attributes.ohlcv_list:[])){
    if(!Array.isArray(row)||row.length<5)continue;const t=int(row[0]),close=positive(row[4]);
    if(t!==null&&t%3600===0&&t<=latestCompleted&&t>=latestCompleted-48*3600&&close!==null)entries.set(t,close);
  }
  const points=[];for(let t=latestCompleted;entries.has(t)&&points.length<25;t-=3600)points.unshift({t,close:entries.get(t)});
  const interval='Completed hourly candles · 24h-equivalent';
  if(points.length<13)return {pct:null,points,interval,reason:'Requires 12 consecutive hourly returns ending at the most recent completed UTC hour; no imputation or gap filling.'};
  return dispersion(points,interval,'Dominant observed pool');
}
function dispersion(points,interval,source){
  const returns=points.slice(1).map((p,i)=>Math.log(p.close)-Math.log(points[i].close));
  const mean=returns.reduce((s,x)=>s+x,0)/returns.length;
  const variance=returns.reduce((s,x)=>s+(x-mean)**2,0)/(returns.length-1);
  const pct=Math.sqrt(24*variance)*100;
  return {pct:Number.isFinite(pct)?pct:null,points,interval,reason:'Sample deviation of '+returns.length+' hourly log returns × √24. '+source+'; dispersion, not a price prediction.'};
}
// CoinGecko two-day auto-granularity is hourly, plus a current partial observation.
// Align the nearest actual quote within ±5 min of each boundary. Never manufacture an hourly price.
export function parseIndexVol(j,now){
  const hour=3600000, last=Math.floor(now/hour)*hour, byHour=new Map();
  for(const pair of (Array.isArray(j?.prices)?j.prices:[])){
    if(!Array.isArray(pair)||pair.length<2)continue;
    const ms=int(pair[0]),close=positive(pair[1]); if(ms===null||close===null||ms>now)continue;
    const bucket=Math.round(ms/hour)*hour, offset=Math.abs(ms-bucket);
    if(offset>300000||bucket>last||bucket<last-24*hour)continue;
    const old=byHour.get(bucket);
    if(!old||offset<old.offset||(offset===old.offset&&ms<old.ms))byHour.set(bucket,{ms,offset,close});
  }
  const points=[];
  for(let t=last;byHour.has(t)&&points.length<25;t-=hour){
    const {ms,close}=byHour.get(t);points.unshift({t:Math.floor(ms/1000),close});
  }
  const interval='CoinGecko hourly index quotes · 24h-equivalent';
  if(points.length<13)return {pct:null,points,interval,reason:'Fewer than 12 consecutive hourly index returns; no imputation or gap filling.'};
  return dispersion(points,interval,'CoinGecko cross-market index quotes, not pool OHLCV; nearest observation within five minutes of each UTC hour');
}
export function parseHolders(info,mint){
  const a=info?.data?.attributes, valid=a&&(a.address===mint||info.data.id==='solana_'+mint);
  const h=valid?a.holders:null, top10SharePct=percentage(h?.distribution_percentage?.top_10),count=int(h?.count),updatedAt=iso(h?.last_updated);
  return {count,top10SharePct,updatedAt,reason:top10SharePct===null?'Provider has no indexed distribution for this mint.':'Indexed distribution, not independently attributed beneficial ownership. Pools, custody accounts, and programs can appear.'};
}
export function parseMarketBenchmark(j,mint,poolPrice){
  const good=j?.platforms?.solana===mint ? j :null, coingeckoPriceUsd=positive(good?.market_data?.current_price?.usd);
  const updatedAt=iso(good?.market_data?.last_updated)||iso(good?.last_updated);
  const poolPriceUsd=positive(poolPrice),dp=coingeckoPriceUsd&&poolPriceUsd?100*(poolPriceUsd/coingeckoPriceUsd-1):null;
  return {coingeckoPriceUsd,poolPriceUsd,deltaPct:Number.isFinite(dp)?dp:null,updatedAt};
}
function units(raw,d){
  if(typeof raw!=='string'||!/^\d{1,30}$/.test(raw)||!Number.isInteger(d)||d<0||d>255)return null;
  const p=raw.padStart(d+1,'0'); if(!d)return p;const fraction=p.slice(-d).replace(/0+$/,'');return p.slice(0,-d)+(fraction?'.'+fraction:'');
}
export function parseOnchain(account,supply,largest){
  const acc=account?.value, parsed=acc?.data?.parsed,verified=TOKEN_PROGRAMS.has(acc?.owner)&&parsed?.type==='mint'&&parsed.info&&typeof parsed.info==='object'&&!Array.isArray(parsed.info)&&parsed.info.isInitialized!==false;
  const info=verified?parsed.info:null, sv=supply?.value;
  const decimals=int(sv?.decimals??info?.decimals),raw=sv?.amount??info?.supply, amount=units(raw,decimals);
  const slot=int(supply?.context?.slot??account?.context?.slot);
  const largestSlot=int(largest?.context?.slot), supplySlot=int(supply?.context?.slot??account?.context?.slot);
  const near=largestSlot!==null&&supplySlot!==null&&Math.abs(largestSlot-supplySlot)<=150;
  let largestAccounts=[],top10AccountSharePct=null;
  if(amount!==null&&BigInt(raw)>0n&&Array.isArray(largest?.value)&&largest.value.length>0&&near){
    const total=BigInt(raw);const seen=new Set();
    const amounts=largest.value.map(x=>{
      if(!validMint(x?.address)||seen.has(x.address)||typeof x.amount!=='string'||!/^\d{1,30}$/.test(x.amount)||x.decimals!==decimals)return null;
      seen.add(x.address); return {address:x.address,amount:BigInt(x.amount)};
    });
    if(amounts.every(x=>x!==null)&&amounts.reduce((s,x)=>s+x.amount,0n)<=total){
      amounts.sort((a,b)=>a.amount>b.amount?-1:a.amount<b.amount?1:0);
      const pct=n=>Number(n*10000000000n/total)/100000000;
      largestAccounts=amounts.slice(0,20).map(x=>({address:x.address,sharePct:pct(x.amount)}));
      top10AccountSharePct=pct(amounts.slice(0,10).reduce((s,x)=>s+x.amount,0n));
    }
  }
  const authorities=verified&&Object.hasOwn(info,'mintAuthority')&&Object.hasOwn(info,'freezeAuthority')&&[info.mintAuthority,info.freezeAuthority].every(x=>x===null||validMint(x));
  return {supply:amount,decimals,slot,largestAccountsSlot:largestSlot,top10AccountSharePct,largestAccounts,
    mintAuthority:authorities?info.mintAuthority:null,freezeAuthority:authorities?info.freezeAuthority:null,authorityStatus:authorities?'verified':'unavailable',
    tokenProgram:verified?(acc.owner==='TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'?'SPL Token':'Token-2022'):null};
}
export function makeSignals(m,v,c,h){
  const depth=m.liquidityUsd,dep=m.largestPoolSharePct,holder=c.top10AccountSharePct??h.top10SharePct;
  return [
    {id:'reserve',label:'Sampled reserve',level:depth===null?'unknown':depth<100000?'elevated':'observed',value:depth,reason:'Descriptive threshold: elevated below $100k combined observed pool reserves; not a slippage estimate.'},
    {id:'venue',label:'Largest-pool dependence',level:dep===null?'unknown':dep>=75?'elevated':'observed',value:dep,reason:'Elevated when one pool contains ≥75% of sampled reserves. Remove that pool to examine the remaining visible reserve.'},
    {id:'turnover',label:'24h turnover / reserve',level:m.volume24hUsd===null||!(depth>0)?'unknown':m.volume24hUsd/depth>=5?'elevated':'observed',value:m.volume24hUsd!==null&&depth>0?m.volume24hUsd/depth:null,reason:'Observed 24h traded volume divided by current sample reserve; ≥5× flags high activity, not proof of wash trading.'},
    {id:'volatility',label:'Realized dispersion',level:v.pct===null?'unknown':v.pct>=20?'elevated':'observed',value:v.pct,reason:'Elevated at ≥20% 24h-equivalent realized volatility; based on historical hourly closes, not future returns.'},
    {id:'concentration',label:c.top10AccountSharePct!==null?'Top 10 token accounts':'Top 10 indexed holders',level:holder===null?'unknown':holder>=50?'elevated':'observed',value:holder,reason:'Elevated at ≥50%. Token accounts, custody, programs, and liquidity pools are not the same as unique people.'}
  ];
}
