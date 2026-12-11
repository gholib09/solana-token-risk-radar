// A dependency-free local/Node hosting adapter. API keys live only in this process.
import { createServer } from 'node:http';
import { readFile,realpath,stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleRequest } from './src/worker.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)), root=path.join(here,'public');
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon','.json':'application/json; charset=utf-8','.webp':'image/webp','.jpg':'image/jpeg','.txt':'text/plain; charset=utf-8','.woff2':'font/woff2'};
async function asset(request){
  const miss=()=>new Response('Not found',{status:404});
  const url=new URL(request.url);let pathname;try{pathname=decodeURIComponent(url.pathname)}catch{return miss()}
  if(pathname.includes('\\')||pathname.includes('\0')||pathname.split('/').some(s=>s.startsWith('.')))return miss();
  const dest=path.join(root,pathname==='/'?'index.html':pathname);
  if(!dest.startsWith(root+path.sep))return miss();
  try{const r=await realpath(dest);if(!r.startsWith(root+path.sep)||!(await stat(r)).isFile())return miss();
    return new Response(await readFile(r),{headers:{'Content-Type':types[path.extname(r)]||'application/octet-stream','X-Content-Type-Options':'nosniff','Cache-Control':'no-cache','Referrer-Policy':'no-referrer'}});
  }catch{return miss()}
}
const port=Number(process.env.PORT||3000),host=process.env.HOST||'127.0.0.1';
createServer(async(req,res)=>{
  try{
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);return res.end('Read-only service');}
    if(!req.url?.startsWith('/')||req.url.startsWith('//')){res.writeHead(400);return res.end('Invalid request');}
    const headers=new Headers();if(typeof req.headers.origin==='string')headers.set('origin',req.headers.origin);
    headers.set('x-radar-client',req.socket.remoteAddress||'local');
    const authority=req.headers.host||'localhost';const proto=req.socket.encrypted?'https:':'http:';
    let origin=proto+'//'+authority;
    // Reverse-proxied HTTPS can legitimately have a TLS Origin on a local HTTP socket.
    if(req.headers.origin){try{const o=new URL(req.headers.origin);if(o.protocol==='https:'&&o.host===authority)origin=o.origin;}catch{}}
    const response=await handleRequest(new Request(new URL(req.url,origin),{method:req.method==='HEAD'?'GET':req.method,headers}),{...process.env,ASSETS:{fetch:asset}});
    res.writeHead(response.status,Object.fromEntries(response.headers));res.end(req.method==='HEAD'?undefined:Buffer.from(await response.arrayBuffer()));
  }catch{res.writeHead(500);res.end('Request could not be completed');}
}).listen(port,host,()=>console.log('Solana Token Risk Radar listening on '+host+':'+port));
