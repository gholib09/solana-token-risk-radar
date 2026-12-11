import test from 'node:test';
import assert from 'node:assert/strict';
import {handleRequest} from '../src/worker.mjs';
import {reportAttribution,usedProviders} from '../public/attribution.js';
import {makeProviders,MINT,NOW,QUOTE} from './upstreams.mjs';

const KEY='offline-attribution-fixture-not-a-credential';
const RPC='https://fixture-rpc.invalid/?key=offline-private-reference';
const generated=(body,status=200)=>new Response(JSON.stringify(body),{status});
async function scan({mode='analyst',opts={},select}={}){
  const upstream=makeProviders(opts);
  const env=mode==='analyst'?{COINGECKO_PRO_API_KEY:KEY,SOLANA_RPC_URL:RPC}:{SOLANA_RPC_URL:RPC};
  const res=await handleRequest(new Request('https://radar.example/api/radar?mint='+MINT),env,{
    now:()=>NOW,
    fetch:(input,init)=>select?.(new URL(input),init)??upstream.fetch(input,init)
  });
  assert.equal(res.status,200);const body=await res.json();
  assert.deepEqual(body.attribution.bySection,reportAttribution(body));
  assert.deepEqual(body.attribution.providers.map(p=>p.id),usedProviders(body));
  const raw=JSON.stringify(body);assert.ok(!raw.includes(KEY)&&!raw.includes('offline-private-reference')&&!raw.includes('fixture-rpc.invalid'));
  assert.ok(body.sources.every(s=>body.attribution.providers.some(p=>p.id===s.provider)&&new URL(s.url).protocol==='https:'));
  return body;
}
test('direct Analyst sources credit CoinGecko and separate observed Solana RPC methods, not GeckoTerminal',async()=>{
  const b=await scan({opts:{benchmarkTime:new Date(NOW).toISOString()}});
  assert.equal(b.token.displayNameProvider,'CoinGecko');
  assert.equal(b.token.nameProvider,'CoinGecko');assert.equal(b.token.symbolProvider,'CoinGecko');
  assert.equal(b.attribution.bySection.market,'coingecko');
  assert.equal(b.attribution.bySection.rpc,'solana');
  assert.equal(b.indexedHolders.provider,null);
  assert.deepEqual(b.attribution.providers.map(p=>p.id).sort(),['coingecko','solana']);
  assert.ok(b.sources.some(s=>s.section==='rpc'&&s.url.endsWith('/gettokensupply')));
  assert.ok(b.sources.some(s=>s.section==='rpc'&&s.url.endsWith('/gettokenlargestaccounts')&&s.label.endsWith('distribution')));
  assert.ok(!b.sources.some(s=>s.section==='indexed'));
});

test('failed benchmark and restricted largest-accounts RPC receive no credit for those fields',async()=>{
  const b=await scan({mode:'keyless',opts:{largestError:true},select:(url)=>{
    if(url.pathname.endsWith('/info'))return generated({data:{id:'solana_'+MINT,attributes:{address:MINT,name:'Onchain sample',holders:{count:19,distribution_percentage:{top_10:41}}}}});
  }});
  assert.equal(b.token.displayNameProvider,'GeckoTerminal');
  assert.equal(b.attribution.bySection.benchmarkIndex,null);
  assert.equal(b.attribution.bySection.indexed,'geckoterminal');
  assert.equal(b.attribution.bySection.volatility,'geckoterminal');
  assert.ok(!b.sources.some(s=>s.url.endsWith('/gettokenlargestaccounts')||s.provider==='coingecko'));
  assert.deepEqual(b.attribution.providers.map(p=>p.id).sort(),['geckoterminal','solana']);
});

test('attribution separates mixed token name and symbol origins even when all other measurements are unavailable',async()=>{
  const b=await scan({mode:'keyless',opts:{emptyPools:true,rpcError:true},select:(url)=>{
    if(url.pathname.includes('/coins/solana/contract/'))return generated({id:'fixture-token',symbol:'ABC',platforms:{solana:MINT}});
    if(url.pathname.endsWith('/info'))return generated({data:{id:'solana_'+MINT,attributes:{address:MINT,name:'Sample label'}}});
  }});
  assert.equal(b.token.displayNameProvider,'GeckoTerminal');
  assert.equal(b.token.name,'Sample label');assert.equal(b.token.nameProvider,'GeckoTerminal');
  assert.equal(b.token.symbol,'ABC');assert.equal(b.token.symbolProvider,'CoinGecko');
  assert.equal(b.attribution.bySection.market,null);
  assert.equal(b.attribution.bySection.rpc,null);assert.equal(b.attribution.bySection.benchmarkIndex,null);
  assert.deepEqual(b.sources.map(s=>[s.section,s.provider]).sort(),[['token','coingecko'],['token','geckoterminal']]);
});

test('contradictory token metadata and empty pool responses do not receive credit',async()=>{
  const b=await scan({mode:'keyless',opts:{emptyPools:true,rpcError:true},select:(url)=>{
    if(url.pathname.endsWith('/pools'))return generated({data:[]});
    if(url.pathname.endsWith('/info'))return generated({data:{id:'solana_'+MINT,attributes:{address:QUOTE,name:'Wrong token',holders:{count:19,distribution_percentage:{top_10:41}}}}});
  }});
  assert.equal(b.token.displayNameProvider,null);
  assert.equal(b.attribution.bySection.indexed,null);
  assert.deepEqual(b.attribution.providers,[]);
  assert.deepEqual(b.sources,[]);
});
