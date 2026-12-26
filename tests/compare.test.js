const {mock}=require('./mock-binance');
/* Test automatique (Playwright). Lancer depuis le dossier du projet : node tests/compare.test.js
   Prérequis une fois : npm install, puis npx playwright install chromium */
const path=require('path'),os=require('os');
const URL=require('url').pathToFileURL(path.resolve(__dirname,'../index.html')).href;
const LWC=[path.resolve(__dirname,'../node_modules'),...(process.env.NODE_PATH||'').split(path.delimiter)].filter(Boolean).map(d=>path.join(d,'lightweight-charts/dist/lightweight-charts.standalone.production.js')).find(f=>require('fs').existsSync(f));
if(!LWC){console.log('Faites d’abord : npm install');process.exit(1)}
const SHOTS=path.resolve(__dirname,'captures')+'/';require('fs').mkdirSync(SHOTS,{recursive:true});
const TMP=os.tmpdir();
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{});const p=await b.newPage({viewport:{width:1400,height:850},deviceScaleFactor:1.25});await mock(p);
const errs=[];p.on('pageerror',e=>errs.push(e.message));const R=[];const ok=(n,c,x='')=>R.push([c?'PASS':'FAIL',n,x]);
await p.route('**/lightweight-charts*',r=>r.fulfill({path:LWC,contentType:'application/javascript'}));
await p.route('**/fonts.googleapis.com/**',r=>r.abort());
await p.goto(URL);await p.waitForTimeout(1200);
ok('bandeau caché en 1 graphe',!(await p.isVisible('#mh')));await p.click('#cmp');await p.waitForTimeout(100);await p.keyboard.type('s&p');await p.keyboard.press('Enter');await p.waitForTimeout(300);
await p.click('#cmp');await p.waitForTimeout(100);await p.keyboard.type('bitcoin');await p.keyboard.press('Enter');await p.waitForTimeout(300);
ok('2 comparaisons dans la légende',(await p.$$('.leg [data-cx]')).length===2);
await p.screenshot({path:SHOTS+'cmp.png'});
await p.click('#tools [data-k="grp"]');await p.click('#fly [data-k="hline"]');await p.mouse.click(500,400);await p.waitForTimeout(600);
const lab=await p.$$eval('#labs>div',e=>e.filter(d=>d.style.display!=='none').map(d=>{const r=d.getBoundingClientRect();return r.top+r.height/2}));
const yl=await p.evaluate(()=>{const d=D[D.length-1];return el('wrap').getBoundingClientRect().top+p2y(d.pts[0].p)});
ok('dessin aligné en mode comparaison (étiquette au prix de la ligne)',lab.some(y=>Math.abs(y-yl)<3),JSON.stringify(lab)+' '+yl);
await p.click('.leg [data-cx="BTCUSD"]');await p.waitForTimeout(200);ok('retrait comparaison',(await p.$$('.leg [data-cx]')).length===1);
await p.waitForTimeout(2500);ok('direct avec comparaison',errs.length===0,errs.join('|'));
await p.click('#layb');await p.click('#menu [data-l="2"]');await p.waitForTimeout(300);
ok('bandeau principal visible',await p.isVisible('#mh'));
await p.selectOption('#mht','14400');await p.waitForTimeout(300);ok('unité via bandeau = unité en haut',(await p.getAttribute('#tf .on','data-s'))==='14400');
await p.click('#tf [data-s="86400"]');await p.waitForTimeout(300);ok('unité en haut = bandeau',(await p.inputValue('#mht'))==='86400');
await p.click('#mhs');await p.waitForTimeout(100);await p.keyboard.type('apple');await p.keyboard.press('Enter');await p.waitForTimeout(300);ok('symbole via bandeau',(await p.textContent('#hsymt'))==='AAPL');
await p.screenshot({path:SHOTS+'strip.png'});
await p.click('#gear');await p.waitForTimeout(200);
const of=[];for(const k of ['disp','scale','data','alerts','bk','keys']){await p.click(`[data-sec=${k}]`);of.push(...await p.$$eval('#settings .stx,#settings .inp,#settings select,#settings button',e=>e.filter(x=>x.offsetParent&&x.scrollWidth>x.clientWidth+1).map(x=>x.id||x.textContent.slice(0,25))))}await p.click('[data-sec=disp]');ok('réglages sans débordement',of.length===0,JSON.stringify(of));
await p.screenshot({path:SHOTS+'settings.png'});
ok('sans erreur',errs.length===0,errs.join('|'));console.log(R.map(r=>r.join(' | ')).join('\n'));await b.close()})();
