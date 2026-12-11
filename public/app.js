import {makeEvidenceBrief} from './evidence-brief.js';
import {credit,reportAttribution,usedProviders} from './attribution.js';
'use strict';
(() => {
  const $ = s => document.querySelector(s);
  const samples = {
    // Contract identity: CoinGecko /api/v3/coins/samoyedcoin (platforms.solana).
    SAMO: '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU',
    JUP: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
    USDC: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    WSOL: 'So11111111111111111111111111111111111111112'
  };
  const input = $('#mint'), scan = $('#scan'), status = $('#status'), report = $('#report');
  const validMint = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
  let currentController, generation = 0;
  const consent=$('#data-consent'), termsKey='risk-radar-terms-v1';
  try {consent.checked=localStorage.getItem(termsKey)==='accepted';} catch {/* Storage is optional. */}
  consent.addEventListener('change',()=>{try{if(consent.checked)localStorage.setItem(termsKey,'accepted');else localStorage.removeItem(termsKey);}catch{/* In-memory consent still applies. */}
    if(consent.checked){msg('');}else if(currentController){++generation;currentController.abort();currentController=null;scan.disabled=false;scan.textContent='Analyze mint';scan.removeAttribute('aria-busy');msg('Lookup stopped. Accept the terms before another lookup.');}
  });
  const U = 'Unavailable';
  function text(value, fallback = '') {
    if (typeof value === 'string' || typeof value === 'number') return String(value).slice(0,512);
    return fallback;
  }
  function elem(tag, cls = '', value) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (value !== undefined) el.textContent = value;
    return el;
  }
  function ext(label, href) {
    const el = elem('a','',label); el.href = href; el.target = '_blank'; el.rel = 'noopener noreferrer'; return el;
  }
  // Never follow arbitrary URLs (RPC provider links can carry API keys).
  function safeSource(value) {
    if (typeof value !== 'string') return null;
    try {
      const url = new URL(value);
      const allowed = ['coingecko.com','geckoterminal.com','solana.com','solana.org','spl.solana.com','solscan.io'];
      if (url.protocol !== 'https:' || url.username || url.password || (url.port && url.port !== '443')) return null;
      if (!allowed.some(h => url.hostname === h || url.hostname.endsWith('.'+h))) return null;
      if (Array.from(url.searchParams.keys()).some(k => /key|auth|secret|token|signature/i.test(k))) return null;
      return url.href;
    } catch {return null;}
  }
  function num(v) {return typeof v === 'number' && Number.isFinite(v) ? v : null;}
  const compactFmt = new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:2});
  const intFmt = new Intl.NumberFormat('en-US',{maximumFractionDigits:0});
  const decFmt = new Intl.NumberFormat('en-US',{maximumFractionDigits:2});
  const percent = v => num(v) === null ? U : decFmt.format(v) + '%';
  const compact = v => num(v) === null ? U : compactFmt.format(v);
  const money = v => num(v) === null ? U : '$' + compact(v);
  const price = v => num(v) === null ? U : '$' + v.toLocaleString('en-US',{maximumSignificantDigits:6});
  const bounded = (n,a,b) => Math.max(a, Math.min(b,n));
  const list = (v,limit=100) => Array.isArray(v) ? v.slice(0,limit) : [];
  const addr = a => typeof a !== 'string' ? U : a.length > 18 ? a.slice(0,7)+'…'+a.slice(-6) : a;
  function date(v) {
    if (v === null || v === undefined || v === '') return null;
    const x = new Date(typeof v === 'number' && v < 1e12 ? v*1000 : v); return Number.isFinite(+x) ? x : null;
  }
  const when = v => date(v)?.toISOString().slice(0,19).replace('T',' ')+' UTC';
  const dt = v => date(v) ? when(v) : U;
  const tag = str => elem('div','eyebrow',str);
  const note = str => elem('p','empty-note',str);
  const sub = str => elem('p','',str);
  function fact(k,v) {const el=elem('div','fact-row');el.append(elem('span','',k),elem('span','',v));return el;}
  function showSources(parent,...ids) {
    const sources=[...new Set(ids)].filter(id=>id&&Object.hasOwn(credit,id));
    if(!sources.length)return;
    const row=elem('div','provider');
    sources.forEach((id,i)=>{if(i)row.append(document.createTextNode(' · '));row.append(ext(credit[id].label,credit[id].url));});
    parent.append(row);
  }
  function card(code, title, id) {const el=elem('article','card');if(id)el.id=id;el.append(tag(code),elem('h3','',title));return el;}
  function metric(name,value,caption,source) {
    const el=elem('div','card metric');el.append(elem('span','metric-label',name),elem('strong',value===U?'unknown':'',value),sub(caption));
    if(value!==U)showSources(el,source);return el;
  }
  function msg(message,kind='info') {status.replaceChildren();if(message)status.append(elem('div','status-box '+kind,message));}
  function validate(value) {
    if(!validMint.test(value))return false;
    let n=0n; const alphabet='123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
    for(const c of value)n=n*58n+BigInt(alphabet.indexOf(c));
    const nonzero=n ? Math.ceil(n.toString(16).length/2):0;
    return nonzero + (value.match(/^1*/)?.[0].length || 0) === 32;
  }
  function lead(d,m,c,a) {
    const el=elem('div','report-head');
    const h=elem('h2','',text(d.token?.name || d.token?.symbol,'Solana token'));h.id='report-name';h.tabIndex=-1;
    const header=elem('div','head-row');header.append(h);
    const actions=elem('div','section-actions');
    const share=elem('button','action','Copy report URL'); share.type='button';share.id='share-report';
    share.addEventListener('click',async()=>{const url=new URL(location.href);url.search='';url.searchParams.set('mint',m);url.hash='';
      try{await navigator.clipboard.writeText(url.href);share.textContent='URL copied';}catch{msg('Copy this report URL: '+url.href);}});
    const dl=elem('button','action','Export evidence ↓');dl.type='button';dl.id='export-report';dl.addEventListener('click',()=>{
      const url=URL.createObjectURL(new Blob([JSON.stringify(d,null,2)],{type:'application/json'}));const a=elem('a');a.href=url;a.download='radar-'+m+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
    });
    actions.append(share,dl);header.append(actions);el.append(tag('02 / TOKEN EVIDENCE REPORT'),header,elem('p','address',m));showSources(el,a.token);
    const obs = date(d.observedAt);const age=obs?(Date.now()-+obs)/60000:null;
    const f=elem('div','meta', 'Observed: '+dt(d.observedAt)+(age!==null && age>30?' · Older observation. Not live tick data.':'')+' · Source update times may differ.');
    const coverage=elem('div','coverage-row'); coverage.id='coverage';
    const facets=[['Pools','market'],['Volatility','volatility'],['Mint state','onchain'],['Concentration','concentration']];
    let covered=0;
    for(const [label,key] of facets){const ok=c[key]===true;if(ok)covered++;coverage.append(elem('span','pill '+(ok?'yes':'missing'),label+': '+(ok?'observed':'missing')));}
    el.append(f,coverage);
    if(covered<facets.length)el.append(note(covered===0?'None of the four core measures had sufficient coverage. Check individual observations and their limitations below.':'Partial evidence. Missing sources are not zero values or reassuring signals.'));
    return el;
  }
  function briefPanel(report) {
    const box=elem('div','brief-panel'), brief=makeEvidenceBrief(report), preview=elem('details','brief-preview');
    const summary=elem('summary','','Preview evidence brief'), body=elem('textarea','brief-text');
    body.value=brief;body.readOnly=true;body.rows=8;body.setAttribute('aria-label','Plain-text evidence brief');preview.append(summary,body);
    const action=elem('button','action','Copy evidence brief');action.type='button';action.id='copy-brief';
    const feedback=elem('span','brief-feedback');feedback.setAttribute('role','status');
    action.addEventListener('click',async()=>{
      try{await navigator.clipboard.writeText(brief);feedback.textContent='Evidence brief copied.';}
      catch{preview.open=true;body.focus();body.select();feedback.textContent='Text selected. Use your device’s Copy command.';}
    });
    box.append(action,feedback,preview);return box;
  }
  function stress(m,d,a) {
    const el=card('03 / DEPTH STRESS','If the largest pool disappeared','pool-stress');
    const total=num(m.liquidityUsd),remaining=num(m.remainingLiquidityUsd),share=num(m.largestPoolSharePct);
    const v=elem('div','card-headline accent',money(remaining));el.append(v,sub('Observed liquidity remaining outside the largest sampled pool.'));
    if(share!==null && total!==null && total>0){const row=elem('div','stress');const bar=elem('progress');bar.max=100;bar.value=bounded(share,0,100);bar.setAttribute('aria-label','Largest pool share of observed liquidity');
      row.append(bar,fact('Largest pool share',percent(share)),fact('Observed pool reserves',money(total)),fact('Pools in this sample',compact(m.poolCount)));el.append(row);
    }else el.append(note('Insufficient pool coverage to estimate dependence on one venue.'));
    el.append(sub('A reserve subtraction, not an executable trade, withdrawal forecast, or slippage estimate.'));
    if(remaining!==null)showSources(el,a.market);
    el.append(briefPanel(d));return el;
  }
  function svg(name,attrs){const el=document.createElementNS('http://www.w3.org/2000/svg',name);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));return el;}
  function plot(vol,a) {
    const isIndex=vol.source==='coingecko_index';
    const seriesName=isIndex?'CoinGecko index quotes':'Pool close history';
    const el=card('04 / PRICE PATH',seriesName,'price-path');
    const points=list(vol.points,1200).filter(p=>num(p?.close)!==null&&p.close>0&&date(p.t)).map(p=>({t:+date(p.t),v:p.close})).sort((a,b)=>a.t-b.t);
    if(points.length<2){el.append(note(text(vol.reason,'Not enough priced observations to plot a series.')));return el;}
    if(vol.sourceLabel)el.append(sub(text(vol.sourceLabel)));
    const lo=Math.min(...points.map(p=>p.v)), hi=Math.max(...points.map(p=>p.v)), first=points[0].t, last=points.at(-1).t;
    const g=svg('svg',{class:'chart',viewBox:'0 0 440 106',role:'img','aria-label':'Observed USD price series, from '+price(points[0].v)+' to '+price(points.at(-1).v)});
    for(const y of [20,53,87])g.append(svg('path',{d:'M8 '+y+'H432',class:'scene-grid'}));
    let path='',prior=null;
    for(const p of points){const x=8+(last===first?0:(p.t-first)/(last-first))*424,y=hi===lo?53:91-(p.v-lo)/(hi-lo)*76;
      const jump=prior!==null&&p.t-prior>5400000;path+=(prior===null||jump?'M':'L')+x.toFixed(2)+' '+y.toFixed(2)+' ';prior=p.t;}
    g.append(svg('path',{d:path,class:'scene-line'}));el.append(g);
    const labels=elem('div','axis');labels.append(elem('span','',dt(first).replace(/:\d\d UTC$/,' UTC')),elem('span','',dt(last).replace(/:\d\d UTC$/,' UTC')));el.append(labels);
    el.append(fact('Observed price range',price(lo)+' – '+price(hi)),fact('Sampling',text(vol.interval,'Hourly')+' · '+points.length+(isIndex?' quotes':' closes')));
    if(vol.reason)el.append(note(text(vol.reason)));
    el.append(sub('Timestamps are UTC. Gaps are not interpolated. Volatility uses observed log returns, not a forecast.'));showSources(el,a.volatility);return el;
  }
  function pools(m,a) {
    const el=card('05 / VENUE DETAIL','Observed liquidity pools','pools-detail');const rows=list(m.pools,80);
    if(!rows.length){el.append(note('No observed pool rows to display.'));return el;}
    const box=elem('div','table-box'),tab=elem('table','pool-table');const head=elem('thead'),tr=elem('tr');
    for(const c of ['Pool / venue','Reserve','24h volume'])tr.append(elem('th','',c)); head.append(tr);tab.append(head);
    const body=elem('tbody');
    for(const row of rows){const tr=elem('tr'),name=elem('td'),id=text(row?.address),label=text(row?.name || row?.dex,addr(id));const url=safeSource(row?.url);
      name.append(url?ext(label,url):elem('span','',label));
      if(row?.dex)name.append(elem('div','minor-unit',text(row.dex)));tr.append(name,elem('td','',money(row?.liquidityUsd)),elem('td','',money(row?.volume24hUsd)));body.append(tr);
    }tab.append(body);box.append(tab);el.append(box);showSources(el,a.market);return el;
  }
  function accounts(o,idx,m,a) {
    const el=card('06 / SUPPLY MAP','Account concentration','account-coverage');el.append(sub('RPC balances describe token accounts, not unique wallets or people.'));
    const rows=elem('div','sub-list');
    rows.append(fact('Largest 10 token accounts / supply',percent(o.top10AccountSharePct)),fact('On-chain supply (tokens)',text(o.supply,U)),fact('Solana slot',num(o.slot)===null?U:intFmt.format(o.slot)));
    const verified=o.authorityStatus==='verified';
    for(const [title,key] of [['Mint authority','mintAuthority'],['Freeze authority','freezeAuthority']]){
      const val=typeof o[key]==='string' ? addr(o[key]):(o[key]===null&&verified?'Not set':U);rows.append(fact(title,val));}
    el.append(rows);
    if(m===samples.WSOL)el.append(note('Wrapped SOL uses Solana’s native mint. Its reported mint supply is zero by design; account concentration cannot be computed from that denominator.'));
    if(num(o.top10AccountSharePct)===null)el.append(note('RPC account concentration not available. This may reflect provider limits, not a distributed supply.'));
    const accts=list(o.largestAccounts,20);
    if(accts.length){const det=elem('details','table-details');det.append(elem('summary','', 'View reported token accounts ('+accts.length+')'));
      for(const a of accts)det.append(fact(addr(a?.address),percent(a?.sharePct)));el.append(det);}
    showSources(el,a.rpc);
    el.append(elem('h3','', 'Indexed holder observation'),sub('A separate provider index, not a substitute for RPC token-account balances.'));
    el.append(fact('Indexed holders',num(idx.count)===null?U:intFmt.format(idx.count)),fact('Indexed top 10 share',percent(idx.top10SharePct)),fact('Index timestamp',dt(idx.updatedAt)));
    if(idx.reason)el.append(sub(text(idx.reason)));showSources(el,a.indexed);return el;
  }
  function benchmark(b,a) {
    const el=card('07 / CROSS-CHECK','Two views of price','benchmark');el.append(sub('Compare CoinGecko’s indexed token quote with a DEX pool observation. Differences may reflect timing, market coverage, or thin liquidity.'));
    el.append(fact('CoinGecko token quote',price(b.coingeckoPriceUsd)),fact('Index quote update',dt(b.updatedAt)));showSources(el,a.benchmarkIndex);
    el.append(fact('Sampled pool quote',price(b.poolPriceUsd)));showSources(el,a.benchmarkPool);
    el.append(fact('Pool minus index / index',percent(b.deltaPct)));return el;
  }
  function evidence(d,a) {
    const el=elem('section','evidence');el.id='evidence';el.append(tag('08 / READING NOTES'),elem('h3','','Signals and provenance'),elem('p','signals-credit','Signals calculated by Risk Radar, not CoinGecko scores.'));
    const signals=elem('div','signals');for(const s of list(d.signals,24)){if(!s)continue;const signal=elem('article','signal');let lvl=text(s.level,'Unknown');
      const val=num(s.value)===null ? U : (s.id==='reserve'?money(s.value):s.id==='turnover'?decFmt.format(s.value)+'×':percent(s.value));
      signal.append(elem('b','',text(s.label,'Signal')+' · '+val),elem('span','pill '+(/high|elevated|warn|miss|unknown|thin|flag/i.test(lvl)?'warn':''),lvl),sub(text(s.reason,'No explanation available.')));
      if(val!==U)showSources(signal,s.id==='volatility'?a.volatility:s.id==='concentration'?(num(d.onchain?.top10AccountSharePct)!==null?a.rpc:a.indexed):a.market);
      signals.append(signal);}
    if(!signals.children.length)signals.append(note('No interpretable signals for this observation.'));el.append(signals);
    const warns=list(d.warnings,30);if(warns.length){let ul=elem('ul','notices');for(const w of warns){if(typeof w==='string')ul.append(elem('li','',text(w)));}el.append(ul);}
    const sources=elem('details','sources');sources.id='sources';sources.append(elem('summary','','Data sources and links'));
    const ul=elem('ul');
    for(const id of usedProviders(d)){const p=credit[id],li=elem('li');li.append(ext(p.label,p.url));ul.append(li);}
    if(ul.children.length){sources.append(ul);el.append(sources);}
    return el;
  }
  function render(d,m) {
    const mk=d.market||{},vol=d.volatility||{},o=d.onchain||{},cov=d.coverage||{},idx=d.indexedHolders||{};
    const b=d.benchmark||{},a=reportAttribution(d),metrics=elem('div','metrics');metrics.id='metrics';
    metrics.append(
      metric('Observed pool liquidity',money(mk.liquidityUsd),'USD reserves across sampled pools',a.market),
      metric('Observed 24h volume',money(mk.volume24hUsd),'USD turnover across sampled pools',a.market),
      metric('Realized volatility',percent(vol.pct),vol.source==='coingecko_index'?'CoinGecko hourly index · 24h scale':'Hourly pool returns · 24h scale',a.volatility),
      num(o.top10AccountSharePct)===null && num(idx.top10SharePct)!==null
        ? metric('Indexed top 10 share',percent(idx.top10SharePct),'Provider index · not Solana RPC',a.indexed)
        : metric('Token account top 10',percent(o.top10AccountSharePct),'RPC accounts as % of supply',a.rpc));
    const g1=elem('div','report-grid'),g2=elem('div','report-grid');
    g1.append(stress(mk,d,a),plot(vol,a));g2.append(pools(mk,a),accounts(o,idx,m,a));
    report.replaceChildren(lead(d,m,cov,a),metrics,g1,g2,benchmark(b,a),evidence(d,a),elem('p','report-note',text(d.disclaimer,'Observations are not an audit, recommendation, or guarantee of token safety.')));
    document.body.classList.add('has-report');$('#intro').hidden=true;report.hidden=false;
  }
  function clearReport(){report.hidden=true;report.replaceChildren();document.body.classList.remove('has-report');$('#intro').hidden=false;}
  function setURL(m) {
    const url=new URL(location.href);url.searchParams.set('mint',m);url.hash='';
    if(url.href!==location.href)try{history.pushState({},'',url);}catch{/* sandboxed preview */}
  }
  async function run(raw,update=true) {
    let mint=String(raw??'').trim();input.value=mint;const seq=++generation;
    if(currentController)currentController.abort();scan.disabled=false;scan.textContent='Analyze mint';scan.removeAttribute('aria-busy');
    if(!validate(mint)){
      input.setAttribute('aria-invalid','true');clearReport();msg('Enter a Solana mint address: a Base58-encoded 32-byte public key. You can also choose a sample mint.','error');input.focus();return;
    }
    input.removeAttribute('aria-invalid');
    if(!consent.checked){clearReport();msg('Review and accept the data-use terms, then select Analyze mint. No lookup has been sent.','info');consent.focus();return;}
    if(update)setURL(mint);clearReport();
    const ctl=new AbortController();currentController=ctl;
    let timeout=window.setTimeout(()=>ctl.abort(),35000);scan.disabled=true;scan.textContent='Analyzing…';scan.setAttribute('aria-busy','true');msg('Reading the mint, pool reserves, and price history. Some sources may respond separately.','loading');
    try {
      const res=await fetch('./api/radar?mint='+encodeURIComponent(mint),{signal:ctl.signal,headers:{Accept:'application/json'}});
      let data;try{data=await res.json();}catch{throw new Error('The data service did not return a readable report. Try again later.');}
      if(seq!==generation)return;
      if(!res.ok)throw new Error(text(data?.error?.message,res.status===429?'Rate limit reached. Wait a moment before trying again.':'The request could not be completed.'));
      if(!data || data.mint!==mint || !data.coverage)throw new Error('The data service returned an incomplete or mismatched report.');
      render(data,mint);msg('');const heading=$('#report-name');if(heading)heading.focus({preventScroll:true});
      // Jump only as needed so the user can immediately see the result on mobile.
      if(report.getBoundingClientRect().top>window.innerHeight*.72)report.scrollIntoView({block:'start',behavior:'instant'});
    }catch(e){
      if(seq!==generation)return;
      clearReport();msg(e.name==='AbortError'?'Sources timed out. Try again or choose another mint.':text(e.message,'Unable to reach data sources.'),'error');
    }finally{clearTimeout(timeout);if(seq===generation){currentController=null;scan.disabled=false;scan.textContent='Analyze mint';scan.removeAttribute('aria-busy');}}
  }
  $('#scan-form').addEventListener('submit',e=>{e.preventDefault();run(input.value);});
  document.querySelectorAll('[data-sample]').forEach(btn=>btn.addEventListener('click',()=>run(samples[btn.dataset.sample])));
  window.addEventListener('popstate',()=>{const m=new URL(location.href).searchParams.get('mint');if(m)run(m,false);else{++generation;currentController?.abort();clearReport();msg('');input.value='';input.removeAttribute('aria-invalid');scan.disabled=false;scan.textContent='Analyze mint';}});
  const initialMint=new URL(location.href).searchParams.get('mint');if(initialMint!==null)run(initialMint,false);
})();
