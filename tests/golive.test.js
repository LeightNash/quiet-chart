const {mock}=require('./mock-binance');
/* Bouton « >> » pour revenir au dernier cours. Lancer : node tests/golive.test.js */
const path=require('path');
const URL=require('url').pathToFileURL(path.resolve(__dirname,'../index.html')).href;
const LWC=[path.resolve(__dirname,'../node_modules'),...(process.env.NODE_PATH||'').split(path.delimiter)].filter(Boolean).map(d=>path.join(d,'lightweight-charts/dist/lightweight-charts.standalone.production.js')).find(f=>require('fs').existsSync(f));
const {chromium}=require('playwright');
const R=[];const ok=(n,c,x='')=>R.push([c?'PASS':'FAIL',n,x]);
(async()=>{const b=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{});
const p=await b.newPage({viewport:{width:1300,height:800}});p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));await mock(p);
await p.route('**/lightweight-charts*',r=>r.fulfill({path:LWC,contentType:'application/javascript'}));await p.route('**/fonts.googleapis.com/**',r=>r.abort());
await p.goto(URL);await p.waitForTimeout(1200);
const vis=()=>p.isVisible('#wrap .golive');
ok('caché quand le dernier cours est à l’écran',!(await vis()));
// glisser le graphe vers la droite = remonter dans le passé
const box=await p.locator('#chart').boundingBox();await p.mouse.move(box.x+500,box.y+300);await p.mouse.down();await p.mouse.move(box.x+1000,box.y+300,{steps:12});await p.mouse.up();await p.waitForTimeout(300);
ok('apparaît quand on remonte dans le passé',await vis());
const pos=await p.evaluate(()=>{const b=document.querySelector('#wrap .golive').getBoundingClientRect(),w=el('wrap').getBoundingClientRect();return {right:w.right-b.right,bottom:w.bottom-b.bottom}});
ok('placé en bas à droite, à côté de l’échelle des prix',pos.right>40&&pos.right<120&&pos.bottom>20&&pos.bottom<70,JSON.stringify(pos));
ok('info-bulle',(await p.getAttribute('#wrap .golive','title'))==='Revenir au dernier cours');
await p.click('#wrap .golive');await p.waitForTimeout(1200);
ok('un clic ramène au dernier cours',await p.evaluate(()=>chart.timeScale().scrollPosition()>=-1),await p.evaluate(()=>chart.timeScale().scrollPosition()));
ok('puis disparaît',!(await vis()));
// graphes multiples
await p.evaluate(()=>setLay('2'));await p.waitForTimeout(800);
ok('graphes secondaires : un bouton chacun',await p.evaluate(()=>document.querySelectorAll('.sub .golive').length>=1));
await p.evaluate(()=>SUBO[0].ch.timeScale().scrollToPosition(-80,false));await p.waitForTimeout(300);
ok('graphe secondaire : bouton visible après défilement',await p.isVisible('.sub .golive'));
await p.click('.sub .golive');await p.waitForTimeout(1200);ok('graphe secondaire : retour au dernier cours',await p.evaluate(()=>SUBO[0].ch.timeScale().scrollPosition()>=-1));
ok('aucune erreur',!p.errs.length,p.errs.join('|'));
// graphe fantôme : pendant le premier chargement réel, le graphe fictif ne doit pas apparaître
{const q=await b.newPage({viewport:{width:1300,height:800}});q.errs=[];q.on('pageerror',e=>q.errs.push(e.message));await mock(q,{delay:700});
 await q.route('**/lightweight-charts*',r=>r.fulfill({path:LWC,contentType:'application/javascript'}));await q.route('**/fonts.googleapis.com/**',r=>r.abort());
 await q.addInitScript(()=>{localStorage.setItem('qc-tdkey','k');localStorage.setItem('gm2-sym','"AAPL"');localStorage.setItem('gm2-tf','86400')});await q.goto(URL);await q.waitForTimeout(1500);
 const hidden=()=>q.evaluate(()=>getComputedStyle(el('chart')).visibility==='hidden');
 await q.evaluate(()=>{cur=U.MSFT;load()});await q.waitForTimeout(150);
 ok('changement de symbole : graphe caché pendant le chargement',await hidden());
 await q.waitForTimeout(1200);ok('puis affiché avec les vraies données',!(await hidden())&&await q.evaluate(()=>cur.real));
 await q.evaluate(()=>{tf=604800;load(true)});await q.waitForTimeout(150);ok('changement d’unité : caché aussi',await hidden());
 await q.waitForTimeout(1200);ok('puis affiché (hebdomadaire réel)',!(await hidden())&&await q.evaluate(()=>cur.real));
 await q.evaluate(()=>{cur=U.MSFT;tf=86400;load(true)});await q.waitForTimeout(100);ok('symbole déjà chargé : affiché sans attente',!(await hidden())||await q.evaluate(()=>cur.real));
 await q.evaluate(()=>{cur=U.US500;load()});await q.waitForTimeout(100);ok('actif fictif : jamais caché',!(await hidden()));
 ok('aucune erreur (chargement)',!q.errs.length,q.errs.join('|'));await q.close()}
await b.close();R.forEach(r=>console.log(r.join(' | ')));console.log('TOTAL',R.filter(r=>r[0]==='PASS').length,'/',R.length)})();
