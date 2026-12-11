import test from "node:test";
import assert from "node:assert/strict";
import {parseVol,parseOnchain} from "../src/metrics.mjs";
import {NOW,SLOT,TOKEN_PROGRAM,fakeAddress} from "./upstreams.mjs";
const mostRecent=NOW/1000-3600;
function asOHLCV(entries){return {data:{attributes:{ohlcv_list:entries.map(([time,close])=>[time,close,close,close,close,100])}}};}
test("sample volatility equals a hand-derived log-return case (including precise 12 observation boundary)",()=>{
  // Closing prices alternate 1 and 2: six +log(2) and six -log(2), mean exactly 0.
  const entries=Array.from({length:13},(_,i)=>[mostRecent-(12-i)*3600,i%2===0?1:2]);
  const v=parseVol(asOHLCV(entries),NOW);const expected=100*Math.sqrt(24*12/11)*Math.log(2);
  assert.ok(Math.abs(expected-v.pct)<1e-9,`expected ${expected}, received ${v.pct}`);
  assert.equal(v.points.length,13);assert.equal(parseVol(asOHLCV(entries.slice(1)),NOW).pct,null);
});
test("constant complete hourly sequence may have zero volatility; near-current gaps or unclosed candles cannot fill it",()=>{
  const rows=Array.from({length:16},(_,i)=>[mostRecent-i*3600,2]);
  assert.equal(parseVol(asOHLCV(rows),NOW).pct,0);
  const gap=rows.filter((_,i)=>i!==6);gap.push([mostRecent+3600,200]);
  const v=parseVol(asOHLCV(gap),NOW);assert.equal(v.pct,null);assert.equal(v.points.length,6);
});
test("account balances use exact integers, not uiAmount; rejects duplicate account rows and out-of-window slots",()=>{
  const total=10000000000000000001n;
  const ctx=(value,slot=SLOT)=>({context:{slot},value});
  const acc=ctx({owner:TOKEN_PROGRAM,data:{parsed:{type:"mint",info:{decimals:9,isInitialized:true,
    mintAuthority:null,freezeAuthority:null,supply:String(total)}}}});
  const supply=ctx({amount:String(total),decimals:9,uiAmount:1});
  const a={address:fakeAddress(83),decimals:9,amount:"5000000000000000001",uiAmount:0};
  const r=parseOnchain(acc,supply,ctx([a]));assert.equal(r.top10AccountSharePct,50);
  assert.equal(r.supply,"10000000000.000000001");
  assert.equal(parseOnchain(acc,supply,ctx([a,a])).top10AccountSharePct,null);
  assert.equal(parseOnchain(acc,supply,ctx([a],SLOT+151)).top10AccountSharePct,null);
});
