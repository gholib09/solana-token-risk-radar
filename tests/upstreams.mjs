// Synthetic, deterministic contract inputs used ONLY by node --test; no network calls.
// Never import this module from the app, demo, marketing assets, or a live endpoint.
const alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
export function fakeAddress(byte) {
  let n = BigInt("0x" + byte.toString(16).padStart(2,"0").repeat(32));
  let out = "";
  while (n) { out = alphabet[Number(n % 58n)] + out; n /= 58n; }
  return out || "1".repeat(32);
}
export const MINT = fakeAddress(2), QUOTE = fakeAddress(3);
export const POOL_A = fakeAddress(4), POOL_B = fakeAddress(5);
export const TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
export const NOW = Date.UTC(2026,11,11,12);
export const SLOT = 400000001;
const json = (body, status=200) => new Response(JSON.stringify(body), {status, headers: {"Content-Type":"application/json"}});
function mintInfo(mint=MINT) {
  return { id:"solana_"+mint, type:"token", attributes:{address:mint,name:"QA only token",symbol:"QAT",decimals:6,coingecko_coin_id:null,total_supply:"1000000000000", normalized_total_supply:"1000000"}};
}
function pool(address, liquidity, volume, mint=MINT, quoteSide=false) {
  let base = quoteSide ? QUOTE : mint, quote = quoteSide ? mint : QUOTE;
  return {id:"solana_"+address,type:"pool",attributes:{address,name:"QAT / QT2",reserve_in_usd:liquidity,volume_usd:{h24:volume},pool_created_at:"2026-10-01T00:00:00Z", base_token_price_usd:"1.000",quote_token_price_usd:"2.000"},relationships:{
    base_token:{data:{id:"solana_"+base,type:"token"}}, quote_token:{data:{id:"solana_"+quote,type:"token"}},
    dex:{data:{id:"qa-example",type:"dex"}}}};
}
export function makeProviders(opts={}) {
  const calls = [];
  const {mint=MINT, emptyPools=false, badMarket=false, quoteSide=false, missingReserve=false, missingVolume=false, rpcError=false, largestError=false, noHistory=false} = opts;
  const pools = emptyPools?[]:[pool(POOL_A,"80000","20000",mint,quoteSide),pool(POOL_B,missingReserve?null:"20000",missingVolume?null:"5000",mint,quoteSide)];
  const hourly=Array.from({length:48},(_,i)=>{
    const close=[10,11,10,9][i%4];
    return [Math.floor(NOW/1000)-(48-i)*3600,10,12,8,close,150];
  }).reverse();
  async function fetch(input, init={}) {
    const req=new Request(input,init);
    const url=new URL(req.url);
    let payload=null;
    if(req.method==="POST") payload=await req.json();
    calls.push({url,headers:req.headers,method:req.method,payload});
    if (payload) {
      function rpc(body) {
        const common={jsonrpc:"2.0",id:body.id};
        if (rpcError || body.method==="getTokenLargestAccounts" && largestError) return {...common,error:{code:-32005,message:"rate limit"}};
        const holderVals = Array.from({length:20},(_,i)=>(i<10 ? (10-i)*10000000000 : (20-i)*750000000));
        const val = {
          getAccountInfo:{owner:TOKEN_PROGRAM,executable:false,lamports:12345,
            data:{program:"spl-token",parsed:{type:"mint",info:{mintAuthority:null, freezeAuthority:null,isInitialized:true,supply:"1000000000000",decimals:6}},space:82}},
          getTokenSupply:{amount:"1000000000000",decimals:6,uiAmountString:"1000000",uiAmount:1000000},
          getTokenLargestAccounts:holderVals.map((v,i)=>({address:fakeAddress(30+i),amount:String(v),decimals:6,uiAmount:v/1e6,uiAmountString:String(v/1e6)}))
        }[body.method];
        if(opts.missingAccount && (body.method==="getTokenSupply"||body.method==="getTokenLargestAccounts"))return {...common,error:{code:-32602,message:"Account does not exist"}};
        if(opts.missingAccount && body.method==="getAccountInfo")return {...common,result:{context:{slot:SLOT},value:null}};
        if(opts.notAMint && body.method==="getAccountInfo")return {...common,result:{context:{slot:SLOT},value:{...val,data:{...val.data,parsed:{...val.data.parsed,type:"account"}}}}};
        if(val===undefined) return {...common,error:{code:-32601,message:"Unsupported test method"}};
        return {...common,result:{context:{slot:SLOT},value:val}};
      }
      return json(Array.isArray(payload)?payload.map(rpc):rpc(payload));
    }
    if((opts.benchmarkTime||opts.indexChart) && url.pathname.includes("/coins/solana/contract/"))return json({id:"qa-token",symbol:"qat",name:"QA only",platforms:{solana:opts.wrongIdentity?QUOTE:mint},market_data:{current_price:{usd:1.05},last_updated:opts.benchmarkTime||new Date(NOW-60000).toISOString()}});
    if(opts.indexChart && url.pathname.endsWith("/coins/qa-token/market_chart")){
      const offset=opts.indexChart==="old"?48*3600000:0;
      const prices=Array.from({length:37},(_,i)=>[NOW-(36-i)*3600000-(i%2)*30000-offset, i%2?3:2]);
      return json({prices,market_caps:[],total_volumes:[]});
    }
    if (url.pathname.includes("/onchain/networks/solana") || url.pathname.includes("/networks/solana/")) {
      if(opts.directForbidden && url.hostname==="api.coingecko.com")return json({error:"not authorized"},401);
      if(badMarket) return json({error:"limited"},429);
      if(url.pathname.endsWith("/tokens/"+mint+"/pools")) return json({data:pools,included:[mintInfo(mint),mintInfo(QUOTE)]});
      if(url.pathname.includes("/ohlcv/") && opts.candleError)return json({error:"temporarily unavailable"},opts.candleError);
      if(url.pathname.includes("/ohlcv/")) return json({data:{type:"ohlcv_request_response",attributes:{ohlcv_list:noHistory?[]:hourly}},meta:{base:{address:quoteSide?QUOTE:mint},quote:{address:quoteSide?mint:QUOTE}}});
      if(url.pathname.includes("/tokens/"+mint)) return json({data:mintInfo(mint)});
    }
    return json({error:"Unrecognized synthetic fixture endpoint"},404);
  }
  return {calls,fetch};
}
