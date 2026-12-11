import test from 'node:test';
import assert from 'node:assert/strict';
import {handleRequest} from '../src/worker.mjs';
import {makeProviders,MINT,NOW} from './upstreams.mjs';

const request=()=>new Request('https://radar.example/api/radar?mint='+MINT);
test('default upstream fetch preserves its global receiver in Worker-like runtimes',async()=>{
  const fixture=makeProviders();
  const before=globalThis.fetch;
  let wrongReceiver=0;
  globalThis.fetch=function(...args){
    if(this!==globalThis){wrongReceiver++;throw new TypeError('Illegal invocation');}
    return fixture.fetch(...args);
  };
  try{
    const r=await handleRequest(request(),{COINGECKO_DEMO_API_KEY:'test-key'},{now:()=>NOW,cache:new Map()});
    assert.equal(wrongReceiver,0);
    assert.equal(r.status,200);
    const d=await r.json();
    assert.equal(d.coverage.market,true);
    assert.equal(d.coverage.onchain,true);
  }finally{globalThis.fetch=before;}
});

test('full provider failure yields a noncached 503 with sanitized diagnostics',async()=>{
  const cache=new Map();
  let calls=0;
  const response=await handleRequest(request(),{COINGECKO_DEMO_API_KEY:'never-echo-test-key'},{now:()=>NOW,cache,fetch:async()=>{
    calls++;
    throw new TypeError('Illegal invocation with sensitive payload never-echo-test-key');
  }});
  const text=await response.text();
  assert.equal(response.status,503);
  assert.equal(JSON.parse(text).error.code,'SOURCES_UNAVAILABLE');
  assert.match(text,/runtime fetch binding unavailable/);
  assert.ok(!text.includes('never-echo-test-key'));
  assert.equal(cache.size,0);
  assert.ok(calls>0);
});
