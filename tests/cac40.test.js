const {mock}=require('./mock-binance');
/* CAC 40 via le relais (simulé). Lancer : node tests/cac40.test.js */
const path=require('path');
const URL=require('url').pathToFileURL(path.resolve(__dirname,'../index.html')).href;
const LWC=[path.resolve(__dirname,'../node_modules'),...(process.env.NODE_PATH||'').split(path.delimiter)].filter(Boolean).map(d=>path.join(d,'lightweight-charts/dist/lightweight-charts.standalone.production.js')).find(f=>require('fs').existsSync(f));
if(!LWC){console.log('Faites d’abord : npm install');process.exit(1)}
const {chromium}=require('playwright');
const R=[];const ok=(n,c,x='')=>{R.push([c?'PASS':'FAIL',n,x]);console.log((c?'PASS':'FAIL')+' | '+n+' | '+x)};
const OPEN='2026-12-21T10:00:00Z',CLOSED='2026-12-19T10:00:00Z';  // lundi 11h à Paris / samedi
(async()=>{const b=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{});
const open=async({relay,sym='MC',tf='86400',time=OPEN,o={}})=>{const p=await b.newPage({viewport:{width:1300,height:800}});p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
  await p.clock.install({time:new Date(time)});const cnt={};await mock(p,{...o,counter:cnt});p.cnt=cnt;
  await p.route('**/lightweight-charts*',r=>r.fulfill({path:LWC,contentType:'application/javascript'}));await p.route('**/fonts.googleapis.com/**',r=>r.abort());
  await p.addInitScript(([rl,s,t])=>{const si=window.setInterval;window.setInterval=(f,ms,...a)=>si(f,ms<=1000?60000:ms,...a);const st0=window.setTimeout;window.requestAnimationFrame=cb=>st0(()=>cb(performance.now()),30000);window.cancelAnimationFrame=id=>clearTimeout(id);try{localStorage.setItem('gm2-sym',JSON.stringify(s));localStorage.setItem('gm2-tf',t);if(rl)localStorage.setItem('qc-relay',rl)}catch(e){}},[relay,sym,tf]);
  await p.goto(URL);await p.waitForTimeout(1200);return p};
const st=p=>p.textContent('#stat');
let p=await open({});
ok('liste « CAC 40 » : indice + 40 valeurs',await p.evaluate(()=>DEFL.fr.length===41&&DEFL.fr[0]==='CAC40'&&NAMES.STLAP==='Stellantis'));
ok('sans relais : « relais non installé »',/relais non installé/.test(await st(p)),await st(p));
ok('sans relais : aucun appel',!p.cnt.relay,p.cnt.relay);
ok('sans relais : le reste marche (fictif)',await p.evaluate(()=>data.length>100));
await p.evaluate(()=>{cur=U.CAC40;load(true)});await p.waitForTimeout(400);
const aff=p=>p.evaluate(()=>({leg:el('leg').textContent,src:el('stat').textContent,nom:el('dfull').textContent,tag:!!document.querySelector('#leg .tag'),d:document.querySelectorAll('.row .n sup').length}));
let a=await aff(p);ok('sans relais : ni « Différé » ni « Yahoo », source « Fictif »',!a.tag&&!a.d&&/fictif/i.test(a.src)&&!/Yahoo/.test(a.src),JSON.stringify(a));
await p.click('#lang');await p.waitForTimeout(400);a=await aff(p);ok('en anglais : nom et source traduits',a.nom==='CAC 40 index'&&/CAC 40 index/.test(a.leg)&&/Sample/.test(a.src),JSON.stringify(a));
ok('en anglais : recherche dans les deux langues',await p.evaluate(()=>findSyms('volatility').includes('VIX')&&findSyms('volatilité').includes('VIX')&&findSyms('gold').includes('GOLD')));
await p.evaluate(()=>{cur=U.SPY;load(true)});await p.waitForTimeout(400);a=await aff(p);ok('ni clé ni relais : message écrit une seule fois (pastille), nom anglais',/Twelve Data key/.test(a.src)&&a.nom==='S&P 500 ETF'&&await p.evaluate(()=>!el('dsrc')&&!el('pst').offsetParent),JSON.stringify(a));
ok('sans relais : aucune erreur',!p.errs.length,p.errs.join('|'));await p.close();
p=await open({relay:'https://relais.test/'});
ok('avec relais : « Réel, Yahoo, différé 15 min »',/Yahoo/.test(await st(p))&&/différé 15 min/.test(await st(p)),await st(p));
ok('données différées : pas de point « en direct »',!(await p.isVisible('#pdot')));
await p.click('#pill');ok('la source de l’actif est dans la fenêtre de la pastille',/Source : Yahoo/.test(await p.textContent('#cisrc'))&&(await p.textContent('#cisrc')).startsWith(await p.evaluate(()=>cur.n)),await p.textContent('#cisrc'));await p.click('#dx');
let s=await p.evaluate(()=>({real:cur.real,n:data.length,last:data[data.length-1].close,day:data.every(x=>x.time%86400===0),noNull:data.every(x=>x.close!=null)}));
ok('historique réel chargé',s.real&&s.n>=300&&Math.abs(s.last-372.65)<.01,JSON.stringify(s));
ok('bougies journalières calées sur la date',s.day);ok('trous de Yahoo ignorés',s.noNull);
ok('prix de liste : CAC 40 et L’Oréal',await p.evaluate(()=>Math.abs(U.CAC40.live-8202.31)<.01&&Math.abs(U.OR.live-100)<.01&&U.OR.p===98),JSON.stringify(await p.evaluate(()=>[U.CAC40.live,U.OR.live,U.OR.p])));
ok('prix de liste : appels groupés (40 symboles par appel)',p.cnt.relay<=8,p.cnt.relay);
await p.evaluate(()=>{tf=2700;load(true)});await p.waitForTimeout(600);
s=await p.evaluate(()=>({real:cur.real,step:data.slice(-20).every((x,i,a)=>!i||(x.time-a[i-1].time)%2700===0)}));ok('unité 45 min reconstituée',s.real&&s.step,JSON.stringify(s));
await p.evaluate(()=>{cur=U.CAC40;tf=86400;load(true)});await p.waitForTimeout(600);ok('indice CAC 40 réel',await p.evaluate(()=>cur.real));
a=await aff(p);ok('avec relais : « Différé » et source Yahoo affichés',a.tag&&/Yahoo/.test(a.src)&&a.nom==='Indice CAC 40',JSON.stringify(a));
const n0=p.cnt.relay;await p.clock.runFor(61000);await p.waitForTimeout(300);ok('séance ouverte : graphe actualisé chaque minute',p.cnt.relay>n0,p.cnt.relay-n0);
ok('adresse du relais absente de l’export',await p.evaluate(()=>!cfgDump().includes('relais.test')));
ok('aucune erreur',!p.errs.length,p.errs.join('|'));await p.close();
// week-end : pas d'appels après le chargement
p=await open({relay:'https://relais.test',time:CLOSED});const c0=p.cnt.relay;await p.clock.runFor(10*60000);await p.waitForTimeout(200);
ok('week-end : « marché fermé »',/marché fermé/.test(await st(p)),await st(p));ok('week-end : aucun appel en 10 min',p.cnt.relay===c0,p.cnt.relay-c0);await p.close();
// relais en panne
p=await open({relay:'https://relais.test',o:{relayDown:true}});ok('relais en panne : message clair, données fictives',/injoignable/.test(await st(p))&&await p.evaluate(()=>data.length>100),await st(p));
ok('relais en panne : aucune erreur',!p.errs.length,p.errs.join('|'));await p.close();
// réglages : saisie et bouton Tester
p=await open({});await p.click('#gear');await p.click('[data-sec=data]');await p.waitForTimeout(300);
await p.fill('#srelay','https://pas-un-relais.test');await p.click('#srtest');await p.waitForTimeout(500);ok('Tester : mauvaise adresse signalée',/Pas de relais/.test(await p.textContent('#srst')),await p.textContent('#srst'));
await p.fill('#srelay','https://relais.test/');await p.click('#srtest');await p.waitForTimeout(800);
ok('Tester : bonne adresse confirmée',/Relais trouvé/.test(await p.textContent('#srst')),await p.textContent('#srst'));
ok('Tester : rien n’est enregistré',await p.evaluate(()=>!localStorage.getItem('qc-relay')));await p.click('#ssave');await p.waitForTimeout(800);
ok('adresse enregistrée et cours activés',await p.evaluate(()=>localStorage.getItem('qc-relay')==='https://relais.test/'&&cur.real),await st(p));
// indices, taux, actions US via le relais
await p.evaluate(()=>{cur=U.US500;tf=86400;load(true)});await p.waitForTimeout(500);ok('S&P 500 réel via le relais',await p.evaluate(()=>cur.real)&&/Yahoo/.test(await st(p)),await st(p));
await p.evaluate(()=>{cur=U.NIFTY;load(true)});await p.waitForTimeout(500);ok('Nifty 50 (Inde) réel',await p.evaluate(()=>cur.real));
await p.evaluate(()=>{cur=U.US10Y;load(true)});await p.waitForTimeout(500);ok('taux US 10 ans réel',await p.evaluate(()=>cur.real));
await p.evaluate(()=>{cur=U.US20Y;load(true)});await p.waitForTimeout(800);ok('taux US 20 ans réel (Trésor US, journalier)',await p.evaluate(()=>cur.real&&data.length>20)&&/Trésor US/.test(await st(p)),await st(p));
await p.evaluate(()=>{cur=U.US02Y;tf=3600;load(true)});await p.waitForTimeout(500);ok('taux 2 ans en 1 h : « passez en 1J »',/1J/.test(await st(p)),await st(p));
await p.evaluate(()=>{cur=U.ESF;tf=86400;load(true)});await p.waitForTimeout(500);
ok('liste Futures : 5 contrats',await p.evaluate(()=>DEFL.fut.length===5&&LISTS.some(l=>l.id==='fut')));
ok('S&P 500 futures réel, séance ouverte lundi 5 h à New York',await p.evaluate(()=>cur.real&&YH.isOpen('ESF'))&&/différé/.test(await st(p)),await st(p));
ok('prix de liste : actions US via le relais',await p.evaluate(()=>Math.abs(U.NFLX.live-100)<.01&&TD.tracked().filter(n=>U[n].s==='us').length===0));
ok('prix de liste : taux 20 ans (Trésor)',await p.evaluate(()=>U.US20Y.live>4.8&&U.US20Y.live<5));
ok('fenêtre ⓘ : paragraphe CAC 40',await p.evaluate(()=>{creditsInfo();return /RELAIS\.md/.test(el('df').textContent)}));
await p.close();
// listes enregistrées avec l'ancienne version (12 actions FR, 4 cryptos, + un ajout perso) : complétées une fois
{const q=await b.newPage();await mock(q);await q.route('**/lightweight-charts*',r=>r.fulfill({path:LWC,contentType:'application/javascript'}));await q.route('**/fonts.googleapis.com/**',r=>r.abort());
 await q.addInitScript(()=>{if(!localStorage.getItem('gm2-lists'))localStorage.setItem('gm2-lists',JSON.stringify([{id:'fav',items:['AAPL']},{id:'fr',items:['MC','RMS','OR','TTE','AAPL']},{id:'cr',items:['BTCUSD','ETHUSD','SOLUSD','XRPUSD']}]))});
 await q.goto(URL);await q.waitForTimeout(800);
 const L=await q.evaluate(()=>Object.fromEntries(LISTS.map(l=>[l.id,l.items])));
 ok('ancienne liste CAC 40 complétée (41) en gardant l’ajout perso',L.fr.length===42&&L.fr.includes('AAPL')&&L.fr.includes('STLAP'),L.fr.length);
 ok('ancienne liste Crypto complétée (20)',L.cr.length===20&&L.cr.includes('PEPEUSD'),L.cr.length);
 ok('favoris inchangés',L.fav.length===1);
 await q.reload();await q.waitForTimeout(600);ok('complétée une seule fois (pas à chaque ouverture)',await q.evaluate(()=>localStorage.getItem('gm2-lv')==='5'));await q.close()}
await b.close();console.log('TOTAL',R.filter(r=>r[0]==='PASS').length,'/',R.length)})();
