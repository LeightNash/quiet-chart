const {mock}=require('./mock-binance');
/* Consommation de crédits Twelve Data en temps accéléré (horloge simulée).
   Lancer : node tests/budget.test.js  (environ 2 à 4 minutes) */
const path=require('path');
const URL=require('url').pathToFileURL(path.resolve(__dirname,'../index.html')).href;
const LWC=[path.resolve(__dirname,'../node_modules'),...(process.env.NODE_PATH||'').split(path.delimiter)].filter(Boolean).map(d=>path.join(d,'lightweight-charts/dist/lightweight-charts.standalone.production.js')).find(f=>require('fs').existsSync(f));
if(!LWC){console.log('Faites d’abord : npm install');process.exit(1)}
const {chromium}=require('playwright');
const R=[];const ok=(n,c,x='')=>{R.push([c?'PASS':'FAIL',n,x]);console.log((c?'PASS':'FAIL')+' | '+n+' | '+x)};
const TUE_OPEN='2026-12-15T14:31:00Z';   // mardi, 9h31 à New York
const SAT='2026-12-19T15:00:00Z';        // samedi
(async()=>{const b=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{});
// Ouvre Quiet Chart avec une horloge simulée et un journal des crédits Twelve Data dépensés
const open=async(ctx,{time,mode='auto',sym='AAPL',tf='86400'})=>{const p=await ctx.newPage({viewport:{width:1300,height:800}});p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
  await p.clock.install({time:new Date(time)});await mock(p,{nolimit:true});
  await p.route('**/lightweight-charts*',r=>r.fulfill({path:LWC,contentType:'application/javascript'}));await p.route('**/fonts.googleapis.com/**',r=>r.abort());
  await p.addInitScript(([m,s,t])=>{try{if(!localStorage.getItem('qc-tdkey')){localStorage.setItem('qc-tdkey','k');localStorage.setItem('gm2-rf',JSON.stringify({mode:m}));localStorage.setItem('gm2-sym',JSON.stringify(s));localStorage.setItem('gm2-tf',t)}}catch(e){}
    // l'animation du direct simulé (chaque seconde) est inutile ici : une fois par minute suffit, c'est beaucoup plus rapide
    const si=window.setInterval;window.setInterval=(f,ms,...a)=>si(f,ms<=1000?60000:ms,...a);
    const st=window.setTimeout;window.requestAnimationFrame=cb=>st(()=>cb(performance.now()),30000);window.cancelAnimationFrame=id=>clearTimeout(id);
    window.__td=[];window.__hid=false;Object.defineProperty(document,'hidden',{get:()=>window.__hid});
    const f=window.fetch;window.fetch=(u,...a)=>{const x=String(u);if(x.includes('twelvedata')){const s=new URL(x).searchParams.get('symbol')||'';window.__td.push({t:Date.now(),w:s.split(',').length,ep:x.includes('quote')?'q':'h'})}return f(u,...a)}},[mode,sym,tf]);
  await p.goto(URL);await p.waitForTimeout(800);return p};
// Avance de n minutes simulées, minute par minute
const run=async(p,min)=>{for(let i=0;i<min;i++){await p.clock.runFor(60000);await p.waitForTimeout(8)}};
const log=p=>p.evaluate(()=>window.__td);
const perMinMax=l=>{const m={};l.forEach(x=>{const k=Math.floor(x.t/60000);m[k]=(m[k]||0)+x.w});return Math.max(0,...Object.values(m))};
const sum=(l,from,to)=>l.filter(x=>x.t>=from&&x.t<to).reduce((a,x)=>a+x.w,0);
const t0=Date.parse(TUE_OPEN),H=3600000;

// 1. Chaque profil : consommation mesurée sur la 2e heure (régime normal), comparée à la théorie
for(const [mode,c,l] of [['eco',15,30],['bal',5,15],['act',1,15],['rt',1,5]]){
  const ctx=await b.newContext();const p=await open(ctx,{time:TUE_OPEN,mode});await run(p,120);
  const L=await log(p),h2=sum(L,t0+H,t0+2*H),nT=await p.evaluate(()=>TD.tracked().length),th=60/c+Math.min(240,nT*60/l);  // listes : 4 symboles par minute au plus
  ok(`profil ${mode} : ${h2} crédits/h mesurés, ${Math.round(th)} prévus`,Math.abs(h2-th)<=Math.max(4,th*.12),JSON.stringify({h2,th,start:sum(L,t0,t0+5*60000)}));
  ok(`profil ${mode} : jamais plus de 7 crédits par minute`,perMinMax(L)<=7,perMinMax(L));
  ok(`profil ${mode} : aucune erreur`,!p.errs.length,p.errs.join('|'));await ctx.close()}

// 2. Journée complète en automatique, page ouverte 10 h (séance US puis soirée forex) : sous les 790
{const ctx=await b.newContext();const p=await open(ctx,{time:TUE_OPEN});await run(p,600);const L=await log(p);
 const tot=sum(L,0,Infinity),hrs=[...Array(10)].map((_,i)=>sum(L,t0+i*H,t0+(i+1)*H)),pl=await p.evaluate(()=>TD.plan().p);
 ok(`auto 10 h : ${tot} crédits sur la journée (max 790)`,tot<=790,JSON.stringify(hrs));
 ok('auto 10 h : jamais plus de 7 crédits par minute',perMinMax(L)<=7,perMinMax(L));
 ok('auto 10 h : les données restent réelles jusqu’au bout',await p.evaluate(()=>cur.real&&!cur.fail),await p.textContent('#stat'));
 ok('auto : jamais plus d’environ 100 crédits par heure (budget réparti)',Math.max(...hrs)<=105,JSON.stringify(hrs));
 await ctx.close()}

// 3. Page ouverte 24 h en automatique : le quota du jour tient
{const ctx=await b.newContext();const p=await open(ctx,{time:'2026-12-15T00:05:00Z'});await run(p,23*60+50);const L=await log(p);const tot=sum(L,0,Infinity);
 ok(`auto 24 h : ${tot} crédits (max 790)`,tot<=790,tot);
 ok('auto 24 h : jamais « quota du jour atteint »',await p.evaluate(()=>cur.fail!=='quota'),await p.textContent('#stat'));await ctx.close()}

// 4. Week-end : après le premier chargement, plus rien
{const ctx=await b.newContext();const p=await open(ctx,{time:SAT});await run(p,25);const a=sum(await log(p),0,Infinity);await run(p,120);const L=await log(p);
 ok(`week-end : ${a} crédits au démarrage puis 0 en 2 h`,sum(L,0,Infinity)===a,JSON.stringify({start:a,end:sum(L,0,Infinity)}));
 ok('week-end : pastille « marché fermé »',/fermé/.test(await p.textContent('#stat')),await p.textContent('#stat'));await ctx.close()}

// 5. Onglet caché : 0 crédit pendant qu'il est caché
{const ctx=await b.newContext();const p=await open(ctx,{time:TUE_OPEN,mode:'act'});await run(p,10);await p.evaluate(()=>{window.__hid=true});const a=sum(await log(p),0,Infinity);await run(p,60);
 ok('onglet caché 1 h : 0 crédit',sum(await log(p),0,Infinity)===a,sum(await log(p),0,Infinity)-a);
 await p.evaluate(()=>{window.__hid=false});await run(p,3);ok('retour sur l’onglet : reprend',sum(await log(p),0,Infinity)>a);await ctx.close()}

// 6. Rechargement de la page : les prix des listes ne sont pas redemandés
{const ctx=await b.newContext();let p=await open(ctx,{time:TUE_OPEN,mode:'bal'});await run(p,16);const first=sum(await log(p),0,Infinity);await p.close();
 p=await open(ctx,{time:new Date(t0+17*60000).toISOString(),mode:'bal'});await run(p,1);const L=await log(p);
 ok(`rechargement : ${sum(L,0,Infinity)} crédit(s) au lieu de ${first}`,sum(L,0,Infinity)<=first/10,JSON.stringify(L));
 ok('rechargement : prix des listes affichés tout de suite',await p.evaluate(()=>Math.abs(U.MSFT.live-240)<.01));await ctx.close()}

// 7. Changer de symbole et revenir : l'historique n'est pas redemandé
{const ctx=await b.newContext();const p=await open(ctx,{time:TUE_OPEN,mode:'bal'});await run(p,1);const a=(await log(p)).filter(x=>x.ep==='h').length;
 await p.evaluate(()=>{cur=U.MSFT;load(true)});await run(p,1);await p.evaluate(()=>{cur=U.AAPL;load(true)});await run(p,1);const h=(await log(p)).filter(x=>x.ep==='h').length-a;
 ok(`aller-retour AAPL → MSFT → AAPL : ${h} historique(s) demandé(s)`,h===1,h);await ctx.close()}

await b.close();console.log('TOTAL',R.filter(r=>r[0]==='PASS').length,'/',R.length)})();
