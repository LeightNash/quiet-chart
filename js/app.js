/* Logique de l’application : graphe, dessins, alertes, indicateurs, listes, réglages.
   Voir CLAUDE.md pour la carte des sections. */
const LC=LightweightCharts;
const store={get(k,d){try{const v=localStorage.getItem('gm2-'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('gm2-'+k,JSON.stringify(v))}catch(e){}}};
const DEFP={tz:'local',notif:false,snd:'bell',up:'#22c55e',down:'#ef4444',grid:false,cd:true,left:false,pl:false,ro:8,mins:2,maxs:40,fol:true,fle:true,mt:10,mb:8};
const DEFI={ema:[{p:9,on:false,c:'#26a69a'},{p:21,on:false,c:'#ef5350'},{p:55,on:false,c:'#ff9800'}],ichi:{on:false,t:9,k:26,s:52,cloud:true},nday:{on:false,c:'#787b86'},ma:[{p:20,on:false,c:'#f0b90b'},{p:50,on:false,c:'#2962ff'},{p:200,on:true,c:'#7e57c2'}],rsi:{on:false,p:14,c:'#7e57c2',over:false},st:{on:false,k:14,s:3,d:3},vol:{on:false,pane:false,up:'',down:'',op:35},vwap:{on:false,anc:0,src:'hlc3',bands:true,mult:1,hideD:true}};
let KEYS=null,L=store.get('lang','fr'),M=store.get('mode','dark'),P={...DEFP,...store.get('prefs',{})},IND=store.get('ind',DEFI),ALS=store.get('alerts',[]),DR=store.get('draw',{});
IND.vwap=IND.vwap||{...DEFI.vwap};IND.ema=IND.ema||JSON.parse(JSON.stringify(DEFI.ema));IND.ichi={...DEFI.ichi,...IND.ichi};IND.nday={...DEFI.nday,...IND.nday};IND.vol={...DEFI.vol,...IND.vol};IND.rsi={...DEFI.rsi,...IND.rsi};
const FIRST=(()=>{try{return !localStorage.getItem('qc-welcome')&&!localStorage.getItem('gm2-lists')}catch(e){return false}})();
let LISTS=store.get('lists',null)||Object.keys(DEFL).map(k=>({id:k,items:[...DEFL[k]]}));
// Listes enregistrées avant l'ajout du CAC 40 complet et des 20 cryptos : on les complète une seule fois
LISTS.forEach(l=>{const k=l.items.length;l.items=l.items.filter(n=>U[n]||(typeof n==='string'&&n[0]==='§'));if(l.items.length!==k)store.set('lists',LISTS)});
if((store.get('lv',1))<4){if(!LISTS.some(l=>l.id==='fut'))LISTS.push({id:'fut',items:[...DEFL.fut]});LISTS.forEach(l=>{if(['fr','cr','idx','us','rt'].includes(l.id)){l.items=[...new Set([...l.items.filter(n=>U[n]),...DEFL[l.id]])]}});store.set('lists',LISTS);store.set('lv',4)}
if((store.get('lv',1))<5){const S=T[L].secdef,ix=LISTS.find(l=>l.id==='idx');if(ix){const g={eu:['CAC40','DAX','FTSE100','EU50'],us:['US500','US100','US30','VIX','SPY','QQQ'],as:['NIKKEI','HSI','SSEC','CSI300','NIFTY','SENSEX'],cm:['DXY','GOLD','OIL']},seen=new Set(),out=[];Object.entries(g).forEach(([k,a])=>{const it=a.filter(n=>ix.items.includes(n));if(it.length){out.push('§'+S[k],...it);it.forEach(n=>seen.add(n))}});out.push(...ix.items.filter(n=>!seen.has(n)));ix.items=out}
  const os=store.get('lsort',null);if(os&&os.k)LISTS.forEach(l=>l.sort={...os});localStorage.removeItem('gm2-lsort');store.set('lists',LISTS);store.set('lv',5)}
let LIST=store.get('list','fav');
let TFL=store.get('tfl',[1800,14400,86400,604800,2592000]),tf=store.get('tf',86400),rg=-1,cur=U[store.get('sym','CAC40')]||U.CAC40,ctype=0,data=[],tab='w',SC={auto:true,'%':false,log:false,inv:false};
let meas=null,tool='cur',magnet=false,hidden=false,D=[],sel=null,temp=null,drag=null,hist=[],hi=-1;

const rnd=seed=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const gauss=r=>{let u=r()||1e-9,v=r();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v)};
// Format des prix sur l'échelle : virgule et espaces en français, comme le reste de la page
const PF=d=>({type:'custom',formatter:v=>fmt(v,d),minMove:1/10**d});
const fmt=(x,d)=>x.toLocaleString(L==='fr'?'fr-FR':'en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* Icônes de l'interface : un seul jeu, même trait (viewBox 24, currentColor) */
const IC={x:'<path d="M6 6l12 12M18 6L6 18"/>',up:'<path d="M6 15l6-6 6 6"/>',down:'<path d="M6 9l6 6 6-6"/>',right:'<path d="M9 6l6 6-6 6"/>',plus:'<path d="M12 5v14M5 12h14"/>',check:'<path d="M5 12l5 5 9-10"/>',dots:'<path d="M5 12h.01M12 12h.01M19 12h.01" style="stroke-width:2.5"/>',
  eye:'<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',eyeoff:'<path d="M3 3l18 18"/><path d="M10.6 6.1A9 9 0 0121 12a13 13 0 01-2.4 3.2M6.6 6.6A13 13 0 003 12s3.5 6 9 6a8 8 0 004-1"/>',
  sortup:'<path d="M12 19V5M6 11l6-6 6 6"/>',sortdown:'<path d="M12 5v14M6 13l6 6 6-6"/>',invert:'<path d="M8 20V4M4 8l4-4 4 4M16 4v16M12 16l4 4 4-4"/>',reset:'<path d="M4 12a8 8 0 1 0 2.4-5.7M5 3v4h4"/>',ext:'<path d="M7 17L17 7M9 7h8v8"/>',
  bell:'<path d="M6 8a6 6 0 0112 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 003.4 0"/>',trash:'<path d="M5 7h14M9 7V5h6v2M7 7l1 13h8l1-13"/>'};
const ico=n=>`<svg class="ic" data-i="${n}" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
const el=id=>document.getElementById(id);
const px=s=>s.live??s.p;
const t_=()=>T[L];
const lname=l=>l.name||t_().lists[l.id]||l.id;

function gen(s,sec){
  let h=0;for(const ch of s.n)h=h*31+ch.charCodeAt(0)|0;
  const r=rnd(h+sec),n=500,now=Math.floor(Date.now()/1000/sec)*sec,k=Math.sqrt(sec/3600);
  let c=s.p,out=[];
  for(let i=n-1;i>=0;i--){
    const o=c,ch=(gauss(r)*s.v*k+s.v*k*.03)*c;c=Math.max(o+ch,s.p*.1);
    const hi_=Math.max(o,c)*(1+Math.abs(gauss(r))*s.v*k*.5),lo=Math.min(o,c)*(1-Math.abs(gauss(r))*s.v*k*.5);
    out.push({time:now-i*sec,open:o,high:hi_,low:lo,close:c,vol:Math.round((.5+r()+Math.abs(ch/c)/s.v*.6)*1e4)});
  }
  const f=px(s)/out[n-1].close;
  out.forEach(b=>{b.open*=f;b.high*=f;b.low*=f;b.close*=f});
  return out;
}

/* ---------- Graphique ---------- */
const cssv=k=>getComputedStyle(document.documentElement).getPropertyValue(k).trim();
const chart=LC.createChart(el('chart'),{autoSize:true,crosshair:{mode:LC.CrosshairMode.Normal},
  timeScale:{timeVisible:true,rightOffset:8,minBarSpacing:2,maxBarSpacing:40,fixLeftEdge:true,lockVisibleTimeRangeOnResize:true,shiftVisibleRangeOnNewBar:true},
  rightPriceScale:{scaleMargins:{top:.1,bottom:.08}},leftPriceScale:{scaleMargins:{top:.1,bottom:.08}}});
let main=null,indS=[];
const PS=()=>P.left?'left':'right';

function skin(){
  const R=document.documentElement.style;R.setProperty('--up',P.up);R.setProperty('--down',P.down);
  const bg=cssv('--bg'),mu=cssv('--mute'),gr=P.grid?cssv('--grid'):'transparent',ln=cssv('--line');
  chart.applyOptions({layout:{attributionLogo:false,background:{color:bg},textColor:mu,fontFamily:'Inter,system-ui,sans-serif',panes:{separatorColor:ln}},grid:{vertLines:{color:gr},horzLines:{color:gr}},
    crosshair:{mode:LC.CrosshairMode.Normal,vertLine:{color:mu,labelBackgroundColor:'#4a5068'},horzLine:{color:mu,labelBackgroundColor:'#4a5068'}},
    rightPriceScale:{visible:!P.left,borderColor:ln},leftPriceScale:{visible:P.left,borderColor:ln},timeScale:{borderColor:ln}});
  const sm={scaleMargins:{top:P.mt/100,bottom:P.mb/100}};chart.applyOptions({timeScale:{rightOffset:P.ro,minBarSpacing:P.mins,maxBarSpacing:P.maxs,shiftVisibleRangeOnNewBar:P.fol,fixLeftEdge:P.fle},rightPriceScale:sm,leftPriceScale:sm});
  chart.applyOptions({localization:locOpts(tf),timeScale:{tickMarkFormatter:tickFmt}});
  chart.priceScale(PS(),0).applyOptions({mode:typeof cmpS!=='undefined'&&cmpS.length?2:SC.log?1:0,invertScale:SC.inv});
  if(typeof skinSubs==='function')skinSubs();
  if(main)main.applyOptions({priceScaleId:PS(),priceLineVisible:P.pl,...(ctype===2?{color:'#2962ff'}:{upColor:P.up,downColor:P.down,wickUpColor:P.up,wickDownColor:P.down,borderUpColor:P.up,borderDownColor:P.down})});
  indS.forEach(s=>{if(s._pane===0&&!s._vol)s.applyOptions({priceScaleId:PS()})});
}
function makeMain(){
  indS.forEach(s=>chart.removeSeries(s));indS=[];  // retirer les indicateurs d'abord (buildInd les recrée juste après) : leurs anciennes dates gênent la nouvelle série
  if(main)chart.removeSeries(main);
  const o={priceFormat:PF(cur.d),priceScaleId:PS()};
  main=ctype===0?chart.addSeries(LC.CandlestickSeries,{borderVisible:false,...o},0):ctype===1?chart.addSeries(LC.BarSeries,{thinBars:false,...o},0):chart.addSeries(LC.LineSeries,{lineWidth:2,...o},0);
  skin();
  main.setData(mainPts());
}
const mainPts=()=>ctype===2?data.map(b=>({time:b.time,value:b.close})):data.map(({time,open,high,low,close})=>({time,open,high,low,close}));

/* ---------- Indicateurs ---------- */
const sma=(a,p)=>{const o=[];let s=0;a.forEach((x,i)=>{s+=x.value;if(i>=p)s-=a[i-p].value;if(i>=p-1)o.push({time:x.time,value:s/p})});return o};
const maOf=p=>sma(data.map(b=>({time:b.time,value:b.close})),p);
function rsiOf(p){const o=[];let g=0,l=0;for(let i=1;i<data.length;i++){const ch=data[i].close-data[i-1].close,G=Math.max(ch,0),Lo=Math.max(-ch,0);
  if(i<=p){g+=G;l+=Lo;if(i<p)continue;g/=p;l/=p}else{g=(g*(p-1)+G)/p;l=(l*(p-1)+Lo)/p}
  o.push({time:data[i].time,value:l===0?100:100-100/(1+g/l)})}return o}
function stOf(k,s,d){const raw=[];for(let i=k-1;i<data.length;i++){let H=-Infinity,Lo=Infinity;for(let j=i-k+1;j<=i;j++){H=Math.max(H,data[j].high);Lo=Math.min(Lo,data[j].low)}
  raw.push({time:data[i].time,value:H===Lo?50:(data[i].close-Lo)/(H-Lo)*100})}const K=sma(raw,s);return[K,sma(K,d)]}
function vwapOf(){const V=IND.vwap,o=[[],[],[]];let key=null,pv=0,vv=0,p2=0;
  data.forEach(b=>{const dt=new Date(b.time*1000),k=V.anc===0?dt.getFullYear()*400+dt.getMonth()*32+dt.getDate():V.anc===1?Math.floor((b.time/86400+3)/7):dt.getFullYear()*12+dt.getMonth();
    if(k!==key){key=k;pv=vv=p2=0}
    const x=V.src==='close'?b.close:V.src==='hl2'?(b.high+b.low)/2:V.src==='ohlc4'?(b.open+b.high+b.low+b.close)/4:(b.high+b.low+b.close)/3;
    pv+=x*b.vol;vv+=b.vol;p2+=x*x*b.vol;const w=pv/vv,sd=Math.sqrt(Math.max(0,p2/vv-w*w));
    o[0].push({time:b.time,value:w});o[1].push({time:b.time,value:w+V.mult*sd});o[2].push({time:b.time,value:w-V.mult*sd})});return o}
const vwapOn=()=>IND.vwap.on&&!IND.vwap.hid&&visOK(IND.vwap.vis)&&!(IND.vwap.hideD&&tf>=86400);
const emaOf=p=>{const o=[],k=2/(p+1);let e=null;data.forEach((b,i)=>{e=e==null?b.close:b.close*k+e*(1-k);if(i>=p-1)o.push({time:b.time,value:e})});return o};
// Ichimoku : Tenkan, Kijun, Chikou (décalée en arrière), Senkou A et B (décalées en avant, le nuage)
function ichiOf(){const I=IND.ichi,n=data.length,mid=(i,p)=>{let H=-Infinity,Lo=Infinity;for(let j=Math.max(0,i-p+1);j<=i;j++){H=Math.max(H,data[j].high);Lo=Math.min(Lo,data[j].low)}return(H+Lo)/2};
  const T=[],K=[],C=[],A=[],B=[],tAt=i=>i<n?data[i].time:data[n-1].time+(i-n+1)*sec();
  for(let i=0;i<n;i++){const t=mid(i,I.t),k=mid(i,I.k);if(i>=I.t-1)T.push({time:data[i].time,value:t});if(i>=I.k-1)K.push({time:data[i].time,value:k});
    if(i>=I.k-1)A.push({time:tAt(i+I.k-1),value:(t+k)/2});if(i>=I.s-1)B.push({time:tAt(i+I.k-1),value:mid(i,I.s)});if(i>=I.k-1)C.push({time:data[i-I.k+1].time,value:data[i].close})}
  return {T,K,C,A,B}}
// Visibilité par unité de temps (comme TradingView) : { m:[actif,min,max], h, d, w, M }
const VISF=[['m',60,3600],['h',3600,86400],['d',86400,604800],['w',604800,2592000],['M',2592000,1e12]];
const visFam=()=>{const f=VISF.find(([,a,b])=>tf>=a&&tf<b)||VISF[0];return {k:f[0],v:Math.round(tf/f[1])}};
const visOK=v=>{if(!v)return true;const f=visFam(),r=v[f.k];return !r||(r[0]&&f.v>=r[1]&&f.v<=r[2])};
const VISD={m:[1,1,59],h:[1,1,24],d:[1,1,366],w:[1,1,52],M:[1,1,12]};
function visDlg(title,o,after){const t=t_(),V=o.vis||JSON.parse(JSON.stringify(VISD));
  openDlg(t.vis+' : '+title,`<p class="shelp">${esc(t.vish)}</p>`+VISF.map(([k])=>`<div class="srow vrow">${sTx(`<label for="v_${k}">${esc(t.visf[k])}</label>`)}<span class="sctl">${num('v1_'+k,V[k][1],1,VISD[k][2],t.visf[k]+', minimum')}<span>${esc(t.vto)}</span>${num('v2_'+k,V[k][2],1,VISD[k][2],t.visf[k]+', maximum')}${tg('v_'+k,V[k][0])}</span></div>`).join(''),
    ()=>{VISF.forEach(([k])=>{const a=Math.max(1,parseInt(el('v1_'+k).value,10)||1),b=Math.min(VISD[k][2],parseInt(el('v2_'+k).value,10)||VISD[k][2]);V[k]=[el('v_'+k).checked?1:0,Math.min(a,b),Math.max(a,b)]});
      o.vis=JSON.stringify(V)===JSON.stringify(VISD)?undefined:V;if(!o.vis)delete o.vis;after()},
    ()=>{delete o.vis;closeDlg();after()})}
// Accès aux indicateurs par clé : ma0, ema1, rsi, st, vwap, vol, ichi, nday
const indCfg=k=>/^ma\d/.test(k)?IND.ma[+k.slice(2)]:/^ema\d/.test(k)?IND.ema[+k.slice(3)]:IND[k];
const indOn=k=>{const c=indCfg(k);return !!c&&c.on&&!c.hid&&visOK(c.vis)};
const indName=k=>{const t=t_(),c=indCfg(k);return /^ma\d/.test(k)?t.smaS+' '+c.p:/^ema\d/.test(k)?t.emaS+' '+c.p:k==='rsi'?t.rsi+' '+c.p:k==='st'?t.st:k==='vwap'?'VWAP':k==='vol'?t.vol:k==='ichi'?'Ichimoku':t.nday};
const indKeys=()=>[...IND.ma.map((_,i)=>'ma'+i),...IND.ema.map((_,i)=>'ema'+i),'vwap','ichi','nday','vol','rsi','st'];
let ICHI=null;const ichiC=()=>{const k=data.length+':'+(data.length&&data[data.length-1].close)+':'+IND.ichi.t+','+IND.ichi.k+','+IND.ichi.s;if(!ICHI||ICHI.k!==k){ICHI=ichiOf();ICHI.k=k}return ICHI};
// Débuts de séance (unités < 1 jour) selon le fuseau des réglages ; recalculés quand les données changent
let NDC=null;function ndays(){const k=data.length+':'+(data[0]&&data[0].time)+':'+P.tz;if(NDC&&NDC.k===k)return NDC.t;let f;try{f=new Intl.DateTimeFormat('en-CA',{timeZone:!P.tz||P.tz==='local'?undefined:P.tz,year:'numeric',month:'2-digit',day:'2-digit'})}catch(e){f=new Intl.DateTimeFormat('en-CA')}
  const t=[];let prev=null;data.forEach(b=>{const d=f.format(new Date(b.time*1000));if(prev!==null&&d!==prev)t.push(b.time);prev=d});NDC={k,t};return t}
// Ordre d'affichage (premier plan / arrière-plan) des bougies et des indicateurs du graphe principal
let ZORD=store.get('zord',[]);
function applyOrder(){if(!ZORD.length||!main)return;const all=[{k:'main',s:main},...indS.filter(s=>s._pane===0&&s._k).map(s=>({k:s._k,s}))];
  const rank=x=>{const i=ZORD.indexOf(x.k);return i<0?999:i};all.sort((a,b)=>rank(b)-rank(a)).forEach((x,i)=>{try{x.s.setSeriesOrder(i)}catch(e){}})}
function buildInd(){
  indS.forEach(s=>chart.removeSeries(s));indS=[];
  const add=(type,opt,pane,fn)=>{const s=chart.addSeries(type,{priceLineVisible:false,lastValueVisible:true,crosshairMarkerVisible:false,priceFormat:PF(pane===0?cur.d:2),...opt},pane);s._pane=pane;s._fn=fn;indS.push(s);return s};
  IND.ma.forEach((m,i)=>{if(indOn('ma'+i))add(LC.LineSeries,{color:m.c,lineWidth:1,lastValueVisible:!!m.lbl,priceScaleId:PS()},0,()=>maOf(m.p))._k='ma'+i});
  IND.ema.forEach((m,i)=>{if(indOn('ema'+i))add(LC.LineSeries,{color:m.c,lineWidth:1,lastValueVisible:!!m.lbl,priceScaleId:PS()},0,()=>emaOf(m.p))._k='ema'+i});
  if(indOn('ichi')){ICHI=null;[['T','#2962ff'],['K','#b71c1c'],['C','#43a047'],['A','#4caf5099'],['B','#f4433699']].forEach(([q,c])=>{add(LC.LineSeries,{color:c,lineWidth:1,lastValueVisible:false,priceScaleId:PS()},0,()=>ichiC()[q])._k='ichi'})}
  let pane=1;
  if(indOn('vol')){const V=IND.vol,al=Math.round(V.op/100*255).toString(16).padStart(2,'0'),fn=()=>data.map(b=>({time:b.time,value:b.vol,color:(b.close>=b.open?V.up||P.up:V.down||P.down)+al}));
    if(V.pane)add(LC.HistogramSeries,{priceFormat:{type:'volume'},title:t_().vol},pane++,fn);
    else{const s=add(LC.HistogramSeries,{priceScaleId:'vol',priceFormat:{type:'volume'},lastValueVisible:false},0,fn);s._vol=1;chart.priceScale('vol',0).applyOptions({scaleMargins:{top:.82,bottom:0}})}}
  if(vwapOn()){add(LC.LineSeries,{color:'#2962ff',lineWidth:2,lastValueVisible:false,priceScaleId:PS()},0,()=>vwapOf()[0])._k='vwap';
    if(IND.vwap.bands)[1,2].forEach(i=>add(LC.LineSeries,{color:'#4caf50',lineWidth:1,lastValueVisible:false,priceScaleId:PS()},0,()=>vwapOf()[i]))}
  if(indOn('rsi')){const ov=IND.rsi.over,s=add(LC.LineSeries,{color:IND.rsi.c,lineWidth:1,title:'RSI '+IND.rsi.p,priceFormat:PF(1),...(ov?{priceScaleId:'rsi',lastValueVisible:false}:{})},ov?0:pane++,()=>rsiOf(IND.rsi.p));if(ov){s._vol=1;chart.priceScale('rsi',0).applyOptions({scaleMargins:{top:.72,bottom:.02}})}
    [70,30].forEach(v=>s.createPriceLine({price:v,color:'#787b86',lineStyle:2,lineWidth:1,axisLabelVisible:false}))}
  if(indOn('st')){const p=pane++,f=()=>stOf(IND.st.k,IND.st.s,IND.st.d);
    const a=add(LC.LineSeries,{color:'#2962ff',lineWidth:1,title:'%K',priceFormat:PF(1)},p,()=>f()[0]);
    add(LC.LineSeries,{color:'#ff9800',lineWidth:1,title:'%D',priceFormat:PF(1)},p,()=>f()[1]);
    [80,20].forEach(v=>a.createPriceLine({price:v,color:'#787b86',lineStyle:2,lineWidth:1,axisLabelVisible:false}))}
  indS.forEach(s=>s.setData(s._fn()));applyOrder();
  try{chart.panes().forEach((p,i)=>p.setStretchFactor(i?.28:1))}catch(e){}
  store.set('ind',IND);
}
/* Profondeur (Binance) : près de la 1re bougie, on charge la suite plus ancienne, une demande à la fois.
   MAXB : au-delà, la page deviendrait lourde (indicateurs recalculés en direct sur toutes les bougies). */
const MAXB=20000;let older=null;  // null : rien à charger pour ce graphe
const deep=()=>cur.real&&DATA.canOlder(cur.n,tf);
async function loadOlder(){const o=older;if(!o||!deep())return;const v=chart.timeScale().getVisibleLogicalRange();if(!v||v.from>100)return;
  cmpS.forEach(cmpFill);if(o.busy||o.done||data.length>=MAXB||Date.now()<o.wait)return;o.busy=true;
  try{const r=await DATA.older(cur.n,tf,data[0].time);if(o!==older)return;  // actif ou unité changés entre-temps
    if(!r.bars.some(b=>b.time<data[0].time)){o.done=true;return}
    o.done=r.done;const n=data.length,end=r.bars[r.bars.length-1].time,ts=chart.timeScale(),at=ts.getVisibleLogicalRange();
    data=r.bars.concat(data.filter(b=>b.time>end)).slice(-MAXB);
    main.setData(mainPts());indS.forEach(s=>s.setData(s._fn()));cmpS.forEach(cmpSet);
    ts.setVisibleLogicalRange({from:at.from+data.length-n,to:at.to+data.length-n});  // les mêmes bougies restent à l'écran
    cmpS.forEach(cmpFill);legend();setTimeout(loadOlder,200)}
  catch(e){o.wait=Date.now()+4000;setTimeout(loadOlder,4100)}  // échec : rien ne change, nouvel essai
  finally{o.busy=false}}
chart.timeScale().subscribeVisibleLogicalRangeChange(()=>loadOlder());
/* Comparaison : autres actifs superposés, en % depuis le début de la vue */
const CMPC=['#ff9800','#e91e63','#00bcd4'];let CMP=store.get('cmp',[]).filter(n=>U[n]),cmpS=[];
function buildCmp(){cmpS.forEach(x=>chart.removeSeries(x.se));cmpS=[];
  CMP.filter(n=>n!==cur.n).forEach((n,i)=>{const d=gen(U[n],tf),se=chart.addSeries(LC.LineSeries,{color:CMPC[i%3],lineWidth:2,priceScaleId:PS(),priceLineVisible:false,lastValueVisible:true,crosshairMarkerVisible:false,title:n},0);
    const x={n,se,d,c:CMPC[i%3]};cmpS.push(x);cmpSet(x);
    if(DATA.src(n))DATA.history(n,tf).then(r=>{if(r&&r.length&&cmpS.includes(x)){x.d=r;cmpSet(x);cmpFill(x)}}).catch(()=>{})});
  chart.priceScale(PS(),0).applyOptions({mode:cmpS.length?2:SC.log?1:0})}
el('leg').addEventListener('click',e=>{const b=e.target.closest('[data-cx]');if(b)delCmp(b.dataset.cx)});
// Clic droit sur un indicateur (légende) : paramètres, style, étiquette sur l'échelle, visibilité, masquer, supprimer
function indCtx(k,x,y){const t=t_(),c=indCfg(k),line=/^e?ma\d/.test(k);
  menu.innerHTML=`<div class="mh">${esc(indName(k))}</div><div class="mi"><button data-a="set">${esc(t.params)}</button></div>`
   +(line?`<div class="cm">${COL.map(q=>`<button data-c="${q}" style="background:${q}"></button>`).join('')}</div><div class="mi${c.lbl?' on':''}"><button data-a="lbl">${esc(t.scaleLbl)}<span class="ck"></span></button></div>`:'')
   +`<div class="mi"><button data-a="vis">${esc(t.vis)}</button></div><div class="mi"><button data-a="hid">${esc(c.hid?t.show:t.hide)}</button></div><div class="mi"><button data-a="del" class="danger">${esc(t.cx.del)}</button></div>`;
  menu.onclick=e=>{e.stopPropagation();const b=e.target.closest('button');if(!b)return;const a=b.dataset.a;closeMenu();
    if(b.dataset.c){c.c=b.dataset.c;buildInd();legend();return}
    if(a==='set')indDlg(k);if(a==='lbl'){c.lbl=!c.lbl;buildInd()}if(a==='vis')visDlg(indName(k),c,()=>{buildInd();legend()});if(a==='hid'){c.hid=!c.hid;buildInd();legend()}if(a==='del'){c.on=false;c.hid=false;buildInd();legend()}};openMenu(x,y)}
el('leg').addEventListener('contextmenu',e=>{const r=e.target.closest('[data-ik]');if(!r)return;e.preventDefault();e.stopPropagation();indCtx(r.dataset.ik,e.clientX,e.clientY)});
el('leg').addEventListener('dblclick',e=>{const r=e.target.closest('[data-ik]');if(r)indDlg(r.dataset.ik)});
function tickCmp(){cmpS.forEach(x=>{const s=U[x.n],sc=tf,now=Math.floor(Date.now()/1000/sc)*sc,l=x.d[x.d.length-1],p=px(s);
  if(now>l.time)x.d.push({time:now,open:l.close,high:p,low:p,close:p});else l.close=p;x.se.update({time:x.d[x.d.length-1].time,value:x.d[x.d.length-1].close})})}
function addCmp(n){if(n===cur.n||CMP.includes(n))return;if(CMP.length>=3)CMP.shift();CMP.push(n);store.set('cmp',CMP);buildCmp();legend()}
function delCmp(n){CMP=CMP.filter(x=>x!==n);store.set('cmp',CMP);buildCmp();legend()}
el('cmp').onclick=e=>{e.stopPropagation();symSearch(el('cmp'),addCmp)};
// Une courbe comparée ne commence jamais avant le graphe principal (sinon les positions des dessins se décalent)
function cmpSet(x){const from=deep()&&data.length?data[0].time:-Infinity;x.se.setData(x.d.filter(b=>b.time>=from).map(b=>({time:b.time,value:b.close})))}
// Complète une comparaison jusqu'à la 1re bougie du graphe principal
async function cmpFill(x){const sc=tf,id=loadId,ok=()=>id===loadId&&sc===tf&&cmpS.includes(x);
  if(x.busy||!deep()||!DATA.canOlder(x.n,sc))return;x.busy=true;
  try{while(ok()&&x.d[0].time>data[0].time){const r=await DATA.older(x.n,sc,x.d[0].time);if(!ok()||!r.bars.some(b=>b.time<x.d[0].time))break;
    const end=r.bars[r.bars.length-1].time;x.d=r.bars.concat(x.d.filter(b=>b.time>end));cmpSet(x)}}catch(e){}  // nouvel essai au prochain défilement
  x.busy=false}
function tickInd(){indS.forEach(s=>{const a=s._fn();if(a.length)s.update(a[a.length-1])})}

let feedOff=null,loadId=0;
function profTxt(c,l){const t=t_(),n=TD.tracked().length,ph=TD.perH(c,l,n);return t.rfest.replace('{ph}',Math.round(ph)).replace('{n}',n).replace('{h}',ph?Math.max(1,Math.floor(TD.perDay/ph)):24)}
function rfUI(){const t=t_(),m=el('srfm');if(!m)return;const man=m.value==='man',c=el('srfc'),l=el('srfl'),p=TD.plan({mode:m.value,c:+c.value,l:+l.value});
  if(!man){c.value=p.c;l.value=p.l;if(!l.value)l.value=30}
  c.closest('.srow').style.display=l.closest('.srow').style.display=man?'':'none';
  el('rfest').textContent=(m.value==='auto'?t.rfautoh.replace('{p}',t.prof[p.p]||t.prof.eco)+' ':'')+profTxt(p.c,p.l)}
function creditsInfo(){const t=t_(),c=t.ci,p=TD.plan(),n=TD.tracked().length,k=!!TD.key(),r=!!YH.url(),used=TD.used();
  const ok=x=>`<span class="ok">${ico('check')} ${x}</span>`,todo=x=>`<span class="todo">${x}</span>`,st=(a,b)=>a?ok(c.st.on):todo(b);
  const src=[[c.m.cr,c.from.cr,c.need.none,c.fresh.cr,ok(c.st.on)],
    [c.m.fr,c.from.fr,c.need.relay,c.fresh.fr,st(r,c.st.relay)],
    [c.m.us,c.from.us,c.need.both,c.fresh.us,k&&r?ok(c.st.on):todo(!k?c.st.key:c.st.relay)],
    [c.m.fx,c.from.fx,c.need.key,c.fresh.fx,st(k,c.st.key)]].map(x=>`<tr>${x.map((v,i)=>`<td${i?'':' class="m"'} data-l="${esc(c.th1[i])}">${v}</td>`).join('')}</tr>`).join('');
  const prof=['eco','bal','act','rt'].map(q=>{const [g,l]=TD.PROF[q],ph=TD.perH(g,l,n);return `<tr${p.p===q?' class="on"':''}><td class="m">${t.prof[q]}<span>${c.pd[q]}</span></td><td>${g} min</td><td>${l} min</td><td>${Math.round(ph)}</td><td>${Math.min(24,Math.max(1,Math.floor(TD.perDay/ph)))} h</td></tr>`}).join('');
  const pct=Math.min(100,Math.round(used/8));
  openDlg(c.title,`<div class="ci"><p id="cisrc"><b>${esc(cur.n)}</b><br>${esc(el('stat').textContent)}<br>${esc(t.src[cur.s]||'')}</p>
  <h3>${c.h1}</h3>
  <table class="src"><tr>${c.th1.map(x=>`<th>${x}</th>`).join('')}</tr>${src}</table>
  <p class="sm">${c.i1}</p>
  <h3>${c.h2}</h3><p>${c.i2}</p>
  <ul>${c.li.map(x=>`<li>${x}</li>`).join('')}</ul>
  <p>${(r?c.cnt.relay:c.cnt.norelay).replace('{n}',n)}</p>
  ${k?`<div class="bar"><div style="width:${pct}%"></div></div><p class="sm">${c.used.replace('{n}',used)}</p>`:''}
  <h3>${c.h3}</h3>
  <table><tr>${c.th2.map(x=>`<th>${x}</th>`).join('')}</tr>${prof}</table>
  <p class="sm">${(p.auto?c.auto:c.man).replace('{p}',t.prof[p.p]||'').replace('{c}',p.c).replace('{l}',p.l)}</p>
  ${sBtn('ciset',c.open)}</div>`,()=>{});
  el('ciset').onclick=()=>{closeDlg();openSettings('data','stdk')}}
el('pill').addEventListener('click',creditsInfo);
// État des données, écrit une seule fois : la pastille du haut (sur téléphone, où elle est cachée, la ligne #pst sous le prix).
// Le point ne s'affiche que si les cours arrivent en direct : flux Binance reçu depuis moins de 30 s (les autres sources sont interrogées par minuterie ou différées).
function status(){const t=t_(),d=el('pdot'),x=el('stat');if(!x)return;let live=false,m=DATA.needKey(cur.n)?t.needkey:DATA.needRelay(cur.n)?t.needrelay:t.fake;
  if(DATA.src(cur.n)){const sn=DATA.src(cur.n);if(cur.real){if(sn==='Binance'){live=Date.now()-cur.liveAt<30000;m=live?t.live:t.conn}else m=sn==='Twelve Data'?(TD.isOpen(cur.n)?t.livetd.replace('{m}',TD.plan().c):t.tdclosed):sn==='Yahoo'?(YH.isOpen(cur.n)?t.liveyh.replace('{d}',cur.s==='fut'?10:15):t.yhclosed):t.livetsy}else if(cur.fail)m=cur.fail==='daily'?t.dailyonly:cur.fail==='relayold'?t.relayold:String(cur.fail).startsWith('relay')?t.relayerr:cur.fail==='key'?t.badkey:cur.fail==='quota'?t.quota:cur.fail==='minute'?t.minute:t.offline;else m=t.conn;m=m.replace('{src}',sn==='Trésor US'?t.tsy:sn)}
  x.textContent=m;d.style.display=live?'':'none';el('pill').title=m+'\n'+t.qinfo;el('pst').textContent=m}
// Pendant le chargement des vraies données, on cache le graphe (sinon le graphe fictif apparaît une fraction de seconde)
// (forme grise du graphe et de son échelle, à leur place exacte : rien ne saute quand les données arrivent)
const SKEL=[214,238,220,273,225,256,230,281,233,271,234,281,232,276,228,270,222,271,214,249,204,256,193,221,180,233,168,195,155,208,144,178,134,184,125,166,119,164,115,162,113,152,114,165,116,148,121,174,126,151,132,185,138,168,144,196,149,186,152,200,153,197,152,195,149,198,143,180,135,187,125,154,114,167,102,128,89,142,77,110];
function skel(){const d=document.createElement('div');d.className='skel';d.setAttribute('aria-hidden','true');let p='';for(let i=0;i<SKEL.length;i+=2)p+=`M${16+i/2*13.2} ${SKEL[i]}h8v${SKEL[i+1]-SKEL[i]}h-8z`;
  d.innerHTML=`<div class="sp"><svg viewBox="0 0 568 400" preserveAspectRatio="none"><path d="${p}"/></svg><i class="sl"></i></div><div class="ss">${'<i></i>'.repeat(9)}</div>`;return d}
function loading(on,host=el('wrap'),ch=chart){host.classList.toggle('loading',on);clearTimeout(host._lt);if(!on)return;host._lt=setTimeout(()=>host.classList.remove('loading'),8000);
  let sk=host.querySelector(':scope>.skel');if(!sk)host.appendChild(sk=skel());const side=ch===chart?PS():'right';sk.classList.toggle('left',side==='left');
  const size=()=>{try{const w=ch.priceScale(side).width(),h=ch.timeScale().height();if(w)sk.style.setProperty('--ps',w+'px');if(h)sk.style.setProperty('--th',h+'px')}catch(e){}};size();requestAnimationFrame(size)}
// Message au centre du graphe à la place des bougies (ex. taux seulement en journalier)
function noData(msg,btn,act){const w=el('wrap');let o=el('ovl');if(!msg){w.classList.remove('nodata');if(o)o.remove();return}
  if(!o){o=document.createElement('div');o.id='ovl';o.className='ovl';w.appendChild(o)}w.classList.add('nodata');
  o.innerHTML=`<p>${esc(msg)}</p>${btn?`<button class="sbtn pri">${esc(btn)}</button>`:''}`;if(btn)o.querySelector('button').onclick=act}
async function goReal(){noData(null);older=null;const id=++loadId;if(feedOff){feedOff();feedOff=null}const s=cur;s.real=false;s.fail=false;s.liveAt=0;status();if(!DATA.src(s.n)){loading(false);return}
  loading(true);
  try{const b=await DATA.history(s.n,tf,0);if(id!==loadId||!b||!b.length)return;
    data=b;s.live=b[b.length-1].close;s.real=true;s.tries=0;makeMain();buildInd();buildCmp();
    fitView(chart,data.length,150,8);legend();side();status();loading(false);
    if(DATA.canOlder(s.n,tf)){older={wait:0};setTimeout(loadOlder,200)}
    feedOff=DATA.live(s.n,tf,k=>{if(id!==loadId||bucket(k.time,tf)<data[data.length-1].time)return;mergeBar(data,k,tf);const l=data[data.length-1];s.live=l.close;s.rt=true;s.liveAt=Date.now();
      main.update(ctype===2?{time:l.time,value:l.close}:{time:l.time,open:l.open,high:l.high,low:l.low,close:l.close});tickInd()},()=>{if(id===loadId)goReal()})}
  catch(e){if(id===loadId){loading(false);const m=e&&e.message;if(m==='daily'){s.fail='daily';status();noData(t_().dailyMsg,t_().dailyBtn,()=>setTf(86400));return}if(m==='relay-old'||m==='relay-refused'){s.fail='relayold';status();return}const again=()=>{s.tries=(s.tries||0)+1;if(s.tries<=4)setTimeout(()=>{if(id===loadId&&cur===s)goReal()},2500*2**s.tries)};  // coupure passagère : nouvel essai après 5, 10, 20 puis 40 s
    if(m&&(m.startsWith('relay')||m==='Failed to fetch')&&(YH.sym(s.n)||TSY.has(s.n))){s.fail='relay';status();noData(t_().failRelay);again();return}if(m==='minute'){s.fail='minute';status();setTimeout(()=>{if(id===loadId)goReal()},62000);return}s.fail=/^(key|quota)$/.test(m)?m:true;status();const T=t_();
    if(s.fail==='key')noData(T.failKey,T.settings,()=>openSettings('data','stdk'));else if(s.fail==='quota')noData(T.failQuota);else{noData(T.failNet);again()}}}}
function load(keep){
  older=null;data=gen(cur,tf);
  makeMain();buildInd();buildCmp();
  fitView(chart,data.length,150,8);
  if(!keep){D=(DR[cur.n]||[]).map(x=>({...x}));sel=null;hist=[];hi=-1;snap()}
  store.set('sym',cur.n);goReal();
  el('hsymt').textContent=cur.n;legend();side();list();bar();chip();
}
const tfLab=x=>{const fr=L==='fr';if(x<3600)return x/60+'m';if(x<86400)return x/3600+'h';if(x===2592000)return 'M';if(x%604800===0)return (x/604800>1?x/604800:'')+(fr?'S':'W');return (x/86400>1?x/86400:'')+(fr?'J':'D')};
const TFP=[60,300,900,1800,3600,7200,14400,86400,604800,2592000];
function tfParse(v){const m=String(v).trim().match(/^(\d+)\s*(mo|m|min|h|j|d|s|w|M)$/);if(!m)return null;const n=+m[1],u=m[2];
  const k=u==='M'||u==='mo'?2592000:u==='m'||u==='min'?60:u==='h'?3600:/[jd]/i.test(u)?86400:604800;const r=n*k;return r>=60&&r<=31536000?r:null}
/* Cadrage : les ~150 dernières bougies ; s'il y en a moins, elles remplissent environ 80 % de la largeur */
function fitView(ch,n,want,pad){const ts=ch.timeScale();if(n>=want){ts.setVisibleLogicalRange({from:n-want,to:n+pad});return}
  const W=Math.max(n,1)/0.8;ts.setVisibleLogicalRange({from:P.fle?0:-0.04*W,to:P.fle?W:0.96*W})}
function resetView(){SC.auto=true;chart.priceScale(PS(),0).applyOptions({autoScale:true});fitView(chart,data.length,150,8);rg=-1;bar()}

let hov=null;
// Secondes écoulées depuis minuit dans un fuseau donné
function tzSec(tz){const p=new Intl.DateTimeFormat('en-US',{timeZone:tz,hour:'numeric',minute:'numeric',second:'numeric',hourCycle:'h23'}).formatToParts(new Date()),g=k=>+((p.find(x=>x.type===k)||{}).value||0);return g('hour')*3600+g('minute')*60+g('second')}
// Compte à rebours de la bougie : 'closed' si le marché est fermé, null si sans objet, sinon secondes restantes
function closeIn(){const n=cur.n,sn=DATA.src(n),now=Date.now()/1000,bar=data[data.length-1].time+tf-now;
  if(!sn||sn==='Binance'||!cur.real)return tf<=604800?bar:null;
  if(sn==='Trésor US')return null;
  const open=sn==='Twelve Data'?TD.isOpen(n):YH.isOpen(n);if(!open)return 'closed';
  const ss=sn==='Twelve Data'?(U[n].s==='fx'?'h24':'ny'):YH.sess(n);
  const end=ss==='cme'?((61200-tzSec('America/New_York'))+86400)%86400:ss==='h24'?86400-tzSec('UTC'):(()=>{const [tz,,b]=YH.SESS[ss];return b*60-tzSec(tz)})();
  if(tf<86400)return Math.min(bar,end);return tf===86400?end:null}
function legend(){
  const b=hov||data[data.length-1],i=data.indexOf(b),pv=data[i-1]||b,t=t_();
  const d=cur.d,dif=b.close-pv.close,pct=dif/pv.close*100,cls=dif>=0?'up':'down';
  let h=`<div class="lt"><b>${esc(cur.n)}, ${tfLab(tf)}</b><span class="fn">${esc(nom(cur.n))}</span>${differe(cur)?`<span class="tag">${t.delayed}</span>`:''}<span class="oh">`+t.ohlc.map((k,j)=>`${k}&nbsp;${fmt([b.open,b.high,b.low,b.close][j],d)}`).join(' &nbsp;')+` &nbsp;<span style="white-space:nowrap">${dif>=0?'+':''}${fmt(dif,d)} (${dif>=0?'+':''}${fmt(pct,2)}&nbsp;%)</span></span></div>`;
  cmpS.forEach(x=>{const v=x.d.find(q=>q.time===b.time)||x.d[x.d.length-1],f=x.d.find(q=>q.time>=(chart.timeScale().getVisibleRange()||{from:0}).from)||x.d[0],pc=(v.close-f.close)/f.close*100;h+=`<div><span style="color:${x.c}">${esc(x.n)}</span><em>${fmt(v.close,U[x.n].d)}</em><em style="color:${x.c}">${pc>=0?'+':''}${fmt(pc,2)} %</em><button class="x" data-cx="${esc(x.n)}" aria-label="${esc(t.rmv)}">${ico('x')}</button></div>`});
  const row=(k,val,col)=>{const c=indCfg(k),off=c.hid||!visOK(c.vis);h+=`<div class="ik${off?' off':''}" data-ik="${k}"><span>${esc(indName(k))}</span>${off?`<em>${esc(c.hid?t.hiddenL:t.notHere)}</em>`:val!=null?`<em style="color:${col}">${val}</em>`:''}</div>`};
  if(IND.vwap.on&&!(IND.vwap.hideD&&tf>=86400)){const v=vwapOn()&&vwapOf()[0].find(x=>x.time===b.time);row('vwap',v?fmt(v.value,d):'-','#2962ff')}
  IND.ma.forEach((m,i)=>{if(!m.on)return;const v=indOn('ma'+i)&&maOf(m.p).find(x=>x.time===b.time);row('ma'+i,v?fmt(v.value,d):'-',m.c)});
  IND.ema.forEach((m,i)=>{if(!m.on)return;const v=indOn('ema'+i)&&emaOf(m.p).find(x=>x.time===b.time);row('ema'+i,v?fmt(v.value,d):'-',m.c)});
  ['ichi','nday','vol','rsi','st'].forEach(k=>{if(IND[k].on)row(k,null)});
  el('leg').innerHTML=h;try{el('leg').style.maxWidth=Math.max(160,box().w-24)+'px'}catch(e){}
  const cd=el('dcd'),ci=P.cd&&data.length?closeIn():null;if(ci==='closed'){cd.textContent=t.mktClosed;cd.style.display=''}
  else if(ci!=null){const left=Math.max(0,Math.round(ci)),p2=x=>String(x).padStart(2,'0');
    const dd=Math.floor(left/86400),hh=Math.floor(left%86400/3600),mm=Math.floor(left%3600/60),ss=left%60;
    cd.textContent=`${t.close} ${dd?dd+' '+t.dshort+' ':''}${hh?p2(hh)+':':''}${p2(mm)}:${p2(ss)} (${tfLab(tf)})`;cd.style.display=''}else cd.style.display='none';
}

/* ---------- Dessins ---------- */
const cv=el('draw'),cx=cv.getContext('2d'),wrap=el('wrap');
const COL=['#2962ff','#22c55e','#ef4444','#f0b90b','#ab47bc','#d1d4dc'];
const FIB=[0,.236,.382,.5,.618,.786,1,1.618];
const FIBC=['#787b86','#f23645','#ff9800','#4caf50','#089981','#00bcd4','#787b86','#2962ff'];
const TWO=['trend','arrow','rect','fib'];
function box(){const w=chart.timeScale().width();let h;try{h=chart.panes()[0].getHeight()}catch(e){h=el('chart').clientHeight-chart.timeScale().height()}
  let x=0;if(P.left)try{x=chart.priceScale('left',0).width()}catch(e){x=0}return{x,w,h}}
const sec=()=>tf;
// Temps <-> position de bougie, en suivant les vraies bougies (nuits, week-ends et jours fériés sautés).
// Avant la 1re ou après la dernière bougie, on prolonge à pas réguliers.
function tIdx(t){const n=data.length;if(!n)return null;if(t<=data[0].time)return (t-data[0].time)/sec();const z=data[n-1].time;if(t>=z)return n-1+(t-z)/sec();
  let lo=0,hi=n-1;while(hi-lo>1){const m=(lo+hi)>>1;data[m].time<=t?lo=m:hi=m}return lo+(t-data[lo].time)/(data[hi].time-data[lo].time)}
function iTime(l){const n=data.length;if(!n)return null;if(l<=0)return data[0].time+l*sec();if(l>=n-1)return data[n-1].time+(l-n+1)*sec();const i=Math.floor(l);return data[i].time+(l-i)*(data[i+1].time-data[i].time)}
const t2x=t=>{const B=box(),l=tIdx(t);if(l==null)return null;const x=chart.timeScale().logicalToCoordinate(l);return x==null?null:x+B.x};
const x2t=x=>{const B=box(),l=chart.timeScale().coordinateToLogical(x-B.x);return l==null?null:iTime(l)};
const p2y=p=>main.priceToCoordinate(p);
const y2p=y=>main.coordinateToPrice(y);
function snapP(x,y){if(!magnet)return y2p(y);const l=Math.round(chart.timeScale().coordinateToLogical(x-box().x)),b=data[Math.max(0,Math.min(data.length-1,l))];
  let best=y2p(y),bd=24;[b.open,b.high,b.low,b.close].forEach(v=>{const yy=p2y(v);if(yy!=null&&Math.abs(yy-y)<bd){bd=Math.abs(yy-y);best=v}});return best}
const pt=(x,y)=>({t:x2t(x),p:snapP(x,y)});
const P2=q=>({x:q.t==null?null:t2x(q.t),y:q.p==null?null:p2y(q.p)});

function save(){DR[cur.n]=D;store.set('draw',DR);store.set('alerts',ALS)}
function snap(){hist=hist.slice(0,hi+1);hist.push(JSON.stringify({d:D,a:ALS}));if(hist.length>80)hist.shift();hi=hist.length-1;save();bar()}
function restore(){const s=JSON.parse(hist[hi]);D=s.d;ALS=s.a;sel=null;save();chip();list();bar()}
const undo=()=>{if(hi>0){hi--;restore()}};
const redo=()=>{if(hi<hist.length-1){hi++;restore()}};

const iconH=(d,c)=>{const s=d.sz||1.2,r=d.rot||0,R_=12*s+16,k=12*s;return{r:{x:c.x+Math.sin(r)*R_,y:c.y-Math.cos(r)*R_},s:{x:c.x+k*Math.cos(r)-k*Math.sin(r),y:c.y+k*Math.sin(r)+k*Math.cos(r)}}};
const HN=d=>TWO.includes(d.type)?2:d.type==='long'||d.type==='short'?3:0;
function segD(p,a,b){const dx=b.x-a.x,dy=b.y-a.y,l=dx*dx+dy*dy;let t=l?((p.x-a.x)*dx+(p.y-a.y)*dy)/l:0;t=Math.max(0,Math.min(1,t));return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy)}
function hit(x,y){
  const p={x,y},B=box();
  const als=ALS.filter(a=>a.s===cur.n&&a.on);
  for(let i=als.length-1;i>=0;i--){const yy=p2y(als[i].v);if(yy!=null&&Math.abs(yy-y)<8)return{k:'a',o:als[i]}}
  if(hidden)return null;
  for(let i=D.length-1;i>=0;i--){const d=D[i];if(d.hid||!visOK(d.vis))continue;const q=d.pts.map(P2);
    if(d===sel&&d.type==='icon'&&q[0].x!=null){const H_=iconH(d,q[0]);if(Math.hypot(H_.r.x-x,H_.r.y-y)<9)return{k:'d',o:d,h:'r'};if(Math.hypot(H_.s.x-x,H_.s.y-y)<9)return{k:'d',o:d,h:'s'}}
    if(d===sel)for(let j=0;j<HN(d);j++)if(q[j].x!=null&&Math.hypot(q[j].x-x,q[j].y-y)<9)return{k:'d',o:d,h:j};
    let ok=false;
    if(d.type==='hline')ok=Math.abs(q[0].y-y)<8;
    else if(d.type==='vline')ok=q[0].x!=null&&Math.abs(q[0].x-x)<8;
    else if(d.type==='trend'||d.type==='arrow')ok=q[0].x!=null&&q[1].x!=null&&segD(p,q[0],q[1])<8;
    else if(d.type==='fib'){if(q[0].x!=null&&q[1].x!=null){const a=d.pts[0].p,b=d.pts[1].p,x1=Math.min(q[0].x,q[1].x);ok=x>=x1-5&&(segD(p,q[0],q[1])<6||FIB.some(f=>{const yy=p2y(b-(b-a)*f);return yy!=null&&Math.abs(yy-y)<5}))}}
    else if(d.type==='rect'){if(q[0].x!=null&&q[1].x!=null){const x1=Math.min(q[0].x,q[1].x),x2=d.type==='fib'?B.x+B.w:Math.max(q[0].x,q[1].x),y1=Math.min(q[0].y,q[1].y),y2=Math.max(q[0].y,q[1].y);ok=x>=x1-5&&x<=x2+5&&y>=y1-5&&y<=y2+5}}
    else if(d.type==='brush'||d.type==='hl'){for(let j=1;j<q.length;j++)if(q[j].x!=null&&q[j-1].x!=null&&segD(p,q[j-1],q[j])<(d.type==='hl'?10:6)){ok=true;break}}
    else if(d.type==='long'||d.type==='short'){if(q[0].x!=null&&q[1].x!=null){const ys=[q[0].y,q[1].y,q[2].y];ok=x>=Math.min(q[0].x,q[1].x)&&x<=Math.max(q[0].x,q[1].x)&&y>=Math.min(...ys)&&y<=Math.max(...ys)}}
    else if(d.type==='icon')ok=q[0].x!=null&&Math.hypot(q[0].x-x,q[0].y-y)<13*(d.sz||1.2)+4;
    else if(d.type==='text'){cx.font='500 15px Inter,system-ui,sans-serif';const w=cx.measureText(d.txt).width;ok=q[0].x!=null&&x>=q[0].x-4&&x<=q[0].x+w+4&&y>=q[0].y-18&&y<=q[0].y+6}
    if(ok)return{k:'d',o:d}}
  return null;
}

function arrowHead(a,b,c){const an=Math.atan2(b.y-a.y,b.x-a.x),s=12;cx.beginPath();cx.moveTo(b.x,b.y);cx.lineTo(b.x-s*Math.cos(an-.45),b.y-s*Math.sin(an-.45));cx.lineTo(b.x-s*Math.cos(an+.45),b.y-s*Math.sin(an+.45));cx.closePath();cx.fillStyle=c;cx.fill()}
const BELL=new Path2D('M6 8a6 6 0 0112 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 003.4 0');
let LBL=[];const lab=o=>LBL.push(o);
function tagRight(B,y,txt,bg,fg,bell){lab({x:B.x+B.w-2,y,txt,bg,fg,ax:1,ay:.5,bell});return;cx.font='600 12px Inter,system-ui,sans-serif';const ib=bell?16:0,w=cx.measureText(txt).width+12+ib,x=B.x+B.w-w-2;cx.fillStyle=bg;cx.beginPath();cx.roundRect?cx.roundRect(x,y-10,w,20,3):cx.rect(x,y-10,w,20);cx.fill();cx.fillStyle=fg;cx.fillText(txt,x+6+ib,y+4);
  if(bell){cx.save();cx.translate(x+5,y-6);cx.scale(.5,.5);cx.strokeStyle=fg;cx.lineWidth=2.6;cx.lineCap='round';cx.lineJoin='round';cx.stroke(BELL);cx.restore()}}
function drawOne(d,B,isSel){
  const q=d.pts.map(P2),c=d.c||COL[0];cx.strokeStyle=c;cx.fillStyle=c;cx.lineWidth=d.type==='hl'?14:(d===hovO||isSel?3:2);cx.setLineDash([]);cx.lineCap='round';cx.lineJoin='round';
  const two=q.length>1&&q[0].x!=null&&q[1].x!=null;
  switch(d.type){
    case 'hline':if(q[0].y==null)return;cx.beginPath();cx.moveTo(B.x,q[0].y);cx.lineTo(B.x+B.w,q[0].y);cx.stroke();tagRight(B,q[0].y,fmt(d.pts[0].p,cur.d),c,'#fff');break;
    case 'vline':if(q[0].x==null)return;cx.beginPath();cx.moveTo(q[0].x,0);cx.lineTo(q[0].x,B.h);cx.stroke();break;
    case 'trend':case 'arrow':if(!two)return;cx.beginPath();cx.moveTo(q[0].x,q[0].y);cx.lineTo(q[1].x,q[1].y);cx.stroke();if(d.type==='arrow')arrowHead(q[0],q[1],c);break;
    case 'rect':if(!two)return;cx.globalAlpha=.15;cx.fillRect(q[0].x,q[0].y,q[1].x-q[0].x,q[1].y-q[0].y);cx.globalAlpha=1;cx.strokeRect(q[0].x,q[0].y,q[1].x-q[0].x,q[1].y-q[0].y);break;
    case 'fib':{if(!two)return;const a=d.pts[0].p,b=d.pts[1].p,x1=Math.min(q[0].x,q[1].x),x2=B.x+B.w;cx.font='12px Inter,system-ui,sans-serif';cx.lineWidth=1;
      FIB.forEach((f,i)=>{const v=b-(b-a)*f,y=p2y(v);if(y==null)return;const yn=i<FIB.length-1?p2y(b-(b-a)*FIB[i+1]):null,fc=FIBC[i];
        if(yn!=null){cx.fillStyle=FIBC[i+1];cx.globalAlpha=.12;cx.fillRect(x1,y,x2-x1,yn-y);cx.globalAlpha=1}
        cx.strokeStyle=fc;cx.beginPath();cx.moveTo(x1,y);cx.lineTo(x2,y);cx.stroke();if(!hidden)lab({x:x1+4,y:y-2,txt:`${f} (${fmt(v,cur.d)})`,fg:fc,ax:0,ay:1,f:'500 12px Inter,system-ui,sans-serif'})});
      cx.strokeStyle='#787b86';cx.setLineDash([4,4]);cx.beginPath();cx.moveTo(q[0].x,q[0].y);cx.lineTo(q[1].x,q[1].y);cx.stroke();cx.setLineDash([]);break}
    case 'brush':case 'hl':{if(d.type==='hl')cx.globalAlpha=.35;cx.beginPath();let st=false;q.forEach(p=>{if(p.x==null)return;st?cx.lineTo(p.x,p.y):cx.moveTo(p.x,p.y);st=true});cx.stroke();cx.globalAlpha=1;break}
    case 'text':if(q[0].x==null)return;lab({x:q[0].x,y:q[0].y+4,txt:d.txt,fg:c,ax:0,ay:1,f:'500 15px Inter,system-ui,sans-serif'});break;
    case 'icon':if(q[0].x==null)return;drawIcon(d.ic,q[0].x,q[0].y,c,d.sz||1.2,d.rot);if(d===hovO&&!isSel){cx.strokeStyle=c;cx.globalAlpha=.4;cx.lineWidth=1;cx.beginPath();cx.arc(q[0].x,q[0].y,13*(d.sz||1.2)+3,0,7);cx.stroke();cx.globalAlpha=1}break;
    case 'long':case 'short':{if(q[0].x==null||q[1].x==null)return;const t=t_(),x0=Math.min(q[0].x,q[1].x),w=Math.abs(q[1].x-q[0].x),ye=q[0].y,yt=q[1].y,ys=q[2].y,e=d.pts[0].p,tp=d.pts[1].p,sl=d.pts[2].p;
      cx.globalAlpha=.22;cx.fillStyle='#22c55e';cx.fillRect(x0,Math.min(ye,yt),w,Math.abs(yt-ye));cx.fillStyle='#ef4444';cx.fillRect(x0,Math.min(ye,ys),w,Math.abs(ys-ye));cx.globalAlpha=1;
      cx.strokeStyle=cssv('--mute');cx.lineWidth=1;cx.beginPath();cx.moveTo(x0,ye);cx.lineTo(x0+w,ye);cx.stroke();
      const pc=v=>`${v>=e?'+':''}${fmt((v-e)/e*100,2)} %`,rr=Math.abs(sl-e)?Math.abs(tp-e)/Math.abs(sl-e):0;
      const ink=cssv('--ink'),lx=x0+6,L_=(y,dn,txt)=>lab({x:lx,y:dn?y+3:y-3,txt,fg:ink,ax:0,ay:dn?0:1});
      L_(yt,yt<ye,`${t.tp} ${fmt(tp,cur.d)} (${pc(tp)})`);L_(ys,ys<ye,`${t.sl} ${fmt(sl,cur.d)} (${pc(sl)})`);L_(ye,yt>ye,`${t.rr} ${fmt(rr,2)}`);break}
  }
  if(isSel){cx.fillStyle=cssv('--bg');cx.strokeStyle=c;cx.lineWidth=2;
    const hs=HN(d)?q.slice(0,HN(d)):d.type==='text'||d.type==='hline'||d.type==='vline'?[{x:d.type==='hline'?B.x+B.w/2:q[0].x,y:d.type==='vline'?B.h/2:q[0].y}]:[q[0],q[q.length-1]];
    if(d.type==='icon'&&q[0].x!=null){const H_=iconH(d,q[0]);cx.setLineDash([3,3]);cx.lineWidth=1;cx.beginPath();cx.arc(q[0].x,q[0].y,13*(d.sz||1.2)+3,0,7);cx.stroke();cx.beginPath();cx.moveTo(q[0].x,q[0].y);cx.lineTo(H_.r.x,H_.r.y);cx.stroke();cx.setLineDash([]);cx.lineWidth=2;
      cx.beginPath();cx.arc(H_.r.x,H_.r.y,5,0,7);cx.fill();cx.stroke();cx.fillRect(H_.s.x-4,H_.s.y-4,8,8);cx.strokeRect(H_.s.x-4,H_.s.y-4,8,8);return}
    hs.forEach(h=>{if(h.x==null||h.y==null)return;cx.beginPath();cx.arc(h.x,h.y,5,0,7);cx.fill();cx.stroke()})}
}
const labs=el('labs');
function flushLabs(B){const S_=labs.style;S_.left=B.x+'px';S_.width=B.w+'px';S_.height=B.h+'px';
  while(labs.children.length<LBL.length)labs.appendChild(document.createElement('div'));
  [...labs.children].forEach((n,i)=>{const o=LBL[i],st=n.style;if(!o){st.display='none';return}st.display='flex';
    const k=o.txt+(o.bell?'|b':'');if(n._k!==k){n._k=k;n.innerHTML=(o.bell?'<svg viewBox="0 0 24 24" style="width:12px;height:12px;stroke-width:2.4"><path d="M6 8a6 6 0 0112 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 003.4 0"/></svg>':'')+esc(o.txt)}
    st.left=(o.x-B.x)+'px';st.top=o.y+'px';st.transform=`translate(${-o.ax*100}%,${-o.ay*100}%)`;st.background=o.bg||'transparent';st.color=o.fg;
    st.font=o.f||'600 12px Inter,system-ui,sans-serif';st.padding=o.pad||(o.bg?'2px 6px':'0');st.textAlign=o.center?'center':'left'})}
function render(){
  requestAnimationFrame(render);
  const W=wrap.clientWidth,H=wrap.clientHeight,r=devicePixelRatio||1;
  if(cv.width!==Math.round(W*r)||cv.height!==Math.round(H*r)){cv.width=Math.round(W*r);cv.height=Math.round(H*r)}
  cx.setTransform(cv.width/W,0,0,cv.height/H,0,0);cx.clearRect(0,0,W,H);LBL=[];if(!main||!data.length)return;
  const B=box();cx.save();cx.beginPath();cx.rect(B.x,0,B.w,B.h);cx.clip();
  const vr=chart.timeScale().getVisibleLogicalRange(),tA=vr?iTime(vr.from-2):-Infinity,tB=vr?iTime(vr.to+2):Infinity,seen=t=>t>=tA&&t<=tB;
  if(indOn('ichi')&&IND.ichi.cloud){const I=ichiC(),bm=new Map(I.B.map(x=>[x.time,x.value]));let prev=null;
    I.A.forEach(a=>{const bv=bm.get(a.time);if(bv==null||!seen(a.time)){prev=null;return}const x=t2x(a.time),ya=p2y(a.value),yb=p2y(bv);
      if(prev&&x!=null&&prev.x!=null&&ya!=null&&yb!=null){cx.fillStyle=a.value>=bv?'rgba(76,175,80,.13)':'rgba(244,67,54,.13)';cx.beginPath();cx.moveTo(prev.x,prev.ya);cx.lineTo(x,ya);cx.lineTo(x,yb);cx.lineTo(prev.x,prev.yb);cx.closePath();cx.fill()}prev={x,ya,yb}})}
  if(indOn('nday')&&tf<86400){cx.strokeStyle=IND.nday.c;cx.globalAlpha=.55;cx.lineWidth=1;cx.setLineDash([4,4]);ndays().forEach(tm=>{if(!seen(tm))return;const x=t2x(tm);if(x==null||x<B.x||x>B.x+B.w)return;cx.beginPath();cx.moveTo(Math.round(x)-.5,0);cx.lineTo(Math.round(x)-.5,B.h);cx.stroke()});cx.setLineDash([]);cx.globalAlpha=1}
  if(!hidden){D.forEach(d=>{if(!d.hid&&visOK(d.vis))drawOne(d,B,d===sel)});if(temp)drawOne(temp,B,false)}
  if(meas){const a=P2(meas.a),b=P2(meas.b);if(a.x!=null&&b.x!=null){const t=t_(),dp=meas.b.p-meas.a.p,pct=dp/meas.a.p*100,col=dp>=0?'#2962ff':'#ef4444',sg=dp>=0?'+':'';
    cx.fillStyle=col;cx.globalAlpha=.16;cx.fillRect(a.x,a.y,b.x-a.x,b.y-a.y);cx.globalAlpha=1;cx.strokeStyle=col;cx.lineWidth=1;
    const mx=(a.x+b.x)/2,my=(a.y+b.y)/2;cx.beginPath();cx.moveTo(mx,a.y);cx.lineTo(mx,b.y);cx.moveTo(a.x,my);cx.lineTo(b.x,my);cx.stroke();
    const n=Math.round(tIdx(meas.b.t)-tIdx(meas.a.t)),sc=Math.abs(meas.b.t-meas.a.t),dj=Math.floor(sc/86400),hh=Math.floor(sc%86400/3600),mi=Math.floor(sc%3600/60);
    const dur=dj?`${dj} j${hh?' '+hh+' h':''}`:hh?`${hh} h${mi?' '+mi+' min':''}`:`${mi} min`;
    const up=dp>=0;lab({x:mx,y:up?Math.min(a.y,b.y)-6:Math.max(a.y,b.y)+6,txt:`${sg}${fmt(dp,cur.d)} (${sg}${fmt(pct,2)} %)\n${n} ${t.bars}, ${dur}`,bg:col,fg:'#fff',ax:.5,ay:up?1:0,pad:'4px 10px',center:1})}}
  const ac=cssv('--al');
  ALS.forEach(a=>{if(a.s!==cur.n||!a.on)return;const y=p2y(a.v);if(y==null)return;cx.strokeStyle=ac;cx.lineWidth=a===sel||a===hovO?2:1;cx.setLineDash([6,4]);cx.beginPath();cx.moveTo(B.x,y);cx.lineTo(B.x+B.w,y);cx.stroke();cx.setLineDash([]);
    tagRight(B,y,fmt(a.v,cur.d),ac,'#000',1)});
  cx.restore();flushLabs(B);
  const a=chart.priceScale(PS(),0).options().autoScale;if(a!==SC.auto){SC.auto=a;bar()}
}

function local(e){const r=wrap.getBoundingClientRect(),sx=r.width/wrap.clientWidth||1,sy=r.height/wrap.clientHeight||1;return{x:(e.clientX-r.left)/sx,y:(e.clientY-r.top)/sy}}
// Courbe d'indicateur sous le curseur (graphe principal), à 6 px près
function indHit(p){const t=x2t(p.x);if(t==null||!data.length)return null;let best=null;
  indS.forEach(s=>{if(s._pane!==0||!s._k)return;const a=s._fn();if(!a.length)return;let lo=0,hi=a.length-1;while(lo<hi){const m=(lo+hi)>>1;a[m].time<t?lo=m+1:hi=m}
    [a[lo],a[lo-1]].forEach(q=>{if(!q)return;const y=p2y(q.value),xx=t2x(q.time);if(y==null||xx==null||Math.abs(xx-p.x)>Math.max(12,chart.timeScale().options().barSpacing))return;const d=Math.abs(y-p.y);if(d<6&&(!best||d<best.d))best={k:s._k,d}})});
  return best&&best.k}
function inPane(p){const B=box();return p.x>=B.x&&p.x<=B.x+B.w&&p.y>=0&&p.y<=B.h}
let grab=false,pend=null,hovO=null;
function done(o){temp=null;pend=null;D.push(o);sel=o;setTool('cur');snap();chip()}
wrap.addEventListener('pointerdown',e=>{
  if(e.button===2)return;const p=local(e);grab=false;if(!inPane(p))return;
  if(meas&&meas.live){grab=true;e.preventDefault();e.stopPropagation();meas.live=false;return}
  if(meas)meas=null;
  if(e.shiftKey&&tool==='cur'){grab=true;e.preventDefault();e.stopPropagation();const q=pt(p.x,p.y);meas={a:q,b:{...q},live:true};return}
  if(tool!=='cur'){
    grab=true;e.preventDefault();e.stopPropagation();
    if(tool==='alert'){addAlert(y2p(p.y));setTool('cur');return}
    if(tool==='hline'){done({type:'hline',pts:[{t:null,p:snapP(p.x,p.y)}],c:COL[0]});return}
    if(tool==='vline'){done({type:'vline',pts:[{t:x2t(p.x),p:null}],c:COL[0]});return}
    if(tool==='text'){openText(p,null);return}
    if(tool==='icon'){done({type:'icon',ic:lastIcon,pts:[pt(p.x,p.y)],c:ICC[lastIcon]});return}
    if(tool==='measure'){const q=pt(p.x,p.y);meas={a:q,b:{...q},live:true};setTool('cur');return}
    if(tool==='long'||tool==='short'){const q=pt(p.x,p.y),sg=tool==='long'?-1:1,t2=iTime(tIdx(q.t)+25);done({type:tool,pts:[q,{t:t2,p:y2p(p.y+90*sg)},{t:t2,p:y2p(p.y-45*sg)}],c:COL[0]});return}
    if(pend){pend.pts[1]=pt(p.x,p.y);done(pend);return}
    if(TWO.includes(tool)){temp={type:tool,pts:[pt(p.x,p.y),pt(p.x,p.y)],c:tool==='fib'?'#787b86':COL[0]};drag={k:'new',x0:p.x,y0:p.y}}
    else{temp={type:tool,pts:[pt(p.x,p.y)],c:tool==='hl'?'#f0b90b':COL[0]};drag={k:'paint'}}
    wrap.setPointerCapture(e.pointerId);return;
  }
  const h=hit(p.x,p.y);
  if(!h){if(sel){sel=null;chip()}return}
  grab=true;e.preventDefault();e.stopPropagation();sel=h.o;chip();
  const orig=h.k==='a'?[{x:0,y:p2y(h.o.v)}]:h.o.pts.map(P2);
  drag={k:h.k,o:h.o,h:h.h,x0:p.x,y0:p.y,orig,moved:false};wrap.setPointerCapture(e.pointerId);
},true);
['mousedown','touchstart'].forEach(ev=>wrap.addEventListener(ev,e=>{if(grab)e.stopPropagation()},true));
wrap.addEventListener('pointermove',e=>{
  const p=local(e);
  if(!drag){
    if(pend){pend.pts[1]=pt(p.x,p.y);temp=pend}
    if(meas&&meas.live)meas.b=pt(p.x,p.y);
    const h=tool==='cur'&&inPane(p)?hit(p.x,p.y):null;hovO=h?h.o:null;wrap.style.cursor=tool!=='cur'?'crosshair':h?(h.h!=null?'grab':h.k==='a'?'ns-resize':'move'):'';return}
  e.stopPropagation();
  if(drag.k==='new'){temp.pts[1]=pt(p.x,p.y);return}
  if(drag.k==='paint'){temp.pts.push(pt(p.x,p.y));return}
  const dx=p.x-drag.x0,dy=p.y-drag.y0;if(Math.abs(dx)+Math.abs(dy)>2)drag.moved=true;
  if(drag.k==='a'){drag.o.v=y2p(drag.orig[0].y+dy);return}
  const o=drag.o;
  if(drag.h==='r'||drag.h==='s'){const c=drag.orig[0];if(drag.h==='r'){let r=Math.atan2(p.x-c.x,-(p.y-c.y));if(e.shiftKey)r=Math.round(r/(Math.PI/12))*Math.PI/12;o.rot=r}else o.sz=Math.min(6,Math.max(.4,Math.hypot(p.x-c.x,p.y-c.y)/17));return}
  o.pts=o.pts.map((q,i)=>{if(drag.h!=null&&i!==drag.h)return q;const g=drag.orig[i];
    return{t:q.t==null?null:x2t(g.x+dx),p:q.p==null?null:(drag.h!=null?snapP(g.x+dx,g.y+dy):y2p(g.y+dy))}});
  if((o.type==='long'||o.type==='short')&&drag.h>0){const t=o.pts[drag.h].t;o.pts[1].t=t;o.pts[2].t=t}
},true);
wrap.addEventListener('pointerup',e=>{
  if(!drag)return;const p=local(e);e.stopPropagation();
  if(drag.k==='new'){if(Math.hypot(p.x-drag.x0,p.y-drag.y0)<5){pend=temp}else done(temp)}
  else if(drag.k==='paint'){if(temp.pts.length>1)done(temp);else temp=null}
  else if(drag.moved){if(drag.k==='a')drag.o.last=undefined;snap();chip()}
  drag=null;grab=false;
},true);
wrap.addEventListener('dblclick',e=>{const p=local(e),h=hit(p.x,p.y);if(h&&h.o.type==='text'){e.stopPropagation();openText(P2(h.o.pts[0]),h.o)}},true);
wrap.addEventListener('contextmenu',e=>{
  const p=local(e);if(!inPane(p))return;e.preventDefault();e.stopPropagation();
  const t=t_(),h=hit(p.x,p.y),price=y2p(p.y),pr=fmt(price,cur.d);let html='';
  if(!h){const k=indHit(p);if(k){indCtx(k,e.clientX,e.clientY);return}}
  if(h){sel=h.o;chip();
    if(h.k==='a')html+=`<div class="mh">${esc(t.alert)} ${fmt(h.o.v,cur.d)}</div>`+t.trig.map((x,i)=>`<div class="mi${h.o.t===i?' on':''}"><button data-a="t${i}">${esc(x)}<span class="ck"></span></button></div>`).join('')+`<div class="mi"><button data-a="del" style="color:var(--down)">${esc(t.cx.delal)}</button></div>`;
    else html+=`<div class="cm">${COL.map(c=>`<button data-c="${c}" style="background:${c}"></button>`).join('')}</div>`+(h.o.type==='text'?`<div class="mi"><button data-a="edit">${esc(t.cx.edit)}</button></div>`:'')
      +`<div class="mi"><button data-a="cp">${esc(t.copyL)}<span class="kb">Ctrl+C</span></button></div><div class="mi"><button data-a="vis">${esc(t.vis)}</button></div><div class="mi"><button data-a="front">${esc(t.front)}</button></div><div class="mi"><button data-a="back">${esc(t.back)}</button></div><div class="mi"><button data-a="del" style="color:var(--down)">${esc(t.cx.del)}</button></div>`;
    html+='<hr style="border:0;border-top:1px solid var(--line);margin:4px 0">';}
  const kb=k=>KEYS&&KEYS[k]?`<span class="kb">${esc(KEYS[k])}</span>`:'';
  html+=`<div class="mi"><button data-a="al">${esc(t.cx.al.replace('{p}',pr))}${kb('alert')}</button></div><div class="mi"><button data-a="hl">${esc(t.cx.hl.replace('{p}',pr))}</button></div>`
   +(CLIP?`<div class="mi"><button data-a="paste">${esc(t.pasteL)}<span class="kb">Ctrl+V</span></button></div>`:'')
   +`<div class="mi"><button data-a="rs">${esc(t.cx.rs)}${kb('reset')}</button></div><div class="mi"><button data-a="otree">${esc(t.tree)}</button></div><div class="mi"><button data-a="set">${esc(t.settings)}</button></div>`;
  menu.innerHTML=html;
  menu.onclick=ev=>{ev.stopPropagation();const b=ev.target.closest('button');if(!b)return;const a=b.dataset.a;closeMenu();
    if(b.dataset.c){sel.c=b.dataset.c;snap();chip();return}
    if(a==='del')delSel();
    else if(a==='edit')openText(P2(h.o.pts[0]),h.o);
    else if(a&&a[0]==='t'){h.o.t=+a[1];snap();chip();list()}
    else if(a==='al')addAlert(price);
    else if(a==='hl'){D.push({type:'hline',pts:[{t:null,p:price}],c:COL[0]});sel=D[D.length-1];snap();chip()}
    else if(a==='rs')resetView();
    else if(a==='cp')copySel();else if(a==='paste')pasteClip(price);else if(a==="otree")objTree();else if(a==='set')openSettings();
    else if(a==='vis')visDlg((t.dnames||{})[h.o.type]||h.o.type,h.o,()=>snap());
    else if(a==='front'||a==='back'){const i=D.indexOf(h.o);if(i>=0){D.splice(i,1);a==='front'?D.push(h.o):D.unshift(h.o);snap()}}};
  openMenu(e.clientX,e.clientY)},true);

// Copier / coller un dessin (Ctrl+C / Ctrl+V) : le collage est décalé pour rester visible
let CLIP=null;
function copySel(){if(sel&&sel.pts){CLIP=JSON.parse(JSON.stringify(sel));toastMsg(t_().copied)}}
function pasteClip(atPrice){if(!CLIP)return;const o=JSON.parse(JSON.stringify(CLIP)),dt=sec()*3,dp=atPrice!=null&&o.pts[0].p!=null?atPrice-o.pts[0].p:0;
  o.pts.forEach(q=>{if(q.t!=null&&atPrice==null)q.t=iTime(tIdx(q.t)+3);if(q.p!=null)q.p+=dp});D.push(o);sel=o;snap();chip()}
addEventListener('keydown',e=>{if(cfgOn()||dlg.style.display==='grid'||e.target.closest&&e.target.closest('input,textarea,select'))return;if(!(e.ctrlKey||e.metaKey)||e.shiftKey||e.altKey)return;const k=e.key.toLowerCase();
  if(k==='c'&&sel&&sel.pts){copySel();e.preventDefault()}if(k==='v'&&CLIP){pasteClip();e.preventDefault()}});
function toastMsg(m){const h=el('hint');if(!h)return;h.textContent=m;h.style.display='block';clearTimeout(h._t);h._t=setTimeout(()=>{h.style.display=''},1400)}
// Arborescence des objets : bougies et indicateurs (ordre réglable), puis dessins (toujours au-dessus du graphe)
function objTree(){const t=t_(),DN=t.dnames||{};
  const ser=[{k:'main',n:cur.n+', '+t.candles},...indKeys().filter(k=>indCfg(k).on&&!['vol','rsi','st','nday'].includes(k)).map(k=>({k,n:indName(k),hid:indCfg(k).hid}))];
  const rank=k=>{const i=ZORD.indexOf(k);return i<0?999:i};ser.sort((a,b)=>rank(a.k)-rank(b.k));let Z=ser.map(x=>x.k);
  const draw=()=>{el('df').innerHTML=`<p class="sm">${esc(t.treeh)}</p><h3>${esc(t.treeS)}</h3>`+Z.map((k,i)=>{const s=ser.find(x=>x.k===k);return `<div class="tr" data-z="${k}"><span>${esc(s.n)}</span><span class="tb">${k!=='main'?`<button data-eye="${k}" title="${esc(s.hid?t.show:t.hide)}" aria-label="${esc(s.hid?t.show:t.hide)}">${ico(s.hid?'eyeoff':'eye')}</button>`:''}<button data-up="${i}" ${i?'':'disabled'} title="${esc(t.front)}" aria-label="${esc(t.front)}">${ico('up')}</button><button data-dn="${i}" ${i<Z.length-1?'':'disabled'} title="${esc(t.back)}" aria-label="${esc(t.back)}">${ico('down')}</button></span></div>`}).join('')
     +`<h3>${esc(t.treeD)}</h3>`+(D.length?[...D].reverse().map(d=>{const i=D.indexOf(d);return `<div class="tr${d===sel?' on':''}" data-d="${i}"><span><i style="background:${d.c||'#999'}"></i>${esc(DN[d.type]||d.type)}${d.txt?' « '+esc(String(d.txt).slice(0,20))+' »':''}</span><span class="tb"><button data-heye="${i}" title="${esc(d.hid?t.show:t.hide)}" aria-label="${esc(d.hid?t.show:t.hide)}">${ico(d.hid?'eyeoff':'eye')}</button><button data-dup="${i}" ${i<D.length-1?'':'disabled'} title="${esc(t.front)}" aria-label="${esc(t.front)}">${ico('up')}</button><button data-ddn="${i}" ${i?'':'disabled'} title="${esc(t.back)}" aria-label="${esc(t.back)}">${ico('down')}</button><button data-ddel="${i}" class="danger" title="${esc(t.cx.del)}" aria-label="${esc(t.cx.del)}">${ico('x')}</button></span></div>`}).join(''):`<p class="sm">${esc(t.treeNone)}</p>`)};
  openDlg(t.tree,'',()=>{});draw();
  el('df').onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
    if(d.up!=null||d.dn!=null){const i=+(d.up??d.dn),j=d.up!=null?i-1:i+1;[Z[i],Z[j]]=[Z[j],Z[i]];ZORD=Z;store.set('zord',ZORD);applyOrder()}
    if(d.eye){const c=indCfg(d.eye);c.hid=!c.hid;ser.find(x=>x.k===d.eye).hid=c.hid;buildInd();legend()}
    if(d.heye!=null){const o=D[+d.heye];o.hid=!o.hid;snap()}
    if(d.dup!=null||d.ddn!=null){const i=+(d.dup??d.ddn),j=d.dup!=null?i+1:i-1;[D[i],D[j]]=[D[j],D[i]];snap()}
    if(d.ddel!=null){const o=D[+d.ddel];if(sel===o){sel=null;chip()}D.splice(+d.ddel,1);snap()}
    draw()}}
const tin=el('tin');let tEdit=null,tPos=null;
function openText(p,o){tEdit=o;tPos=o?{...o.pts[0]}:pt(p.x,p.y);tin.style.left=p.x+'px';tin.style.top=(p.y-20)+'px';tin.value=o?o.txt:'';tin.style.display='block';setTimeout(()=>tin.focus(),0)}
function closeText(ok){if(tin.style.display!=='block')return;tin.style.display='none';const v=tin.value.trim();
  if(ok&&v){if(tEdit){tEdit.txt=v;snap()}else done({type:'text',pts:[tPos],txt:v,c:M==='light'?'#131722':'#d1d4dc'})}else setTool('cur');tEdit=null}
tin.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter')closeText(true);if(e.key==='Escape')closeText(false)});
tin.addEventListener('blur',()=>closeText(true));

/* Barre flottante de l'objet sélectionné */
function chip(){
  const c=el('chip'),t=t_();
  if(!sel){c.style.display='none';return}
  if(sel.v!=null){
    c.innerHTML=`<b style="display:flex;gap:6px;align-items:center;color:var(--al)">${ico('bell')}${esc(sel.s)}</b><select id="cc">${t.cond.map((x,i)=>`<option value="${i}"${i===sel.c?' selected':''}>${x}</option>`).join('')}</select><select id="ct">${t.trig.map((x,i)=>`<option value="${i}"${i===sel.t?' selected':''}>${x}</option>`).join('')}</select><input id="cm" placeholder="${t.msg}" value="${esc(sel.m||'')}" style="width:120px"><button class="del" id="cdel" title="${esc(t.cx.delal)}" aria-label="${esc(t.cx.delal)}">${ico('trash')}</button>`;
    el('cc').onchange=e=>{sel.c=+e.target.value;snap();list()};el('ct').onchange=e=>{sel.t=+e.target.value;snap();list()};
    el('cm').onchange=e=>{sel.m=e.target.value.trim();snap();list()};el('cm').onkeydown=e=>e.stopPropagation();
  }else{
    c.innerHTML=COL.map(x=>`<button class="sw${x===sel.c?' on':''}" data-c="${x}" style="background:${x}"></button>`).join('')+`<button class="del" id="cdel" title="${esc(t.cx.del)}" aria-label="${esc(t.cx.del)}">${ico('trash')}</button>`;
    c.querySelectorAll('.sw').forEach(b=>b.onclick=()=>{sel.c=b.dataset.c;snap();chip()});
  }
  el('cdel').onclick=delSel;c.style.display='flex';
}
function delSel(){if(!sel)return;if(sel.v!=null)ALS.splice(ALS.indexOf(sel),1);else D.splice(D.indexOf(sel),1);sel=null;snap();chip();list()}

/* ---------- Alertes ---------- */
function addAlert(v){if(v==null||!isFinite(v))return;const a={s:cur.n,c:0,v:+v.toFixed(cur.d),t:0,m:'',on:true};ALS.unshift(a);sel=a;snap();chip();list()}
chart.subscribeCrosshairMove(p=>{hov=p.time?data.find(b=>b.time===p.time)||null:null;legend()});
let AC=null;function actx(){try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume();return AC}catch(e){return null}}
function tone(a,f,t0,dur,type,vol){const o=a.createOscillator(),g=a.createGain();o.type=type||'sine';o.frequency.value=f;g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(vol,t0+.01);g.gain.exponentialRampToValueAtTime(.0001,t0+dur);o.connect(g).connect(a.destination);o.start(t0);o.stop(t0+dur+.05)}
const SND={bell:a=>{const t=a.currentTime;tone(a,1318.5,t,1.6,'sine',.2);tone(a,2637,t,.9,'sine',.06);tone(a,3955,t,.5,'sine',.03)},
  chime:a=>{const t=a.currentTime;[1318.5,1046.5,784].forEach((f,i)=>tone(a,f,t+i*.2,1,'sine',.15))},
  ding:a=>{tone(a,1046.5,a.currentTime,1,'triangle',.2)},
  soft:a=>{const t=a.currentTime;tone(a,660,t,.6,'sine',.12);tone(a,880,t+.14,.7,'sine',.1)},
  beep:a=>{const t=a.currentTime;tone(a,880,t,.12,'square',.05);tone(a,880,t+.2,.12,'square',.05)},none:()=>{}};
function playSnd(k){const a=actx();if(a&&SND[k])SND[k](a)}
function beep(){playSnd(P.snd)}
addEventListener('pointerdown',()=>{if(AC&&AC.state==='suspended')AC.resume()},{once:true});
function toast(a){const t=t_(),s=U[a.s],d=document.createElement('div');d.className='toast';
  d.innerHTML=`${ico('bell')}<div><b>${esc(t.fmsg[a.c].replace('{s}',a.s).replace('{v}',fmt(a.v,s?s.d:2)))}</b><span>${esc(t.fired)}</span>${a.m?`<span>${esc(a.m)}</span>`:''}</div><button aria-label="${esc(t.shut)}" title="${esc(t.shut)}">${ico('x')}</button>`;
  d.querySelector('button').onclick=()=>d.remove();el('toasts').prepend(d);setTimeout(()=>d.remove(),15000);beep();notifyBg(a)}
function checkAlerts(){let ch=false;
  ALS.forEach(a=>{if(!a.on||drag&&drag.o===a)return;const s=U[a.s];if(!s)return;const now=px(s),was=a.last??now;a.last=now;
    const upX=was<a.v&&now>=a.v,dnX=was>a.v&&now<=a.v;
    if(a.c===0?(upX||dnX):a.c===1?upX:dnX){toast(a);if(a.t===0){a.on=false;if(sel===a){sel=null;chip()}}ch=true}});
  if(ch){store.set('alerts',ALS);list()}}

/* ---------- Panneau de droite ---------- */
const chg=s=>(px(s)-s.p)/s.p*100;
const STAR='<svg viewBox="0 0 24 24"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>';
const DOTS='<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></svg>';
const fav=()=>LISTS.find(l=>l.id==='fav');
const norm=x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
/* Nom lisible dans la langue affichée ; la recherche trouve les deux langues. « Différé » seulement si une vraie source est branchée. */
const nom=n=>(L==='en'&&NAMES_EN[n])||NAMES[n]||'',nomTous=n=>norm((NAMES[n]||'')+' '+(NAMES_EN[n]||'')),differe=s=>s.x&&!!DATA.src(s.n);
function findSyms(q){const v=norm(q.trim());return Object.keys(U).filter(n=>!v||norm(n).includes(v)||nomTous(n).includes(v)).sort((a,b)=>(norm(b).startsWith(v)-norm(a).startsWith(v))||(norm(nom(b)).startsWith(v)-norm(nom(a)).startsWith(v)))}
function symSearch(anchor,onPick,init,foot,onFoot,ph){const t=t_(),m=el('menu');
  m.innerHTML=`<div class="srch"><input class="inp" id="sq" placeholder="${esc(ph||t.srchph)}" autocomplete="off"><div class="res" id="sres"></div>${foot?`<div class="sfoot">${foot}</div>`:''}</div>`;
  let hits=[],k=0;const q=el('sq'),res=el('sres');
  const draw=()=>{hits=findSyms(q.value).slice(0,40);k=0;
    res.innerHTML=hits.length?hits.map((n,i)=>`<button data-n="${esc(n)}" class="${i===k?'on':''}"><b>${esc(n)}</b><small>${esc(nom(n))}</small><small>${esc(t.lists[U[n].s==='etf'?'idx':U[n].s])}</small></button>`).join(''):`<div class="empty">${esc(t.nores)}</div>`};
  q.oninput=draw;q.onkeydown=e=>{e.stopPropagation();if(e.key==='Escape')return closeMenu();
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();k=Math.max(0,Math.min(hits.length-1,k+(e.key==='ArrowDown'?1:-1)));res.querySelectorAll('button').forEach((b,i)=>b.classList.toggle('on',i===k));res.children[k]&&res.children[k].scrollIntoView({block:'nearest'})}
    if(e.key==='Enter'&&hits[k]){closeMenu();onPick(hits[k])}};
  m.onclick=e=>{e.stopPropagation();const f=e.target.closest('[data-foot]');if(f&&onFoot){onFoot(f.dataset.foot);return}const b=e.target.closest('[data-n]');if(b){closeMenu();onPick(b.dataset.n)}};
  const r=anchor.getBoundingClientRect();m.style.minWidth='340px';openMenu(r.left,r.bottom+4);q.value=init||'';draw();q.focus();setTimeout(()=>q.focus(),0)}
const goSym=n=>{cur=U[n];load()};
el('hsym').onclick=e=>{e.stopPropagation();symSearch(el('hsym'),goSym)};
const isSec=n=>typeof n==='string'&&n[0]==='§';
const curList=()=>LISTS.find(l=>l.id===LIST)||LISTS[0];
function addTo(n,l){l=l||curList();if(!l.items.includes(n)){l.items.push(n);store.set('lists',LISTS)}list()}
// Tri mémorisé par liste : clic = croissant, re-clic = décroissant, 3e clic = ordre manuel
el('cols').onclick=e=>{const b=e.target.closest('.srt');if(!b)return;const k=b.dataset.sort,l=curList(),S=l.sort||{},d0=k==='n'?1:-1;l.sort=S.k!==k?{k,d:d0}:S.d===d0?{k,d:-d0}:null;if(!l.sort)delete l.sort;store.set('lists',LISTS);list()};
let HID={};  // symboles des sections repliées (pas dans la page, mais à garder lors d'un glisser-déposer)
// Panneau de droite redimensionnable (largeur mémorisée)
(()=>{const app=document.querySelector('.app'),sp=el('split'),set=w=>{w=Math.max(240,Math.min(Math.round(innerWidth*.55),w));app.style.setProperty('--sw',w+'px');return w};let W=store.get('sw',310);set(W);
  sp.title=t_().splitTip;sp.addEventListener('pointerdown',e=>{e.preventDefault();sp.setPointerCapture(e.pointerId);sp.classList.add('on');const x0=e.clientX,w0=W;
    sp.onpointermove=ev=>{W=set(w0+(x0-ev.clientX))};sp.onpointerup=()=>{sp.onpointermove=null;sp.classList.remove('on');store.set('sw',W)}});
  sp.ondblclick=()=>{W=set(310);store.set('sw',W)}})();
function list(){
  const t=t_(),n=ALS.filter(a=>a.on).length;
  el('tw').textContent=t.wl;el('ta').innerHTML=esc(t.alerts)+(n?`<span>${n}</span>`:'');
  ['tw','ta'].forEach((id,i)=>el(id).classList.toggle('on',tab==='wa'[i]));
  el('lhead').style.display=tab==='w'?'':'none';
  if(tab==='a'){el('pane').innerHTML=ALS.length?ALS.map((a,i)=>{const s=U[a.s];return `<div class="al${a.on?'':' done'}"><b>${esc(a.s)} ${esc(t.cond[a.c].toLowerCase())} ${fmt(a.v,s?s.d:2)}</b><small>${esc(a.m||'')}${a.m?', ':''}${esc(t.trig[a.t])}, ${a.on?t.active:t.ended}</small><button class="x" data-k="${i}" aria-label="${esc(t.cx.del)}" title="${esc(t.cx.del)}">${ico('x')}</button></div>`}).join(''):`<div class="empty">${esc(t.noal)}</div>`;return}
  const ls=el('lsel');ls.innerHTML=LISTS.map(l=>`<option value="${esc(l.id)}"${l.id===LIST?' selected':''}>${esc(lname(l))}</option>`).join('');
  const l=curList(),F=fav().items,S=l.sort||{};
  const ar=k=>S.k===k?ico(S.d>0?'sortup':'sortdown'):'';[['n','c1'],['p','c2'],['c','c3']].forEach(([k,tk])=>{const b=el('cols').querySelector(`[data-sort="${k}"]`);b.innerHTML=esc(t[tk])+ar(k);b.classList.toggle('on',S.k===k)});
  // groupes : symboles avant la 1re section, puis une section et ses symboles ; le tri se fait dans chaque groupe
  const G=[{s:null,it:[]}];l.items.forEach(n=>{if(isSec(n))G.push({s:n,it:[]});else if(U[n])G[G.length-1].it.push(n)});
  const v=n=>S.k==='n'?n:S.k==='p'?px(U[n]):chg(U[n]);if(S.k)G.forEach(g=>g.it.sort((a,b)=>{const x=v(a),y=v(b);return(x<y?-1:x>y?1:0)*S.d}));
  const closed=l.closed||[];HID={};
  const row=n=>{const s=U[n],c=chg(s);return `<div class="row${s===cur?' on':''}" data-s="${esc(n)}" draggable="true" title="${esc(nom(n))}"><button class="st${F.includes(n)?' on':''}" data-f="${esc(n)}" aria-label="${esc(t.favl)}">${STAR}</button><span class="n">${esc(n)}${differe(s)?'<sup>D</sup>':''}</span><span class="p">${fmt(px(s),s.d)}</span><span class="c ${c>=0?'up':'down'}">${c>=0?'+':''}${fmt(c,2)} %</span></div>`};
  const h=G.map(g=>{if(!g.s)return g.it.map(row).join('');const cl=closed.includes(g.s);if(cl)HID[g.s]=g.it;
    return `<div class="row sec${cl?' cl':''}" data-s="${esc(g.s)}" draggable="true"><span class="tw">${ico('down')}</span><b>${esc(g.s.slice(1))}</b><span class="cnt">${g.it.length}</span></div>`+(cl?'':g.it.map(row).join(''))}).join('');
  el('pane').innerHTML=(h||`<div class="empty">${esc(t.lempty)}</div>`)+`<button class="addrow" id="addrow">${esc(t.addsymb)}</button>`;
}
function tickList(){if(tab!=='w')return;document.querySelectorAll('#pane .row').forEach(r=>{const s=U[r.dataset.s];if(!s)return;const c=chg(s);
  r.querySelector('.p').textContent=fmt(px(s),s.d);const e=r.querySelector('.c');e.className='c '+(c>=0?'up':'down');e.textContent=`${c>=0?'+':''}${fmt(c,2)} %`})}
el('tw').onclick=()=>{tab='w';list()};el('ta').onclick=()=>{tab='a';list()};
el('lsel').onchange=e=>{LIST=e.target.value;store.set('list',LIST);list()};
// Petit champ de saisie dans le menu (nom de section, de liste…)
function askName(label,val,done){const m=el('menu'),r=el('lsel').getBoundingClientRect();m.innerHTML=`<div class="mh">${esc(label)}</div><div style="padding:6px 8px"><input class="inp" id="anm" value="${esc(val||'')}"></div>`;
  m.onclick=e=>e.stopPropagation();if(!m.classList.contains('open'))openMenu(r.left,r.bottom+4);const i=el('anm');i.focus();i.select();i.onkeydown=e=>{e.stopPropagation();if(e.key==='Escape')closeMenu();if(e.key==='Enter'&&i.value.trim()){const v=i.value.trim();closeMenu();done(v)}}}
el('lnew').onclick=e=>{e.stopPropagation();const t=t_();
  symSearch(el('lnew'),n=>addTo(n),'',`<button data-foot="sec">${ico('plus')} ${esc(t.newsec)}</button><button data-foot="list">${ico('plus')} ${esc(t.newlistb)}</button>`,
    k=>{if(k==='sec')askName(t.secname,'',v=>{const l=curList(),nm='§'+v;if(!l.items.includes(nm)){l.items.push(nm);store.set('lists',LISTS)}list()});
        else askName(t.newlist,'',v=>{const id='u'+Date.now();LISTS.push({id,name:v,items:[cur.n]});LIST=id;store.set('lists',LISTS);store.set('list',LIST);list()})},t.addsymph)};
el('pane').addEventListener('click',e=>{
  if(e.target.closest('#addrow')){e.stopPropagation();el('lnew').click();return}
  const x=e.target.closest('.x');if(x){const a=ALS[+x.dataset.k];if(sel===a){sel=null;chip()}ALS.splice(+x.dataset.k,1);snap();list();return}
  const f=e.target.closest('.st');if(f){const F=fav().items,n=f.dataset.f,i=F.indexOf(n);i<0?F.push(n):F.splice(i,1);store.set('lists',LISTS);list();return}
  const r=e.target.closest('.row');if(!r)return;
  if(r.classList.contains('sec')){const l=curList(),c=l.closed||(l.closed=[]),i=c.indexOf(r.dataset.s);i<0?c.push(r.dataset.s):c.splice(i,1);store.set('lists',LISTS);list();return}
  cur=U[r.dataset.s];load()
});
el('pane').addEventListener('contextmenu',e=>{const r=e.target.closest('.row');if(!r||tab!=='w')return;e.preventDefault();e.stopPropagation();
  r.classList.contains('sec')?secMenu(r.dataset.s,e.clientX,e.clientY):rowMenu(r.dataset.s,e.clientX,e.clientY)});
// Clic droit sur un symbole : favoris, ajouter à (dépliant), nouvelle section au-dessus, retirer
function rowMenu(n,X,Y){const t=t_(),m=el('menu'),F=fav().items,isF=F.includes(n);
  const draw=open=>{m.innerHTML=`<div class="mh">${esc(n)} <span class="fn">${esc(nom(n))}</span></div>`
    +(LIST!=='fav'?`<div class="mi"><button data-a="fav">${esc(isF?t.rmfav:t.addfav)}</button></div>`:'')
    +`<div class="mi"><button data-a="to">${esc(t.addto)}<span style="margin-left:auto">${ico(open?'down':'right')}</span></button></div>`
    +(open?`<div id="addto">`+LISTS.filter(l=>l.id!==LIST).map(l=>`<div class="mi sub${l.items.includes(n)?' on':''}"><button data-to="${esc(l.id)}">${esc(lname(l))}<span class="ck"></span></button></div>`).join('')+`</div>`:'')
    +`<div class="mi"><button data-a="sec">${esc(t.newsecabove)}</button></div><div class="mi"><button data-a="rm" class="danger">${esc(t.remove)}</button></div>`};
  draw(false);
  m.onclick=e=>{e.stopPropagation();const b=e.target.closest('button');if(!b)return;const a=b.dataset.a;
    if(a==='to'){draw(!el('addto'));return}
    if(b.dataset.to){const l=LISTS.find(x=>x.id===b.dataset.to),i=l.items.indexOf(n);i<0?l.items.push(n):l.items.splice(i,1);store.set('lists',LISTS);b.parentNode.classList.toggle('on',i<0);list();return}
    if(a==='fav'){const i=F.indexOf(n);i<0?F.push(n):F.splice(i,1)}
    if(a==='rm'){const l=curList();l.items=l.items.filter(x=>x!==n)}
    if(a==='sec'){askName(t.secname,'',v=>{const l=curList(),nm='§'+v;if(l.items.includes(nm))return;l.items.splice(l.items.indexOf(n),0,nm);if(l.sort)delete l.sort;store.set('lists',LISTS);list()});return}
    store.set('lists',LISTS);closeMenu();list()};
  openMenu(X,Y)}
function secMenu(sn,X,Y){const t=t_(),m=el('menu');
  m.innerHTML=`<div class="mh">${esc(sn.slice(1))}</div><div class="mi"><button data-a="ren">${esc(t.rensec)}</button></div><div class="mi"><button data-a="del" class="danger">${esc(t.delsec)}</button></div>`;
  m.onclick=e=>{e.stopPropagation();const b=e.target.closest('button');if(!b)return;const l=curList();
    if(b.dataset.a==='del'){l.items=l.items.filter(x=>x!==sn);if(l.closed)l.closed=l.closed.filter(x=>x!==sn);store.set('lists',LISTS);closeMenu();list()}
    if(b.dataset.a==='ren')askName(t.rensec,sn.slice(1),v=>{const nm='§'+v;l.items=l.items.map(x=>x===sn?nm:x);if(l.closed)l.closed=l.closed.map(x=>x===sn?nm:x);store.set('lists',LISTS);list()})};
  openMenu(X,Y)}
function side(){const c=chg(cur);el('dname').textContent=cur.n;if(el('dfull'))el('dfull').textContent=nom(cur.n);el('dprice').textContent=fmt(px(cur),cur.d);
  el('dchg').className=c>=0?'up':'down';el('dchg').textContent=`${c>=0?'+':''}${fmt(c,2)} % ${t_().day}`}

/* ---------- Barres et menus ---------- */
const DRAW=[['trend','<path d="M4 19L20 5"/><circle cx="4" cy="19" r="1.5"/><circle cx="20" cy="5" r="1.5"/>'],['hline','<path d="M3 12h18"/>'],['vline','<path d="M12 3v18"/>'],['arrow','<path d="M5 19L19 5M10 5h9v9"/>'],['rect','<rect x="4" y="6" width="16" height="12" rx="1"/>'],['fib','<path d="M3 5h18M3 9.5h18M3 13h18M3 19h18"/>'],
  ['brush','<path d="M4 20c3 0 4-2 4-4l9-9 3 3-9 9c-2 0-4 1-4 4"/>'],['hl','<path d="M4 20h6M9 15l-3 3 2 2 3-3M9 15l8-8 3 3-8 8z"/>'],['text','<path d="M6 5h12M12 5v14"/>'],['long','<path d="M4 4v16h16"/><path d="M7 15l4-4 3 3 5-6"/>'],['short','<path d="M4 4v16h16"/><path d="M7 8l4 4 3-3 5 6"/>'],['measure','<path d="M3 17L17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>']];
const ICD={up:['M12 4l7 8h-4v8H9v-8H5z','f'],down:['M12 20l7-8h-4V4H9v8H5z','f'],check:['M4 12l5 5L20 6','s'],cross:['M5 5l14 14M19 5L5 19','s'],flag:['M5 21V4M5 4h11l-2 4 2 4H5','s'],pin:['M12 6a6 6 0 100 12 6 6 0 000-12z','f']};
const ICC={up:'#22c55e',down:'#ef4444',check:'#22c55e',cross:'#ef4444',flag:'#2962ff',pin:'#f0b90b'};
const ICONS=Object.keys(ICD).map(k=>[k,ICD[k][1]==='f'?`<path d="${ICD[k][0]}" fill="currentColor" stroke="none"/>`:`<path d="${ICD[k][0]}"/>`]);
const ICP={};function drawIcon(n,x,y,c,s,rot){const [d,m]=ICD[n];const P_=ICP[n]||(ICP[n]=new Path2D(d));cx.save();cx.translate(x,y);cx.rotate(rot||0);cx.scale(s,s);cx.translate(-12,-12);if(m==='f'){cx.fillStyle=c;cx.fill(P_)}else{cx.strokeStyle=c;cx.lineWidth=3;cx.lineCap='round';cx.lineJoin='round';cx.stroke(P_)}cx.restore()}
let lastIcon=store.get('lastIcon','up');
const ICN=Object.fromEntries(DRAW);ICN.cur='<path d="M6 3l12 9-5 1-3 6z"/>';ICN.mag='<path d="M6 4v8a6 6 0 0012 0V4h-4v8a2 2 0 01-4 0V4z"/>';ICN.clr='<path d="M5 7h14M9 7V5h6v2M7 7l1 13h8l1-13"/>';
const EYE=h=>IC[h?'eyeoff':'eye'];
const DRAWF=['trend','hline','vline','arrow','rect','brush','hl'];
let lastDraw=store.get('lastDraw','trend');if(!DRAWF.includes(lastDraw))lastDraw='trend';
const ttl=k=>{const t=t_().tools[k]||'',s=KEYS&&KEYS[k];return s?`${t} (${s})`:t};
const TDEF=['cur','grp','igrp','fib','text','long','short','measure','|1','mag','eye','clr'];let TORD=store.get('tord',TDEF);TORD=TORD.filter(k=>TDEF.includes(k));TORD=TORD.concat(TDEF.filter(k=>!TORD.includes(k)));
function tools(){const b=(k,on,ic,cls='')=>`<button class="tool ${cls}${on?' on':''}" data-k="${k}" draggable="true" title="${esc(ttl(k))}" aria-label="${esc(ttl(k))}"><svg viewBox="0 0 24 24">${ic}</svg></button>`;
  const M_={cur:()=>b('cur',tool==='cur',ICN.cur),grp:()=>b('grp',DRAWF.includes(tool),ICN[lastDraw],'grp'),igrp:()=>b('igrp',tool==='icon',Object.fromEntries(ICONS)[lastIcon],'grp'),mag:()=>b('mag',magnet,ICN.mag),eye:()=>b('eye',hidden,EYE(hidden)),clr:()=>b('clr',0,ICN.clr),lay:()=>b('lay',typeof LAY!=='undefined'&&LAY!=='1',LAYI[typeof LAY!=='undefined'?LAY:'1']||LAYI[1])};
  el('tools').innerHTML=TORD.map(k=>k[0]==='|'?`<hr data-k="${k}" draggable="true">`:M_[k]?M_[k]():b(k,tool===k,ICN[k])).join('');
  el('alb').classList.toggle('on',tool==='alert')}
const fly=el('fly');
function openFly(btn,kind){const t=t_(),it=kind==='i'?ICONS:DRAW.filter(x=>DRAWF.includes(x[0]));fly.dataset.kind=kind;
  fly.innerHTML=it.map(([k,ic])=>{const lab=kind==='i'?t.ics[k]:t.tools[k],sc=kind==='i'?'':KEYS[k];return `<button data-k="${k}" class="${(kind==='i'?tool==='icon'&&k===lastIcon:k===tool)?'on':''}"${kind==='i'?` style="color:${ICC[k]}"`:''}><svg viewBox="0 0 24 24">${ic}</svg><span style="flex:1;color:var(--ink)">${esc(lab)}</span>${sc?`<span style="color:var(--mute);font-size:12px">${esc(sc)}</span>`:''}</button>`}).join('');
  const r=btn.getBoundingClientRect();fly.style.left=r.right+6+'px';fly.style.top=Math.max(8,Math.min(r.top,innerHeight-it.length*40-20))+'px';fly.style.display='block'}
fly.addEventListener('click',e=>{e.stopPropagation();const b=e.target.closest('button');if(!b)return;const k=b.dataset.k;fly.style.display='none';sel=null;chip();
  if(fly.dataset.kind==='i'){lastIcon=k;store.set('lastIcon',k);setTool('icon')}else{lastDraw=k;store.set('lastDraw',k);setTool(k)}});
document.addEventListener('click',e=>{if(!fly.contains(e.target)&&!e.target.closest('.grp'))fly.style.display='none'});
function setTool(k){tool=k;pend=null;temp=null;tools();const h=t_().hint[k];el('hint').textContent=h||'';el('hint').style.display=h?'block':'none'}
el('tools').addEventListener('click',e=>{const b=e.target.closest('.tool');if(!b)return;const k=b.dataset.k;
  if(k==='lay'){menu.style.display==='block'&&menu.dataset.k==='lay'?closeMenu():layMenu(b);return}
  if(k==='grp'||k==='igrp'){const kind=k==='igrp'?'i':'d';fly.style.display==='block'&&fly.dataset.kind===kind?fly.style.display='none':openFly(b,kind);return}
  if(k==='mag'){magnet=!magnet;tools();return}
  if(k==='eye'){hidden=!hidden;tools();return}
  if(k==='clr'){if(D.length){D=[];sel=null;snap();chip()}return}
  sel=null;chip();setTool(k==='cur'||tool===k?'cur':k)});

function bar(){
  const t=t_();
  el('mhs').textContent=cur.n;el('mht').innerHTML=[...new Set([...TFL,tf])].sort((a,b)=>a-b).map(x=>`<option value="${x}"${x===tf?' selected':''}>${tfLab(x)}</option>`).join('');
  el('tf').innerHTML=[...TFL].sort((a,b)=>a-b).map(x=>`<button class="hb${x===tf?' on':''}" data-s="${x}">${tfLab(x)}</button>`).join('')+`<button class="hb" data-e="1" title="${esc(t.tfedit)}" style="color:var(--mute)"><svg viewBox="0 0 24 24" style="width:16px;height:16px"><path d="M12 5v14M5 12h14"/></svg></button>`;
  el('sc').innerHTML=['auto','log','inv','rs'].map(k=>`<button class="${SC[k]?'on':''}" data-k="${k}" title="${t.sc[k]}" aria-label="${t.sc[k]}">${k==='inv'?ico('invert'):k==='rs'?ico('reset'):k}</button>`).join('');
  el('ctico').innerHTML=['<path d="M7 4v16M17 4v16"/><rect x="5" y="8" width="4" height="7"/><rect x="15" y="6" width="4" height="9"/>','<path d="M7 4v16M4 8h3M7 15h3M17 4v16M14 7h3M17 14h3"/>','<path d="M3 17l5-6 4 4 8-9"/>'][ctype];
  el('ctype').title=t.ct[ctype];el('undo').title=t.undo;el('redo').title=t.redo;el('undo').disabled=hi<=0;el('redo').disabled=hi>=hist.length-1;el('gear').title=t.settings;el('lnew').title=t.newlistb;el('lnew').setAttribute('aria-label',t.newlistb);el('dx').title=t.shut;el('dx').setAttribute('aria-label',t.shut);el('alb').title='Alt+A';
  el('mode').title=M==='dark'?t.light:t.dark;
  el('mode').innerHTML=M==='dark'?'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>':'<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z"/></svg>';
}
el('mhs').onclick=e=>{e.stopPropagation();symSearch(el('mhs'),goSym)};
el('mht').onchange=e=>{tf=+e.target.value;store.set('tf',tf);load(true)};
function setTf(s){tf=s;store.set('tf',tf);load(true)}
el('tf').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.e){e.stopPropagation();if(menu.style.display==='block'&&menu.dataset.k==='tf'){closeMenu();return}tfMenu(b);return}tf=+b.dataset.s;store.set('tf',tf);load(true)};
function tfMenu(){const btn=el('tf').querySelector('[data-e]');menu.dataset.k='tf';const t=t_(),all=[...new Set([...TFP,...TFL])].sort((a,b)=>a-b);
  menu.innerHTML=`<div class="mh">${esc(t.tfedit)}</div>`+all.map(x=>`<div class="mi${TFL.includes(x)?' on':''}"><button data-s="${x}">${tfLab(x)}<span class="ck"></span></button></div>`).join('')+`<div style="padding:6px 8px"><input class="inp" id="tfnew" placeholder="${esc(t.tfph)}"></div>`;
  menu.onclick=e=>{e.stopPropagation();const b=e.target.closest('button');if(!b)return;const x=+b.dataset.s,i=TFL.indexOf(x);
    if(i<0)TFL.push(x);else if(TFL.length>1){TFL.splice(i,1);if(tf===x){tf=TFL[0];load(true)}}store.set('tfl',TFL);bar();tfMenu(btn)};
  const r=btn.getBoundingClientRect();openMenu(r.left,r.bottom+4);
  const i=el('tfnew');i.onkeydown=e=>{e.stopPropagation();if(e.key!=='Enter')return;const v=tfParse(i.value);if(!v){i.style.borderColor='var(--down)';return}
    if(!TFL.includes(v))TFL.push(v);tf=v;store.set('tfl',TFL);store.set('tf',tf);closeMenu();load(true)}}
el('sc').onclick=e=>{const b=e.target.closest('button');if(!b)return;const k=b.dataset.k;
  if(k==='rs')return resetView();
  SC[k]=!SC[k];
  if(k==='auto')chart.priceScale(PS(),0).applyOptions({autoScale:SC.auto});skin();bar()};
el('ctype').onclick=()=>{ctype=(ctype+1)%3;makeMain();buildInd();bar()};
el('undo').onclick=undo;el('redo').onclick=redo;
el('hmore').onclick=e=>{e.stopPropagation();if(menu.style.display==='block'&&menu.dataset.k==='more')return closeMenu();const t=t_();menu.dataset.k='more';
  const it=[...(INST?[['inst',t.install]]:[]),['wel',t.wel.menu],['pill',t.ci.title],['prof',t.profs],['layb',t.lay],['cmp',t.cmpb],['ind',t.ind],['alb',t.alert],['ctype',t.ct[ctype]],['undo',t.undo],['redo',t.redo],['gear',t.settings],['mode',M==='dark'?t.light:t.dark],['lang',L==='fr'?'English':'Français']];
  menu.innerHTML=it.map(([k,l])=>`<div class="mi"><button data-c="${k}">${esc(l)}</button></div>`).join('');
  menu.onclick=ev=>{ev.stopPropagation();const b=ev.target.closest('[data-c]');if(!b)return;const k=b.dataset.c;closeMenu();if(!['gear','mode','lang','inst'].includes(k))closeSettings();
    if(k==='cmp'){symSearch(el('hmore'),addCmp)}else if(k==='inst'){installApp()}else if(k==='wel'){welcome()}else if(k==='layb'){layMenu(el('hmore'))}else if(k==='prof'){profMenu(el('hmore'))}else if(k==='ind'){indMenu();const r=el('hmore').getBoundingClientRect();openMenu(r.right-240,r.bottom+4)}else el(k).click()};
  const r=el('hmore').getBoundingClientRect();openMenu(r.right-240,r.bottom+4)};
el('alb').onclick=()=>{sel=null;chip();setTool(tool==='alert'?'cur':'alert')};

const menu=el('menu');
// Ouvre le menu et le garde entièrement dans la fenêtre (largeur et hauteur mesurées)
function openMenu(x,y){menu.style.left=x+'px';menu.style.top=y+'px';menu.style.display='block';const r=menu.getBoundingClientRect();
  menu.style.left=Math.max(8,Math.min(x,innerWidth-r.width-8))+'px';menu.style.top=Math.max(8,Math.min(y,innerHeight-r.height-8))+'px'}
function closeMenu(){menu.style.display='none';menu.onclick=null;menu.style.minWidth='';menu.dataset.k=''}
const TOG='#tf [data-e],#ind,#layb,.grp,#lnew,.dots,#hsym,#gear,[data-k="lay"],#hmore,.ssym,#cmp,#prof';
document.addEventListener('pointerdown',e=>{const t=e.target;if(menu.style.display==='block'&&!menu.contains(t)&&!(t.closest&&t.closest(TOG)))closeMenu();if(fly.style.display==='block'&&!fly.contains(t)&&!(t.closest&&t.closest('.grp')))fly.style.display='none'},true);
document.addEventListener('click',e=>{if(!menu.contains(e.target)&&!(e.target.closest&&e.target.closest(TOG)))closeMenu()});
const GEAR='<svg viewBox="0 0 24 24" style="width:16px;height:16px"><path d="M12.2 2h-.4a2 2 0 00-2 2v.2a2 2 0 01-1 1.7l-.4.3a2 2 0 01-2 0l-.2-.1a2 2 0 00-2.7.7l-.2.4a2 2 0 00.7 2.7l.2.1a2 2 0 011 1.7v.5a2 2 0 01-1 1.7l-.2.1a2 2 0 00-.7 2.7l.2.4a2 2 0 002.7.7l.2-.1a2 2 0 012 0l.4.3a2 2 0 011 1.7v.2a2 2 0 002 2h.4a2 2 0 002-2v-.2a2 2 0 011-1.7l.4-.3a2 2 0 012 0l.2.1a2 2 0 002.7-.7l.2-.4a2 2 0 00-.7-2.7l-.2-.1a2 2 0 01-1-1.7v-.5a2 2 0 011-1.7l.2-.1a2 2 0 00.7-2.7l-.2-.4a2 2 0 00-2.7-.7l-.2.1a2 2 0 01-2 0l-.4-.3a2 2 0 01-1-1.7V4a2 2 0 00-2-2z"/><circle cx="12" cy="12" r="3"/></svg>';
function indMenu(){const t=t_(),st=menu.scrollTop;setTimeout(()=>{menu.scrollTop=st},0);
  const hd=k=>`<div class="mh">${esc(t.indg[k])}</div>`;
  menu.innerHTML=hd('avg')+IND.ma.map((m,i)=>`<div class="mi${m.on?' on':''}"><button data-k="ma${i}"><span><i style="background:${m.c}"></i>${t.sma} ${m.p}</span><span class="ck"></span></button><button class="g" data-g="ma">${GEAR}</button></div>`).join('')
   +IND.ema.map((m,i)=>`<div class="mi${m.on?' on':''}"><button data-k="ema${i}"><span><i style="background:${m.c}"></i>${t.ema} ${m.p}</span><span class="ck"></span></button><button class="g" data-g="ema">${GEAR}</button></div>`).join('')
   +`<div class="mi${IND.vwap.on?' on':''}"><button data-k="vwap"><span>VWAP</span><span class="ck"></span></button><button class="g" data-g="vwap">${GEAR}</button></div>`
   +hd('trend')+`<div class="mi${IND.ichi.on?' on':''}"><button data-k="ichi"><span>Ichimoku ${IND.ichi.t}, ${IND.ichi.k}, ${IND.ichi.s}</span><span class="ck"></span></button><button class="g" data-g="ichi">${GEAR}</button></div>`
   +`<div class="mi${IND.nday.on?' on':''}"><button data-k="nday"><span>${t.nday}</span><span class="ck"></span></button><button class="g" data-g="nday">${GEAR}</button></div>`
   +hd('osc')+`<div class="mi${IND.rsi.on?' on':''}"><button data-k="rsi"><span>${t.rsi} ${IND.rsi.p}</span><span class="ck"></span></button><button class="g" data-g="rsi">${GEAR}</button></div>`
   +`<div class="mi${IND.st.on?' on':''}"><button data-k="st"><span>${t.st} ${IND.st.k}, ${IND.st.s}, ${IND.st.d}</span><span class="ck"></span></button><button class="g" data-g="st">${GEAR}</button></div>`
   +hd('vol')+`<div class="mi${IND.vol.on?' on':''}"><button data-k="vol"><span>${t.vol}</span><span class="ck"></span></button><button class="g" data-g="vol">${GEAR}</button></div>`;
  menu.querySelectorAll('.g').forEach(b=>{b.title=t.params;b.setAttribute('aria-label',t.params)});
  menu.onclick=e=>{e.stopPropagation();const b=e.target.closest('button');if(!b)return;
    if(b.dataset.g){closeMenu();indDlg(b.dataset.g);return}
    const c=indCfg(b.dataset.k);c.on=!c.on;if(c.on)c.hid=false;buildInd();legend();indMenu()}}
el('ind').onclick=e=>{e.stopPropagation();if(menu.style.display==='block')return closeMenu();indMenu();const r=el('ind').getBoundingClientRect();openMenu(r.left,r.bottom+4)};

/* Boîte de dialogue générique (réglages, options d'indicateur) */
const dlg=el('dlg');let dApply=null,dReset=null;
let dBack=null;
// Une seule fenêtre à la fois : réglages, menus et palettes se ferment, et la page derrière ne répond plus (ni au clic, ni au clavier).
function openDlg(title,html,apply,reset){closeSettings();closeMenu();fly.style.display='none';const t=t_();if(dlg.style.display!=='grid')dBack=document.activeElement;
  el('df').onclick=null;el('dt').textContent=title;el('dreset').style.display=reset?'':'none';el('df').innerHTML=html;dApply=apply;dReset=reset;el('dreset').textContent=t.reset;el('dok').textContent=t.shut;el('dx').title=t.shut;el('dx').setAttribute('aria-label',t.shut);
  dlg.style.display='grid';document.querySelector('.app').inert=true;el('df').scrollTop=0;
  el('df').querySelectorAll('input,select').forEach(i=>{i.addEventListener('input',()=>dApply());i.addEventListener('change',()=>dApply());i.addEventListener('keydown',e=>{if(e.key!=='Escape')e.stopPropagation()})})}
const closeDlg=()=>{if(dlg.style.display!=='grid')return;dlg.style.display='none';document.querySelector('.app').inert=false;if(dBack&&dBack.focus)dBack.focus({preventScroll:true})};
el('dx').onclick=closeDlg;el('dok').onclick=closeDlg;el('dreset').onclick=()=>{dReset&&dReset()};dlg.onclick=e=>{if(e.target===dlg)closeDlg()};
// mêmes champs, interrupteurs et lignes que l'écran des réglages (sRow, sSw)
const num=(id,v,min=1,max=500,lab,step)=>`<input class="inp num" type="number" min="${min}" max="${max}"${step?` step="${step}"`:''} id="${id}" value="${v}"${lab?` aria-label="${esc(lab)}"`:''}>`;
const tg=(id,on)=>`<input type="checkbox" class="tg" id="${id}"${on?' checked':''}>`;
const col=(id,v,lab)=>`<input type="color" id="${id}" value="${v}"${lab?` aria-label="${esc(lab)}"`:''}>`;
// moyennes mobiles : une ligne par courbe (période, couleur, affichée)
const maRows=(list,name,p,c,on)=>list.map((m,i)=>{const n=name+' '+(i+1),t=t_();return `<div class="srow">${sTx(`<label for="${on+i}">${esc(n)}</label>`)}<span class="sctl">${num(p+i,m.p,1,500,n+', '+t.period.toLowerCase())}${col(c+i,m.c,n+', '+t.color.toLowerCase())}${tg(on+i,m.on)}</span></div>`}).join('');
const nv=(id,d)=>{const v=parseInt(el(id).value,10);return v>0&&v<=500?v:d};
function indDlg(k){const t=t_();if(/^ma\d/.test(k))k='ma';if(/^ema\d/.test(k))k='ema';
  if(k==='ma')openDlg(t.ma,maRows(IND.ma,t.ma,'m','mc','mo'),
    ()=>{IND.ma.forEach((m,i)=>{m.p=nv('m'+i,m.p);m.c=el('mc'+i).value;m.on=el('mo'+i).checked});buildInd();legend()},()=>{IND.ma=JSON.parse(JSON.stringify(DEFI.ma));closeDlg();buildInd();legend()});
  if(k==='vol'){const V=IND.vol;openDlg(t.vol,sRow('vu',t.sup,col('vu',V.up||P.up))+sRow('vd',t.sdown,col('vd',V.down||P.down))+sRow('vo',t.opac,num('vo',V.op,10,100,'',5))+sSw('vp',t.inpane,V.pane),
    ()=>{V.up=el('vu').value;V.down=el('vd').value;V.op=Math.min(100,Math.max(10,parseInt(el('vo').value,10)||35));V.pane=el('vp').checked;buildInd()},()=>{IND.vol={...DEFI.vol,on:true};closeDlg();buildInd()})}
  if(k==='rsi')openDlg(t.rsi,sRow('rp',t.period,num('rp',IND.rsi.p))+sRow('rc',t.color,col('rc',IND.rsi.c))+sSw('rov',t.onmain,IND.rsi.over),()=>{IND.rsi.p=nv('rp',14);IND.rsi.c=el('rc').value;IND.rsi.over=el('rov').checked;buildInd()},()=>{IND.rsi={...DEFI.rsi,on:true};closeDlg();buildInd()});
  if(k==='vwap'){const V=IND.vwap,[o,h,b,c]=t.ohlc,SR={hlc3:`(${h} + ${b} + ${c}) / 3`,hl2:`(${h} + ${b}) / 2`,ohlc4:`(${o} + ${h} + ${b} + ${c}) / 4`,close:c};
    openDlg(t.vwap,sRow('va',t.anc,`<select class="inp wide" id="va">${sOpt([0,1,2],V.anc,i=>t.ancs[i])}</select>`)
      +sRow('vs',t.srcl,`<select class="inp wide" id="vs">${sOpt(Object.keys(SR),V.src,x=>SR[x])}</select>`)
      +sSw('vb',t.bands,V.bands)+sRow('vm',t.mult,num('vm',V.mult,.5,5,'',.5))+sSw('vh',t.hideD,V.hideD),
    ()=>{V.anc=+el('va').value;V.src=el('vs').value;V.bands=el('vb').checked;V.mult=Math.min(5,Math.max(.5,parseFloat(el('vm').value)||1));V.hideD=el('vh').checked;buildInd();legend()},
    ()=>{IND.vwap={...DEFI.vwap,on:true};closeDlg();buildInd();legend()})}
  if(k==='ema')openDlg('EMA',maRows(IND.ema,'EMA','e','ec','eo'),
    ()=>{IND.ema.forEach((m,i)=>{m.p=nv('e'+i,m.p);m.c=el('ec'+i).value;m.on=el('eo'+i).checked});buildInd();legend()},()=>{IND.ema=JSON.parse(JSON.stringify(DEFI.ema));closeDlg();buildInd();legend()});
  if(k==='ichi')openDlg('Ichimoku',sRow('it','Tenkan',num('it',IND.ichi.t))+sRow('ik','Kijun',num('ik',IND.ichi.k))+sRow('is','Senkou B',num('is',IND.ichi.s))+sSw('ic',t.cloud,IND.ichi.cloud),
    ()=>{IND.ichi.t=nv('it',9);IND.ichi.k=nv('ik',26);IND.ichi.s=nv('is',52);IND.ichi.cloud=el('ic').checked;buildInd();legend()},()=>{IND.ichi={...DEFI.ichi,on:true};closeDlg();buildInd();legend()});
  if(k==='nday')openDlg(t.nday,`<p class="shelp">${esc(t.ndayh)}</p>`+sRow('nc',t.color,col('nc',IND.nday.c)),()=>{IND.nday.c=el('nc').value;buildInd()},()=>{IND.nday={...DEFI.nday,on:true};closeDlg();buildInd()});
  if(k==='st')openDlg(t.st,sRow('sk','%K '+t.period,num('sk',IND.st.k))+sRow('ss',t.ksm,num('ss',IND.st.s))+sRow('sd',t.dp,num('sd',IND.st.d)),
    ()=>{IND.st.k=nv('sk',14);IND.st.s=nv('ss',3);IND.st.d=nv('sd',3);buildInd()},()=>{IND.st={...DEFI.st,on:true};closeDlg();buildInd()});
}
/* Réglages : un écran à la place du graphique. Rien n'est écrit avant « Enregistrer les réglages ».
   Le graphique reste en place dessous (masqué) : il garde sa taille, son cadrage et ses dessins. */
const SECS=['disp','scale','data','alerts','bk','keys'],ZONES=['local','UTC','Europe/Paris','Europe/London','America/New_York','America/Chicago','Asia/Tokyo','Asia/Hong_Kong','Australia/Sydney'];
const NUMS=[['sro','ro',0,100],['smin','mins',1,20],['smax','maxs',10,100],['smt','mt',0,40],['smb','mb',0,40]];
const CHKS=[['sgrid','grid'],['scd','cd'],['sleft','left'],['spl','pl'],['sfol','fol'],['sfle','fle'],['snot','notif']];
let KB=null,cfgSec='disp',cfgY=0;
const cfgOn=()=>document.body.classList.contains('cfg');
const sTx=(label,sub)=>`<span class="stx">${label}${sub?`<small>${sub}</small>`:''}</span>`;
const sRow=(id,label,ctl,sub)=>`<div class="srow">${sTx(`<label for="${id}">${esc(label)}</label>`,sub)}<span class="sctl">${ctl}</span></div>`;
const sSw=(id,label,on,sub)=>`<label class="srow" for="${id}">${sTx(`<span>${esc(label)}</span>`,sub)}<input type="checkbox" class="tg" id="${id}"${on?' checked':''}></label>`;
const sBtn=(id,label,cls)=>`<button class="sbtn${cls?' '+cls:''}" type="button" id="${id}">${esc(label)}</button>`;
const sOpt=(list,cur,lab)=>list.map(v=>`<option value="${v}"${v===cur?' selected':''}>${esc(lab(v))}</option>`).join('');
function drawSettings(){const t=t_(),box=el('settings'),num=([id,k,a,b])=>sRow(id,t[id],`<input class="inp num" type="number" min="${a}" max="${b}" id="${id}" value="${P[k]}">`);
  const panel={
    disp:sRow('sup',t.cup,`<input type="color" id="sup" value="${P.up}">`)+sRow('sdown',t.cdown,`<input type="color" id="sdown" value="${P.down}">`)
      +sSw('sgrid',t.sgrid,P.grid)+sSw('scd',t.scd,P.cd)+sSw('sleft',t.sleft,P.left)+sSw('spl',t.spl,P.pl)
      +sRow('stz',t.tzl,`<select class="inp wide" id="stz">${sOpt(ZONES,P.tz,z=>z==='local'?t.tzloc:z.replace('_',' '))}</select>`),
    scale:NUMS.map(num).join('')+sSw('sfol',t.sfol,P.fol)+sSw('sfle',t.sfle,P.fle),
    data:sRow('stdk',t.tdkey,`<input class="inp key" type="password" autocomplete="off" spellcheck="false" id="stdk" value="${esc(TD.key())}" placeholder="${esc(t.tdph)}">`,`${esc(t.tdhelp)} <a href="https://twelvedata.com/register" target="_blank" rel="noopener noreferrer">${esc(t.tdget)}</a>`)
      +sRow('srelay',t.relay,`<input class="inp key" type="url" autocomplete="off" spellcheck="false" id="srelay" value="${esc(YH.url())}" placeholder="${esc(t.relayph)}">${sBtn('srtest',t.relaytest)}`,`${esc(t.relayhelp)}<span id="srst" role="status"></span>`)
      +sRow('srfm',t.rfm,`<select class="inp wide" id="srfm">${sOpt(['auto','eco','bal','act','rt','man'],TD.rf().mode,k=>t.prof[k])}</select>`,'<span id="rfest"></span>')
      +sRow('srfc',t.rfc,`<select class="inp wide" id="srfc">${sOpt([1,5,15,30],TD.rf().c,x=>x+' min')}</select>`)
      +sRow('srfl',t.rfl,`<select class="inp wide" id="srfl">${sOpt([5,15,30],TD.rf().l,x=>x+' min')}</select>`)
      +`<div class="srow"><span class="stx">${esc(t.tdused)}</span><span id="tdst">${esc(t.tdcount.replace('{n}',TD.used()))}</span></div>`,
    alerts:sSw('snot',t.notifl,P.notif,`${esc(t.notifh)}<span id="nst" role="status"></span>`)
      +sRow('ssnd',t.snd,`<select class="inp snd" id="ssnd">${sOpt(Object.keys(SND),P.snd,k=>t.snds[k])}</select>${sBtn('stest',t.test)}`),
    bk:sSw('abon',t.abon,ABK.get().on,'<span id="ablast"></span>')
      +`<div class="srow">${sTx(`<span>${esc(t.abfold)}</span>`,'<span id="abst" role="status"></span>')}<span class="sctl">${sBtn('abdir',t.abdir)}${sBtn('abnow',t.abnow)}</span></div>`
      +sSw('bsec',t.bsec,store.get('bsec',true),esc(t.bsech))
      +`<div class="srow">${sTx(`<span>${esc(t.cfgf)}</span>`,'<span id="bst" role="status"></span>')}<span class="sctl">${sBtn('bim',t.bim)}${sBtn('bdl',t.bdl)}<input type="file" id="bin" accept=".json,.txt,application/json,text/plain" hidden></span></div>`,
    keys:keysRows()+`<p class="shelp">${esc(t.keyhelp)}</p><p>${sBtn('kreset',t.kreset)}</p>`};
  const title={disp:t.sec.disp,scale:t.sec.scale,data:t.sec.data,alerts:t.alerts,bk:t.bk,keys:t.keys};
  box.setAttribute('aria-label',t.settings);
  box.innerHTML=`<div class="snav">${SECS.map(k=>`<button type="button" data-sec="${k}">${esc(title[k])}</button>`).join('')}</div>
    <div class="sbody">${SECS.map(k=>`<div class="spanel" data-p="${k}"><h2>${esc(title[k])}</h2>${panel[k]}</div>`).join('')}
    <div class="sact">${sBtn('sreset',t.sreset)}<span class="grow"></span>${sBtn('scancel',t.scancel)}${sBtn('ssave',t.ssave,'pri')}</div></div>`;
  box.querySelectorAll('[data-sec]').forEach(b=>b.onclick=()=>showSec(b.dataset.sec));
  if(TD.rf().mode!=='man')el('srfc').value=TD.plan().c;rfUI();
  ['srfm','srfc','srfl'].forEach(id=>el(id).onchange=rfUI);
  // actions immédiates : elles n'enregistrent aucun réglage
  el('srtest').onclick=async()=>{const u=el('srelay').value.trim(),st=el('srst'),say=h=>{st.innerHTML=' '+h};if(!u)return say(esc(t.wel.rlEmpty));say(esc(t.relaywait));
    try{const j=await YH.ping(u);say(ico('check')+' '+esc((j.v||1)<2?t.relayv1:t.relayok))}catch(e){say(ico('x')+' '+esc(t.relayko))}};
  el('snot').onchange=e=>{if(e.target.checked)askNotif()};   // la demande d'autorisation exige un geste
  el('stest').onclick=()=>playSnd(el('ssnd').value);
  ABK.ui();el('abdir').onclick=()=>ABK.pick();el('abnow').onclick=()=>ABK.run(true);
  el('bdl').onclick=()=>{const tx=cfgDump(el('bsec').checked,true);try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([tx],{type:'application/json'}));a.download='quiet-chart-config.json';document.body.appendChild(a);a.click();a.remove();bst(t.bdlok)}catch(e){bst(t.bfail)}};
  el('bim').onclick=()=>el('bin').click();el('bin').onchange=async e=>{const f=e.target.files[0];if(f)importText(await f.text(),f.name.replace(/\.[a-z]+$/i,''))};
  bindKb();el('kreset').onclick=()=>{KB={...DEFK};refreshKb()};
  el('sreset').onclick=()=>{el('sup').value=DEFP.up;el('sdown').value=DEFP.down;el('stz').value=DEFP.tz;el('ssnd').value=DEFP.snd;CHKS.forEach(([id,k])=>el(id).checked=DEFP[k]);NUMS.forEach(([id,k])=>el(id).value=DEFP[k])};
  el('scancel').onclick=closeSettings;el('ssave').onclick=saveSettings;
  showSec(cfgSec)}
function showSec(k){cfgSec=k;const box=el('settings');box.querySelectorAll('[data-sec]').forEach(b=>b.setAttribute('aria-current',b.dataset.sec===k));box.querySelectorAll('.spanel').forEach(n=>n.hidden=n.dataset.p!==k);box.scrollTop=0}
function openSettings(sec,focus){closeDlg();closeMenu();fly.style.display='none';
  if(!cfgOn()){setTool('cur');cfgY=scrollY;scrollTo(0,0);document.body.classList.add('cfg');KB={...KEYS};cfgSec=sec||'disp';drawSettings()}else if(sec)showSec(sec);
  (focus?el(focus):el('settings').querySelector('[aria-current="true"]')).focus()}
function closeSettings(){if(!cfgOn())return;const box=el('settings'),had=box.contains(document.activeElement);capKey=null;KB=null;document.body.classList.remove('cfg');box.innerHTML='';scrollTo(0,cfgY);if(had)el('gear').focus({preventScroll:true})}
// langue changée pendant les réglages : on redessine sans perdre ce qui est saisi
function redrawSettings(){const all=()=>[...el('settings').querySelectorAll('input[id]:not([type=file]),select[id]')],v=all().map(n=>[n.id,n.type==='checkbox'?n.checked:n.value]);capKey=null;drawSettings();
  v.forEach(([id,x])=>{const n=el(id);if(n.type==='checkbox')n.checked=x;else n.value=x});rfUI()}
// redessine les graphiques sans déplacer la vue
function keepView(f){const chs=[chart,...SUBO.map(o=>o.ch)],rg=chs.map(c=>c.timeScale().getVisibleLogicalRange());f();chs.forEach((c,i)=>{if(rg[i])c.timeScale().setVisibleLogicalRange(rg[i])})}
function saveSettings(){const num=([id,k,a,b])=>{const v=parseFloat(el(id).value);return [k,isFinite(v)?Math.min(b,Math.max(a,v)):DEFP[k]]};
  const np={tz:el('stz').value,snd:el('ssnd').value,up:el('sup').value,down:el('sdown').value,...Object.fromEntries(CHKS.map(([id,k])=>[k,el(id).checked])),...Object.fromEntries(NUMS.map(num))};
  const key=el('stdk').value.trim(),relay=el('srelay').value.trim(),md=el('srfm').value,rc=+el('srfc').value,rl=+el('srfl').value,r=TD.rf(),abon=el('abon').checked;
  const newKey=key!==TD.key(),newRelay=relay.replace(/\/+$/,'')!==YH.url(),newRf=md!==r.mode||md==='man'&&(rc!==r.c||rl!==r.l),newP=Object.keys(np).some(k=>np[k]!==P[k]);
  const put=(k,v)=>{try{v?localStorage.setItem(k,v):localStorage.removeItem(k)}catch(_){}};
  if(JSON.stringify(KB)!==JSON.stringify(KEYS)){KEYS={...KB};store.set('keys',KEYS)}
  store.set('bsec',el('bsec').checked);
  const abChg=abon!==ABK.get().on;if(abChg)ABK.set({on:abon});
  if(newRf)TD.setRf(md==='man'?{mode:md,c:rc,l:rl}:{mode:md});
  if(newKey)put('qc-tdkey',key);if(newRelay)put('qc-relay',relay);
  closeSettings();
  if(newP){const keep=['ro','mins','maxs','fle'].every(k=>np[k]===P[k]),draw=()=>{P=np;store.set('prefs',P);skin();buildInd();legend();list();side();clock()};if(keep)keepView(draw);else draw()}
  if(newKey||newRelay){if(newKey){TD.cache={};Object.values(U).forEach(s=>{if(TD.sym(s.n))s.rt=false})}if(newRelay){YH.cache={};Object.values(U).forEach(s=>{if(YH.sym(s.n))s.rt=false})}startTickers();load(true)}
  tools();status();
  if(abChg&&abon)ABK.run(false)}
el('gear').onclick=()=>cfgOn()?closeSettings():openSettings();
el('settings').addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();closeSettings()}});
// un bouton de la barre du haut qui agit sur le graphique y ramène d'abord (sans rien enregistrer)
document.querySelector('header').addEventListener('click',e=>{if(e.target.closest('button,#pill')&&!e.target.closest('#gear,#mode,#lang,#hmore,#instb'))closeSettings()},true);

/* Sauvegarde de la configuration */
const bst=m=>{const e=el('bst');if(e)e.textContent=m};
// withKeys : ajoute la clé Twelve Data et l'adresse du relais (seulement pour le fichier exporté, jamais dans les profils)
// typed : prendre ce qui est affiché dans les réglages, même pas encore enregistré (rien n'est écrit pour autant)
function cfgDump(withKeys,typed){const o={app:'graphes',/* identifiant de format : ne pas changer, les anciennes sauvegardes en dépendent */v:1,at:new Date().toISOString(),data:{}};try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith('gm2-'))o.data[k.slice(4)]=JSON.parse(localStorage.getItem(k))}}catch(e){}
  try{const pr=JSON.parse(localStorage.getItem('qc-prof')||'null');if(pr&&Object.keys(pr.all).length>1)o.profiles=pr}catch(e){}
  Object.assign(o.data,{lists:LISTS,list:LIST,alerts:ALS,draw:DR,ind:IND,prefs:P,keys:KEYS,tord:TORD,tfl:TFL,tf,sym:cur.n,lay:LAY,subs:SUBS,lang:L,mode:M});
  if(withKeys){const val=(id,q)=>{const f=typed&&el(id);return f?f.value.trim():localStorage.getItem(q)||''},k=val('stdk','qc-tdkey'),r=val('srelay','qc-relay');if(k||r)o.secrets={tdkey:k,relay:r}}return JSON.stringify(o,null,1)}
const ALI={SPX:'US500',SPX500:'US500',SP500:'US500',ES1:'US500',NDX:'US100',NQ1:'US100',DJI:'US30',DJIA:'US30',DE40:'DAX',GER40:'DAX',UKX:'FTSE100',UK100:'FTSE100',NI225:'NIKKEI',JP225:'NIKKEI',PX1:'CAC40',FR40:'CAC40',BTCUSDT:'BTCUSD',ETHUSDT:'ETHUSD',SOLUSDT:'SOLUSD',XRPUSDT:'XRPUSD',GOOG:'GOOGL',BRK_B:'BRK.B',BRKB:'BRK.B',TVC_VIX:'VIX'};
function importText(txt,name){const t=t_();let o=null;try{o=JSON.parse(txt)}catch(e){}
  if(o&&o.app==='graphes'&&o.data){try{if(o.profiles)localStorage.setItem('qc-prof',JSON.stringify(o.profiles));if(o.secrets){if(o.secrets.tdkey)localStorage.setItem('qc-tdkey',o.secrets.tdkey);if(o.secrets.relay)localStorage.setItem('qc-relay',o.secrets.relay)}Object.entries(o.data).forEach(([k,v])=>localStorage.setItem('gm2-'+k,JSON.stringify(v)))}catch(e){return bst(t.bfail)}bst(t.bimok);setTimeout(()=>location.reload(),400);return}
  const got=[],miss=[];txt.split(/[,\n\r;]+/).map(x=>x.trim()).filter(x=>x&&!x.startsWith('###')).forEach(x=>{const k=x.split(':').pop().toUpperCase().replace(/\s/g,''),n=U[k]?k:ALI[k];if(n&&U[n]){if(!got.includes(n))got.push(n)}else miss.push(k)});
  if(!got.length&&!miss.length)return bst(t.bnone);
  const id='u'+Date.now();LISTS.push({id,name:name||'TradingView',items:got});LIST=id;store.set('lists',LISTS);store.set('list',LIST);tab='w';list();
  bst(t.btv.replace('{n}',got.length).replace('{m}',miss.length)+(miss.length?' '+miss.slice(0,12).join(', ')+(miss.length>12?', etc.':''):''))}
/* Sauvegarde automatique chaque semaine (configuration complète, avec la clé et le relais si la case est cochée).
   Chrome / Edge : écrit « quiet-chart-sauvegarde.json » dans un dossier choisi une fois (le dossier est gardé dans IndexedDB).
   Autres navigateurs : télécharge un fichier daté. Ne marche que quand la page est ouverte (aucun serveur). Réglage dans qc-abk. */
const ABK={WEEK:7*86400000,FILE:'quiet-chart-sauvegarde.json',
  get(){try{return {on:true,last:0,dir:'',...JSON.parse(localStorage.getItem('qc-abk')||'{}')}}catch(e){return {on:true,last:0,dir:''}}},
  set(p){try{localStorage.setItem('qc-abk',JSON.stringify({...ABK.get(),...p}))}catch(e){}},
  fs:()=>typeof window.showDirectoryPicker==='function',
  db(){return new Promise((ok,ko)=>{const r=indexedDB.open('quiet-chart',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)})},
  async handle(h){const d=await ABK.db();return new Promise((ok,ko)=>{const tx=d.transaction('kv',h===undefined?'readonly':'readwrite'),s=tx.objectStore('kv'),r=h===undefined?s.get('dir'):s.put(h,'dir');r.onsuccess=()=>ok(h===undefined?r.result:h);r.onerror=()=>ko(r.error)})},
  async pick(){try{const h=await window.showDirectoryPicker({id:'quiet-chart',mode:'readwrite'});await ABK.handle(h);const c=el('abon');ABK.set(c?{dir:h.name}:{dir:h.name,on:true});if(c)c.checked=true;await ABK.run(true)}catch(e){if(e&&e.name!=='AbortError')ABK.msg(t_().abfail)}},
  msg(m){const e=el('abst');if(e)e.textContent=m},
  ui(){const t=t_(),s=ABK.get(),d=el('abdir');if(!d)return;d.style.display=ABK.fs()?'':'none';
    const when=s.last?new Date(s.last).toLocaleDateString(L==='fr'?'fr-FR':'en-US',{day:'numeric',month:'long',year:'numeric'}):t.abnever;
    el('ablast').textContent=t.ablast.replace('{w}',when);ABK.msg(ABK.fs()?(s.dir?t.abwhere.replace('{d}',s.dir):t.abnodir):t.abdl)},
  // force : sauvegarde tout de suite (clic) ; sinon seulement si la dernière date de plus de 7 jours
  async run(force){const s=ABK.get();if(!force&&(!s.on||Date.now()-s.last<ABK.WEEK))return;const t=t_(),tx=cfgDump(force&&el('bsec')?el('bsec').checked:store.get('bsec',true),force);
    if(ABK.fs()){let h=null;try{h=await ABK.handle()}catch(e){}
      if(!h){if(force)return ABK.pick();return ABK.ask(t.abask1)}
      let p='prompt';try{p=await h.queryPermission({mode:'readwrite'})}catch(e){}
      if(p!=='granted'){if(!force)return ABK.ask(t.abask2.replace('{d}',h.name));try{p=await h.requestPermission({mode:'readwrite'})}catch(e){}if(p!=='granted')return ABK.msg(t.abfail)}
      try{const f=await h.getFileHandle(ABK.FILE,{create:true}),w=await f.createWritable();await w.write(tx);await w.close()}catch(e){return ABK.msg(t.abfail)}}
    else{try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([tx],{type:'application/json'}));a.download='quiet-chart-sauvegarde-'+new Date().toISOString().slice(0,10)+'.json';document.body.appendChild(a);a.click();a.remove()}catch(e){return ABK.msg(t.abfail)}}
    ABK.set({last:Date.now()});ABK.ui();if(!force)ABK.note(t.abdone)},
  // petit message en bas à droite, avec un bouton si un clic est nécessaire (le navigateur exige un clic pour réautoriser le dossier)
  note(m,btn,act){const d=document.createElement('div');d.className='toast abn';d.innerHTML=`<div class="abt">${esc(m)}</div><button class="abx" aria-label="${esc(t_().shut)}">${ico('x')}</button>${btn?`<button class="sbtn pri">${esc(btn)}</button>`:''}`;
    d.querySelector('.abx').onclick=()=>d.remove();if(btn)d.querySelector('.pri').onclick=()=>{d.remove();act()};el('toasts').prepend(d);setTimeout(()=>d.remove(),btn?60000:8000)},
  ask(m){const s=ABK.get();if(Date.now()-(s.asked||0)<86400000)return;ABK.set({asked:Date.now()});ABK.note(m,t_().abgo,()=>ABK.run(true))}};  // rappel au plus une fois par jour
setTimeout(()=>{if(!FIRST)ABK.run(false)},4000);  // pas de rappel par-dessus l'écran d'accueilsetInterval(()=>ABK.run(false),3600000);
/* Écran d'accueil (premier lancement, ou menu « … » > Assistant de configuration) :
   importer une sauvegarde, puis la clé Twelve Data et le relais, chacun avec ses liens et un test immédiat. Tout est facultatif. */
const LNK={tdReg:'https://twelvedata.com/register',tdKey:'https://twelvedata.com/account/api-keys',cfReg:'https://dash.cloudflare.com/sign-up',cfWork:'https://dash.cloudflare.com/?to=/:account/workers-and-pages/create'};
function welcome(){const t=t_(),W=t.wel,k=localStorage.getItem('qc-tdkey')||'',r=localStorage.getItem('qc-relay')||'',a=(u,l)=>`<a class="wl" href="${u}" target="_blank" rel="noopener">${esc(l)} ${ico('ext')}</a>`;
  openDlg(W.title,`<div class="wel"><p class="sm">${esc(W.intro)}</p>
    <section><h3>${esc(W.bkT)}</h3><p class="sm">${esc(W.bkP)}</p><div class="row2">${sBtn('wimp',W.bkB)}<input type="file" id="wbin" accept=".json,.txt,application/json,text/plain" style="display:none"></div><p class="wst" id="wbst"></p></section>
    <section><h3>${esc(W.tdT)}</h3><p class="sm">${esc(W.tdP)}</p><ol><li>${a(LNK.tdReg,W.tdS1)}</li><li>${a(LNK.tdKey,W.tdS2)}</li><li>${esc(W.tdS3)}</li></ol>
      <div class="row2"><input class="inp" id="wkey" type="password" autocomplete="off" placeholder="${esc(W.tdPh)}" aria-label="${esc(W.tdPh)}" value="${esc(k)}">${sBtn('wkok',W.tdCheck)}</div><p class="wst" id="wkst"></p></section>
    <section><h3>${esc(W.rlT)}</h3><p class="sm">${esc(W.rlP)}</p><ol><li>${a(LNK.cfReg,W.rlS1)}</li><li>${a(LNK.cfWork,W.rlS2)}</li><li>${esc(W.rlS3)} ${sBtn('wcopy',W.copy)}</li><li>${esc(W.rlS4)}</li></ol>
      <div class="row2"><input class="inp" id="wrel" type="url" autocomplete="off" placeholder="https://quiet-chart-relais.example.workers.dev" value="${esc(r)}" aria-label="${esc(t.relayph)}">${sBtn('wrok',t.relaytest)}</div><p class="wst" id="wrst"></p></section>
    <p class="sm">${esc(W.later)}</p></div>`,()=>{});
  el('dok').textContent=W.go;const done=()=>{try{localStorage.setItem('qc-welcome','1')}catch(e){}};done();
  el('wimp').onclick=()=>el('wbin').click();
  el('wbin').onchange=async e=>{const f=e.target.files[0];if(!f)return;const txt=await f.text();let o=null;try{o=JSON.parse(txt)}catch(_){}
    if(o&&o.app==='graphes'){el('wbst').textContent=W.bkOk;importText(txt,'')}else{el('wbst').textContent=W.bkKo}};
  // clé : enregistrée puis vérifiée (l'appel « api_usage » ne coûte aucun crédit)
  el('wkok').onclick=async()=>{const v=el('wkey').value.trim(),st=el('wkst');if(!v){st.textContent=W.tdEmpty;return}st.textContent=W.wait;
    try{const j=await fetch(`${TD.rest}/api_usage?apikey=${encodeURIComponent(v)}`).then(r=>r.json());if(j&&j.status==='error')throw new Error('key');
      localStorage.setItem('qc-tdkey',v);TD.cache={};Object.values(U).forEach(s=>{if(TD.sym(s.n))s.rt=false});startTickers();load(true);st.innerHTML=ico('check')+' '+esc(W.tdOk);st.className='wst ok'}
    catch(e){st.textContent=e.message==='key'?W.tdBad:W.net;st.className='wst ko'}};
  el('wrok').onclick=async()=>{const v=el('wrel').value.trim().replace(/\/+$/,''),st=el('wrst');if(!v){st.textContent=W.rlEmpty;return}st.textContent=W.wait;
    try{const j=await YH.ping(v);localStorage.setItem('qc-relay',v);YH.cache={};Object.values(U).forEach(s=>{if(YH.sym(s.n))s.rt=false});startTickers();load(true);st.innerHTML=ico('check')+' '+esc((j.v||1)<2?t.relayv1:W.rlOk);st.className='wst ok'}
    catch(e){st.textContent=W.rlBad;st.className='wst ko'}};
  // code du relais copié dans le presse-papiers (marche quand la page est servie en http ; sinon on indique le fichier)
  el('wcopy').onclick=async()=>{const st=el('wrst');try{const c=await fetch('relais/relais.js').then(r=>{if(!r.ok)throw 0;return r.text()});await navigator.clipboard.writeText(c);st.innerHTML=ico('check')+' '+esc(W.copied);st.className='wst ok'}catch(e){st.textContent=W.copyFile;st.className='wst'}}}
if(FIRST)setTimeout(welcome,600);
/* Profils d'affichage : plusieurs configurations complètes (listes, graphes, dessins, réglages…), une seule active.
   Stockés dans qc-prof (hors gm2-) : { cur: 'nom', all: { nom: données de cfgDump } }. Changer de profil recharge la page. */
const PRF={get(){try{const o=JSON.parse(localStorage.getItem('qc-prof')||'null');if(o&&o.all)return o}catch(e){}return {cur:t_().profdef,all:{}}},
  set(o){try{localStorage.setItem('qc-prof',JSON.stringify(o))}catch(e){}},
  snap(){return JSON.parse(cfgDump()).data},
  apply(d){try{Object.keys(localStorage).filter(k=>k.startsWith('gm2-')&&k!=='gm2-lang').forEach(k=>localStorage.removeItem(k));Object.entries(d).forEach(([k,v])=>localStorage.setItem('gm2-'+k,JSON.stringify(v)))}catch(e){}},
  go(name){const o=PRF.get();o.all[o.cur]=PRF.snap();o.cur=name;PRF.set(o);PRF.apply(o.all[name]);location.reload()},
  create(name){const o=PRF.get();o.all[o.cur]=PRF.snap();o.all[name]=PRF.snap();o.cur=name;PRF.set(o);profBtn()},
  rename(a,b){const o=PRF.get();if(!o.all[a]&&a===o.cur)o.all[a]=PRF.snap();o.all[b]=o.all[a];delete o.all[a];if(o.cur===a)o.cur=b;PRF.set(o);profBtn()},
  del(name){const o=PRF.get();if(name===o.cur)return;delete o.all[name];PRF.set(o);profBtn()}};
function profBtn(){const o=PRF.get(),n=Object.keys(o.all).length;el('profn').textContent=n>1?o.cur:'';el('prof').title=t_().proftip.replace('{p}',o.cur)}
function profMenu(anchor){const t=t_(),o=PRF.get(),m=el('menu'),names=[...new Set([o.cur,...Object.keys(o.all)])];
  m.innerHTML=`<div class="mh">${esc(t.profh)}</div>`+names.map(nm=>`<div class="mi${nm===o.cur?' on':''}"><button data-go="${esc(nm)}">${esc(nm)}<span class="ck"></span></button>${nm===o.cur?'':`<button class="pdel" data-del="${esc(nm)}" title="${esc(t.profdel)}" aria-label="${esc(t.profdel)}">${ico('x')}</button>`}</div>`).join('')
   +`<div class="mi"><button data-new="1"><span>${ico('plus')} ${esc(t.profnew)}</span></button></div><div class="mi"><button data-ren="1">${esc(t.profren)}</button></div>`;
  const r=(anchor&&anchor.offsetParent?anchor:el('prof')).getBoundingClientRect();openMenu(r.right-250,r.bottom+4);
  const ask=(label,val,done)=>{m.innerHTML=`<div class="mh">${esc(label)}</div><div style="padding:6px 8px"><input class="inp" id="pnm" value="${esc(val)}"></div>`;const i=el('pnm');i.focus();i.select();
    i.onkeydown=e=>{e.stopPropagation();if(e.key==='Escape')closeMenu();if(e.key==='Enter'){const v=i.value.trim();if(v&&(v===val||!PRF.get().all[v])){done(v);closeMenu()}}}};
  m.onclick=e=>{e.stopPropagation();const b=e.target.closest('button');if(!b)return;
    if(b.dataset.go){if(b.dataset.go!==o.cur)PRF.go(b.dataset.go);else closeMenu()}
    else if(b.dataset.del){PRF.del(b.dataset.del);profMenu()}
    else if(b.dataset.new)ask(t.profnewh,'',v=>PRF.create(v));
    else if(b.dataset.ren)ask(t.profren,o.cur,v=>{if(v!==o.cur)PRF.rename(o.cur,v)})}}
el('prof').onclick=e=>{e.stopPropagation();if(menu.style.display==='block'&&menu.querySelector('[data-go]'))return closeMenu();profMenu()};
/* Notifications en arrière-plan */
function askNotif(){const t=t_(),e=el('nst');try{if(!('Notification' in window))throw 0;Notification.requestPermission().then(r=>{if(e)e.textContent=r==='granted'?t.notok:t.notno}).catch(()=>{if(e)e.textContent=t.notno})}catch(_){if(e)e.textContent=t.notno}}
const TITLE=document.title;document.addEventListener('visibilitychange',()=>{if(!document.hidden)document.title=TITLE});
function notifyBg(a){if(!document.hidden)return;document.title=t_().fired+', '+a.s+', '+TITLE;if(!P.notif)return;try{if(Notification.permission==='granted')new Notification(t_().fired+' : '+a.s,{body:t_().cond[a.c]+' '+fmt(a.v,U[a.s]?U[a.s].d:2)+(a.m?', '+a.m:'')})}catch(e){}}
/* Fuseau horaire */
const DTF={};const dtf=o=>{const k=L+P.tz+JSON.stringify(o);return DTF[k]||(DTF[k]=new Intl.DateTimeFormat(L==='fr'?'fr-FR':'en-US',{...(P.tz==='local'?{}:{timeZone:P.tz}),...o}))};
const locOpts=sec=>({locale:L==='fr'?'fr-FR':'en-US',timeFormatter:t=>dtf(sec<86400?{day:'numeric',month:'short',year:'2-digit',hour:'2-digit',minute:'2-digit'}:{day:'numeric',month:'short',year:'2-digit'}).format(new Date(t*1000))});
const tickFmt=(t,ty)=>{const d=new Date(t*1000);return ty===0?dtf({year:'numeric'}).format(d):ty===1?dtf({month:'short'}).format(d):ty===2?dtf({day:'numeric'}).format(d):dtf({hour:'2-digit',minute:'2-digit'}).format(d)};
function clock(){const d=new Date();let z;if(P.tz==='local'){const o=-d.getTimezoneOffset()/60;z=`UTC${o>=0?'+':''}${o}`}else z=P.tz==='UTC'?'UTC':P.tz.split('/').pop().replace('_',' ');el('clock').textContent=dtf({hour:'2-digit',minute:'2-digit',second:'2-digit'}).format(d)+' '+z}

/* Graphes multiples : le principal (avec les outils) + des graphes secondaires simples */
let LAY=store.get('lay','1'),SUBS=store.get('subs',[{s:'US500',tf:86400},{s:'BTCUSD',tf:3600},{s:'EURUSD',tf:14400}]),SUBO=[];
function subOpts(sec){const bg=cssv('--bg'),mu=cssv('--mute'),gr=P.grid?cssv('--grid'):'transparent',ln=cssv('--line');
  return{layout:{attributionLogo:false,background:{color:bg},textColor:mu,fontFamily:'Inter,system-ui,sans-serif'},grid:{vertLines:{color:gr},horzLines:{color:gr}},crosshair:{mode:LC.CrosshairMode.Normal,vertLine:{color:mu,labelBackgroundColor:'#4a5068'},horzLine:{color:mu,labelBackgroundColor:'#4a5068'}},
    rightPriceScale:{borderColor:ln,scaleMargins:{top:.14,bottom:P.mb/100}},timeScale:{borderColor:ln,timeVisible:true,rightOffset:P.ro,minBarSpacing:P.mins,maxBarSpacing:P.maxs,fixLeftEdge:P.fle,shiftVisibleRangeOnNewBar:P.fol,tickMarkFormatter:tickFmt},localization:locOpts(sec)}}
const SWAP='<svg viewBox="0 0 24 24" style="width:18px;height:18px"><path d="M4 9h13l-4-4M20 15H7l4 4"/></svg>';
/* Bouton « >> » : apparaît quand la dernière bougie sort de l'écran, et y ramène (comme TradingView) */
function liveBtn(ch,host){const b=document.createElement('button');b.className='golive';b.type='button';
  b.innerHTML='<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3 3.5 7.5 8 3 12.5M8.5 3.5 13 8l-4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  host.appendChild(b);const ts=ch.timeScale();
  const upd=()=>{let away=false;try{away=ts.scrollPosition()<-2}catch(e){}
    if(away){try{b.style.right=(ch.priceScale('right').width()+10)+'px';b.style.bottom=(ts.height()+10)+'px'}catch(e){}}
    b.classList.toggle('on',away);b.title=t_().golive};
  ts.subscribeVisibleLogicalRangeChange(upd);
  b.addEventListener('pointerdown',e=>e.stopPropagation(),true);
  b.onclick=e=>{e.stopPropagation();ts.scrollToRealTime()};return {upd}}
function makeSub(i){const c=document.createElement('div');c.className='cell sub';c.dataset.i=i;
  c.innerHTML=`<div class="sc"></div><div class="sh"><button class="ssym"></button><select class="stf"></select><span class="sv"></span><button class="sswap">${SWAP}</button></div>`;
  el('grid').insertBefore(c,el('toasts'));
  const ch=LC.createChart(c.querySelector('.sc'),{autoSize:true});const o={c,ch,se:null,data:[],i};liveBtn(ch,c);
  c.querySelector('.ssym').onclick=e=>{e.stopPropagation();symSearch(c.querySelector('.ssym'),n=>{SUBS[i].s=n;store.set('subs',SUBS);loadSub(o)})};
  c.querySelector('.stf').onchange=e=>{SUBS[i].tf=+e.target.value;store.set('subs',SUBS);loadSub(o)};
  c.querySelector('.sswap').onclick=()=>swapSub(o);
  loadSub(o);return o}
function loadSub(o){const cf=SUBS[o.i],s=U[cf.s]||U.US500;o.data=gen(s,cf.tf);if(o.off){o.off();o.off=null}o.real=false;const id=o.lid=(o.lid||0)+1;loading(!!DATA.src(s.n),o.c,o.ch);
  if(DATA.src(s.n))DATA.history(s.n,cf.tf).then(r=>{if(id===o.lid)loading(false,o.c);if(!r||!r.length||id!==o.lid)return;o.data=r;o.real=true;o.se.setData(r.map(({time,open,high,low,close})=>({time,open,high,low,close})));fitView(o.ch,r.length,120,6);
    // coupure trop longue : l'historique est repris sans effacer ce qui est affiché, avec un nouvel essai s'il échoue
    let busy=false;const again=()=>{if(id!==o.lid)return;DATA.history(s.n,cf.tf).then(h=>{busy=false;if(id!==o.lid||!h||!h.length)return;o.data=h;o.se.setData(h.map(({time,open,high,low,close})=>({time,open,high,low,close})))}).catch(()=>setTimeout(again,10000))};
    o.off=DATA.live(s.n,cf.tf,k=>{if(id!==o.lid)return;mergeBar(o.data,k,cf.tf);const l=o.data[o.data.length-1];o.se.update({time:l.time,open:l.open,high:l.high,low:l.low,close:l.close})},
      ()=>{if(!busy){busy=true;again()}})}).catch(()=>{if(id===o.lid)loading(false,o.c)});
  if(o.se)o.ch.removeSeries(o.se);o.ch.applyOptions(subOpts(cf.tf));
  o.se=o.ch.addSeries(LC.CandlestickSeries,{borderVisible:false,upColor:P.up,downColor:P.down,wickUpColor:P.up,wickDownColor:P.down,priceLineVisible:P.pl,priceFormat:PF(s.d)});
  o.se.setData(o.data.map(({time,open,high,low,close})=>({time,open,high,low,close})));fitView(o.ch,o.data.length,120,6);
  const opts=[...new Set([...TFL,cf.tf])].sort((a,b)=>a-b);o.c.querySelector('.stf').innerHTML=opts.map(x=>`<option value="${x}"${x===cf.tf?' selected':''}>${tfLab(x)}</option>`).join('');
  o.c.querySelector('.ssym').textContent=s.n;o.c.querySelector('.sswap').title=t_().swap;subVal(o)}
function subVal(o){const s=U[SUBS[o.i].s];if(!s)return;const c=chg(s);const v=o.c.querySelector('.sv');v.textContent=`${fmt(px(s),s.d)} ${c>=0?'+':''}${fmt(c,2)} %`;v.style.color=c>=0?P.up:P.down}
function stepSub(o){const cf=SUBS[o.i],s=U[cf.s];if(!s||!o.data.length)return;if(o.real){subVal(o);return}const sc=cf.tf,now=Math.floor(Date.now()/1000/sc)*sc,last=o.data[o.data.length-1],p=px(s);
  if(now>last.time)o.data.push({time:now,open:last.close,high:Math.max(last.close,p),low:Math.min(last.close,p),close:p,vol:3000});else{last.close=p;last.high=Math.max(last.high,p);last.low=Math.min(last.low,p)}
  const b=o.data[o.data.length-1];o.se.update({time:b.time,open:b.open,high:b.high,low:b.low,close:b.close});subVal(o)}
function swapSub(o){const cf=SUBS[o.i],ms=cur.n,mt=tf;cur=U[cf.s]||cur;tf=cf.tf;if(!TFL.includes(tf)){TFL.push(tf);store.set('tfl',TFL)}store.set('tf',tf);cf.s=ms;cf.tf=mt;store.set('subs',SUBS);load();loadSub(o)}
function setLay(l){if(!['1','2','2h','4'].includes(l))l='1';LAY=l;store.set('lay',l);el('grid').dataset.l=l;el('layico').innerHTML=LAYI[l];el('layb').classList.toggle('on',l!=='1');const n={1:0,2:1,'2h':1,4:3}[l];
  while(SUBO.length>n){const o=SUBO.pop();if(o.off)o.off();o.lid=-1;o.ch.remove();o.c.remove()}while(SUBO.length<n)SUBO.push(makeSub(SUBO.length));tools()}
const skinSubs=()=>SUBO.forEach(o=>{o.ch.applyOptions(subOpts(SUBS[o.i].tf));if(o.se)o.se.applyOptions({upColor:P.up,downColor:P.down,wickUpColor:P.up,wickDownColor:P.down,priceLineVisible:P.pl});subVal(o)});
const LAYI={1:'<rect x="4" y="5" width="16" height="14" rx="1"/>',2:'<rect x="4" y="5" width="16" height="14" rx="1"/><path d="M12 5v14"/>','2h':'<rect x="4" y="5" width="16" height="14" rx="1"/><path d="M4 12h16"/>',4:'<rect x="4" y="5" width="16" height="14" rx="1"/><path d="M12 5v14M4 12h16"/>'};
el('layb').onclick=e=>{e.stopPropagation();menu.style.display==='block'&&menu.dataset.k==='lay'?closeMenu():layMenu(el('layb'))};
function layMenu(btn){const m=el('menu');menu.dataset.k='lay';m.innerHTML=`<div class="mh">${esc(t_().lay)}</div><div class="lay">${Object.keys(LAYI).map(k=>`<button data-l="${k}" class="${k===LAY?'on':''}" title="${esc(t_().lays[k])}"><svg viewBox="0 0 24 24">${LAYI[k]}</svg></button>`).join('')}</div>`;
  m.onclick=e=>{e.stopPropagation();const b=e.target.closest('[data-l]');if(!b)return;closeMenu();setLay(b.dataset.l)};const r=btn.getBoundingClientRect();openMenu(r.right+6,Math.max(8,r.bottom-110))}

function setMode(){document.documentElement.dataset.mode=M;skin();buildInd();bar()}
el('mode').onclick=()=>{M=M==='dark'?'light':'dark';store.set('mode',M);if(cfgOn())keepView(setMode);else setMode()};
function lang(){document.documentElement.lang=L;[['cmp','cmpb'],['ind','ind'],['alb','alert'],['layb','lay'],['gear','settings'],['instb','install']].forEach(([i,k])=>{const n=el(i);if(n)n.title=t_()[k]});document.querySelectorAll('[data-t]').forEach(n=>{n.textContent=t_()[n.dataset.t]});
  skin();SUBO.forEach(loadSub);clock();el('lang').textContent=L==='fr'?'EN':'FR';status();profBtn();el('pill').title=t_().qinfo;tools();list();side();legend();bar();chip();if(cfgOn())redrawSettings()}
el('lang').onclick=()=>{L=L==='fr'?'en':'fr';store.set('lang',L);if(cfgOn())keepView(lang);else lang()};

/* Glisser-déposer pour réorganiser */
function sortable(box,sel,vert,onDrop){let src=null;
  box.addEventListener('dragstart',e=>{const it=e.target.closest&&e.target.closest(sel);if(!it||!box.contains(it))return;src=it;setTimeout(()=>it.classList.add('drg'),0);e.dataTransfer.effectAllowed='move';try{e.dataTransfer.setData('text/plain','')}catch(_){}});
  box.addEventListener('dragover',e=>{if(!src)return;e.preventDefault();const it=e.target.closest&&e.target.closest(sel);if(!it||it===src||it.parentNode!==src.parentNode)return;
    const r=it.getBoundingClientRect(),after=vert?e.clientY>r.top+r.height/2:e.clientX>r.left+r.width/2;it.parentNode.insertBefore(src,after?it.nextSibling:it)});
  box.addEventListener('drop',e=>{if(src)e.preventDefault()});
  box.addEventListener('dragend',()=>{if(!src)return;src.classList.remove('drg');src=null;onDrop()})}
const HDR=document.querySelector('header');
(()=>{const o=store.get('hord',null);if(o&&!o.includes('layb'))o.splice(Math.max(0,o.indexOf('ctype')+1),0,'layb');if(o&&!o.includes('instb'))o.splice(Math.max(0,o.indexOf('prof')),0,'instb');if(o)o.forEach(k=>{const n=HDR.querySelector(`[data-h="${k}"]`);if(n)HDR.appendChild(n)})})();
sortable(HDR,'[data-h]',false,()=>store.set('hord',[...HDR.querySelectorAll(':scope>[data-h]')].map(n=>n.dataset.h)));
sortable(el('tools'),'[data-k]',true,()=>{TORD=[...el('tools').querySelectorAll('[data-k]')].map(n=>n.dataset.k);store.set('tord',TORD);tools()});
sortable(el('pane'),'.row',true,()=>{const l=curList(),out=[];el('pane').querySelectorAll('.row').forEach(r=>{out.push(r.dataset.s);if(HID[r.dataset.s])out.push(...HID[r.dataset.s])});l.items=out;delete l.sort;store.set('lists',LISTS);list()});

/* Raccourcis (repris de TradingView, modifiables) */
const DEFK={trend:'Alt+T',hline:'Alt+H',vline:'Alt+V',fib:'Alt+F',rect:'Shift+Alt+R',arrow:'',text:'',brush:'',long:'',short:'',measure:'',alert:'Alt+A',reset:'Alt+R',inv:'Alt+I',log:'Alt+L',undo:'Ctrl+Z',redo:'Ctrl+Y',hide:'Ctrl+Alt+H',fav:'Alt+W',ind:'/'};
KEYS={...DEFK,...store.get('keys',{})};
function combo(e){if(['Control','Shift','Alt','Meta','AltGraph'].includes(e.key))return null;
  const k=e.code.startsWith('Key')?e.code.slice(3):e.code.startsWith('Digit')?e.code.slice(5):e.key.length===1?e.key.toUpperCase():e.key;
  return[(e.ctrlKey||e.metaKey)&&'Ctrl',e.shiftKey&&'Shift',e.altKey&&'Alt',k].filter(Boolean).join('+')}
const drawAct=k=>()=>{if(DRAWF.includes(k)){lastDraw=k;store.set('lastDraw',k)}sel=null;chip();setTool(k)};
const ACT={trend:drawAct('trend'),hline:drawAct('hline'),vline:drawAct('vline'),fib:drawAct('fib'),rect:drawAct('rect'),arrow:drawAct('arrow'),text:drawAct('text'),brush:drawAct('brush'),long:drawAct('long'),short:drawAct('short'),measure:drawAct('measure'),
  alert:()=>addAlert(px(cur)),reset:resetView,inv:()=>{SC.inv=!SC.inv;skin();bar()},log:()=>{SC.log=!SC.log;skin();bar()},undo,redo,
  hide:()=>{hidden=!hidden;tools()},fav:()=>{const F=fav().items;if(!F.includes(cur.n)){F.push(cur.n);store.set('lists',LISTS);list()}},ind:()=>el('ind').click()};
let capKey=null;
const keysRows=()=>{const t=t_();return Object.keys(DEFK).map(a=>`<div class="srow kr"><span class="stx">${esc(t.act[a])}</span><button class="sbtn kb" type="button" data-a="${a}">${esc(KB[a]||t.none)}</button></div>`).join('')};
function refreshKb(){if(!KB)return;const t=t_();el('settings').querySelectorAll('.kb').forEach(b=>{b.textContent=KB[b.dataset.a]||t.none;b.style.borderColor=''})}
function bindKb(){el('settings').querySelectorAll('.kb').forEach(b=>b.onclick=()=>{refreshKb();capKey=b.dataset.a;b.innerHTML=`${esc(t_().press)} <small class="kesc">${esc(t_().presc)}</small>`;b.style.borderColor='var(--acc)'})}
addEventListener('pointerdown',e=>{if(capKey&&e.button===0&&!(e.target.closest&&e.target.closest('.kb[data-a="'+capKey+'"]'))){capKey=null;refreshKb()}},true);
addEventListener('keydown',e=>{if(!capKey)return;e.preventDefault();e.stopPropagation();
  if(e.key==='Escape'){capKey=null;refreshKb();return}
  if(e.key==='Backspace'||e.key==='Delete')KB[capKey]='';else{const c=combo(e);if(!c)return;Object.keys(KB).forEach(a=>{if(KB[a]===c)KB[a]=''});KB[capKey]=c}
  capKey=null;refreshKb()},true);
addEventListener('keydown',e=>{
  if(cfgOn()){if(e.key==='Escape'){if(menu.style.display==='block')closeMenu();else closeSettings()}return}
  if(dlg.style.display==='grid'){if(e.key==='Escape')closeDlg();return}
  const tg=e.target.tagName;if(tg==='INPUT'||tg==='TEXTAREA'||tg==='SELECT')return;
  const k=e.key.toLowerCase();
  if(k==='escape'){closeMenu();fly.style.display='none';meas=null;if(sel){sel=null;chip()}setTool('cur');return}
  if((k==='delete'||k==='backspace')&&sel){e.preventDefault();delSel();return}
  const c=combo(e);if(!c)return;
  if(c==='Ctrl+Shift+Z'){e.preventDefault();redo();return}
  if(c==='Ctrl+K'||/^[A-Z]$/.test(c)&&!Object.values(KEYS).includes(c)){e.preventDefault();symSearch(el('hsym'),goSym,c.length===1?c:'');return}
  const a=Object.keys(KEYS).find(x=>KEYS[x]&&KEYS[x]===c);if(a){e.preventDefault();ACT[a]()}
});
el('dx').innerHTML=ico('x');el('hmore').innerHTML=ico('dots');
tools();

/* Direct simulé */
const live=rnd(42);
function tick(){
  Object.values(U).forEach(s=>{if(!s.rt)s.live=px(s)*(1+gauss(live)*s.v*.06)});
  if(!cur.real){const sc=tf,now=Math.floor(Date.now()/1000/sc)*sc,last=data[data.length-1],p=cur.live;
  if(now>last.time)data.push({time:now,open:last.close,high:Math.max(last.close,p),low:Math.min(last.close,p),close:p,vol:3000});
  else{last.close=p;last.high=Math.max(last.high,p);last.low=Math.min(last.low,p);last.vol+=Math.round(live()*80)}
  const b=data[data.length-1];main.update(ctype===2?{time:b.time,value:b.close}:{time:b.time,open:b.open,high:b.high,low:b.low,close:b.close})}
  tickInd();tickCmp();checkAlerts();tickList();side();legend();status();
  SUBO.forEach(stepSub);clock();
}

document.documentElement.dataset.mode=M;
let tickOff=null;function startTickers(){if(tickOff)tickOff();tickOff=DATA.tickers(Object.keys(U),(n,c,o)=>{const s=U[n];s.live=c;s.p=o;s.rt=true})}startTickers();
// la légende suit la largeur du graphe (fenêtre ou panneau redimensionnés)
// Appli installable : service worker (seulement en http/https, pas en file://) et invitation d'installation de Chrome/Edge
let INST=null;const installed=()=>matchMedia('(display-mode: standalone)').matches;
if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol))navigator.serviceWorker.register('sw.js').catch(()=>{});
addEventListener('beforeinstallprompt',e=>{e.preventDefault();INST=e;const b=el('instb');if(b)b.style.display=''});
addEventListener('appinstalled',()=>{INST=null;const b=el('instb');if(b)b.style.display='none'});
el('instb').onclick=()=>installApp();
async function installApp(){if(!INST)return;INST.prompt();try{await INST.userChoice}catch(e){}INST=null;const b=el('instb');if(b)b.style.display='none'}
try{new ResizeObserver(()=>{clearTimeout(window._lr);window._lr=setTimeout(()=>{if(data.length)legend()},60)}).observe(el('wrap'))}catch(e){}
liveBtn(chart,el('wrap'));load();setMode();setLay(LAY);lang();tick();setInterval(tick,1000);requestAnimationFrame(render);
