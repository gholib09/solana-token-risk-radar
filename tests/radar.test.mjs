import test from "node:test";
import assert from "node:assert/strict";
import { handleRequest } from "../src/worker.mjs";
import {makeProviders,MINT,NOW,POOL_A} from "./upstreams.mjs";

// All amounts and addresses in these tests are deterministic fixtures, never live evidence.
const KEY="local-test-demo-key-not-a-credential";
const env={COINGECKO_DEMO_API_KEY:KEY,SOLANA_RPC_URL:"https://fixture-rpc.invalid/"};
const request=(mint=MINT)=>new Request("http://localhost/api/radar?mint="+encodeURIComponent(mint));
async function scan(opts={},options={}) {
  const p=makeProviders(opts);
  const deps={fetch:p.fetch,now:()=>NOW,...options};
  const resp=await handleRequest(request(opts.mint),env,deps);
  const body=await resp.json();
  return {...p,resp,body};
}
const approx=(actual,wanted,tol=1e-6)=>{
  assert.equal(typeof actual,"number"); assert.ok(Math.abs(actual-wanted)<=tol,`expected ${wanted} ± ${tol}, received ${actual}`);
};
test("invalid and wrong-length base58 mints rejected before upstream access",async()=>{
  for(const invalid of ["", "O0Il", "1".repeat(31), "1".repeat(33)]) {
    let touched=0;
    const r=await handleRequest(request(invalid),env,{fetch(){touched++;throw Error("unexpected external request");},now:()=>NOW});
    assert.equal(r.status,400,invalid); assert.equal(touched,0);
    assert.ok(typeof await r.json()==="object");
  }
});
test("observed pools only: depth, volume and loss of largest indexed pool reconcile",async()=>{
  const {body:b,resp}=await scan();
  assert.equal(resp.status,200); assert.equal(b.mint,MINT);
  assert.ok(Number.isFinite(Date.parse(b.observedAt)));
  assert.equal(b.market.poolCount,2); assert.equal(b.coverage.market,true);
  approx(b.market.liquidityUsd,100000); approx(b.market.volume24hUsd,25000);
  approx(b.market.largestPoolSharePct,80); approx(b.market.remainingLiquidityUsd,20000);
  assert.ok(b.market.pools.some(p=>p.address===POOL_A));
});
test("top-10 accounting and revoked mint/freeze authorities remain independent",async()=>{
  const {body:b}=await scan();
  assert.equal(b.coverage.onchain,true); assert.equal(b.coverage.concentration,true);
  approx(b.onchain.top10AccountSharePct,55,0.01);
  assert.equal(b.onchain.mintAuthority,null);
  assert.equal(b.onchain.freezeAuthority,null);
});
test("concentration unavailable is not zero and does not erase available pool evidence",async()=>{
  const {body:b}=await scan({largestError:true});
  assert.equal(b.coverage.concentration,false);
  assert.equal(b.onchain.top10AccountSharePct,null);
  assert.equal(b.coverage.market,true); approx(b.market.liquidityUsd,100000);
});
test("price history missing is not stability",async()=>{
  const {body:b}=await scan({noHistory:true});
  assert.equal(b.coverage.volatility,false); assert.equal(b.volatility.pct,null);
});
test("volatility uses mint-side candles and nonnegative, valid observations",async()=>{
  const {calls,body:b}=await scan({quoteSide:true});
  const ohlcv=calls.find(q=>q.url.pathname.includes("/ohlcv/")); assert.ok(ohlcv);
  assert.ok([MINT,"quote"].includes(ohlcv.url.searchParams.get("token")));
  assert.ok(b.volatility.pct>0);
  assert.ok(b.volatility.points.every((p,i,a)=>Number(p.close)>0 && (i===0|| Number(p.t)>Number(a[i-1].t))));
});
test("complete provider failure must be explicit without leaking keys or RPC URL",async()=>{
  const {body:b}=await scan({rpcError:true,badMarket:true});
  const serialized=JSON.stringify(b);
  assert.equal(serialized.includes(KEY),false);
  assert.equal(serialized.includes("fixture-rpc.invalid"),false);
  if(b.coverage) {
    for(const value of Object.values(b.coverage)) assert.equal(value,false);
    assert.equal(b.onchain.top10AccountSharePct,null); assert.equal(b.volatility.pct,null);
    assert.equal(b.market.liquidityUsd,null);
  } else assert.ok(b.error);
});
test("cache repeat scan does not re-query data while fresh",async()=>{
  const {fetch,calls}=makeProviders();
  const deps={fetch,now:()=>NOW,cache:new Map()};
  const first=await handleRequest(request(),env,deps); assert.equal(first.status,200);
  const count=calls.length; assert.ok(count>0);
  const second=await handleRequest(request(),env,deps);
  assert.equal(second.status,200); assert.equal(calls.length,count);
});
test("server sends Demo key as a header only to its intended origin",async()=>{
  const {calls,body:b}=await scan(); let cg=0;
  for(const call of calls){
    assert.ok(!call.url.href.includes(KEY));
    if(call.url.hostname==="api.coingecko.com"){
      cg++;assert.equal(call.headers.get("x-cg-demo-api-key"),KEY);
    } else assert.ok(!JSON.stringify([...call.headers]).includes(KEY));
  }
  assert.ok(cg>0);assert.ok(!JSON.stringify(b).includes(KEY));
});

test("if one sampled row lacks reserve the sum and loss simulation are unknown, not an underestimate",async()=>{
  const {body:b}=await scan({missingReserve:true}); assert.equal(b.market.poolCount,2);
  assert.equal(b.market.liquidityUsd,null);assert.equal(b.market.remainingLiquidityUsd,null);
  assert.equal(b.market.largestPoolSharePct,null);assert.equal(b.coverage.market,false);
  assert.equal(b.market.volume24hUsd,25000);
});
test("absent volume neither empties truthful reserves nor computes turnover",async()=>{
  const {body:b}=await scan({missingVolume:true});assert.equal(b.market.volume24hUsd,null);
  assert.equal(b.market.liquidityUsd,100000);
  assert.equal(b.signals.find(s=>s.id==="turnover").level,"unknown");
});
test("five independent signals expose value, threshold and scope without pseudo-precision safety score",async()=>{
  const {body:b}=await scan();const sigs=Object.fromEntries(b.signals.map(x=>[x.id,x]));
  assert.equal(sigs.reserve.level,"observed");assert.equal(sigs.venue.level,"elevated");
  assert.equal(sigs.concentration.level,"elevated");assert.equal(sigs.turnover.level,"observed");
  assert.equal(sigs.concentration.label,"Top 10 token accounts");assert.match(sigs.concentration.reason,/custody|custodial/i);
  assert.equal(sigs.turnover.value,0.25);
  for(const s of b.signals)assert.ok(s.reason.length>20);
  assert.match(b.disclaimer,/not a token safety guarantee/i);
});
test("verified existing non-mint is rejected even with market results",async()=>{
  const {resp,body}=await scan({notAMint:true});assert.equal(resp.status,422);assert.ok(body.error);
});
test("confirmed missing on-chain plus empty index does not look like an existing token",async()=>{
  const {resp,body}=await scan({missingAccount:true,emptyPools:true});
  assert.equal(resp.status,404);assert.equal(body.error.code,"MINT_NOT_FOUND");
});
test("fresh benchmark divergence separates clocks; stale or future-dated observations cannot imply fresh divergence",async()=>{
  const fresh=await scan({benchmarkTime:new Date(NOW-60000).toISOString()});
  approx(fresh.body.benchmark.deltaPct,100*(1/1.05-1));
  for(const time of [NOW-7200000,NOW+7200000]){
    const r=await scan({benchmarkTime:new Date(time).toISOString()});
    assert.equal(r.body.benchmark.deltaPct,null);assert.ok(r.body.warnings.length);
  }
});
test("fallback accurately attributes data and does not route around a rate limit",async()=>{
  const a=await scan({directForbidden:true});assert.equal(a.body.market.provider,"GeckoTerminal");
  assert.ok(a.calls.some(c=>c.url.hostname==="api.geckoterminal.com"));assert.ok(a.body.warnings.some(w=>w.includes("GeckoTerminal")));
  assert.ok(a.calls.filter(c=>c.url.hostname==="api.geckoterminal.com").every(c=>!c.headers.has("x-cg-demo-api-key")));
  const b=await scan({badMarket:true});assert.ok(!b.calls.some(c=>c.url.hostname==="api.geckoterminal.com"));assert.equal(b.body.coverage.market,false);
});

test("index fallback is isolated from pool series, verifies exact mint and marks price basis",async()=>{
  const a=await scan({noHistory:true,indexChart:"fresh"});
  assert.equal(a.body.coverage.volatility,true);assert.equal(a.body.volatility.source,"coingecko_index");
  assert.match(a.body.volatility.sourceLabel,/coingecko/i);
  assert.ok(a.body.volatility.points.every(p=>[2,3].includes(p.close)));
  const u=a.calls.find(c=>c.url.pathname.endsWith("/coins/qa-token/market_chart"));assert.ok(u);
  assert.equal(u.url.searchParams.get("vs_currency"),"usd");
  const wrong=await scan({noHistory:true,indexChart:"fresh",wrongIdentity:true});
  assert.equal(wrong.body.volatility.pct,null);assert.ok(!wrong.calls.some(c=>c.url.pathname.endsWith("/market_chart")));
  const old=await scan({noHistory:true,indexChart:"old"});assert.equal(old.body.volatility.pct,null);
});
test("no index fallback on provider 429 or 5xx; complete pool history wins even if benchmark exists",async()=>{
  for(const status of [429,503]){
    const result=await scan({indexChart:"fresh",candleError:status});
    assert.equal(result.body.volatility.pct,null);assert.ok(!result.calls.some(c=>c.url.pathname.endsWith("/market_chart")));
  }
  const direct=await scan({indexChart:"fresh"});
  assert.equal(direct.body.volatility.source,"pool");assert.ok(!direct.calls.some(c=>c.url.pathname.endsWith("/market_chart")));
});
