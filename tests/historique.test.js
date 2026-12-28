const {mock}=require('./mock-binance');
/* Profondeur d'historique, coupures du direct, export des champs affichés. Lancer : node tests/historique.test.js */
const path=require('path'),fs=require('fs');
const URL=require('url').pathToFileURL(path.resolve(__dirname,'../index.html')).href;
const LWC=[path.resolve(__dirname,'../node_modules'),...(process.env.NODE_PATH||'').split(path.delimiter)].filter(Boolean).map(d=>path.join(d,'lightweight-charts/dist/lightweight-charts.standalone.production.js')).find(f=>fs.existsSync(f));
if(!LWC){console.log('Faites d’abord : npm install');process.exit(1)}
const {chromium}=require('playwright');
const R=[];const ok=(n,c,x='')=>{R.push([c?'PASS':'FAIL',n,x]);console.log((c?'PASS':'FAIL')+' | '+n+' | '+x)};
(async()=>{const b=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{});
const open=async({sym='BTCUSD',tf=3600,o={},ls={},time}={})=>{const p=await b.newPage({viewport:{width:1300,height:800},acceptDownloads:true});p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
  if(time)await p.clock.install({time:new Date(time)});await mock(p,o);
  await p.route('**/lightweight-charts*',r=>r.fulfill({path:LWC,contentType:'application/javascript'}));
  await p.addInitScript(([s,t,l])=>{try{if(sessionStorage.getItem('init'))return;sessionStorage.setItem('init','1');localStorage.setItem('gm2-sym',JSON.stringify(s));localStorage.setItem('gm2-tf',t);Object.entries(l).forEach(([k,v])=>localStorage.setItem(k,v))}catch(e){}},[sym,tf,ls]);
  await p.goto(URL);await p.waitForTimeout(1200);return p};
const W=(p,ms)=>p.waitForTimeout(ms);
const n=p=>p.evaluate(()=>data.length);
// pas de trou ni de doublon entre deux bougies voisines
const clean=p=>p.evaluate(()=>data.every((x,i)=>!i||x.time-data[i-1].time===tf));
const toLeft=p=>p.evaluate(()=>chart.timeScale().setVisibleLogicalRange({from:20,to:170}));
const edges=p=>p.evaluate(()=>{const r=chart.timeScale().getVisibleLogicalRange();return [iTime(r.from),iTime(r.to)].map(Math.round).join()});
const until=(p,f,a)=>p.waitForFunction(f,a,{timeout:15000}).then(()=>true,()=>false);

// ---- défilement vers la gauche
let calls=[],mode='';
const hook=async q=>{if(!q.endTime)return;calls.push(q);if(mode==='fail')return 'fail';if(mode==='slow')await new Promise(z=>setTimeout(z,1500))};
let p=await open({o:{bnHook:hook}});
ok('au départ : 500 bougies, rien de plus demandé',await n(p)===500&&!calls.length,await n(p));
await p.evaluate(()=>{IND.ma[0].on=true;IND.rsi.on=true;IND.nday.on=true;buildInd();addCmp('ETHUSD');D=[{type:'trend',pts:[{t:data[100].time,p:data[100].close},{t:data[140].time,p:data[140].close}],c:'#2962ff'}];snap();addAlert(data[120].close)});
await W(p,800);await p.evaluate(()=>chart.timeScale().setVisibleLogicalRange({from:120,to:270}));await W(p,300);
const snap0=()=>p.evaluate(()=>({first:data[0].time,x:Math.round(t2x(D[0].pts[0].t)),t:D[0].pts[0].t,al:ALS[0].v,nd:ndays().length}));
const before=await snap0();await p.evaluate(()=>chart.timeScale().setVisibleLogicalRange({from:110,to:260}));
await W(p,200);ok('loin de la 1re bougie : pas de chargement',!calls.length);
mode='slow';await p.evaluate(()=>chart.timeScale().setVisibleLogicalRange({from:60,to:210}));await W(p,300);
const at=await edges(p),x0=await p.evaluate(()=>Math.round(t2x(D[0].pts[0].t)));
await p.evaluate(()=>{chart.timeScale().setVisibleLogicalRange({from:59,to:209});chart.timeScale().setVisibleLogicalRange({from:60,to:210})});await W(p,300);
ok('une seule demande à la fois',calls.length===1,calls.length);
ok('la suite plus ancienne arrive sans bouton',await until(p,()=>data.length===1500),await n(p));mode='';await W(p,600);
ok('aucun trou ni doublon',await clean(p));
ok('les mêmes bougies restent à l’écran',(await edges(p))===at,at+' / '+await edges(p));
const after=await snap0();
ok('plus ancien qu’avant',after.first===before.first-1000*3600,before.first-after.first);
ok('dessin : même prix, même date, même place à l’écran',after.t===before.t&&Math.abs(after.x-x0)<=1,x0+' / '+after.x);
ok('alerte inchangée',after.al===before.al);
ok('indicateurs recalculés sur toutes les bougies',await p.evaluate(()=>{const s=indS.find(q=>q._k==='ma0'),r=indS.find(q=>q._k===undefined&&q.data().length===data.length-IND.rsi.p);return s.data().length===data.length-IND.ma[0].p+1&&Math.abs(s.data()[0].value-maOf(IND.ma[0].p)[0].value)<1e-6&&!!r}));
ok('nouvelle séance : plus de séparations',after.nd>before.nd+30,before.nd+' / '+after.nd);
ok('comparaison : remonte aussi loin que le graphe, pas plus',await until(p,()=>cmpS[0].d[0].time<=data[0].time&&cmpS[0].se.data()[0].time===data[0].time),await p.evaluate(()=>[cmpS[0].d[0].time,cmpS[0].se.data()[0].time,data[0].time].join()));
ok('le direct continue après le chargement',await until(p,()=>Math.abs(data[data.length-1].close-52345.67)<.01)&&await clean(p));
// échec puis nouvel essai
calls=[];mode='fail';const n1=await n(p);await p.evaluate(()=>chart.timeScale().setVisibleLogicalRange({from:30,to:180}));await W(p,800);
ok('échec : rien ne change, une seule demande',await n(p)===n1&&calls.filter(c=>c.symbol==='BTCUSDT').length===1&&await clean(p)&&await p.evaluate(()=>cur.real),calls.length);
mode='';ok('échec : nouvel essai tout seul ensuite',await until(p,k=>data.length===k+1000,n1),await n(p));
ok('aucune erreur (défilement)',!p.errs.length,p.errs.join('|'));
// changement d'actif pendant le chargement
mode='slow';calls=[];await toLeft(p);await W(p,300);ok('chargement en cours',calls.length>=1);
await p.evaluate(()=>{delCmp('ETHUSD');cur=U.ETHUSD;load()});await W(p,3000);mode='';
ok('actif changé pendant le chargement : pas de mélange',await p.evaluate(()=>cur.n==='ETHUSD'&&data.length===500)&&await clean(p),await n(p));
mode='slow';await toLeft(p);await W(p,300);await p.evaluate(()=>setTf(900));await W(p,3000);mode='';
ok('unité changée pendant le chargement : pas de mélange',await n(p)===500&&await clean(p),await n(p));
// glisser à la souris, comme un humain
await p.evaluate(()=>setTf(3600));await W(p,1200);const box=await p.locator('#wrap').boundingBox();
for(let i=0;i<6;i++){await p.mouse.move(box.x+150,box.y+200);await p.mouse.down();await p.mouse.move(box.x+box.width-150,box.y+200,{steps:8});await p.mouse.up();await W(p,200)}
ok('en glissant à la souris : l’historique s’allonge sans trou',await n(p)>500&&await clean(p),await n(p));
ok('aucune erreur (souris)',!p.errs.length,p.errs.join('|'));await p.close();
// fin de l'historique
calls=[];p=await open({tf:43200,o:{bnHook:hook}});
for(let i=0;i<12&&!(await p.evaluate(()=>older&&older.done));i++){await toLeft(p);await W(p,500)}
const last=calls.length,first=await p.evaluate(()=>new Date(data[0].time*1000).toISOString().slice(0,10));
ok('12 h : on remonte jusqu’au début de Binance (2017)',first==='2017-08-17',first);
await toLeft(p);await W(p,600);await p.evaluate(()=>chart.timeScale().setVisibleLogicalRange({from:-50,to:100}));await W(p,600);
ok('fin de l’historique : plus aucune demande',calls.length===last&&await clean(p),calls.length-last);await p.close();
// bougies regroupées (45 min à partir de 15 min)
p=await open({tf:2700});const g0=await n(p);await toLeft(p);ok('45 min : plus ancien chargé',await until(p,k=>data.length>k+200,g0),g0+' / '+await n(p));
ok('45 min : sans trou, et aucune bougie coupée en deux',await clean(p)&&await p.evaluate(()=>data.slice(1,-1).every(x=>Math.abs(x.vol-37.5)<.01)),await p.evaluate(()=>data.slice(1,-1).filter(x=>Math.abs(x.vol-37.5)>=.01).length));
ok('aucune erreur (45 min)',!p.errs.length,p.errs.join('|'));await p.close();
// limite en mémoire
calls=[];p=await open({tf:60,o:{bnHook:hook}});await p.evaluate(()=>{IND.ichi.on=true;IND.ma[0].on=true;IND.ema[0].on=true;IND.rsi.on=true;IND.st.on=true;IND.vol.on=true;IND.vwap.on=true;IND.nday.on=true;buildInd()});
for(let i=0;i<30&&(await n(p))<20000;i++){const k=await n(p);await toLeft(p);await until(p,k=>data.length>k,k)}
await W(p,800);const nl=await n(p);ok('limite : 20 000 bougies (le direct peut en ajouter une par minute)',nl>=20000&&nl<=20002&&await clean(p),nl);
const c1=calls.length;await toLeft(p);await W(p,800);ok('limite atteinte : plus de demande',calls.length===c1,calls.length-c1);
const ms=await p.evaluate(()=>{const a=performance.now();tickInd();legend();return Math.round(performance.now()-a)});
ok('20 000 bougies, tous les indicateurs : mise à jour en moins de 0,5 s',ms<500,ms+' ms');
ok('aucune erreur (limite)',!p.errs.length,p.errs.join('|'));await p.close();

// ---- coupure du direct : les bougies manquées sont rattrapées
const stream={socks:[],quiet:false,at:0};p=await open({tf:60,o:{stream}});
const n2=await n(p);
// comme si les 10 dernières minutes manquaient : la dernière bougie reçue date d'il y a 10 minutes
const cut=()=>p.evaluate(()=>{data.splice(-10);main.setData(mainPts());indS.forEach(s=>s.setData(s._fn()));return data[data.length-1].time*1000});
stream.quiet=true;stream.at=await cut();stream.quiet=false;await W(p,900);stream.quiet=true;
stream.socks.at(-1).close();
ok('coupure : reconnexion et bougies manquées retrouvées, sans trou',await until(p,k=>data.length>=k,n2)&&await clean(p),n2+' / '+await n(p));
const s1=stream.socks.length;await W(p,16000);await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await W(p,800);
ok('page revenue avec un direct muet : reconnexion immédiate',stream.socks.length===s1+1,stream.socks.length-s1);
stream.at=Date.now()-20000*60000;stream.quiet=false;await W(p,900);stream.quiet=true;
await p.evaluate(()=>{window.__old=data});stream.socks.at(-1).close();
ok('coupure trop longue : l’historique est rechargé en entier',await until(p,()=>data!==window.__old&&cur.real&&data.length===500)&&await clean(p),await n(p));
ok('aucune erreur (coupure)',!p.errs.length,p.errs.join('|'));await p.close();
// même chose dans un petit graphe
stream.quiet=true;stream.at=0;p=await open({tf:3600,o:{stream}});
await p.evaluate(()=>{setLay('2');SUBS[0]={s:'ETHUSD',tf:60};loadSub(SUBO[0])});await until(p,()=>SUBO[0].real&&SUBO[0].data.length===500);await W(p,500);
stream.at=Date.now()-20000*60000;stream.quiet=false;await W(p,900);stream.quiet=true;
await p.evaluate(()=>{window.__old=SUBO[0].data;window.__main=data});stream.socks.at(-1).close();
ok('petit graphe : coupure trop longue, l’historique est rechargé en entier',await until(p,()=>SUBO[0].data!==window.__old&&SUBO[0].real&&SUBO[0].data.length>=500)&&await p.evaluate(()=>SUBO[0].data.every((x,i,a)=>!i||x.time-a[i-1].time===60)),await p.evaluate(()=>SUBO[0].data.length));
ok('petit graphe : le grand graphe n’est pas rechargé',await p.evaluate(()=>data===window.__main));
ok('petit graphe : plusieurs coupures de suite, un seul rechargement à la fois',await p.evaluate(async()=>{const H=DATA.history,V=DATA.live;let k=0,lost,end;DATA.live=(a,b,c,l)=>{lost=l;return()=>{}};loadSub(SUBO[0]);
  for(let i=0;i<100&&!lost;i++)await new Promise(z=>setTimeout(z,50));DATA.history=()=>{k++;return new Promise(z=>end=z)};lost();lost();lost();const one=k;end([]);await new Promise(z=>setTimeout(z,50));lost();const two=k;DATA.history=H;DATA.live=V;return one===1&&two===2}));
ok('aucune erreur (petit graphe)',!p.errs.length,p.errs.join('|'));await p.close();
// Twelve Data et Yahoo : après une page cachée, on redemande tout ce qui manque
const spy=async(p,re)=>{const L=[];p.on('request',r=>{if(re.test(r.url()))L.push(r.url())});return L};
const hide=(p,v)=>p.evaluate(v=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>v});document.dispatchEvent(new Event('visibilitychange'))},v);
const T0=Date.now()+((9-new Date().getUTCDay())%7||7)*86400000,TUE=new Date(T0).toISOString().slice(0,10)+'T14:40:00Z';  // un mardi, séance ouverte à New York
p=await open({sym:'AAPL',tf:60,o:{nolimit:true},ls:{'qc-tdkey':'k','gm2-rf':'{"mode":"act"}'},time:TUE});
let L=await spy(p,/time_series/);await p.evaluate(()=>{TD.cache={};load(true)});await W(p,800);
ok('Twelve Data : historique demandé au maximum (5000)',/outputsize=5000/.test(L[0]||''),L[0]);
await hide(p,true);await p.clock.fastForward(2*3600000);L.length=0;await hide(p,false);await W(p,800);
const sz=+((L.find(u=>/outputsize/.test(u))||'').match(/outputsize=(\d+)/)||[])[1];ok('Twelve Data : retour après 2 h, les 120 minutes manquées sont demandées',sz>=120&&sz<=5000,sz);
ok('aucune erreur (Twelve Data)',!p.errs.length,p.errs.join('|'));await p.close();
p=await open({sym:'MC',tf:300,ls:{'qc-relay':'https://relais.test'},time:TUE.replace('14:40','09:40')});
L=await spy(p,/relais\.test\/c/);await p.evaluate(()=>{YH.cache={};load(true)});await W(p,800);
ok('Yahoo 5 min : 1 mois demandé (le maximum)',/r=1mo/.test(L[0]||''),L[0]);
ok('Yahoo : périodes les plus longues par unité',await p.evaluate(()=>[60,300,900,3600,5400,86400,604800,2592000].map(x=>YH.range(x)).join())==='5d,1mo,1mo,2y,1mo,10y,10y,max');
await p.clock.fastForward(61000);await W(p,500);ok('Yahoo : page restée ouverte, seulement la séance du jour',/r=1d/.test(L.at(-1)||''),L.at(-1));
await hide(p,true);await p.clock.fastForward(23*3600000);L.length=0;await hide(p,false);await W(p,800);
ok('Yahoo : retour le lendemain, la fin de la veille est redemandée',L.some(u=>/r=5d/.test(u)),L.join());
await hide(p,true);await p.clock.fastForward(2*86400000);L.length=0;await hide(p,false);await W(p,800);
ok('Yahoo : retour après 2 jours, 5 jours redemandés',L.some(u=>/r=5d/.test(u)),L.join());
ok('aucune erreur (Yahoo)',!p.errs.length,p.errs.join('|'));await p.close();
p=await open({sym:'MC',tf:604800,ls:{'qc-relay':'https://relais.test'},time:TUE.replace('14:40','09:40')});L=await spy(p,/relais\.test\/c/);
// bougies du jour fixées par rapport à ce mardi : la semaine contient lundi et mardi, 1000 chacun
const day0=Date.parse(TUE.slice(0,10)+'T07:00:00Z')/1000,days=k=>Array.from({length:k},(_,i)=>day0-(k-1-i)*86400).filter(t=>new Date(t*1000).getUTCDay()%6);
await p.route('https://relais.test/c**',r=>{const ts=days(/r=5d/.test(r.request().url())?7:60),q=v=>ts.map(()=>v);r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({chart:{result:[{meta:{dataGranularity:'1d'},timestamp:ts,indicators:{quote:[{open:q(370),high:q(372),low:q(369),close:q(371),volume:q(1000)}]}}],error:null}})})});
const vol=()=>p.evaluate(()=>data[data.length-1].vol);await p.evaluate(()=>{YH.cache={};load(true)});await W(p,800);const v0=await vol();
await hide(p,true);await p.clock.fastForward(6*60000);L.length=0;await hide(p,false);await W(p,800);
ok('Yahoo semaine : après une absence, le volume de la semaine ne baisse pas',L.some(u=>/r=5d/.test(u))&&v0===2000&&await vol()===v0,v0+' / '+await vol());await p.close();

// ---- export : ce qui est affiché dans les champs
p=await open({ls:{'qc-tdkey':'ancienne','qc-abk':'{"on":false}'}});
const exp=async()=>{const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#bdl')]);return JSON.parse(fs.readFileSync(await dl.path(),'utf8'))};
await p.click('#gear');await p.click('[data-sec=data]');await p.fill('#stdk','nouvelle');await p.fill('#srelay','https://relais.test');
ok('aide de la clé : elle dit aussi la sauvegarde',/dans vos sauvegardes/.test(await p.textContent('#settings'))&&!/uniquement/.test(await p.textContent('#settings')));
await p.click('[data-sec=bk]');let c=await exp();
ok('export : la clé et le relais tapés, pas encore enregistrés',c.secrets&&c.secrets.tdkey==='nouvelle'&&c.secrets.relay==='https://relais.test',JSON.stringify(c.secrets));
ok('export : rien n’est enregistré pour autant',await p.evaluate(()=>localStorage.getItem('qc-tdkey')==='ancienne'&&!localStorage.getItem('qc-relay')));
ok('sauvegarde automatique : seulement ce qui est enregistré',await p.evaluate(()=>JSON.parse(cfgDump(true)).secrets.tdkey==='ancienne'));
await p.uncheck('#bsec');c=await exp();ok('case décochée : ni clé ni relais',!c.secrets);
await p.setInputFiles('#bin',{name:'liste.txt',mimeType:'text/plain',buffer:Buffer.from('NYSE:XYZ,NASDAQ:AAPL')});await W(p,300);
ok('import : « non reconnus », sans « maquette »',/1 non reconnus\./.test(await p.textContent('#bst'))&&!/maquette/.test(await p.textContent('#bst')),await p.textContent('#bst'));
await p.click('#scancel');await p.click('#lang');await p.click('#gear');await p.click('[data-sec=bk]');
await p.setInputFiles('#bin',{name:'list.txt',mimeType:'text/plain',buffer:Buffer.from('NYSE:XYZ,NASDAQ:AAPL')});await W(p,300);
ok('en anglais : « not recognised », aide de la clé exacte',/1 not recognised\./.test(await p.textContent('#bst'))&&/in your backups/.test(await p.textContent('#settings')),await p.textContent('#bst'));
ok('aucune erreur (export)',!p.errs.length,p.errs.join('|'));
await b.close();console.log('TOTAL',R.filter(r=>r[0]==='PASS').length,'/',R.length)})().catch(e=>{console.log('CRASH',e.message.split('\n').slice(0,4).join(' '));process.exit(1)});
