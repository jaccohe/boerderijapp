/* Monstername bij de melkcontrole: wie staat waar, hoeveel kg, en in welk potje. Losse pagina van app.js, die alles wat hij nodig heeft meegeeft in H.
   Opslag: soort mb is een bezoek (datum, stal, indeling, tijden, en per koe potje en reden), soort mg een groep koeien aan een kant bij een melking. Elke tik staat meteen op het toestel (boerderijhulp1mn, O hieronder) en een groep gaat pas naar het bedrijf als hij klaar is.
   Koeien staan erin met hun id, of als #nummer als de app ze niet kent.
   In een bezoek v: cows = per koe {j potje, b barcode, n reden, t opmerking, q nummer van toen, w waar ze toen stond}, m = de twee melkingen met groepen r, en daarin de standen st {c koe, k kg, p tellerstanden voor het aftrappen, d klaar} */
window.MONSTER=H=>{
const{$,esc,dlg,get,L}=H,CODES=['Droog','Ziek','Mastitis','Driespeen','Tochtig','Te vroeg gekalfd','1x per dag gemolken','Monstername onmogelijk','Niet meer aanwezig'];
const NM={L:'Links',R:'Rechts',D:'Draaimelkstal'},DICHT=1.03,MI={type:'v',L:10,R:10,top:'boven',num:'zelf',reg:'nee',cols:10,rows:10};
const kopie=x=>JSON.parse(JSON.stringify(x)),nu=()=>{const d=new Date;return H.p2(d.getHours())+':'+H.p2(d.getMinutes())},kg=n=>n==null?'':n.toFixed(1).replace('.',','),getal=t=>parseFloat(String(t).replace(',','.')),r1=n=>Math.round(n*10)/10;
const leeg=()=>({view:'home',mel:0,v:{},f:'',buf:'',msg:''});
/* O: wat nog niet naar het bedrijf is, per id de nieuwste versie ({id,k,del} is verwijderd). In het voorbeeld blijft het in het geheugen */
let ui=leeg(),undo=[],D=null,cur=null,O={},wie=null,vast=true,bord=0;

/* opslag */
function laad(){const w=H.demo()||'b:'+H.bedrijf();if(w===wie)return;wie=w;ui=leeg();undo=[];O={};D=cur=null;if(!H.demo()){const j=H.lsG('mn');if(j&&j.b===H.bedrijf()){O=j.o||{};if(j.ui)ui={...leeg(),...j.ui}}}}
function bewaar(){if(H.demo())return;vast=H.lsZ('mn',{b:H.bedrijf(),o:O,ui:ui.id&&V()?{view:ui.view==='setup'?'stal':ui.view,id:ui.id,mel:ui.mel}:null})}
const item=id=>O[id]?O[id].del?undefined:O[id]:get(id),items=k=>{const m=new Map(L(k).map(x=>[x.id,x]));for(const x of Object.values(O))if(x.k===k)x.del?m.delete(x.id):m.set(x.id,x);return[...m.values()]};
const blank=(v,s,n)=>({s,n,st:Array(cnt(v,s)).fill(null)}),isLeeg=x=>x.k==='mg'&&!x.del&&!x.st.some(Boolean),af=st=>st.some(Boolean)&&st.every(x=>!x||x.d&&x.k!=null);
function bouw(id){const b=item(id);if(!b||b.k!=='mb')return null;
  const v={...MI,...kopie(b.mi||{}),id,date:b.d,sg:b.st||'',sn:b.sn||'',s:(b.s||[1,1]).map(Boolean),cows:kopie(b.c||{}),m:[0,1].map(i=>({...(b.tm?.[i]||{}),r:[]}))};
  for(const g of items('mg').filter(g=>g.b===id).sort((a,b)=>a.n-b.n)){const st=kopie(g.st);while(st.length<cnt(v,g.s))st.push(null);v.m[g.m]?.r.push({s:g.s,n:g.n,st})}
  for(const k of['L','R','cols','rows'])v[k]=+v[k]||0;for(const k of Object.values(v.cows))if(k.j)k.j=+k.j||0;vulAan(v);return v}
const vulAan=v=>v.m.forEach(m=>sides(v).forEach(s=>{if(!m.r.some(r=>r.s===s))m.r.push(blank(v,s,1))}));
function kaart(v){const m=new Map,{type,L,R,top,num,reg,cols,rows}=v;m.set(v.id,JSON.stringify({id:v.id,k:'mb',d:v.date,st:v.sg,sn:v.sn,mi:{type,L,R,top,num,reg,cols,rows},s:v.s.map(Number),tm:v.m.map(({a,e,ee})=>({a,e,ee})),c:v.cows}));
  v.m.forEach((q,i)=>q.r.forEach(r=>{const id=[v.id,i,r.s,r.n].join('-');m.set(id,JSON.stringify({id,k:'mg',b:v.id,m:i,s:r.s,n:r.n,st:r.st.map(x=>x&&{c:x.c,k:x.k,...(x.p?.length?{p:x.p}:{}),...(x.d?{d:true}:{})})}))}));return m}
/* elke wijziging gaat hierlangs: wat anders is geworden komt in O, en kan ongedaan */
function wijzig(fn){if(H.lees()){H.toast('Je kijkt mee in dit bedrijf. Wijzigen kan hier niet.',false);return{}}
  const v=V(),voor=kaart(v),r=fn(v)||{},na=kaart(v),l=[],was=id=>{const x=item(id);return x?JSON.stringify(x):null};
  for(const[id,x]of na)if(voor.get(id)!==x){l.push([id,was(id)]);O[id]=JSON.parse(x)}for(const id of voor.keys())if(!na.has(id)&&item(id)){l.push([id,was(id)]);weg_(id)}
  if(l.length){undo.push({id:v.id,l,ui:JSON.stringify(ui)});if(undo.length>40)undo.shift();bewaar()}return r}
const weg_=id=>{const x=get(id);if(x)O[id]={id,k:x.k,del:1};else delete O[id]};
/* naar het bedrijf: alles wat klaar is, of met alles ook een halve groep. Een lege groep blijft hier tot er iets in staat */
function stuur(alles){if(H.lees()||!H.mag())return;if(!H.demo()&&vast&&!H.lsG('mn')){O={};return}
  const l=Object.values(O).filter(x=>x.del||x.k==='mb'||(isLeeg(x)?get(x.id):alles||af(x.st)));if(!l.length)return;
  H.write(l.map(x=>x.del?{id:x.id,k:x.k,del:1}:kopie(x)));for(const x of l)delete O[x.id];bewaar()}
const open_=()=>Object.values(O).some(x=>!isLeeg(x)),sync=()=>H.demo()?'Voorbeeld':!vast?'Let op: bewaren op dit toestel lukt niet':open_()||H.wacht()?'Bewaard op dit toestel':H.bedrijf()?'Ook online bewaard':'Bewaard op dit toestel';
setInterval(()=>{const e=$('#mn-sy');if(e&&e.textContent!==sync())e.textContent=sync()},3000);

/* begrippen */
const V=()=>cur??=ui.id?bouw(ui.id):null,M=()=>V().m[ui.mel],sides=v=>v.type==='d'?['D']:['L','R'].filter(s=>v[s]>0),cnt=(v,s)=>s==='D'?v.L:v[s];
const rnds=(s,m=M())=>m.r.filter(r=>r.s===s),rnd=s=>{const a=rnds(s);return a[Math.min(ui.v[s]??a.length-1,a.length-1)]};
const no=(v,s,i)=>i+1+(s==='R'&&v.num==='door'?v.L:0),where=(s,i)=>(s==='D'?'Stand ':NM[s]+' ')+no(V(),s,i);
const vind=(c,mel,v=V())=>{for(const r of v.m[mel].r){const i=r.st.findIndex(x=>x&&x.c===c);if(i>=0)return{r,i,x:r.st[i]}}return null};
const has=m=>m.r.some(r=>r.st.some(Boolean)),part=x=>(x.p||[]).reduce((a,b)=>a+b,0);
const nr=(c,v=V())=>c[0]==='#'?c.slice(1):get(c)?.nr||v?.cows[c]?.q||'?',opNr=(a,b)=>H.nrV(nr(a),nr(b)),stal=g=>H.stallen().find(x=>x.id===g);
/* de melkkoeien die in deze stal horen. Zegt de app van geen koe in welke stal ze staat, dan alle koeien. Bij een oud bezoek is de veestapel intussen anders, dan doet hij niet meer mee */
function kudde(v=V()){if(Math.abs(H.diff(H.today(),v.date))>7)return[];const K=H.koeien().filter(c=>H.cyc(c).st!=='Jongvee'),h=v.sg?K.filter(c=>H.mkN(c)===v.sg):K;return(h.length?h:K).map(c=>c.id)}
const droog=c=>!!get(c)?.dr;
/* van een getypt nummer naar de koe: eerst wie al in dit bezoek staat, dan de veestapel, anders een los nummer */
function sleutel(t){const v=V(),z=H.kaal(t),al=new Set([...v.m.flatMap(m=>m.r.flatMap(r=>r.st.filter(Boolean).map(x=>x.c))),...Object.keys(v.cows)]),a=[...al].find(c=>H.kaal(nr(c))===z);if(a)return a;
  const K=H.koeien().filter(c=>H.kaal(c.nr)===z),k=K.find(c=>H.cyc(c).st!=='Jongvee')||K[0];return k?k.id:'#'+z}

/* regels */
const nieuwPot=()=>Math.max(0,...Object.values(V().cows).map(c=>c.j||0))+1,owner=j=>Object.entries(V().cows).find(([,c])=>c.j===j)?.[0];
const cow=c=>{const v=V(),k=v.cows[c]??={};if(c[0]!=='#')k.q=nr(c);return k},pot=c=>{const k=cow(c);if(!k.j)k.j=nieuwPot()};
function klaar(r,i){r.st[i].d=true;const m=M();if(!m.ee)m.e=nu()}
function zetKoe(r,i,c){
  const v=V(),dup=vind(c,ui.mel),old=r.st[i],ander=1-ui.mel,nw=old?.c!==c;let warn='';
  if(dup&&!(dup.r===r&&dup.i===i))return{err:`Koe ${nr(c)} staat al op ${where(dup.r.s,dup.i).toLowerCase()} (groep ${rnds(dup.r.s).indexOf(dup.r)+1}). Kijk het nummer na.`};
  if(!M().a)M().a=nu();
  if(old&&old.c!==c){const was=old.c,oc=v.cows[was],nc=v.cows[c];
    if(oc?.j&&!nc?.j&&!vind(was,ander)){const k=cow(c);k.j=oc.j;if(oc.b)k.b=oc.b;delete oc.j;delete oc.b;if(!oc.n&&!oc.t)delete v.cows[was];old.c=c}
    else{if(old.d&&oc?.j)warn=`De melk zat al in potje ${oc.j} van koe ${nr(was)}. Dat monster klopt nu niet meer.`;
      r.st[i]={c,k:old.k,p:old.p||[],d:old.k!=null&&!v.s[ui.mel]};cow(c);if(!old.d&&oc&&!oc.n&&!oc.t&&!vind(was,ander))delete v.cows[was];if(old.k!=null&&v.s[ui.mel])pot(c)}
  }else if(!old){r.st[i]={c,k:null,d:false};cow(c)}
  if(!warn&&ui.mel===1&&has(v.m[0])&&!vind(c,0))warn=`Koe ${nr(c)} is bij melking 1 niet genoteerd. Klopt het nummer?`;
  if(nw&&c[0]!=='#')cow(c).w=plek(c);
  if(!warn&&nw)warn=weet(c);
  return{warn,el:!warn&&nw?c:''}}
/* wat de app al van deze koe weet en nu telt: melk die apart moet, of ze staat droog */
function weet(c){const w=H.wacht_().find(x=>x.b.nr===nr(c)&&x.m>Date.now());return w?`Koe ${nr(c)}: melk apart houden tot ${H.ft(w.m)}.`:droog(c)?`Koe ${nr(c)} staat in de app droog. Klopt het nummer?`:''}
/* Koeien die hier gemolken zijn, maar volgens de app ergens anders staan: een vergeten verplaatsing. Per koe {c, k, van, t waarheen, ub ander UBN, tw twijfel}.
   A = er zijn meer melkstallen en de app kent haar bij een andere. Anders telt de locatie waar bijna alle koeien van dit bezoek staan; komt van een andere locatie ook meer dan de helft hier, dan is dat gewoon een tweede stal.
   Weiden is geen verplaatsing. w per koe is waar ze stond toen ze werd ingevuld: is ze daarna verplaatst, dan klopt dat al en doet ze hier niet mee */
const plek=c=>{const k=get(c),w=H.plC(k)?.w||'';return H.mkN(k)+'|'+(H.land_(w)?'L':w)};
function elders(v=V()){const n=H.diff(H.today(),v.date);if(n<0||n>7)return[];
  const Z=[...new Set(v.m.flatMap(m=>m.r.flatMap(r=>r.st.filter(Boolean).map(x=>x.c))))].map(c=>get(c)).filter(k=>k&&!k.man),zijn=new Set(Z.map(k=>k.id)),meer=H.stallen().length>1,sg=H.sgV(v.sg),pw=k=>H.plC(k)?.w||'',alle_=H.koeien();
  const top=f=>{const m=new Map;for(const k of Z){const x=f(k);if(x)m.set(x,(m.get(x)||0)+1)}const a=[...m].sort((x,y)=>y[1]-x[1])[0];return a&&Z.length>4&&a[1]>=Z.length*.8?a[0]:''},W=top(pw),G=meer?'':top(H.grC),
    weinig=(f,x)=>{const a=alle_.filter(k=>f(k)===x),h=a.filter(k=>zijn.has(k.id)).length;return h<3||h<=a.length/2},thuis=meer&&sg&&alle_.some(k=>H.mkN(k)===sg),R=[];
  for(const k of Z){const w0=v.cows[k.id]?.w;if(w0===undefined?H.plD(k).d>=v.date:w0!==plek(k.id))continue;
    const p=H.plC(k),m=H.mkN(k),s=H.sgV(k.sg),x={c:k.id,k,tw:droog(k.id)||!!k.jv},ub=(a,b)=>!!H.ubn(a)&&!!H.ubn(b)&&H.ubn(a)!==H.ubn(b);
    if(meer&&sg&&(m?m!==sg||s&&s!==sg||H.gmX(k,sg):thuis||p&&H.mkP(p.w)==='-')){
      R.push({...x,A:1,van:m!==sg?m?H.stL(m):p?.t||'':s&&s!==sg?H.stL(s):get(k.gr)?.t||'',t:H.stL(sg),ub:m!==sg&&ub(m?H.mkW(m)[0]:p?.w,H.mkW(sg)[0])});continue}
    if(!W)continue;const gr=H.grC(k),land=p&&H.land_(p.w);
    if(!p||(land?G&&gr&&gr!==G&&weinig(H.grC,gr):p.w!==W&&(meer?H.mkP(p.w)==='?':!sg||H.mkP(p.w)!==sg)&&weinig(pw,p.w)))R.push({...x,van:p?.t||'',W,G:gr&&gr!==G?G:'',t:H.plekW(W,'')?.t||'',ub:ub(p?.w,W)})}
  /* staat meer dan de helft ergens anders, dan is misschien de verkeerde melkstal gekozen: dan kiest de app niets vooraf */
  const veel=Z.length>3&&R.length>Z.length/2;for(const x of R)x.veel=veel;return R.sort((a,b)=>H.nrV(a.k.nr,b.k.nr))}
const aan=x=>ui.sl?.[x.c]??!(x.tw||x.veel);
/* verplaatsen gaat met de gewone verplaatsing van de app, zodat locatie, groep, melkstal en register samen kloppen. Een koe die nog naar een andere stal moet blijft op de verhuislijst; alleen waar ze vandaan komt wordt bijgewerkt */
function neem(R){const t=[...new Set(R.map(x=>x.t))],B=R.filter(x=>!x.A),g=B.filter(x=>x.G),l=B.filter(x=>!x.G),u=H.vlZ(R.filter(x=>x.A).map(x=>[x.k,H.sgV(V().sg)]));
  if(g.length)u.push(...H.grBij(g.map(x=>x.k),get(g[0].G)));if(l.length){const[a,r]=H.vpM(l.map(x=>x.k),l[0].W,l[0].t,H.today(),{});u.push(...a,...(r?[r]:[]))}
  const vl=get('verhuis'),N=new Map(u.map(x=>[x.id,x])),om=y=>N.has(y[0])&&y[1]!==N.get(y[0]).sg;if(vl?.l?.some(om))u.push({...vl,l:vl.l.map(y=>om(y)?H.vlN([[N.get(y[0]),y[1]]]).l[0]:y)});
  ui.sl=null;ui.el='';H.put(u,`${R.length===1?'Koe '+R[0].k.nr:R.length+' koeien'} verplaatst${t.length===1&&t[0]?' naar '+t[0]:''}`)}
/* de lijst op Controle */
function eldersV(v){const R=H.lees()?[]:elders(v);if(!R.length)return'';const G=new Map,n=R.filter(aan).length,t=[...new Set(R.map(x=>x.t))],een=R.length===1;for(const x of R)(G.get(x.van)||G.set(x.van,[]).get(x.van)).push(x);
  return`<section class="mn-sec" id="mn-el"><h2>Vergeten te verplaatsen?</h2><p>${een?'Deze koe is':`Deze ${R.length} koeien zijn`} hier gemolken, maar ${een?'staat':'staan'} in de app ergens anders.${R[0].veel?' Dat zijn er veel. Klopt de melkstal van dit bezoek?':''}</p>
  ${[...G].map(([w,a])=>`<div><h3>${w?'Nu bij '+esc(w):'Nog geen plek'}</h3><div class="tgs gk">${a.map(x=>kn('sl',`<b>${aan(x)?'✓ ':''}${esc(x.k.nr)}</b>${x.tw?`<small>${droog(x.c)?'droog':'jongvee'}</small>`:''}`,`data-c="${esc(x.c)}" aria-pressed="${aan(x)}"`)).join('')}</div></div>`).join('')}
  ${R.some(x=>x.ub&&aan(x))?'<p class="mut">Dit is een ander UBN. Meld de afvoer en aanvoer zelf bij RVO, voor runderen binnen 3 werkdagen.</p>':''}${kn('neem',n?`Verplaats ${n===1?'1 koe':n+' koeien'}${t.length===1&&t[0]?' naar '+esc(t[0]):''}`:'Tik aan wie hier hoort',n?'':'disabled','p mn-big')}<p class="mut">Locatie, groep en register gaan mee, met de datum van vandaag.</p></section>`}
/* wat ze ongeveer geeft, uit de andere melking of anders haar laatst bekende melk per dag */
function verwacht(c){const o=vind(c,1-ui.mel)?.x.k,m=get(c)?.mlk;return o?`, andere melking ${kg(o)}`:m>0&&!droog(c)?`, meestal rond ${Math.round(m*DICHT/H.conf(V().sg).mk)}`:''}
/* de enige weg voor invoer: stand (r, i), koe en/of kg. Ook voor later, als nummer en kg van een kastje aan de melkstal komen */
function invoer(r,i,{c,k}){return wijzig(()=>{let u={};if(c!==undefined){u=zetKoe(r,i,c);if(u.err)return u}const x=r.st[i];if(k!==undefined&&x){x.k=r1(k);if(!V().s[ui.mel])klaar(r,i);else pot(x.c)}return u})}
function kgCheck(c,n){if(n<1||n>40)return`${kg(n)} kg is ongewoon. Druk nog een keer op OK als het klopt.`;
  const o=vind(c,1-ui.mel);if(o?.x.k&&(n>o.x.k*2||n<o.x.k/2))return`De andere melking was ${kg(o.x.k)} kg. Druk nog een keer op OK als ${kg(n)} klopt.`}
function issues(v=V()){const out=[],act=[0,1].filter(i=>has(v.m[i]));
  act.forEach(i=>v.m[i].r.forEach(r=>r.st.forEach(x=>{if(!x)return;const p=`melking ${i+1}`;if(x.k==null)out.push([x.c,`Geen kg bij ${p}`,i]);else if(!x.d)out.push([x.c,`Potje ${v.cows[x.c]?.j??''} nog niet bevestigd bij ${p}`,i])})));
  if(act.length)for(const c of[...new Set([...kudde(v).filter(c=>!droog(c)),...Object.keys(v.cows)])].sort(opNr)){const k=v.cows[c]||{};if(k.n||k.t)continue;const mis=act.filter(i=>!vind(c,i,v));if(mis.length)out.push([c,'Niet gezien bij melking '+mis.map(i=>i+1).join(' en '),null,mis.length===act.length])}
  return out}
const reden=k=>[k?.n,k?.t].filter(Boolean).join(': ');
const alle=()=>{const v=V();return[...new Set([...Object.keys(v.cows),...kudde(v)])].map(c=>{const k=v.cows[c]||{},a=vind(c,0),b=vind(c,1);return{c,nr:nr(c),j:k.j,b:k.b||'',n:reden(k)||(droog(c)&&!a&&!b?'Droog':''),k1:a?.x.k,k2:b?.x.k,p1:a?where(a.r.s,a.i):'',p2:b?where(b.r.s,b.i):''}})},som=r=>r.k1==null&&r.k2==null?'':kg((r.k1||0)+(r.k2||0)),opPot=(a,b)=>(a.j||1e9)-(b.j||1e9)||H.nrV(a.nr,b.nr);
function csv(){const q=s=>{s=String(s??'');if(/^[=+@-]/.test(s))s="'"+s;return'"'+s.replace(/"/g,'""')+'"'},v=V();
  return[['Datum','Stal','Potje','Barcode','Koe','Melking 1 kg','Melking 2 kg','Totaal kg','Plaats melking 1','Plaats melking 2','Opmerking'],...alle().sort(opPot).map(r=>[v.date,stN(v),r.j??'',r.b,r.nr,kg(r.k1),kg(r.k2),som(r),r.p1,r.p2,r.n])].map(r=>r.map(q).join(';')).join('\r\n')}
/* de pdf: per potje de koe, kg en opmerking, en daaronder wie geen potje heeft en waarom */
function pdf(){const v=V(),A_=alle().sort(opPot),T=A_.filter(r=>r.j||r.k1!=null||r.k2!=null),bc=T.some(r=>r.b),X=bc?[0,45,120,180,240,295,395]:[0,45,120,180,240,295],rij=(s,c)=>[s,c.map((t,i)=>[X[i],t])],z=bc?c=>c:c=>c.filter((_,i)=>i!==5),G=new Map,wie=[H.fd(v.date,1),stN(v)].filter(Boolean).join(', ');
  for(const r of A_)if(!T.includes(r)){const k=r.n||(r.p1||r.p2?'Nog geen kg':'Niet gezien');(G.get(k)||G.set(k,[]).get(k)).push(r.nr)}
  const mel=v.m.map((m,i)=>{const x=m.r.flatMap(r=>r.st).filter(Boolean);return['t',`Melking ${i+1}: `+(x.length?[m.a?m.a+(m.e?' tot '+m.e:''):'',x.length+(x.length===1?' koe':' koeien'),H.nf(x.reduce((t,y)=>t+(y.k||0),0),1)+' kg',v.s[i]?'':'geen monster'].filter(Boolean).join(', '):'niet ingevuld')]});
  H.pdf(`monstername-${v.date}.pdf`,'Monstername',[['b',wie],...mel,['t',`Rek van ${v.cols} bij ${v.rows} potjes`],...(T.length?[rij('c',z(['Potje','Koe','Melking 1','Melking 2','Totaal kg','Barcode','Opmerking'])),...T.map(r=>rij('r',z([r.j??'',r.nr,kg(r.k1),kg(r.k2),som(r),r.b,r.n])))]:[]),...(G.size?[['h','Zonder potje'],...[...G].map(([k,a])=>['t',`${k}: ${a.sort(H.nrV).join(', ')}`])]:[])],'Monstername '+wie)}
const stN=v=>H.stN(stal(v.sg))||v.sn||'';

/* waar je bent. f is wat de app nu vraagt: cow, kg, pot, done (al klaar) of klaar (de hele kant) */
function focus(s,i,f){const x=rnd(s).st[i];ui.sel={s,i};ui.f=f||(!x?'cow':x.k==null?'kg':!x.d?'pot':'done');ui.buf='';ui.conf=0;ui.msg='';ui.el=''}
function nextOpen(s,from=-1){const st=rnd(s).st;for(let k=1;k<=st.length;k++){const i=(from+k)%st.length;if(st[i]&&(!st[i].d||st[i].k==null))return i}return-1}
function goOpen(s,from){const i=nextOpen(s,from),e=V().reg==='ja'&&from>=0?rnd(s).st.findIndex((x,k)=>k>from&&!x):-1;if(i>=0)focus(s,i);else if(e>=0)focus(s,e);else{ui.sel={s,i:null};ui.f='klaar';ui.buf='';ui.msg='';stuur()}}
function goStart(){const S=sides(V()),s=S.find(s=>nextOpen(s)>=0)||S[0],i=nextOpen(s);if(i>=0)return focus(s,i);const e=rnd(s).st.findIndex(x=>!x);focus(s,e<0?0:e)}
function open(id){ui={...leeg(),view:'stal',id};cur=null;undo=[];if(!V()){ui=leeg();return}ui.mel=has(V().m[1])||has(V().m[0])&&!V().m[0].r.some(r=>r.st.some(Boolean)&&!af(r.st))&&V().date===H.today()&&V().m[0].e&&uren(V().m[0].e)>3?1:0;goStart();bewaar()}
/* uren sinds een tijd van vandaag */
const uren=t=>{const[a,b]=t.split(':').map(Number),d=new Date;return d.getHours()+d.getMinutes()/60-a-b/60};

function ok(){const{s,i}=ui.sel,r=rnd(s);
  if(ui.f==='cow'){const b=ui.buf.replace(',','');
    if(!b){const n=r.st.findIndex((x,k)=>k>i&&!x);return n<0?goOpen(s,-1):focus(s,n)}
    zet(ui.key&&nr(ui.key)===b?ui.key:sleutel(b))}
  else if(ui.f==='kg'){const x=r.st[i],n=getal(ui.buf)+part(x);if(!(n>=0)){ui.msg='Vul de kg melk in.';return}
    const w=kgCheck(x.c,n);if(w&&ui.conf!==n){ui.conf=n;ui.msg=w;return}
    invoer(r,i,{k:n});if(r.st[i].d)goOpen(s,i);else focus(s,i)}}
function zet(c){const{s,i}=ui.sel,r=rnd(s),was=r.st[i],u=invoer(r,i,{c});if(u.err){ui.msg=u.err;ui.buf='';return}
  if(was||V().reg==='ja')focus(s,i);else{const n=r.st.findIndex((x,k)=>k>i&&!x);if(n<0)goOpen(s,-1);else focus(s,n)}ui.msg=u.warn||'';ui.el=u.el||''}
function toets(k){if(ui.conf&&k!=='del')ui.buf='';if(k==='del')ui.buf=ui.buf.slice(0,-1);else if(k===','){if(ui.f==='kg'&&!ui.buf.includes(','))ui.buf=(ui.buf||'0')+','}else if(ui.buf.length<(ui.f==='kg'?5:12))ui.buf+=k;ui.conf=0;ui.msg=''}

/* tekenen */
const kn=(m,t,x='',c='')=>`<button type="button" data-a="mn" data-m="${m}" ${c?`class="${c}"`:''} ${x}>${t}</button>`,keus=(d,k,a)=>a.map(([x,t])=>`<option value="${x}" ${String(d[k])===String(x)?'selected':''}>${t}</option>`).join('');
function plan(v,get_,hd,proef){
  const side=s=>{const n=cnt(v,s),ix=[...Array(n).keys()];if(v.top==='onder'&&s!=='D')ix.reverse();const st=get_(s);
    return`<div class="mn-${s}">${hd(s)}<div class="mn-st">${ix.map(i=>{const x=st[i],j=x&&v.cows[x.c]?.j,sel=!proef&&ui.sel?.s===s&&ui.sel.i===i,q=x?nr(x.c,v):'';
      const in_=`<small>${no(v,s,i)}</small>${x?`<u class="t ${q.length>5?'g':''}">${esc(q)}</u><em>${x.k!=null?kg(x.k)+' kg':part(x)?kg(part(x))+' +':''}${j?'<br>potje '+j+(x.d?' ✓':''):''}</em>`:'<span></span><em></em>'}`;
      return proef?`<div class="mn-s">${in_}</div>`:`<button type="button" class="mn-s ${x?.d?'ok':''} ${sel?'sel':''}" data-a="mn" data-m="stand" data-s="${s}" data-i="${i}" ${sel?'aria-current="true"':''} aria-label="${NM[s]} stand ${no(v,s,i)}${x?', koe '+esc(q):', leeg'}${x?.d?', klaar':''}">${in_}</button>`}).join('')}</div></div>`},a=sides(v);
  return`<div class="mn-sides ${v.type}${a.length===1?' een':''}">${a.map(side).join('<div class="mn-put">Put</div>')}</div>`}
/* een tik bij de koe. Het melken wacht er niet op: met het volgende nummer verder gaan kan gewoon */
function hier(c){const e=c&&!H.lees()&&elders().find(x=>x.c===c&&x.A&&!x.veel);return e?`<div class="mn-el" role="status"><span>Koe ${esc(nr(c))} ${e.van?'staat in de app bij '+esc(e.van):'heeft in de app nog geen plek'}.</span>${kn('neem1','Verplaats hierheen',`data-c="${esc(c)}"`)}</div>`:''}
const K=k=>kn('key',k,`data-k="${k}"`);
function dock(){
  const v=V(),{s,i}=ui.sel,r=rnd(s),x=i!=null?r.st[i]:null,msg=ui.msg?`<p class="${ui.msg.includes(' onthouden voor')?'mn-i':'err'}" role="alert">${esc(ui.msg)}</p>`:hier(ui.el||(ui.f==='done'&&x?x.c:'')),at=i!=null?where(s,i):'',q=x?esc(nr(x.c)):'',c=x&&v.cows[x.c]||{};
  const hd=(a,b,z='')=>`<div class="mn-hd"><b>${a}${b?`<br><span class="mut">${b}</span>`:''}</b>${z}</div>`,val=h=>`<span class="mn-val">${h||'&nbsp;'}</span>`;
  const keys=(a,b)=>`<div class="mn-keys">${['1','2','3'].map(K).join('')}${kn('key','⌫','data-k="del" aria-label="Wis cijfer"')}${['4','5','6'].map(K).join('')}${a}${['7','8','9'].map(K).join('')}${kn('ok','OK','','p ok')}${b}${K('0')}</div>`;
  if(H.lees())return hd(at||NM[s],x?[`koe ${q}`,x.k!=null?kg(x.k)+' kg':'nog geen kg',c.j?'potje '+c.j:'',esc(reden(c))].filter(Boolean).join(', '):'leeg')+'<p class="mut">Je kijkt mee. Wijzigen kan hier niet.</p>';
  if(ui.f==='klaar'){const n=r.st.filter(Boolean).length,kl=NM[s].toLowerCase();
    return`${hd(n?`${NM[s]}: ${n===1?'de koe is':'alle '+n+' koeien'} klaar`:NM[s]+': nog geen koeien ingevuld')}${msg}${n?kn('wissel','Nieuwe groep '+kl,`data-s="${s}"`,'p mn-big'):''}<div class="row">${sides(v).filter(t=>t!==s).map(t=>kn('naar','Naar '+NM[t].toLowerCase(),`data-s="${t}"`)).join('')}${n?'':kn('stand','Koeien invullen',`data-s="${s}" data-i="0"`)}</div>`}
  if(ui.f==='cow'){const pool=[...new Set([...kudde(v),...Object.keys(v.cows)])].filter(c=>!vind(c,ui.mel)&&!droog(c)&&!/Droog|Niet meer/.test(v.cows[c]?.n||'')),ch=ui.buf?pool.filter(c=>{const n=nr(c);return(n.startsWith(ui.buf)||n.endsWith(ui.buf))&&n!==ui.buf}).sort(opNr).slice(0,12):[];
    return`${hd(at,x?`andere koe dan ${q}`:'koenummer',val(esc(ui.buf)))}${msg}${ch.length?`<div class="chips">${ch.map(c=>kn('kies',esc(nr(c)),`data-c="${esc(c)}"`)).join('')}</div>`:''}${keys(x?kn('weg','Haal weg','','sm'):kn('liters','Naar kg','','sm'),x?kn('terug','Terug','','sm'):kn('ok0','Leeg, volgende','','sm'))}`}
  if(ui.f==='kg')return`${hd(at+' · koe '+q,`kg melk${verwacht(x.c)}`,(part(x)?`<span class="mn-pl">${kg(part(x))} +</span>`:'')+val(esc(ui.buf)||(x.k!=null?`<span class="mut">${kg(x.k-part(x))}</span>`:'')))}${msg}${v.reg==='ja'&&!part(x)?'':`<div class="mn-lk">${kn('trap','Afgetrapt, teller op 0')}${part(x)?kn('trap0','Wis '+kg(part(x))):''}</div>`}${keys(kn('f','Koe fout','data-f="cow"','sm'),K(','))}`;
  if(ui.f==='pot'){const per=v.cols*v.rows,rk=Math.floor((c.j-1)/per),p=(c.j-1)%per,eerst=vind(x.c,1-ui.mel),vol=new Set;v.m.forEach((m,a)=>v.s[a]&&m.r.forEach(q=>q.st.forEach(y=>y?.d&&v.cows[y.c]?.j&&vol.add(v.cows[y.c].j))));
    return`${hd(`${at} · koe ${q} · ${kg(x.k)} kg`,`${eerst?.x.d&&v.s[1-ui.mel]?'Zelfde potje':'Nieuw potje'}: rek ${rk+1}, rij ${Math.floor(p/v.cols)+1}, plek ${p%v.cols+1}`,val(c.j))}${msg}
    <div class="mn-rek${v.rows>6?' h':''}" style="grid-template-columns:repeat(${v.cols},minmax(0,1fr))" role="img" aria-label="Potje ${c.j}">${Array.from({length:per},(_,k)=>{const n=rk*per+k+1;return`<i class="${n===c.j?'x':vol.has(n)?'f':''}">${n===c.j||v.cols<=10?n:''}</i>`}).join('')}</div>
    ${kn('potok','Zit in potje '+c.j,'','p mn-big')}<div class="mn-lk">${kn('scan','Scan potje',`data-c="${esc(x.c)}"`)}${kn('jar','Ander potje')}${kn('f','Kg fout','data-f="kg"')}${kn('f','Koe fout','data-f="cow"')}</div>`}
  return`${hd(at+' · koe '+q,`Klaar: ${kg(x.k)} kg${c.j?', potje '+c.j:''}`)}${msg}<div class="row">${kn('f','Koe wijzigen','data-f="cow"')}${kn('f','Kg wijzigen','data-f="kg"')}${c.j&&v.s[ui.mel]?kn('f','Potje bekijken','data-f="pot"'):''}${kn('cow','Opmerking',`data-c="${esc(x.c)}"`)}</div>${kn('verder','Verder','','p mn-big')}`}

const een='<p class="mut">Gebruik één telefoon per melking. Twee telefoons tegelijk delen dezelfde potjes uit.</p>';
function homeV(){const vs=items('mb').sort((a,b)=>b.d.localeCompare(a.d)||(a.id<b.id?1:-1)),T=new Map;for(const g of items('mg'))(T.get(g.b)||T.set(g.b,[0,0]).get(g.b))[g.m]+=g.st.filter(Boolean).length;
  return`<div class="w"><div><button class="l" data-a="vv" data-v="d">‹ Terug naar Vee</button><div class="row sb"><h1>Monstername</h1>${H.lees()?'':kn('new','Nieuw bezoek','','p')}</div><p class="mut" style="margin-top:6px">Voor de melkcontrole: welke koe waar staat, hoeveel kg ze geeft en in welk potje haar melk gaat. Dit gaat niet naar CRV.</p></div>
  ${vs.length?`<div>${vs.slice(0,ui.meer?999:12).map(b=>{const n=T.get(b.id)||[0,0],t=H.stN(stal(b.st))||b.sn;return`<div class="it">${kn('open',`<b>${H.fd(b.d,1)}</b><br><span class="mut">${t?esc(t)+' · ':''}melking 1: ${n[0]} · melking 2: ${n[1]} koeien</span>`,`data-id="${esc(b.id)}"`)}${H.lees()?'':kn('del','Wis',`data-id="${esc(b.id)}" aria-label="Bezoek van ${H.fd(b.d,1)} wissen"`,'l r')}</div>`}).join('')}</div>${vs.length>12&&!ui.meer?kn('meer','Laat alle '+vs.length+' zien'):''}`:`<div class="empty"><h2>Nog geen monstername</h2><p>Je koeien staan al in de app. Je tekent alleen een keer de melkstal, daarna staat die klaar.</p></div>`}</div>`}
const mT=d=>`${{v:'Visgraat',z:'Zij-aan-zij',d:'Draaimelkstal'}[d.type]}, ${d.type==='d'?d.L+' standen':d.L+' links en '+d.R+' rechts'}. Rek van ${d.cols} bij ${d.rows} potjes${d.reg==='ja'?', met nummerregistratie':''}.`;
function setupV(){const d=D,S=H.stallen(),vastL=d.edit&&V().m.some(has),in_=(k,t,a)=>`<label>${t}<input id="mn-${k}" type="number" inputmode="numeric" ${a} required value="${d[k]}"></label>`;
  return`<div class="w"><div>${kn(d.edit?'terugb':'home','‹ Terug','','l')}<h1>${d.edit?'Bezoek aanpassen':'Nieuw bezoek'}</h1></div><form id="mn-sf" class="mn-sf">
  ${!d.edit&&S.length>1?`<div><h2>Welke melkstal?</h2><div class="chips" style="margin-top:8px;flex-wrap:wrap">${S.map(x=>kn('stal',esc(H.stN(x)),`data-id="${esc(x.id)}" aria-pressed="${d.sg===x.id}"`)).join('')}</div></div>`:''}
  ${S.length>1&&!d.sg&&!d.edit?'':`<div class="g2"><label>Datum<input id="mn-date" type="date" required value="${esc(d.date)}"></label><div style="display:grid;gap:4px"><b style="font-weight:500">Monster scheppen bij</b><label class="c"><input id="mn-s1" type="checkbox" ${d.s1?'checked':''}>melking 1</label><label class="c"><input id="mn-s2" type="checkbox" ${d.s2?'checked':''}>melking 2</label></div></div>
  ${d.bekend?`<div><h2>Melkstal</h2><p>${mT(d)}</p>${d.eigen?'':'<p class="mut">Dit is een gewone melkstal. Klopt het niet, pas het dan één keer aan. Daarna weet de app het.</p>'}${kn('indeling','Melkstal of rek wijzigen','','l')}</div>`:`<h2>Zo ziet de melkstal eruit</h2>
  ${vastL?'<p class="mut">De standen liggen vast zodra er koeien zijn ingevuld.</p>':`<div class="g2"><label>Soort melkstal<select id="mn-type">${keus(d,'type',[['v','Visgraat'],['z','Zij-aan-zij'],['d','Draaimelkstal']])}</select></label>${in_('L',d.type==='d'?'Aantal standen':'Standen links','min="1" max="80"')}${d.type==='d'?'':`${in_('R','Standen rechts','min="0" max="80"')}<label>Stand 1 zit<select id="mn-top">${keus(d,'top',[['boven','boven op het scherm'],['onder','onder op het scherm']])}</select></label><label class="f">Nummers rechts<select id="mn-num">${keus(d,'num',[['zelf','beginnen weer bij 1'],['door','tellen door na links']])}</select></label>`}</div><div id="mn-pv">${proef()}</div>`}
  <label>Nummerregistratie in de melkstal<select id="mn-reg">${keus(d,'reg',[['nee','Nee, ik noteer eerst zelf welke koe waar staat'],['ja','Ja, het koenummer staat bij de stand']])}</select></label>
  <div class="g2">${in_('cols','Potjes naast elkaar in het rek','min="1" max="20"')}${in_('rows','Rijen in het rek','min="1" max="20"')}</div>`}
  ${d.edit?'':een}<button class="p mn-big">${d.edit?'Opslaan':'Naar de melkstal'}</button>`}</form></div>`}
const proef=()=>plan({...D,cows:{}},()=>[],s=>`<div class="mn-sh"><span>${NM[s]}</span></div>`,1);
function leesF(){const d=D;if(!d||!$('#mn-sf'))return;for(const k of['date','type','top','num','reg'])if($('#mn-'+k))d[k]=$('#mn-'+k).value;for(const[k,a,b]of[['L',1,80],['R',0,80],['cols',1,20],['rows',1,20]])if($('#mn-'+k))d[k]=Math.max(a,Math.min(b,parseInt($('#mn-'+k).value)||0));if($('#mn-s1')){d.s1=$('#mn-s1').checked;d.s2=$('#mn-s2').checked}}
const miVan=g=>g?stal(g)?.mi:H.set().mi;
/* rk: bewaard sinds het rek standaard 10 bij 10 is. 10 bij 5 van daarvoor was de oude standaard en gaat mee naar de nieuwe */
function kiesStal(g){const m=miVan(g);D={...D,...MI,...m,...(m&&!m.rk&&m.cols===10&&m.rows===5?{rows:MI.rows}:{}),sg:g,eigen:!!m,bekend:true}}
/* de indeling van de melkstal hoort bij de stal, zodat je hem maar een keer invult */
function miZet(d){const{type,L,R,top,num,reg,cols,rows}=d,mi={type,L,R,top,num,reg,cols,rows,rk:1};if(JSON.stringify(miVan(d.sg))===JSON.stringify(mi))return;const s={...H.set(),id:'inst',k:'inst'};if(d.sg&&stal(d.sg))s.st=s.st.map(x=>x.id===d.sg?{...x,mi}:x);else s.mi=mi;H.write([s])}
function bezoekV(){const v=V(),tab=(t,k)=>kn('tab',t,`data-t="${k}" aria-pressed="${ui.view===k}"`);
  return`<div class="mnp"><div class="mn-h"><div class="mn-t">${kn('home','‹','aria-label="Alle bezoeken"')}<div><h1>${H.fd(v.date,1)}${stN(v)?', '+esc(stN(v)):''}</h1><small id="mn-sy">${sync()}</small></div>${H.lees()?'':kn('undo','↶',`aria-label="Maak ongedaan" ${undo.length?'':'disabled'}`)}</div>
  <div class="mn-n">${[0,1].map(i=>kn('mel','Melk '+(i+1),`data-i="${i}" aria-label="Melking ${i+1}" aria-pressed="${ui.mel===i}"`)).join('')}<i></i>${tab('Stal','stal')+tab('Lijst','lijst')+tab('Controle','check')}</div></div>
  ${ui.view==='stal'?`<div class="mn-stal"><div class="mn-plan">${plan(v,s=>rnd(s).st,s=>{const a=rnds(s),g=a.indexOf(rnd(s)),l=g===a.length-1;return`<div class="mn-sh">${kn('grp','‹',`data-s="${s}" data-d="-1" aria-label="Vorige groep" ${g?'':'disabled'}`)}<span>${NM[s]}<br><small class="mut">groep ${g+1}</small></span>${kn('grp',l?'+':'›',`data-s="${s}" data-d="1" aria-label="${l?'Nieuwe':'Volgende'} groep" ${l&&H.lees()?'disabled':''}`)}</div>`})}</div><section class="mn-dock" aria-label="Invoer">${dock()}</section></div>`:
  `<div class="mn-rol"><div class="w">${ui.view==='lijst'?`<div class="g2"><input id="mn-zoek" placeholder="Zoek koe of potje" aria-label="Zoek koe of potje" value="${esc(ui.q||'')}"><select id="mn-sort" aria-label="Volgorde"><option value="j">Op potje</option><option value="c" ${ui.sort==='c'?'selected':''}>Op koenummer</option></select></div><table class="bt mn-l"><thead><tr><th>Koe<th>Potje<th>1e kg<th>2e kg<th>Totaal</tr></thead><tbody id="mn-tb">${rijen()}</tbody></table>`:checkV(v)}</div></div>`}</div>`}
const rijen=()=>{const q=ui.q||'';return alle().filter(r=>!q||r.nr.includes(q)||String(r.j)===q).sort(ui.sort==='c'?(a,b)=>H.nrV(a.nr,b.nr):opPot).map(r=>`<tr><td>${kn('cow',`<u class="t">${esc(r.nr)}</u>${r.n?` <small class="mut">${esc(r.n)}</small>`:''}`,`data-c="${esc(r.c)}"`,'mn-r')}<td>${r.j??''}<td>${kg(r.k1)}<td>${kg(r.k2)}<td><b>${som(r)}</b></tr>`).join('')||'<tr><td colspan="5">Geen koeien gevonden.</td></tr>'};
function checkV(v){const a=issues(v),c=v.m.map(m=>{const x=m.r.flatMap(r=>r.st).filter(Boolean);return[x.length,x.reduce((t,y)=>t+(y.k||0),0)]}),un=a.filter(x=>x[3]).length,le=H.lees();
  return`<div><h2>${a.length?`${a.length} ${a.length===1?'punt':'punten'} open`:v.m.some(has)?'Alles compleet':'Nog geen koeien ingevuld'}</h2><p class="mut">${c.map(([n,k],i)=>`Melking ${i+1}: ${n} ${n===1?'koe':'koeien'}, ${H.nf(k,1)} kg.`).join(' ')}</p></div>
  ${eldersV(v)}
  ${a.length?`<div>${a.map(([k,t,i])=>`<div class="it"><div><b><u class="t">${esc(nr(k))}</u></b> ${esc(t)}</div>${i!=null?kn('goto','Ga naar',`data-c="${esc(k)}" data-i="${i}"`):le?'':kn('cow','Reden',`data-c="${esc(k)}"`)}</div>`).join('')}</div>`:''}${a.some(x=>x[2]==null)&&!le?'<p class="mut">Een reden hoeft niet. Het is alleen handig als je later wilt weten waarom een koe mist.</p>':''}${un>1&&!le?`<div>${kn('droog',`Zet bij alle ${un} niet geziene koeien Droog als reden`)}</div>`:''}
  ${v.m.every(has)&&!le?`<section class="mn-sec"><h2>Melk per koe</h2><p class="mut">Neem de kg van dit bezoek over voor de brok per koe. Je ziet eerst wat er verandert.</p>${kn('melk','Melk per koe bijwerken')}</section>`:''}
  <section class="mn-sec"><h2>Melktijden</h2><div class="g2">${[0,1].map(i=>['a','e'].map(k=>`<label>Melking ${i+1} ${k==='a'?'begin':'eind'}<input type="time" id="mn-t${i}${k}" value="${esc(v.m[i][k]||'')}" ${le?'disabled':''}></label>`).join('')).join('')}</div></section>
  <section class="mn-sec"><h2>Gegevens meenemen</h2><p class="mut">Dit gaat niet vanzelf naar CRV.</p><div class="row">${v.m.some(has)?kn('pdf','Pdf maken','','p'):''}${kn('csv','Download CSV')}${kn('copy','Kopieer lijst')}${le?'':kn('edit','Bezoek aanpassen')}</div></section>`}
let hoog=0;
function html(){laad();cur=null;hoog=$('.mn-plan')?.scrollTop||0;const rol=$('.mn-rol');bord=rol&&rol.dataset.v===ui.view?rol.scrollTop:0;
  if(ui.view==='setup'&&(!D||H.lees()))ui.view=ui.id?'stal':'home';if(!['home','setup'].includes(ui.view)&&!V())ui=leeg();
  if(ui.view==='stal'&&(!ui.sel||ui.sel.i!=null&&(ui.sel.i>=rnd(ui.sel.s)?.st.length||!rnd(ui.sel.s)?.st[ui.sel.i]&&ui.f!=='cow')||!rnd(ui.sel.s)))goStart();
  return ui.view==='home'?homeV():ui.view==='setup'?setupV():bezoekV()}
/* na het tekenen: blijf staan waar je was, met de gekozen stand in beeld */
function na(){const p=$('.mn-plan'),r=$('.mn-rol');if(p){p.scrollTop=hoog;const e=p.querySelector('.sel'),k=p.querySelector('.mn-sh')?.offsetHeight||0;if(e){const a=e.getBoundingClientRect(),b=p.getBoundingClientRect();if(a.top<b.top+k+4)p.scrollTop-=b.top+k+4-a.top;else if(a.bottom>b.bottom-4)p.scrollTop+=a.bottom-b.bottom+4}}if(r){r.dataset.v=ui.view;r.scrollTop=bord}}

/* vensters */
const show=(h,t='mn')=>{stopCam();H.show(h,{t})},kop=t=>`<div class="row sb" style="flex-wrap:nowrap"><h2>${t}</h2><button type="button" data-a="dicht" style="flex:none">Sluiten</button></div>`;
function koeD(c){const k=V().cows[c]||{},q=esc(nr(c));show(`<form id="mn-cf" class="f0" data-c="${esc(c)}">${kop('Koe '+q)}<label>Reden of status<select id="mn-cn" ${H.lees()?'disabled':''}><option value="">Geen</option>${CODES.map(x=>`<option ${k.n===x?'selected':''}>${x}</option>`).join('')}</select></label><label>Opmerking<input id="mn-ct" maxlength="120" autocomplete="off" value="${esc(k.t||'')}" ${H.lees()?'disabled':''}></label>${k.j?`<p>Potje ${k.j}${k.b?', barcode '+esc(k.b):''}</p>`:''}<div class="row">${H.lees()?'':'<button class="p">Opslaan</button>'}${[0,1].map(i=>vind(c,i)?kn('goto','Bekijk melking '+(i+1),`data-c="${esc(c)}" data-i="${i}"`):'').join('')}</div></form>`)}
/* kg van beide melkingen samen is de dagmelk; de app rekent per koe in liters. Alleen koeien met twee melkingen en geen nieuwere MPR */
function melkR(){const v=V(),R=[],n={een:0,nieuw:0};for(const c of Object.keys(v.cows)){const k=get(c),a=vind(c,0)?.x.k,b=vind(c,1)?.x.k;if(!k||k.man||a==null&&b==null)continue;if(a==null||b==null||!(a+b>0)){n.een++;continue}if(k.mlkd>v.date){n.nieuw++;continue}R.push({k,l:r1((a+b)/DICHT)})}return{R:R.sort((x,y)=>Math.abs(y.l-(y.k.mlk||0))-Math.abs(x.l-(x.k.mlk||0))||H.nrV(x.k.nr,y.k.nr)),n}}
function melkD(){const v=V(),mk=H.conf(v.sg).mk,{R,n}=melkR(),K=n=>n+(n===1?' koe':' koeien'),nl=x=>x>0?H.nf(x,1):'–',oud=R.filter(x=>x.k.mlk>0),gem=(a,f)=>H.nf(a.reduce((t,x)=>t+f(x),0)/a.length,1),rij=l=>l.map(({k,l})=>`<tr><th><u class="t">${esc(k.nr)}</u><td>${nl(k.mlk)}<td><b>${nl(l)}</b></tr>`).join(''),tb=l=>`<table class="bt"><thead><tr><th>Koe<th>Nu<th>Wordt</tr></thead><tbody>${rij(l)}</tbody></table>`;
  if(mk!==2)return show(`<div class="f0">${kop('Melk per koe')}<p>Bij deze stal staat dat je ${mk} keer per dag melkt. Een bezoek telt twee melkingen, dus de melk per dag is hier niet uit te rekenen.</p></div>`);
  show(`<div class="f0">${kop('Melk per koe bijwerken')}${R.length?`<p>Melk van ${K(R.length)}, in liters per dag.${oud.length?` Gemiddeld ${gem(oud,x=>x.k.mlk)} nu, ${gem(oud,x=>x.l)} straks.`:''} Hierdoor kan het advies voor de brok per koe veranderen.</p><div><h3>Grootste verschillen</h3>${tb(R.slice(0,8))}${R.length>8?`<details><summary>De andere ${R.length-8}</summary>${tb(R.slice(8))}</details>`:''}</div>`:'<p>Er is geen koe met kg bij allebei de melkingen.</p>'}
  ${n.een?`<p class="mut">${K(n.een)} met maar één melking ${n.een===1?'blijft':'blijven'} zoals het was.</p>`:''}${n.nieuw?`<p class="mut">${K(n.nieuw)} ${n.nieuw===1?'heeft':'hebben'} al nieuwere cijfers en ${n.nieuw===1?'blijft':'blijven'} zo.</p>`:''}<p class="mut">Lees je later de uitslag van de MPR in, dan gaat die voor. 1 liter melk is 1,03 kg.</p>${R.length?`<div class="row">${kn('melkok','Melk bijwerken','','p')}<button type="button" data-a="dicht">Annuleren</button></div>`:''}</div>`)}

/* barcode van een potje */
let stream=null;
function stopCam(){stream?.getTracks().forEach(t=>t.stop());stream=null}
dlg.addEventListener('close',stopCam);
/* zelf het beeld aan ZXing geven: de videolezer van 0.21.3 keert samen met TRY_HARDER elk beeld om en vindt dan niets */
function barcode(Z,beeld,b,h){const q=Math.min(1,1600/Math.max(b,h)),cv=document.createElement('canvas');cv.width=b*q;cv.height=h*q;cv.getContext('2d',{willReadFrequently:true}).drawImage(beeld,0,0,cv.width,cv.height);
  const l=new Z.MultiFormatReader;l.setHints(new Map([[Z.DecodeHintType.TRY_HARDER,true]]));try{return l.decode(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(cv)))).getText()}catch(e){return''}}
function scanD(c){const k=V().cows[c];show(`<div class="f0" id="mn-sc" data-c="${esc(c)}">${kop(`Scan potje ${k.j} voor koe ${esc(nr(c))}`)}<video id="mn-vid" playsinline muted hidden></video><p id="mn-sm" class="mut" role="status">${k.b?'De app kijkt of dit het goede potje is.':'De app onthoudt de barcode bij dit potje.'}</p><div class="row">${kn('live','Camera','','p')}${kn('foto','Maak foto')}</div><input id="mn-foto" type="file" accept="image/*" capture="environment" hidden><form id="mn-bf" class="f0"><label>Of typ de code<input id="mn-bc" autocomplete="off" maxlength="60"><small>kan ook met een losse scanner</small></label><button>Controleer</button></form></div>`)}
const zeg=(t,fout)=>{const e=$('#mn-sm');if(e){e.textContent=t;e.className=fout?'err':'mut'}};
function code(b){b=String(b).trim();const c=$('#mn-sc')?.dataset.c;if(!b||!c)return;cur=null;const v=V(),k=v?.cows[c];if(!k)return;const o=Object.entries(v.cows).find(([n,x])=>x.b===b&&n!==c);stopCam();if($('#mn-vid'))$('#mn-vid').hidden=true;const fout=o||k.b&&k.b!==b;navigator.vibrate?.(fout?[200,100,200]:60);
  if(o)return zeg(`Fout potje! Dit is potje ${o[1].j} van koe ${nr(o[0])}. Je hebt potje ${k.j} nodig.`,1);
  if(fout)return zeg(`Fout potje! Deze barcode hoort niet bij potje ${k.j}.`,1);
  const{s,i}=ui.sel;wijzig(()=>{k.b=b;const r=rnd(s);if(r.st[i]?.c===c)klaar(r,i)});dlg.close();goOpen(s,i);H.render()}
const GEEN='Scannen lukt nu niet. Typ de code.';
async function live(){zeg('Camera starten');let st;try{st=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:{ideal:1280}}})}catch(e){return zeg(e?.name==='NotAllowedError'?'De app mag de camera niet gebruiken. Geef toestemming in je browser, of kies Maak foto.':'De camera werkt hier niet. Kies Maak foto.',1)}
  if(!dlg.open||!$('#mn-vid')){st.getTracks().forEach(t=>t.stop());return}stopCam();stream=st;
  try{const Z=await H.laadLib('zx');if(stream!==st||!$('#mn-vid')){st.getTracks().forEach(t=>t.stop());return}const e=$('#mn-vid');e.hidden=false;e.srcObject=st;await e.play();zeg('Houd de barcode in beeld.');
    const kijk=()=>{if(stream!==st)return;const t=e.videoWidth?barcode(Z,e,e.videoWidth,e.videoHeight):'';if(t)code(t);else setTimeout(kijk,150)};kijk()}catch(e){stopCam();zeg(GEEN,1)}}
async function foto(f){zeg('Foto lezen');let Z;try{Z=await H.laadLib('zx')}catch(e){return zeg(GEEN,1)}
  try{const b=await createImageBitmap(f),t=barcode(Z,b,b.width,b.height);if(!t)throw 0;code(t)}catch(e){zeg('Geen barcode gevonden. Houd de camera recht en dichterbij.',1)}}

/* acties, met data-a="mn" en de naam in data-m. Geeft er een 1 terug, dan hoeft de pagina niet opnieuw getekend */
const A={
  key:d=>toets(d.k),ok,ok0(){ui.buf='';ok()},kies:d=>zet(d.c),
  stand:d=>focus(d.s,+d.i),f:d=>focus(ui.sel.s,ui.sel.i,d.f),terug:()=>focus(ui.sel.s,ui.sel.i),verder:()=>goOpen(ui.sel.s,ui.sel.i),
  liters(){const{s}=ui.sel;if(rnd(s).st.some(Boolean))goOpen(s,-1);else ui.msg='Vul eerst een koenummer in.'},
  trap(){const{s,i}=ui.sel,x=rnd(s).st[i],n=getal(ui.buf);if(!(n>0)){ui.msg='Typ eerst de tellerstand van voor het aftrappen en tik dan op Afgetrapt.';return}
    wijzig(()=>{x.p=[...(x.p||[]),n];x.k=null;x.d=false});goOpen(s,i);ui.msg=`${kg(n)} kg onthouden voor koe ${nr(x.c)} (${where(s,i).toLowerCase()}). De nieuwe tellerstand telt de app er straks bij op.`},
  trap0(){const{s,i}=ui.sel,x=rnd(s).st[i];wijzig(()=>{x.p=[];x.k=null;x.d=false});focus(s,i,'kg')},
  potok(){const{s,i}=ui.sel;wijzig(()=>klaar(rnd(s),i));goOpen(s,i)},
  weg(){const{s,i}=ui.sel,r=rnd(s),x=r.st[i];let m='';wijzig(v=>{r.st[i]=null;const k=v.cows[x.c],n=nr(x.c,v),vol=x.d&&k?.j&&v.s[ui.mel];if(k&&!vind(x.c,1-ui.mel)){if(vol)m=`Koe ${n} weggehaald. Potje ${k.j} was al gevuld: leeg het eerst.`;delete k.j;delete k.b;if(!k.n&&!k.t)delete v.cows[x.c]}else if(vol)m=`In potje ${k.j} zit al melk van deze stand.`});focus(s,i);ui.msg=m},
  naar({s}){ui.v[s]=undefined;const i=nextOpen(s);if(i>=0)return focus(s,i);const st=rnd(s).st;st.every(Boolean)||st.some(Boolean)?goOpen(s,-1):focus(s,0)},
  grp(d){const a=rnds(d.s),g=a.indexOf(rnd(d.s))+ +d.d;if(g>=a.length)return H.lees()?0:A.wissel(d);ui.v[d.s]=Math.max(0,g);const i=nextOpen(d.s);focus(d.s,i<0?0:i)},
  wissel({s}){const r=rnd(s),o=r.st.map((x,i)=>x&&!x.d?no(V(),s,i):0).filter(Boolean),f=s+ui.mel+r.n;if(!r.st.some(Boolean)){focus(s,0);ui.msg='Deze groep is nog leeg.';return}
    if(o.length&&ui.force!==f){focus(s,nextOpen(s));ui.force=f;ui.msg=`Nog niet klaar: stand ${o.join(', ')}. Tik nog eens op + om toch te wisselen.`;return}
    wijzig(v=>{M().r.push(blank(v,s,Math.max(...rnds(s).map(x=>x.n))+1))});ui.v[s]=undefined;focus(s,0);stuur()},
  mel(d){ui.mel=+d.i;ui.v={};goStart();bewaar()},tab(d){ui.view=d.t;if(d.t==='stal'&&!ui.sel)goStart();if(!H.lees())bewaar();stuur()},
  home(){D=null;ui=leeg();cur=null;if(!H.lees())bewaar();stuur(true)},open:d=>open(d.id),meer(){ui.meer=1},
  new(){const S=H.stallen();D={...MI,date:H.today(),s1:true,s2:true,sg:'',sn:''};kiesStal(S.length===1?S[0].id:'');if(S.length>1){const l=items('mb').filter(b=>S.some(x=>x.id===b.st)).sort((a,b)=>b.d.localeCompare(a.d))[0];if(l)kiesStal(l.st)}ui=leeg();ui.view='setup'},
  stal(d){leesF();kiesStal(d.id)},indeling(){leesF();D.bekend=false},
  edit(){const v=V();D={...v,s1:v.s[0],s2:v.s[1],edit:1,bekend:false};ui.view='setup'},terugb(){D=null;ui.view='check'},
  undo(){const u=undo.pop();if(!u)return;for(const[id,j]of u.l)if(j)O[id]=JSON.parse(j);else weg_(id);const{view,meer}=ui;ui={...JSON.parse(u.ui),view,meer,msg:''};cur=null;bewaar()},
  goto(d){if(dlg.open)dlg.close();ui.mel=+d.i;const f=vind(d.c,ui.mel);if(!f)return;ui.view='stal';ui.v={[f.r.s]:rnds(f.r.s).indexOf(f.r)};focus(f.r.s,f.i)},
  cow(d){koeD(d.c);return 1},scan(d){scanD(d.c);return 1},live(){live();return 1},foto(){$('#mn-foto').click();return 1},
  jar(){const c=rnd(ui.sel.s).st[ui.sel.i].c;show(`<form id="mn-jf" class="f0" data-c="${esc(c)}">${kop('Potje voor koe '+esc(nr(c)))}<label>Potnummer<input id="mn-jn" type="number" inputmode="numeric" min="1" max="9999" required value="${V().cows[c].j}"><small>Staat er een ander nummer op de fles of in de app van CRV, neem dat hier over.</small></label><p id="fe" class="err" role="alert" hidden></p><div class="row"><button class="p">Opslaan</button></div></form>`);return 1},
  del(d){const b=item(d.id);show(`<div class="f0"><h2>Bezoek van ${H.fd(b.d,1)} wissen?</h2><p>Alle nummers, kg en potjes van dit bezoek verdwijnen. Dat kan niet terug.</p><div class="row">${kn('del2','Ja, wissen',`data-id="${esc(d.id)}"`,'r')}<button type="button" data-a="dicht">Annuleren</button></div></div>`);return 1},
  del2(d){dlg.close();if(H.lees())return;for(const x of[...items('mg').filter(g=>g.b===d.id),item(d.id)])if(x)weg_(x.id);undo=[];bewaar();stuur(true)},
  droog(){wijzig(()=>issues().filter(x=>x[3]).forEach(([c])=>cow(c).n='Droog'))},
  sl(d){const x=elders().find(x=>x.c===d.c);if(x)ui.sl={...ui.sl,[d.c]:!aan(x)}},neem(){const R=elders().filter(aan);if(R.length){neem(R);return 1}},neem1(d){const R=elders().filter(x=>x.c===d.c);if(R.length){neem(R);return 1}},
  melk(){melkD();return 1},melkok(){const{R}=melkR(),d=V().date;dlg.close();if(R.length)H.put(R.map(({k,l})=>({...get(k.id),mlk:l,mlkd:d})),`Melk van ${R.length} ${R.length===1?'koe':'koeien'} bijgewerkt`);return 1},
  copy(){navigator.clipboard.writeText(csv().replace(/;/g,'\t').replace(/"/g,'')).then(()=>H.toast('Lijst gekopieerd',false),()=>H.toast('Kopiëren lukt hier niet',false));return 1},
  pdf(){pdf();return 1},csv(){H.bewaarF(`monstername ${V().date}.csv`,'\ufeff'+csv(),'text/csv');return 1}};
function act(d){laad();cur=null;if(A[d.m]?.(d)!==1)H.render()}
document.addEventListener('submit',e=>{const f=e.target;if(!/^mn-/.test(f.id))return;e.preventDefault();cur=null;const c=f.dataset.c;
  if(f.id==='mn-sf'){leesF();const d=D;if(!/^\d{4}-\d\d-\d\d$/.test(d.date))return $('#mn-date').focus();if(d.type==='d')d.R=0;
    if(d.edit){const v=V(),los=!v.m.some(has);wijzig(()=>{Object.assign(v,{date:d.date,reg:d.reg,cols:d.cols,rows:d.rows,s:[d.s1,d.s2]});if(los){Object.assign(v,{type:d.type,L:d.L,R:d.R,top:d.top,num:d.num});v.m.forEach(m=>m.r=[]);vulAan(v)}});miZet(d);D=null;ui.view='stal';ui.v={};goStart()}
    else{miZet(d);const id='m'+H.nid(),{type,L,R,top,num,reg,cols,rows}=d;O[id]={id,k:'mb',d:d.date,st:d.sg,sn:H.stN(stal(d.sg)),mi:{type,L,R,top,num,reg,cols,rows},s:[+d.s1,+d.s2],tm:[{},{}],c:{}};D=null;open(id)}}
  else if(f.id==='mn-cf'){wijzig(()=>{const k=cow(c),n=$('#mn-cn').value,t=$('#mn-ct').value.trim();if(n)k.n=n;else delete k.n;if(t)k.t=t;else delete k.t;if(!k.n&&!k.t&&!k.j&&!vind(c,0)&&!vind(c,1))delete V().cows[c]});dlg.close()}
  else if(f.id==='mn-jf'){const j=parseInt($('#mn-jn').value),o=owner(j);if(o&&o!==c)return H.hFout(`Potje ${j} is al van koe ${nr(o)}.`);if(!(j>0))return;wijzig(()=>{const k=cow(c);if(k.j!==j){k.j=j;delete k.b}});dlg.close()}
  else return code($('#mn-bc').value);H.render()});
document.addEventListener('input',e=>{const{id}=e.target;if(id==='mn-zoek'){cur=null;ui.q=e.target.value.trim();$('#mn-tb').innerHTML=rijen()}if(e.target.closest?.('#mn-sf')){leesF();if(id==='mn-type')H.render();else if($('#mn-pv'))$('#mn-pv').innerHTML=proef()}});
document.addEventListener('change',e=>{const{id}=e.target;if(id==='mn-sort'){cur=null;ui.sort=e.target.value;$('#mn-tb').innerHTML=rijen()}if(id==='mn-foto'){const f=e.target.files[0];e.target.value='';if(f)foto(f)}
  const t=/^mn-t([01])([ae])$/.exec(id);if(t){cur=null;wijzig(v=>{const m=v.m[t[1]];m[t[2]]=e.target.value;if(t[2]==='e')m.ee=!!e.target.value})}});
document.addEventListener('keydown',e=>{if(!H.hier()||ui.view!=='stal'||dlg.open||H.lees()||!['cow','kg'].includes(ui.f)||e.ctrlKey||e.metaKey||e.altKey)return;cur=null;
  if(/^[0-9]$/.test(e.key))toets(e.key);else if(e.key===','||e.key==='.')toets(',');else if(e.key==='Backspace')toets('del');else if(e.key==='Enter')ok();else return;e.preventDefault();H.render()});
/* staat de app twee keer open op dit toestel, dan blijft dit ook gelijk */
addEventListener('storage',e=>{if(e.key!==H.KEY+'mn'||H.demo()||!wie)return;const j=H.lsG('mn');O=j&&j.b===H.bedrijf()?j.o||{}:{};cur=null;if(H.hier()&&!dlg.open)H.render()});

return{html,na,act,
  /* ingang vanuit Vee: een bezoek van vandaag gaat meteen verder */
  ga(){laad();cur=null;const b=ui.id&&V();if(!b||b.date!==H.today())ui=leeg();else if(ui.view==='setup')ui.view='stal';H.go('monster')},
  /* zonder menubalk: met natte handen tik je daar zo op */
  vol:()=>H.hier()&&!['home','setup'].includes(ui.view),
  /* weg van de pagina, uitloggen of ander bedrijf: wat nog alleen hier staat gaat mee */
  weg(){if(!H.mag())return;laad();if(Object.keys(O).length)stuur(true)},
  /* rijen voor het tabblad Monstername, nieuwste eerst */
  blad(){const G=new Map,R=[];for(const g of L('mg'))(G.get(g.b)||G.set(g.b,[]).get(g.b)).push(g);
    for(const b of L('mb').sort((x,y)=>y.d.localeCompare(x.d))){if(R.length>3000)break;const c=b.c||{},v={cows:c},t=H.stN(stal(b.st))||b.sn||'',gz=new Set,l=(c,m,k)=>R.push([b.d,t,m,c_(c).j||'',H.bladN(nr(c,v)),k,reden(c_(c)),c_(c).b||'']),c_=x=>c[x]||{},op=(x,y)=>(c_(x).j||1e9)-(c_(y).j||1e9)||H.nrV(nr(x,v),nr(y,v));
      for(const m of[0,1]){const st=(G.get(b.id)||[]).filter(g=>g.m===m).flatMap(g=>g.st).filter(Boolean);for(const x of st.sort((x,y)=>op(x.c,y.c))){gz.add(x.c);l(x.c,m+1,x.k??'')}}
      for(const x of Object.keys(c).filter(x=>!gz.has(x)&&reden(c[x])).sort(op))l(x,'','')}
    return R.slice(0,3000)},
  /* voorbeeld: melking 1 is klaar, melking 2 is bezig. o = de regels van het voorbeeldbedrijf */
  demo(o,t){const Q=o.filter(c=>c.k==='koe'&&c.mlk>0).slice(0,22),id='d-mb',mi={...MI,L:6,R:6},c={},st=(a,i)=>a.map((q,j)=>({c:q.id,k:r1(q.mlk*(i?.46:.54)+(j%3-1)*.4),d:true}));Q.forEach((q,i)=>c[q.id]={q:q.nr,j:i+1});
    const g=(m,s,n,st)=>({id:[id,m,s,n].join('-'),k:'mg',u:1,b:id,m,s,n,st:[...st,...Array(6).fill(null)].slice(0,6)}),R=Q.slice(0,6),w=[R[2],R[0],R[4],R[1],R[5],R[3]];
    return[{id,k:'mb',u:1,d:t,st:'',sn:'',mi,s:[1,1],tm:[{a:'06:05',e:'07:10'},{a:'17:02'}],c},g(0,'L',1,st(R,0)),g(0,'R',1,st(Q.slice(6,12),0)),g(0,'L',2,st(Q.slice(12,18),0)),g(0,'R',2,st(Q.slice(18,22),0)),g(1,'L',1,st(w,1).map((x,j)=>j<2?x:j===2?{c:x.c,k:x.k}:{c:x.c,k:null}))]},MI}};
