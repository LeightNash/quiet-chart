/* Test du relais Cloudflare (relais/relais.js) sans Cloudflare ni Yahoo : tout est simulé.
   Lancer : node tests/relais.test.js */
const fs=require('fs'),path=require('path');
const R=[];const ok=(n,c,x='')=>R.push([c?'PASS':'FAIL',n,x]);
const src=fs.readFileSync(path.resolve(__dirname,'../relais/relais.js'),'utf8').replace('export default','module.exports =');
const calls=[];let yahooDown=false;
global.fetch=async(u,o)=>{calls.push(String(u));if(String(u).includes('treasury.gov'))return new Response('Date,"1 Mo","2 Yr","20 Yr"\n12/18/2026,4.2,3.9,4.8\n',{status:200});if(yahooDown)return new Response('x',{status:429});const s=decodeURIComponent(String(u).split('/chart/')[1].split('?')[0]);
  return new Response(JSON.stringify({chart:{result:[{meta:{symbol:s,regularMarketPrice:100,chartPreviousClose:98,regularMarketTime:1},timestamp:[1,2],indicators:{quote:[{open:[1,2],high:[1,2],low:[1,2],close:[1,2],volume:[1,2]}]}}]}}),{status:200})};
const store=new Map();const realFetch=global.fetch;global.caches={default:{match:async r=>{const v=store.get(r.url);return v?v.clone():undefined},put:async(r,res)=>{store.set(r.url,res)}}};
const W=(()=>{const m={};new Function('module',src)(m);return m.exports})();
const ctx={waitUntil:p=>p};
const get=async p=>{const res=await W.fetch(new Request('https://relais.test'+p),{},ctx);let body;try{body=await res.clone().json()}catch(e){body=null}return {s:res.status,h:res.headers,b:body}};
(async()=>{
let r=await get('/ping');ok('/ping répond',r.s===200&&r.b.app==='quiet-chart-relais');ok('autorisation navigateur (CORS)',r.h.get('access-control-allow-origin')==='*');
r=await get('/c?s=MC.PA&i=5m&r=1mo');ok('/c transmet les bougies Yahoo',r.s===200&&r.b.chart.result[0].meta.symbol==='MC.PA');ok('/c appelle la bonne adresse Yahoo',calls.at(-1).includes('/chart/MC.PA?interval=5m&range=1mo'));
const n=calls.length;r=await get('/c?s=MC.PA&i=5m&r=1mo');ok('cache : 2e demande identique sans appel Yahoo',calls.length===n);
r=await get('/c?s=%5EFCHI&i=1d&r=2y');ok('indice ^FCHI accepté',r.s===200);
r=await get('/c?s=MT.AS&i=1d&r=1y');ok('action d’Amsterdam acceptée (ArcelorMittal)',r.s===200);
for(const x of ['AAPL','BRK-B','000001.SS','%5ENSEI','DX-Y.NYB','GC%3DF']){r=await get('/c?s='+x+'&i=1d&r=1y');ok('accepté : '+decodeURIComponent(x),r.s===200,r.s)}
for(const [p,why] of [['/c?s=MC.XX&i=1d&r=1y','place inconnue'],['/c?s=a%2Fb&i=1d&r=1y','caractère interdit'],['/c?s=MC.PA&i=7m&r=1y','unité inconnue'],['/c?s=MC.PA&i=1d&r=99y','période inconnue'],['/c?s=..%2F..%2Fsecret&i=1d&r=1y','adresse piégée']])
  {r=await get(p);ok('refusé : '+why,r.s===400,r.s)}
const syms=['%5EFCHI','MC.PA','OR.PA','TTE.PA','MT.AS'];r=await get('/q?s='+syms.join(','));
ok('/q : 5 cours en un seul appel',r.s===200&&Object.keys(r.b).length===5&&r.b['MC.PA'].c===100&&r.b['MC.PA'].p===98,JSON.stringify(r.b));
r=await get('/q?s='+Array.from({length:46},(_,i)=>'A'+i+'.PA').join(','));ok('/q : plus de 45 symboles refusé',r.s===400);
r=await W.fetch(new Request('https://relais.test/t?y=2026'),{},ctx);const csv=await r.text();ok('/t : taux du Trésor (CSV) avec CORS',r.status===200&&csv.includes('20 Yr')&&r.headers.get('access-control-allow-origin')==='*');ok('/t : bonne adresse officielle',calls.at(-1).includes('daily-treasury-rates.csv/2026/all?type=daily_treasury_yield_curve'));
r=await get('/t?y=abcd');ok('/t : année invalide refusée',r.s===400);
r=await get('/ping');ok('version 2',r.b.v===2);
r=await get('/rien');ok('adresse inconnue : 404',r.s===404);
yahooDown=true;r=await get('/c?s=OR.PA&i=1d&r=5y');ok('Yahoo en panne : erreur 502 claire',r.s===502&&/yahoo 429/.test(r.b.error),JSON.stringify(r.b));
r=await W.fetch(new Request('https://relais.test/ping',{method:'POST'}),{},ctx);ok('POST refusé',r.status===405);
R.forEach(x=>console.log(x.join(' | ')));console.log('TOTAL',R.filter(x=>x[0]==='PASS').length,'/',R.length)})();
