// Ordinary requests to this application's own loopback server. No external service calls.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {once} from 'node:events';

test('HTTP adapter serves only public assets and read-only API responses',async t=>{
  const reserve=createServer();reserve.listen(0,'127.0.0.1');await once(reserve,'listening');
  const port=reserve.address().port;await new Promise(r=>reserve.close(r));
  const svc=spawn(process.execPath,['server.mjs'],{cwd:new URL('../',import.meta.url),env:{...process.env,HOST:'127.0.0.1',PORT:String(port)},stdio:['ignore','pipe','pipe']});
  t.after(()=>{if(svc.exitCode===null&&!svc.killed)svc.kill();});
  await Promise.race([once(svc.stdout,'data'),once(svc,'exit').then(()=>{throw Error('server exited before listening')})]);
  const base='http://127.0.0.1:'+port;
  for(const [route,mime] of [['/','text/html'],['/app.js','javascript'],['/styles.css','text/css'],['/radar.svg','image/svg'],['/terms.html','text/html']]){
    const resp=await fetch(base+route);assert.equal(resp.status,200,route);assert.ok(resp.headers.get('content-type').includes(mime));await resp.arrayBuffer();
  }
  const health=await fetch(base+'/api/health');assert.equal(health.status,200);assert.equal((await health.json()).readOnly,true);
  for(const route of ['/.env.example','/tests/upstreams.mjs','/src/worker.mjs'])assert.equal((await fetch(base+route)).status,404,route);
  const invalid=await fetch(base+'/api/radar?mint=bad');assert.equal(invalid.status,400);assert.equal((await invalid.json()).error.code,'INVALID_MINT');
  assert.equal((await fetch(base+'/api/health',{method:'POST'})).status,405);
  assert.equal((await fetch(base+'/api/health',{headers:{Origin:'https://another.example'}})).status,403);
});
