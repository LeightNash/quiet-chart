const {mock}=require('./mock-binance');
/* Pannes de source (essais automatiques, bouton Réessayer) et ménage des copies hors ligne. Lancer : node tests/pannes.test.js */
const path=require('path'),fs=require('fs'),vm=require('vm');
const URL=require('url').pathToFileURL(path.resolve(__dirname,'../index.html')).href;
const LWC=[path.resolve(__dirname,'../node_modules'),...(process.env.NODE_PATH||'').split(path.delimiter)].filter(Boolean).map(d=>path.join(d,'lightweight-charts/dist/lightweight-charts.standalone.production.js')).find(f=>fs.existsSync(f));
const {chromium}=require('playwright');
const R=[];const ok=(n,c,x='')=>R.push([c?'PASS':'FAIL',n,x]);
(async()=>{const b=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{});
async function panne(lang,sym,err){const ctx=await b.newContext({viewport:{width:1300,height:800}});await mock(ctx);
  // les essais (5, 10, 20 et 40 s) sont accélérés 50 fois ; __d garde les délais demandés
  await ctx.addInitScript(l=>{localStorage.setItem('gm2-lang',JSON.stringify(l));localStorage.setItem('qc-relay','https://relais.test');window.__d=[];const o=window.setTimeout;window.setTimeout=(f,d,...a)=>{if([5000,10000,20000,40000].includes(d)){__d.push(d);d/=50}return o(f,d,...a)}},lang);
  const p=await ctx.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
  await p.route('**/lightweight-charts*',r=>r.fulfill({path:LWC,contentType:'application/javascript'}));
  await p.goto(URL);await p.waitForTimeout(1200);
  await p.evaluate(([s,e])=>{window.__n=0;window.__d=[];window.__H=DATA.history;DATA.history=async()=>{__n++;throw Error(e)};cur=U[s];cur.tries=0;load()},[sym,err]);
  return p}
const txt=p=>p.evaluate(()=>{const o=document.getElementById('ovl');return o?o.querySelector('p').textContent:''});
const btn='#ovl button';
for(const [nom,lang,sym,err,wait,stop,lab] of [
  ['relais, français','fr','CAC40','relay','Nouvel essai automatique dans quelques secondes','Le relais ne répond pas. Les essais automatiques sont arrêtés.','Réessayer'],
  ['relais, anglais','en','CAC40','relay','Retrying automatically in a few seconds','The relay is not answering. Automatic retries have stopped.','Try again'],
  ['source, français','fr','BTCUSD','Failed to fetch','Nouvel essai automatique dans quelques secondes','La source de données ne répond pas. Les essais automatiques sont arrêtés.','Réessayer'],
  ['source, anglais','en','BTCUSD','Failed to fetch','Retrying automatically in a few seconds','The data source is not answering. Automatic retries have stopped.','Try again']]){
  const p=await panne(lang,sym,err);await p.waitForTimeout(30);
  ok(nom+' : pendant les essais, message d’attente sans bouton',(await txt(p)).includes(wait)&&!(await p.$(btn)),await txt(p));
  await p.waitForSelector(btn,{timeout:8000}).catch(()=>{});
  ok(nom+' : 4 essais (5, 10, 20, 40 s) puis arrêt annoncé',(await txt(p))===stop&&await p.evaluate(()=>__n===5&&__d.join()==='5000,10000,20000,40000'),await txt(p));
  await p.waitForTimeout(1200);ok(nom+' : plus aucun essai après l’arrêt',await p.evaluate(()=>__n===5));
  ok(nom+' : bouton',!!(await p.$(btn))&&(await p.textContent(btn))===lab);
  // changer de langue pendant l'arrêt : message et bouton suivent, sans relancer d'essai
  const autre=await p.evaluate(()=>{const n=__n;el('lang').click();const t=t_(),o=el('ovl');const r=[t.stopRelay,t.stopNet].includes(o.querySelector('p').textContent)&&o.querySelector('button').textContent===t.retry&&__n===n;el('lang').click();return r});
  ok(nom+' : le message d’arrêt suit la langue',autre&&(await txt(p))===stop);
  await p.click(btn);await p.waitForTimeout(30);
  ok(nom+' : le bouton relance un cycle d’essais',(await txt(p)).includes(wait)&&await p.evaluate(()=>__n>=6));
  await p.waitForSelector(btn,{timeout:8000}).catch(()=>{});
  await p.evaluate(()=>{DATA.history=__H});await p.click(btn);await p.waitForTimeout(1200);
  ok(nom+' : source revenue, « Réessayer » affiche les vrais cours',!(await p.$('#ovl'))&&await p.evaluate(()=>cur.real===true));
  ok(nom+' : aucune erreur',!p.errs.length,p.errs.join('|'));await p.context().close()}
// service worker : le vrai sw.js, avec de fausses copies hors ligne
const H={},del=[],keys=['quiet-chart-v3','quiet-chart-v6','suivi-muscu','autre-outil-v1'];
const code=fs.readFileSync(path.resolve(__dirname,'../sw.js'),'utf8'),C=code.match(/CACHE = '([^']+)'/)[1];keys.push(C);
vm.runInNewContext(code,{self:{addEventListener:(n,f)=>H[n]=f,skipWaiting(){},clients:{claim:async()=>{}}},caches:{keys:async()=>keys,delete:async n=>{del.push(n);return true}},URL:global.URL,location:{origin:'https://x.test'},fetch:()=>{}});
let w;H.activate({waitUntil:x=>w=x});await w;
ok('copies hors ligne : les anciennes de Quiet Chart sont supprimées',del.includes('quiet-chart-v3')&&del.includes('quiet-chart-v6'));
ok('copies hors ligne : la copie en cours et celles des autres outils restent',del.length===2,del.join());
await b.close();R.forEach(r=>console.log(r.join(' | ')));console.log('TOTAL',R.filter(r=>r[0]==='PASS').length,'/',R.length)})();
