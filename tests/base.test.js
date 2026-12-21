const {mock}=require('./mock-binance');
/* Test automatique (Playwright). Lancer depuis le dossier du projet : node tests/base.test.js
   Prérequis une fois : npm install, puis npx playwright install chromium */
const path=require('path'),os=require('os');
const URL='file://'+path.resolve(__dirname,'../index.html');
const LWC=[path.resolve(__dirname,'../node_modules'),...(process.env.NODE_PATH||'').split(path.delimiter)].filter(Boolean).map(d=>path.join(d,'lightweight-charts/dist/lightweight-charts.standalone.production.js')).find(f=>require('fs').existsSync(f));
if(!LWC){console.log('Faites d’abord : npm install');process.exit(1)}
const SHOTS=path.resolve(__dirname,'captures')+'/';require('fs').mkdirSync(SHOTS,{recursive:true});
const TMP=os.tmpdir();
const {chromium}=require('playwright');
const R=[];const ok=(n,c,extra='')=>{R.push([c?'PASS':'FAIL',n,extra]);};
(async()=>{
const b=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{});
const ctx=await b.newContext({viewport:{width:1300,height:800},deviceScaleFactor:1.25});
await mock(ctx);const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED|fonts/.test(m.text()))errs.push(m.text())});
await p.route('**/lightweight-charts*',r=>r.fulfill({path:LWC,contentType:'application/javascript'}));
await p.route('**/fonts.googleapis.com/**',r=>r.abort());

await p.goto(URL);await p.waitForTimeout(1200);
const LS=k=>p.evaluate(k=>{try{return JSON.parse(localStorage.getItem('gm2-'+k))}catch(e){return null}},k);
const draws=async()=>((await LS('draw'))||{})[await p.textContent('#hsymt')]||[];
const W=ms=>p.waitForTimeout(ms||150);
const shot=n=>p.screenshot({path:`${SHOTS}${n}.png`});
const sym=()=>p.textContent('#hsymt');

// 1. chargement
ok('chargement sans erreur',errs.length===0,errs.join('|'));
ok('légende affichée',(await p.textContent('#leg')).includes('CAC40'));
// 2. unités de temps
for(const s of ['1800','14400','86400','604800','2592000']){await p.click(`#tf [data-s="${s}"]`);await W(80)}
ok('unités de temps cliquables',(await p.textContent('#leg')).includes('M'));
await p.click('#tf [data-e]');await W();ok('menu + ouvert',await p.isVisible('#menu'));
await p.click('#tf [data-e]');await W();ok('menu + se referme au 2e clic',!(await p.isVisible('#menu')));
await p.click('#tf [data-e]');await W();await p.mouse.click(750,600);await W();ok('menu + se ferme au clic extérieur',!(await p.isVisible('#menu')));
await p.click('#tf [data-e]');await p.fill('#tfnew','45m');await p.press('#tfnew','Enter');await W(300);
ok('unité perso 45m ajoutée',(await p.textContent('#tf')).includes('45m'));
ok('menu fermé après ajout',!(await p.isVisible('#menu')));
await p.click('#tf [data-e]');await p.click('#menu [data-s="2700"]');await p.keyboard.press('Escape');await W();
ok('unité perso retirée',!(await p.textContent('#tf')).includes('45m'));
await p.click('#tf [data-s="86400"]');await W(200);
// 3. type de graphique
for(let i=0;i<3;i++){await p.click('#ctype');await W(100)}
ok('types de graphique',errs.length===0,errs.join('|'));
// 4. indicateurs
await p.click('#ind');for(const k of ['ma0','ma1','rsi','st','vwap','vol'])await p.click(`#menu button[data-k="${k}"]`);await p.keyboard.press('Escape');await W(200);
ok('indicateurs activés',errs.length===0,errs.join('|'));
for(const g of ['ma','rsi','st','vwap','vol']){await p.click('#ind');await p.click(`#menu button[data-g="${g}"]`);await W(150);ok('dialogue '+g+' ouvert',await p.isVisible('#dlg'));
  const n=await p.$$('#df input[type=number]');if(n[0]){await n[0].fill('9');await n[0].dispatchEvent('input')}await W(100);await p.click('#dok');await W(100)}
ok('réglages indicateurs sans erreur',errs.length===0,errs.join('|'));
const ind=await LS('ind');ok('période MA modifiée',ind.ma[0].p===9,JSON.stringify(ind.ma[0]));
await p.click('#ind');await p.click('#menu button[data-g="rsi"]');await p.check('#rov');await p.click('#dok');await W(200);
await p.click('#ind');await p.click('#menu button[data-g="vol"]');await p.check('#vp');await p.click('#dok');await W(200);
ok('RSI sur graphique + volume en fenêtre',errs.length===0,errs.join('|'));await shot('04-indic');
await p.click('#tf [data-s="1800"]');await W(200);ok('VWAP en 30m',(await p.textContent('#leg')).includes('VWAP'));
await p.click('#tf [data-s="86400"]');await W(200);ok('VWAP masquée en J',!(await p.textContent('#leg')).includes('VWAP'));
await p.click('#ind');for(const k of ['ma0','ma1','rsi','st','vwap','vol'])await p.click(`#menu button[data-k="${k}"]`);await p.keyboard.press('Escape');await W(200);
// 5. dessins
const n0=(await draws()).length;
const tool=async k=>{if(['trend','hline','vline','arrow','rect','brush','hl'].includes(k)){await p.click('#tools [data-k="grp"]');await p.click(`#fly [data-k="${k}"]`)}else await p.click(`#tools [data-k="${k}"]`)};
await tool('trend');await p.mouse.move(200,300);await p.mouse.down();await p.mouse.move(400,250,{steps:5});await p.mouse.up();
await tool('hline');await p.mouse.click(500,350);
await tool('vline');await p.mouse.click(600,350);
await tool('arrow');await p.mouse.click(220,500);await p.mouse.move(320,450);await p.mouse.click(320,450);
await tool('rect');await p.mouse.move(650,200);await p.mouse.down();await p.mouse.move(750,260,{steps:4});await p.mouse.up();
await tool('brush');await p.mouse.move(150,550);await p.mouse.down();for(let i=0;i<10;i++)await p.mouse.move(150+i*8,550+(i%2)*10);await p.mouse.up();
await tool('hl');await p.mouse.move(300,600);await p.mouse.down();await p.mouse.move(400,600,{steps:5});await p.mouse.up();
await tool('fib');await p.mouse.move(450,500);await p.mouse.down();await p.mouse.move(550,150,{steps:5});await p.mouse.up();
await tool('text');await p.mouse.click(700,500);await W(100);ok('champ texte visible',await p.isVisible('#tin'));await p.keyboard.type('Test');await p.keyboard.press('Enter');
await tool('long');await p.mouse.click(780,400);
await tool('short');await p.mouse.click(820,300);
await p.click('#tools [data-k="igrp"]');await p.click('#fly [data-k="check"]');await p.mouse.click(120,200);
await W(200);const D1=await draws();
ok('12 dessins créés',D1.length-n0===12,`${D1.length-n0} : `+D1.map(d=>d.type).join(','));
ok('dessins sans erreur',errs.length===0,errs.join('|'));await shot('05-dessins');
// 6. sélection, déplacement, suppression, annuler/rétablir
const hl=D1.find(d=>d.type==='hline');
await p.mouse.move(500,350);await p.mouse.down();await p.mouse.move(500,400,{steps:5});await p.mouse.up();await W();
const hl2=(await draws()).find(d=>d.type==='hline');ok('ligne horizontale déplacée',hl2&&hl2.pts[0].p!==hl.pts[0].p);
await p.keyboard.press('Control+z');await W();const hl3=(await draws()).find(d=>d.type==='hline');ok('Ctrl+Z annule le déplacement',hl3&&Math.abs(hl3.pts[0].p-hl.pts[0].p)<1e-6);
await p.keyboard.press('Control+y');await W();const hl4=(await draws()).find(d=>d.type==='hline');ok('Ctrl+Y rétablit',hl4&&Math.abs(hl4.pts[0].p-hl2.pts[0].p)<1e-6);
await p.mouse.click(500,400);await W();ok('barre de sélection visible',await p.isVisible('#chip'));
await p.keyboard.press('Delete');await W();ok('Suppr efface',!(await draws()).some(d=>d.type==='hline'));
await p.click('#undo');await W();ok('bouton annuler',(await draws()).some(d=>d.type==='hline'));
await p.click('#redo');await W();ok('bouton rétablir',!(await draws()).some(d=>d.type==='hline'));
await p.click('#undo');await W();
// couleur
await p.mouse.click(500,400);await p.click('#chip .sw[data-c="#ef4444"]');await W();ok('couleur changée',(await draws()).find(d=>d.type==='hline').c==='#ef4444');
// 7. clic droit
await p.keyboard.press('Escape');
await p.mouse.click(300,180,{button:'right'});await W();ok('menu clic droit',await p.isVisible('#menu [data-a="al"]'));
await p.click('#menu [data-a="hl"]');await W();ok('ligne via clic droit',(await draws()).filter(d=>d.type==='hline').length===2);
await p.mouse.click(300,180,{button:'right'});await p.click('#menu [data-a="al"]');await W();
let A=await LS('alerts');ok('alerte via clic droit',A.length>=1);
await p.mouse.click(500,400,{button:'right'});await W();ok('clic droit sur dessin = options',await p.isVisible('#menu [data-a="del"]'));await p.click('#menu [data-a="del"]');await W();
ok('suppression via clic droit',(await draws()).filter(d=>d.type==='hline').length===1);
// 8. alertes
await p.click('#alb');await p.mouse.click(400,120);await W();A=await LS('alerts');ok('alerte via bouton',A.length>=2);
await p.keyboard.press('Alt+a');await W();A=await LS('alerts');ok('Alt+A',A.length>=3);
await p.selectOption('#cc','1');await W();A=await LS('alerts');ok('condition modifiée',A[0].c===1);await p.selectOption('#cc','0');await p.selectOption('#ct','1');
await p.keyboard.press('Escape');
const a0=A[0].v;const yA=await p.evaluate(()=>0);
// déclenchement : alerte au prix actuel en mode "croise", attendre
await p.evaluate(()=>{const l=U[cur.n].live;ALS[0].v=l-50;ALS[0].last=l-100;ALS[0].on=true}); // franchissement garanti : on teste le déclenchement, pas le hasard
let toasts=[];for(let i=0;i<30&&!toasts.length;i++){await p.waitForTimeout(1000);toasts=await p.$$('.toast')} // le prix simulé est aléatoire : on attend jusqu'à 30 s
ok('alerte déclenchée (notification)',toasts.length>0,JSON.stringify(await p.evaluate(()=>({cur:cur.n,live:U[cur.n].live,rt:U[cur.n].rt,al:ALS.map(a=>[a.s,a.v,a.c,a.on,a.last])}))));
await p.click('#ta');await W();ok('onglet alertes',(await p.textContent('#pane')).length>10);
await p.click('#pane .x');await W();ok('suppression alerte dans liste',(await LS('alerts')).length===A.length-1);
await p.click('#tw');
// 9. mesure
await p.keyboard.down('Shift');await p.mouse.click(250,450);await p.keyboard.up('Shift');await p.mouse.move(450,350,{steps:4});await W();
ok('mesure affichée',(await p.textContent('#labs')).includes('barres'));await shot('09-mesure');await p.mouse.click(450,350);await p.mouse.click(600,600);await W();
ok('mesure effacée au clic suivant',!(await p.textContent('#labs')).includes('barres'));
await p.click('#tools [data-k="measure"]');await p.mouse.click(250,450);await p.mouse.move(400,300,{steps:3});await W();ok('outil mesure',(await p.textContent('#labs')).includes('barres'));await p.keyboard.press('Escape');
// 10. icône : rotation et taille
const ic=(await draws()).find(d=>d.type==='icon');
await p.mouse.click(120,200);await W();await p.mouse.move(120,200-(12*1.2+16));await p.mouse.down();await p.mouse.move(160,200,{steps:5});await p.mouse.up();await W();
const ic2=(await draws()).find(d=>d.type==='icon');ok('icône pivotée',ic2&&Math.abs((ic2.rot||0)-Math.PI/2)<.3,String(ic2&&ic2.rot));
const k=12*1.2,r=ic2.rot;await p.mouse.move(120+k*Math.cos(r)-k*Math.sin(r),200+k*Math.sin(r)+k*Math.cos(r));await p.mouse.down();await p.mouse.move(170,250,{steps:5});await p.mouse.up();await W();
const ic3=(await draws()).find(d=>d.type==='icon');ok('icône agrandie',ic3&&(ic3.sz||1.2)>2,String(ic3&&ic3.sz));
await p.keyboard.press('Escape');
// 11. raccourcis
await p.keyboard.press('Alt+t');await W();ok('Alt+T = tendance',await p.isVisible('#hint'));await p.keyboard.press('Escape');
await p.keyboard.press('Alt+v');await p.mouse.click(350,300);await W();ok('Alt+V = verticale',(await draws()).filter(d=>d.type==='vline').length===2);
await p.click('#gear');await p.click('.kb[data-a="arrow"]');await p.keyboard.press('Alt+g');await W();ok('raccourci personnalisé enregistré',(await LS('keys')).arrow==='Alt+G');await p.click('#dok');
await p.keyboard.press('Alt+g');await W();ok('raccourci perso actif',(await p.textContent('#hint')).length>0);await p.keyboard.press('Escape');
await p.keyboard.press('KeyA');await W();ok('lettre ouvre la recherche',await p.isVisible('#sq'));await p.keyboard.press('Escape');
await p.evaluate(()=>dispatchEvent(new KeyboardEvent('keydown',{key:'k',code:'KeyK',ctrlKey:true,bubbles:true})));await W();ok('Ctrl+K ouvre la recherche',await p.isVisible('#sq'));await p.keyboard.press('Escape');
// 12. listes
await p.click('#lnew');await W();ok('bouton + : mini-fenêtre de recherche',await p.isVisible('#sq')&&(await p.getAttribute('#sq','placeholder')).length>5&&!(await p.$('#addq')));
await p.fill('#sq','micro');await W();await p.keyboard.press('Enter');await W();
let L=await LS('lists');ok('ajout par le +',L.find(l=>l.id==='fav').items.includes('MSFT'));
await p.click('#lnew');await p.fill('#sq','nvi');await p.keyboard.press('ArrowDown');await p.keyboard.press('Enter');await W();
await p.click('#lnew');await p.fill('#sq','tes');await W();await p.click('#sres [data-n="TSLA"]');await W();L=await LS('lists');ok('ajout au clic',L.find(l=>l.id==='fav').items.includes('TSLA'));
await p.click('#lnew');await p.fill('#sq','zzzz');await W();ok('aucun résultat géré',(await p.textContent('#sres')).length>5);await p.keyboard.press('Escape');
await p.selectOption('#lsel','us');await W();ok('changement de liste',(await p.textContent('#pane')).includes('MSFT'));
await p.click('#pane .row[data-s="GOOGL"] .st');await W();L=await LS('lists');ok('étoile favori',L.find(l=>l.id==='fav').items.includes('GOOGL'));
ok('plus de bouton « … » dans les lignes',!(await p.$('#pane .dots')));
await p.click('#pane .row[data-s="MSFT"]',{button:'right'});await W();ok('clic droit sur un symbole : menu',await p.isVisible('#menu [data-a="rm"]')&&await p.isVisible('#menu [data-a="fav"]'));
await p.click('#menu [data-a="to"]');await p.click('#menu [data-to="fr"]');await W();L=await LS('lists');ok('clic droit : ajouter à une autre liste',L.find(l=>l.id==='fr').items.includes('MSFT'));await p.keyboard.press('Escape');await p.mouse.click(600,400);
await p.click('#pane .row[data-s="MSFT"]',{button:'right'});await p.click('#menu [data-a="rm"]');await W();L=await LS('lists');ok('clic droit : retirer de la liste',!L.find(l=>l.id==='us').items.includes('MSFT'));
await p.click('#pane .row[data-s="NVDA"]',{button:'right'});await p.click('#menu [data-a="sec"]');await p.fill('#anm','Puces');await p.press('#anm','Enter');await W();L=await LS('lists');
ok('nouvelle section au-dessus d’un symbole',L.find(l=>l.id==='us').items.indexOf('§Puces')===L.find(l=>l.id==='us').items.indexOf('NVDA')-1);
await p.click('#pane .row.sec[data-s="§Puces"]');await W();ok('section repliée : symboles cachés',!(await p.$('#pane .row[data-s="NVDA"]')));
await p.click('#pane .row.sec[data-s="§Puces"]');await W();ok('section dépliée',!!(await p.$('#pane .row[data-s="NVDA"]')));
await p.click('.srt[data-sort="n"]');await W();await p.selectOption('#lsel','fav');await W();
ok('tri mémorisé par liste : Favoris pas trié',!(await LS('lists')).find(l=>l.id==='fav').sort&&!(await p.textContent('#cols')).includes('↑'));
await p.selectOption('#lsel','us');await W();ok('…et Actions US toujours triée par symbole',(await LS('lists')).find(l=>l.id==='us').sort.k==='n'&&(await p.textContent('#cols')).includes('↑'));
await p.click('#pane .row.sec[data-s="§Puces"]',{button:'right'});await p.click('#menu [data-a="del"]');await W();L=await LS('lists');ok('supprimer la section garde les symboles',!L.find(l=>l.id==='us').items.includes('§Puces')&&L.find(l=>l.id==='us').items.includes('NVDA'));
await p.click('#lnew');await p.click('#menu [data-foot="list"]');await p.fill('#anm','Test');await p.press('#anm','Enter');await W();L=await LS('lists');ok('nouvelle liste via le +',L.some(l=>l.name==='Test'));
ok('nom complet en haut à gauche et dans le panneau',/Apple|Microsoft|NVIDIA|CAC/i.test(await p.textContent('#leg .fn'))&&(await p.textContent('#dfull')).length>2,await p.textContent('#dfull'));
await p.selectOption('#lsel','fav');await W();
const before=(await LS('lists')).find(l=>l.id==='fav').items.join();
await p.dragAndDrop('#pane .row:nth-child(3)','#pane .row:nth-child(1)');await W();
ok('glisser une ligne',(await LS('lists')).find(l=>l.id==='fav').items.join()!==before);
for(const s of ['n','p','c']){await p.click(`.srt[data-sort="${s}"]`);await W(80)}
ok('tri sans erreur',errs.length===0,errs.join('|'));
await p.click('#pane .row[data-s="AAPL"]');await W(300);ok('clic sur symbole charge le graphe',(await sym())==='AAPL');
ok('dessins propres à chaque symbole',(await draws()).length===0);
// 13. recherche en-tête
await p.click('#hsym');await W();ok('recherche vide = tous les actifs',(await p.$$('#sres button')).length>=40);
await p.keyboard.type('hermes');await W();await p.keyboard.press('Enter');await W(300);ok('recherche par nom',(await sym())==='RMS');
// 14. réglages
await p.click('#gear');for(const id of ['sgrid','sleft','spl'])await p.check('#'+id);await p.fill('#sro','20');await p.dispatchEvent('#sro','input');await p.selectOption('#ssnd','chime');await p.click('#stest');await W(200);await p.click('#dok');await W(200);
let Pf=await LS('prefs');ok('réglages enregistrés',Pf.grid&&Pf.left&&Pf.pl&&Pf.ro===20&&Pf.snd==='chime',JSON.stringify(Pf));await shot('14-reglages');
ok('réglages sans erreur',errs.length===0,errs.join('|'));
await p.click('#gear');await p.click('#dreset');await W(200);Pf=await LS('prefs');ok('réglages par défaut',!Pf.grid&&!Pf.left);
// dessins avec échelle à gauche : alignement
// 15. échelle
for(const s of ['log','inv','auto','rs'])await p.click(`#sc [data-k="${s}"]`);await W();await p.click('#sc [data-k="log"]');await p.click('#sc [data-k="inv"]');
ok('boutons échelle',errs.length===0,errs.join('|'));
// 16. thème, langue, IA
await p.click('#mode');await W();await shot('16-clair');await p.click('#mode');
await p.click('#lang');await W();ok('anglais',(await p.textContent('#ind')).includes('Indicators'));await p.click('#lang');await W();
await p.click('#ti');await W();const href=await p.getAttribute('#aigo a','href');ok('lien IA prérempli',href&&href.includes('claude.ai/new?q=')&&decodeURIComponent(href).includes('RMS'));
await p.click('.ai .sug button[data-q="1"]');await W();ok('question IA changée',(await p.inputValue('#aiq')).includes('bouge'));await p.click('#tw');
// 17. barres déplaçables
await p.dragAndDrop('#tools [data-k="clr"]','#tools [data-k="cur"]');await W();ok('barre gauche réorganisée',(await LS('tord'))[0]==='clr');
await p.dragAndDrop('header [data-h="lang"]','header [data-h="hsym"]');await W();{const h=await LS('hord');ok('barre haute réorganisée',h.indexOf('lang')<h.indexOf('hsym'))}
// 18. persistance au rechargement
await p.reload();await p.waitForTimeout(1200);
ok('symbole conservé',(await sym())==='RMS');
ok('ordre barre gauche conservé',(await p.getAttribute('#tools > :first-child','data-k'))==='clr');
ok('ordre barre haute conservé',await p.evaluate(()=>{const a=[...document.querySelectorAll('header>[data-h]')].map(n=>n.dataset.h);return a.indexOf('lang')<a.indexOf('hsym')}));
await p.click('#hsym');await W(100);await p.keyboard.type('cac40');await W(100);await p.keyboard.press('Enter');await W(300);console.log('SYM',await sym());
ok('dessins CAC40 conservés',(await draws()).length>=10,String((await draws()).length));
ok('rechargement sans erreur',errs.length===0,errs.join('|'));await shot('18-reload');
// 19. mobile
const m=await b.newPage({viewport:{width:375,height:780},deviceScaleFactor:2,isMobile:true,hasTouch:true});await mock(m);const merr=[];m.on('pageerror',e=>merr.push(e.message));
await m.route('**/lightweight-charts*',r=>r.fulfill({path:LWC,contentType:'application/javascript'}));
await m.route('**/fonts.googleapis.com/**',r=>r.abort());await m.goto(URL);await m.waitForTimeout(1200);
const ov=await m.evaluate(()=>document.documentElement.scrollWidth-innerWidth);ok('mobile sans débordement horizontal',ov<=1,String(ov));
ok('mobile sans erreur',merr.length===0,merr.join('|'));await m.screenshot({path:SHOTS+'19-mobile.png',fullPage:true});
console.log(R.map(r=>r.join(' | ')).join('\n'));console.log('TOTAL',R.filter(r=>r[0]==='PASS').length,'/',R.length);console.log('ERRS',JSON.stringify(errs));
await b.close()})().catch(e=>{console.log(R.map(r=>r.join(' | ')).join('\n'));console.log('CRASH',e.message.split('\n').slice(0,6).join('\n'));process.exit(0)});
