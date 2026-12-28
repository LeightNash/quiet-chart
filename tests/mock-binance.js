// Fausses réponses Binance pour les tests (aucun accès réseau).
// mock(cible, {fail}) : cible = page ou contexte Playwright.
const BASE=60000*Math.floor(Date.now()/60000);
// Comme Binance : rien avant le 17/08/2017 ; endTime = bougies strictement avant cette date (pages)
const BN_START=Date.UTC(2017,7,17)/1000;
function klines(url,endTime){const u=new URL(url),lim=+u.searchParams.get('limit')||500,iv=u.searchParams.get('interval');
  const sec={'1m':60,'3m':180,'5m':300,'15m':900,'30m':1800,'1h':3600,'2h':7200,'4h':14400,'6h':21600,'8h':28800,'12h':43200,'3d':259200,'1d':86400,'1w':604800,'1M':2592000}[iv]||60;
  const now=endTime?Math.floor((endTime/1000-1)/sec)*sec:Math.floor(Date.now()/1000/sec)*sec,out=[];let p=50000;
  for(let i=lim-1;i>=0;i--){if(now-i*sec<BN_START)continue;const t=(now-i*sec)*1000,o=p,c=p+Math.sin(i/7)*40;out.push([t,o.toFixed(2),(Math.max(o,c)+10).toFixed(2),(Math.min(o,c)-10).toFixed(2),c.toFixed(2),'12.5',t+sec*1000-1,'0',10,'0','0','0']);p=c}
  return out}
// Fausses réponses Twelve Data. Clé « bad » = refusée.
function tdSeries(u){const iv=u.searchParams.get('interval'),n=+u.searchParams.get('outputsize')||30;
  const sec={'1min':60,'5min':300,'15min':900,'30min':1800,'45min':2700,'1h':3600,'2h':7200,'4h':14400,'1day':86400,'1week':604800}[iv]||86400;
  const now=Math.floor(Date.now()/1000/sec)*sec,v=[];let p=230;
  for(let i=n-1;i>=0;i--){const d=new Date((now-i*sec)*1000).toISOString();const dt=sec>=86400?d.slice(0,10):d.slice(0,19).replace('T',' ');const c=p+Math.cos(i/5);v.push({datetime:dt,open:p.toFixed(2),high:(Math.max(p,c)+1).toFixed(2),low:(Math.min(p,c)-1).toFixed(2),close:(i===0?234.56:c).toFixed(2),volume:'1000'});p=c}
  return {meta:{symbol:u.searchParams.get('symbol'),interval:iv},values:v,status:'ok'}}
function td(url,MIN){const u=new URL(url);const w=(u.searchParams.get('symbol')||'').split(',').length,now=Date.now();while(MIN&&MIN.length&&now-MIN[0]>60000)MIN.shift();
  if(MIN&&MIN.length+w>8)return {code:429,message:'You have run out of API credits for the current minute.',status:'error'};if(MIN)for(let i=0;i<w;i++)MIN.push(now);if(u.searchParams.get('apikey')==='bad')return {code:401,message:'invalid key',status:'error'};
  if(u.pathname.endsWith('/time_series'))return tdSeries(u);
  if(u.pathname.endsWith('/quote')){const syms=u.searchParams.get('symbol').split(','),q=s=>({symbol:s,close:'240.00',previous_close:'230.00'});
    if(syms.length===1)return q(syms[0]);const o={};syms.forEach(s=>o[s]=q(s));return o}
  return {status:'error',code:404,message:'?'}}
// Faux relais CAC 40 (adresse https://relais.test) au format Yahoo. o.relayDown = relais en panne.
function yahooChart(u){const i=u.searchParams.get('i'),r=u.searchParams.get('r'),s=u.searchParams.get('s');
  const sec={'1m':60,'2m':120,'5m':300,'15m':900,'30m':1800,'60m':3600,'90m':5400,'1d':86400,'1wk':604800,'1mo':2592000}[i]||86400;
  const now0=Math.floor(Date.now()/1000/sec)*sec,n=r==='1d'?3:r==='max'?Math.min(5000,Math.floor((now0-Date.UTC(2014,8,17)/1000)/sec)):400,now=now0,ts=[],q={open:[],high:[],low:[],close:[],volume:[]};let p=370;
  for(let k=n-1;k>=0;k--){const t=sec>=86400?now-k*sec+7*3600:now-k*sec;ts.push(t);const c=p+Math.sin(k/6)*2;q.open.push(p);q.high.push(Math.max(p,c)+1);q.low.push(Math.min(p,c)-1);q.close.push(k===0?372.65:c);q.volume.push(1000);p=c}
  q.close[1]=null; // Yahoo renvoie parfois des trous
  return {chart:{result:[{meta:{symbol:s,currency:'EUR'},timestamp:ts,indicators:{quote:[q]}}],error:null}}}
async function mock(t,o={}){
  // la sauvegarde automatique (rappel en bas à droite) et l'écran d'accueil sont coupés dans les tests, sauf si o.abk
  if(!o.abk&&t.addInitScript)await t.addInitScript(()=>{try{if(!localStorage.getItem('qc-abk'))localStorage.setItem('qc-abk',JSON.stringify({on:false}));if(!localStorage.getItem('qc-welcome'))localStorage.setItem('qc-welcome','1')}catch(e){}});
  await t.route('https://relais.test/**',r=>{if(o.counter)o.counter.relay=(o.counter.relay||0)+1;if(o.relayDown)return r.abort();const u=new URL(r.request().url());let b;
    if(u.pathname==='/ping')b={ok:true,app:'quiet-chart-relais',v:1};else if(u.pathname==='/c')b=yahooChart(u);
    else if(u.pathname==='/t'){const y=+u.searchParams.get('y'),L=['Date,"1 Mo","2 Yr","10 Yr","20 Yr","30 Yr"'];for(let m=1;m<=12;m++)for(const d of [3,10,17,24]){if(y<2026||m<12)L.push(`${String(m).padStart(2,'0')}/${String(d).padStart(2,'0')}/${y},4.2,${(3.9+m/100).toFixed(2)},4.5,${(4.8+m/100).toFixed(2)},5.0`)}return r.fulfill({contentType:'text/csv',headers:{'access-control-allow-origin':'*'},body:L.join('\n')})}
    else if(u.pathname==='/q'){b={};u.searchParams.get('s').split(',').forEach(s=>b[s]={c:s==='^FCHI'?8202.31:100,p:s==='^FCHI'?8154.31:98,t:1})}
    r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(b||{error:'?'})})});
  await t.route('https://pas-un-relais.test/**',r=>r.fulfill({contentType:'text/html',headers:{'access-control-allow-origin':'*'},body:'<html>hello</html>'}));
  const MIN=[];await t.route('https://api.twelvedata.com/**',async r=>{if(r.request().url().includes('/api_usage')){const k=new URL(r.request().url()).searchParams.get('apikey');return r.fulfill({contentType:'application/json',body:JSON.stringify(k==='mauvaise'?{status:'error',code:401,message:'invalid key'}:{current_usage:0,plan_limit:8})})}if(o.delay)await new Promise(z=>setTimeout(z,o.delay));const u=new URL(r.request().url()),w=(u.searchParams.get('symbol')||'').split(',').length;const res=td(r.request().url(),o.nolimit?null:MIN);if(o.counter){o.counter.n+=w;if(res.code===429)o.counter.over=(o.counter.over||0)+1}r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(res)})});
  await t.route('https://data-api.binance.vision/**',r=>o.fail?r.fulfill({status:503,body:'x'}):r.fulfill({contentType:'application/json',body:JSON.stringify(klines(r.request().url()))}));
  await t.routeWebSocket(/ws-api\.binance\.com/,ws=>{if(o.fail){ws.close();return}
    // o.bnHook(params) : pour ralentir (attendre) ou faire échouer (renvoyer 'fail') une demande d'historique
    ws.onMessage(async m=>{try{const q=JSON.parse(m),p=q.params;if(o.bnHook&&await o.bnHook(p)==='fail')return ws.send(JSON.stringify({id:q.id,status:500}));ws.send(JSON.stringify({id:q.id,status:200,result:klines(`https://x/k?interval=${p.interval}&limit=${p.limit}`,p.endTime)}))}catch(_){}})});
  await t.routeWebSocket(/data-stream\.binance\.vision/,ws=>{if(o.fail){ws.close();return}
    // o.stream : {socks:[], quiet, at} pour couper le direct, le rendre muet ou dater la bougie envoyée (test des coupures)
    const url=ws.url(),kl=!url.includes('/stream?'),S=kl&&o.stream;if(S)S.socks.push(ws);const send=()=>{try{if(S&&S.quiet)return;
      if(url.includes('/stream?'))(url.split('streams=')[1]||'').split('/').forEach(st=>{const s=st.split('@')[0].toUpperCase();ws.send(JSON.stringify({stream:st,data:{e:'24hrMiniTicker',s,c:s==='BTCUSDT'?'61234.50':'1.23',o:s==='BTCUSDT'?'60000.00':'1.20'}}))});
      else{const m=url.match(/@kline_(\w+)/),t0=S&&S.at||Math.floor(Date.now()/60000)*60000;ws.send(JSON.stringify({e:'kline',k:{t:t0,o:'50000',h:'52345.67',l:'49900',c:'52345.67',v:'3',i:m&&m[1]}}))}}catch(_){}};
    const id=setInterval(send,400);id.unref();ws.onClose(()=>clearInterval(id))});
}
module.exports={mock};
