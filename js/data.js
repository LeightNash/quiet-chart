/* Données réelles. Le navigateur de l'utilisateur appelle directement les fournisseurs gratuits :
   aucune donnée ne passe par un serveur du projet.
   - Binance pour la crypto (sans clé, adresses publiques « données de marché seulement »).
   - Twelve Data pour les actions US, les ETF et le forex (clé gratuite personnelle, saisie dans les réglages).
     Offre gratuite : 8 requêtes par minute et 800 par jour. Pas de flux continu : on interroge toutes les 1 à 2 minutes.
   - Yahoo Finance pour le CAC 40 et ses 40 valeurs, via le relais personnel de l'utilisateur (optionnel, voir RELAIS.md),
     car Yahoo refuse les appels directs depuis un navigateur. Cours différés d'environ 15 minutes.
   Les actifs sans fournisseur restent en données fictives (gen() dans app.js). */

const BN={
  rest:'https://data-api.binance.vision/api/v3',
  ws:'wss://data-stream.binance.vision',
  // Historique par WebSocket : l'adresse REST refuse d'être lue par un navigateur (CORS), le WebSocket non
  wsapi:'wss://ws-api.binance.com:443/ws-api/v3',
    // symbole de l'outil > paire Binance : toutes les cryptos de la liste (BTCUSD > BTCUSDT…)
  get map(){const m={};Object.values(U).forEach(s=>{if(s.s==='cr')m[s.n]=s.n.replace(/USD$/,'USDT')});return m}
};
// unités de temps natives de Binance (secondes > code)
const BNI={60:'1m',180:'3m',300:'5m',900:'15m',1800:'30m',3600:'1h',7200:'2h',14400:'4h',21600:'6h',28800:'8h',43200:'12h',86400:'1d',259200:'3d',604800:'1w',2592000:'1M'};

// Unité native à demander : la même si elle existe, sinon la plus grande qui divise l'unité voulue (ex. 45m > 15m)
function bnBase(sec){if(BNI[sec])return sec;return Object.keys(BNI).map(Number).filter(k=>k<sec&&k<86400*7&&sec%k===0).pop()||null}
// Début de la bougie qui contient « time » : semaine du lundi, mois du 1er, sinon multiple de la durée
function bucket(time,sec){if(sec===604800)return Math.floor((time-345600)/604800)*604800+345600;if(sec===2592000){const d=new Date(time*1000);return Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)/1000}return Math.floor(time/sec)*sec}
// Quand la page redevient visible (fenêtre ré-affichée), on rattrape tout de suite au lieu d'attendre le prochain tour
const onShow=f=>{let at=0;const h=()=>{if(!document.hidden&&Date.now()-at>20000){at=Date.now();f()}};document.addEventListener('visibilitychange',h);return()=>document.removeEventListener('visibilitychange',h)};
// Regroupe des bougies courtes en bougies plus longues
function aggregate(bars,sec){const o=[];bars.forEach(x=>{const t=bucket(x.time,sec),l=o[o.length-1];
  if(l&&l.time===t){l.high=Math.max(l.high,x.high);l.low=Math.min(l.low,x.low);l.close=x.close;l.vol+=x.vol}else o.push({...x,time:t})});return o}
// Fusionne une mise à jour en direct dans un tableau de bougies
function mergeBar(arr,k,sec){const t=bucket(k.time,sec),l=arr[arr.length-1];
  if(!l||t>l.time)arr.push({time:t,open:k.open,high:k.high,low:k.low,close:k.close,vol:k.vol});
  else if(t===l.time){l.high=Math.max(l.high,k.high);l.low=Math.min(l.low,k.low);l.close=k.close;l.vol=Math.max(l.vol,k.vol)}}  // jamais moins : la 1re bougie d'une période regroupée ne vaut pas le total

/* ---------- Twelve Data ---------- */
const TD={
  rest:'https://api.twelvedata.com',
  kinds:['us','etf','fx'],   // familles d'actifs couvertes par l'offre gratuite
  perMin:7,perDay:790,  // en crédits : 1 crédit par symbole demandé       // un peu sous les limites officielles (8 et 800)
  iv:{60:'1min',300:'5min',900:'15min',1800:'30min',2700:'45min',3600:'1h',7200:'2h',14400:'4h',86400:'1day',604800:'1week',2592000:'1month'},
  key(){try{return localStorage.getItem('qc-tdkey')||''}catch(e){return ''}},  // hors préfixe gm2- : jamais dans l'export
  sym(n){const s=U[n];if(!s||!TD.kinds.includes(s.s))return null;return s.s==='fx'?n.slice(0,3)+'/'+n.slice(3):n},
  base(sec){if(TD.iv[sec])return sec;return Object.keys(TD.iv).map(Number).filter(k=>k<sec&&k<604800&&sec%k===0).pop()||null},
  day(){const d=new Date().toISOString().slice(0,10);let o={d,n:0};try{const x=JSON.parse(localStorage.getItem('qc-tdday')||'null');if(x&&x.d===d)o=x}catch(e){}return o},
  used(){return TD.day().n},
  q:[],stamps:[],busy:false,pause:0,tm:null,
  // File d'attente : respecte 7 requêtes/minute ; prio 0 = graphe affiché, 1 = le reste
  call(params,prio=1){const w=String(params.symbol||'').split(',').length;return new Promise((ok,ko)=>{TD.q.push({params,prio,ok,ko,w});TD.q.sort((a,b)=>a.prio-b.prio);TD.pump()})},
  pump(){if(TD.busy||!TD.q.length)return;const now=Date.now();TD.stamps=TD.stamps.filter(t=>now-t<60000);
    const j0=TD.q[0];if(now<TD.pause||TD.stamps.length+j0.w>TD.perMin){const wait=now<TD.pause?TD.pause-now:60000-(now-(TD.stamps[TD.stamps.length+j0.w-TD.perMin-1]||now))+300;clearTimeout(TD.tm);TD.tm=setTimeout(()=>TD.pump(),Math.max(500,wait));return}
    const j=TD.q.shift(),d=TD.day();if(d.n+j.w>TD.perDay){j.ko(new Error('quota'));return TD.pump()}
    TD.busy=true;for(let i=0;i<j.w;i++)TD.stamps.push(now);d.n+=j.w;try{localStorage.setItem('qc-tdday',JSON.stringify(d))}catch(e){}
    const u=new URLSearchParams({...j.params,apikey:TD.key()});
    fetch(`${TD.rest}/${j.params.ep}?${u}`).then(r=>r.json()).then(x=>{if(x&&x.status==='error')throw new Error(x.code===401||x.code===403?'key':x.code===429?(/day|jour/i.test(x.message||'')?'quota':(TD.pause=Date.now()+61000,'minute')):(x.message||'error'));j.ok(x)}).catch(j.ko).finally(()=>{TD.busy=false;TD.pump()})},
  // "2026-12-18" ou "2026-12-18 15:30:00", en UTC
  t(s){const [d,h='00:00:00']=s.split(' ');const [y,m,dd]=d.split('-').map(Number),[hh,mm,ss]=h.split(':').map(Number);return Date.UTC(y,m-1,dd,hh,mm,ss||0)/1000},
  bars(x){return (x&&x.values||[]).map(v=>({time:TD.t(v.datetime),open:+v.open,high:+v.high,low:+v.low,close:+v.close,vol:+(v.volume||0)})).sort((a,b)=>a.time-b.time)},
  cache:{},
  // Réglage d'actualisation : mode 'auto' ou 'man', c = graphe (min), l = listes (min). Exporté avec la config (pas secret).
  rf(){let o={mode:'auto',c:5,l:15};try{const x=JSON.parse(localStorage.getItem('gm2-rf')||'null');if(x)o={...o,...x}}catch(e){}return o},
  setRf(o){try{localStorage.setItem('gm2-rf',JSON.stringify({...TD.rf(),...o}))}catch(e){}},
  // Symboles Twelve Data présents dans les listes de suivi
  tracked(){const all=(typeof LISTS!=='undefined'?LISTS.flatMap(l=>l.items):Object.keys(U));return [...new Set(all)].filter(n=>TD.sym(n)&&!(YH.url()&&YH.sym(n)))},
  // Séance de New York (9h30-16h, lundi-vendredi), sans les jours fériés
  usOpen(){const p=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short',hour:'numeric',minute:'numeric',hourCycle:'h23'}).formatToParts(new Date()),g=k=>(p.find(x=>x.type===k)||{}).value;
    if(['Sat','Sun'].includes(g('weekday')))return false;const m=+g('hour')*60+ +g('minute');return m>=570&&m<960},
  isOpen(n){const s=U[n];if(!s)return false;return s.s==='fx'?!TD.closed():TD.usOpen()},
  // Tickets disponibles par heure : ce qui reste aujourd'hui, réparti sur 8 h au plus (remise à zéro à minuit UTC)
  perHour(){const left=Math.max(0,TD.perDay-TD.used()),now=new Date(),h=(24-now.getUTCHours()-now.getUTCMinutes()/60);return left/Math.max(1,Math.min(8,h))},
  // Profils : [graphe (min), listes (min)], du plus réactif au plus économe
  PROF:{rt:[1,5],act:[1,15],bal:[5,15],eco:[15,30]},
  // Crédits par heure pour un réglage et n symboles suivis (marché ouvert, page visible)
  perH(c,l,n){return 60/c+n*60/l},
  plan(r=TD.rf()){if(r.mode==='man')return {c:r.c,l:r.l,auto:false,p:'man'};if(TD.PROF[r.mode])return {c:TD.PROF[r.mode][0],l:TD.PROF[r.mode][1],auto:false,p:r.mode};
    const n=TD.tracked().filter(TD.isOpen).length,ph=TD.perHour();if(!n&&TD.tracked().length)return {c:15,l:30,auto:true,p:'pause'};
    const p=['rt','act','bal','eco'].find(k=>TD.perH(...TD.PROF[k],n)<=ph);const [c,l]=p?TD.PROF[p]:[30,60];return {c,l,auto:true,p:p||'min'}},
  // Nombre de symboles possible pour un réglage, page ouverte 8 h par jour
  maxSyms(c,l){return Math.max(0,Math.floor((TD.perDay/8-60/c)*l/60))},
  async history(n,sec,prio){const s=TD.sym(n),b=TD.base(sec);if(!s||!b||!TD.key())return null;const k=n+'|'+sec,c=TD.cache[k];
    if(c&&Date.now()-c.at<Math.max(90000,TD.plan().c*60000))return c.bars.map(x=>({...x}));
    const x=await TD.call({ep:'time_series',symbol:s,interval:TD.iv[b],outputsize:5000 /* le maximum : 1 crédit par symbole quelle que soit la quantité */,order:'asc',timezone:'UTC'},prio);
    let bars=TD.bars(x);if(b!==sec)bars=aggregate(bars,sec);TD.cache[k]={at:Date.now(),bars:bars.map(x=>({...x}))};return bars},
  // marché fermé le week-end (actions US et forex) : inutile de dépenser des requêtes
  closed(){const d=new Date(),w=d.getUTCDay(),h=d.getUTCHours();return w===6||(w===0&&h<21)||(w===5&&h>=22)},
  live(n,sec,cb){const s=TD.sym(n),b=TD.base(sec);if(!s||!b||!TD.key())return()=>{};let dead=false,id,seen=(TD.cache[n+'|'+sec]||{}).at||Date.now();  // date des dernières bougies reçues
    const go=()=>{if(dead)return;const c=TD.plan().c;id=setTimeout(go,c*60000);if(document.hidden||!TD.isOpen(n))return;
      const at=Date.now(),size=Math.min(5000,Math.max(Math.ceil(c*60/b)+1,Math.ceil((at-seen)/1000/b)+2));
      TD.call({ep:'time_series',symbol:s,interval:TD.iv[b],outputsize:size,order:'asc',timezone:'UTC'},0).then(x=>{if(!dead){seen=at;TD.bars(x).forEach(cb)}}).catch(()=>{})};
    id=setTimeout(go,TD.plan().c*60000);const un=onShow(()=>{clearTimeout(id);go()});return()=>{dead=true;clearTimeout(id);un()}},
  last:{},
  qGet(){try{return JSON.parse(localStorage.getItem('qc-tdq')||'{}')}catch(e){return {}}},
  qSet(n,c,p){const o=TD.qGet();o[n]={t:Date.now(),c,p};try{localStorage.setItem('qc-tdq',JSON.stringify(o))}catch(e){}},
  // Chaque minute : les symboles des listes dont le prix a plus de « l » minutes, 5 au plus par passage.
  // Un symbole jamais chargé l'est une fois même marché fermé (dernier cours connu).
  tickers(names,cb){let dead=false;
    // Reprise des derniers prix connus (rechargement de la page) : affichés tout de suite, sans crédit
    const saved=TD.qGet();Object.entries(saved).forEach(([n,v])=>{if(U[n]&&TD.sym(n)&&v&&v.c){cb(n,v.c,v.p);TD.last[n]=v.t}});
    const go=()=>{if(dead||!TD.key()||document.hidden)return;const l=TD.plan().l*60000,now=Date.now();
      const due=TD.tracked().filter(n=>!TD.last[n]||(now-TD.last[n]>=l&&TD.isOpen(n))).slice(0,4);if(!due.length)return;
      due.forEach(n=>TD.last[n]=now);const part=due.map(n=>[n,TD.sym(n)]);
      TD.call({ep:'quote',symbol:part.map(x=>x[1]).join(',')},1).then(x=>{const one=part.length===1?{[part[0][1]]:x}:x;
        part.forEach(([n,s])=>{const q=one[s];if(q&&q.close){const c=+q.close,p=+(q.previous_close||q.open||q.close);TD.qSet(n,c,p);cb(n,c,p)}})}).catch(()=>{part.forEach(([n])=>delete TD.last[n])})};
    go();const id=setInterval(go,60000),un=onShow(go);return()=>{dead=true;clearInterval(id);un()}}
};

// Demande ponctuelle de bougies Binance par WebSocket (méthode « klines », sans clé)
function bnWsKlines(symbol,interval,limit,endTime){return new Promise((ok,ko)=>{let w,done=false;const end=(f,v)=>{if(done)return;done=true;clearTimeout(t);try{w.close()}catch(_){}f(v)};
  const t=setTimeout(()=>end(ko,new Error('timeout')),8000);
  try{w=new WebSocket(BN.wsapi)}catch(e){return end(ko,e)}
  w.onopen=()=>w.send(JSON.stringify({id:Date.now()%1e9,method:'klines',params:endTime?{symbol,interval,limit,endTime}:{symbol,interval,limit}}));
  w.onmessage=e=>{try{const j=JSON.parse(e.data);j.status===200&&Array.isArray(j.result)?end(ok,j.result):end(ko,new Error('binance '+j.status))}catch(x){end(ko,x)}};
  w.onerror=()=>end(ko,new Error('ws'));w.onclose=()=>end(ko,new Error('closed'))})}

const bnBars=a=>a.map(k=>({time:Math.floor(k[0]/1000),open:+k[1],high:+k[2],low:+k[3],close:+k[4],vol:+k[5]}));
// Pages de 1000 bougies en remontant depuis « end » (millisecondes, ou rien = maintenant) jusqu'à passer avant « from » (secondes)
// done : Binance n'a rien de plus ancien
async function bnPages(symbol,interval,end,from,max){let a=[],done=false;
  for(let i=0;i<max&&!done;i++){const p=await bnWsKlines(symbol,interval,1000,end);done=p.length<1000;a=p.concat(a);if(!p.length||p[0][0]/1000<=from)break;end=p[0][0]-1}
  return {bars:bnBars(a),done}}

/* ---------- Yahoo via le relais personnel (CAC 40) ---------- */
const YH={
  iv:{60:'1m',120:'2m',300:'5m',900:'15m',1800:'30m',3600:'60m',5400:'90m',86400:'1d',604800:'1wk',2592000:'1mo'},
  url(){try{return (localStorage.getItem('qc-relay')||'').trim().replace(/\/+$/,'')}catch(e){return ''}},  // hors gm2- : pas dans l'export
  // Symbole Yahoo pour un actif de Quiet Chart (null si Yahoo ne sert pas pour cet actif)
  MAP:{CAC40:'^FCHI',US500:'^GSPC',US100:'^NDX',US30:'^DJI',DAX:'^GDAXI',FTSE100:'^FTSE',EU50:'^STOXX50E',NIKKEI:'^N225',HSI:'^HSI',SSEC:'000001.SS',CSI300:'000300.SS',NIFTY:'^NSEI',SENSEX:'^BSESN',VIX:'^VIX',DXY:'DX-Y.NYB',GOLD:'GC=F',OIL:'CL=F',US03M:'^IRX',ESF:'ES=F',NQF:'NQ=F',YMF:'YM=F',RTYF:'RTY=F',NKDF:'NKD=F',US05Y:'^FVX',US10Y:'^TNX',US30Y:'^TYX'},
  sym(n){const s=U[n];if(!s)return null;if(YH.MAP[n])return YH.MAP[n];if(s.s==='fr')return n==='MT'?'MT.AS':n+'.PA';if(s.s==='us'||s.s==='etf')return n.replace('.','-');return null},
  // Séances (fuseau, ouverture et fermeture en minutes), jours fériés ignorés. h24 = toute la semaine.
  SESS:{paris:['Europe/Paris',540,1060],ny:['America/New_York',570,960],tokyo:['Asia/Tokyo',540,930],hk:['Asia/Hong_Kong',570,960],sh:['Asia/Shanghai',570,900],in:['Asia/Kolkata',555,930],h24:['UTC',0,1440]},
  sess(n){const s=U[n]||{};if(s.s==='fr'||['CAC40','DAX','FTSE100','EU50'].includes(n))return 'paris';if(n==='NIKKEI')return 'tokyo';if(n==='HSI')return 'hk';if(['SSEC','CSI300'].includes(n))return 'sh';if(['NIFTY','SENSEX'].includes(n))return 'in';if(['DXY','GOLD','OIL','VIX'].includes(n))return 'h24';if((U[n]||{}).s==='fut')return 'cme';return 'ny'},
  base(sec){if(sec===604800)return 86400;if(YH.iv[sec])return sec;return Object.keys(YH.iv).map(Number).filter(k=>k<sec&&k<86400&&sec%k===0).pop()||(sec>86400?86400:null)},
  // La plus longue période que Yahoo permet (1 min : 5 j ; moins d'1 h et 90 min : 1 mois ; 1 h : 2 ans ; jour : 10 ans)
  // Hebdo : 10 ans de journalier regroupés (Yahoo dégrade « max » en bougies de 1 ou 3 mois)
  range(b){return b===2592000?'max':b===60?'5d':b<3600||b===5400?'1mo':b<86400?'2y':'10y'},
  // Séance de Paris : 9h-17h35, lundi-vendredi (jours fériés ignorés)
  isOpen(n){if(YH.sess(n)==='cme')return YH.cme();const [tz,a,b]=YH.SESS[YH.sess(n)];const p=new Intl.DateTimeFormat('en-US',{timeZone:tz,weekday:'short',hour:'numeric',minute:'numeric',hourCycle:'h23'}).formatToParts(new Date()),g=k=>(p.find(x=>x.type===k)||{}).value;
    if(['Sat','Sun'].includes(g('weekday')))return false;const m=+g('hour')*60+ +g('minute');return m>=a&&m<b},
  open(){return YH.isOpen('CAC40')},
  // Futures (CME, heure de New York) : du dimanche 18 h au vendredi 17 h, avec une pause de 17 h à 18 h chaque jour
  cme(){const p=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short',hour:'numeric',minute:'numeric',hourCycle:'h23'}).formatToParts(new Date()),g=k=>(p.find(x=>x.type===k)||{}).value;
    const d=g('weekday'),h=+g('hour');if(d==='Sat')return false;if(d==='Sun')return h>=18;if(d==='Fri')return h<17;return h!==17},
  async get(path){const r=await fetch(YH.url()+path);if(!r.ok)throw new Error(r.status===400?'relay-refused':'relay '+r.status);return r.json()},
  async ping(u){const r=await fetch(u.trim().replace(/\/+$/,'')+'/ping');const j=await r.json();if(!j||j.app!=='quiet-chart-relais')throw new Error('not-relay');return j},
  bars(j,daily){const x=j&&j.chart&&j.chart.result&&j.chart.result[0];if(!x||!x.timestamp)return [];const q=x.indicators.quote[0],o=[];
    // Yahoo laisse parfois la bougie du jour sans clôture (indices asiatiques) : on la complète avec le dernier cours connu
    const L=x.timestamp.length-1,M=x.meta||{};if(L>=0&&q.close[L]==null&&M.regularMarketPrice!=null&&M.regularMarketTime>=x.timestamp[L]){const pc=q.close.slice(0,L).filter(v=>v!=null).pop();
      q.close[L]=M.regularMarketPrice;q.open[L]=q.open[L]??pc??M.regularMarketPrice;q.high[L]=q.high[L]??Math.max(M.regularMarketDayHigh??-Infinity,q.open[L],q.close[L]);q.low[L]=q.low[L]??Math.min(M.regularMarketDayLow??Infinity,q.open[L],q.close[L])}
    x.timestamp.forEach((t,i)=>{if(q.close[i]==null||q.open[i]==null)return;o.push({time:daily?Math.floor((t+(M.gmtoffset||0)+10800)/86400)*86400:t,  /* +3 h : le changement d'heure ne fait pas reculer d'un jour */open:q.open[i],high:q.high[i],low:q.low[i],close:q.close[i],vol:q.volume[i]||0})});
    const m=[];o.forEach(b=>{const l=m[m.length-1];if(l&&l.time===b.time)Object.assign(l,b);else if(!l||b.time>l.time)m.push(b)});return m},
  cache:{},
  async history(n,sec){const s=YH.sym(n),b=YH.base(sec);if(!s||!b||!YH.url())return null;const k=n+'|'+sec,c=YH.cache[k];
    if(c&&Date.now()-c.at<60000)return c.bars.map(x=>({...x}));
    let j=await YH.get(`/c?s=${encodeURIComponent(s)}&i=${YH.iv[b]}&r=${YH.range(b)}`);
    const g=j&&j.chart&&j.chart.result&&j.chart.result[0]&&j.chart.result[0].meta.dataGranularity;if(b>=86400&&g&&g!==YH.iv[b])j=await YH.get(`/c?s=${encodeURIComponent(s)}&i=${YH.iv[b]}&r=10y`);
    let bars=YH.bars(j,b>=86400);bars=aggregate(bars,sec);  // toujours : Yahoo ajoute une bougie de clôture décalée (17h30 à Paris) et date le mois en cours au jour près
    if(!bars.length)throw new Error('empty');
    YH.cache[k]={at:Date.now(),bars:bars.map(x=>({...x}))};return bars},
  live(n,sec,cb){const s=YH.sym(n),b=YH.base(sec);if(!s||!b||!YH.url())return()=>{};let dead=false,seen=Date.now();
    // toutes les bougies reçues sont transmises (les anciennes sont ignorées) : rien ne manque après une page cachée
    const go=()=>{if(dead||document.hidden||!YH.isOpen(n))return;const at=Date.now(),days=(at-seen)/86400000,r=days<1/288?'1d':days<5||b===60?'5d':'1mo';  // « 1d » = la séance du jour seulement : après plus de 5 min sans réponse, on reprend aussi la veille
      YH.get(`/c?s=${encodeURIComponent(s)}&i=${YH.iv[b]}&r=${r}`).then(j=>{if(!dead){seen=at;YH.bars(j,b>=86400).forEach(cb)}}).catch(()=>{})};
    const id=setInterval(go,60000),un=onShow(go);return()=>{dead=true;clearInterval(id);un()}},
  // Prix des listes (0 crédit) : par paquets de 40 symboles, toutes les 5 minutes, seulement les marchés ouverts.
  // Au premier passage, tout est chargé une fois (dernier cours connu). Les actions US passent ici si le relais est installé.
  tickers(names,cb){const list=names.filter(n=>YH.sym(n));if(!list.length)return()=>{};let dead=false,first=true;
    try{const sv=JSON.parse(localStorage.getItem('qc-yq')||'{}');list.forEach(n=>{const v=sv[n];if(v&&v.c)cb(n,v.c,v.p)})}catch(e){}
    const go=()=>{if(dead||!YH.url()||document.hidden)return;const todo=first?list:list.filter(YH.isOpen);first=false;
      for(let i=0;i<todo.length;i+=40){const part=todo.slice(i,i+40);
        YH.get('/q?s='+part.map(n=>encodeURIComponent(YH.sym(n))).join(',')).then(o=>{let sv={};try{sv=JSON.parse(localStorage.getItem('qc-yq')||'{}')}catch(e){}
          part.forEach(n=>{const q=o[YH.sym(n)];if(q&&q.c){cb(n,+q.c,+(q.p||q.c));sv[n]={c:+q.c,p:+(q.p||q.c)}}});try{localStorage.setItem('qc-yq',JSON.stringify(sv))}catch(e){}}).catch(()=>{})}};
    go();const id=setInterval(go,5*60000),un=onShow(go);return()=>{dead=true;clearInterval(id);un()}}
};

/* ---------- Trésor américain via le relais (taux 2 ans et 20 ans, une valeur par jour) ---------- */
const TSY={
  col:{US02Y:'2 Yr',US20Y:'20 Yr'},
  has(n){return !!TSY.col[n]},
  data:null,at:0,
  // Lit l'année en cours et la précédente (environ 500 jours ouvrés). Gardé 6 h en mémoire.
  async rows(){if(TSY.data&&TSY.u===YH.url()&&Date.now()-TSY.at<6*3600000)return TSY.data;const y=new Date().getUTCFullYear();
    const txt=await Promise.all([y-1,y].map(a=>fetch(YH.url()+'/t?y='+a).then(r=>{if(!r.ok)throw new Error(r.status===404||r.status===400?'relay-old':'relay '+r.status);return r.text()})));
    const out=[];txt.forEach(t=>{const L=t.trim().split(/\r?\n/);const H=L.shift().split(',').map(h=>h.replace(/"/g,'').trim());
      L.forEach(l=>{const c=l.split(','),[m,d,yy]=c[0].replace(/"/g,'').split('/').map(Number);if(!yy)return;const o={time:Date.UTC(yy,m-1,d)/1000};H.forEach((h,i)=>{if(i)o[h]=c[i]===''?null:+c[i]});out.push(o)})});
    out.sort((a,b)=>a.time-b.time);const uniq=out.filter((x,i)=>!i||x.time!==out[i-1].time);if(!uniq.length)throw new Error('empty');
    TSY.data=uniq;TSY.at=Date.now();TSY.u=YH.url();return uniq},
  async history(n,sec){if(sec<86400)throw new Error('daily');const col=TSY.col[n],r=(await TSY.rows()).filter(x=>x[col]!=null);
    let prev=null;const bars=r.map(x=>{const v=x[col],o=prev==null?v:prev;prev=v;return {time:x.time,open:o,high:Math.max(o,v),low:Math.min(o,v),close:v,vol:0}});
    if(!bars.length)throw new Error('empty');return sec===86400?bars:aggregate(bars,sec)},
  tickers(names,cb){const list=names.filter(TSY.has);if(!list.length||!YH.url())return()=>{};
    const go=()=>TSY.rows().then(r=>list.forEach(n=>{const v=r.filter(x=>x[TSY.col[n]]!=null);if(v.length>1)cb(n,v[v.length-1][TSY.col[n]],v[v.length-2][TSY.col[n]])})).catch(()=>{});
    go();const id=setInterval(go,3*3600000);return()=>clearInterval(id)}
};

const DATA={
  // Nom du fournisseur pour ce symbole, ou null (données fictives)
  // Graphe : Binance pour la crypto ; Twelve Data (plus réactif) pour actions US et forex si clé ; sinon le relais (Yahoo, Trésor US)
  src(n){if(BN.map[n])return 'Binance';if(TSY.has(n))return YH.url()?'Trésor US':null;if(TD.sym(n)&&TD.key())return 'Twelve Data';if(YH.sym(n)&&YH.url())return 'Yahoo';return null},
  // true si l'actif deviendrait réel avec le relais
  needRelay(n){return (!!YH.sym(n)||TSY.has(n))&&!YH.url()&&!(TD.sym(n)&&TD.key())},
  // true si l'actif deviendrait réel avec une clé Twelve Data
  needKey(n){return !!TD.sym(n)&&!TD.key()&&!(YH.url()&&YH.sym(n))},

  // Historique : environ 500 bougies. Renvoie null si le symbole n'a pas de fournisseur.
  async history(n,sec,prio=1){const src=DATA.src(n);if(src==='Trésor US')return TSY.history(n,sec);if(src==='Yahoo')return YH.history(n,sec);if(src==='Twelve Data')return TD.history(n,sec,prio);if(!BN.map[n])return null;const s=BN.map[n],base=bnBase(sec);if(!base)return null;
    const lim=base>=86400?1000:Math.min(1000,Math.ceil(500*sec/base));
    let a;try{a=await bnWsKlines(s,BNI[base],lim)}catch(e){
      const r=await fetch(`${BN.rest}/klines?symbol=${s}&interval=${BNI[base]}&limit=${lim}`);  // secours
      if(!r.ok)throw new Error('HTTP '+r.status);a=await r.json()}
    if(!Array.isArray(a))throw new Error('format');
    // Jour et plus : on remonte jusqu'au début de Binance (2017), par pages de 1000 bougies
    if(base>=86400){for(let i=0;i<5&&a.length&&a.length%1000===0;i++){try{const older=await bnWsKlines(s,BNI[base],1000,a[0][0]-1);if(!older.length)break;a=older.concat(a)}catch(e){break}}}
    let bars=bnBars(a);
    if(base>=86400)bars=await DATA.olderCrypto(n,bars,base);
    return base===sec?bars:aggregate(bars,sec)},
  // Avant 2017 (ouverture de Binance) : historique Yahoo via le relais, s'il est installé (ex. BTC-USD depuis 2014)
  async olderCrypto(n,bars,base){const iv={86400:'1d',604800:'1wk',2592000:'1mo'}[base];if(!iv||!YH.url()||!bars.length)return bars;try{
      const j=await YH.get(`/c?s=${encodeURIComponent(n.replace(/USD$/,'-USD'))}&i=${iv}&r=max`);const old=YH.bars(j,true).filter(x=>x.time<bars[0].time);
      return old.length?old.concat(bars):bars}catch(e){return bars}},

  // Historique plus ancien, à la demande : Binance seulement (au jour et plus, tout est déjà chargé au départ)
  canOlder(n,sec){return DATA.src(n)==='Binance'&&bnBase(sec)<86400},
  // Bougies jusqu'à « first » (début de la 1re bougie affichée). Unité regroupée : la 1re bougie est redemandée, elle pouvait être incomplète.
  async older(n,sec,first){const base=bnBase(sec),end=(base===sec?first:first+sec)*1000-1;
    const r=await bnPages(BN.map[n],BNI[base],end,first-sec,8);
    return {bars:(base===sec?r.bars:aggregate(r.bars,sec)).filter(x=>x.time<=first),done:r.done}},

  // Direct : appelle cb(bougie) à chaque mise à jour (environ une par seconde). Renvoie une fonction pour arrêter.
  // lost() : coupure trop longue pour être rattrapée, il faut recharger l'historique.
  live(n,sec,cb,lost){const src=DATA.src(n);if(src==='Trésor US')return()=>{};if(src==='Yahoo')return YH.live(n,sec,cb);if(src==='Twelve Data')return TD.live(n,sec,cb);if(!BN.map[n])return()=>{};const s=BN.map[n],base=bnBase(sec);if(!base)return()=>{};
    let ws,dead=false,tries=0,queue=null,last=Date.now()/1000,heard=Date.now();  // last : heure de la dernière bougie reçue
    const give=k=>{last=k.time;cb(k)};
    // Après une reconnexion : on demande les bougies manquées avant de reprendre le direct (aucun trou)
    const fill=async sock=>{const wait=queue=[];try{const from=bucket(last,sec),r=await bnPages(s,BNI[base],undefined,from,10);if(dead||sock!==ws)return;
        queue=null;if(!r.done&&r.bars[0].time>from){if(lost)lost();return}
        aggregate(r.bars.filter(x=>x.time>=from),sec).forEach(give);wait.forEach(give)}
      catch(e){if(sock===ws)sock.close()}};  // échec : on reconnecte et on recommence
    const open=()=>{if(dead)return;let sock;try{sock=ws=new WebSocket(`${BN.ws}/ws/${s.toLowerCase()}@kline_${BNI[base]}`)}catch(e){return}
      const again=tries++>0;queue=null;heard=Date.now();
      sock.onopen=()=>{if(again)fill(sock)};
      sock.onmessage=e=>{if(sock!==ws)return;try{const k=JSON.parse(e.data).k;if(!k)return;heard=Date.now();const x={time:Math.floor(k.t/1000),open:+k.o,high:+k.h,low:+k.l,close:+k.c,vol:+k.v};if(queue)queue.push(x);else give(x)}catch(_){}};
      sock.onclose=()=>{if(!dead&&sock===ws)setTimeout(open,3000)}};
    open();
    // page revenue et flux muet (PC sorti de veille) : on n'attend pas que le navigateur s'en aperçoive
    const un=onShow(()=>{if(Date.now()-heard<15000)return;const old=ws;open();try{old.close()}catch(_){}});
    return()=>{dead=true;un();try{ws&&ws.close()}catch(_){}}},

  // Prix de la liste de suivi : cb(symbole, dernier prix, prix d'il y a 24 h). Renvoie une fonction pour arrêter.
  tickers(names,cb){const offs=[TD.tickers(names,cb),DATA.bnTickers(names,cb),YH.tickers(names,cb),TSY.tickers(names,cb)];return()=>offs.forEach(f=>f())},
  bnTickers(names,cb){const back={};names.forEach(n=>{if(BN.map[n])back[BN.map[n]]=n});const pairs=Object.keys(back);if(!pairs.length)return()=>{};
    let ws,dead=false;
    const open=()=>{if(dead)return;try{ws=new WebSocket(`${BN.ws}/stream?streams=${pairs.map(p=>p.toLowerCase()+'@miniTicker').join('/')}`)}catch(e){return}
      ws.onmessage=e=>{try{const d=JSON.parse(e.data).data;if(d&&back[d.s])cb(back[d.s],+d.c,+d.o)}catch(_){}};
      ws.onclose=()=>{if(!dead)setTimeout(open,3000)}};
    open();return()=>{dead=true;try{ws&&ws.close()}catch(_){}}}
};
