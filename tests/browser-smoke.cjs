/* Optional independent integration check. Requires Playwright + a Chromium browser;
 * does not set or copy API keys, submit forms externally, or supply fabricated data. */
'use strict';
const fs=require('node:fs/promises'), assert=require('node:assert/strict'), os=require('node:os'), path=require('node:path');
const {spawn}=require('node:child_process');
const {chromium}=require('playwright');
const mint='EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
(async()=>{
  const net=require('node:net');const reserve=net.createServer();await new Promise(r=>reserve.listen(0,'127.0.0.1',r));const port=reserve.address().port;await new Promise(r=>reserve.close(r));
  const svc=spawn(process.execPath,['server.mjs'],{cwd:path.resolve(__dirname,'..'),env:{...process.env,HOST:'127.0.0.1',PORT:String(port)},stdio:['ignore','pipe','inherit']});
  const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'radar-browser-proof-'));let b;
  try{
    await new Promise((r,j)=>{svc.stdout.once('data',r);svc.once('exit',()=>j(new Error('server exited before ready')));svc.once('error',j);});
    const base='http://127.0.0.1:'+port;
    b=await chromium.launch({executablePath:process.env.RADAR_BROWSER_BIN || undefined,headless:true,
      args:['--disable-dev-shm-usage','--disable-gpu','--no-sandbox']});
    // Fresh viewport/cookie/storage contexts. Both exercise genuine server responses, never a mocked route.
    for(const [label,w,h] of [['desktop',1366,900],['mobile',390,844]]){
      const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,acceptDownloads:true});
      const p=await c.newPage();let errors=[],scanRequests=0;
      p.on('pageerror',e=>errors.push(String(e)));p.on('request',r=>{if(new URL(r.url()).pathname==='/api/radar')scanRequests++});
      const response=await p.goto(base); assert.equal(response.status(),200);
      await p.screenshot({path:path.join(tmp,label+'-home.png')});
      assert.equal(await p.locator('#data-consent').isChecked(),false);
      // Deep links populate the mint but must not disclose it to providers until consent.
      await p.goto(base+'/?mint='+mint);await p.locator('#status').getByText(/accept/i).waitFor();
      assert.equal(scanRequests,0);await p.goto(base);
      await p.locator('[data-sample="USDC"]').click();
      await p.locator('#status').getByText(/accept/i).waitFor();assert.equal(scanRequests,0);
      await p.locator('#data-consent').check();
      await p.locator('#mint').fill('invalid');await p.locator('#scan').click();
      await p.locator('#status').getByText(/base58/i).waitFor();
      assert.equal(scanRequests,0,'Invalid input should not fetch');
      assert.equal(await p.locator('#mint').getAttribute('aria-invalid'),'true');
      const settled=p.waitForResponse(r=>new URL(r.url()).pathname==='/api/radar',{timeout:70000});
      await p.locator('[data-sample="USDC"]').click();
      const http=await settled;assert.equal(http.status(),200);
      const actual=await http.json();assert.equal(actual.mint,mint);
      await p.locator('#report-name').waitFor({state:'visible'});assert.ok(await p.locator('#report-name').innerText());
      assert.equal(new URL(p.url()).searchParams.get('mint'),mint);
      const widths=await p.evaluate(()=>[document.documentElement.clientWidth,document.documentElement.scrollWidth]);
      assert.ok(widths[1]<=widths[0]+1,'Unexpected horizontal overflow '+JSON.stringify(widths));
      assert.equal(await p.locator('.coverage-row .pill').count(),4);
      const h2=await p.locator('#report-name').innerText();await p.screenshot({path:path.join(tmp,label+'-report.png'),fullPage:true});
      const downloaded=p.waitForEvent('download');await p.locator('#export-report').click();const file=await downloaded;
      const json=JSON.parse(await fs.readFile(await file.path(),'utf8'));assert.deepEqual(json,actual,'Export exactly matches fetched report');
      assert.ok(file.suggestedFilename().includes(mint));
      const marks=await p.locator('#report').innerText();if(actual.coverage?.volatility===false)assert.ok(marks.includes('Unavailable'));
      // Check methodology & legal information and then browser history restoration.
      const terms=await c.request.get(base+'/terms.html');assert.equal(terms.status(),200);
      await p.goBack();assert.equal(await p.locator('#report').isHidden(),true);
      await p.goForward();await p.locator('#report-name').waitFor({state:'visible'});
      console.log(label,JSON.stringify({widths,h2,coverage:actual.coverage,observedAt:actual.observedAt,exportBytes:(await fs.stat(await file.path())).size,pageErrors:errors}));
      assert.deepEqual(errors,[]);await c.close();
    }
    console.log('PASS actual local browser smoke; captures:',tmp);
  }finally{if(b)await b.close();svc.kill();}
})().catch(e=>{console.error(e);process.exitCode=1});
