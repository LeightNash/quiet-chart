const {mock}=require('./mock-binance');
/* Test automatique (Playwright). Lancer depuis le dossier du projet : node tests/multi.test.js
   Prérequis une fois : npm install, puis npx playwright install chromium */
const path=require('path'),os=require('os');
const URL=require('url').pathToFileURL(path.resolve(__dirname,'../index.html')).href;
const LWC=[path.resolve(__dirname,'../node_modules'),...(process.env.NODE_PATH||'').split(path.delimiter)].filter(Boolean).map(d=>path.join(d,'lightweight-charts/dist/lightweight-charts.standalone.production.js')).find(f=>require('fs').existsSync(f));
if(!LWC){console.log('Faites d’abord : npm install');process.exit(1)}
const SHOTS=path.resolve(__dirname,'captures')+'/';require('fs').mkdirSync(SHOTS,{recursive:true});
const TMP=os.tmpdir();
const {chromium}=require('playwright');const fs=require('fs');
const R=[];const ok=(n,c,x='')=>R.push([c?'PASS':'FAIL',n,x]);
(async()=>{const b=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{});
const mk=async(vp,o={})=>{const p=await b.newPage({viewport:vp,deviceScaleFactor:o.dpr||1.25,permissions:['clipboard-read','clipboard-write'],...o});await mock(p);p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
 await p.route('**/lightweight-charts*',r=>r.fulfill({path:LWC,contentType:'application/javascript'}));
 await p.route('**/fonts.googleapis.com/**',r=>r.abort());await p.goto(URL);await p.waitForTimeout(1200);return p};
const p=await mk({width:1400,height:850});const W=ms=>p.waitForTimeout(ms||150);
const LS=k=>p.evaluate(k=>JSON.parse(localStorage.getItem('gm2-'+k)),k);
const cells=()=>p.$$eval('#grid .cell',e=>e.length);
// dispositions
await p.click('#layb');await W();ok('menu disposition',await p.isVisible('#menu .lay'));await p.keyboard.press('Escape');
for(const l of ['2','2h','4','1','4']){await p.click('#layb');await p.click(`#menu [data-l="${l}"]`);await W(250);ok('disposition '+l,(await cells())==={1:1,2:2,'2h':2,4:4}[l]&&p.errs.length===0,p.errs.join('|'))}
await p.screenshot({path:SHOTS+'m4.png'});
// tailles des cellules cohérentes
const sz=await p.$$eval('#grid .cell',e=>e.map(c=>{const r=c.getBoundingClientRect();return[Math.round(r.width),Math.round(r.height)]}));ok('4 cellules de même taille',new Set(sz.map(String)).size===1,JSON.stringify(sz));
const cv=await p.$$eval('#grid .cell canvas',e=>e.filter(c=>c.width>0).length);ok('graphes secondaires dessinés',cv>8,String(cv));
// changer symbole d'un graphe secondaire
await p.click('.sub[data-i="0"] .ssym');await W();await p.keyboard.type('nvidia');await p.keyboard.press('Enter');await W(300);
ok('symbole secondaire changé',(await p.textContent('.sub[data-i="0"] .ssym'))==='NVDA'&&(await LS('subs'))[0].s==='NVDA');
await p.selectOption('.sub[data-i="1"] .stf','14400');await W(200);ok('unité secondaire changée',(await LS('subs'))[1].tf===14400);
// échange avec le principal
await p.click('.sub[data-i="0"] .sswap');await W(300);ok('échange principal/secondaire',(await p.textContent('#hsymt'))==='NVDA'&&(await p.textContent('.sub[data-i="0"] .ssym'))==='CAC40');
// dessin dans le principal en mode 4 : alignement curseur
const c0=await p.$eval('#cell0',e=>{const r=e.getBoundingClientRect();return{x:r.left,y:r.top,w:r.width,h:r.height}});
const yClick=c0.y+c0.h*0.45,xClick=c0.x+c0.w*0.4;
await p.click('#tools [data-k="grp"]');await p.click('#fly [data-k="hline"]');await p.mouse.click(xClick,yClick);await W(250);
const lab=await p.$$eval('#labs>div',e=>e.filter(d=>d.style.display!=='none').map(d=>{const r=d.getBoundingClientRect();return r.top+r.height/2}));
ok('ligne posée sous le curseur (4 graphes)',lab.some(y=>Math.abs(y-yClick)<3),JSON.stringify(lab)+' vs '+yClick);
// zoom molette sur principal et secondaire
await p.mouse.move(xClick,yClick);for(let i=0;i<8;i++)await p.mouse.wheel(0,-200);await W(200);
const s2=await p.$eval('.sub[data-i="2"]',e=>{const r=e.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2}});
await p.mouse.move(s2.x,s2.y);for(let i=0;i<8;i++)await p.mouse.wheel(0,300);await W(200);
const lab2=await p.$$eval('#labs>div',e=>e.filter(d=>d.style.display!=='none').map(d=>{const r=d.getBoundingClientRect();return r.top+r.height/2}));
ok('zoom sans erreur',p.errs.length===0,p.errs.join('|'));
// déplacer la ligne après zoom (sélection toujours possible)
await p.mouse.move(c0.x+c0.w*0.3,lab2[0]);await p.mouse.down();await p.mouse.move(c0.x+c0.w*0.3,lab2[0]+40,{steps:4});await p.mouse.up();await W(200);
const lab3=await p.$$eval('#labs>div',e=>e.filter(d=>d.style.display!=='none').map(d=>{const r=d.getBoundingClientRect();return r.top+r.height/2}));
ok('ligne déplacée après zoom',Math.abs(lab3[0]-(lab2[0]+40))<4,lab2[0]+' -> '+lab3[0]);
// redimensionnement fenêtre
await p.setViewportSize({width:1000,height:700});await W(400);await p.setViewportSize({width:1400,height:850});await W(400);ok('redimensionnement',p.errs.length===0,p.errs.join('|'));
// thème, langue, réglages appliqués aux secondaires
await p.click('#mode');await W(200);await p.screenshot({path:SHOTS+'m4-clair.png'});await p.click('#mode');
await p.click('#lang');await W(200);ok('langue avec 4 graphes',(await p.getAttribute('.sub .sswap','title'))==='Make main chart');await p.click('#lang');
// ticks pendant 3 s
await p.waitForTimeout(3000);ok('direct sur 4 graphes',p.errs.length===0,p.errs.join('|'));
// fuseau horaire
const before=await p.textContent('#clock');await p.click('#gear');await p.selectOption('#stz','America/New_York');await W(200);await p.click('#ssave');await W(1100);
const after=await p.textContent('#clock');ok('fuseau New York',after.includes('New York')&&after.slice(0,2)!==before.slice(0,2),before+' / '+after);
await p.click('#gear');await p.selectOption('#stz','local');await p.click('#ssave');
// sauvegarde : copie et import
await p.click('#gear');await p.click('[data-sec=bk]');ok('sauvegarde : seulement Exporter et Importer',!(await p.$('#bcp'))&&!(await p.$('#btx'))&&(await p.textContent('#bdl'))==='Exporter ma configuration'&&(await p.textContent('#bim'))==='Importer une configuration');
const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#bdl')]);const txt=fs.readFileSync(await dl.path(),'utf8');
ok('export de la configuration (fichier)',dl.suggestedFilename()==='quiet-chart-config.json'&&JSON.parse(txt).app==='graphes',dl.suggestedFilename());
const cfg=JSON.parse(txt);
ok('config contient listes, dessins, disposition',cfg.data.lists&&cfg.data.draw&&cfg.data.lay==='4');
// import TradingView .txt
fs.writeFileSync(TMP+'/Ma liste TV.txt','###INDICES,TVC:CAC40,SP:SPX,###ACTIONS,NASDAQ:AAPL,NASDAQ:MSFT,EURONEXT:MC,NYSE:XYZ,BINANCE:BTCUSDT');
await p.setInputFiles('#bin',TMP+'/Ma liste TV.txt');await W(300);
let L=await LS('lists');const tv=L.find(l=>l.name==='Ma liste TV');ok('import liste TradingView',tv&&tv.items.join()==='CAC40,US500,AAPL,MSFT,MC,BTCUSD',tv&&tv.items.join());
ok('symboles inconnus signalés',(await p.textContent('#bst')).includes('XYZ'));
// import config dans un nouveau navigateur vierge
await p.click('#scancel');
fs.writeFileSync(TMP+'/cfg.json',JSON.stringify(cfg));
const ctx2=await b.newContext({viewport:{width:1300,height:800}});await mock(ctx2);const q=await ctx2.newPage();q.errs=[];q.on('pageerror',e=>q.errs.push(e.message));
await q.route('**/lightweight-charts*',r=>r.fulfill({path:LWC,contentType:'application/javascript'}));
await q.route('**/fonts.googleapis.com/**',r=>r.abort());
await q.goto(URL);await q.waitForTimeout(1200);
await q.click('#gear');await q.setInputFiles('#bin',TMP+'/cfg.json');await q.waitForTimeout(1800);
ok('import config : disposition restaurée',(await q.$$eval('#grid .cell',e=>e.length))===4);
ok('import config : symbole restauré',(await q.textContent('#hsymt'))==='NVDA');
ok('import config sans erreur',q.errs.length===0,q.errs.join('|'));
// retour à 1 graphe, rechargement
await p.click('#layb');await p.click('#menu [data-l="2"]');await W(200);await p.reload();await p.waitForTimeout(1200);
ok('disposition conservée',(await cells())===2);ok('rechargement sans erreur',p.errs.length===0,p.errs.join('|'));
// mobile
const m=await mk({width:375,height:780},{isMobile:true,hasTouch:true,dpr:2});
ok('mobile : bouton ⋯ visible',await m.isVisible('#hmore'));ok('mobile : boutons secondaires cachés',!(await m.isVisible('#gear')));
await m.tap('#hmore');await m.waitForTimeout(200);ok('mobile : menu ⋯',await m.isVisible('#menu [data-c="gear"]'));
await m.tap('#menu [data-c="gear"]');await m.waitForTimeout(200);ok('mobile : réglages ouverts depuis ⋯',await m.isVisible('#settings'));
const ov=await m.evaluate(()=>document.documentElement.scrollWidth-innerWidth);ok('mobile sans débordement',ov<=1,String(ov));
await m.screenshot({path:SHOTS+'m-mobile.png'});ok('mobile sans erreur',m.errs.length===0,m.errs.join('|'));
console.log(R.filter(r=>r[0]!=='PASS'||process.env.ALL).map(r=>r.join(' | ')).join('\n'));console.log('TOTAL',R.filter(r=>r[0]==='PASS').length,'/',R.length);
await b.close()})().catch(e=>{console.log(R.map(r=>r.join(' | ')).join('\n'));console.log('CRASH',e.message.split('\n').slice(0,5).join('\n'));process.exit(0)});
