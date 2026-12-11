// Offline contract checks. No real provider, security credential, or public rate budget is used.
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {handleRequest} from '../src/worker.mjs';
import {makeProviders,MINT,NOW} from './upstreams.mjs';

const proHost='pro-api.coingecko.com', gtHost='api.geckoterminal.com';
const request=()=>new Request('https://radar.example/api/radar?mint='+MINT);
async function analystRequest(mode, alias=false){
  const canary='test-only-'+randomUUID(),rpcCanary='test-only-rpc-'+randomUUID();
  const env=alias?{COINGECKO_PLAN:'analyst',COINGECKO_API_KEY:canary}:{COINGECKO_PRO_API_KEY:canary};
  env.SOLANA_RPC_URL='https://solana.example/rpc?key='+rpcCanary;
  const fixture=makeProviders({benchmarkTime:new Date(NOW).toISOString()});
  const calls=[];
  const fetch=async(input,init)=>{
    // Model workerd with an older compatibility date: only these two modes are supported.
    if(!['manual','follow'].includes(init.redirect))throw new TypeError('Invalid redirect value');
    const url=new URL(input);
    calls.push({url,headers:new Headers(init.headers),redirect:init.redirect});
    if(mode==='outage')throw Error('simulated upstream error; '+canary+' '+rpcCanary);
    if(mode==='redirect'&&url.hostname===proHost){
      assert.equal(init.redirect,'manual');
      return new Response('not a provider response',{status:302,headers:{Location:'https://no-follow.example/'+canary}});
    }
    if(url.hostname===proHost && ['401','403','429'].includes(mode)){
      return new Response(null,{status:Number(mode)});
    }
    return fixture.fetch(input,init);
  };
  const resp=await handleRequest(request(),env,{fetch,now:()=>NOW});
  const raw=await resp.text();
  assert.ok(calls.some(c=>c.url.hostname===proHost));
  for(const {url,headers,redirect} of calls){
    assert.equal(url.protocol,'https:');
    assert.equal(redirect,'manual');
    assert.ok(!url.href.includes(canary));
    assert.ok(!headers.has('x-cg-demo-api-key'));
    assert.equal(headers.get('x-cg-pro-api-key'),url.hostname===proHost?canary:null);
    if(url.hostname!==proHost)assert.ok(!JSON.stringify([...headers]).includes(canary));
    if(url.hostname!=='solana.example')assert.ok(!url.href.includes(rpcCanary));
  }
  assert.ok(!raw.includes(canary)&&!raw.includes(rpcCanary)&&!raw.includes('solana.example'));
  return {status:resp.status,body:JSON.parse(raw),calls};
}

test('Analyst explicit and alias configurations send credentials only in a header to CoinGecko Pro',async()=>{
  for(const alias of [false,true]){
    const {status,body}=await analystRequest('ok',alias);
    assert.equal(status,200);
    assert.equal(body.market.provider,'CoinGecko Onchain');
    assert.equal(body.coverage.market,true);
  }
});

test('Analyst 401/403 may fall back to the labeled public route; provider 429 does not retry via fallback',async()=>{
  for(const mode of ['401','403','429']){
    const {status,body,calls}=await analystRequest(mode);
    assert.equal(status,200); // The independent Solana provider still has evidence.
    const calledGT=calls.some(({url})=>url.hostname===gtHost);
    assert.equal(calledGT,mode!=='429');
    assert.equal(body.coverage.market,mode!=='429');
    if(calledGT)assert.equal(body.market.provider,'GeckoTerminal');
    else{
      assert.ok(body.warnings.some(w=>/rate limited/i.test(w)));
      assert.ok(!calls.some(({url})=>url.pathname.includes('/ohlcv/')||url.pathname.endsWith('/market_chart')));
    }
  }
});

test('worker-safe manual mode drops upstream redirects without fetching or exposing the destination',async()=>{
  const {status,body,calls}=await analystRequest('redirect');
  assert.equal(status,200); // Solana facts remain usable as partial evidence.
  assert.equal(body.coverage.market,false);
  assert.ok(!calls.some(({url})=>url.hostname==='no-follow.example'||url.hostname===gtHost));
  assert.ok(!JSON.stringify(body).includes('no-follow.example'));
});

test('Analyst and RPC error messages do not expose secrets or configured provider URLs',async()=>{
  const {status,body}=await analystRequest('outage');
  assert.equal(status,503);assert.equal(body.error.code,'SOURCES_UNAVAILABLE');
});

test('application read budget provides Retry-After without querying providers; budget recovers after a minute',async t=>{
  let calls=0;
  t.mock.method(globalThis,'fetch',async()=>{calls++;return new Response(null,{status:503});});
  let clock=NOW;
  const run=()=>handleRequest(request(),{},{now:()=>clock});
  for(let i=0;i<18;i++)assert.equal((await run()).status,503);
  const before=calls;assert.ok(before>0);
  const limited=await run();assert.equal(limited.status,429);
  assert.equal(limited.headers.get('retry-after'),'60');
  assert.equal((await limited.json()).error.code,'BUSY');assert.equal(calls,before);
  clock+=60000;assert.equal((await run()).status,503);assert.ok(calls>before);
});
