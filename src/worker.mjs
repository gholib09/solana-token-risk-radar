import {validMint,TOKEN_PROGRAMS,cleanText,parsePools,poolTokenLabel,parseVol,parseIndexVol,parseOnchain,parseHolders,parseMarketBenchmark,makeSignals} from './metrics.mjs';

const CG='https://api.coingecko.com/api/v3', CGPRO='https://pro-api.coingecko.com/api/v3', GT='https://api.geckoterminal.com/api/v2', RPC='https://api.mainnet-beta.solana.com';
const cache=new Map(),limits=new Map();
let active=0;
const TTL=120000, MAX_CACHE=192;
const apiHeaders={'Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'no-store'};
function reply(data,status=200){return new Response(JSON.stringify(data),{status,headers:apiHeaders});}
function fail(status,code,message,extraHeaders={}){
  const result=reply({error:{code,message}},status);
  for(const [name,value] of Object.entries(extraHeaders))result.headers.set(name,value);
  return result;
}
function bounded(map,key,value,max){if(!map.has(key)&&map.size>=max)map.delete(map.keys().next().value);map.set(key,value);}
function allow(k,now){let p=limits.get(k);if(!p||p.t+60000<=now){p={t:now,n:0};bounded(limits,k,p,256)}return ++p.n<=18;}
function setup(env){
  const plan=(env.COINGECKO_PLAN||'demo').toLowerCase();
  const pro=env.COINGECKO_PRO_API_KEY||(['pro','analyst'].includes(plan)?env.COINGECKO_API_KEY:'');
  const demo=env.COINGECKO_DEMO_API_KEY||(plan==='demo'?env.COINGECKO_API_KEY:'');
  const base=pro?CGPRO:CG;
  const headers=pro?{'x-cg-pro-api-key':pro}:demo?{'x-cg-demo-api-key':demo}:{};
  let rpc=env.SOLANA_RPC_URL||RPC;
  try{const r=new URL(rpc);if(r.protocol!=='https:'||r.username||r.password)rpc=null;}catch{rpc=null;}
  return {base,headers,rpc,hasKey:Boolean(pro||demo),allowFallback:env.GECKOTERMINAL_FALLBACK!=='false'};
}
async function safeJson(fetcher,url,init={}){
  const ac=new AbortController();const timer=setTimeout(()=>ac.abort(),15000);
  try{
    // Older workerd compatibility dates reject 'error' before sending any request.
    // Manual mode plus discarding all 3xx prevents any credential-bearing redirect.
    const r=await fetcher(url,{...init,redirect:'manual',signal:ac.signal,headers:{accept:'application/json',...(init.headers||{})}});
    if(r.type==='opaqueredirect'||(r.status>=300&&r.status<400)){await r.body?.cancel();return {ok:false,status:502};}
    if(!r.ok)return {ok:false,status:r.status};
    const len=Number(r.headers?.get?.('content-length')||0);if(len>2097152)return {ok:false,status:502};
    // Read a bounded body even when no Content-Length was supplied.
    let txt='';
    if(r.body?.getReader){const reader=r.body.getReader(), decoder=new TextDecoder();let used=0;
      while(true){const {done,value}=await reader.read();if(done)break;used+=value.byteLength;if(used>2097152){await reader.cancel();return {ok:false,status:502}}txt+=decoder.decode(value,{stream:true});}txt+=decoder.decode();
    }else{txt=await r.text();if(txt.length>2097152)return {ok:false,status:502};}
    const data=JSON.parse(txt);
    const upstreamCode=Number(data?.status?.error_code);
    if(Number.isInteger(upstreamCode)&&upstreamCode>=400&&upstreamCode<=599)return {ok:false,status:upstreamCode};
    if(Array.isArray(data?.errors)&&data.errors.length)return {ok:false,status:502};
    return {ok:true,status:r.status,data};
  }catch(err){
    const cause=ac.signal.aborted?'timeout'
      :err?.name==='SyntaxError'?'invalid_json'
      :err?.name==='TypeError'&&typeof err.message==='string'&&/illegal invocation/i.test(err.message)?'runtime_binding'
      :'network';
    return {ok:false,status:0,cause};
  }finally{clearTimeout(timer)}
}
const causes={timeout:'request timed out',invalid_json:'invalid provider response',runtime_binding:'runtime fetch binding unavailable',network:'network unavailable'};
function desc(res){return res.status===429?'rate limited':res.status===401||res.status===403?'access unavailable':res.status===404?'not indexed':(res.status===0?(causes[res.cause]||'network unavailable'):res.status===200?'provider method unavailable':'upstream unavailable');}
const cgDocs='https://docs.coingecko.com/demo/reference/';
const rpcDocs='https://solana.com/docs/rpc/http/';
async function generate(mint,env,fetcher,now){
  const cfg=setup(env), warnings=[];
  const networkPath='/networks/solana',poolListPath=networkPath+'/tokens/'+mint+'/pools?include=base_token%2Cquote_token%2Cdex&page=1',infoPath=networkPath+'/tokens/'+mint+'/info';
  const cg=(path)=>safeJson(fetcher,cfg.base+path,{headers:cfg.headers});
  const gt=(path)=>safeJson(fetcher,GT+path); // No credentials are ever forwarded to GeckoTerminal.
  const rpc=async(method,params)=>{if(!cfg.rpc)return {ok:false,status:0};const res=await safeJson(fetcher,cfg.rpc,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})});
    if(res.ok&&(!Object.hasOwn(res.data||{},'result')||res.data?.error))return {ok:false,status:res.data?.error?.code===429?429:200};
    return res.ok?{...res,data:res.data.result}:res;};
  const commitment={commitment:'confirmed'};
  // Benchmark, mint metadata, and supply are independent. Start in parallel, then join.
  const benchmarkP=cg('/coins/solana/contract/'+mint+'?localization=false&tickers=false&market_data=true&community_data=false&developer_data=false&sparkline=false');
  const accountP=rpc('getAccountInfo',[mint,{encoding:'jsonParsed',...commitment}]);
  const supplyP=rpc('getTokenSupply',[mint,commitment]);
  const largestP=rpc('getTokenLargestAccounts',[mint,commitment]);
  const coreP=async()=>{
    const preferDirect=cfg.hasKey||!cfg.allowFallback;
    if(preferDirect){
      const r=await cg('/onchain'+poolListPath);
      if(r.ok||!cfg.allowFallback||![401,403].includes(r.status))return {p:r,label:'CoinGecko Onchain',req:(p)=>cg('/onchain'+p)};
      warnings.push('CoinGecko Onchain authorization unavailable. Pool data source: GeckoTerminal public API (CoinGecko ecosystem), not CoinGecko v3.');
    }else warnings.push('No CoinGecko Onchain key configured. Pool data source: GeckoTerminal public API (CoinGecko ecosystem), not CoinGecko v3. CoinGecko v3 market benchmark is requested separately.');
    return {p:await gt(poolListPath),label:'GeckoTerminal',req:gt};
  };
  const core=await coreP(), goodPools=core.p.ok&&Array.isArray(core.p.data?.data);
  if(!goodPools)warnings.push(core.label+' pools: '+desc(core.p)+'.');
  const market=parsePools(goodPools?core.p.data:null,mint,core.label,warnings);
  const lead=market.pools[0];
  const quoteMintParam=core.label==='CoinGecko Onchain'?mint:lead?.side; // GT accepts the explicit base/quote side; only after matching mint.
  const volPath=lead?networkPath+'/pools/'+lead.address+'/ohlcv/hour?aggregate=1&limit=49&currency=usd&token='+encodeURIComponent(quoteMintParam)+'&include_empty_intervals=false':null;
  const infoP=core.p.status===429?Promise.resolve({ok:false,status:429}):core.req(infoPath);
  const volP=volPath&&lead.liquidityUsd>0?core.req(volPath):Promise.resolve({ok:false,status:404});
  const [benchmarkRes,accountRes,supplyRes,largestRes,infoRes,volRes]=await Promise.all([benchmarkP,accountP,supplyP,largestP,infoP,volP]);
  const critical=[benchmarkRes,core.p,infoRes,accountRes,supplyRes,largestRes];
  if(critical.every(r=>!r.ok)&&critical.some(r=>r.status!==404)){
    // Never return a successful all-empty report for a full upstream outage.
    const causes=[...new Set(critical.map(desc))].join(', ');
    return {error:[503,'SOURCES_UNAVAILABLE','No provider returned usable evidence ('+causes+'). Please try again later.']};
  }
  const account=accountRes.ok?accountRes.data:null, supply=supplyRes.ok?supplyRes.data:null;
  if(account?.value&&(account.value.data?.parsed?.type!=='mint'||!TOKEN_PROGRAMS.has(account.value.owner)||account.value.data?.parsed?.info?.isInitialized===false)){
    return {error:[422,'NOT_A_TOKEN_MINT','This Solana address is not an initialized SPL Token or Token-2022 mint.']};
  }
  if(accountRes.ok&&account?.value===null&&!market.pools.length&&!supply?.value&&benchmarkRes.data?.platforms?.solana!==mint)return {error:[404,'MINT_NOT_FOUND','No account exists for this address on Solana mainnet.']};
  const onchain=parseOnchain(account,supply,largestRes.ok?largestRes.data:null);
  const indexedHolders=parseHolders(infoRes.ok?infoRes.data:null,mint);
  indexedHolders.provider=infoRes.ok?core.label:null;
  if(accountRes.ok&&account?.value===null)warnings.push('No current mint account returned by Solana mainnet; index or market evidence may refer to an older record.');
  if(!accountRes.ok)warnings.push('Solana mint metadata: '+desc(accountRes)+'. Authority status is unknown.');
  if(!supplyRes.ok)warnings.push('Dedicated Solana supply RPC: '+desc(supplyRes)+'. Parsed mint supply is used when available.');
  if(!largestRes.ok)warnings.push('Direct Solana largest token accounts: '+desc(largestRes)+'. The shared RPC often restricts this method; the separate indexed distribution is not an RPC substitute.');
  else if(onchain.top10AccountSharePct===null)warnings.push('Direct account concentration is not comparable: missing, zero, invalid, or nonsynchronous supply/accounts.');
  if(onchain.tokenProgram==='Token-2022')warnings.push('Token-2022 mint: extension-specific transfer restrictions and fees are outside this report.');
  let vol={...parseVol(volRes.ok?volRes.data:null,now),source:'pool',sourceLabel:core.label+' · dominant observed pool candles'};
  if(!volRes.ok)vol.reason=lead?'Hourly OHLCV '+desc(volRes)+'.':'No observed pool with a positive known reserve.';
  const info=infoRes.data?.data?.attributes, cgValid=benchmarkRes.ok&&benchmarkRes.data?.platforms?.solana===mint;
  const cgId=cgValid&&/^[a-z0-9][a-z0-9-]{0,119}$/.test(benchmarkRes.data.id||'')?benchmarkRes.data.id:null;
  if(vol.pct===null&&cgId&&goodPools&&infoRes.status!==429&&(volRes.ok||volRes.status===404)){
    const history=await cg('/coins/'+cgId+'/market_chart?vs_currency=usd&days=2');
    if(history.ok){
      const indexed=parseIndexVol(history.data,now);
      if(indexed.pct!==null){
        warnings.push('Dominant-pool candle history is insufficient. Dispersion uses a separate CoinGecko cross-market index series; it is not the pool’s own volatility.');
        vol={...indexed,source:'coingecko_index',sourceLabel:'CoinGecko · cross-market index (not pool candles)'};
      }
    }
  }
  if(vol.pct===null)warnings.push('Volatility unavailable. '+vol.reason);
  const token=poolTokenLabel(goodPools?core.p.data:null,mint);
  const verifiedInfo=info?.address===mint||infoRes.data?.data?.id==='solana_'+mint?info:null;
  token.name=cleanText(cgValid?benchmarkRes.data.name:null)||cleanText(verifiedInfo?.name)||token.name;
  token.symbol=cleanText(cgValid?benchmarkRes.data.symbol:null,30)||cleanText(verifiedInfo?.symbol,30)||token.symbol;
  const bench=parseMarketBenchmark(cgValid?benchmarkRes.data:null,mint,lead?.priceUsd);
  if(!bench.coingeckoPriceUsd)warnings.push('CoinGecko v3 cross-market USD benchmark unavailable for this mint; no benchmark from a different token is substituted.');
  if(bench.updatedAt&&now-Date.parse(bench.updatedAt)>3600e3){bench.deltaPct=null;warnings.push('CoinGecko benchmark is older than one hour; price divergence suppressed.');}
  if(bench.updatedAt&&Date.parse(bench.updatedAt)-now>300e3){bench.deltaPct=null;warnings.push('CoinGecko benchmark timestamp is unexpectedly in the future; price divergence suppressed.');}
  if(bench.deltaPct!==null&&!bench.updatedAt){bench.deltaPct=null;warnings.push('Benchmark has no source update time; price divergence suppressed.');}
  const coverage={market:market.poolCount>0&&market.liquidityUsd!==null,volatility:vol.pct!==null,onchain:onchain.tokenProgram!==null&&onchain.supply!==null,concentration:onchain.top10AccountSharePct!==null||indexedHolders.top10SharePct!==null};
  const sources=[
    {label:'CoinGecko · cross-market price',url:cgValid&&/^[a-z0-9-]+$/.test(benchmarkRes.data.id||'')?'https://www.coingecko.com/en/coins/'+benchmarkRes.data.id:'https://www.coingecko.com/en/api'},
    {label:core.label+' · sampled Solana pools',url:core.label==='GeckoTerminal'?'https://www.geckoterminal.com/solana/tokens/'+mint:cgDocs+'top-pools-contract-address'},
    {label:'Solana mainnet · mint record',url:'https://explorer.solana.com/address/'+mint},
    {label:'Solana RPC · token-account distribution',url:rpcDocs+'gettokenlargestaccounts'}
  ];
  if(vol.source==='coingecko_index')sources.push({label:'CoinGecko · historical cross-market USD quotes',url:cgDocs+'coins-id-market-chart'});
  if(lead)sources.push({label:core.label+' · dominant pool and OHLCV',url:lead.url});
  if(indexedHolders.top10SharePct!==null)sources.push({label:core.label+' · indexed holders',url:core.label==='GeckoTerminal'?'https://www.geckoterminal.com/solana/tokens/'+mint:cgDocs+'token-info-contract-address'});
  const signals=makeSignals(market,vol,onchain,indexedHolders);
  return {mint,observedAt:new Date(now).toISOString(),token,market,volatility:vol,onchain,indexedHolders,benchmark:bench,warnings,coverage,signals,sources,disclaimer:'Observed market and ledger indicators, not a token safety guarantee, audit, trade signal, or investment advice.'};
}
export async function handleRequest(request,env={},deps={}){
  const url=new URL(request.url), path=url.pathname;
  if(!path.startsWith('/api/'))return env.ASSETS?.fetch?env.ASSETS.fetch(request):fail(404,'NOT_FOUND','Unknown route.');
  if(request.method!=='GET')return fail(405,'METHOD_NOT_ALLOWED','Read-only API; use GET.');
  const origin=request.headers.get('origin');if(origin&&origin!==url.origin)return fail(403,'ORIGIN','Use the same-origin API.');
  if(path==='/api/health')return reply({ok:true,service:'solana-token-risk-radar',readOnly:true});
  if(path!=='/api/radar')return fail(404,'NOT_FOUND','Unknown API method.');
  const mint=url.searchParams.get('mint');if(url.searchParams.getAll('mint').length!==1||!validMint(mint))return fail(400,'INVALID_MINT','Enter a Solana mint: a base58-encoded, 32-byte public key.');
  const now=Number((deps.now||deps.clock||Date.now)());
  const store=deps.cache||(deps.fetch?null:cache);
  const cached=store?.get(mint);if(cached&&now-cached.t<TTL)return reply(cached.result);
  const ip=request.headers.get('cf-connecting-ip')||request.headers.get('x-radar-client')||'local';
  if(!deps.fetch&&(!allow(ip,now)||active>=12))return fail(429,'BUSY','Read budget reached; wait a minute before requesting another mint.',{'Retry-After':'60'});
  const tracked=!deps.fetch;if(tracked)active++;
  try{
    // Keep the native fetch receiver; only plain report data, never in-flight I/O, is shared across requests.
    const requestFetch=deps.fetch||((input,init)=>globalThis.fetch(input,init));
    const result=await generate(mint,env,requestFetch,now);
    if(Array.isArray(result.error))return fail(...result.error);
    if(store&&Object.values(result.coverage).some(Boolean))bounded(store,mint,{result,t:now},MAX_CACHE);
    return reply(result);
  }catch{return fail(502,'UPSTREAM_FAILURE','Cannot produce a verified report right now. Please try again later.');}
  finally{if(tracked)active--;}
}
export default {fetch:handleRequest};
