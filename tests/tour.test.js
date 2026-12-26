const {mock}=require('./mock-binance');
/* Grand tour : chaque symbole, plusieurs unités de temps, plusieurs situations (tout installé, rien, pannes),
   graphes multiples, anglais, mode clair, téléphone, export/import. Sources simulées, aucun réseau.
   Lancer : node tests/tour.test.js  (quelques minutes) */
const path=require('path'),fs=require('fs');
const URL=require('url').pathToFileURL(path.resolve(__dirname,'../index.html')).href;
const LWC=[path.resolve(__dirname,'../node_modules'),...(process.env.NODE_PATH||'').split(path.delimiter)].filter(Boolean).map(d=>path.join(d,'lightweight-charts/dist/lightweight-charts.standalone.production.js')).find(f=>fs.existsSync(f));
if(!LWC){console.log('Faites d’abord : npm install');process.exit(1)}
const {chromium}=require('playwright');
const R=[];const ok=(n,c,x='')=>{R.push([c?'PASS':'FAIL',n,x]);console.log((c?'PASS':'FAIL')+' | '+n+' | '+String(x).slice(0,400))};
const MON='2026-12-21T15:00:00Z';  // lundi 16 h à Paris, 10 h à New York : tout est ouvert
(async()=>{const b=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{});
const open=async({key,relay,time=MON,o={},vp={width:1300,height:800},ctx,extra={}})=>{const c=ctx||await b.newContext({viewport:vp,acceptDownloads:true,...extra});
  const p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
  if(time)await p.clock.install({time:new Date(time)});await mock(p,{nolimit:true,...o});
  await p.route('**/lightweight-charts*',r=>r.fulfill({path:LWC,contentType:'application/javascript'}));await p.route('**/fonts.googleapis.com/**',r=>r.abort());
  await p.addInitScript(([k,r])=>{const si=window.setInterval;window.setInterval=(f,ms,...a)=>si(f,ms<=1000?5000:ms,...a);try{if(k)localStorage.setItem('qc-tdkey',k);if(r)localStorage.setItem('qc-relay',r)}catch(e){}},[key,relay]);
  await p.goto(URL);await p.waitForTimeout(1000);return p};
// charge un symbole et attend la fin du chargement
const show=(p,n,tf)=>p.evaluate(async([n,T])=>{TD.stamps=[];TD.pause=0;try{localStorage.setItem('qc-tdday',JSON.stringify({d:new Date().toISOString().slice(0,10),n:0}))}catch(e){}
  cur=U[n];tf=T;load(true);for(let i=0;i<60;i++){await new Promise(r=>setTimeout(r,50));if(!el('wrap').classList.contains('loading')&&(cur.real||cur.fail||!DATA.src(n)))break}
  const d=data,bad=d.some((x,i)=>!isFinite(x.open)||!isFinite(x.high)||!isFinite(x.low)||!isFinite(x.close)||(i&&x.time<=d[i-1].time));
  return {n,tf:T,src:DATA.src(n),real:!!cur.real,fail:cur.fail||null,st:el('stat').textContent,len:d.length,bad,hidden:el('wrap').classList.contains('loading')}},[n,tf]);

// ---------- A. Tout installé (clé + relais), marchés ouverts ----------
{const p=await open({key:'k',relay:'https://relais.test'});const all=await p.evaluate(()=>Object.keys(U));
 const TFS=[3600,86400,604800,2592000],probs=[];let n=0;
 for(const s of all)for(const tf of TFS){const r=await show(p,s,tf);n++;
   const expectDaily=['US02Y','US20Y'].includes(s)&&tf<86400;
   if(r.bad)probs.push(s+'@'+tf+' données incohérentes');
   if(r.hidden)probs.push(s+'@'+tf+' graphe resté caché');
   if(!r.src)probs.push(s+'@'+tf+' sans source');
   else if(!expectDaily&&!r.real)probs.push(s+'@'+tf+' pas réel ('+r.st+')');
   if(expectDaily&&r.fail!=='daily')probs.push(s+'@'+tf+' message journalier absent');
   if(r.len<5)probs.push(s+'@'+tf+' trop peu de bougies ('+r.len+')')}
 ok(`tout installé : ${all.length} symboles × ${TFS.length} unités = ${n} graphes réels et cohérents`,!probs.length,probs.slice(0,15).join(' ; '));
 // quelques unités intraday et personnalisées sur un échantillon de chaque source
 const smp=['BTCUSD','PEPEUSD','AAPL','BRK.B','EURUSD','USDJPY','MC','CAC40','US500','SSEC','NIFTY','US10Y','GOLD','ESF','NKDF'],pr2=[];
 for(const s of smp)for(const tf of [60,300,900,2700,7200,14400,259200]){const r=await show(p,s,tf);if(!r.real||r.bad||r.hidden||r.len<5)pr2.push(s+'@'+tf+' '+JSON.stringify(r))}
 ok(`échantillon intraday et unités perso (${smp.length*7} graphes)`,!pr2.length,pr2.slice(0,6).join(' ; '));
 const src=await p.evaluate(()=>{const c={};Object.keys(U).forEach(n=>{const s=DATA.src(n);c[s]=(c[s]||0)+1});return c});
 ok('répartition des sources',src.Binance===20&&src['Twelve Data']===57&&src.Yahoo>=58&&src['Trésor US']===2&&!src.null,JSON.stringify(src));
 // listes : prix réels partout après quelques minutes
 await p.clock.runFor(6*60000);await p.waitForTimeout(500);
 const noPrice=await p.evaluate(()=>LISTS.flatMap(l=>l.items).filter(n=>U[n]).filter((n,i,a)=>a.indexOf(n)===i).filter(n=>!U[n].rt&&!DATA.src(n)?false:!U[n].rt));
 ok('listes : tous les symboles ont un prix réel',noPrice.length===0,noPrice.join(','));
 ok('tout installé : aucune erreur',!p.errs.length,p.errs.slice(0,3).join('|'));await p.context().close()}

// ---------- B. Rien d'installé ----------
{const p=await open({});const all=await p.evaluate(()=>Object.keys(U)),probs=[];
 for(const s of all){const r=await show(p,s,86400);const crypto=r.src==='Binance';
   if(r.hidden||r.bad||r.len<50)probs.push(s+' graphe '+JSON.stringify(r));
   if(crypto&&!r.real)probs.push(s+' crypto pas réelle');
   if(!crypto&&!/fictif/i.test(r.st))probs.push(s+' pastille « '+r.st+' »')}
 ok(`rien d’installé : ${all.length} symboles, crypto réelle, reste fictif clairement indiqué`,!probs.length,probs.slice(0,10).join(' ; '));
 ok('rien d’installé : aucune erreur',!p.errs.length,p.errs.slice(0,3).join('|'));await p.context().close()}

// ---------- C. Pannes : relais injoignable, clé refusée, Binance coupé ----------
{const p=await open({key:'bad',relay:'https://relais.test',o:{relayDown:true,fail:true}});const probs=[];
 for(const s of ['BTCUSD','AAPL','EURUSD','MC','US500','US20Y','ESF']){const r=await show(p,s,86400);if(r.hidden||r.len<50)probs.push(s+' pas de graphe de repli');if(r.real)probs.push(s+' réel ?!');if(!/injoignable|refusée/.test(r.st))probs.push(s+' « '+r.st+' »')}
 ok('pannes : repli fictif visible et message clair pour chaque source',!probs.length,probs.join(' ; '));
 ok('pannes : aucune erreur',!p.errs.length,p.errs.slice(0,3).join('|'));await p.context().close()}

// ---------- D. Graphes multiples avec des sources différentes ----------
{const p=await open({key:'k',relay:'https://relais.test'});
 await p.evaluate(()=>{SUBS=[{s:'BTCUSD',tf:3600},{s:'MC',tf:86400},{s:'US20Y',tf:86400}];store.set('subs',SUBS);setLay('4')});await p.waitForTimeout(2500);
 const r=await p.evaluate(()=>SUBO.map(o=>({s:SUBS[o.i].s,real:o.real,n:o.data.length,hidden:o.c.classList.contains('loading')})));
 ok('4 graphes : Binance, CAC 40, Trésor US tous réels',r.length===3&&r.every(x=>x.real&&x.n>20&&!x.hidden),JSON.stringify(r));
 await p.evaluate(()=>{SUBS[1].s='ESF';SUBS[1].tf=900;loadSub(SUBO[1])});await p.waitForTimeout(1200);
 ok('changer le symbole d’un graphe secondaire (futures 15 min)',await p.evaluate(()=>SUBO[1].real&&SUBO[1].data.length>20));
 await p.evaluate(()=>setLay('1'));await p.waitForTimeout(300);ok('retour à 1 graphe',await p.evaluate(()=>SUBO.length===0));
 ok('multi : aucune erreur',!p.errs.length,p.errs.slice(0,3).join('|'));await p.context().close()}

// ---------- E. Anglais, mode clair, téléphone ----------
{const p=await open({key:'k',relay:'https://relais.test',vp:{width:390,height:800},extra:{isMobile:true,hasTouch:true,deviceScaleFactor:2}});
 await p.evaluate(()=>{L='en';store.set('lang','en');lang();setMode&&el('mode').click()});await p.waitForTimeout(400);
 const ov=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);ok('téléphone : rien ne déborde en largeur',ov<=1,ov);
 await p.evaluate(()=>creditsInfo());await p.waitForTimeout(200);
 ok('téléphone + anglais : fenêtre « How it works » lisible',await p.evaluate(()=>{const b=document.querySelector('#dlg .box').getBoundingClientRect();return /How it works/.test(el('dt').textContent)&&b.width<=innerWidth}));
 await p.evaluate(()=>closeDlg());await p.evaluate(()=>el('gear').click());await p.waitForTimeout(200);
 const bad=[];for(const k of ['disp','scale','data','alerts','bk','keys']){await p.tap(`[data-sec=${k}]`);bad.push(...await p.evaluate(k=>{const s=el('settings'),r=s.getBoundingClientRect(),out=[];if(r.width>innerWidth||r.bottom>innerHeight+1||s.scrollWidth>s.clientWidth+1||document.documentElement.scrollWidth>innerWidth+1)out.push(k+' déborde');
   s.querySelectorAll('.snav button,.spanel:not([hidden]) :is(input:not([type=file]),select,button),.sact button').forEach(n=>{if(!n.offsetParent)return;n.scrollIntoView({block:'center'});const q=n.getBoundingClientRect();if(q.left<0||q.right>innerWidth+1||q.top<43||q.bottom>innerHeight+1)out.push(k+' '+(n.id||n.textContent))});return out},k))}
 ok('téléphone : réglages dans l’écran, tout atteignable',!bad.length,bad.join(' ; '));
 await p.evaluate(()=>closeSettings());
 const fr=await p.evaluate(()=>{const miss=[];['fr','en'].forEach(l=>{const t=T[l];['needrelay','relayold','dailyonly','livetsy','liveyh','yhclosed','golive','proftip','profh','bdl','bim','sreset','scancel','ssave','cfgf','abfold','bsech','tdused','tdcount','cup','cdown','sec'].forEach(k=>{if(!t[k])miss.push(l+'.'+k)});Object.keys(T.fr.lists).forEach(k=>{if(!T.en.lists[k])miss.push('en.lists.'+k)})});return miss});
 ok('traductions : aucun texte manquant en français ou en anglais',!fr.length,fr.join(','));
 ok('E : aucune erreur',!p.errs.length,p.errs.slice(0,3).join('|'));await p.context().close()}

// ---------- F. Export puis import dans un navigateur vierge (avec profils) ----------
{const p=await open({key:'CLE-SECRETE-123',relay:'https://relais.test',time:null});
 await p.evaluate(()=>{PRF.create('Crypto');LISTS.find(l=>l.id==='fav').items.push('PEPEUSD');store.set('lists',LISTS)});
 await p.evaluate(()=>el('gear').click());await p.click('[data-sec=bk]');const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#bdl')]);const file=await dl.path();
 const cfg=JSON.parse(fs.readFileSync(file,'utf8'));ok('export : clé et relais seulement dans « secrets » (pas dans les données ni les profils)',cfg.secrets&&cfg.secrets.tdkey==='CLE-SECRETE-123'&&!JSON.stringify({d:cfg.data,p:cfg.profiles}).includes('CLE-SECRETE-123')&&!JSON.stringify({d:cfg.data,p:cfg.profiles}).includes('relais.test'));
 const q=await open({time:null});await q.evaluate(()=>el('gear').click());await q.setInputFiles('#bin',file);await q.waitForTimeout(1500);
 const r=await q.evaluate(()=>({fav:LISTS.find(l=>l.id==='fav').items.includes('PEPEUSD'),prof:PRF.get().cur,n:Object.keys(PRF.get().all).length}));
 ok('import : listes et profils restaurés',r.fav&&r.prof==='Crypto'&&r.n===2,JSON.stringify(r));
 ok('F : aucune erreur',!p.errs.length&&!q.errs.length,[...p.errs,...q.errs].slice(0,3).join('|'));await p.context().close();await q.context().close()}

// ---------- G. Week-end : marchés fermés, pas d'appel inutile ----------
{const p=await open({key:'k',relay:'https://relais.test',time:'2026-12-19T15:00:00Z',o:{counter:{}}});
 const st=[];for(const s of ['AAPL','MC','US500','ESF','EURUSD']){const r=await show(p,s,86400);st.push(s+':'+r.st)}
 ok('week-end : chaque marché affiché « fermé » sauf crypto',st.every(x=>/fermé|closed/i.test(x)),st.join(' | '));
 ok('G : aucune erreur',!p.errs.length,p.errs.slice(0,3).join('|'));await p.context().close()}

await b.close();console.log('TOTAL',R.filter(r=>r[0]==='PASS').length,'/',R.length)})();
