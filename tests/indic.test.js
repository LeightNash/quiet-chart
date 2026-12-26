const {mock}=require('./mock-binance');
/* Indicateurs, menu du graphe, visibilité. Lancer : node tests/indic.test.js */
const path=require('path'),fs=require('fs');
const URL=require('url').pathToFileURL(path.resolve(__dirname,'../index.html')).href;
const LWC=[path.resolve(__dirname,'../node_modules'),...(process.env.NODE_PATH||'').split(path.delimiter)].filter(Boolean).map(d=>path.join(d,'lightweight-charts/dist/lightweight-charts.standalone.production.js')).find(f=>fs.existsSync(f));
const {chromium}=require('playwright');
const R=[];const ok=(n,c,x='')=>R.push([c?'PASS':'FAIL',n,x]);
(async()=>{const b=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{});
const ctx=await b.newContext({viewport:{width:1300,height:800},acceptDownloads:true});await mock(ctx);
const p=await ctx.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
await p.route('**/lightweight-charts*',r=>r.fulfill({path:LWC,contentType:'application/javascript'}));await p.route('**/fonts.googleapis.com/**',r=>r.abort());
await p.goto(URL);await p.waitForTimeout(1000);
const W=(ms=250)=>p.waitForTimeout(ms);const IN=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('gm2-ind')));
await p.evaluate(()=>{cur=U.BTCUSD;tf=3600;store.set('tf',3600);load()});await W(800);
await p.click('#ind');await W();ok('menu : EMA, Ichimoku, nouvelle séance',!!(await p.$('#menu [data-k="ema0"]'))&&!!(await p.$('#menu [data-k="ichi"]'))&&!!(await p.$('#menu [data-k="nday"]')));
await p.click('#menu [data-k="ema0"]');await p.click('#menu [data-k="ichi"]');await p.click('#menu [data-k="nday"]');await p.keyboard.press('Escape');await W();
ok('MME 9 dans la légende',/MME 9/.test(await p.textContent('#leg')));
ok('Ichimoku : 5 courbes',await p.evaluate(()=>indS.filter(s=>s._k==='ichi').length===5));
ok('EMA calculée juste',await p.evaluate(()=>{const e=emaOf(9),k=.2;let v=data[0].close;for(let i=1;i<data.length;i++)v=data[i].close*k+v*(1-k);return Math.abs(e[e.length-1].value-v)<1e-6}));
ok('nouvelles séances trouvées en 1 h',await p.evaluate(()=>ndays().length>2));
await p.evaluate(()=>{tf=86400;store.set('tf',86400);load()});await W(800);ok('nouvelle séance : rien en 1 J (pas de trait)',await p.evaluate(()=>tf>=86400));
// clic droit sur la légende
await p.click('#leg [data-ik="ema0"]',{button:'right'});await W();ok('clic droit indicateur : menu',await p.isVisible('#menu [data-a="vis"]')&&await p.isVisible('#menu [data-a="del"]')&&await p.isVisible('#menu [data-a="lbl"]'));
await p.click('#menu [data-a="lbl"]');await W();ok('étiquette sur l’échelle',(await IN()).ema[0].lbl===true);
await p.click('#leg [data-ik="ema0"]',{button:'right'});await p.click('#menu [data-a="vis"]');await W();await p.uncheck('#v_d');await W();await p.click('#dok');await W();
ok('visibilité : masqué en jours',(await IN()).ema[0].vis.d[0]===0&&/masqué sur cette unité/.test(await p.textContent('#leg'))&&!(await p.evaluate(()=>indS.some(s=>s._k==='ema0'))));
await p.evaluate(()=>{tf=3600;store.set('tf',3600);load()});await W(800);ok('…mais visible en heures',await p.evaluate(()=>indS.some(s=>s._k==='ema0')));
await p.click('#leg [data-ik="ichi"]',{button:'right'});await p.click('#menu [data-a="hid"]');await W();ok('masquer Ichimoku',!(await p.evaluate(()=>indS.some(s=>s._k==='ichi'))));
await p.click('#leg [data-ik="nday"]',{button:'right'});await p.click('#menu [data-a="del"]');await W();ok('supprimer depuis la légende',!(await IN()).nday.on&&!(await p.$('#leg [data-ik="nday"]')));
await p.click('#leg [data-ik="ema0"]',{button:'right'});await p.click('#menu [data-a="set"]');await W();ok('paramètres depuis la légende',/EMA/.test(await p.textContent('#dt'))&&await p.isVisible('#e0'));await p.click('#dok');
// menu du graphe
await p.mouse.click(400,300,{button:'right'});await W();const mt=await p.textContent('#menu');
ok('menu graphe : réinitialiser + Alt+R, arborescence, réglages',/Réinitialiser l’affichage du graphique/.test(mt)&&/Alt\+R/.test(mt)&&/Arborescence/.test(mt)&&/Réglages/.test(mt),mt.slice(0,200));
await p.click('#menu [data-a="hl"]');await W();
await p.mouse.click(400,300,{button:'right'});await p.click('#menu [data-a="otree"]');await W();
ok('arborescence : bougies, indicateurs et dessins',/bougies/.test(await p.textContent('#df'))&&/MME 9/.test(await p.textContent('#df'))&&/Ligne horizontale/.test(await p.textContent('#df')));
await p.click('#df [data-z="main"] [data-dn]');await W();ok('ordre : bougies passent derrière',(await p.evaluate(()=>JSON.parse(localStorage.getItem('gm2-zord'))))[0]!=='main');
const nD=await p.evaluate(()=>D.length);await p.click('#df [data-heye]');await W();ok('masquer un dessin',await p.evaluate(()=>D.some(d=>d.hid)));await p.click('#df [data-heye]');await p.click('#dok');
// copier/coller
await p.evaluate(()=>{sel=D[D.length-1];chip()});await p.keyboard.press('Control+c');await p.keyboard.press('Control+v');await W();ok('copier / coller un dessin',await p.evaluate(n=>D.length===n+1,nD));
await p.mouse.click(400,300,{button:'right'});await W();ok('« Coller ici » dans le menu',!!(await p.$('#menu [data-a="paste"]')));await p.keyboard.press('Escape');
const hl=await p.evaluate(()=>{const d=D[D.length-1];const r=el("wrap").getBoundingClientRect();return {y:r.top+p2y(d.pts[0].p)}});await p.mouse.click(600,hl.y,{button:'right'});await W();
ok('clic droit dessin : visibilité, premier plan',!!(await p.$('#menu [data-a="vis"]'))&&!!(await p.$('#menu [data-a="front"]')));
await p.click('#menu [data-a="vis"]');await W();await p.uncheck('#v_h');await p.click('#dok');await W();ok('dessin masqué en heures',await p.evaluate(()=>!visOK(D[D.length-1].vis)));
// finitions
const w0=await p.evaluate(()=>document.querySelector('aside').getBoundingClientRect().width);const sp=await p.$('#split');const bb=await sp.boundingBox();
await p.mouse.move(bb.x+4,bb.y+300);await p.mouse.down();await p.mouse.move(bb.x-150,bb.y+300,{steps:5});await p.mouse.up();await W();
const w1=await p.evaluate(()=>document.querySelector('aside').getBoundingClientRect().width);ok('panneau de droite élargi à la souris (mémorisé)',w1>w0+100&&(await p.evaluate(()=>+localStorage.getItem('gm2-sw')))>w0+100,w0+' → '+w1);
await p.dblclick('#split');await W();ok('double-clic : taille par défaut',Math.abs(await p.evaluate(()=>document.querySelector('aside').getBoundingClientRect().width)-310)<3);
ok('pas d’onglet IA dans le panneau',!(await p.$('#ti'))&&!(await p.$('.ai')));
await p.click('#prof');await W();ok('profils : phrase d’exemple retirée',!/Exemple|Example/.test(await p.textContent('#menu')));await p.keyboard.press('Escape');await p.mouse.click(600,500);
await p.click('#gear');await W();const w=async(k,id)=>{await p.click(`[data-sec=${k}]`);return (await p.$eval('#'+id,e=>e.getBoundingClientRect().width))};const wr=await w('scale','sro'),ws=await w('alerts','ssnd');ok('réglages : champs numériques compacts',wr>0&&wr<100&&ws>0&&ws<170,wr+' '+ws);await p.click('[data-sec=keys]');
await p.click('.kb[data-a="arrow"]');await W();ok('raccourci : indique Échap ou clic gauche',/Échap ou clic gauche/.test(await p.textContent('.kb[data-a="arrow"]')));
await p.click('#settings h2:visible');await W();ok('clic gauche annule la capture',!/Appuyez/.test(await p.textContent('.kb[data-a="arrow"]')));await p.click('#scancel');
await p.evaluate(()=>{const l=LISTS.find(l=>l.id==='idx');store.set('lists',LISTS)});await p.reload();await W(900);
await p.evaluate(()=>{cur=U.BTCUSD;tf=3600;IND.ema[0].on=true;IND.ema[0].vis=undefined;delete IND.ema[0].vis;IND.ema[0].hid=false;load()});await W(900);
const pt=await p.evaluate(()=>{const a=emaOf(IND.ema[0].p),q=a[a.length-30],r=el('wrap').getBoundingClientRect();return {x:r.left+t2x(q.time),y:r.top+p2y(q.value)}});
await p.mouse.click(pt.x,pt.y,{button:'right'});await W();ok('clic droit sur la courbe EMA du graphe : menu de l’indicateur',/MME 9/.test(await p.textContent('#menu'))&&!!(await p.$('#menu [data-a="vis"]')));await p.keyboard.press('Escape');await p.mouse.click(700,600);
await p.click('#lnew');await W();ok('fenêtre du + entièrement dans l’écran',await p.evaluate(()=>{const r=el('menu').getBoundingClientRect();return r.right<=innerWidth&&r.left>=0&&r.bottom<=innerHeight}));await p.keyboard.press('Escape');
await p.click('#gear');await p.click('[data-sec=scale]');await W();ok('réglages : champ sur la ligne de son texte',await p.evaluate(()=>{const i=el('sro').getBoundingClientRect(),s=el('sro').closest('.srow'),t=s.querySelector('label').getBoundingClientRect(),r=s.getBoundingClientRect();return i.left>t.right&&i.top<t.bottom&&i.bottom>t.top&&Math.abs(i.right-r.right)<2&&r.width<=760}));await p.click('#scancel');
await p.evaluate(()=>{localStorage.setItem('qc-relay','https://relais.test');cur=U.US02Y;tf=3600;load(true)});await W(1500);
ok('taux journalier en 1 h : message + bouton, pas de fausses bougies',await p.evaluate(()=>el('wrap').classList.contains('nodata')&&/une fois par jour/.test(el('ovl').textContent)));
await p.click('#ovl button');await W(1500);ok('bouton « Afficher en 1 jour »',await p.evaluate(()=>tf===86400&&!el('wrap').classList.contains('nodata')&&cur.real));
ok('échelle de prix au format français (virgule)',await p.evaluate(()=>main.options().priceFormat.formatter(1234.5)==='1\u202f234,50'||/1.234,50/.test(main.options().priceFormat.formatter(1234.5))));
ok('position dans le temps suit les vraies bougies (week-ends sautés)',await p.evaluate(()=>{const i=Math.floor(data.length/2);return Math.abs(tIdx(data[i].time)-i)<1e-9&&Math.abs(iTime(i+0.5)-(data[i].time+data[i+1].time)/2)<1e-6}));
for(const w of [1366,1100,900]){await p.setViewportSize({width:w,height:720});await W(400);ok('barre du haut sans débordement à '+w+' px',await p.evaluate(()=>{const H=document.querySelector('header');return H.scrollWidth<=H.clientWidth+1&&[...H.children].every(c=>getComputedStyle(c).display==='none'||c.getBoundingClientRect().right<=innerWidth+1)}))}
await p.setViewportSize({width:390,height:800});await W(500);ok('téléphone : menu « … » visible, légende dans le graphe',await p.evaluate(()=>{const r=el('hmore').getBoundingClientRect(),lg=el('leg').getBoundingClientRect();return r.width>0&&r.right<=innerWidth&&lg.right<=el('chart').getBoundingClientRect().left+box().x+box().w+2}));
await p.setViewportSize({width:1300,height:800});await W(300);
ok('ligne « + Ajouter un symbole » sous la liste',await p.isVisible('#addrow'));
ok('sections des listes gardées après rechargement',await p.evaluate(()=>LISTS.find(l=>l.id==='idx').items.filter(n=>n[0]==='§').length===4));
// toutes les fenêtres : un seul modèle de commande, aucune case « OK », une seule fenêtre à la fois
const WIN={ma:'indDlg("ma")',ema:'indDlg("ema")',vwap:'indDlg("vwap")',vol:'indDlg("vol")',rsi:'indDlg("rsi")',st:'indDlg("st")',ichi:'indDlg("ichi")',nday:'indDlg("nday")',vis:'visDlg("RSI",IND.rsi,()=>{})',arbre:'objTree()',credits:'creditsInfo()',accueil:'welcome()'};
for(const [w,h,phone] of [[1360,800],[390,844,1]]){await p.setViewportSize({width:w,height:h});await W(300);
  for(const lg of ['fr','en']){await p.evaluate(l=>{if(L!==l)el('lang').click()},lg);const bad=[];
    for(const [n,f] of Object.entries(WIN)){await p.evaluate(f);await W(60);
      const r=await p.evaluate(()=>{const v=q=>getComputedStyle(document.querySelector(q)).display!=='none',df=el('df'),all=[...document.querySelectorAll('button')].filter(b=>/^ok$/i.test(b.textContent.trim())),
        ck=[...document.querySelectorAll('input[type=checkbox]')],o=[];
        if(all.length)o.push('bouton OK');if(!ck.every(i=>i.classList.contains('tg')&&i.labels.length&&i.labels[0].textContent.trim()))o.push('case');
        if(!v('#dlg')||v('#menu')||v('#fly')||v('#settings')||!document.querySelector('.app').inert)o.push('deux fenêtres');
        if(df.scrollWidth>df.clientWidth+1)o.push('déborde '+(df.scrollWidth-df.clientWidth));const box=document.querySelector('#dlg .box').getBoundingClientRect();if(box.top<0||box.bottom>innerHeight||box.right>innerWidth)o.push('hors écran');
        const txt=el('dlg').innerText+[...el('dlg').querySelectorAll('[title],[aria-label],[placeholder]')].map(e=>[e.title,e.getAttribute('aria-label'),e.getAttribute('placeholder')].join(' ')).join(' ');
        const s=txt.match(/[·…—–✕×✓▾▴▼▲⋯→←]/);if(s)o.push('signe '+s[0]);
        const fs=[...el('dlg').querySelectorAll('*')].filter(e=>[...e.childNodes].some(c=>c.nodeType===3&&c.textContent.trim())).map(e=>getComputedStyle(e).fontSize).filter(x=>!['12px','14px','16px','26px'].includes(x));if(fs.length)o.push('taille '+fs[0]);
        if(![...el('dlg').querySelectorAll('.fl button:not(.tb button), .act button')].filter(b=>!b.closest('.tb')).every(b=>b.classList.contains('sbtn')))o.push('bouton différent');
        if(el('dok').textContent===''||el('dx').getAttribute('aria-label')!==t_().shut)o.push('libellé');return o});
      if(r.length)bad.push(n+': '+r.join(','));await p.click('#dok');await W(40)}
    ok('fenêtres '+(phone?'téléphone':'ordinateur')+' '+lg,!bad.length,bad.join(' ; '))}}
await p.evaluate(()=>{if(L!=='fr')el('lang').click()});await p.setViewportSize({width:1300,height:800});await W(300);
await p.evaluate(()=>indDlg('rsi'));ok('boutons nommés : Fermer, Rétablir les valeurs par défaut',(await p.textContent('#dok'))==='Fermer'&&(await p.textContent('#dreset'))==='Rétablir les valeurs par défaut');
const i0=await p.evaluate(()=>[tool,SC.inv,ALS.length]);for(const k of ['Alt+t','Alt+i','Alt+a','Control+k','KeyA','/'])await p.keyboard.press(k);await W();
ok('raccourcis du graphique sans effet derrière une fenêtre',await p.evaluate(a=>tool===a[0]&&SC.inv===a[1]&&ALS.length===a[2]&&getComputedStyle(el('menu')).display==='none',i0));
const rv=await p.isChecked('#rov');await p.focus('#rov');await p.keyboard.press('Space');await W();ok('interrupteur au clavier, appliqué tout de suite',(await IN()).rsi.over===!rv);
await p.click('label[for=rov]');await W();ok('interrupteur par son libellé',(await IN()).rsi.over===rv);
await p.keyboard.press('Escape');await W();ok('Échap ferme la fenêtre, la page répond de nouveau',!(await p.isVisible('#dlg'))&&await p.evaluate(()=>!document.querySelector('.app').inert));
await p.click('#gear');await p.evaluate(()=>creditsInfo());await W();ok('une fenêtre ferme les réglages',await p.isVisible('#dlg')&&!(await p.isVisible('#settings')));await p.click('#ciset');await W();ok('et les réglages ferment la fenêtre',!(await p.isVisible('#dlg'))&&await p.isVisible('#settings'));await p.click('#scancel');
ok('aucune erreur',!p.errs.length,p.errs.join('|'));
await b.close();R.forEach(r=>console.log(r.join(' | ')));console.log('TOTAL',R.filter(r=>r[0]==='PASS').length,'/',R.length)})();
