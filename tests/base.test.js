const {mock}=require('./mock-binance');
/* Test automatique (Playwright). Lancer depuis le dossier du projet : node tests/base.test.js
   Prérequis une fois : npm install, puis npx playwright install chromium */
const path=require('path'),os=require('os');
const URL=require('url').pathToFileURL(path.resolve(__dirname,'../index.html')).href;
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
await tool('fib');await p.mouse.move(520,500);await p.mouse.down();await p.mouse.move(620,150,{steps:5});await p.mouse.up();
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
await p.click('#gear');await p.click('[data-sec=keys]');await p.click('.kb[data-a="arrow"]');await p.keyboard.press('Alt+g');await W();await p.click('#ssave');await W();ok('raccourci personnalisé enregistré',(await LS('keys')).arrow==='Alt+G');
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
ok('tri mémorisé par liste : Favoris pas trié',!(await LS('lists')).find(l=>l.id==='fav').sort&&!(await p.$('#cols [data-i=sortup]')));
await p.selectOption('#lsel','us');await W();ok('…et Actions US toujours triée par symbole',(await LS('lists')).find(l=>l.id==='us').sort.k==='n'&&!!(await p.$('#cols [data-sort=n] [data-i=sortup]')));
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
await p.click('#gear');for(const id of ['sgrid','sleft','spl'])await p.check('#'+id);await p.click('[data-sec=scale]');await p.fill('#sro','20');await p.click('[data-sec=alerts]');await p.selectOption('#ssnd','chime');await p.click('#stest');await W(200);await p.click('#ssave');await W(200);
let Pf=await LS('prefs');ok('réglages enregistrés',Pf.grid&&Pf.left&&Pf.pl&&Pf.ro===20&&Pf.snd==='chime',JSON.stringify(Pf));await shot('14-reglages');
ok('réglages sans erreur',errs.length===0,errs.join('|'));
await p.click('#gear');await p.click('#sreset');await W(200);await p.click('#ssave');await W(200);Pf=await LS('prefs');ok('réglages par défaut',!Pf.grid&&!Pf.left);
// dessins avec échelle à gauche : alignement
// 15. échelle
for(const s of ['log','inv','auto','rs'])await p.click(`#sc [data-k="${s}"]`);await W();await p.click('#sc [data-k="log"]');await p.click('#sc [data-k="inv"]');
ok('boutons échelle',errs.length===0,errs.join('|'));
// 16. thème, langue, onglets
await p.click('#mode');await W();await shot('16-clair');await p.click('#mode');
await p.click('#lang');await W();ok('anglais',(await p.textContent('#ind')).includes('Indicators'));await p.click('#lang');await W();
ok('onglet IA retiré : seulement Listes et Alertes',!(await p.$('#ti'))&&(await p.$$('.tabs button')).length===2);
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
// 20. nouvelle interface : barres, état des données, icônes, tailles de texte, défilement, chargement
{
const u=await b.newPage({viewport:{width:1360,height:800}});await mock(u);const uerr=[];u.on('pageerror',e=>uerr.push(e.message));
await u.route('**/lightweight-charts*',r=>r.fulfill({path:LWC,contentType:'application/javascript'}));
await u.goto(URL);await u.waitForTimeout(1200);
ok('ligne choisie : pas de barre à gauche',await u.evaluate(()=>getComputedStyle(document.querySelector('.row.on')).boxShadow==='none'));
ok('état écrit une seule fois : rien sous le prix',await u.evaluate(()=>!el('dsrc')&&!el('pst').offsetParent&&el('stat').textContent==='Cours fictifs, relais non installé'),await u.textContent('#stat'));
await u.evaluate(()=>{toast({s:'CAC40',c:1,v:8000,m:'vendre ?'})});
ok('alerte : cloche et croix dessinées, titre puis « Alerte déclenchée », pas de barre',await u.evaluate(()=>{const t=document.querySelector('.toast'),c=getComputedStyle(t);return !!t.querySelector('svg[data-i=bell]')&&!!t.querySelector('button svg[data-i=x]')&&/CAC40 au-dessus de/.test(t.querySelector('b').textContent)&&t.querySelector('span').textContent==='Alerte déclenchée'&&c.borderLeftWidth===c.borderTopWidth&&c.borderLeftColor===c.borderTopColor}));
await u.screenshot({path:SHOTS+'ui-alerte.png'});await u.click('.toast button');ok('la croix ferme l’alerte',!(await u.$('.toast')));
// signes servant d'icône, points médians et points de suspension : balaye la page, les menus et les fenêtres, en fr et en en
const scan=()=>u.evaluate(()=>{const bad=/[×✕✖▲▼▸▾◂►◄✓✔✗⋯…•●○◌★☆⇅⟲↺↻↑↓←→↗·§]|🔔/,out=[],w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
  while(n=w.nextNode()){const p=n.parentElement;if(!p.closest('script,style,footer .attr')&&bad.test(n.textContent))out.push(n.textContent.trim().slice(0,40))}
  document.querySelectorAll('[title],[aria-label],[placeholder]').forEach(e=>['title','aria-label','placeholder'].forEach(a=>{const v=e.getAttribute(a);if(v&&!e.closest('footer .attr')&&bad.test(v))out.push(a+'='+v.slice(0,40))}));return out});
const noName=()=>u.evaluate(()=>[...document.querySelectorAll('button')].filter(x=>x.offsetParent&&!x.textContent.trim()&&!x.title&&!x.getAttribute('aria-label')).map(x=>x.outerHTML.slice(0,80)));
const sizes=()=>u.evaluate(()=>[...new Set([...document.querySelectorAll('body *')].filter(e=>e.offsetParent&&!e.closest('#chart,#labs,.sc,svg')&&([...e.childNodes].some(c=>c.nodeType===3&&c.textContent.trim())||/INPUT|SELECT|TEXTAREA/.test(e.tagName))).map(e=>getComputedStyle(e).fontSize))]);
const SZ=['12px','14px','16px','26px'];let found=[],unnamed=[],fs_=new Set();
const look=async()=>{found.push(...await scan());unnamed.push(...await noName());(await sizes()).forEach(x=>fs_.add(x))};
for(let l=0;l<2;l++){
  await look();
  await u.click('#gear');for(const k of ['disp','scale','data','alerts','bk','keys']){await u.click(`[data-sec=${k}]`);await look()}await u.click('#gear');
  await u.click('#pill');await look();await u.click('#dx');
  await u.evaluate(()=>welcome());await look();await u.click('#dx');
  await u.evaluate(()=>{D=[{type:'hline',pts:[{t:null,p:cur.live}],c:COL[0]},{type:'text',pts:[{t:data[data.length-20].time,p:cur.live}],txt:'a',c:COL[0],hid:true}];objTree()});await look();await u.click('#dx');
  for(const id of ['#ind','#layb','#prof']){await u.click(id);await look();await u.keyboard.press('Escape')}
  await u.click('.row[data-s]:not(.sec)',{button:'right'});await look();await u.click('#menu [data-a="to"]');await look();await u.keyboard.press('Escape');
  await u.click('#ta');await u.evaluate(()=>{addAlert(cur.live*2)});await look();await u.evaluate(()=>{ALS.length=0;sel=null;chip();tab='w';list()});
  await u.click('#cols [data-sort=p]');await look();
  await u.click('#lang');await u.waitForTimeout(200)}
await u.selectOption('#lsel','idx');await look();
ok('listes à sections : le préfixe interne des sections n’est jamais affiché',!!(await u.$('#pane .row.sec svg[data-i=down]'))&&!(await u.evaluate(()=>document.querySelector('.app').innerText)).includes('§')&&!found.some(x=>x.includes('§')));
ok('aucun signe servant d’icône, point médian ou points de suspension (fr et en)',!found.length,[...new Set(found)].join(' ; '));
ok('chaque bouton sans texte garde un nom',!unnamed.length,[...new Set(unnamed)].join(' ; '));
ok('4 tailles de texte seulement',[...fs_].every(x=>SZ.includes(x)),[...fs_].join(' '));
// les feuilles chargées en file:// ne sont pas lisibles depuis la page : on lit le fichier
const css=require('fs').readFileSync(path.resolve(__dirname,'../css/style.css'),'utf8').replace(/@font-face\{[^}]*\}/g,'');
const fsz=[...css.matchAll(/font(?:-size)?:\s*(?:\d{3} )?([\d.]+)px/g)].map(x=>x[1]),jsz=[...require('fs').readFileSync(path.resolve(__dirname,'../js/app.js'),'utf8').matchAll(/font-size:\s*([\d.]+)px/g)].map(x=>x[1]);
ok('CSS et styles en ligne : 4 tailles seulement',fsz.length>20&&[...fsz,...jsz].every(x=>['12','14','16','26'].includes(x)),[...new Set([...fsz,...jsz])].join(' '));
ok('barres de défilement fines sans flèches ni fond',/::-webkit-scrollbar\{width:8px;height:8px;background:transparent\}/.test(css)&&/::-webkit-scrollbar-button,::-webkit-scrollbar-corner\{display:none/.test(css));
// chargement : forme du graphe à la place du graphe, rien ne bouge
const box=()=>u.evaluate(()=>['#wrap','aside','footer','header'].map(q=>{const r=document.querySelector(q).getBoundingClientRect();return [r.x,r.y,r.width,r.height].join()}).join('|'));
const before=await box(),ps=await u.evaluate(()=>chart.priceScale('right').width());
await u.evaluate(()=>loading(true));await u.waitForTimeout(100);
const sk=await u.evaluate(()=>{const s=document.querySelector('#wrap>.skel'),w=el('wrap').getBoundingClientRect(),c=s.querySelector('.ss').getBoundingClientRect();return {vis:getComputedStyle(s).display,chart:getComputedStyle(el('chart')).visibility,right:Math.abs(c.right-w.right),w:c.width,spin:getComputedStyle(el('wrap'),'::after').content}});
ok('chargement : forme grise à la place du graphe et de son échelle, sans rond',sk.vis==='block'&&sk.chart==='hidden'&&sk.right<1&&Math.abs(sk.w-ps)<1&&sk.spin==='none',JSON.stringify(sk)+' '+ps);
ok('chargement : rien ne bouge',before===await box());
await u.screenshot({path:SHOTS+'ui-chargement.png'});
await u.evaluate(()=>loading(false));ok('données arrivées : la forme grise disparaît',await u.evaluate(()=>!document.querySelector('.skel').offsetParent&&getComputedStyle(el('chart')).visibility==='visible'));
ok('nouvelle interface sans erreur',!uerr.length,uerr.join('|'));await u.close();
}
// 18 bis. réglages à la place du graphique
{const c=await b.newContext({viewport:{width:1360,height:800}});await mock(c);const s=await c.newPage(),serr=[];s.on('pageerror',e=>serr.push(e.message));
await s.route('**/lightweight-charts*',r=>r.fulfill({path:LWC,contentType:'application/javascript'}));await s.goto(URL);await s.waitForTimeout(1200);
const S=['disp','scale','data','alerts','bk','keys'],tab=k=>s.click(`[data-sec=${k}]`);
const stored=()=>s.evaluate(()=>JSON.stringify(['gm2-prefs','gm2-keys','gm2-rf','gm2-bsec','qc-abk','qc-tdkey','qc-relay'].map(k=>localStorage.getItem(k))));
await s.click('#layb');await s.click('#menu [data-l="4"]');await s.waitForTimeout(400);
await s.evaluate(()=>{D=[{type:'hline',pts:[{t:null,p:cur.live}],c:COL[0]}];chart.timeScale().setVisibleLogicalRange({from:data.length-90,to:data.length-30})});await s.waitForTimeout(200);
const view=()=>s.evaluate(()=>({pos:chart.timeScale().scrollPosition(),bs:chart.timeScale().options().barSpacing,d:D.length,n:document.querySelectorAll('#grid .cell').length,tool,
  size:['#wrap','#chart table','.sub .sc'].map(q=>{const r=document.querySelector(q).getBoundingClientRect();return Math.round(r.width)+'x'+Math.round(r.height)}).join()}));
const same=(a,b)=>Math.abs(a.pos-b.pos)<1.5&&Math.abs(a.bs-b.bs)<.1&&a.d===b.d&&a.n===b.n&&a.size===b.size;
const v0=await view();await s.click('#gear');
ok('réglages à la place du graphique, sans fenêtre',await s.evaluate(()=>{const r=el('settings').getBoundingClientRect(),hid=q=>getComputedStyle(document.querySelector(q)).visibility==='hidden';return r.top===44&&r.width===innerWidth&&['main','aside','footer','nav#tools'].every(hid)&&getComputedStyle(el('dlg')).display==='none'}));
ok('6 rubriques dans l’ordre',(await s.$$eval('.snav button',x=>x.map(n=>n.textContent).join()))==='Affichage,Échelle,Données,Alertes,Sauvegarde,Raccourcis');
const IDS={disp:['sup','sdown','sgrid','scd','sleft','spl','stz'],scale:['sro','smin','smax','smt','smb','sfol','sfle'],data:['stdk','srelay','srtest','srfm','rfest','tdst'],alerts:['snot','ssnd','stest'],bk:['abon','abdir','abnow','bsec','bim','bdl','abst','ablast'],keys:['kreset']};
const miss=[];for(const k of S){await tab(k);for(const id of IDS[k])if(!(await s.isVisible('#'+id))&&!(id==='abdir'&&!(await s.evaluate(()=>ABK.fs()))))miss.push(id);
  for(const id of ['sreset','scancel','ssave'])if(!(await s.isVisible('#'+id)))miss.push(k+'/'+id)}
await tab('data');await s.selectOption('#srfm','man');for(const id of ['srfc','srfl'])if(!(await s.isVisible('#'+id)))miss.push(id);
await tab('keys');const nk=await s.$$eval('.kb',x=>x.length);
ok('chaque réglage présent dans sa rubrique',!miss.length&&nk===await s.evaluate(()=>Object.keys(DEFK).length),miss.join()+' '+nk);
ok('interrupteurs : vraies cases à cocher liées à leur texte',await s.evaluate(()=>[...document.querySelectorAll('#settings input[type=checkbox]')].every(i=>i.classList.contains('tg')&&i.labels.length&&i.labels[0].textContent.trim())));
await tab('disp');await s.focus('#sgrid');await s.keyboard.press('Space');const kb=await s.isChecked('#sgrid');await s.click('label[for=sgrid] .stx');
ok('interrupteur au clavier et par son texte',kb&&!(await s.isChecked('#sgrid')));
// les raccourcis du graphique n'agissent pas
await s.click('.snav button[aria-current=true]');for(const k of ['Alt+t','Alt+i','KeyA','Control+k','Delete'])await s.keyboard.press(k);
ok('raccourcis du graphique sans effet pendant les réglages',await s.evaluate(()=>tool==='cur'&&!SC.inv&&D.length===1&&getComputedStyle(el('menu')).display==='none'&&document.body.classList.contains('cfg')));
const change=async()=>{await tab('disp');await s.evaluate(()=>{el('sup').value='#123456'});await s.check('#sgrid');await s.selectOption('#stz','UTC');
  await tab('scale');await s.fill('#smt','22');await s.uncheck('#sfol');await tab('data');await s.fill('#stdk','ma-cle');await s.fill('#srelay','https://relais.test');await s.selectOption('#srfm','man');await s.selectOption('#srfc','30');
  await tab('alerts');await s.selectOption('#ssnd','ding');await tab('bk');await s.uncheck('#bsec');await s.check('#abon');
  await tab('keys');await s.click('.kb[data-a=arrow]');await s.keyboard.press('Alt+g')};
const s0=await stored();await change();
await tab('disp');const kept=await s.evaluate(()=>el('sup').value==='#123456'&&el('sgrid').checked&&el('stdk').value==='ma-cle'&&document.querySelector('.kb[data-a=arrow]').textContent==='Alt+G');
ok('changer de rubrique ne perd rien',kept);
await s.click('#lang');ok('changer de langue ne perd rien',await s.evaluate(()=>el('sup').value==='#123456'&&el('stdk').value==='ma-cle'&&el('srfc').value==='30'&&document.querySelector('.kb[data-a=arrow]').textContent==='Alt+G'&&el('ssave').textContent==='Save settings'));await s.click('#lang');
ok('rien n’est écrit avant d’enregistrer',(await stored())===s0);
await s.click('#scancel');await s.waitForTimeout(200);
ok('Annuler ne garde rien (dont clé et relais)',(await stored())===s0&&await s.evaluate(()=>!document.body.classList.contains('cfg')&&!el('settings').innerHTML));
let v=await view();ok('retour au graphique intact avec 4 graphiques',same(v0,v)&&await s.isVisible('footer .attr'),JSON.stringify([v0,v]));
await s.click('#gear');await change();await s.keyboard.press('Escape');ok('Échap depuis un champ : rien gardé',(await stored())===s0&&!(await s.isVisible('#settings')));
await s.click('#gear');await change();await s.click('#gear');ok('second clic sur Réglages : rien gardé',(await stored())===s0&&!(await s.isVisible('#settings')));
await s.click('#gear');await s.click('#hsym');ok('un bouton de la barre du haut ramène au graphique sans rien garder',(await stored())===s0&&!(await s.isVisible('#settings'))&&await s.isVisible('#sq'));await s.keyboard.press('Escape');
// fenêtre redimensionnée pendant les réglages
await s.click('#gear');await s.setViewportSize({width:1100,height:700});await s.waitForTimeout(300);await s.click('#scancel');await s.waitForTimeout(300);v=await view();
ok('fenêtre redimensionnée pendant les réglages : graphiques à la bonne taille',await s.evaluate(()=>Math.abs(document.querySelector('#chart table').getBoundingClientRect().width-el('wrap').clientWidth)<3&&[...document.querySelectorAll('.sub .sc')].every(c=>Math.abs(c.querySelector('table').getBoundingClientRect().width-c.clientWidth)<3))&&Math.abs(v.pos-v0.pos)<1.5&&v.d===1&&v.n===4,JSON.stringify(v));
await s.setViewportSize({width:1360,height:800});await s.waitForTimeout(300);
// enregistrer sans rien changer : ne recharge pas, ne déplace pas
const nl=await s.evaluate(()=>{window.__n=0;const a=startTickers,b=load;startTickers=()=>{__n++;a()};load=k=>{__n++;b(k)};return loadId});const v1=await view();
await s.click('#gear');await s.click('#ssave');ok('Enregistrer sans changement : aucune donnée rechargée, vue intacte',await s.evaluate(n=>__n===0&&loadId===n,nl)&&same(v1,await view()));
// couleur seule : le cadrage reste
await s.click('#gear');await s.evaluate(()=>{el('sup').value='#00aaff'});await s.click('#ssave');await s.waitForTimeout(200);const v2=await view();
ok('Enregistrer une couleur : cadrage gardé, pas de rechargement',same(v1,v2)&&await s.evaluate(()=>__n===0&&main.options().upColor==='#00aaff'),JSON.stringify([v1,v2]));
await s.click('#gear');await change();await s.click('#ssave');await s.waitForTimeout(600);
ok('clé ou relais changé : données relancées',await s.evaluate(()=>__n>0));
await s.reload();await s.waitForTimeout(1500);
ok('Enregistrer garde tout après rechargement',await s.evaluate(()=>{const j=k=>JSON.parse(localStorage.getItem(k));const p=j('gm2-prefs');return p.up==='#123456'&&p.grid&&p.tz==='UTC'&&p.mt===22&&!p.fol&&p.snd==='ding'&&j('gm2-keys').arrow==='Alt+G'&&j('gm2-rf').mode==='man'&&j('gm2-rf').c===30&&j('gm2-bsec')===false&&j('qc-abk').on===true&&localStorage.getItem('qc-tdkey')==='ma-cle'&&localStorage.getItem('qc-relay')==='https://relais.test'}),await stored());
await s.click('#gear');await s.click('#sreset');const s1=await stored();
ok('par défaut : remplit l’écran sans rien enregistrer ni toucher clé, relais, sauvegarde, raccourcis',await s.evaluate(()=>el('sup').value===DEFP.up&&!el('sgrid').checked&&el('smt').value==='10'&&el('stdk').value==='ma-cle'&&el('srelay').value==='https://relais.test'&&!el('bsec').checked&&document.querySelector('.kb[data-a=arrow]').textContent==='Alt+G')&&JSON.parse(JSON.parse(s1)[0]).up==='#123456');
await tab('keys');await s.click('#kreset');ok('raccourcis par défaut : seulement après enregistrement',(await s.textContent('.kb[data-a=arrow]'))==='Aucun'&&(await stored())===s1);
await s.click('#ssave');ok('valeurs par défaut enregistrées',await s.evaluate(()=>{const p=JSON.parse(localStorage.getItem('gm2-prefs'));return p.up===DEFP.up&&!p.grid&&p.mt===10&&JSON.parse(localStorage.getItem('gm2-keys')).arrow===''&&localStorage.getItem('qc-tdkey')==='ma-cle'}));
ok('réglages : aucune erreur',!serr.length,serr.join('|'));await c.close()}

// 19. mobile
const m=await b.newPage({viewport:{width:375,height:780},deviceScaleFactor:2,isMobile:true,hasTouch:true});await mock(m);const merr=[];m.on('pageerror',e=>merr.push(e.message));
await m.route('**/lightweight-charts*',r=>r.fulfill({path:LWC,contentType:'application/javascript'}));
await m.route('**/fonts.googleapis.com/**',r=>r.abort());await m.goto(URL);await m.waitForTimeout(1200);
const ov=await m.evaluate(()=>document.documentElement.scrollWidth-innerWidth);ok('mobile sans débordement horizontal',ov<=1,String(ov));
ok('mobile sans erreur',merr.length===0,merr.join('|'));await m.screenshot({path:SHOTS+'19-mobile.png',fullPage:true});
console.log(R.map(r=>r.join(' | ')).join('\n'));console.log('TOTAL',R.filter(r=>r[0]==='PASS').length,'/',R.length);console.log('ERRS',JSON.stringify(errs));
await b.close()})().catch(e=>{console.log(R.map(r=>r.join(' | ')).join('\n'));console.log('CRASH',e.message.split('\n').slice(0,6).join('\n'));process.exit(0)});
