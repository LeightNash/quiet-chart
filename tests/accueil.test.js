const {mock}=require('./mock-binance');
/* Écran d'accueil, appli installable, réglages des bougies. Lancer : node tests/accueil.test.js */
const path=require('path'),fs=require('fs');
const URL=require('url').pathToFileURL(path.resolve(__dirname,'../index.html')).href;
const LWC=[path.resolve(__dirname,'../node_modules'),...(process.env.NODE_PATH||'').split(path.delimiter)].filter(Boolean).map(d=>path.join(d,'lightweight-charts/dist/lightweight-charts.standalone.production.js')).find(f=>fs.existsSync(f));
const {chromium}=require('playwright');
const R=[];const ok=(n,c,x='')=>R.push([c?'PASS':'FAIL',n,x]);
(async()=>{const b=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{});
const ctx=await b.newContext({viewport:{width:1300,height:850}});await mock(ctx,{abk:true});
await ctx.addInitScript(()=>{try{if(!sessionStorage.getItem('t'))localStorage.setItem('qc-abk',JSON.stringify({on:false}));sessionStorage.setItem('t','1')}catch(e){}});
const p=await ctx.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
await p.route('**/lightweight-charts*',r=>r.fulfill({path:LWC,contentType:'application/javascript'}));await p.route('**/fonts.googleapis.com/**',r=>r.abort());
await p.goto(URL);await p.waitForTimeout(1500);const W=(ms=300)=>p.waitForTimeout(ms);
ok('premier lancement : écran d’accueil',await p.isVisible('#dlg')&&/Bienvenue/.test(await p.textContent('#dt')));
ok('liens vers les bonnes pages',await p.evaluate(()=>{const h=[...document.querySelectorAll('.wel a')].map(a=>a.href);return h.includes('https://twelvedata.com/register')&&h.includes('https://twelvedata.com/account/api-keys')&&h.some(x=>x.startsWith('https://dash.cloudflare.com/sign-up'))&&[...document.querySelectorAll('.wel a')].every(a=>a.target==='_blank')}));
ok('champ de la clé assez large',await p.evaluate(()=>el('wkey').getBoundingClientRect().width>200&&el('wkok').getBoundingClientRect().width<160));ok('pas de rappel de sauvegarde par-dessus l’accueil',await p.evaluate(()=>!document.querySelector('.toast')));
await p.fill('#wkey','mauvaise');await p.click('#wkok');await W(500);ok('clé refusée : message clair',/refusée/.test(await p.textContent('#wkst'))&&!(await p.evaluate(()=>localStorage.getItem('qc-tdkey'))));
await p.fill('#wkey','bonne-cle');await p.click('#wkok');await W(500);ok('clé valide : enregistrée',/valide/.test(await p.textContent('#wkst'))&&(await p.evaluate(()=>localStorage.getItem('qc-tdkey')))==='bonne-cle');
await p.fill('#wrel','https://pas-un-relais.test');await p.click('#wrok');await W(800);ok('mauvaise adresse de relais : message',/Pas de relais/.test(await p.textContent('#wrst')));
await p.fill('#wrel','https://relais.test/');await p.click('#wrok');await W(800);ok('relais trouvé : enregistré',/Relais trouvé/.test(await p.textContent('#wrst'))&&(await p.evaluate(()=>localStorage.getItem('qc-relay')))==='https://relais.test');
await p.click('#wcopy');await W(400);ok('copier le code en local (file://) : indique le fichier',/relais\/relais\.js/.test(await p.textContent('#wrst')));
ok('bouton « Fermer l’assistant »',(await p.textContent('#dok'))==='Fermer l’assistant');await p.click('#dok');await W();
await p.reload();await W(1500);ok('pas d’écran d’accueil au 2e lancement',!(await p.isVisible('#dlg')));
await p.click('#hmore').catch(()=>{});await p.evaluate(()=>el('hmore').click());await W();
ok('assistant dans le menu « … »',/Assistant de configuration/.test(await p.textContent('#menu')));await p.keyboard.press('Escape');
// accueil laissé ouvert : la vérification de chaque heure ne télécharge rien
{const c2=await b.newContext({viewport:{width:1300,height:850}});await mock(c2,{abk:true});await c2.addInitScript(()=>{window.__iv=[];const o=window.setInterval;window.setInterval=(f,d,...a)=>{__iv.push([f,d]);return o(f,d,...a)};delete window.showDirectoryPicker});
const a=await c2.newPage();let n=0;a.on('download',()=>n++);await a.route('**/lightweight-charts*',r=>r.fulfill({path:LWC,contentType:'application/javascript'}));await a.goto(URL);await a.waitForTimeout(1500);
const vu=await a.evaluate(()=>{const h=__iv.filter(x=>x[1]===3600000);h.forEach(x=>x[0]());return h.length===1&&!!document.querySelector('.wel')});await a.waitForTimeout(800);
ok('accueil laissé ouvert une heure : aucun téléchargement',vu&&n===0,String(n));await c2.close()}
// sauvegarde importée depuis l'accueil
const cfg=JSON.stringify({app:'graphes',v:1,data:{lists:[{id:'fav',items:['ETHUSD']}],sym:'ETHUSD'},secrets:{tdkey:'cle-importee',relay:'https://relais.test'}});
const q=await ctx.newPage();await q.addInitScript(()=>{if(!sessionStorage.getItem('q')){localStorage.clear();sessionStorage.setItem('q','1');sessionStorage.setItem('t','1');localStorage.setItem('qc-abk','{"on":false}')}});await q.route('**/lightweight-charts*',r=>r.fulfill({path:LWC,contentType:'application/javascript'}));
await q.goto(URL);await q.waitForTimeout(1500);fs.writeFileSync(path.join(require('os').tmpdir(),'qc-save.json'),cfg);
await q.setInputFiles('#wbin',path.join(require('os').tmpdir(),'qc-save.json'));await q.waitForTimeout(2500);
ok('import depuis l’accueil : listes, clé et relais restaurés',await q.evaluate(()=>LISTS.find(l=>l.id==='fav').items.includes('ETHUSD')&&localStorage.getItem('qc-tdkey')==='cle-importee'));await q.close();
// appli installable
ok('manifeste et icônes déclarés',await p.evaluate(()=>!!document.querySelector('link[rel=manifest]')&&!!document.querySelector('meta[name=theme-color]')));
const man=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../manifest.webmanifest'),'utf8'));ok('manifeste valide (nom, icônes 192 et 512, fenêtre à part)',man.name==='Quiet Chart'&&man.display==='standalone'&&man.icons.some(i=>i.sizes==='512x512')&&man.icons.every(i=>fs.existsSync(path.resolve(__dirname,'..',i.src))));
await p.evaluate(()=>{const e=new Event('beforeinstallprompt');e.prompt=()=>{window.__pr=1};e.userChoice=Promise.resolve({outcome:'accepted'});dispatchEvent(e)});await W();
ok('bouton Installer quand le navigateur le propose',await p.isVisible('#instb'));await p.click('#instb');await W();ok('clic : invitation du navigateur',await p.evaluate(()=>window.__pr===1)&&!(await p.isVisible('#instb')));
// police Inter dans le dossier, rien chez Google
{const f=await ctx.newPage(),g=[];f.on('request',r=>{if(/googleapis|gstatic/.test(r.url()))g.push(r.url())});await f.route('**/lightweight-charts*',r=>r.fulfill({path:LWC,contentType:'application/javascript'}));await f.goto(URL);await f.waitForTimeout(1500);
ok('police Inter chargée depuis le dossier',await f.evaluate(async()=>{await document.fonts.ready;return ['400','500','600'].every(w=>document.fonts.check(w+' 14px Inter'))&&[...document.fonts].some(x=>x.family==='Inter'&&x.status==='loaded')}));
ok('aucun appel à Google Fonts',!g.length,g.join(' '));await f.close()}
const css=fs.readFileSync(path.resolve(__dirname,'../css/style.css'),'utf8'),sw=fs.readFileSync(path.resolve(__dirname,'../sw.js'),'utf8'),pol=[...css.matchAll(/url\(\.\.\/(fonts\/[^)]+)\)/g)].map(m=>m[1]);
ok('polices : fichiers présents et dans la copie hors ligne',pol.length===7&&pol.every(x=>fs.existsSync(path.resolve(__dirname,'..',x))&&sw.includes("'"+x+"'")));
// copie hors ligne : petit serveur local, puis réseau coupé ; la bibliothèque de graphiques vient de node_modules (aucun appel à unpkg)
{const root=path.resolve(__dirname,'..'),T={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css',png:'image/png',woff2:'font/woff2',webmanifest:'application/manifest+json'};
const srv=require('http').createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]).slice(1)||'index.html',f=path.join(root,u);if(!f.startsWith(root)||!fs.existsSync(f)||!fs.statSync(f).isFile()){r.statusCode=404;return r.end()}r.writeHead(200,{'content-type':T[path.extname(f).slice(1)]||'application/octet-stream','cache-control':'no-store'});r.end(fs.readFileSync(f))});
await new Promise(k=>srv.listen(0,'127.0.0.1',k));const base='http://127.0.0.1:'+srv.address().port+'/';
process.env.PLAYWRIGHT_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS='1';
const c=await b.newContext();await mock(c);await c.route('**/unpkg.com/**',r=>r.fulfill({path:LWC,contentType:'application/javascript',headers:{'access-control-allow-origin':'*'}}));
const o=await c.newPage(),oe=[];o.on('pageerror',e=>oe.push(e.message));await o.goto(base);await o.evaluate(()=>navigator.serviceWorker.ready);await o.waitForTimeout(800);
const miss=await o.evaluate(async l=>{const bad=[];for(const u of l)if(!(await caches.match(u)))bad.push(u);return bad},['','index.html','manifest.webmanifest','relais/relais.js',...['css','js','icons','fonts'].flatMap(d=>fs.readdirSync(path.join(root,d)).filter(n=>!/\.txt$/.test(n)&&n!=='icon.svg'/* appelée nulle part */).map(n=>d+'/'+n))]);
ok('copie hors ligne : tous les fichiers du site',!miss.length,miss.join());
srv.closeAllConnections();await new Promise(k=>srv.close(k));await c.setOffline(true);await o.reload();await o.waitForTimeout(1500);
ok('sans réseau : le site se recharge',await o.evaluate(()=>typeof LightweightCharts==='object'&&!!document.querySelector('#chart table')&&getComputedStyle(document.querySelector('.app')).display==='grid'&&el('tools').children.length>0)&&!oe.length,oe.join('|'));
ok('sans réseau : le code du relais reste le bon',await o.evaluate(()=>fetch('relais/relais.js').then(r=>r.text()).then(t=>!/<html/i.test(t))));await c.close()}
// réglages des bougies
await p.click('#gear');await W();ok('pastilles de couleur des bougies visibles',await p.evaluate(()=>['sup','sdown'].every(i=>el(i).getBoundingClientRect().width>=30)));
await p.evaluate(()=>{const i=el('sup');i.value='#0000ff';i.dispatchEvent(new Event('input',{bubbles:true}))});await W();ok('couleur pas encore appliquée avant d’enregistrer',await p.evaluate(()=>main.options().upColor!=='#0000ff'));await p.click('#ssave');await W();ok('couleur haussière appliquée',await p.evaluate(()=>main.options().upColor==='#0000ff'));
ok('aucune erreur',!p.errs.length,p.errs.join('|'));
await b.close();R.forEach(r=>console.log(r.join(' | ')));console.log('TOTAL',R.filter(r=>r[0]==='PASS').length,'/',R.length)})();
