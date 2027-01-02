const{test,expect}=require('@playwright/test'),{maak}=require('./nep-google');
const KEY='boerderijhulp1';
const fouten=p=>{const f=[];p.on('pageerror',e=>f.push(String(e)));p.on('console',m=>{if(/Content Security Policy|Refused to/.test(m.text()))f.push(m.text())});return f};
const koe=nr=>({id:'koe-'+nr,k:'koe',nr:String(nr),u:Date.now()-1000});
const zaai=(ctx,l)=>ctx.addInitScript(([k,l])=>{if(!localStorage.getItem(k)&&!sessionStorage.zaad){sessionStorage.zaad=1;localStorage.setItem(k,JSON.stringify(l))}},[KEY,l]);
const lokaal=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)||'[]'),KEY);
const online=f=>{const m={};for(const r of f.rij.slice(1)){const v=JSON.parse(r.slice(3).join(''));if(!m[v.id]||v.u>m[v.id].u)m[v.id]=v}return m};
/* al ingelogd, met deze gegevens in Google Drive en op het toestel */
const binnen=async(c,l)=>{const G=maak(),id='bestand-vast-0000000000';G.F[id]={id,name:'Boerderijapp – Test',ap:'1',blad:'Gegevens',rij:[['id'],...l.map(x=>[x.id,x.k,x.u,JSON.stringify(x)])],rol:{t:'owner'},open:new Set(['t'])};await G.zet(c,'t');
  await c.addInitScript(([k,id])=>{if(!sessionStorage.in_){sessionStorage.in_=1;localStorage.setItem(k+'ses','"sessie-t"');localStorage.setItem(k+'s',JSON.stringify({id,naam:'Test',rij:2,dag:'',lees:false,uit:{}}))}},[KEY,id]);await zaai(c,l);return G};
/* G is een nagebootst Google; zonder G en met gegevens is iemand al ingelogd, zonder allebei is het een bezoeker */
const nieuw=async(b,G,wie,l)=>{const c=await b.newContext({serviceWorkers:'block'});/* zonder bekende bodem rekent Weiden met de gemiddelde groei */await c.route('https://api.met.no/**',r=>r.abort());await c.route('https://www.daggegevens.knmi.nl/**',r=>r.abort());await c.route('**/bro-bodemkaart/**',r=>r.abort());await c.route('**/percelen/index.json',r=>r.fulfill({status:404}));if(G){await G.zet(c,wie);if(l)await zaai(c,l)}else if(l)await binnen(c,l);const p=await c.newPage();p.fout=fouten(p);await p.goto('/');return p};
const zetKoe=(p,nr)=>(async()=>{await p.locator('#n [data-t="vee"]').click();await p.locator('[data-a="vv"][data-v="d"]').click();await p.locator('main [data-a="veem"]').click();await p.locator('#dlg [data-a="new"][data-k="koe"]').click();await p.fill('#f-nr',String(nr));await p.locator('#ff button.p').click()})();
/* aantal dieren, extra kuil en voor wie: achter Aanpassen bij het rantsoen */
const uitkl=async p=>{if(!await p.locator('#rva[open]').count())await p.locator('#rva>summary').click()};
/* wat in het menu bij Dieren staat */
const viaVeem=async(p,a)=>{await p.locator('[data-a="vv"][data-v="g"]').click();await p.locator('main [data-a="veem"]').click();await p.locator('#dlg '+a).click()};
const inst=async p=>{await p.locator('#n [data-t="meer"]').click();await p.locator('main [data-a="inst"]').click()};

test('zonder account: voorbeeld en alle tabs werken',async({browser})=>{
  const p=await nieuw(browser);await expect(p.locator('h1')).toHaveText('Boerderijapp');await expect(p.getByText('Inloggen met Google')).toHaveCount(1);
  await expect(p.locator('#n button')).toHaveText(['Begin','Kaart','Werkkaarten','Rekenhulp']);for(const t of['vee','voer','werk','teelt']){await p.evaluate(t=>{location.hash=t},t);await expect(p.locator('h1')).toHaveText('Boerderijapp')}await p.locator('[data-a="demo1"]').click();
  for(const[t,h]of[['vandaag',null],['vee','Dieren'],['voer','Voer'],['teelt','Gewassen'],['rekenen','Rekenhulp'],['meer','Meer']]){await p.evaluate(t=>{location.hash=t},t);if(h)await expect(p.locator('main h1').first()).toHaveText(h);await expect(p.locator('#n [data-t="werk"]')).toHaveCount(0);expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)}
  await p.locator('#n [data-t="vee"]').click();await expect(p.locator('#vb')).toContainText('niets wordt bewaard');await expect(p.locator('#vb [data-a="login"]')).toBeVisible();await expect(p.locator('main')).toContainText('Lange stuk');await p.locator('[data-a="vv"][data-v="d"]').click();await zetKoe(p,777);expect(await p.evaluate(k=>[localStorage.getItem(k),localStorage.getItem(k+'c')],KEY)).toEqual([null,null]);
  await p.locator('#n [data-t="land"]').click();await expect(p.locator('.leaflet-container')).toBeVisible();await foto(p,'v1');
  await p.locator('#vb [data-a="demo0"]').click();await expect(p.locator('#n button')).toHaveText(['Begin','Kaart','Werkkaarten','Rekenhulp']);await expect(p.locator('#vb')).toBeHidden();await p.locator('#n [data-t="vandaag"]').click();await foto(p,'v2');expect(p.fout).toEqual([])});

test('installeren en zonder internet openen',async({browser})=>{
  const c=await browser.newContext(),p=await c.newPage(),f=fouten(p);await p.goto('/');await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForFunction(()=>navigator.serviceWorker.controller);
  await c.setOffline(true);await p.goto('/#land');await expect(p.locator('.leaflet-container')).toBeVisible();await p.reload();await expect(p.locator('.leaflet-container')).toBeVisible();
  expect(await p.evaluate(()=>Promise.all(['lib/leaflet.js','lib/pdf.min.js','lib/xlsx.full.min.js'].map(u=>fetch(u).then(r=>r.ok))))).toEqual([true,true,true]);expect(f).toEqual([])});

test('Excel met koeien inlezen',async({browser})=>{
  const p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1}]);await p.addScriptTag({url:'/lib/xlsx.full.min.js'});
  const b=await p.evaluate(()=>{const w=XLSX.utils.book_new();XLSX.utils.book_append_sheet(w,XLSX.utils.aoa_to_sheet([['Koenummer','Naam'],[12,'Bertha'],[48,'Klaske']]),'Vee');return XLSX.write(w,{type:'base64',bookType:'xlsx'})});
  await p.locator('#n [data-t="vee"]').click();await p.locator('[data-a="haal"]').click();await p.setInputFiles('#hf',{name:'vee.xlsx',mimeType:'application/octet-stream',buffer:Buffer.from(b,'base64')});
  await expect(p.locator('#dlg h2')).toContainText('2 dieren gevonden');expect(p.fout).toEqual([])});

test('inloggen, bedrijf maken, bestaande gegevens gaan online',async({browser})=>{
  const G=maak(),groot={id:'perc-groot',k:'perc',t:'Grote kamp',ha:9,g:{type:'Polygon',coordinates:[Array.from({length:4000},(_,i)=>[5+i*1e-6,52.123456+i*1e-6])]},u:5};
  const p=await nieuw(browser,G,'jan@test.nl',[{id:'inst',k:'inst',mod:{vee:1},u:1},koe(12),groot]);
  await p.getByRole('button',{name:'Inloggen met Google'}).click();
  await expect(p.locator('#dlg h2')).toHaveText('Je bent ingelogd');expect(p.url()).toBe('http://localhost:4180/');
  await p.fill('#on-n','Hoeve Test');await p.locator('#onf button.p').click();await expect(p.locator('#dlg')).toBeHidden();
  const f=()=>Object.values(G.F)[0];await expect.poll(()=>Object.keys(online(f())).length).toBe(3);expect(f().blad).toBe('Gegevens');expect(f().name).toBe('Boerderijapp – Hoeve Test');
  expect(online(f())['perc-groot'].g).toEqual(groot.g);
  await zetKoe(p,77);await expect.poll(()=>Object.values(online(f())).some(x=>x.nr==='77')).toBe(true);
  const n=f().rij.length;await p.reload();await p.waitForTimeout(1500);expect(f().rij.length).toBe(n);expect(p.fout).toEqual([])});

test('twee telefoons blijven gelijk, ook na werken zonder internet',async({browser})=>{
  const G=maak(),a=await nieuw(browser,G,'jan@test.nl',[{id:'inst',k:'inst',mod:{vee:1},u:1},koe(12)]);
  await a.getByRole('button',{name:'Inloggen met Google'}).click();await a.fill('#on-n','Hoeve');await a.locator('#onf button.p').click();await expect(a.locator('#dlg')).toBeHidden();
  const f=Object.values(G.F)[0];
  const b=await nieuw(browser,G,'jan@test.nl');await b.getByRole('button',{name:'Inloggen met Google'}).click();await b.locator('#n [data-t="vee"]').click();await expect(b.locator('#kl')).toContainText('12');
  G.stuk=true;await zetKoe(b,55);await b.waitForTimeout(1600);await inst(b);await expect(b.locator('#dlg')).toContainText('wacht');await b.locator('[data-a="dicht"]').first().click();
  await b.reload();expect((await lokaal(b)).some(x=>x.nr==='55')).toBe(true);
  G.stuk=false;await b.evaluate(()=>dispatchEvent(new Event('online')));await expect.poll(()=>Object.values(online(f)).some(x=>x.nr==='55')).toBe(true);
  await a.evaluate(()=>dispatchEvent(new Event('online')));await expect.poll(async()=>(await lokaal(a)).some(x=>x.nr==='55')).toBe(true);
  expect([...a.fout,...b.fout]).toEqual([])});

test('delen: uitnodigen, link openen en alleen meekijken',async({browser})=>{
  const G=maak(),a=await nieuw(browser,G,'jan@test.nl',[{id:'inst',k:'inst',mod:{vee:1},u:1},koe(12)]);
  await a.getByRole('button',{name:'Inloggen met Google'}).click();await a.fill('#on-n','Hoeve');await a.locator('#onf button.p').click();await expect(a.locator('#dlg')).toBeHidden();
  await inst(a);await a.locator('[data-a="odeel"]').click();await a.fill('#od-e','piet@test.nl');await a.selectOption('#od-r','reader');await a.locator('#odf button.p').click();await expect(a.locator('#od-l')).toContainText('piet@test.nl');
  const f=Object.values(G.F)[0];
  const c=await browser.newContext({serviceWorkers:'block'});await G.zet(c,'piet@test.nl');await c.route('https://apis.google.com/**',r=>r.abort());const p=await c.newPage();
  await p.goto('/?bedrijf='+f.id);await expect(p.locator('#dlg h2')).toContainText('deelt een bedrijf');await p.locator('#dlg [data-a="login"]').click();
  await p.waitForURL('**/kiezer.html?id='+f.id);
  f.open.add('piet@test.nl');await p.evaluate(([k,id])=>localStorage.setItem(k+'kies',JSON.stringify({id,gek:1})),[KEY,f.id]);await p.goto('/');   // zoals na het kiezen bij Google
  await p.locator('#n [data-t="vee"]').click();await expect(p.locator('#kl')).toContainText('12');
  const n=f.rij.length;await p.locator('main [data-a="veem"]').click();await p.locator('#dlg [data-a="new"][data-k="koe"]').click();await p.fill('#f-nr','99');await p.locator('#ff button.p').click();await expect(p.locator('#toast')).toContainText('meekijken').catch(()=>expect(p.locator('#toast')).toContainText('kijkt mee'));
  expect(f.rij.length).toBe(n);expect((await lokaal(p)).some(x=>x.nr==='99')).toBe(false)});

test('uitgelogd door Google: gegevens blijven, en uitloggen wist het toestel',async({browser})=>{
  const G=maak(),a=await nieuw(browser,G,'jan@test.nl',[{id:'inst',k:'inst',mod:{vee:1},u:1},koe(12)]);
  await a.getByRole('button',{name:'Inloggen met Google'}).click();await a.fill('#on-n','Hoeve');await a.locator('#onf button.p').click();await expect(a.locator('#dlg')).toBeHidden();
  G.uit=true;await a.evaluate(k=>localStorage.removeItem(k+'tok'),KEY);await a.reload();await expect(a.getByText('Je bent uitgelogd')).toBeVisible();expect((await lokaal(a)).length).toBe(2);
  G.uit=false;await a.getByRole('button',{name:'Inloggen met Google'}).click();await expect(a.getByText('Je bent uitgelogd')).toHaveCount(0);
  await inst(a);await a.locator('[data-a="uitlog"]').click();await expect(a.getByText('Je eigen bedrijf bewaren')).toBeVisible();expect(await a.evaluate(()=>localStorage.length)).toBe(0);expect(Object.keys(online(Object.values(G.F)[0])).length).toBe(2)});

test('vreemde inlogterugkeer wordt geweigerd',async({browser})=>{
  const p=await nieuw(browser,maak(),'x');await p.goto('/?login=ok#k=vals&s=gestolen');await expect(p.locator('#toast')).toContainText('niet gelukt');expect(await p.evaluate(k=>localStorage.getItem(k+'ses'),KEY)).toBeNull()});

test('landkaart op desktop: menuknop rechtsboven, menu eronder, kaart ertussen vrij',async({browser})=>{
  const c=await browser.newContext({viewport:{width:1440,height:900},isMobile:false,hasTouch:false,serviceWorkers:'block'});await binnen(c,[{id:'inst',k:'inst',mod:{akker:1},u:1}]);const p=await c.newPage();
  await p.goto('/#land');await expect(p.locator('.leaflet-container')).toBeVisible();const knop=p.locator('.mt [data-a="menu"]');
  const k=await knop.boundingBox();expect(k.x+k.width).toBeCloseTo(1430,0);
  expect(await p.evaluate(y=>!!document.elementFromPoint(720,y).closest('#map'),k.y+k.height/2)).toBe(true);
  await knop.click();const m=await p.locator('.mt .mn').boundingBox();expect(m.x+m.width).toBeCloseTo(1430,0);expect(m.width).toBeLessThanOrEqual(320);expect(m.y).toBeGreaterThanOrEqual(k.y+k.height)});

const vlak=(id,x,y,b,h,extra)=>({id,k:'perc',t:id,ha:Math.round(b*h/100)/100,g:{type:'Polygon',coordinates:[[[0,0],[b,0],[b,h],[0,h],[0,0]].map(([i,j])=>[5.5+(x+i)/68500,52.1+(y+j)/111250])]},u:5,...extra});
const rvo=(c,f=[])=>c.route('https://api.pdok.nl/rvo/**',r=>r.fulfill({headers:{'access-control-allow-origin':'*'},json:{type:'FeatureCollection',features:f.map((v,i)=>({type:'Feature',id:i+1,geometry:v.g,properties:{gewas:'Grasland',jaar:2026}}))}}));
const kaart=async(b,l,f)=>{const p=await nieuw(b,null,null,[{id:'inst',k:'inst',mod:{akker:1},u:1},...l]);await rvo(p.context(),f);await p.goto('/#land');await expect(p.locator('.leaflet-container')).toBeVisible();await expect(p.locator('.leaflet-tooltip').first()).toBeVisible();await p.waitForTimeout(500);return p};
const tikOp=async(p,t)=>{await p.waitForTimeout(350);const b=await p.locator('.leaflet-tooltip',{hasText:t}).last().boundingBox();await p.mouse.click(b.x+b.width/2,b.y+b.height/2)};
const land=async p=>{const l=await lokaal(p);return l.filter(x=>x.k==='land'&&!x.del).map(x=>[x.t,l.filter(y=>y.ld===x.id&&!y.del).map(y=>y.id).sort().join()])};

test('percelen samenvoegen door ze aan te tikken, ook met een sloot ertussen en een ander gewas',async({browser})=>{
  const p=await kaart(browser,[vlak('Voor',0,0,200,200,{gew:'Snijmais'}),vlak('Achter',0,208,200,200,{gew:'Grasland'}),vlak('Zij',260,0,200,200)],[vlak('zelfde als Voor',0,0,200,200)]);
  await p.locator('.mt [data-a="menu"]').click();await p.locator('.mn').getByText('Percelen samenvoegen').click();
  await tikOp(p,'Voor');await expect(p.locator('#pn')).toContainText('Tik er nog een aan');await expect(p.locator('[data-a="svok"]')).toHaveCount(0);
  await tikOp(p,'Achter');await expect(p.locator('#pn')).toContainText('2 gekozen');if(process.env.PLAAT)await p.screenshot({path:process.env.PLAAT+'/kiezen.png'});
  await p.locator('[data-a="svok"]').click();await p.fill('#l-t','Grote kamp');await p.locator('#lf button.p').click();
  await expect(p.locator('#pn h2')).toHaveText('Grote kamp');expect(await land(p)).toEqual([['Grote kamp','Achter,Voor']]);if(process.env.PLAAT)await p.screenshot({path:process.env.PLAAT+'/klaar.png'});
  /* een bestaand land uitbreiden vanaf het paneel */
  await viaMeer(p,'sv');await tikOp(p,'Zij');await expect(p.locator('#pn')).toContainText('2 gekozen');await p.locator('[data-a="svok"]').click();
  await expect(p.locator('#l-t')).toHaveValue('Grote kamp');await p.locator('#lf button.p').click();await expect(p.locator('#dlg')).toBeHidden();expect(await land(p)).toEqual([['Grote kamp','Achter,Voor,Zij']]);
  await p.locator('[data-a="undo"]').click();expect(await land(p)).toEqual([['Grote kamp','Achter,Voor']]);expect(p.fout).toEqual([])});

test('twee landen samenvoegen laat er een over, en stoppen verandert niets',async({browser})=>{
  const p=await kaart(browser,[{id:'l1',k:'land',t:'Noord',u:5},{id:'l2',k:'land',t:'Zuid',u:5},vlak('a',0,208,100,200,{ld:'l1'}),vlak('b',100,208,100,200,{ld:'l1'}),vlak('c',0,0,100,200,{ld:'l2'}),vlak('d',100,0,100,200,{ld:'l2'})]);
  const open=async()=>{await p.locator('.mt [data-a="menu"]').click();await p.locator('.mn [data-a="sv"]').click()};
  await open();await tikOp(p,'Noord');await p.locator('#pn').getByText('Stop').click();await expect(p.locator('#pn')).toBeHidden();expect((await land(p)).length).toBe(2);
  await open();await tikOp(p,'Noord');await tikOp(p,'Zuid');await p.locator('[data-a="svok"]').click();await p.locator('#z-d').uncheck();await p.locator('#lf button.p').click();await expect(p.locator('#dlg')).toBeHidden();
  expect(await land(p)).toEqual([['Noord','a,b,c']]);expect((await lokaal(p)).find(x=>x.id==='d').ld).toBe('');expect(p.fout).toEqual([])});

test('een perceel dat nog niet van jou is wordt bij samenvoegen toegevoegd',async({browser})=>{
  const c=await browser.newContext({serviceWorkers:'block'});await binnen(c,[{id:'inst',k:'inst',mod:{akker:1},u:1},vlak('Voor',0,0,200,200)]);
  await rvo(c,[vlak('x',0,208,200,200)]);
  const p=await c.newPage();p.fout=fouten(p);const klaar=p.waitForResponse(/gewaspercelen/);await p.goto('/#land');await klaar;await p.waitForTimeout(500);
  const m=async()=>{const b=await p.locator('.leaflet-tooltip',{hasText:'Voor'}).last().boundingBox();return[b.x+b.width/2,b.y+b.height/2]};
  await tikOp(p,'Voor');await viaMeer(p,'sv');await p.waitForTimeout(350);
  const z=await p.evaluate(()=>+localStorage.getItem('boerderijhulp1k').split(',')[2].replace(']','')),[x,y]=await m();await p.mouse.click(x,y-208/(156543.03*Math.cos(52.1*Math.PI/180)/2**z));
  await expect(p.locator('#pn')).toContainText('2 gekozen');await p.locator('[data-a="svok"]').click();await p.locator('#lf button.p').click();await expect(p.locator('#dlg')).toBeHidden();
  const l=await land(p);expect(l.length).toBe(1);expect(l[0][1].split(',').length).toBe(2);expect(p.fout).toEqual([])});

/* zoals een veld met een rand erin en daarbinnen weer een perceel */
const inElkaar=()=>{const r=(x,y,b,h)=>vlak('',x,y,b,h).g.coordinates[0],q=(id,ha,gew,...c)=>({id,k:'perc',t:id,ha,gew,g:{type:'Polygon',coordinates:c},u:5});
  return[q('Buiten',12,'Snijmais',r(0,0,400,400),r(100,100,200,200)),q('Rand',3,'Grasland',r(100,100,200,200),r(150,150,100,100)),q('Midden',1,'Snijmais',r(150,150,100,100))]};
test('percelen die in elkaar liggen zitten aan elkaar vast en worden een land zonder gat',async({browser})=>{
  const p=await kaart(browser,inElkaar());const pl=async t=>p.locator('.leaflet-tooltip',{hasText:t}).last().boundingBox(),raak=(a,b)=>a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;
  if(process.env.PLAAT)await p.screenshot({path:process.env.PLAAT+'/inelkaar.png'});
  const[a,b,c]=[await pl('Buiten'),await pl('Rand'),await pl('Midden')];expect([raak(a,b),raak(a,c),raak(b,c)]).toEqual([false,false,false]);
  await tikOp(p,'Rand');await p.locator('[data-a="pmeer"]').click();await p.locator('#dlg [data-a="ldn"]').click();await p.locator('#z-Buiten').check();await p.locator('#z-Midden').check();await expect(p.locator('#l-s')).toContainText('16 ha in 3 percelen');
  await p.fill('#l-t','Heel veld');await p.locator('#lf button.p').click();await expect(p.locator('#dlg')).toBeHidden();expect(await land(p)).toEqual([['Heel veld','Buiten,Midden,Rand']]);
  await p.waitForTimeout(400);if(process.env.PLAAT)await p.screenshot({path:process.env.PLAAT+'/heel.png'});expect(p.fout).toEqual([])});

/* zonder account */
const bezoek=async(b,f,G)=>{const c=await b.newContext({serviceWorkers:'block'});await c.route('**/percelen/index.json',r=>r.fulfill({status:404}));if(G)await G.zet(c,'jan@test.nl');await rvo(c,f);await c.addInitScript(k=>{if(!localStorage.getItem(k+'k'))localStorage.setItem(k+'k','[52.1018,5.5015,16]')},KEY);
  const p=await c.newPage();p.fout=fouten(p);const klaar=p.waitForResponse(/gewaspercelen/);await p.goto('/#land');await klaar;await p.waitForTimeout(500);return p};
/* tik op een plek in meters vanaf de hoek van vlak(0,0) */
const tikM=async(p,x,y)=>{await p.waitForTimeout(350);const[la,lo,z]=await p.evaluate(k=>JSON.parse(localStorage.getItem(k+'k')),KEY),b=await p.locator('#map').boundingBox(),W=(o,a)=>[(o+180)/360*256*2**z,(1-Math.asinh(Math.tan(a*Math.PI/180))/Math.PI)/2*256*2**z],m=W(lo,la),q=W(5.5+x/68500,52.1+y/111250);await p.mouse.click(b.x+b.width/2+q[0]-m[0],b.y+b.height/2+q[1]-m[1])};
/* de werkkaart aan- of uitzetten, en samenvoegen of splitsen bij Meer info */
const wkk=async p=>{/* in de stand werkkaart is het de stopknop; anders via het overzicht in het menu */const b=p.locator('#pn [data-a="kies"]');if(await b.count())return b.click();if(await p.locator('#st [data-a="loon"]').count())await p.locator('#st [data-a="loon"]').click();else{await p.locator('.mt [data-a="menu"][data-m="m"]').click();await p.locator('.mn [data-a="loon"]').click()}await p.locator('main [data-a="kies"]').click()},viaMeer=async(p,a)=>{await p.locator('#pn [data-a="pmeer"]').click();await p.locator(`#dlg [data-a="${a}"]`).click()};
const foto=(p,n)=>process.env.PLAAT?p.screenshot({path:process.env.PLAAT+'/'+n+'.png'}):null;
const buren=[vlak('a',0,0,200,200),vlak('b',0,208,200,200)];

test('bezoeker: percelen optellen, tijd uitrekenen, samenvoegen, en niets blijft op het toestel',async({browser})=>{
  const p=await bezoek(browser,buren);await expect(p.locator('#pn')).toBeHidden();await foto(p,'g1');await wkk(p);
  await tikM(p,100,100);await expect(p.locator('#pn h2')).toHaveText('4 ha');await tikM(p,100,300);await expect(p.locator('#pn')).toContainText('2 stukken land');await expect(p.locator('#pn h2')).toHaveText('8 ha');
  await expect(p.locator('#pn input')).toHaveCount(0);expect((await p.locator('#pn').boundingBox()).height).toBeLessThan(140);await foto(p,'r1');
  await p.locator('[data-a="gsam"]').click();await expect(p.locator('.leaflet-tooltip')).toHaveCount(1);await expect(p.locator('.leaflet-tooltip')).toHaveText('Land 1, 8 ha');await expect(p.locator('[data-a="gsam"]')).toHaveCount(0);await foto(p,'g3');await p.locator('.mt [data-a="menu"]').click();await foto(p,'r2');await expect(p.locator('.mn button')).toHaveText(['Zoeken','Mijn plek',/Luchtfoto/,'Grondkaartuit','Inloggen met Google']);await p.locator('.mt [data-a="menu"]').click();
  /* na herladen staat de werkkaart er nog; stoppen maakt de kaart leeg en is terug te draaien */
  await p.reload();await expect(p.locator('#pn h2')).toHaveText('8 ha');await p.waitForTimeout(500);await wkk(p);await expect(p.locator('.leaflet-tooltip')).toHaveCount(0);await p.locator('[data-a="undo"]').click();await expect(p.locator('.leaflet-tooltip')).toHaveCount(1);
  await p.locator('.mt [data-a="menu"]').click();await p.locator('.mn [data-a="kad"]').click();await p.locator('.tb [data-a="kad"]').click();await expect(p.locator('.tb button')).toHaveText(['2026 definitief','Meten','Menu']);
  expect(await lokaal(p)).toEqual([]);
  await tikM(p,100,350);await foto(p,'i0');await p.locator('#pn [data-a="pmeer"]').click();await expect(p.locator('#dlg')).toContainText('8 ha in 2 percelen');await expect(p.locator('#dlg section').first()).toContainText('Grasland');await expect(p.locator('#dlg summary').first()).toContainText('Perceel 1');await expect(p.locator('#dlg')).not.toContainText('Werk');await p.locator('#dlg [data-a="ldx"]').click();await expect(p.locator('.leaflet-tooltip')).toHaveCount(2);
  await tikM(p,100,350);await viaMeer(p,'gweg');await expect(p.locator('.leaflet-tooltip')).toHaveCount(1);await wkk(p);await expect(p.locator('#pn h2')).toHaveText('4 ha');
  await tikM(p,100,100);await expect(p.locator('#pn h2')).toHaveText('Werkkaart maken');await expect(p.locator('.leaflet-tooltip')).toHaveCount(0);expect(p.fout).toEqual([])});


test('bezoeker: afstand en oppervlakte meten',async({browser})=>{
  const p=await bezoek(browser,[]);await p.locator('.mt [data-a="teken"]').click();await expect(p.locator('#pn')).toContainText('Tik het beginpunt aan');await tikM(p,0,0);await expect(p.locator('#pn')).toContainText('eindpunt');await tikM(p,100,0);await expect(p.locator('#pn h2')).toHaveText(/^(99|100|101) meter$/);await expect(p.locator('.leaflet-tooltip')).toHaveText(/^(99|100|101) meter$/);await foto(p,'m1');
  await tikM(p,100,100);await expect(p.locator('#pn h2')).toHaveText(/^(199|200|201) meter$/);await expect(p.locator('#pn')).toContainText('laatste stuk');await tikM(p,0,100);await p.locator('[data-a="dm"][data-m="o"]').click();await expect(p.locator('#pn h2')).toHaveText(/^(0,9[89]|1|1,0[12]) ha$/);await expect(p.locator('#pn')).toContainText('rondom');await foto(p,'g4');
  await p.locator('[data-a="dklaar"]').click();await expect(p.locator('#pn [data-a="deel"]')).toBeVisible();expect(p.fout).toEqual([])});

test('bezoeker: opdracht delen, en de loonwerker ziet hem zonder account',async({browser})=>{
  const p=await bezoek(browser,buren);await wkk(p);await tikM(p,100,100);await tikM(p,100,300);await expect(p.locator('#pn')).toContainText('2 stukken land');await p.locator('[data-a="gsam"]').click();await p.locator('[data-a="kverder"]').click();
  await expect(p.locator('#o-t')).toHaveText('Samen 8 ha');await p.selectOption('#o-s','Maaien');await p.fill('#o-van','Jansen');await p.fill('#o-n','Let op de sloot');await p.locator('#of button.p').click();
  await expect(p.locator('#o-img img').first()).toBeVisible({timeout:20000});await expect(p.locator('[data-a="ook"]')).toHaveCount(0);await foto(p,'g5');
  const u=await p.locator('#dlg a',{hasText:'Bekijk als loonwerker'}).getAttribute('href');expect(new URL(await p.locator('#dl-w').getAttribute('href')).searchParams.get('text')).toBe(u);expect(await lokaal(p)).toEqual([]);
  const G=maak(),c=await browser.newContext({serviceWorkers:'block'});await G.zet(c,'piet@test.nl');await rvo(c,buren);const q=await c.newPage();q.fout=fouten(q);await q.goto(u);await expect(q.locator('.leaflet-tooltip')).toHaveCount(1);
  await expect(q.locator('main h1')).toHaveText('Maaien');await expect(q.locator('main')).toContainText('Let op de sloot');await expect(q.locator('main section')).toContainText('8 ha');await expect(q.locator('#wt-u')).toBeHidden();await q.locator('#wt summary').click();await q.fill('#wt-u','4');await expect(q.locator('#wts')).toHaveText('± 2 uur');await foto(q,'g6');
  await expect(q.locator('[data-a="obew"]')).toHaveCount(0);await q.locator('[data-a="naark"]').click();await expect(q.locator('#n button')).toHaveText(['Begin','Kaart','Werkkaarten','Rekenhulp']);expect([...p.fout,...q.fout]).toEqual([])});

test('aangetikte percelen gaan na het inloggen mee, zonder dubbele',async({browser})=>{
  const G=maak(),p=await bezoek(browser,buren,G);const kies=async()=>{await wkk(p);await tikM(p,100,100);await tikM(p,100,300);await p.locator('[data-a="gsam"]').click();await p.locator('.mt [data-a="menu"]').click();await p.locator('.mn [data-a="login"]').click()};
  await kies();await p.fill('#on-n','Hoeve');await p.locator('#onf button.p').click();await expect(p.locator('#dlg h2')).toHaveText('Bewaren wat je al had?');await p.locator('[data-a="gbew"]').click();
  const l=()=>Object.values(online(Object.values(G.F)[0]));await expect.poll(()=>l().filter(x=>x.k==='perc').length).toBe(2);expect(l().filter(x=>x.k==='land').length).toBe(1);
  await inst(p);await p.locator('[data-a="uitlog"]').click();await expect(p.getByText('Je eigen bedrijf bewaren')).toBeVisible();
  await p.evaluate(k=>localStorage.setItem(k+'k','[52.1018,5.5015,16]'),KEY);const klaar=p.waitForResponse(/gewaspercelen/);await p.goto('/?x#land');await klaar;await p.waitForTimeout(500);
  await kies();await p.locator('[data-a="gbew"]').click();await expect(p.locator('#toast')).toContainText('had je al');expect((await lokaal(p)).filter(x=>x.k==='perc'&&!x.del).length).toBe(2);expect(p.fout).toEqual([])});

/* percelen toevoegen: aantikken, samenvoegen, namen, en alles in een keer bewaren */
const blok=[vlak('a',0,0,200,200),vlak('b',0,202,200,200),vlak('c',300,0,150,200),vlak('d',300,260,150,200)],straat=(c,f=()=>'Kersenlaan')=>c.route('https://api.pdok.nl/bzk/**',r=>r.fulfill({headers:{'access-control-allow-origin':'*'},json:{response:{docs:[{straatnaam:'N307',afstand:5},{straatnaam:f(new URL(r.request().url()).searchParams),afstand:90}]}}}));
const toe=async p=>{await p.locator('.mt [data-a="menu"][data-m="m"]').click();await p.locator('.mn [data-a="multi"]').click()};
test('percelen toevoegen: alles aantikken, voorstel samenvoegen, namen aanpassen en in een keer bewaren',async({browser})=>{
  const c=await browser.newContext({serviceWorkers:'block'});await c.route('**/percelen/index.json',r=>r.fulfill({status:404}));await binnen(c,[{id:'inst',k:'inst',mod:{akker:1},u:1}]);await rvo(c,blok);await straat(c);await c.addInitScript(k=>{if(!localStorage.getItem(k+'k'))localStorage.setItem(k+'k','[52.1021,5.5033,16]')},KEY);
  const p=await c.newPage();p.fout=fouten(p);const klaar=p.waitForResponse(/gewaspercelen/);await p.goto('/#land');await klaar;await p.waitForTimeout(500);const h=p.locator('#pn h2'),perc=async()=>(await lokaal(p)).filter(x=>x.k==='perc'&&!x.del);
  await toe(p);await expect(h).toHaveText('Percelen toevoegen');await expect(p.locator('.mt [data-a="teken"]')).toHaveCount(0);
  for(const[x,y]of[[100,100],[100,300],[375,100],[375,360]])await tikM(p,x,y);await expect(h).toHaveText('4 percelen, 14 ha');await expect(p.locator('#dlg')).toBeHidden();await expect(p.locator('#toast')).toBeHidden();await foto(p,'pt1');
  await tikM(p,375,360);await expect(h).toHaveText('3 percelen, 11 ha');await tikM(p,375,360);expect(await perc()).toEqual([]);
  await p.reload();await expect(h).toHaveText('4 percelen, 14 ha');await p.waitForTimeout(600);
  await p.locator('[data-a="mpv"]').click();await expect(h).toHaveText('2 percelen, 8 ha');await expect(p.locator('#pn')).toContainText('Grasland, vast aan elkaar');await p.waitForTimeout(400);await foto(p,'pt2');
  /* zelf een stuk erbij en er weer af */
  await tikM(p,375,100);await expect(h).toHaveText('3 percelen, 11 ha');await tikM(p,375,100);await expect(h).toHaveText('2 percelen, 8 ha');await p.locator('[data-a="mpja"]').click();
  const v=p.locator('#dlg .mpr input');await expect(v).toHaveCount(3);expect(await v.evaluateAll(a=>a.map(e=>e.value))).toEqual(['Kersenlaan 1','Kersenlaan 2','Kersenlaan 3']);await expect(p.locator('[data-a="mplos"]')).toHaveText('2 samengevoegd, losmaken');
  await v.nth(0).click();await p.keyboard.type('Huiskavel');await p.keyboard.press('Enter');await expect(v.nth(1)).toBeFocused();await foto(p,'pt3');
  /* terug naar de kaart verliest niets, en zelf samenvoegen kan vanaf de lijst */
  await p.locator('#dlg [data-a="dicht"]').click();await expect(h).toHaveText('4 percelen, 14 ha');await p.locator('[data-a="mpv"]').click();await expect(v).toHaveCount(3);expect(await v.evaluateAll(a=>a.map(e=>e.value))).toContain('Huiskavel');
  await p.locator('[data-a="mphand"]').click();await tikM(p,375,100);await tikM(p,375,360);await p.locator('[data-a="mpja"]').click();await expect(v).toHaveCount(2);expect(await perc()).toEqual([]);
  await p.locator('[data-a="mpok"]').click();await expect(p.locator('#toast')).toContainText('4 percelen bewaard');await expect(p.locator('#pn')).toBeHidden();expect((await land(p)).map(x=>x[0]).sort()).toEqual(['Huiskavel','Kersenlaan 2']);expect((await perc()).map(x=>x.t).sort()).toEqual(['Huiskavel A','Huiskavel B','Kersenlaan 2A','Kersenlaan 2B']);expect((await perc()).some(x=>'wg'in x||'nm'in x)).toBe(false);await p.waitForTimeout(400);await foto(p,'pt4');
  /* namen later in een lijst wijzigen; ongedaan maken draait alles terug */
  await p.locator('.mt [data-a="menu"][data-m="m"]').click();await p.locator('.mn [data-a="lijst"]').click();await p.locator('#dlg [data-a="nm"]').click();await p.locator('#dlg .mpr input').nth(1).fill('Achterste');await p.locator('[data-a="nmok"]').click();expect((await land(p)).map(x=>x[0]).sort()).toEqual(['Achterste','Huiskavel']);expect(p.fout).toEqual([])});

test('percelen toevoegen: stoppen bewaart niets en is terug te draaien, eigen land doet mee in een voorstel',async({browser})=>{
  const c=await browser.newContext({serviceWorkers:'block'});await c.route('**/percelen/index.json',r=>r.fulfill({status:404}));await binnen(c,[{id:'inst',k:'inst',mod:{akker:1},u:1},{...blok[0],id:'oud',t:'Voorste kamp',gew:'Grasland',src:1}]);await rvo(c,blok);await c.route('https://api.pdok.nl/bzk/**',r=>r.abort());
  const p=await c.newPage();p.fout=fouten(p);const klaar=p.waitForResponse(/gewaspercelen/);await p.goto('/#land');await klaar;await p.waitForTimeout(600);const h=p.locator('#pn h2');
  await toe(p);await tikM(p,100,300);await expect(h).toHaveText('1 perceel, 4 ha');await tikM(p,100,100);await expect(p.locator('#toast')).toContainText('heb je al');await expect(h).toHaveText('1 perceel, 4 ha');
  await p.locator('#pn [data-a="mpx"]').click();await expect(p.locator('#pn')).toBeHidden();await p.locator('#toast [data-a="mpt"]').click();await expect(h).toHaveText('1 perceel, 4 ha');
  await p.locator('[data-a="mpv"]').click();await expect(h).toHaveText('2 percelen, 8 ha');await p.locator('[data-a="mpnee"]').click();await expect(p.locator('#dlg .mpr input')).toHaveValue('Perceel 1');await p.locator('#dlg [data-a="mpok"]').click();expect(await land(p)).toEqual([]);
  await p.locator('[data-a="undo"]').click();await toe(p);await tikM(p,100,300);await p.locator('[data-a="mpv"]').click();await p.locator('[data-a="mpja"]').click();await expect(p.locator('#dlg .mpr input')).toHaveValue('Voorste kamp');await p.locator('#dlg [data-a="mpok"]').click();
  expect((await land(p)).map(x=>x[0])).toEqual(['Voorste kamp']);expect((await lokaal(p)).find(x=>x.id==='oud').t).toBe('Voorste kamp');expect(p.fout).toEqual([])});

test('percelen toevoegen zonder account: pas bij bewaren inloggen, en daarna staat alles er',async({browser})=>{
  const G=maak(),p=await bezoek(browser,buren,G);await straat(p.context());await toe(p);await tikM(p,100,100);await tikM(p,100,300);await p.locator('[data-a="mpv"]').click();await p.locator('#dlg .mpr input').first().fill('Achter huis');
  await expect(p.locator('[data-a="mpok"]')).toHaveText('Inloggen en bewaren');await p.locator('[data-a="mpok"]').click();await p.fill('#on-n','Hoeve');await p.locator('#onf button.p').click();await expect(p.locator('#dlg')).toBeHidden();
  const l=()=>Object.values(online(Object.values(G.F)[0])).filter(x=>x.k==='perc').map(x=>x.t).sort();await expect.poll(l).toEqual(['Achter huis','Kersenlaan 2']);expect(await p.evaluate(k=>sessionStorage.getItem(k+'mp'),KEY)).toBeNull();
  expect(p.fout).toEqual([])});

test('percelen wijzigen en verwijderen: direct bij het perceel, en meerdere tegelijk in een lijst',async({browser})=>{
  const p=await kaart(browser,[{id:'l1',k:'land',t:'Noord',u:5},vlak('a',0,208,100,200,{ld:'l1'}),vlak('b',100,208,100,200,{ld:'l1'}),vlak('Zuid',0,0,100,200),vlak('Wei',150,0,100,200),vlak('Ver',300,0,100,200),{id:'sch',k:'groep',t:'Schapen',n:9,w:'Wei',wt:'Wei',d:'2026-12-30',log:[],u:5}]),over=async()=>(await lokaal(p)).filter(x=>x.k==='perc'&&!x.del).map(x=>x.t).sort().join(),h=p.locator('#dlg');
  /* een perceel: aantikken, Wijzigen, Verwijderen */
  await tikOp(p,'Zuid');await foto(p,'pw1');await p.locator('#pn').getByText('Wijzigen').click();await expect(p.locator('#f-t')).toHaveValue('Zuid');await h.getByText('Verwijderen').click();expect(await over()).toBe('Ver,Wei,a,b');await p.locator('[data-a="undo"]').click();expect(await over()).toBe('Ver,Wei,Zuid,a,b');
  /* waar dieren lopen kan niet weg */
  await tikOp(p,'Wei');await p.locator('#pn').getByText('Wijzigen').click();await h.getByText('Verwijderen').click();await expect(p.locator('#fe')).toContainText('lopen nog dieren');await h.getByText('Annuleren').click();
  /* samengevoegd land gaat in zijn geheel weg */
  await tikOp(p,'Noord');await p.locator('#pn').getByText('Wijzigen').click();await foto(p,'pw2');await h.locator('[data-a="ldweg"]').click();expect(await over()).toBe('Ver,Wei,Zuid');expect(await land(p)).toEqual([]);await p.locator('[data-a="undo"]').click();expect((await land(p)).length).toBe(1);
  /* de lijst */
  await p.locator('.mt [data-a="menu"][data-m="m"]').click();await p.locator('.mn [data-a="lijst"]').click();await foto(p,'pw3');await h.locator('[data-a="nm"]').click();const weg=n=>h.locator('.mpr',{has:p.locator(`[data-nm="${n}"]`)}).locator('button');
  await weg('l1').click();await weg('Ver').click();await weg('Zuid').click();await expect(h.locator('[data-a="nmok"]')).toHaveText('Opslaan en 3 verwijderen');await weg('Zuid').click();await expect(weg('Zuid')).toHaveText('Verwijderen');await weg('Wei').click();await expect(h.getByText('lopen nog dieren')).toBeVisible();await expect(weg('Wei')).toHaveText('Verwijderen');
  await h.locator('[data-nm="Zuid"]').fill('Achter');await foto(p,'pw4');await h.locator('[data-a="nmok"]').click();await expect(p.locator('#toast')).toContainText('2 verwijderd, 1 naam gewijzigd');expect(await over()).toBe('Achter,Wei');await p.locator('[data-a="undo"]').click();expect(await over()).toBe('Ver,Wei,Zuid,a,b');expect(p.fout).toEqual([])});

test('samenvoegen met maar een deel van een perceel: lijn trekken, en alleen dat deel gaat mee',async({browser})=>{
  const p=await kaart(browser,[vlak('Voor',0,0,200,100),vlak('Achter',0,104,200,200)]),h=p.locator('#pn h2'),perc=async()=>(await lokaal(p)).filter(x=>x.k==='perc'&&!x.del).map(x=>x.t+' '+x.ha).sort(),deel=p.locator('#pn [data-a="svdeel"]');
  await p.locator('.mt [data-a="menu"]').click();await p.locator('.mn [data-a="sv"]').click();await tikOp(p,'Voor');await foto(p,'dl1');await deel.click();await expect(h).toHaveText('Van welk perceel wil je een deel?');
  /* stoppen met de lijn laat de keuze staan */
  await tikOp(p,'Achter');await p.locator('#pn [data-a="spx"]').click();await expect(p.locator('#pn')).toContainText('1 gekozen');
  await deel.click();await tikOp(p,'Achter');await p.waitForTimeout(400);await tikM(p,-10,154);await tikM(p,210,154);await expect(h).toHaveText('3 + 1 ha');await foto(p,'dl2');await p.locator('#pn [data-a="spok"]').click();
  /* het deel dat eraan vastzit staat aan */
  await expect(p.locator('#pn b')).toHaveText('2 gekozen, 3 ha');await p.waitForTimeout(300);await foto(p,'dl3');await p.locator('[data-a="svok"]').click();await p.locator('#lf button.p').click();await expect(p.locator('#dlg')).toBeHidden();
  expect(await perc()).toEqual(['Achter A 3','Achter B 1','Voor 2']);const l=await lokaal(p),L=l.find(x=>x.k==='land'&&!x.del);expect(l.filter(x=>x.ld===L.id).map(x=>x.t).sort()).toEqual(['Achter B','Voor']);expect(p.fout).toEqual([])});

test('percelen toevoegen: een deel van een perceel samenvoegen voor het bewaren',async({browser})=>{
  const G=maak(),p=await bezoek(browser,buren,G),h=p.locator('#pn h2');await straat(p.context());await toe(p);await tikM(p,100,100);await p.locator('[data-a="mpv"]').click();await p.locator('#dlg [data-a="dicht"]').click();await tikM(p,100,300);await p.locator('[data-a="mpv"]').click();
  /* geen voorstel, want 8 meter ertussen: zelf kiezen, met de helft van het tweede perceel */
  await p.locator('[data-a="mphand"]').click();await tikM(p,100,100);await p.locator('#pn [data-a="svdeel"]').click();await tikM(p,100,300);await p.waitForTimeout(400);await tikM(p,-10,258);await tikM(p,210,258);await expect(h).toHaveText('3 + 1 ha');await p.locator('#pn [data-a="spok"]').click();
  await expect(h).toHaveText('2 percelen, 5 ha');await p.locator('[data-a="mpja"]').click();await expect(p.locator('#dlg .mpr')).toHaveCount(2);await foto(p,'dl4');
  await p.locator('[data-a="mpok"]').click();await p.fill('#on-n','Hoeve');await p.locator('#onf button.p').click();await expect(p.locator('#dlg')).toBeHidden();
  const l=()=>Object.values(online(Object.values(G.F)[0]));await expect.poll(()=>l().filter(x=>x.k==='perc').map(x=>x.ha).sort()).toEqual([1,3,4]);expect(l().filter(x=>x.ld).map(x=>x.ha).sort()).toEqual([1,4]);
  expect(p.fout).toEqual([])});

test('samenvoegen: stoppen met een deel van land dat nog niet van jou is voegt niets toe',async({browser})=>{
  const c=await browser.newContext({serviceWorkers:'block'});await c.route('**/percelen/index.json',r=>r.fulfill({status:404}));await binnen(c,[{id:'inst',k:'inst',mod:{akker:1},u:1},vlak('Voor',0,0,200,200)]);await rvo(c,[vlak('x',0,208,200,200)]);
  const p=await c.newPage();p.fout=fouten(p);const klaar=p.waitForResponse(/gewaspercelen/);await p.goto('/#land');await klaar;await p.waitForTimeout(500);await p.locator('.mt [data-a="menu"][data-m="m"]').click();await p.locator('.mn [data-a="sv"]').click();await tikM(p,100,100);
  await p.locator('#pn [data-a="svdeel"]').click();await tikM(p,100,240);await expect(p.locator('#pn h2')).toContainText('splitsen');await p.locator('#pn [data-a="spx"]').click();await expect(p.locator('#pn')).toContainText('1 gekozen');
  expect((await lokaal(p)).filter(x=>x.k==='perc'&&!x.del).length).toBe(1);expect(p.fout).toEqual([])});

test('vroeger loonwerk: uit beeld, maar bewaard, ook in een reservekopie',async({browser})=>{
  const lw={id:'lw-1',k:'lw',van:'Jansen',s:'Maaien',d:'2026-12-30',eh:'m³',ha:4,u:2},p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1,loon:1},u:1},lw]);
  await expect(p.locator('#n button')).toHaveText(['Vandaag','Dieren','Land','Voer','Meer']);await expect(p.locator('main')).not.toContainText('Jansen');await p.evaluate(()=>{location.hash='werk'});await expect(p.locator('#n [data-t="vandaag"]')).toHaveAttribute('aria-current','page');
  await inst(p);await expect(p.locator('#sf .md input')).toHaveCount(2);const d=p.waitForEvent('download');await p.locator('#dlg [data-a="exp"]').click();const f=await(await d).path();expect(require('fs').readFileSync(f,'utf8')).toContain('lw-1');
  await p.locator('#sf button.p').click();expect((await lokaal(p)).find(x=>x.id==='lw-1')).toMatchObject({van:'Jansen'});expect((await lokaal(p)).find(x=>x.id==='lw-1').del).toBeFalsy();
  const q=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{loon:1},u:1}]);await q.setInputFiles('#imp',{name:'kopie.json',mimeType:'application/json',buffer:require('fs').readFileSync(f)});await expect.poll(async()=>(await lokaal(q)).some(x=>x.id==='lw-1')).toBe(true);
  /* wie alleen loonwerk had, krijgt de kaart */
  const o=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{loon:1},u:1},lw]);await expect(o.locator('.leaflet-container')).toBeVisible();await o.locator('.mt [data-a="menu"]').click();await expect(o.locator('[data-a="instk"]')).toBeVisible();expect([...p.fout,...q.fout,...o.fout]).toEqual([])});

test('oude gegevens zonder account blijven staan tot je inlogt',async({browser})=>{
  const G=maak(),p=await nieuw(browser,G,'jan@test.nl',[{id:'inst',k:'inst',mod:{vee:1},u:1},koe(12)]);
  await p.goto('/?x#land');await expect(p.getByText('Je gegevens staan nog op dit toestel')).toBeVisible();await foto(p,'g7');
  const d=p.waitForEvent('download');await p.locator('[data-a="exp"]').click();expect(require('fs').readFileSync(await(await d).path(),'utf8')).toContain('koe-12');
  await p.locator('#n [data-t="land"]').click();await expect(p.locator('.leaflet-container')).toBeVisible();expect((await lokaal(p)).some(x=>x.nr==='12')).toBe(true);expect(p.fout).toEqual([])});

test('inlog verloopt terwijl een formulier openstaat: invoer gaat niet verloren',async({browser})=>{
  const p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1},koe(12)]);await p.locator('#n [data-t="vee"]').click();await p.locator('main [data-a="veem"]').click();await p.locator('#dlg [data-a="new"][data-k="koe"]').click();await p.fill('#f-nr','88');
  await p.evaluate(k=>localStorage.removeItem(k+'ses'),KEY);await p.locator('#ff button.p').click();await expect(p.getByText('Je bent uitgelogd')).toBeVisible();await expect(p.locator('main')).toContainText('wijziging');
  expect((await lokaal(p)).some(x=>x.nr==='88')).toBe(true);expect(await p.evaluate(k=>Object.keys(JSON.parse(localStorage.getItem(k+'s')).uit).length,KEY)).toBeGreaterThan(0)});

/* installeren: de browser meldt zelf dat het kan, dat bootsen we na */
const kanInst=(p,uitkomst)=>p.evaluate(u=>{const e=new Event('beforeinstallprompt',{cancelable:true});e.prompt=()=>{window.gevraagd=1};e.userChoice=Promise.resolve({outcome:u});dispatchEvent(e)},uitkomst);
const past=p=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);

test('installatiebalk: wegklikken zegt waar het later kan, en daar staat het ook',async({browser})=>{
  const p=await nieuw(browser);await expect(p.locator('#in')).toBeHidden();await kanInst(p,'accepted');await expect(p.locator('#in')).toBeVisible();expect(await past(p)).toBe(true);await foto(p,'i1');
  await p.locator('#in [data-a="pwaweg"]').click();await expect(p.locator('#in')).toBeHidden();await expect(p.locator('#toast')).toContainText('onderaan bij Begin, of na inloggen bij Instellingen');await foto(p,'i2');
  await expect(p.locator('main .pwa [data-a="pwain"]')).toBeVisible();
  /* de melding brengt je naar de plek zelf */
  await p.locator('#toast [data-a="pwawijs"]').click();await expect(p.locator('main .pwa.wijs')).toBeInViewport();await expect(p.locator('main .pwa [data-a="pwain"]')).toBeInViewport();await foto(p,'i6');
  await p.reload();await kanInst(p,'accepted');await expect(p.locator('main .pwa [data-a="pwain"]')).toBeVisible();await expect(p.locator('#in')).toBeHidden();
  await p.locator('main .pwa [data-a="pwain"]').click();expect(await p.evaluate(()=>window.gevraagd)).toBe(1);await expect(p.locator('main .pwa')).toBeHidden();expect(p.fout).toEqual([])});

test('installatiebalk: ingelogd en alleen de kaart noemen de goede plek, ook na annuleren',async({browser})=>{
  const p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1}]);await kanInst(p,'dismissed');await p.locator('#in [data-a="pwain"]').click();
  await expect(p.locator('#toast')).toContainText('bij Meer, onder Instellingen');await expect(p.locator('#in')).toBeHidden();await inst(p);await expect(p.locator('#dlg .pwa')).toContainText('menu van je browser');
  const q=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{},u:1}]);await q.goto('/?x#land');await expect(q.locator('.leaflet-container')).toBeVisible();
  /* de kaart zelf blijft vrij */
  await kanInst(q,'accepted');await expect(q.locator('#in')).toBeHidden();await foto(q,'i3');await q.evaluate(()=>{location.hash='rekenen'});await expect(q.locator('#in')).toBeVisible();
  await q.locator('#in [data-a="pwaweg"]').click();await expect(q.locator('#toast')).toContainText('in het menu op de kaart');await q.evaluate(()=>{location.hash='land'});
  await q.locator('.mt [data-a="menu"]').click();await q.locator('[data-a="instk"]').click();await expect(q.locator('#dlg .pwa [data-a="pwain"]')).toBeVisible();expect([...p.fout,...q.fout]).toEqual([])});

test('installatiebalk op iPhone geeft uitleg, en blijft weg bij een opdracht',async({browser})=>{
  const c=await browser.newContext({serviceWorkers:'block',viewport:{width:375,height:667},userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1'}),p=await c.newPage();p.fout=fouten(p);
  await p.goto('/');await expect(p.locator('#in')).toContainText('Zet op beginscherm');await expect(p.locator('#in [data-a="pwain"]')).toHaveCount(0);expect(await past(p)).toBe(true);await foto(p,'i4');
  await p.evaluate(()=>window.pwa.balk(''));await expect(p.locator('#in')).toBeHidden();expect(p.fout).toEqual([])});

test('installatiebalk: ingelogd wijst hij de knop Instellingen aan, en na twee weken is hij terug',async({browser})=>{
  const p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1},koe(12)]);await kanInst(p,'accepted');await p.locator('#in [data-a="pwaweg"]').click();await expect(p.locator('#n [data-t="meer"].wijs')).toBeVisible();await foto(p,'i7');
  await p.locator('#toast [data-a="pwawijs"]').click();await expect(p.locator('#dlg .pwa.wijs [data-a="pwain"]')).toBeInViewport();await foto(p,'i8');await p.locator('#dlg [data-a="dicht"]').first().click();
  const terug=async d=>{await p.evaluate(d=>localStorage.setItem('boerderijapp-installeren',Date.now()-d*864e5),d);await p.reload();await kanInst(p,'accepted')};
  await terug(13);await expect(p.locator('#in')).toBeHidden();await terug(15);await expect(p.locator('#in')).toBeVisible();
  await p.locator('#n [data-t="vee"]').click();await p.locator('#in [data-a="pwaweg"]').click();await expect(p.locator('#n [data-t="meer"].wijs')).toBeVisible();expect(p.fout).toEqual([])});

test('installatiebalk op Android zonder melding van de browser: uitleg, maar niet als de app er al op staat',async({browser})=>{
  const A=async er=>{const c=await browser.newContext({serviceWorkers:'block',userAgent:'Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Mobile Safari/537.36'});await c.addInitScript(er=>{navigator.getInstalledRelatedApps=async()=>{window.nagekeken=1;return er}},er);const p=await c.newPage();p.fout=fouten(p);await p.goto('/');await p.waitForFunction(()=>window.nagekeken);return p};
  const[p,q]=await Promise.all([A([]),A([{platform:'webapp'}])]);await expect(p.locator('#in')).toContainText('menu van je browser');expect(await past(p)).toBe(true);await foto(p,'i9');
  await expect(q.locator('#in')).toBeHidden();await expect(q.locator('main .pwa')).toBeHidden();expect([...p.fout,...q.fout]).toEqual([])});

test('installatiebalk op de computer',async({browser})=>{
  const c=await browser.newContext({viewport:{width:1280,height:800},isMobile:false,hasTouch:false,serviceWorkers:'block'}),p=await c.newPage();await p.goto('/');await kanInst(p,'accepted');await expect(p.locator('#in')).toContainText('Installeer de app');await foto(p,'i5')});

test('bezoeker: samengevoegd land delen, en de ontvanger ziet het zonder account',async({browser})=>{
  const p=await bezoek(browser,buren);await wkk(p);await tikM(p,100,100);await tikM(p,100,300);await p.locator('[data-a="gsam"]').click();await foto(p,'d1');await p.locator('#pn [data-a="deel"]').click();
  await expect(p.locator('#dlg h2')).toHaveText('Land 1');await expect(p.locator('#o-img img').first()).toBeVisible({timeout:20000});await expect(p.locator('#dlg a[data-a="pdeel"]')).toBeVisible();await p.fill('#dlg [data-on]','Graag <voor> vrijdag');await p.waitForTimeout(3500);await foto(p,'d2');
  const t=new URL(await p.locator('#dlg a',{hasText:'WhatsApp'}).getAttribute('href')).searchParams.get('text');expect(t).toMatch(/^http\S+$/);expect(await lokaal(p)).toEqual([]);
  const u=t;expect(u.length).toBeLessThan(110);expect(u).toMatch(/#k=[\w-]*\w$/);const q=await nieuw(browser);await rvo(q.context(),buren);await q.goto(u);await q.reload();await expect(q.locator('main h1')).toHaveText('8 ha');await expect(q.locator('main')).toContainText('Graag <voor> vrijdag');await expect(q.locator('.leaflet-tooltip')).toHaveText('Land 1, 8 ha');await expect(q.locator('[data-a="obew"]')).toHaveCount(0);
  await q.locator('[data-a="osel"]').click();await expect(q.locator('#pn')).toContainText('Route');await expect(q.locator('#pn [data-a="oaf"]')).toHaveText('Klaar');await foto(q,'d3');await q.locator('[data-a="naark"]').click();await expect(q.locator('#pn')).toBeHidden();expect([...p.fout,...q.fout]).toEqual([])});

test('met account: een eigen land delen vanuit het perceel',async({browser})=>{
  const p=await kaart(browser,[{id:'l1',k:'land',t:'Noord',u:5},vlak('a',0,0,100,200,{ld:'l1'}),vlak('b',100,0,100,200,{ld:'l1',gew:'Snijmais'}),{id:'w1',k:'werk',pid:'a',s:'Maaien',d:'2026-05-01',u:5}]);await tikOp(p,'Noord');await p.locator('[data-a="pmeer"]').click();
  await expect(p.locator('#dlg')).toContainText('4 ha in 2 percelen');await expect(p.locator('#dlg')).toContainText('Snijmais');await expect(p.locator('#dlg')).toContainText('Maaien · alleen a');await expect(p.locator('#dlg')).toContainText('Omtrek samen');await foto(p,'i1');await p.locator('#dlg [data-a="deel"]').click();
  await expect(p.locator('#dlg h2')).toHaveText('Noord');expect(decodeURIComponent(await p.locator('#dlg a',{hasText:'WhatsApp'}).getAttribute('href'))).toMatch(/text=http\S+#k=\S+$/);expect(p.fout).toEqual([])});

/* een handeling van de app starten zonder door de schermen te lopen */
const knop=(p,a)=>p.evaluate(a=>{const b=document.createElement('button');b.dataset.a=a;document.querySelector('main').append(b);b.click();b.remove()},a);
test('delen: opmerking per land, eigen notitie weg te halen, getekend land gaat met zijn grens mee',async({browser})=>{
  const p=await kaart(browser,[{id:'l1',k:'land',t:'Noord',n:'Drassig bij de sloot',u:5},vlak('a',0,0,100,200,{ld:'l1',src:'rvo',gj:2026}),vlak('b',100,0,100,200,{ld:'l1',src:'rvo',gj:2026}),vlak('Zuid',0,300,150,200),vlak('Oost',400,0,100,100,{n:'Pacht loopt af'})]);
  await knop(p,'deel');const v=t=>p.locator('#dlg label',{hasText:t}).locator('input');
  await expect(v('Noord')).toHaveValue('Drassig bij de sloot');await expect(v('Oost')).toHaveValue('Pacht loopt af');await expect(p.locator('#dlg')).toContainText('Je eigen notitie staat al ingevuld');
  await v('Oost').fill('');await v('Zuid').fill('Hek links, <b>dicht</b> houden');await v('Opmerking bij alles').fill('Graag bellen');await p.waitForTimeout(2500);await foto(p,'o1');
  const t=new URL(await p.locator('#dl-w').getAttribute('href')).searchParams.get('text');expect(t).toMatch(/^http\S+$/);
  await expect.poll(async()=>Object.fromEntries((await lokaal(p)).map(x=>[x.id,x.n]))).toMatchObject({l1:'Drassig bij de sloot',Zuid:'Hek links, <b>dicht</b> houden',Oost:'Pacht loopt af'});
  const q=await nieuw(browser);await rvo(q.context(),[vlak('a',0,0,100,200),vlak('b',100,0,100,200)]);await q.goto(/http\S+#k=\S+/.exec(t)[0]);await expect(q.locator('.leaflet-tooltip')).toHaveCount(3);
  await expect(q.locator('main section')).toContainText('Hek links, <b>dicht</b> houden');await expect(q.locator('main')).toContainText('Drassig bij de sloot');await expect(q.locator('main')).toContainText('Graag bellen');await expect(q.locator('main')).not.toContainText('Pacht');await expect(q.locator('main')).not.toContainText(/(van|bij) RVO/);await foto(q,'o2');
  expect([...p.fout,...q.fout]).toEqual([])});

test('opdracht: opmerking per land staat in formulier, bericht en geopende link',async({browser})=>{
  const p=await kaart(browser,[vlak('Noord',0,0,200,200,{n:'Let op de put'}),vlak('Zuid',0,300,200,200)]);await knop(p,'onew');await p.locator('[data-kp="Noord"]').check();
  await expect(p.locator('[data-kn="Noord"]')).toHaveValue('Let op de put');await expect(p.locator('[data-kn="Noord"]')).toBeVisible();await expect(p.locator('[data-kn="Zuid"]')).toBeHidden();
  await p.locator('[data-kp="Zuid"]').check();await p.fill('[data-kn="Zuid"]','Achterom rijden');await p.selectOption('#o-s','Maaien');await foto(p,'o3');await p.locator('#of button.p').click();
  await expect(p.locator('#dl-w')).toBeVisible({timeout:20000});const u=await p.locator('#dlg a',{hasText:'Bekijk als loonwerker'}).getAttribute('href');await foto(p,'o4');
  const q=await nieuw(browser);await q.goto(u);await expect(q.locator('main section')).toContainText('Let op de put');await expect(q.locator('main section')).toContainText('Achterom rijden');expect([...p.fout,...q.fout]).toEqual([])});

test('korte link: zonder internet opnieuw proberen, en onzin geeft geen fout',async({browser})=>{
  const p=await bezoek(browser,buren);await tikM(p,100,100);await wkk(p);await p.locator('#pn [data-a="deel"]').click();const u=/http\S+#k=\S+/.exec(new URL(await p.locator('#dl-w').getAttribute('href')).searchParams.get('text'))[0];
  const q=await nieuw(browser);let uit=true;await q.context().route('https://api.pdok.nl/rvo/**',r=>uit?r.abort():r.fallback());await q.goto(u);await expect(q.locator('main')).toContainText('De grenzen ophalen lukt niet');await expect(q.locator('main h1')).toHaveText('4 ha');await expect(q.locator('main a',{hasText:'Route'})).toBeVisible();
  uit=false;await q.context().unroute('https://api.pdok.nl/rvo/**');await rvo(q.context(),buren);await q.locator('[data-a="vorm"]').click();await expect(q.locator('.leaflet-tooltip')).toHaveCount(1);await expect(q.locator('main')).not.toContainText('lukt niet');
  /* daarna is internet niet meer nodig */
  await q.context().unroute('https://api.pdok.nl/rvo/**');await q.context().route('https://api.pdok.nl/rvo/**',r=>r.abort());await q.reload();await expect(q.locator('.leaflet-tooltip')).toHaveCount(1);
  await q.goto('/#k=AAAA_x');await q.reload();await expect(q.locator('h1').first()).toBeVisible();expect([...p.fout,...q.fout]).toEqual([])});

/* zo'n link is al verstuurd, dus die moet altijd blijven werken */
test('oude lange link van een opdracht blijft werken',async({browser})=>{
  const q=await nieuw(browser);await q.goto('/#o=eyJ2IjoxLCJiIjoiSmFuc2VuIiwicyI6Ik1hYWllbiIsImUiOiIiLCJkIjoiIiwibiI6Ik91ZGUgb3BtZXJraW5nIiwiZiI6MCwicCI6W1siVm9vcnN0ZSIsNCwwLFsiX3h-fEhfZnFgQD9nUWdKPz9mUWZKPyJdLDBdXX0');await expect(q.locator('main h1')).toHaveText('Maaien');await expect(q.locator('main')).toContainText('Voor Jansen');await expect(q.locator('main')).toContainText('Oude opmerking');await expect(q.locator('.leaflet-tooltip')).toHaveCount(1);await expect(q.locator('main section')).toContainText('4 ha');expect(q.fout).toEqual([])});

test('delen: smalle rand als verwijzing, getekend land met een gat houdt het gat',async({browser})=>{
  const r=(x,y,b,h)=>vlak('',x,y,b,h).g.coordinates[0],q=(id,ha,e,...c)=>({id,k:'perc',t:id,ha,g:{type:'Polygon',coordinates:c},u:5,...e}),rand=q('Rand',.6,{src:'x',gj:2026},r(0,0,400,400),r(3.7,3.7,392.6,392.6)),gat=q('Gat',3,{},r(600,0,200,200),r(650,50,100,100));
  for(const[z,max]of[[rand,75],[gat,130]]){const p=await kaart(browser,[z]);await tikOp(p,z.t);await p.locator('#pn [data-a="pmeer"]').click();await p.locator('#dlg [data-a="deel"]').click();const u=/http\S+#k=\S+/.exec(new URL(await p.locator('#dl-w').getAttribute('href')).searchParams.get('text'))[0];expect(u.length).toBeLessThan(max);
    const o=await nieuw(browser);await rvo(o.context(),[rand,q('Midden',15,{},r(3.7,3.7,392.6,392.6))]);await o.goto(u);await expect(o.locator('.leaflet-tooltip')).toHaveCount(1);/* tikken in het gat kiest niets, tikken op de rand wel */await o.waitForTimeout(600);const m=await o.locator('#map').boundingBox();await o.mouse.click(m.x+m.width/2,m.y+m.height/2);await o.waitForTimeout(400);await expect(o.locator('#pn')).toBeHidden();await tikOp(o,z.t);await expect(o.locator('#pn')).toContainText(z.t);await expect(o.locator('main')).not.toContainText(/(van|bij) RVO/);expect([...p.fout,...o.fout]).toEqual([])}});

/* telefoon die bestanden kan delen: onthoudt wat er gedeeld is */
const metDelen=p=>p.addInitScript(()=>{navigator.canShare=()=>true;navigator.share=async d=>{window.gedeeld={n:d.files?.length||0,naam:d.files?.[0]?.name,groot:d.files?.[0]?.size,t:d.text}}});
test('delen op de telefoon: een knop, plaatje gaat altijd mee, ook bij een opdracht',async({browser})=>{
  const p=await kaart(browser,[vlak('Noord',0,0,200,200,{n:'Let op de put'}),vlak('Zuid',0,300,200,200)]);await metDelen(p);await p.reload();await expect(p.locator('.leaflet-tooltip')).toHaveCount(2);const k=p.locator('#dlg button[data-a="pdeel"]');
  await knop(p,'deel');await expect(p.locator('#dl-k button')).toBeDisabled();await expect(k).toBeVisible({timeout:20000});await p.locator('#dlg label',{hasText:'Zuid'}).locator('input').fill('Hek links');await expect(p.locator('#dl-k button')).toBeDisabled();await expect(k).toBeVisible({timeout:20000});await expect(p.locator('#dlg')).not.toContainText('Met plaatje');await foto(p,'s1');await k.click();
  let g=await p.evaluate(()=>gedeeld);expect(g.n).toBe(1);expect(g.groot).toBeGreaterThan(5000);expect(g.t).toMatch(/^http\S+#k=\S+$/);await p.locator('#dlg [data-a="dicht"]').first().click();
  await knop(p,'onew');await p.locator('[data-kp="Noord"]').check();await p.selectOption('#o-s','Maaien');await p.locator('#of button.p').click();await expect(k).toBeVisible({timeout:20000});await k.click();g=await p.evaluate(()=>gedeeld);expect(g.n).toBe(1);expect(g.naam).toContain('werkkaart');expect(g.t).toMatch(/^http\S+#k=\S+$/);expect(p.fout).toEqual([])});

test('delen: ook met veel land gaat bij het plaatje alleen de link mee',async({browser})=>{
  const p=await kaart(browser,Array.from({length:16},(_,i)=>vlak('Kavel '+i,(i%4)*210,Math.floor(i/4)*210,200,200,{n:'Opmerking nummer '+i+' '+'met wat meer uitleg erbij '.repeat(i%3+1)})));await metDelen(p);await p.reload();await expect(p.locator('.leaflet-tooltip')).toHaveCount(16);
  await knop(p,'deel');const k=p.locator('#dlg button[data-a="pdeel"]');await expect(k).toBeVisible({timeout:20000});await k.click();const g=await p.evaluate(()=>gedeeld);expect(g.t).toMatch(/^http\S+#k=\S+$/);expect(p.fout).toEqual([]);
  if(process.env.PLAAT){await p.locator('#o-img img').first().screenshot({path:process.env.PLAAT+'/s2.png'})}});
/* voorlopige percelen van het nieuwste jaar, in hetzelfde formaat als gereedschap/percelen.py maakt */
const vakjes=async(c,jaar,f)=>{const n=4096,Q={},b=q=>{const u=[],v=k=>{while(k>127){u.push(k%128+128);k=Math.floor(k/128)}u.push(k)},z=k=>v(k<0?-2*k-1:2*k),t=s=>{const e=Buffer.from(s);v(e.length);u.push(...e)};const[X,Y]=q.k;v(2);for(const[g,k]of[['Aardappelen, poot-','Bouwland'],['Snijmaïs','Bouwland']]){t(g);v(300);t(k)}v(q.f.length);
    let x=Math.round((X/n*360-180)*1e6),y=Math.round(Math.atan(Math.sinh(Math.PI*(1-2*Y/n)))*180/Math.PI*1e6);const x0=x,y0=y;for(const[i,o]of q.f){x=x0;y=y0;v(200+i);v(1);v(o.g.coordinates.length);for(const r of o.g.coordinates){v(r.length-1);for(const w of r.slice(0,-1)){const[a,e]=w.map(m=>Math.round(m*1e6));z(a-x);z(e-y);x=a;y=e}}}return Buffer.from(u)};
  f.forEach((o,i)=>{const P=o.g.coordinates[0],X=P.map(p=>Math.floor((p[0]+180)/360*n)),Y=P.map(p=>Math.floor((1-Math.asinh(Math.tan(p[1]*Math.PI/180))/Math.PI)/2*n));for(let x=Math.min(...X);x<=Math.max(...X);x++)for(let y=Math.min(...Y);y<=Math.max(...Y);y++)(Q[x+'-'+y]??={k:[x,y],f:[]}).f.push([i,o])});
  await c.route('**/percelen/*.bin*',r=>{const q=Q[/(\d+-\d+)\.bin/.exec(r.request().url())[1]];return q?r.fulfill({body:b(q)}):r.fulfill({status:404})});
  await c.route('**/percelen/index.json',r=>r.fulfill({json:{jaar,status:'Concept',dag:jaar+'-06-23',versie:'t'}}))};
const rvoJr=(c,jaar,f)=>c.route('https://api.pdok.nl/rvo/**',r=>r.fulfill({headers:{'access-control-allow-origin':'*'},json:{type:'FeatureCollection',features:f.map((v,i)=>({type:'Feature',id:i+1,geometry:v.g,properties:{gewas:'Grasland',category:'Grasland',jaar}}))}}));

test('voorlopige percelen gaan voor zolang ze nieuwer zijn dan PDOK, daarna vanzelf PDOK',async({browser})=>{
  for(const[live,tekst]of[[2026,'Snijmaïs, voorlopige opgave 2027'],[2027,'Grasland, opgave 2027']]){
    const p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{akker:1},u:1}]),c=p.context();await rvoJr(c,live,[vlak('oud',0,0,200,200)]);await vakjes(c,2027,[vlak('nieuw',0,0,200,200)]);
    await p.evaluate(k=>localStorage.setItem(k+'k','[52.1009,5.50146,16]'),KEY);await p.goto('/#land');await expect(p.locator('.leaflet-container')).toBeVisible();await p.waitForTimeout(1200);await tikM(p,100,100);
    await expect(p.locator('#pn')).toContainText('4 ha');await expect(p.locator('#pn')).toContainText(tekst);expect(p.fout).toEqual([])}});

test('link van vorig jaar opent met de oude grens als de nieuwe kaart niet past',async({browser})=>{
  const p=await kaart(browser,[vlak('Noord',0,0,200,200,{src:'x',gj:2026})]);await tikOp(p,'Noord');await p.locator('#pn [data-a="pmeer"]').click();await p.locator('#dlg [data-a="deel"]').click();const u=/http\S+#k=\S+/.exec(new URL(await p.locator('#dl-w').getAttribute('href')).searchParams.get('text'))[0];
  for(const nw of[vlak('',0,0,200,400),vlak('',0,0,200,200.5),vlak('',900,0,50,50)]){const q=await nieuw(browser);await rvoJr(q.context(),2026,[vlak('oud',0,0,200,200)]);await vakjes(q.context(),2027,[nw]);await q.goto(u);await expect(q.locator('.leaflet-tooltip')).toHaveCount(1);
    await expect(q.locator('main')).not.toContainText(/(van|bij) RVO/);await expect(q.locator('main h1')).toHaveText('4 ha');expect(q.fout).toEqual([])}});

/* splitsen met een lijn */
const percL=async p=>(await lokaal(p)).filter(x=>x.k==='perc'&&!x.del);
const opp=g=>(g.type==='MultiPolygon'?g.coordinates:[g.coordinates]).reduce((t,q)=>t+q.reduce((a,c,i)=>{let s=0;for(let k=1;k<c.length;k++)s+=(c[k-1][0]-c[0][0])*(c[k][1]-c[0][1])-(c[k][0]-c[0][0])*(c[k-1][1]-c[0][1]);return a+(i?-1:1)*Math.abs(s/2)},0),0)*68500*111250/1e4;
const lijn=async(p,...q)=>{for(const[x,y]of q)await tikM(p,x,y)};

test('perceel splitsen: lijn binnen de rand loopt door, werk en opdracht gaan mee, ongedaan maken herstelt',async({browser})=>{
  const p=await kaart(browser,[vlak('Kamp',0,0,200,200,{src:'77',gj:2026,gew:'Grasland'}),{id:'w1',k:'werk',pid:'Kamp',s:'Mest uitrijden',d:'2026-04-01',hv:25,eh:'m³',u:5},{id:'o1',k:'opdr',s:'Maaien',eh:'',d:'2026-05-01',pp:[['Kamp',null]],u:5}]);
  await tikOp(p,'Kamp');await foto(p,'s0');await viaMeer(p,'sp');await expect(p.locator('#pn')).toContainText('Tik op de rand');
  await lijn(p,[50,10]);await expect(p.locator('#pn')).toContainText('overkant');await expect(p.locator('[data-a="spok"]')).toHaveCount(0);await lijn(p,[50,190]);
  await expect(p.locator('#pn h2')).toHaveText(/^(3|2,9\d|3,0\d) \+ (1|0,9\d|1,0\d) ha$/);await foto(p,'s1');await p.locator('[data-a="spok"]').click();
  const P=(await percL(p)).sort((a,b)=>b.ha-a.ha);expect(P.map(x=>x.t)).toEqual(['Kamp A','Kamp B']);expect(P[0].id).toBe('Kamp');expect(P[0].ha+P[1].ha).toBeCloseTo(4,5);for(const x of P)expect(opp(x.g)).toBeCloseTo(x.ha,1);
  const l=await lokaal(p);expect(l.filter(x=>x.k==='werk').map(x=>x.pid).sort()).toEqual(P.map(x=>x.id).sort());expect(l.find(x=>x.id==='o1').pp.length).toBe(2);await p.waitForTimeout(400);await foto(p,'s2');
  /* nog eens splitsen gaat verder met de letters */
  await tikOp(p,'Kamp A');await expect(p.locator('#pn [data-a="ldn"]')).toHaveCount(0);await viaMeer(p,'sp');await lijn(p,[40,100],[210,100]);await p.locator('[data-a="spok"]').click();expect((await percL(p)).map(x=>x.t).sort()).toEqual(['Kamp A','Kamp B','Kamp C']);
  await p.locator('[data-a="undo"]').click();expect((await percL(p)).map(x=>x.t).sort()).toEqual(['Kamp A','Kamp B']);expect(p.fout).toEqual([])});

test('samengevoegd land splitsen: elk deel wordt weer een land, over de sloot heen',async({browser})=>{
  const p=await kaart(browser,[{id:'l1',k:'land',t:'Noord',u:5},vlak('a',0,0,200,200,{ld:'l1',src:'1'}),vlak('b',0,220,200,200,{ld:'l1',src:'2'})]);
  const start=async()=>{await tikOp(p,'Noord');await viaMeer(p,'sp')};
  await start();await lijn(p,[100,-10],[100,430]);await expect(p.locator('#pn h2')).toHaveText(/ha$/);await foto(p,'s3');await p.locator('[data-a="spok"]').click();
  expect((await land(p)).map(x=>[x[0],x[1].split(',').length]).sort()).toEqual([['Noord A',2],['Noord B',2]]);for(const x of await percL(p))expect(x.ha).toBeCloseTo(2,0);
  await p.locator('[data-a="undo"]').click();expect(await land(p)).toEqual([['Noord','a,b']]);
  /* door de sloot: de percelen blijven heel en houden hun nummer bij RVO */
  await p.waitForTimeout(300);await p.goto('/?y#land');await expect(p.locator('.leaflet-tooltip').first()).toBeVisible();await tikM(p,100,100);await viaMeer(p,'sp');await lijn(p,[-10,210],[210,210]);await p.locator('[data-a="spok"]').click();
  expect(await land(p)).toEqual([]);expect((await percL(p)).map(x=>[x.t,x.ha,!!x.deel,x.ld])).toEqual([['a',4,false,''],['b',4,false,'']]);expect(p.fout).toEqual([])});

test('splitsen langs een bocht, door een gat en langs het perceel heen',async({browser})=>{
  const r=(x,y,b,h)=>vlak('',x,y,b,h).g.coordinates[0],p=await kaart(browser,[{id:'G',k:'perc',t:'Gat',ha:12,g:{type:'Polygon',coordinates:[r(0,0,400,400),r(100,100,200,200)]},u:5}]);
  await tikM(p,50,50);await viaMeer(p,'sp');await lijn(p,[-20,420],[-20,-20]);await expect(p.locator('#pn')).toContainText('loopt nog niet');await p.locator('[data-a="dterug"]').click();await p.locator('[data-a="dterug"]').click();
  /* een lijn die in het gat eindigt verdeelt nog niets */
  await lijn(p,[200,-20],[200,200]);await expect(p.locator('[data-a="spok"]')).toHaveCount(0);await lijn(p,[420,200]);await expect(p.locator('#pn h2')).toHaveText(/^(9|8,9\d|9,0\d) \+ (3|2,9\d|3,0\d) ha$/);await foto(p,'s4');
  await p.locator('[data-a="spok"]').click();for(const x of await percL(p))expect(opp(x.g)).toBeCloseTo(x.ha,1);expect(p.fout).toEqual([])});

test('bezoeker: splitsen zonder account, een deel delen, en de ontvanger ziet alleen dat deel',async({browser})=>{
  const p=await bezoek(browser,buren);await tikM(p,100,100);await wkk(p);await foto(p,'s5');await p.locator('#pn [data-a="sp"]').click();await lijn(p,[150,-10],[150,210]);await p.locator('[data-a="spok"]').click();
  await expect(p.locator('#pn')).toContainText('2 stukken land');await expect(p.locator('[data-a="gsam"]')).toHaveCount(0);await foto(p,'s6');expect(await lokaal(p)).toEqual([]);
  await tikM(p,180,100);await expect(p.locator('#pn h2')).toHaveText(/^(3|2,9\d|3,0\d) ha$/);const ha=await p.locator('#pn h2').textContent();
  await p.locator('#pn [data-a="deel"]').click();await expect(p.locator('#o-img img').first()).toBeVisible({timeout:20000});const u=await p.evaluate(async()=>{let t;navigator.clipboard.writeText=async x=>{t=x};document.querySelector('[data-a="dkop"]').click();await 0;return/https?:\S+/.exec(t)[0]});
  const c=await browser.newContext({serviceWorkers:'block'});await rvo(c,buren);const q=await c.newPage();q.fout=fouten(q);await q.goto(u);await expect(q.locator('main h1')).toHaveText(ha);await expect(q.locator('.leaflet-tooltip')).toHaveCount(1);
  await q.waitForTimeout(400);await foto(q,'s7');const d=await q.evaluate(()=>{const g=[];document.querySelector('.leaflet-tooltip')&&g.push(document.querySelector('.leaflet-tooltip').textContent);return g[0]});expect(d).toContain(ha.replace(' ha',''));expect([...p.fout,...q.fout]).toEqual([])});
/* kaartvakjes van een ouder jaar met een perceel (breedte en hoogte in meter) dat over veel vakjes loopt */
const oudeKaart=(c,b,h)=>c.addInitScript(([b,h])=>{const v=n=>{const o=[];while(n>127){o.push(n%128+128);n=Math.floor(n/128)}return[...o,n]},z=n=>v(n<0?-2*n-1:2*n),t=s=>[...new TextEncoder().encode(s)],f=(k,d)=>[...v(k*8+2),...v(d.length),...d],P=(lo,la,n)=>[(lo+180)/360*n,(1-Math.asinh(Math.tan(la*Math.PI/180))/Math.PI)/2*n];
  window.pmtiles={PMTiles:class{constructor(u){this.j=+/_(\d{4})\.pmtiles/.exec(u)[1]}async getZxy(Z,X,Y){const n=2**Z,[x0,y1]=P(5.5,52.1,n),[x1,y0]=P(5.5+b/68500,52.1+h/111250,n),k=q=>Math.round(Math.min(1.02,Math.max(-.02,q))*4096),[a,d,e,g]=[k(x0-X),k(y0-Y),k(x1-X),k(y1-Y)];if(a>=e||d>=g)return undefined;
    const geo=[9,...z(a),...z(d),26,...z(e-a),...z(0),...z(0),...z(g-d),...z(a-e),...z(0),15],ft=[...f(2,[0,0,1,1]),24,3,...f(4,geo)];
    return{data:Uint8Array.from(f(3,[...f(1,t('p')),...f(2,ft),...f(3,t('gewas')),...f(3,t('category')),...f(4,f(1,t('Tarwe '+this.j))),...f(4,f(1,t('Bouwland'))),40,...v(4096),120,2])).buffer}}}}},[b,h]);

test('wisselen tussen jaren: voorlopig of definitief, oude jaren alleen om te kijken, hele oppervlakte',async({browser})=>{
  const p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{akker:1},u:1}]),c=p.context();await rvoJr(c,2026,[vlak('oud',0,0,200,200)]);await vakjes(c,2027,[vlak('nieuw',0,0,200,200)]);await oudeKaart(c,3000,1000);
  await p.evaluate(k=>localStorage.setItem(k+'k','[52.1009,5.50146,16]'),KEY);await p.goto('/#land');await p.reload();const k=p.locator('#jr'),pn=p.locator('#pn');await expect(k).toHaveText('2027 voorlopig');
  const kies=async j=>{await k.click();await p.locator(`.jl [data-j="${j}"]`).click();await p.waitForTimeout(700)};await k.click();await expect(p.locator('.jl button')).toHaveCount(19);await expect(p.locator('.jl button').nth(1)).toHaveText('2026definitief');await k.click();await expect(p.locator('.jl')).toHaveCount(0);
  await kies(2026);await expect(k).toHaveText('2026 definitief');await tikM(p,100,100);await expect(pn).toContainText('4 ha');await expect(pn).toContainText('Grasland, definitieve opgave 2026');await expect(pn.locator('[data-a="mijn"]')).toHaveCount(0);
  await kies(2015);await expect(pn).toBeHidden();await tikM(p,100,100);await expect(pn).toContainText('Tarwe 2015, definitieve opgave 2015');await expect(pn.locator('h2')).toHaveText(/^(299|300|301)(,\d+)? ha$/);await foto(p,'j1');
  await kies(2027);await expect(k).toHaveText('2027 voorlopig');await tikM(p,100,100);await expect(pn).toContainText('Snijmaïs, voorlopige opgave 2027');await pn.locator('[data-a="mijn"]').click();await pn.locator('[data-a="mpv"]').click();await p.locator('[data-a="mpok"]').click();
  /* een eigen perceel staat ook op de oude kaart, en samenvoegen zet het nieuwste jaar terug */
  await kies(2015);await expect(p.locator('.leaflet-tooltip')).toHaveCount(1);expect((await lokaal(p)).filter(x=>x.k==='perc').map(x=>x.gj)).toEqual([2027]);
  await p.locator('.mt [data-a="menu"][data-m="m"]').click();await p.locator('.mn [data-a="sv"]').click();await expect(k).toHaveCount(0);await pn.locator('[data-a="sv"]').click();await expect(k).toHaveText('2027 voorlopig');expect(p.fout).toEqual([])});

test('bezoeker: in een oud jaar tikken voegt niets toe',async({browser})=>{
  const p=await nieuw(browser),c=p.context();await rvoJr(c,2026,[vlak('oud',0,0,200,200)]);await vakjes(c,2027,[vlak('nieuw',0,0,200,200)]);await p.evaluate(k=>localStorage.setItem(k+'k','[52.1009,5.50146,16]'),KEY);await p.goto('/#land');
  await p.locator('#jr').click();await p.locator('.jl [data-j="2026"]').click();await p.waitForTimeout(700);await tikM(p,100,100);await expect(p.locator('#pn')).toContainText('definitieve opgave 2026');await expect(p.locator('.leaflet-tooltip')).toHaveCount(0);await p.locator('#pn [data-a="lsel"]').click();await expect(p.locator('#pn')).toBeHidden();/* een werkkaart maak je in het nieuwste jaar */await expect(p.locator('#pn [data-a="kies"]')).toHaveCount(0);expect(p.fout).toEqual([])});

test('bezoeker: tikken geeft informatie en voegt niets toe, de werkkaart neemt het perceel mee',async({browser})=>{
  const p=await bezoek(browser,buren);await tikM(p,100,100);await expect(p.locator('#pn h2')).toHaveText('4 ha');await expect(p.locator('#pn')).toContainText('Grasland');await foto(p,'w1');await expect(p.locator('#pn .row button')).toHaveText(['×','Meer info']);
  await tikM(p,100,300);await expect(p.locator('#pn h2')).toHaveText('4 ha');await expect(p.locator('.leaflet-tooltip')).toHaveCount(0);await p.locator('#pn [data-a="pmeer"]').click();await expect(p.locator('#dlg')).toContainText('Omtrek');await foto(p,'w2');await p.locator('#dlg [data-a="dicht"]').click();
  await wkk(p);await expect(p.locator('#pn h2')).toHaveText('4 ha');await expect(p.locator('.leaflet-tooltip')).toHaveCount(1);await tikM(p,100,100);await expect(p.locator('#pn h2')).toHaveText('8 ha');await foto(p,'w3');
  await p.locator('[data-a="kverder"]').click();await expect(p.locator('#o-t')).toHaveText('Samen 8 ha');await foto(p,'w4');await p.locator('#of button.p').click();await expect(p.locator('#dlg h2')).toHaveText('Mest uitrijden');await p.locator('#dlg [data-a="dicht"]').first().click();
  await expect(p.locator('#pn')).toBeHidden();expect(await p.evaluate(k=>sessionStorage.getItem(k+'wk'),KEY)).toBeNull();expect(p.fout).toEqual([])});

test('werkkaart met account: nieuw land blijft pas staan als de werkkaart is gemaakt',async({browser})=>{
  const p=await kaart(browser,[vlak('Noord',0,0,200,200),vlak('Zuid',0,500,200,200)],[vlak('x',0,250,200,200)]),n=async()=>(await percL(p)).length;await foto(p,'w5');
  await tikOp(p,'Noord');await expect(p.locator('#pn h2')).toHaveText('Noord');await foto(p,'w6');await wkk(p);await expect(p.locator('#pn')).toContainText('Noord');
  await tikM(p,100,350);await expect(p.locator('#pn h2')).toHaveText('8 ha');expect(await n()).toBe(3);await foto(p,'w7');await tikM(p,100,350);await expect(p.locator('#pn h2')).toHaveText('4 ha');expect(await n()).toBe(2);
  await tikM(p,100,350);await wkk(p);expect(await n()).toBe(2);await wkk(p);await p.locator('[data-a="kalles"]').click();await expect(p.locator('#pn h2')).toHaveText('8 ha');await tikOp(p,'Zuid');await tikM(p,100,350);
  await p.locator('[data-a="kverder"]').click();await expect(p.locator('#of .kl:visible')).toHaveCount(2);await p.locator('#of summary').click();await expect(p.locator('#of .kl:visible')).toHaveCount(3);await p.locator('#of button.p').click();await expect(p.locator('#dlg')).toContainText('2 stukken land');
  expect(await n()).toBe(3);const o=(await lokaal(p)).find(x=>x.k==='opdr');expect(o.pp.length).toBe(2);expect(o.pp.map(x=>x[0])).toContain('Noord');expect(p.fout).toEqual([])});

test('werkkaart op een smalle telefoon en op desktop: alles past',async({browser})=>{
  for(const[w,h]of[[320,568],[1440,900]]){const p=await bezoek(browser,buren);await p.setViewportSize({width:w,height:h});await p.waitForTimeout(400);await p.locator('.mt [data-a="menu"]').click();await foto(p,'n'+w);await p.locator('.mt [data-a="menu"]').click();const pas=()=>p.evaluate(()=>{const e=document.querySelector('#pn');return document.documentElement.scrollWidth<=innerWidth&&e.scrollWidth<=e.clientWidth});
    expect(await pas()).toBe(true);await wkk(p);await tikM(p,100,100);await tikM(p,100,300);await expect(p.locator('#pn h2')).toHaveText('8 ha');expect(await pas()).toBe(true);await foto(p,'w8-'+w);expect(p.fout).toEqual([])}});

test('splitsen: een balletje met de vinger verslepen schuift de verdeling mee en zet geen extra punt',async({browser})=>{
  const p=await kaart(browser,[vlak('Kamp',0,0,200,200)]),h2=p.locator('#pn h2'),bal=p.locator('.bal');await tikOp(p,'Kamp');await wkk(p);await p.locator('#pn [data-a="sp"]').click();await lijn(p,[50,-10],[50,210]);await expect(h2).toHaveText(/^(3|2,9\d|3,0\d) \+ /);await expect(bal).toHaveCount(2);
  const c=await p.context().newCDPSession(p),raak=(type,x,y)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]}),z=await p.evaluate(k=>JSON.parse(localStorage.getItem(k+'k')),KEY);
  const sleep=async(i,dx)=>{const b=await bal.nth(i).boundingBox(),x=b.x+b.width/2+8,y=b.y+b.height/2+5;await raak('touchStart',x,y);for(let k=1;k<=6;k++)await raak('touchMove',x+dx*k/6,y);if(i)await expect(h2).toHaveText(/^(2|1,9\d|2,0\d) \+ /);await raak('touchEnd');const e=await bal.nth(i).boundingBox();expect(Math.abs(e.x-b.x-dx)).toBeLessThan(3)};
  const m50=50*256*2**z[2]/360/68500;await sleep(0,m50);await expect(h2).toHaveText(/^2,5\d? \+ |^2,4\d \+ /);await sleep(1,m50);await foto(p,'b1');
  await expect(bal).toHaveCount(2);expect(await p.evaluate(k=>JSON.parse(localStorage.getItem(k+'k')),KEY)).toEqual(z);
  await p.waitForTimeout(400);await p.locator('[data-a="spok"]').click();await expect(bal).toHaveCount(0);for(const x of await percL(p)){expect(x.ha).toBeCloseTo(2,1);expect(opp(x.g)).toBeCloseTo(x.ha,1)}expect(p.fout).toEqual([])});

test('delen zonder plaatje: dan staat alles in de tekst; een perceel zonder grens komt wel in de tabel',async({browser})=>{
  const los={id:'Los',k:'perc',t:'Los',ha:2,n:'Achter het bos',u:5},p=await kaart(browser,[vlak('Noord',0,0,200,200),los]);await metDelen(p);
  /* onthoudt wat er in het plaatje geschreven wordt */await p.addInitScript(()=>{window.tekst=[];const f=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.fillText=function(t,...a){tekst.push(String(t));return f.call(this,t,...a)}});await p.reload();await expect(p.locator('.leaflet-tooltip')).toHaveCount(1);const k=p.locator('#dlg button[data-a="pdeel"]'),lang='Woorden over het werk '.repeat(20).trim();
  const maak=async(ids)=>{await knop(p,'onew');for(const i of ids)await p.locator(`[data-kp="${i}"]`).check();await p.selectOption('#o-s','Maaien');await p.fill('#o-van','Jansen');await p.fill('#o-hv','3');await p.fill('#o-n',lang+' einde');await p.evaluate(()=>{tekst=[]});await p.locator('#of button.p').click();await expect(k).toBeVisible({timeout:20000});await k.click();const g=await p.evaluate(()=>({...gedeeld,w:tekst}));await p.locator('#dlg [data-a="dicht"]').first().click();return g};
  let g=await maak(['Noord','Los']);expect(g.n).toBe(1);expect(g.t).toMatch(/^http\S+#k=\S+$/);const w=g.w.join('\n');for(const x of['Maaien voor Jansen','Graag ','Noord','Los','Achter het bos','6 ha','3 m³/ha','18 m³','einde'])expect(w).toContain(x);
  g=await maak(['Los']);expect(g.n).toBe(0);expect(g.t).toMatch(/Maaien voor Jansen[\s\S]*Los[\s\S]*Achter het bos[\s\S]*einde[\s\S]*#k=/);expect(p.fout).toEqual([])});

test('werktijd bij een gedeelde werkkaart: ingeklapt, met breedte, snelheid en vrachten, en onthouden',async({browser})=>{
  const p=await kaart(browser,[vlak('Noord',0,0,200,200),vlak('Zuid',0,300,200,200)]);await knop(p,'onew');for(const i of['Noord','Zuid'])await p.locator(`[data-kp="${i}"]`).check();await p.fill('#o-hv','25');await p.locator('#of button.p').click();
  const u=await p.locator('#dlg a',{hasText:'Bekijk als loonwerker'}).getAttribute('href'),q=await nieuw(browser);await q.goto(u);await q.reload();await expect(q.locator('main h1')).toHaveText('Mest uitrijden');await expect(q.locator('#wt-u')).toBeHidden();await foto(q,'t0');
  await q.locator('#wt summary').click();await expect(q.locator('#wtu')).toContainText('Vul in hoeveel hectare');await q.fill('#wt-u','4');await expect(q.locator('#wtu')).toContainText('± 2 uur in totaal');await expect(q.locator('#wtu dl').last()).toContainText('Zuid± 1 uur');
  /* 12 meter x 6 km/u min 15% is 6,12 ha per uur: 78 minuten, 2 x 10 extra en 10 vrachten van 15 minuten */
  await q.selectOption('#wt-m','b');await expect(q.locator('#wtu')).toContainText('Vul de werkbreedte');for(const[k,v]of[['b','12'],['s','6'],['pv','10'],['lv','20'],['lm','15']])await q.fill('#wt-'+k,v);
  await expect(q.locator('#wtu')).toContainText('± 4 uur 8 min in totaal');await expect(q.locator('#wtu')).toContainText('Vrachten10');await expect(q.locator('#wtu')).toContainText('Per uur6,1 ha');
  await q.locator('main [data-a="oaf"]').first().click();await expect(q.locator('#wt-b')).toBeVisible();await expect(q.locator('#wtu')).toContainText('Nog te doen± 2 uur 4 min');await q.locator('#wt').scrollIntoViewIfNeeded();await foto(q,'t1');
  await q.reload();await expect(q.locator('#wts')).toHaveText('± 4 uur 8 min');await expect(q.locator('#wt-b')).toBeHidden();await q.setViewportSize({width:320,height:568});await q.locator('#wt summary').click();expect(await past(q)).toBe(true);await q.fill('#wt-b','x');await expect(q.locator('#wtu')).toContainText('Vul de werkbreedte');
  await q.evaluate(()=>{const e=document.querySelector('#wt');e.scrollIntoView()});await foto(q,'t2');expect([...p.fout,...q.fout]).toEqual([])});

test('land afvinken bij een gedeelde link zonder opdracht: blijft op het toestel staan, met een bericht terug',async({browser})=>{
  const p=await kaart(browser,[vlak('Noord',0,0,200,200),vlak('Zuid',0,300,200,200)]);await knop(p,'deel');const u=/http\S+#k=\S+/.exec(new URL(await p.locator('#dl-w').getAttribute('href')).searchParams.get('text'))[0];
  const q=await nieuw(browser);await q.goto(u);await q.reload();const k=q.locator('main section [data-a="oaf"]'),wa=q.locator('main a',{hasText:'Klaarmelding'});await expect(k).toHaveText(['Klaar','Klaar']);await expect(wa).toHaveCount(0);
  await k.first().click();await expect(k).toHaveText(['✓ Klaar','Klaar']);await expect(q.locator('main')).toContainText('1 van 2 stukken land klaar');await expect(q.locator('.leaflet-tooltip',{hasText:'✓ Noord'})).toHaveCount(1);expect(new URL(await wa.getAttribute('href')).searchParams.get('text')).toBe('Land: 1 van 2 stukken land klaar\n- Noord');await foto(q,'v9');
  await q.reload();await expect(k).toHaveText(['✓ Klaar','Klaar']);await tikOp(q,'Zuid');await q.locator('#pn [data-a="oaf"]').click();await expect(q.locator('main')).toContainText('Alles klaar');await k.first().click();await expect(k).toHaveText(['Klaar','✓ Klaar']);
  await q.setViewportSize({width:320,height:568});expect(await past(q)).toBe(true);expect([...p.fout,...q.fout]).toEqual([])});

/* vee in groepen: wie hoort bij elkaar, en waar staan ze */
const veeD=()=>[{id:'inst',k:'inst',mod:{vee:1},st:[{id:'st2',t:'Stal 2'}],u:1},{...koe(12),mlk:30,sg:'st2'},{...koe(48),mlk:25,sg:'st2'},{...koe(103),dr:'2026-01-01',sg:'st2'},{...koe(301),jv:true},{...koe(302),jv:true},
  {id:'p1',k:'perc',t:'Lange stuk',ha:2.6,gew:'Grasland, blijvend',g:{type:'Polygon',coordinates:[[[5.653,53.101],[5.657,53.101],[5.657,53.103],[5.653,53.103],[5.653,53.101]]]},u:1}];
/* verplaatsen kan maar op een manier: de knop boven in Vee, dan nummers of een hele groep */
const vpl=async(p,id)=>{await p.locator('main [data-a="lk"]').click();if(id)await p.locator(`#dlg [data-a="grw"]${id===1?'':`[data-id="${id}"]`}`).click()};
const boer=async p=>{await p.evaluate(()=>{location.hash='boerderij'});await expect(p.locator('h1')).toHaveText('Mijn boerderij')};
const veeT=p=>p.locator('#n [data-t="vee"]').click(),soort=async(p,k)=>(await lokaal(p)).filter(x=>x.k===k&&!x.del);
test('vee: groep maken, dieren kiezen en een plek geven, daarna in twee tikken verplaatsen',async({browser})=>{
  const p=await nieuw(browser,null,null,veeD());await veeT(p);await expect(p.locator('#kl')).toContainText('301');await viaVeem(p,'[data-a="grnw"]');
  await p.fill('#gr-t','Pinken');await p.locator('#grf button.p').click();await expect(p.locator('#dlg h2')).toHaveText('Wie zitten in Pinken?');
  await p.fill('#gk-q','301, 302, 999');await expect(p.locator('#gk-l')).toContainText('Niet gevonden: 999');await p.locator('[data-a="grka"]').click();await foto(p,'vee-kiezen');await p.locator('#gk-o').click();
  await expect(p.locator('#dlg h2')).toHaveText('Pinken, waarheen?');await p.fill('#gp-t','Jongveestal');await foto(p,'vee-plek');await p.locator('#gpf button').click();
  await expect(p.locator('main')).toContainText('2 dieren');await expect(p.locator('main .lc h2')).toHaveText(['Jongveestal','Nog geen locatie']);
  await vpl(p,1);await p.locator('[data-a="grnaar"][data-w="p1"]').click();await expect(p.locator('main .lc h2').first()).toHaveText('Lange stuk');
  await p.locator('#toast [data-a="undo"]').click();await expect(p.locator('main .lc h2').first()).toHaveText('Jongveestal');
  /* de naam van een plek die er al is maakt geen tweede */
  await vpl(p,1);await p.fill('#gp-t','lange STUK');await p.locator('#gpf button').click();await expect(p.locator('main .lc h2').first()).toHaveText('Lange stuk');expect(await soort(p,'plek')).toHaveLength(1);
  await p.locator('main [data-a="open"]',{hasText:'Pinken'}).click();await p.locator('[data-a="grk"]').click();await p.locator('[data-a="grkt"]',{hasText:'103'}).click();await p.locator('#gk-o').click();await expect(p.locator('main')).toContainText('3 dieren');
  await p.locator('#n [data-t="land"]').click();await p.evaluate(()=>{location.hash='vee'});await p.locator('[data-a="vv"][data-v="d"]').click();await expect(p.locator('#kl .it',{hasText:'301'})).toContainText('Pinken');
  const k=(await soort(p,'koe')).find(x=>x.nr==='103');expect([k.sg,k.dr]).toEqual(['st2','2026-01-01']);expect(p.fout).toEqual([])});
test('vee: vast indelen, geschiedenis, plek of groep verwijderen laat geen losse eindjes',async({browser})=>{
  const p=await nieuw(browser,null,null,[...veeD(),{id:'sch',k:'groep',t:'Schapen',n:80,w:'pl',wt:'Dijk',d:'2026-01-02',log:[],u:1},{id:'pl',k:'plek',t:'Dijk',u:1}]);await veeT(p);
  await expect(p.locator('main .lc').first()).toContainText('80 dieren');await vpl(p,1);await p.locator('[data-a="grnaar"][data-w="S:st2"]').click();expect((await soort(p,'groep'))[0].log).toEqual([{t:'Dijk',d:'2026-01-02',e:await p.evaluate(()=>{const d=new Date;return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')})}]);
  await vpl(p,1);await p.locator('[data-a="grnaar"][data-w="pl"]').click();await vpl(p,1);await p.locator('#dlg [data-a="dicht"]').click();await boer(p);await p.locator('main [data-a="locb"][data-w="pl"]').first().click();await p.locator('#dlg [data-a="plx"]').click();await expect(p.locator('#fe')).toContainText('Hier lopen nog dieren');await p.locator('#dlg [data-a="dicht"]').click();await veeT(p);await p.locator('[data-a="vv"][data-v="g"]').click();
  await p.locator('main [data-a="open"][data-id="sch"]').click();await expect(p.locator('#dlg')).toContainText('Waar ze eerder liepen');await p.locator('[data-a="gred"]').click();await p.locator('[data-a="grx"]').click();
  await p.evaluate(()=>{location.hash='voer'});await p.evaluate(()=>{location.hash='vee'});await p.locator('[data-a="grauto"]').click();await expect(p.locator('main .lc .it b')).toHaveText(['Droge koeien','Jongvee','Melkkoeien']);await p.locator('main [data-a="open"]',{hasText:'Jongvee'}).click();await expect(p.locator('#dlg .tg')).toHaveCount(2);
  await p.locator('#dlg [data-a="gred"]').click();await p.locator('[data-a="grx"]').click();expect((await soort(p,'koe')).filter(x=>x.gr)).toHaveLength(3);expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect(p.fout).toEqual([])});
test('vee: op de kaart staat bij het perceel welke groep er loopt',async({browser})=>{
  const p=await nieuw(browser,null,null,[...veeD(),{id:'sch',k:'groep',t:'Schapen',n:80,w:'p1',wt:'Lange stuk',d:'2026-01-02',log:[],u:1}]);await p.evaluate(()=>{location.hash='land'});await p.locator('[data-a="menu"]').click();await p.locator('[data-a="lijst"]').click();await p.locator('#dlg [data-a="open"][data-id="p1"]').click();
  await expect(p.locator('#pn')).toContainText('Vee: Schapen, 80 dieren, al');expect(p.fout).toEqual([])});
test('vee: dieren zonder groep op een locatie zetten, met datum, geschiedenis, UBN en overzicht',async({browser})=>{
  const p=await nieuw(browser,null,null,veeD());await veeT(p);const dag=n=>p.evaluate(n=>{const d=new Date;d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')},n),[d5,d2]=[await dag(-5),await dag(-2)];
  await p.locator('[data-a="vv"][data-v="g"]').click();await p.locator('main [data-a="lk"]').click();await p.fill('#gk-q','12 301');await p.locator('[data-a="grka"]').click();await p.locator('#gk-o').click();await expect(p.locator('#dlg h2')).toHaveText('2 dieren, waarheen?');
  await p.fill('#gp-d',d5);await p.fill('#gp-t','Dijkweg 4');await p.locator('#gpf button').click();await expect(p.locator('main .lc').first()).toContainText('2 dieren');await p.locator('main .lc .it button').first().click();await expect(p.locator('#dlg .tgs')).toContainText('301');await p.locator('#dlg [data-a="dicht"]').click();
  const pl=(await soort(p,'plek'))[0].id,zetU=async(w,u)=>{await boer(p);await p.locator(`main [data-a="locb"][data-w="${w}"]`).first().click();await p.fill('#lc-u',u);await p.locator('#lcf button.p').click();await veeT(p);await p.locator('[data-a="vv"][data-v="g"]').click()};await zetU(pl,'1234567');
  /* de andere dieren naar Stal 2, vanuit de rij Nog geen locatie */
  await vpl(p);await p.locator('[data-a="grka"]').click();await expect(p.locator('#gk-n button')).toHaveText(['Dijkweg 4']);await p.locator('#gk-o').click();await p.fill('#gp-d',d5);await p.locator('[data-a="grnaar"][data-w="S:st2"]').click();await zetU('S:st2','7654321');
  /* eerder dan de vorige verplaatsing kan niet */
  await vpl(p);await p.locator('[data-a="grkt"]',{hasText:/^12/}).click();await p.locator('#gk-o').click();await p.fill('#gp-d','2020-01-01');await p.locator('[data-a="grnaar"][data-w="S:st2"]').click();await expect(p.locator('#fe')).toContainText('Er is al een verplaatsing');
  await p.fill('#gp-d',d2);await p.locator('[data-a="grnaar"][data-w="S:st2"]').click();await expect(p.locator('#dlg')).toContainText('Van UBN 1234567 naar UBN 7654321');await foto(p,'vee-ubn');await p.locator('#dlg [data-a="dicht"]').click();
  await p.locator('main [data-a="locd"][data-w="S:st2"]').first().click();await p.locator('#dlg .tg',{hasText:/^12$/}).click();await expect(p.locator('#dlg dl')).toContainText('Stal 2, al 2 dagen');await p.locator('#dlg summary').click();await expect(p.locator('#dlg .log li')).toHaveCount(2);await p.locator('#dlg [data-a="dicht"]').click();
  const csv=async()=>{await viaVeem(p,'[data-a="regd"]');const[d]=await Promise.all([p.waitForEvent('download'),p.locator('[data-a="locx"]').click()]);await p.locator('#dlg [data-a="dicht"]').click();return require('fs').readFileSync(await d.path(),'utf8').replace('\ufeff','').split('\r\n')};
  /* het UBN van Dijkweg is pas na de eerste verplaatsing ingevuld, en telt toch mee */
  expect((await csv()).slice(0,3)).toEqual(['Dier;Levensnummer;Locatie;UBN;Van;Tot',`12;;Dijkweg 4;1234567;${d5};${d2}`,`12;;Stal 2;7654321;${d2};`]);
  /* een dier dat van de lijst gaat blijft in het overzicht */
  await p.locator('[data-a="vv"][data-v="d"]').click();await p.locator('#kl [data-a="open"]',{hasText:'12'}).first().click();await p.locator('#dlg [data-a="edit"]').click();await p.locator('#dlg [data-a="wis"]').click();await p.locator('[data-a="vv"][data-v="g"]').click();expect((await csv())[2]).toBe(`12;;Stal 2;7654321;${d2};niet meer in de app`);
  expect((await soort(p,'koe')).find(x=>x.nr==='48').sg).toBe('st2');expect(p.fout).toEqual([])});
test('vee: een dier apart van zijn groep zetten, de groep verhuist zonder dat dier',async({browser})=>{
  const p=await nieuw(browser,null,null,[...veeD().map(x=>x.jv?{...x,gr:'g1'}:x),{id:'g1',k:'groep',t:'Pinken',n:0,w:'pl',wt:'Dijk',d:'2026-01-02',log:[],u:1},{id:'pl',k:'plek',t:'Dijk',u:1}]);await veeT(p);
  await p.locator('[data-a="vv"][data-v="d"]').click();await p.locator('#kl [data-a="open"]',{hasText:'301'}).click();await expect(p.locator('#dlg dl')).toContainText('Dijk');await p.locator('#dlg [data-a="dicht"]').click();await p.locator('[data-a="vv"][data-v="g"]').click();await vpl(p);await p.locator('[data-a="grkf"][data-f="alle"]').click();await p.locator('[data-a="grkt"]',{hasText:'301'}).click();await foto(p,'een-manier');await p.locator('#gk-o').click();await p.locator('[data-a="grnaar"][data-w="S:st2"]').click();
  await p.locator('[data-a="vv"][data-v="g"]').click();await vpl(p,'g1');await p.locator('[data-a="grnaar"][data-w="p1"]').click();const K=await soort(p,'koe');expect(['301','302'].map(n=>K.find(c=>c.nr===n).w)).toEqual(['S:st2','p1']);
  await p.locator('main section',{hasText:'Lange stuk'}).locator('[data-a="open"]').click();await expect(p.locator('#dlg')).toContainText('Ergens anders: 301 (Stal 2)');await p.locator('[data-a="gred"]').click();await p.locator('[data-a="grx"]').click();
  const N=await soort(p,'koe');expect(['301','302'].map(n=>N.find(c=>c.nr===n)).map(c=>[c.gr,c.w])).toEqual([['','S:st2'],['','p1']]);expect(p.fout).toEqual([])});

/* weiden volgens een methode: een keer instellen, daarna telt de app zelf */
const vier=[1,2,3,4].map(i=>({id:'w'+i,k:'perc',t:'Kamp '+i,ha:2.5,gew:'Grasland, blijvend',u:1})),dag0=n=>{const d=new Date;d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const later=async(p,n)=>{await p.clock.setFixedTime(new Date(dag0(n)+'T12:00'));await p.reload()},mk=x=>({id:'mk',k:'groep',t:'Melkkoeien',n:0,w:'S:st2',wt:'Stal 2',d:'2026-01-02',log:[],u:1,...x});
const weKies=async(p,k,w,zet)=>{await p.locator('main [data-a="open"][data-id="mk"]').click();await p.locator('#dlg [data-a="we"]').click();if(await p.locator('#dlg [data-a="weK"]').count())await p.locator('#dlg [data-a="weK"]').click();await p.locator(`#dlg [data-k="${k}"]`).click();for(const x of w)await p.locator(`[data-a="wet"][data-w="${x}"]`).click();if(zet)await zet();await p.locator('[data-a="weOp"]').click()};
const weDicht=p=>p.locator('#dlg [data-a="dicht"]').first().click();
test('weiden: een keer instellen, daarna telt de app zonder invoer door',async({browser})=>{
  const p=await nieuw(browser,null,null,[...veeD().map(x=>x.k==='koe'&&x.mlk?{...x,gr:'mk'}:x),...vier,mk()]);await veeT(p);await p.locator('main [data-a="open"][data-id="mk"]').click();await p.locator('#dlg [data-a="we"]').click();
  await expect(p.locator('#dlg .vk b')).toHaveText(['Nieuw Nederlands Weiden','Omweiden','Standweiden','Stripweiden','Kurzrasen']);await foto(p,'methoden');await p.locator('[data-k="nnw"]').click();await expect(p.locator('#dlg .nu')).toBeVisible();await p.locator('#dlg summary').click();
  for(const w of['w2','w1'])await p.locator(`[data-a="wet"][data-w="${w}"]`).click();await p.locator('[data-a="wek"][data-f="m"]').click();for(const w of['w3','w4'])await p.locator(`[data-a="wet"][data-w="${w}"]`).click();await foto(p,'percelen');await p.locator('[data-a="weOp"]').click();
  await expect(p.locator('#dlg')).toContainText('Nu niet aan het weiden');await p.locator('#dlg button.p').click();await expect(p.locator('#dlg')).toContainText('Vandaag op Kamp 2, morgen naar Kamp 1');await weDicht(p);
  const n=JSON.stringify(await lokaal(p));await later(p,1);await p.locator('#n [data-t="vandaag"]').click();await expect(p.locator('main section',{hasText:'Weiden'})).toContainText('Vandaag op Kamp 1, morgen naar Kamp 2');await veeT(p);await expect(p.locator('main .lc h2').first()).toHaveText('Kamp 1');await expect(p.locator('main')).toContainText('2 dieren');
  /* dieren lopen mee, en er is niets bijgeschreven */
  await p.locator('[data-a="vv"][data-v="d"]').click();await expect(p.locator('#kl .it',{hasText:'48'})).toContainText('Melkkoeien');expect(JSON.stringify(await lokaal(p))).toBe(n);await p.locator('[data-a="vv"][data-v="g"]').click();
  /* toch nog op het vorige perceel */
  await p.locator('main .nn').click();await p.locator('.nl button',{hasText:'Kamp 2'}).click();await expect(p.locator('#dlg')).toContainText('Vandaag op Kamp 2, morgen naar Kamp 1');await weDicht(p);
  /* na vijf weken wisselen met het maailand */
  await later(p,36);await veeT(p);await expect(p.locator('main .nn')).toContainText('Al 5 weken dit land');await p.locator('main .nn').click();await p.locator('[data-a="wewis"]').click();await expect(p.locator('#dlg .nl b')).toHaveText(['Kamp 3','Kamp 4']);await expect(p.locator('#dlg')).toContainText('Vandaag op Kamp 3');await weDicht(p);
  /* naar stal: het schema staat stil en gaat later verder waar het was */
  await vpl(p,'mk');await p.clock.setFixedTime(new Date(dag0(36)+'T12:05'));await p.locator('[data-a="grnaar"][data-w="S:st2"]').click();await later(p,60);await veeT(p);await expect(p.locator('main .lc h2').first()).toHaveText('Stal 2');await expect(p.locator('main .nn')).toContainText('Verder op Kamp 4');
  const v=(await soort(p,'vp')).map(x=>[x.wt,x.dr.length]);expect(v).toEqual([['Weideland (Kamp 2, Kamp 1)',2],['Weideland (Kamp 3, Kamp 4)',2],['Stal 2',2]]);
  /* het register noemt het hele weideland, en zegt dat het perceel van nu uit de planning komt */
  await viaVeem(p,'[data-a="regd"]');/* weiden is geen verplaatsing tussen locaties */await expect(p.locator('#rgf')).toContainText('nog niets verplaatst tussen locaties');await weDicht(p);
  await p.locator('main .nn').click();await p.locator('#dlg button.p').click();await weDicht(p);await viaVeem(p,'[data-a="regd"]');await p.evaluate(()=>{navigator.canShare=()=>false});const[dl]=await Promise.all([p.waitForEvent('download'),p.locator('[data-a="regpdf"]').click()]);expect(require('fs').readFileSync(await dl.path(),'latin1')).not.toMatch(/Kamp \d|Weideland/);await weDicht(p);
  await p.locator('main .nn').click();await p.locator('[data-a="weK"]').click();await p.locator('[data-a="westop"]').click();await expect(p.locator('main .nn')).toHaveCount(0);expect((await soort(p,'groep'))[0].wm).toBeUndefined();expect(p.fout).toEqual([])});
test('weiden: omweiden, standweiden, stripweiden en kurzrasen in hetzelfde scherm',async({browser})=>{
  const p=await nieuw(browser,null,null,[...veeD(),...vier,mk({w:'w1',wt:'Kamp 1',n:60})]),nn=p.locator('main .nn');await veeT(p);
  await weKies(p,'om',['w1','w2','w3'],async()=>{await p.fill('#we-n','0');await p.locator('[data-a="weOp"]').click();await expect(p.locator('#fe')).toBeVisible();await p.fill('#we-n','3')});await expect(p.locator('#dlg')).toContainText('Elk perceel rust 6 dagen');await foto(p,'omweiden');expect(await p.evaluate(()=>document.querySelector('#dlg').scrollWidth<=document.querySelector('#dlg').clientWidth)).toBe(true);await weDicht(p);await expect(nn).toHaveText('Weidt hier, over 3 dagen naar Kamp 2');
  await later(p,1);await veeT(p);await nn.click();await p.locator('[data-a="welang"]').click();await expect(p.locator('#dlg')).toContainText('over 3 dagen naar Kamp 2');await weDicht(p);await later(p,4);await p.locator('#n [data-t="vandaag"]').click();await foto(p,'vandaag');await veeT(p);await expect(p.locator('section.lc',{has:p.locator('.nn')}).locator('h2')).toHaveText('Kamp 2');await expect(nn).toContainText('Weidt hier, over 3 dagen naar Kamp 3');
  await nn.click();await p.locator('.nl button',{hasText:'Kamp 1'}).click();await expect(p.locator('#dlg')).toContainText('morgen naar Kamp 2');await weDicht(p);await foto(p,'vee');
  /* een dier dat later bij de groep komt loopt mee */
  await p.locator('main [data-a="open"][data-id="mk"]').click();await p.locator('#dlg [data-a="grk"]').click();await p.locator('[data-a="grkt"]',{hasText:'103'}).click();await p.locator('#gk-o').click();await later(p,5);await veeT(p);await p.locator('[data-a="vv"][data-v="d"]').click();await expect(p.locator('#kl .it',{hasText:'103'})).toContainText('Melkkoeien');await p.locator('[data-a="vv"][data-v="g"]').click();
  await weKies(p,'st',[],async()=>{await expect(p.locator('#we-n')).toHaveValue('3')});await weDicht(p);await expect(nn).toContainText('over 21 dagen naar Kamp 3');
  await weKies(p,'sw',[]);await weDicht(p);await expect(nn).toContainText('Vandaag strook 1 en 2 van 8 op Kamp 2');await later(p,8);await veeT(p);await expect(nn).toContainText('Vandaag strook 7 en 8 van 8 op Kamp 2, morgen naar Kamp 3');
  await weKies(p,'kz',['w1','w3']);await weDicht(p);await later(p,30);await veeT(p);await expect(nn).toHaveText('Weidt hier, al 25 dagen');expect(p.fout).toEqual([])});
test('vee: stallijst per UBN inlezen zet de dieren vanzelf op hun locatie',async({browser})=>{
  const p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1}]),lees=async(n,t)=>{await p.evaluate(()=>{location.hash='vee'});if(await p.locator('[data-a="vv"][data-v="d"]').count())await p.locator('[data-a="vv"][data-v="d"]').click();await p.locator('main [data-a="haal"]').click();await p.setInputFiles('#hf',{name:n,mimeType:'text/csv',buffer:Buffer.from(t)})},kop='Levensnummer;Werknummer;Geboortedatum;Geslacht\n',rij=(...a)=>a.map(n=>`NL 10000${n}5;${n};01-02-2022;V\n`).join('');
  const neem=()=>p.locator('[data-a="hneem"]').click(),K=async()=>Object.fromEntries((await soort(p,'koe')).map(c=>[c.nr,c])),pl=async()=>Object.fromEntries((await soort(p,'plek')).map(x=>[x.id,x.t]));
  /* een UBN: geen locatie, want daar heb je niets aan */
  await lees('stallijst.csv','Stallijst UBN: 1234567\n'+kop+rij(1001,1002,1003));await expect(p.locator('#dlg h2')).toContainText('3 dieren');await expect(p.locator('#h-u')).toHaveCount(0);await neem();expect(await soort(p,'plek')).toEqual([]);expect((await K())[1001].ub).toBe('1234567');
  /* een tweede UBN: nu krijgen ook de eerste dieren hun plek, en niemand verdwijnt */
  await lees('stallijst UBN 7654321.csv',kop+rij(2001,2002));await expect(p.locator('#dlg')).toContainText('Zet op locatie: UBN 7654321 (2), UBN 1234567 (3)');await expect(p.locator('#h-w')).toHaveCount(0);await foto(p,'vee-ubn-lijst');await neem();
  let k=await K(),P=await pl();expect(Object.keys(k)).toHaveLength(5);expect([P[k[1001].w],P[k[2001].w]]).toEqual(['UBN 1234567','UBN 7654321']);
  /* 1002 is bij RVO overgeschreven: de nieuwe lijst van dat UBN is genoeg */
  await lees('UBN 7654321.csv',kop+rij(2001,2002,1002));await expect(p.locator('#dlg')).toContainText('Zet op locatie: UBN 7654321 (1)');const id=k[1002].id;await neem();k=await K();expect([P[k[1002].w],k[1002].id]).toEqual(['UBN 7654321',id]);
  await lees('UBN 1234567.csv',kop+rij(1001,1003));await expect(p.locator('#dlg')).toContainText('0 niet meer op de lijst');await neem();expect(Object.keys(await K())).toHaveLength(5);expect((await soort(p,'vp')).filter(v=>v.dr.some(q=>q[0]===id))).toHaveLength(2);expect(p.fout).toEqual([])});
test('vee: locatie per dier uit een lijst van het managementprogramma',async({browser})=>{
  const p=await nieuw(browser,null,null,veeD());await veeT(p);await p.locator('main [data-a="haal"]').click();await p.fill('#h-p','Koenummer;Stal\n12;2\n48;2\n103;Dijkweg');await p.locator('[data-a="hplak"]').click();await expect(p.locator('#dlg')).toContainText('Zet op locatie: Stal 2 (2), Dijkweg (1)');await p.locator('[data-a="hneem"]').click();
  const k=Object.fromEntries((await soort(p,'koe')).map(c=>[c.nr,c]));expect([k[12].w,k[103].wt,k[301].w]).toEqual(['S:st2','Dijkweg',undefined]);expect(p.fout).toEqual([])});
test('vee: koenummer voorop, werknummer bewaard en leidend bij het herkennen',async({browser})=>{
  const koe=(id,nr,x)=>({id,k:'koe',u:1,nr,nm:'',g:'',i:'',p:false,dr:'',log:[],...x}),p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1},koe('a','12',{wn:'1234',nm:'Bertha'}),koe('b','48',{wn:'5678',nm:'Roza'}),koe('c','77')]),K=async()=>Object.fromEntries((await soort(p,'koe')).map(c=>[c.id,c]));
  await veeT(p);await expect(p.locator('main .it').first()).toContainText('12 Bertha');await expect(p.locator('main .it').first()).not.toContainText('werknummer');await p.fill('#q','1234');await expect(p.locator('#kl .it')).toHaveCount(1);await expect(p.locator('#kl .it')).toContainText('werknummer 1234');await p.fill('#q','');
  /* koe 12 draagt nu 31, en 12 is overgegaan op een nieuw dier; 77 krijgt zijn werknummer erbij */
  await p.locator('main [data-a="haal"]').click();await p.fill('#h-p','Koenummer;Werknummer;Naam\n31;1234;Bertha\n12;9012;Nieuwe\n48;5678;Roza\n77;3456;');await p.locator('[data-a="hplak"]').click();await expect(p.locator('#dlg')).toContainText('1 nieuw');await expect(p.locator('#dlg')).toContainText('0 niet meer op de lijst');await p.locator('[data-a="hneem"]').click();
  let k=await K();expect([k.a.nr,k.a.nm,k.b.nr,k.c.wn]).toEqual(['31','Bertha','48','3456']);expect(Object.values(k).filter(c=>c.nr==='12').map(c=>[c.wn,c.nm])).toEqual([['9012','Nieuwe']]);expect(Object.keys(k)).toHaveLength(4);
  /* zelf invullen kan ook, en het staat bij de koe */
  await p.locator('main [data-a="open"][data-id="c"]').click();await expect(p.locator('#dlg')).toContainText('werknummer 3456');await p.locator('#dlg [data-a="edit"]').click();await p.fill('#f-wn','0345');await foto(p,'koe-nummers');await p.locator('#ff button.p').click();k=await K();expect([k.c.nr,k.c.wn]).toEqual(['77','345']);expect(p.fout).toEqual([])});
test('vee: stieren staan in de lijst en tellen niet mee bij melk en brok',async({browser})=>{
  const koe=(id,nr,x)=>({id,k:'koe',u:1,nr,nm:'',g:'',i:'',p:false,dr:'',log:[],...x}),p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1},koe('a','12',{wn:'1234',mlk:30}),koe('b','48',{wn:'5678',mlk:20})]),K=async()=>Object.fromEntries((await soort(p,'koe')).map(c=>[c.nr,c]));
  await veeT(p);await p.locator('main [data-a="haal"]').click();await p.fill('#h-p','Koenummer;Werknummer;Naam;Geslacht;Geboren\n12;1234;;V;01-02-2022\n48;5678;;V;01-02-2022\n310;1234;Titus;M;01-02-2024\n311;4321;;M;01-12-2026');await p.locator('[data-a="hplak"]').click();
  await expect(p.locator('#dlg')).toContainText('Waarvan 2 stieren');await expect(p.locator('#dlg')).toContainText('2 nieuw');await p.locator('[data-a="hneem"]').click();let k=await K();expect([k[12].man,k[310].man,k[311].man,k[12].mlk]).toEqual([false,true,true,30]);
  await expect(p.locator('main')).toContainText('2 koeien en 2 stieren');await p.locator('[data-a="filt"][data-f="Stier"]').click();await expect(p.locator('#kl .it')).toHaveCount(2);await expect(p.locator('#kl .it').first()).toContainText('310 Titus');await foto(p,'stieren');
  await p.locator('[data-a="filt"][data-f="alle"]').click();await p.fill('#q','stier');await expect(p.locator('#kl .it')).toHaveCount(2);await p.fill('#q','');await p.locator('#kl [data-a="open"]',{hasText:'Titus'}).click();await expect(p.locator('#dlg')).toContainText('stier, werknummer 1234');await expect(p.locator('#dlg [data-a="vkoe"]')).toHaveCount(0);
  /* een koe die toch een stier is */
  await p.locator('#dlg [data-a="dicht"]').click();await p.locator('#kl [data-a="open"]',{hasText:'48'}).click();await p.locator('#dlg [data-a="edit"]').click();await p.check('#f-man');await foto(p,'stier-form');await p.locator('#ff button.p').click();k=await K();expect([k[48].man,k[48].mlk]).toEqual([true,null]);
  /* brok: alleen de koe */
  await p.evaluate(()=>{location.hash='voer'});await p.locator('[data-a="vsel"][data-v="curve"]').click();await expect(p.locator('main .br')).toHaveCount(1);expect(p.fout).toEqual([])});
test('vee: verplaatsen blijft vlot met 400 dieren',async({browser})=>{
  const l=[{id:'inst',k:'inst',u:1,mod:{vee:1}},{id:'A',k:'plek',u:1,t:'Stal'},{id:'B',k:'plek',u:1,t:'Huurstal'},{id:'g',k:'groep',u:1,t:'Melkkoeien',n:0,w:'A',d:'2026-12-01',log:[]},...veeD().filter(x=>x.k==='perc'),...Array.from({length:400},(_,i)=>({id:'c'+i,k:'koe',u:1,nr:''+(i+1),nm:'',g:'',i:'',p:false,dr:'',log:[],gr:'g'}))],p=await nieuw(browser,null,null,l);
  await veeT(p);await p.locator('main [data-a="lk"]').click();await p.locator('[data-a="grkf"][data-f="alle"]').click();const k=p.locator('[data-a="grkt"]');await expect(k).toHaveCount(400);
  /* een tik mag de lijst niet opnieuw opbouwen: het eerste nummer is daarna nog hetzelfde element */
  await k.first().evaluate(e=>{e.merk=1});await k.nth(5).click();await expect(k.nth(5)).toHaveAttribute('aria-pressed','true');expect(await k.first().evaluate(e=>e.merk)).toBe(1);await k.nth(5).click();await expect(k.nth(5)).toHaveAttribute('aria-pressed','false');await expect(p.locator('#gk-o')).toHaveText('Tik de nummers aan');
  const alles=p.locator('[data-a="grka"]');await alles.click();await expect(alles).toHaveText('Alles uit');await k.nth(7).click();await expect(alles).toHaveText('Alles aan');await k.nth(7).click();await expect(alles).toHaveText('Alles uit');await k.nth(7).click();
  /* ruime grens: voor de versnelling duurde dit op de testcomputer al honderden milliseconden per tik */
  expect(await k.nth(9).evaluate(e=>{const t=performance.now();for(let i=0;i<10;i++)e.click();return performance.now()-t})).toBeLessThan(1000);
  await p.locator('#gk-o').click();await p.locator('[data-a="grnaar"][data-w="B"]').click();expect((await soort(p,'koe')).filter(c=>c.w==='B')).toHaveLength(399);expect((await soort(p,'vp'))[0].dr).toHaveLength(399);await expect(p.locator('main .lc h2')).toHaveText(['Huurstal','Stal']);expect(p.fout).toEqual([])});
test('vee: weilanden staan niet in het register, de pdf en de lijst voor Excel',async({browser})=>{
  const koe=(id,nr,w,wt,wd)=>({id,k:'koe',u:1,nr,nm:'',g:'',i:'',p:false,dr:'',log:[],w,wt,wd}),vp=(u,d,w,wt,dr,x)=>({id:'v'+u,k:'vp',u,d,w,wt,ub:'',dr,gi:'',gt:'',n:0,gv:null,im:0,...x}),vee=veeD().filter(x=>x.k==='perc'),wei=vee.find(x=>x.t==='Lange stuk');
  const p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1,ub1:'1234567'},...vee,{id:'A',k:'plek',u:1,t:'Stal'},{id:'B',k:'plek',u:1,t:'Huurstal'},koe('a','12','B','Huurstal','2026-12-20'),koe('b','48',wei.id,wei.t,'2026-12-01'),koe('c','77',wei.id,wei.t,'2026-12-01'),koe('d','90','A','Stal','2026-12-10'),{id:'g',k:'groep',u:1,t:'Schapen',n:20,w:wei.id,wt:wei.t,d:'2026-12-05',log:[]},
    vp(1,'2026-12-01',wei.id,wei.t,[['a','12','','Stal','','2026-11-01'],['b','48','','Stal','','2026-11-01'],['d','90','','Stal','','2026-11-01']]),vp(2,'2026-12-05',wei.id,wei.t,[],{n:20,gi:'g',gt:'Schapen',gv:['Huurstal','','2026-11-15']}),vp(3,'2026-12-10','A','Stal',[['d','90','',wei.t,'','2026-12-01']]),vp(4,'2026-12-20','B','Huurstal',[['a','12','',wei.t,'','2026-12-01']])]);
  await veeT(p);await p.locator('[data-a="vv"][data-v="g"]').click();await expect(p.locator('main .lc h2')).toContainText(['Huurstal','Lange stuk','Stal']);await viaVeem(p,'[data-a="regd"]');
  /* stal, wei, huurstal is stal naar huurstal. Naar de wei en weer terug is geen verplaatsing */
  await expect(p.locator('#rgf summary b')).toHaveText(['Stal naar Huurstal']);await foto(p,'reg-zonder-wei');
  const[c]=await Promise.all([p.waitForEvent('download'),p.locator('[data-a="locx"]').click()]);expect(require('fs').readFileSync(await c.path(),'utf8').replace('\ufeff','').split('\r\n')).toEqual(['Dier;Levensnummer;Locatie;UBN;Van;Tot','12;;Stal;;2026-11-01;2026-12-20','12;;Huurstal;;2026-12-20;','48;;Stal;;2026-11-01;','90;;Stal;;2026-11-01;','Schapen (20);;Huurstal;;2026-11-15;']);
  await p.evaluate(()=>{navigator.canShare=()=>false});const[d]=await Promise.all([p.waitForEvent('download'),p.locator('[data-a="regpdf"]').click()]),tx=require('fs').readFileSync(await d.path(),'latin1');
  for(const x of['Stal: 2 dieren','Huurstal: 21 dieren','In de wei: 1 dier','Stal naar Huurstal'])expect(tx).toContain(x);expect(tx).not.toContain('Lange stuk');expect(p.fout).toEqual([])});
test('vee: register van verplaatsingen vult zichzelf en gaat als pdf mee',async({browser})=>{
  const p=await nieuw(browser,null,null,veeD().map(x=>x.nr==='12'?{...x,lev:'NL 123456789'}:x));await veeT(p);await p.locator('[data-a="vv"][data-v="g"]').click();await p.locator('main [data-a="lk"]').click();await p.locator('[data-a="grka"]').click();await p.locator('#gk-o').click();await p.fill('#gp-t','Dijkweg (oost) – één');await p.locator('#gpf button').click();
  const lw=await p.locator('main [data-a="locd"]').first().getAttribute('data-w');await boer(p);await p.locator(`main [data-a="locb"][data-w="${lw}"]`).first().click();await p.fill('#lc-a','Dijkweg 4, Ee');await p.locator('#lcf button.p').click();await veeT(p);await p.locator('[data-a="vv"][data-v="g"]').click();
  /* bekijken laat het adres zien, maar wijzigen kan alleen bij Al je locaties */
  await p.locator('main [data-a="locd"]').first().click();await expect(p.locator('#dlg')).toContainText('Dijkweg 4, Ee');await expect(p.locator('#dlg .tg')).not.toHaveCount(0);await expect(p.locator('#dlg input')).toHaveCount(0);await foto(p,'loc-kijk');await p.locator('#dlg [data-a="dicht"]').click();await vpl(p);await p.locator('[data-a="grkt"]',{hasText:'12'}).click();await p.locator('#gk-o').click();await p.locator('[data-a="grnaar"][data-w="p1"]').click();
  await viaVeem(p,'[data-a="regd"]');await expect(p.locator('#dlg')).toContainText('Bij 4 dieren ontbreekt het levensnummer');await p.fill('#rg-u','1234567');await p.locator('#rgf button').filter({hasText:'Opslaan'}).click();await expect(p.locator('#dlg')).toContainText('UBN 1234567');await expect(p.locator('#dlg summary')).toHaveCount(1);await expect(p.locator('#dlg summary').first()).toContainText('Naar Dijkweg (oost) – één');await p.locator('#dlg summary').first().click();await expect(p.locator('#dlg details').first()).toContainText('12 (NL 123456789)');await foto(p,'vee-register');
  await p.evaluate(()=>{navigator.canShare=()=>false});const[d]=await Promise.all([p.waitForEvent('download'),p.locator('[data-a="regpdf"]').click()]),b=require('fs').readFileSync(await d.path());if(process.env.PLAAT)require('fs').writeFileSync(process.env.PLAAT+'/register.pdf',b);expect(d.suggestedFilename()).toMatch(/^verplaatsingen-.*\.pdf$/);
  await p.addScriptTag({url:'/lib/pdf.min.js'});await p.addScriptTag({url:'/lib/pdf.worker.min.js'});const tekst=await p.evaluate(async a=>{const d=await pdfjsLib.getDocument({data:new Uint8Array(a),isEvalSupported:false}).promise;return(await(await d.getPage(1)).getTextContent()).items.map(x=>x.str).join(' ')},[...b]);
  for(const x of['Test, UBN 1234567','Dijkweg 4, Ee','Naar Dijkweg (oost) - één','12 (NL 123456789)','bladzijde 1 van 1'])expect(tekst).toContain(x);expect(p.fout).toEqual([])});
test('vee: alle locaties in een lijst, ook de lege: toevoegen, wijzigen en verwijderen',async({browser})=>{
  const p=await nieuw(browser,null,null,[...veeD().map(x=>x.nr==='12'?{...x,w:'a',wt:'Thuis',wd:'2026-01-02'}:x),{id:'a',k:'plek',t:'Thuis',u:1},{id:'b',k:'plek',t:'Huurstal',u:1},{id:'v',k:'vp',d:'2026-01-02',w:'a',wt:'Thuis',ub:'',dr:[[ 'x','12','','Huurstal','','2025-12-01']],u:1}]);await veeT(p);
  const b=p.locator('#plb'),open=t=>b.locator('.it button',{hasText:t}).first().click(),op=()=>p.locator('#lcf button.p').click();
  /* het overzicht laat alleen zien wie waar loopt, beheren doe je bij Beheer */
  await expect(p.locator('main .lc h2')).toHaveText(['Thuis','Nog geen locatie']);await expect(p.locator('main [data-a="locb"],main [data-a="grnw"]')).toHaveCount(0);await boer(p);
  await expect(b.locator('.it b')).toHaveText(['Huurstal','Stal 2','Thuis','Lange stuk']);await expect(b.locator('.it').first()).toContainText('geen dieren');
  /* toevoegen, met een adres en UBN. Een naam die al bestaat kan niet, ook niet van een melkstal of perceel */
  await b.locator('[data-a="locn"]').click();await op();await expect(p.locator('#fe')).toContainText('Vul een naam in');await p.fill('#lc-t','lange stuk');await op();await expect(p.locator('#fe')).toContainText('is er al');
  await p.fill('#lc-t','Dijkweg');await p.fill('#lc-a','Dijkweg 4, Ee');await p.fill('#lc-u','7654321');await foto(p,'loc-nieuw');await op();await expect(b.locator('.it').first()).toContainText('Dijkweg 4, Ee · UBN 7654321');
  await open('Dijkweg');await p.fill('#lc-t','Dijkstal');await op();await expect(b.locator('.it b').first()).toHaveText('Dijkstal');await b.scrollIntoViewIfNeeded();await foto(p,'loc-lijst');
  /* verwijderen kan alleen leeg. Het register houdt de naam, en het UBN telt niet meer mee */
  await open('Thuis');await p.locator('#dlg [data-a="plx"]').click();await expect(p.locator('#fe')).toContainText('Hier lopen nog dieren');await p.locator('#dlg [data-a="dicht"]').click();
  for(const t of['Dijkstal','Huurstal']){await open(t);if(t==='Huurstal')await foto(p,'loc-open');await p.locator('#dlg [data-a="plx"]').click()}await expect(b.locator('.it b')).toHaveText(['Stal 2','Thuis','Lange stuk']);
  await veeT(p);await p.locator('[data-a="vv"][data-v="g"]').click();await viaVeem(p,'[data-a="regd"]');await expect(p.locator('#dlg summary').first()).toContainText('Huurstal naar Thuis');await expect(p.locator('#rg-u')).toBeVisible();await p.locator('#dlg [data-a="dicht"]').click();await boer(p);
  /* melkstal en perceel: naar de plek waar ze vandaan komen */
  await open('Stal 2');await p.locator('#dlg [data-a="stw"]').click();await expect(p.locator('#stf #q-t')).toHaveValue('Stal 2');await p.locator('#dlg [data-a="dicht"]').first().click();
  await b.locator('summary',{hasText:'Land'}).click();await open('Lange stuk');await p.setViewportSize({width:320,height:568});expect(await past(p)).toBe(true);await p.locator('#dlg [data-a="open"][data-id="p1"]').click();await expect(p.locator('#pn')).toContainText('Lange stuk');expect(p.fout).toEqual([])});
test('vee: dieren gaan naar grasland, ander land staat achter een tik',async({browser})=>{
  const jr=new Date().getFullYear(),pc=(id,t,x)=>({id,k:'perc',t,ha:2,u:1,...x});
  const p=await nieuw(browser,null,null,[...veeD().filter(x=>x.id!=='p1').map(x=>x.nr==='12'?{...x,w:'ui',wt:'Uienland',wd:'2026-01-02'}:x),{id:'mk',k:'groep',t:'Melkkoeien',n:60,w:'',log:[],u:1},pc('bl','Blijvend',{gew:'Grasland, blijvend'}),pc('ma','Maisland',{gew:'Maïs, snij-'}),pc('gz','Zaadland',{gew:'Engels raaigras, graszaad'}),pc('ui','Uienland',{gew:'Zaaiuien'}),pc('le','Leeg'),
    /* vorig jaar mais, dit jaar gras volgens het bouwplan, en andersom */pc('nu','Nu gras',{gew:'Maïs, snij-',tl:{[jr]:'Tijdelijk grasland'}}),pc('om','Omgeploegd',{gew:'Grasland, blijvend',tl:{[jr]:'Snijmaïs'}}),
    {id:'v',k:'vp',d:'2026-01-02',w:'ma',wt:'Maisland',ub:'',dr:[],u:1},{id:'v2',k:'vp',d:'2026-01-02',w:'bl',wt:'Blijvend',ub:'',dr:[],u:1}]);await veeT(p);await p.locator('[data-a="vv"][data-v="g"]').click();
  const rij=p.locator('#dlg .it b'),ander=p.locator('#dlg .andl');
  /* verplaatsen: eerst een snelle keus zonder mais, dan de lijst. Waar al een dier loopt blijft staan */
  await p.locator('main [data-a="lk"]').click();await p.locator('[data-a="grkt"]',{hasText:'301'}).click();await expect(p.locator('#gk-n button')).toHaveText(['Blijvend','Uienland']);await p.locator('#gk-o').click();
  await expect(rij.filter({visible:true})).toHaveText(['Stal 2','Blijvend','Nu gras','Uienland']);await foto(p,'gras-naar');await ander.locator('summary').click();await expect(ander.locator('b')).toHaveText(['Maisland','Leeg','Omgeploegd','Zaadland']);await expect(ander).toContainText('gewas onbekend');await foto(p,'gras-ander');
  await ander.locator('[data-w="ma"]').click();await expect(p.locator('main')).toContainText('Maisland');
  /* de lijst met locaties */
  await boer(p);await expect(p.locator('#plb summary')).toHaveText(['Land (4)','Ander land (3)']);
  /* weiden: aantikken laat het andere land open, en een gekozen perceel blijft de volgende keer in beeld */
  await veeT(p);await p.locator('main [data-a="open"][data-id="mk"]').click();await p.locator('#dlg [data-a="we"]').click();await p.locator('#dlg [data-k="om"]').click();const wet=p.locator('[data-a="wet"]').filter({visible:true});await expect(wet).toHaveCount(2);await foto(p,'gras-weiden');
  await wet.first().click();await ander.locator('summary').click();await p.locator('[data-a="wet"][data-w="gz"]').click();await expect(p.locator('[data-a="wet"][data-w="gz"] u')).toBeVisible();await p.locator('[data-a="weOp"]').click();
  await p.locator('#dlg [data-a="weK"]').click();await p.locator('#dlg [data-k="om"]').click();await expect(wet).toHaveCount(3);
  await p.setViewportSize({width:320,height:568});expect(await past(p)).toBe(true);expect(p.fout).toEqual([])});
test('vee: een eerste locatie toevoegen zonder dieren',async({browser})=>{
  const p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1}]);await veeT(p);await p.locator('[data-a="vv"][data-v="g"]').click();await boer(p);await p.locator('[data-a="locn"]').click();await p.fill('#lc-t','Huurstal');await p.locator('#lcf button.p').click();await expect(p.locator('#plb .it b')).toHaveText(['Huurstal']);await foto(p,'loc-leeg');expect(p.fout).toEqual([])});
test('vee: verplaatsen begint op een plek, een nieuwe groep die al bij elkaar loopt vraagt niets',async({browser})=>{
  const p=await nieuw(browser,null,null,[...veeD().map(x=>x.jv?{...x,w:'a',wt:'Thuis',wd:'2026-01-02'}:x),{id:'a',k:'plek',t:'Thuis',u:1},{id:'sch',k:'groep',t:'Schapen',n:80,w:'a',wt:'Thuis',d:'2026-01-02',log:[],u:1}]);await veeT(p);
  const geen=async()=>expect(await p.locator('button:visible',{hasText:/erplaatsen|ocatie kiezen|hierheen|land halen/}).allInnerTexts());(await geen()).toEqual(['Dieren verplaatsen']);
  const dlg=async()=>expect(await p.locator('#dlg button',{hasText:/erplaatsen|ocatie kiezen|hierheen|land halen/}).count()).toBe(0),dicht=()=>p.locator('#dlg [data-a="dicht"]').click();
  await p.locator('main [data-a="open"][data-id="sch"]').click();await dlg();await dicht();await p.locator('main [data-a="locd"]').first().click();await dlg();await p.locator('#dlg .tg').first().click();await dlg();await dicht();
  await viaVeem(p,'[data-a="grnw"]');await p.fill('#gr-t','Pinken');await p.locator('#grf button.p').click();for(const n of['301','302'])await p.locator('[data-a="grkt"]',{hasText:n}).click();await p.locator('#gk-o').click();await expect(p.locator('#dlg')).toBeHidden();
  const g=(await soort(p,'groep')).find(x=>x.t==='Pinken');expect([g.w,g.wt,g.d]).toEqual(['a','Thuis','2026-01-02']);expect(await soort(p,'vp')).toHaveLength(0);
  await vpl(p);await expect(p.locator('#gk-g .vk')).toHaveText([/Pinken 2 dieren\s*Thuis/,/Schapen 80 dieren\s*Thuis/]);await p.setViewportSize({width:320,height:568});expect(await past(p)).toBe(true);expect(p.fout).toEqual([])});
test('vee: alleen een groep zonder nummers verplaatsen',async({browser})=>{
  const p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1},{id:'a',k:'plek',t:'Dijk',u:1},{id:'sch',k:'groep',t:'Schapen',n:80,w:'',log:[],u:1}]);await veeT(p);await vpl(p,'sch');await p.locator('[data-a="grnaar"][data-w="a"]').click();await expect(p.locator('main .lc h2').first()).toHaveText('Dijk');expect(p.fout).toEqual([])});
test('vee: verplaatsen is nummers aantikken en een tik op de locatie',async({browser})=>{
  const p=await nieuw(browser,null,null,[...veeD().map(x=>x.k==='koe'?{...x,w:'a',wt:'Thuis',wd:'2026-01-02'}:x),{id:'a',k:'plek',t:'Thuis',u:1},{id:'b',k:'plek',t:'Dijkweg',u:1},{id:'v',k:'vp',d:'2026-01-02',w:'b',wt:'Dijkweg',ub:'',dr:[],u:1}]);await veeT(p);
  await p.locator('main [data-a="lk"]').click();await expect(p.locator('#gk-n button')).toHaveCount(0);await p.locator('[data-a="grkt"]',{hasText:'12'}).click();await p.locator('[data-a="grkt"]',{hasText:'301'}).click();await expect(p.locator('#gk-n')).toContainText('2 dieren vandaag naar');await foto(p,'vee-snel');await p.locator('#gk-n button',{hasText:'Dijkweg'}).click();
  await expect(p.locator('#dlg')).toBeHidden();const v=(await soort(p,'vp')).at(-1);expect([v.wt,v.dr.map(q=>[q[1],q[3]])]).toEqual(['Dijkweg',[['12','Thuis'],['301','Thuis']]]);expect(p.fout).toEqual([])});

/* weinig invoeren: wat veel tijd kost is weg, wat al is opgeslagen blijft */
test('koeien bijhouden is weg, een lopende wachttijd blijft in beeld tot hij voorbij is',async({browser})=>{
  const beh=(id,nr,uur,wm,wv)=>({id,k:'beh',nr,mid:'Middel '+id,t:new Date(Date.now()-uur*36e5-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,16),wm,wu:'d',wv,n:'',u:1});
  const p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},km:1,cgk:250,u:1},{...koe(12),g:'2026-09-01',i:'2026-11-20',p:true,cg:900,la:3},koe(48),beh('A','12',24,5,9),beh('B','48',72,1,20),beh('C','12',24*40,2,5)]);
  const w=p.locator('.warn');await expect(w.locator('h2')).toHaveText(['Melk apart houden','Wachttijd vlees loopt nog']);await expect(w.locator('button')).toHaveCount(2);await expect(w.locator('button',{hasText:'Middel A'})).toContainText(/melk tot .*vlees tot/);await expect(w.locator('button',{hasText:'Middel B'})).not.toContainText('melk tot');
  await expect(p.locator('main')).not.toContainText(/nsemin|Celgetal|Drachtig|Behandeling noteren/);await foto(p,'mi-vandaag');await w.locator('button').first().click();await expect(p.locator('#dlg')).toContainText('Wachttijd vlees');await expect(p.locator('#dlg input')).toHaveCount(0);await p.locator('[data-a="dicht"]').click();
  await p.locator('#n [data-t="vee"]').click();await expect(p.locator('.warn button')).toHaveCount(2);await expect(p.locator('main')).not.toContainText(/nsemin|elgetal|Drachtig/);await p.locator('#kl [data-a="open"]',{hasText:'12'}).click();await expect(p.locator('#dlg')).toContainText('Middel A');await expect(p.locator('#dlg')).not.toContainText(/Middel C|nsemin|elgetal|rachtig/);
  await p.locator('#dlg [data-a="edit"]').click();await p.fill('#f-nm','Bertha');await p.locator('#ff button.p').click();await inst(p);await expect(p.locator('#s-km')).toHaveCount(0);await p.locator('#sf button.p').click();
  const l=await lokaal(p);expect(l.find(x=>x.id==='koe-12')).toMatchObject({nm:'Bertha',i:'2026-11-20',p:true,cg:900});expect(l.filter(x=>x.k==='beh'&&!x.del)).toHaveLength(3);
  await p.clock.setFixedTime(new Date(Date.now()+6*864e5));await p.reload();await p.locator('#n [data-t="vandaag"]').click();await expect(w.locator('h2')).toHaveText('Wachttijd vlees loopt nog');await p.clock.setFixedTime(new Date(Date.now()+30*864e5));await p.reload();await expect(p.locator('main h1')).toBeVisible();await expect(w).toHaveCount(0);expect(p.fout).toEqual([])});

const dagen=n=>{const d=new Date();d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const rant={id:'r1',k:'rant',t:'Melkkoeien',d:'2026-12-01',n:100,nu:100,hand:true,kg:[],r:[['Kuil 1e snede',400,910,20,1],['Maïskuil',350,975,10,1],['Sojaschroot',880,1150,1,1]].map(([t,ds,vem,kg,b])=>({t,ds,vem,dvp:60,oeb:0,kg,b})),u:1};
const naarK=async p=>{await p.locator('#n [data-t="voer"]').click();await p.locator('[data-a="vsel"][data-v="kuil"]').click()};
test('kuil uit het rantsoen: alleen de hoeveelheid, dieren en kilo\'s komen vanzelf',async({browser})=>{
  const p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1},rant]),kuil=async t=>(await soort(p,'kuil')).find(x=>x.t===t);await naarK(p);await p.locator('[data-a="kuiln"]').click();
  await expect(p.locator('#dlg [data-a="rkuil"]')).toHaveCount(2);await foto(p,'mi-kies');await p.locator('[data-a="rkuil"]',{hasText:'Maïskuil'}).click();await expect(p.locator('#ff input:visible')).toHaveCount(5);await expect(p.locator('#f-n')).toHaveCount(0);await foto(p,'mi-kuil');
  await p.locator('#ff button.p').click();await expect(p.locator('#fe')).toContainText('hoeveelheid');await p.fill('#f-ton','70');await p.locator('#ff button.p').click();
  expect(await kuil('Maïskuil')).toMatchObject({s:'m',ds:35,vem:975,n:100,kg:3.5,ton:70,use:true,d:dagen(0)});await expect(p.locator('main')).toContainText('over 200 dagen');await expect(p.locator('main')).toContainText('Volgens je rantsoen 100 dieren');await foto(p,'mi-kuilen');
  /* een andere kuil mag zonder dieren, en krijgt ze alsnog als de naam in het rantsoen staat */
  await p.locator('[data-a="kuiln"]').click();await p.locator('[data-a="kuila"]').click();await p.fill('#f-t','Hooi achter');await p.fill('#f-ds','80');await p.fill('#f-l','10');await p.fill('#f-h','2');await p.fill('#f-b','5');await p.locator('#ff button.p').click();
  await expect(p.locator('main')).toContainText('einddatum nog niet bekend');await p.locator('.kuil',{hasText:'Hooi achter'}).locator('[data-a="edit"]').click();await p.fill('#f-t','Kuil 1e snede');await p.locator('#ff button.p').click();expect(await kuil('Kuil 1e snede')).toMatchObject({n:100,kg:8,l:10});
  expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect(p.fout).toEqual([])});
test('kuil wijzigen: telt verder vanaf vandaag, en oude maten blijven kloppen',async({browser})=>{
  const k=x=>({k:'kuil',s:'g',op:'s',ds:40,n:100,kg:5,u:1,vem:900,...x}),p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1},k({id:'a',t:'Oud',ton:100,t0:100,d:dagen(-20),use:true}),k({id:'b',t:'Dicht',ton:60,t0:60,d:dagen(-90),use:false}),k({id:'c',t:'Maten',op:'r',l:40,l0:40,h:2,b:9,b2:6,eigen:200,d:dagen(-10),use:true})]),K=async()=>Object.fromEntries((await soort(p,'kuil')).map(x=>[x.id,x]));await naarK(p);
  const open=i=>p.locator(`[data-a="edit"][data-id="${i}"]`).click(),ok=()=>p.locator('#ff button.p').click();
  await open('a');await expect(p.locator('#f-ton')).toHaveValue('90');await p.fill('#f-ds','41');await ok();expect((await K()).a).toMatchObject({ton:100,d:dagen(-20),ds:41,vem:900,n:100,kg:5});
  await open('a');await p.fill('#f-ton','80');await ok();expect((await K()).a).toMatchObject({ton:80,t0:100,d:dagen(0)});
  await open('b');await p.locator('#f-use').check();await ok();expect((await K()).b).toMatchObject({ton:60,d:dagen(0),use:true});
  await open('c');await expect(p.locator('#f-b2')).toHaveValue('6');await expect(p.locator('#f-l')).toHaveValue('38,3');await ok();expect((await K()).c).toMatchObject({l:40,b2:6,d:dagen(-10)});expect(p.fout).toEqual([])});
/* rantsoenen koppelen: stallen heten net anders dan in de pdf, en groepen kunnen een eigen rantsoen hebben */
const rv_=(id,t,x={})=>({...rant,id,t,hand:false,...x}),rvK=(nr,x)=>({...koe(nr),...x}),rvD=(...l)=>[{id:'inst',k:'inst',mod:{vee:1},st:[{id:'o',t:'Stal Oost 2'},{id:'w',t:'Stal West'}],u:1},{id:'va',k:'groep',t:'Vaarzen',n:4,w:'',log:[],u:1},
  ...[1,2,3].map(i=>rvK(i,{mlk:30,sg:'o',...(i===3?{gr:'va'}:{})})),...[4,5].map(i=>rvK(i,{mlk:28,sg:'w'})),rvK(6,{dr:'2026-12-20'}),...l];
test('rantsoen: zien en kiezen voor welke stal of groep het is',async({browser})=>{
  const p=await nieuw(browser,null,null,rvD(rv_('ra','Melkgevend 2 oost'),rv_('rb','Mengsel B'),rv_('rc','Zelf geteld',{hand:true,nu:77}))),R=async t=>(await soort(p,'rant')).find(x=>x.t===t),m=p.locator('main'),open=async t=>{await m.locator('[data-a="rkies"]',{hasText:t}).click();await uitkl(p);await m.locator('[data-a="rvoor"]').click()},vak=t=>p.locator('#rvf label',{hasText:t}).locator('input'),op=()=>p.locator('#rvf button.p').click();
  await p.locator('#n [data-t="voer"]').click();await m.locator('[data-a="rkies"]',{hasText:'oost'}).click();await expect(m).toContainText('Voor Stal Oost 2');
  await m.locator('[data-a="rkies"]',{hasText:'Mengsel B'}).click();await expect(m).toContainText('Nog niet gekoppeld');await foto(p,'rv-leeg');
  /* een stal en een groep met losse dieren erbij: 2 koeien in West, koe 3 en 4 dieren zonder nummer */
  await open('Mengsel B');await expect(p.locator('#rvf label',{hasText:'Stal Oost 2'})).toContainText('nu bij Melkgevend 2 oost');await vak('Stal West').check();await vak('Vaarzen').check();await foto(p,'rv-kiezen');await op();
  await expect(m).toContainText('Voor Stal West, Vaarzen');expect((await R('Mengsel B')).nu).toBe(7);await foto(p,'rv-klaar');
  /* koe 3 telt niet meer bij haar stal */expect((await R('Melkgevend 2 oost')).nu).toBe(2);
  /* zelf ingevuld blijft staan, tot je het laat meelopen */
  await open('Zelf geteld');await vak('Droge koeien').check();await op();expect((await R('Zelf geteld')).nu).toBe(77);await m.locator('[data-a="rtel"]').click();expect((await R('Zelf geteld')).nu).toBe(1);
  /* los maken, en in een andere stal kiezen haalt hem bij de eerste weg */
  await open('Mengsel B');await vak('Vaarzen').uncheck();await vak('Stal Oost 2').check();await op();expect((await R('Mengsel B')).nu).toBe(5);await m.locator('[data-a="rkies"]',{hasText:'Melkgevend 2 oost'}).click();await expect(m).toContainText('Nog niet gekoppeld');
  await open('Mengsel B');await vak('Stal West').uncheck();await op();expect((await R('Mengsel B')).nu).toBe(3);await expect(m).not.toContainText('Stal West');
  expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect(p.fout).toEqual([])});
test('rantsoen koppelen zonder melkstallen, en brok volgens het rantsoen van de groep',async({browser})=>{
  const l=rvD(rv_('ra','Mengsel A'),rv_('rb','Mengsel B',{r:rant.r.map(x=>({...x,kg:x.kg/2}))})).map(x=>x.id==='inst'?{...x,st:[]}:x.k==='koe'?{...x,sg:''}:x),p=await nieuw(browser,null,null,l),m=p.locator('main'),kies=async(r,t)=>{await m.locator('[data-a="rkies"]',{hasText:r}).click();await uitkl(p);await m.locator('[data-a="rvoor"]').click();await p.locator('#rvf label',{hasText:t}).locator('input').check();await p.locator('#rvf button.p').click()};
  await p.locator('#n [data-t="voer"]').click();await kies('Mengsel A','Alle melkkoeien');await kies('Mengsel B','Vaarzen');const R=await soort(p,'rant');expect(R.map(x=>[x.t,x.nu]).sort()).toEqual([['Mengsel A',4],['Mengsel B',5]]);
  await p.locator('[data-a="vsel"][data-v="curve"]').click();const nd=async nr=>parseFloat((await m.locator('.bl .br',{has:p.locator('u',{hasText:new RegExp('^'+nr+'$')})}).locator('span').nth(1).innerText()).replace(',','.'));expect(await nd(3)).toBeGreaterThan(await nd(1));expect(p.fout).toEqual([])});

test('kuilen uit een lijst: geen dieren invullen, het rantsoen vult ze aan',async({browser})=>{
  const p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1},rant]);await naarK(p);await p.locator('[data-a="haal"]').click();await p.fill('#h-p','Naam;Ton;DS\nKuil 1e snede;120;41\nLuzerne;30;45');await p.locator('[data-a="hplak"]').click();await p.locator('[data-a="hneem"]').click();
  const K=Object.fromEntries((await soort(p,'kuil')).map(x=>[x.t,[x.n,x.kg]]));expect(K).toEqual({'Kuil 1e snede':[100,8],Luzerne:[null,null]});expect(p.fout).toEqual([])});

/* kleine pdf met tekst op vaste plekken: [x, y, tekst] per bladzijde */
const pdfje=B=>{const o=[],z=t=>t.replace(/[()\\]/g,'\\$&');o[1]='<</Type/Catalog/Pages 2 0 R>>';o[2]=`<</Type/Pages/Count ${B.length}/Kids[${B.map((_,i)=>`${4+2*i} 0 R`).join(' ')}]>>`;o[3]='<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>';
  B.forEach((b,i)=>{const t=b.map(([x,y,t])=>`BT /F 8 Tf ${x} ${y} Td (${z(t)}) Tj ET`).join('\n');o[4+2*i]=`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</F 3 0 R>>>>/Contents ${5+2*i} 0 R>>`;o[5+2*i]=`<</Length ${t.length}>>stream\n${t}\nendstream`});
  let u='%PDF-1.4\n';const at=[];for(let i=1;i<o.length;i++){at[i]=u.length;u+=`${i} 0 obj\n${o[i]}\nendobj\n`}const x=u.length;u+=`xref\n0 ${o.length}\n0000000000 65535 f \n${at.slice(1).map(a=>String(a).padStart(10,'0')+' 00000 n \n').join('')}trailer<</Size ${o.length}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`;return Buffer.from(u,'latin1')};
/* verzonnen uitslag in de opbouw van Eurofins Agro: links en rechts een tabel, soms met de waarde per kg product ervoor */
const uitslagPdf=({nm='proefkuil',od='04-06-2026',w={},bex=true,jong=true}={})=>{const v={ds:400,bz:12.5,vem:750,as:160,nh:18,re:150,su:30,...w},k=q=>String(q).replace('.',','),rij=(y,a,b)=>[...a,...b].map(([x,t])=>[x,y,t]),L=(n,p,d,s,g)=>[[102,n],...(p===''?[]:[[162,k(p)]]),...(d===''?[]:[[192,k(d)]]),[252,s],[312,k(g)]],R=(n,d,s,g)=>[[342,n],[432,k(d)],[492,s],[552,k(g)]];
  return pdfje([[[102,763,'Voederwaardeonderzoek'],[369,763,'Testlab'],[102,752,'Gras ingekuild'],[369,748,'Ergens'],[102,740,nm],[102,591,'Oogstdatum:'],[222,591,od],[354,591,'Kopie'],
    ...rij(535,L('DS',v.ds,'','300-500',390),R('Ruw as',v.as,'100-130',118)),...rij(498,L('Boterzuur','',v.bz,'< 3,0',1.9),R('NH3-fractie (%RE)',v.nh,'< 9',7)),...rij(460,L('Melkzuur','',40,'30-70',52),R('Ruw eiwit',v.re,'160-190',170)),...rij(442,L('VEM 2022',290,v.vem-25,'860-920',880),R('Ruw eiwit totaal',v.re+12,'170-210',190)),...rij(423,L('VEM',300,v.vem,'880-940',905),R('Suiker',v.su,'40-100',70)),...rij(385,L('DVE+',20,50,'60-80',66),R('NDF',480,'420-500',450)),...rij(367,L('OEB+',22,55,'40-80',60),[]),...rij(348,L('OEB+ 2 uur',30,77,'40-95',80),[])],
   [[102,802,nm],...(jong?[[342,600,'boterzuurgehaltes is het raadzaam om de kuil aan jongvee'],[102,595,'Tekst uit de andere kolom'],[342,590,'of droogstaande koeien te voeren.']]:[])],
   [[102,802,nm],...(bex?[[102,735,'Lengte (m)'],[192,735,'30,0'],[102,716,'Breedte (m)'],[192,716,'8,0'],[102,697,'Hoogte (m)'],[192,697,'1,50'],[102,660,'Dichtheid (kg/m3)'],[192,660,'600'],[252,660,'240'],[102,641,'Hoeveelheid (ton)'],[192,641,'216,0'],[252,641,'86,4'],[342,585,'Opslag:'],[432,585,'Rijkuil'],[342,566,'Gronddek, toplaag?'],[432,566,'Ja']]:[]),[102,463,'Datum monstername'],[222,463,'10-08-2026']]])};
const leesUit=async(p,o)=>{await p.locator('#n [data-t="voer"]').click();await p.locator('[data-a="vsel"][data-v="kuil"]').click();await p.locator('[data-a="haal"]').click();await p.setInputFiles('#hf',{name:'uitslag.pdf',mimeType:'application/pdf',buffer:uitslagPdf(o)});await expect(p.locator('#dlg')).toContainText('Kuiluitslag gevonden')};

test('kuiluitslag: bij de goede kuil, met een beoordeling',async({browser})=>{
  const k=(id,t,x)=>({id,k:'kuil',t,s:'g',op:'s',ds:40,ton:60,t0:60,d:dagen(0),use:false,n:null,kg:null,u:1,...x}),p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1},rant,k('a','Kuil 1e snede',{od:'2026-06-02',n:100,kg:8}),k('b','Andere',{od:'2026-08-20'})]),K=async()=>Object.fromEntries((await soort(p,'kuil')).map(x=>[x.id,x]));
  await leesUit(p);await expect(p.locator('#u-k')).toHaveValue('a');await expect(p.locator('#u-m')).toBeChecked();await expect(p.locator('#dlg')).toContainText('86,4 ton');await foto(p,'u-kies');await p.locator('[data-a="usneem"]').click();
  let q=await K();expect(q.a).toMatchObject({ds:40,vem:750,ton:86.4,l:30,b:8,h:1.5,eigen:240,gd:true,op:'r',od:'2026-06-04'});expect(q.a.us).toMatchObject({od:'2026-06-04',md:'2026-08-10',nm:'proefkuil',jd:1});
  expect(q.a.us.v).toEqual({ds:[400,300,500],as:[160,100,130],bz:[12.5,null,3],nh:[18,null,9],mz:[40,30,70],re:[150,160,190],vem22:[725,860,920],ret:[162,170,210],vem:[750,880,940],su:[30,40,100],dve:[50,60,80],ndf:[480,420,500],oeb:[55,40,80]});expect(q.b.us).toBeUndefined();
  await naarK(p);const s=p.locator('section.kuil',{hasText:'Kuil 1e snede'});await expect(s).toContainText('Beoordeling: slecht');await expect(s).toContainText('jongvee en droogstaande koeien');await s.locator('summary').first().click();await expect(s).toContainText('Boterzuur 12,5, streven is onder 3. Ammoniakfractie 18%, streven is onder 9');await expect(s).toContainText('Ruw as 160, streven is 100-130');await expect(s).toContainText('Bestrijd mollen');await p.waitForTimeout(300);if(process.env.PLAAT)await s.screenshot({path:process.env.PLAAT+'/u-kaart.png'});expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  /* zit hij in het rantsoen, dan staat het daar ook */
  await p.locator('[data-a="vsel"][data-v="rant"]').click();await expect(p.locator('main .err')).toContainText('Kuil 1e snede is slecht beoordeeld');await foto(p,'u-rantsoen');expect(p.fout).toEqual([])});

test('kuiluitslag: nieuwe kuil, een goede uitslag, en zonder opgemeten voorraad',async({browser})=>{
  const p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1},{id:'oud',k:'kuil',t:'Oude kuil',s:'g',op:'r',ds:35,ton:50,t0:50,d:dagen(0),use:false,od:'2025-06-01',u:1}]),goed={vem:905,bz:1,nh:6,as:105,re:170,su:80};
  await leesUit(p,{w:goed,jong:false});await expect(p.locator('#u-k')).toHaveValue('');await expect(p.locator('#u-t')).toHaveValue('Proefkuil');await p.locator('[data-a="usneem"]').click();
  const s=p.locator('section.kuil',{hasText:'Proefkuil'});await expect(s).toContainText('Beoordeling: goed');await expect(s).toContainText('86,4 ton');await expect(s).not.toContainText('Volgende keer');
  await leesUit(p,{w:{...goed,as:130},bex:false,nm:'tweede'});await p.locator('#u-k').selectOption('');await expect(p.locator('#u-t')).toHaveValue('Tweede');await p.locator('[data-a="usneem"]').click();await expect(p.locator('#f-vem,#f-ds').first()).toHaveValue('40');await p.fill('#f-ton','20');await p.locator('#ff button.p').click();
  const t=p.locator('section.kuil',{hasText:'Tweede'});await expect(t).toContainText('Beoordeling: matig');expect((await soort(p,'kuil')).find(x=>x.t==='Tweede')).toMatchObject({ton:20,vem:905,od:'2026-06-04'});expect(p.fout).toEqual([])});

test('laadlijst delen met de loonvoerder: alleen de lijst, en een melding als hij niet meer klopt',async({browser})=>{
  const K={k:'kuil',op:'s',ds:35,ton:60,t0:60,d:dagen(-10),use:true,n:null,kg:null,u:1},p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1},{...rant,id:'ra',t:'Stal Oost',nt:'Geheime notitie',r:rant.r.map(x=>x.t==='Maïskuil'?{...x,t:'Maïs Veldkamp'}:x.t==='Sojaschroot'?{...x,b:0}:x)},{...rant,id:'rb',t:'Stal West',nu:60,n:60,r:rant.r.slice(0,1)},{...K,id:'a',t:'Achter de schuur',s:'m',si:'s1',al:['maisveldkamp']},{id:'s1',k:'silo',t:'Silo 2',op:'s',l:40,b:8,w:2,u:1},koe(4711)]);
  await metDelen(p);await p.reload();const naarR=async()=>{await p.locator('#n [data-t="voer"]').click();await p.locator('[data-a="vsel"][data-v="rant"]').click()},k=p.locator('#dlg button[data-a="pdeel"]'),aantal=async(id,n)=>{const e=p.locator(`[data-rn="${id}"]`);if(!await e.count())await p.locator(`.chips [data-id="${id}"]`).click();await uitkl(p);await e.fill(String(n));await e.press('Tab')};
  await naarR();await expect(p.locator('#rlb')).toHaveCount(0);await p.locator('[data-a="rdeel"]').click();await expect(p.locator('#dlg input[type=checkbox]:checked')).toHaveCount(2);await p.fill('#dlg [data-rl="van"]','Hoeve Test');await p.fill('#dlg [data-rl="n"]','Eerst de maïs');await expect(k).toBeVisible();await foto(p,'rl-delen');
  await foto(p.locator('#o-img img'),'rl-plaatje');
  await k.click();const g=await p.evaluate(()=>gedeeld);expect(g.n).toBe(1);expect(g.naam).toContain('laadlijst');expect(g.t).toBeUndefined();
  /* de tekst is er voor een toestel dat geen plaatje kan delen */
  await p.evaluate(()=>{navigator.clipboard.writeText=async t=>{window.kop=t}});await p.locator('#dlg [data-a="dkop"]').click();const tk=await p.evaluate(()=>kop);for(const w of['Hoeve Test','Eerst de maïs','Stal Oost, 100 dieren','Kuil 1e snede: 2.000 kg, weger op 2.000','Maïs Veldkamp: 1.000 kg, weger op 3.000 (Achter de schuur, Silo 2)','Stal West, 60 dieren'])expect(tk).toContain(w);expect(tk).not.toMatch(/Geheim|4711|Soja|vem|http/);
  await p.locator('#dlg [data-a="dicht"]').click();await expect(p.locator('#rlb')).toHaveCount(0);
  /* links die al verstuurd zijn blijven werken, zonder account */
  const q=await nieuw(browser),oud=(u,L)=>q.evaluate(([u,L])=>{const w=schrijver();w.v(1);w.v(u);w.t('Hoeve Test');w.t('');w.v(L.length);for(const[i,t,n,R]of L){w.v(i);w.t(t);w.v(n);w.t('');w.v(R.length);for(const[a,kg,k]of R){w.t(a);w.v(kg*100);w.t(k)}}return'/#r='+w.uit()},[u,L]),
    een=await oud(9e7,[[1,'Stal Oost',100,[['Kuil 1e snede',2000,''],['Maïs Veldkamp',1000,'Achter de schuur, Silo 2']]],[2,'Stal West',60,[['Kuil 1e snede',1200,'']]]]),twee=await oud(9e7+60,[[1,'Stal Oost',106,[['Kuil 1e snede',2120,'']]]]);await q.goto(een);await q.reload();const m=q.locator('main');await expect(m.locator('h1')).toHaveText('Laadlijst');await expect(m).toContainText('Hoeve Test');await expect(m).toContainText('Achter de schuur, Silo 2');await expect(m.locator('.ll').first().locator('>*')).toHaveText(['Laden','kg','op de weger','Kuil 1e snede','2.000','2.000',/Maïs Veldkamp/,'1.000','3.000']);await expect(q.locator('#n')).toBeHidden();await expect(q.locator('#rlb')).toHaveCount(0);await foto(q,'rl-ontvanger');
  /* een ander aantal dieren: melding bij Voer en op Vandaag */
  await aantal('ra',104);await expect(p.locator('#rlb')).toContainText('Stal Oost: nu 104 dieren, gedeeld met 100');await foto(p,'rl-melding');await p.locator('#n [data-t="vandaag"]').click();await expect(p.locator('#rlb')).toBeVisible();await p.locator('[data-a="rlz"]').click();await expect(p.locator('#rlb')).toHaveCount(0);
  await naarR();await aantal('ra',106);await p.locator('[data-a="rlo"]').click();await expect(p.locator('#dlg [data-rl="n"]')).toHaveValue('Eerst de maïs');await p.locator('#dlg input[data-rl="rb"]').uncheck();await expect(k).toBeVisible();await k.click();await expect(p.locator('#rlb')).toHaveCount(0);
  await q.goto(twee);await q.reload();await expect(m).toContainText('106 dieren');await expect(m).not.toContainText('Stal West');await expect(q.locator('#rlb')).toHaveCount(0);
  await q.goto(een);await q.reload();await expect(q.locator('#rlb')).toContainText('nieuwere voor Stal Oost.');await q.locator('#rlb a').click();await expect(m).toContainText('106 dieren');await q.locator('[data-a="rlx"]').click();await expect(q.locator('#n')).toBeVisible();
  /* een afgebroken link en een verwijderd rantsoen */
  await q.goto('/#r=AQAA');await q.reload();await expect(q.locator('#toast')).toContainText('niet compleet');
  await p.locator('#dlg [data-a="dicht"]').click();await p.locator('.chips [data-id="rb"]').click();await p.locator('summary',{hasText:'Voederwaarde en voorraad'}).click();await p.locator('[data-a="rwis"]').click();await expect(p.locator('#rlb')).toContainText('Stal West is verwijderd');await p.locator('[data-a="rlz"]').click();await expect(p.locator('#rlb')).toHaveCount(0);expect([...p.fout,...q.fout]).toEqual([])});

test('laadlijst op een toestel dat geen plaatje kan delen: de lijst als tekst, zonder link',async({browser})=>{
  const p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1},rant]);await p.evaluate(()=>{navigator.canShare=undefined});await p.locator('#n [data-t="voer"]').click();await p.locator('[data-a="rdeel"]').click();const w=p.locator('#dl-w');await expect(w).toBeVisible();await expect(p.locator('#dl-u')).toContainText('als tekst');
  const t=new URL(await w.getAttribute('href')).searchParams.get('text');expect(t).toContain('Melkkoeien, 100 dieren');expect(t).toContain('Kuil 1e snede: 2.000 kg');expect(t).not.toContain('http');expect(p.fout).toEqual([])});

test('gedeelde laadlijst volgt de stal of groep van het rantsoen',async({browser})=>{
  const K=(nr,x)=>({...koe(nr),mlk:30,mlkd:dagen(-3),...x}),st=[{id:'s1',t:'Oost',ra:'Melkgevend 1'},{id:'s2',t:'West',ra:'Melkgevend 2'}],p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},st,u:1},{...rant,id:'ra',t:'Melkgevend 1',hand:false,nu:3},{...rant,id:'rb',t:'Melkgevend 2',hand:false,nu:1},{id:'g1',k:'groep',t:'Vaarzen',w:'',n:0,log:[],u:1},K(1,{sg:'s1'}),K(2,{sg:'s1'}),K(3,{sg:'s1'}),K(4,{sg:'s2'})]);
  await metDelen(p);await p.reload();const k=p.locator('#dlg button[data-a="pdeel"]'),b=p.locator('#rlb'),deel=async()=>{await k.click();await p.evaluate(()=>{navigator.clipboard.writeText=async t=>{window.kop=t}});await p.locator('#dlg [data-a="dkop"]').click();const t=await p.evaluate(()=>kop);await p.locator('#dlg [data-a="dicht"]').click();return[...t.matchAll(/^(.+), (\d+) dier(?:en)?, voor (.+)$/gm)].map(m=>[m[1],+m[2],m[3]])};
  await p.locator('#n [data-t="voer"]').click();await p.locator('[data-a="rdeel"]').click();await expect(k).toBeVisible();await foto(p.locator('#o-img img'),'rl-voor');expect(await deel()).toEqual([['Melkgevend 1',3,'Oost'],['Melkgevend 2',1,'West']]);await expect(b).toHaveCount(0);
  /* een koe naar de andere stal verandert twee lijsten */
  await p.evaluate(c=>put([c],''),K(3,{sg:'s2'}));await expect(b).toContainText('Melkgevend 1: nu 2 dieren, gedeeld met 3');await expect(b).toContainText('Melkgevend 2: nu 2 dieren, gedeeld met 1');await p.locator('[data-a="rlo"]').click();await expect(k).toBeVisible();expect((await deel()).map(x=>x[1])).toEqual([2,2]);await expect(b).toHaveCount(0);
  /* een lege groep erbij verandert alleen waar het heen moet */
  await uitkl(p);await p.locator('[data-a="rvoor"]').click();await p.locator('[data-rv="G:g1"]').check();await p.locator('#rvf button.p').click();await expect(b).toContainText('Melkgevend 1: de laadlijst is veranderd');await p.locator('[data-a="rlo"]').click();await expect(k).toBeVisible();expect((await deel())[0]).toEqual(['Melkgevend 1',2,'Oost, Vaarzen']);await expect(b).toHaveCount(0);expect(p.fout).toEqual([])});

test('voer uit het rantsoen aan een bestaande kuil koppelen',async({browser})=>{
  const k=(id,t,x)=>({id,k:'kuil',t,s:'m',op:'s',ds:35,ton:60,t0:60,d:dagen(-10),use:true,n:null,kg:null,u:1,...x}),p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1},{...rant,r:rant.r.map(x=>x.t==='Maïskuil'?{...x,t:'Maïs Veldkamp (2026)'}:x)},{...rant,id:'r2',t:'Vaarzen',n:20,nu:20,r:[rant.r[0]]},k('a','Achter de schuur'),k('b','Veldkamp oogst',{ton:80}),k('c','Voorjaar gras',{s:'g'}),k('leeg','Oude maïs',{ton:10,n:100,kg:50})]),K=async()=>Object.fromEntries((await soort(p,'kuil')).map(x=>[x.id,x]));
  const rij=p.locator('.kuil .it',{hasText:'Maïs Veldkamp'}),open=async()=>{await p.locator('#n [data-t="voer"]').click();await p.locator('[data-a="vsel"][data-v="rant"]').click();if(!await rij.isVisible())await p.locator('summary',{hasText:'Voederwaarde en voorraad'}).click()};
  await open();await rij.getByRole('button',{name:'Voorraad invullen'}).click();const l=p.locator('#dlg .vk');await expect(l).toHaveCount(4);await expect(l.first()).toContainText('Veldkamp oogst');await expect(l.first()).toContainText('lijkt hierop');await expect(l.last()).toContainText('Nieuwe kuil');await foto(p,'kies-partij');
  await l.last().click();await expect(p.locator('#f-t')).toHaveValue('Maïs Veldkamp (2026)');await p.locator('#dlg [data-a="dicht"]').first().click();
  await rij.getByRole('button').click();await l.first().click();let q=await K();expect(q.b).toMatchObject({al:['maisveldkamp'],n:100,kg:3.5,ton:80,d:dagen(0)});expect(q.a.al).toBeUndefined();
  await open();await expect(rij).toContainText('Veldkamp oogst, op');await foto(p,'kies-na');
  /* toch een andere: de eerste telt niet meer af en houdt wat er ligt */
  await rij.getByRole('button',{name:'Andere kuil'}).click();await expect(l.first()).toContainText('nu gekozen');await l.nth(1).click();q=await K();expect(q.b).toMatchObject({al:[],n:null,kg:null,ton:80});expect(q.a).toMatchObject({al:['maisveldkamp'],n:100,kg:3.5});
  await p.reload();await open();await expect(rij).toContainText('Achter de schuur, op');
  /* een nieuwe kuil met de naam uit het rantsoen neemt het over */
  await rij.getByRole('button',{name:'Andere kuil'}).click();await l.last().click();await p.fill('#f-ton','30');await p.locator('#ff button.p').click();q=await K();expect(q.a).toMatchObject({n:null,kg:null,ton:60});expect(Object.values(q).find(x=>x.ton===30)).toMatchObject({n:100,kg:3.5});
  /* wisselen tussen rantsoenen blijft werken naast het kiezen van een kuil */
  const R=p.locator('.chips [data-id="r2"]');await p.locator('[data-a="vsel"][data-v="rant"]').click();await R.click();await expect(p.locator('#dlg')).toBeHidden();await expect(R).toHaveAttribute('aria-pressed','true');await expect(p.locator('section.kuil h2')).toHaveText('Vaarzen');expect(p.fout).toEqual([])});
test('werk noteren is weg, gedaan werk blijft te zien en komt van de werkkaart',async({browser})=>{
  const p=await kaart(browser,[vlak('Noord',0,0,200,200),{id:'w1',k:'werk',pid:'Noord',s:'Mest uitrijden',d:'2026-05-01',hv:25,eh:'m³',u:5},{id:'o1',k:'opdr',s:'Maaien',eh:'',d:'2026-06-01',pp:[['Noord',null]],u:5}]);
  await tikOp(p,'Noord');await expect(p.locator('#pn .row button')).toHaveText(['×','Meer info','Wijzigen']);await p.evaluate(()=>{const b=document.createElement('button');b.dataset.a='open';b.dataset.id='o1';document.querySelector('main').append(b);b.click();b.remove()});await p.locator('[data-a="ook"]').click();
  await tikOp(p,'Noord');await p.locator('#pn [data-a="pmeer"]').click();await expect(p.locator('#dlg .log li')).toHaveCount(2);await expect(p.locator('#dlg .log')).toContainText('loonwerker');await expect(p.locator('#dlg .log button')).toHaveCount(0);await foto(p,'mi-werk');expect(p.fout).toEqual([])});
test('vee: de pdf van het register openen in de app, ook met veel bladzijden',async({browser})=>{
  const vp=Array.from({length:150},(_,i)=>({id:'v'+i,k:'vp',d:'2026-12-'+String(1+i%28).padStart(2,'0'),w:'x'+i,wt:'Stal '+i,ub:'',dr:Array.from({length:12},(_,j)=>['koe-'+(100+j),String(100+j),'NL 12345678'+j%10,'Stal 2','','']),u:1+i}));
  const p=await nieuw(browser,null,null,[...veeD().map(x=>x.nr==='12'?{...x,w:'p1',wt:'Lange stuk',wd:'2026-12-28'}:x),...vp]);await veeT(p);await viaVeem(p,'[data-a="regd"]');await p.locator('[data-a="regop"]').click();
  const c=p.locator('#pdfv canvas');await expect(c.first()).toHaveAttribute('data-klaar','1');const n=await c.count();expect(n).toBeGreaterThan(5);await expect(c.last()).not.toHaveAttribute('data-klaar','1');expect(await c.first().evaluate(c=>{const d=c.getContext('2d').getImageData(0,0,c.width,300).data;let z=0;for(let i=0;i<d.length;i+=4)if(d[i]<90)z++;return z})).toBeGreaterThan(300);await foto(p,'pdf-open');
  await c.last().scrollIntoViewIfNeeded();await expect(c.last()).toHaveAttribute('data-klaar','1');await expect(c.first()).not.toHaveAttribute('data-klaar','1');await p.locator('#dlg').evaluate(e=>e.scrollTop=0);await expect(c.first()).toHaveAttribute('data-klaar','1');
  await c.first().click({position:{x:40,y:40}});expect(await c.first().evaluate(c=>c.clientWidth>innerWidth*1.8)).toBe(true);expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await foto(p,'pdf-groot');
  const[d]=await Promise.all([p.waitForEvent('download'),p.locator('[data-a="pdfbew"]').click()]);expect(d.suggestedFilename()).toMatch(/\.pdf$/);await p.locator('#dlg [data-a="regd"]').click();await expect(p.locator('#dlg h2')).toHaveText('Register van verplaatsingen');expect(p.fout).toEqual([])});

test('teelt: hele geschiedenis sinds 2009, ook als eerder tien jaar is opgehaald',async({browser})=>{
  const J=new Date().getFullYear(),tien=Object.fromEntries(Array.from({length:10},(_,i)=>[J-1-i,['Grasland, blijvend',265]]));
  const p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{akker:1},u:1},vlak('Kamp',0,0,200,200,{his:tien}),vlak('Ver',9000,0,200,200,{gew:'Grasland, blijvend',gj:J-1}),vlak('Weide',9000,300,200,200,{his:{[J-1]:['Grasland, blijvend',265],[J-2]:['Grasland, blijvend',265,1],[J-3]:['Snijmaïs',259,1,'Bieten, suiker-']}})]);await oudeKaart(p.context(),3000,1000);await p.goto('/#teelt');await p.reload();
  const tl=t=>p.locator('main .tl').filter({has:p.locator('b',{hasText:new RegExp('^'+t+'$')})}),dt=()=>p.locator('#dlg dt'),dd=()=>p.locator('#dlg dd');
  const toon=async t=>{if(await p.locator('#dlg').isVisible())await p.locator('#dlg [data-a="dicht"]').first().click();if(!await p.locator('#tg[open]').count())await p.locator('#tg>summary').click();await tl(t).locator('button').click();await p.locator('#dlg summary',{hasText:'Eerdere gewassen'}).click()};
  await toon('Weide');await expect(dt('Weide')).toHaveText([`${J-2} en ${J-1}`,String(J-3)]);await expect(dd('Weide')).toHaveText(['Blijvend grasland','Snijmaïs, deels Suikerbieten']);
  await p.locator('#dlg [data-a="dicht"]').first().click();await p.locator('#hisb').click();await expect(p.locator('#toast')).toContainText('Geschiedenis opgehaald');await expect(p.locator('main .empty')).toHaveCount(0);
  await toon('Kamp');await expect(dt('Kamp')).toHaveText(Array.from({length:J-2009},(_,i)=>String(J-1-i)));await expect(dd('Kamp').last()).toHaveText('Tarwe 2009');await foto(p,'teelt-his');
  /* geen opgave gevonden: dat staat er, en de app vraagt niet opnieuw om op te halen */
  await toon('Ver');await expect(dd('Ver').last()).toHaveText('Geen opgave gevonden');await expect(dt('Ver').last()).toHaveText(`2009 t/m ${J-2}`);
  await p.setViewportSize({width:320,height:568});expect(await past(p)).toBe(true);expect(p.fout).toEqual([])});
test('teelt: lijst voor RVO met gewascodes',async({browser})=>{
  const J=new Date().getFullYear(),d=new Date().getMonth()>7?1:0,y=J+d,P=(id,i,gew,gc,x)=>vlak(id,i*210,0,200,200,{gew,gc,gj:y-1,...x});
  const p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{akker:1},u:1},P('Aard',0,'Tarwe, winter-',233,{tl:{[y]:'Consumptieaardappelen'}}),P('Gras',1,'Grasland, blijvend',265),P('Poot',2,'Aardappelen, poot nak',2015,{tl:{[y]:'Pootaardappelen'}}),
    P('Ui',3,'Tarwe, winter-',233,{tl:{[y]:'Zaaiuien'},deel:1}),P('Eigen',4,'Tarwe, winter-',233,{tl:{[y]:'Iets raars'}}),P('Leeg',5,'Tarwe, winter-',233)]);
  await p.evaluate(()=>{location.hash='teelt'});await p.locator('[data-a="mplijst"]').click();const s=k=>p.locator('dialog section',{hasText:k}),r=t=>p.locator('dialog .tl').filter({has:p.locator('b',{hasText:new RegExp('^'+t+'$')})});
  await expect(r('Aard')).toContainText('2014 Aardappelen, consumptie');await expect(r('Aard')).toContainText(`RVO had in ${y-1}: 233 Tarwe, winter-`);
  await expect(s('Zelfde gewas').locator('b')).toHaveText(['Gras','Poot']);await expect(r('Poot')).toContainText('2015');
  await expect(s('Nog een gewas').locator('b')).toHaveText(['Leeg']);await expect(r('Eigen')).toContainText('Geen geldige gewascode');await expect(r('Ui')).toContainText('Gesplitst in deze app');
  await p.screenshot({path:'/tmp/lijst.png'});
  await r('Ui').locator('select').selectOption('6664');await expect(r('Ui')).toContainText('6664 Uien, rode zaai-');await expect(r('Ui').locator('select')).toHaveCount(0);
  expect((await lokaal(p)).find(x=>x.id==='Ui').tl[y]).toBe('Uien, rode zaai-');expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect(p.fout).toEqual([])});

test('teelt: grasland staat ingeklapt onder de andere gewassen',async({browser})=>{
  const y=new Date().getFullYear(),pe=(id,ha,g)=>({id,k:'perc',t:id,ha,tl:{[y]:g,[y+1]:g},u:1}),p=await nieuw(browser,null,null,[pe('Akker',4,'Wintertarwe'),pe('Zaad',2,'Graszaad'),pe('Leeg',1,''),pe('Wei',3,'Blijvend grasland'),pe('Kamp',2.5,'Tijdelijk grasland')]);
  await p.evaluate(()=>{location.hash='teelt'});const g=p.locator('#tg'),s=t=>p.locator('main .tl',{has:p.locator('b',{hasText:new RegExp('^'+t+'$')})}),kies=async(t,w)=>{await s(t).locator('button').click();await p.locator('#dlg [data-tl]').selectOption(w);await p.locator('#dlg [data-a="dicht"]').first().click()};
  await expect(g.locator('>summary')).toHaveText('Grasland 2 stukken, 5,5 ha');for(const t of['Akker','Zaad','Leeg'])await expect(s(t)).toBeVisible();for(const t of['Wei','Kamp'])await expect(s(t)).toBeHidden();
  /* open blijft open, ook na een wijziging, en wat geen gras meer is gaat naar de lijst erboven */
  await foto(p,'teelt-dicht');await g.locator('>summary').click();await expect(s('Wei')).toBeVisible();await foto(p,'teelt-open');await kies('Kamp','Snijmaïs');await expect(g.locator('>summary')).toHaveText('Grasland 1 stuk, 3 ha');await expect(s('Wei')).toBeVisible();await expect(g.locator('.tl')).toHaveCount(1);
  await g.locator('>summary').click();await expect(s('Wei')).toBeHidden();await expect(s('Kamp')).toBeVisible();expect(p.fout).toEqual([])});

const PCH={'access-control-allow-origin':'*'};
test('teelt: bewerking toevoegen voor meer land, op de tijdlijn en weer weg',async({browser})=>{
  const J=new Date().getFullYear(),pe=(id,g)=>({id,k:'perc',t:id,ha:4,tl:{[J]:g},u:1}),p=await nieuw(browser,null,null,[pe('Akker','Snijmaïs'),pe('Kamp','Snijmaïs'),{id:'w1',k:'werk',pid:'Akker',s:'Mest uitrijden',d:(J-1)+'-04-10',hv:25,eh:'m³',n:'',u:1}]);await p.evaluate(()=>{location.hash='teelt'});await p.locator(`[data-a="tj"][data-y="${J}"]`).click();
  await p.locator('[data-tv="Akker"]').click();const d=p.locator('#dlg');await expect(d).toContainText('25 m³ per ha');await d.locator('[data-a="bwn"]').click();await d.locator('button.p').click();await expect(d.locator('#fe')).toHaveText('Tik aan wat je gedaan hebt.');
  await d.getByText('Spuiten',{exact:true}).click();await d.locator('#bw-l summary').click();await d.getByLabel(/^Kamp/).check();await d.locator('button.p').click();
  await expect(d.locator('.log')).toContainText('Spuiten');await expect(d.locator('.tvg circle')).toHaveCount(1);await foto(p,'teelt-bewerking');const w=async()=>(await lokaal(p)).filter(x=>x.k==='werk'&&x.s==='Spuiten'&&!x.del).map(x=>x.pid).sort();expect(await w()).toEqual(['Akker','Kamp']);
  await d.getByRole('button',{name:/Spuiten van/}).click();await expect(d.locator('.log')).not.toContainText('Spuiten');expect(await w()).toEqual(['Kamp']);await d.locator('[data-a="dicht"]').click();await expect(p.locator('[data-tv="Kamp"]')).toContainText('1 bewerking');expect(p.fout).toEqual([])});

test('teelt: voortgang uit satellietbeelden, achter op de buurt, en beelden maar een keer ophalen',async({browser})=>{
  const c0=Date.UTC(2026,6,1,10),p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{akker:1},u:1},vlak('Bieten',0,0,200,200,{gew:'Bieten, suiker-',gj:2026})]),c=p.context();await c.clock.setSystemTime(c0);let n=0,stuk=true;
  /* groen per kleurwaarde: eigen akker is het kaartvak links, de buren rechts */
  const kleur=await p.evaluate(()=>{window.maak=(w,h,bb,g,b)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const k=c.getContext('2d'),v=x=>Math.round((x+.2)/1.2*255);k.fillStyle=`rgb(${v(b)},0,0)`;k.fillRect(0,0,w,h);const X=q=>(q-bb[0])/(bb[2]-bb[0])*w,Y=q=>(bb[3]-q)/(bb[3]-bb[1])*h,e=window.EIGEN;k.fillStyle=`rgb(${v(g)},0,0)`;k.fillRect(X(e[0]),Y(e[3]),X(e[2])-X(e[0]),Y(e[1])-Y(e[3]));return c.toDataURL('image/png').split(',')[1]}});
  const me=(await lokaal(p)).find(x=>x.id==='Bieten').g.coordinates[0],xs=me.map(q=>q[0]),ys=me.map(q=>q[1]),doos=[Math.min(...xs)-3e-4,Math.min(...ys)-2e-4,Math.max(...xs)+3e-4,Math.max(...ys)+2e-4];
  const dagen=['20260420','20260510','20260605','20260620','20260630'],hoe={20260420:[.15,.15],20260510:[.2,.2],20260605:[.42,.55],20260620:[.5,.75],20260630:[.6,.85]};
  await c.route('https://planetarycomputer.microsoft.com/**',async r=>{n++;if(stuk)return r.fulfill({status:500,headers:PCH});const u=new URL(r.request().url());if(u.pathname.includes('/search'))return r.fulfill({headers:PCH,json:{features:dagen.map(d=>({id:`S2A_MSIL2A_${d}T105051_R051_T31UGT_x`,properties:{'eo:cloud_cover':5}}))}});
    const m=/bbox\/([^/]+)\/(\d+)x(\d+)\.png/.exec(u.pathname),d=/MSIL2A_(\d{8})/.exec(u.searchParams.get('item'))[1];const b=await p.evaluate(([w,h,bb,e,q])=>{window.EIGEN=e;return window.maak(w,h,bb,...q)},[+m[2],+m[3],m[1].split(',').map(Number),doos,hoe[d]]);return r.fulfill({headers:PCH,contentType:'image/png',body:Buffer.from(b,'base64')})});
  const x0=xs[0],y0=ys[0],dx=(Math.max(...xs)-Math.min(...xs)),buur=Array.from({length:6},(_,i)=>{const a=x0+dx*1.4*(i%3+1),q=y0+(i>2?.0025:0);return{type:'Feature',id:'b'+i,properties:{gewas:'Bieten, suiker-',gewascode:256,category:'Bouwland',jaar:2026},geometry:{type:'Polygon',coordinates:[[[a,q],[a+dx,q],[a+dx,q+.0017],[a,q+.0017],[a,q]]]}}});
  await c.route('https://api.pdok.nl/rvo/**',r=>r.fulfill({headers:PCH,json:{type:'FeatureCollection',features:buur,links:[]}}));
  await p.evaluate(()=>{location.hash='teelt'});const rij=p.locator('[data-tv="Bieten"]');await expect(rij).toContainText('Satellietbeelden laden lukt nu niet');stuk=false;await rij.click();await p.locator('[data-a="tvo"]').click();
  await expect(p.locator('#dlg')).toContainText('Groeit dicht, achter op de buurt');await expect(p.locator('#dlg')).toContainText('beeld van di 30 jun');await expect(p.locator('#dlg')).toContainText('zelfde gewas in de buurt');await foto(p,'teelt-achter-d');await p.locator('#dlg [data-a="dicht"]').first().click();
  await expect(rij.locator('.fa.ac i.a')).toHaveCount(2);await expect(p.locator('#tvt')).toHaveText('1 akker blijft achter: Bieten');await foto(p,'teelt-achter');
  const voor=n;await p.reload();await p.evaluate(()=>{location.hash='teelt'});await expect(rij).toContainText('achter op de buurt');await p.waitForTimeout(300);expect(n).toBe(voor);expect(p.fout).toEqual([])});
test('teelt: uitgeklapt grasland blijft open als de app direct na de tik opnieuw tekent',async({browser})=>{
  const y=new Date().getFullYear(),pe=(id,g)=>({id,k:'perc',t:id,ha:3,tl:{[y]:g,[y+1]:g},u:1}),p=await nieuw(browser,null,null,[pe('Akker','Wintertarwe'),pe('Wei','Blijvend grasland')]);await p.evaluate(()=>{location.hash='teelt'});await p.locator('[data-a="tj"]').last().click();await expect(p.locator('#tg')).toHaveCount(1);
  const tik=()=>p.evaluate(()=>{document.querySelector('#tg>summary').click();const s=document.querySelector('[data-tl="Akker"]');s.value=s.value==='Wintertarwe'?'Zomertarwe':'Wintertarwe';s.dispatchEvent(new Event('change',{bubbles:true}));return document.querySelector('#tg').open});
  expect(await tik()).toBe(true);await expect(p.getByLabel(/op Wei$/)).toBeVisible();expect(await tik()).toBe(false);await expect(p.getByLabel(/op Wei$/)).toBeHidden();expect(p.fout).toEqual([])});

test('teelt: ook samengevoegd grasland en tijdelijk grasland zonder keuze zitten onder Grasland',async({browser})=>{
  const J=new Date().getFullYear(),d=new Date().getMonth()>7?1:0,y=J+d,pe=(id,ha,x)=>({id,k:'perc',t:id,ha,gj:y-1,u:1,...x}),p=await nieuw(browser,null,null,[{id:'l1',k:'land',t:'Proefweide',u:1},pe('a1',3.5,{ld:'l1',gew:'Grasland, blijvend'}),pe('a2',2.5,{ld:'l1',gew:'Overige gras, groenbemesting, vanggewas'}),pe('Voorbeeldkamp',5,{gew:'Grasland, tijdelijk'}),pe('Testakker',2,{gew:'Maïs, snij-',tl:{[y]:'Snijmaïs'}}),pe('Nieuw',1,{gew:'Maïs, snij-'})]);
  await p.evaluate(()=>{location.hash='teelt'});await expect(p.locator('#tg>summary')).toHaveText('Grasland 2 stukken, 11 ha');for(const t of['Voorbeeldkamp','Proefweide'])await expect(p.locator('main .tl',{hasText:t})).toBeHidden();for(const t of['Testakker','Nieuw'])await expect(p.locator('main .tl',{hasText:t})).toBeVisible();
  await p.locator('#tg>summary').click();await p.locator('main .tl button',{hasText:'Voorbeeldkamp'}).click();await p.locator('#dlg [data-tl]').selectOption('Snijmaïs');await expect(p.locator('#tg>summary')).toHaveText('Grasland 1 stuk, 6 ha');expect(p.fout).toEqual([])});

test('teelt: voorbeeld laat verloop en bewerkingen van vorig jaar zien',async({browser})=>{
  const p=await nieuw(browser),J=new Date().getFullYear();await p.locator('[data-a="demo1"]').click();await p.evaluate(()=>{location.hash='teelt'});await p.locator(`[data-a="tj"][data-y="${J-1}"]`).click();await expect(p.locator('[data-a="mplijst"]')).toHaveCount(0);
  const r=p.locator('.tv',{hasText:'5 bewerkingen'});await expect(r).toHaveCount(1);await foto(p,'teelt-demo');await r.click();await expect(p.locator('.tvg circle')).toHaveCount(6);await foto(p,'teelt-demo-d');await p.emulateMedia({colorScheme:'dark'});await foto(p,'teelt-demo-donker');expect(p.fout).toEqual([])});

test('teelt: groei van grasland na een snede, pas opgehaald als Grasland openstaat',async({browser})=>{
  const p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{akker:1},u:1},vlak('Weide',0,0,200,200,{gew:'Grasland, blijvend',gj:2026})]),c=p.context(),hoe={20260410:.4,20260421:.5,20260429:.55,20260504:.25,20260515:.38,20260526:.47};await c.clock.setSystemTime(Date.UTC(2026,4,28,10));let n=0;
  await c.route('https://planetarycomputer.microsoft.com/**',async r=>{n++;const u=new URL(r.request().url());if(u.pathname.includes('/search'))return r.fulfill({headers:PCH,json:{features:Object.keys(hoe).map(d=>({id:`S2A_MSIL2A_${d}T105051_R051_T31UGT_x`,properties:{'eo:cloud_cover':5}}))}});
    const m=/\/(\d+)x(\d+)\.png/.exec(u.pathname),d=/MSIL2A_(\d{8})/.exec(u.searchParams.get('item'))[1];expect(u.searchParams.get('expression')).toContain('1.5*(B04');const b=await p.evaluate(([w,h,v])=>{const c=document.createElement('canvas');c.width=w;c.height=h;const k=c.getContext('2d');k.fillStyle=`rgb(${Math.round((v+.2)/1.2*255)},0,0)`;k.fillRect(0,0,w,h);return c.toDataURL('image/png').split(',')[1]},[+m[1],+m[2],hoe[d]]);return r.fulfill({headers:PCH,contentType:'image/png',body:Buffer.from(b,'base64')})});
  await c.route('https://api.pdok.nl/rvo/**',r=>r.fulfill({headers:PCH,json:{type:'FeatureCollection',features:[],links:[]}}));
  await p.evaluate(()=>{location.hash='teelt'});const g=p.locator('#tg'),rij=p.locator('[data-tv="Weide"]');await expect(g).toHaveCount(1);if(await g.evaluate(e=>e.open))await g.locator('>summary').click();else{await p.waitForTimeout(200);expect(n).toBe(0)}
  if(!await g.evaluate(e=>e.open))await g.locator('>summary').click();await expect(rij).toContainText('Veel gras, groeit sinds ongeveer 4 mei');await expect(rij.locator('.fg i.a')).toHaveCount(3);
  await rij.click();await expect(p.locator('.tvg .gsn')).toHaveCount(1);await expect(p.locator('#dlg')).toContainText('geen kilo');await p.locator('#dlg [data-a="dicht"]').first().click();
  /* zelf genoteerd gaat voor, en in de winter telt het seizoen */
  await rij.click();await p.locator('#dlg [data-a="bwn"]').click();await p.locator('#dlg').getByText('Maaien',{exact:true}).click();await p.locator('#dlg button.p').click();await p.locator('#dlg [data-a="dicht"]').first().click();await expect(rij).toContainText('Vandaag gemaaid');
  await c.clock.setSystemTime(Date.UTC(2026,10,20,10));await p.evaluate(()=>document.querySelector('[data-a="tj"][data-y="2026"]').click());await expect(rij).toContainText('Minstens 2 keer gemaaid of kort gegraasd');expect(p.fout).toEqual([])});

test('teelt: in de winter staat bij gras dat er weinig te zien is',async({browser})=>{
  const p=await teeltOp(browser,'2027-01-10',[vlak('Weide',0,0,200,200,{gew:'Grasland, blijvend',gj:2026})],()=>[3,4,0]);const g=p.locator('#tg');if(!await g.evaluate(e=>e.open))await g.locator('>summary').click();await expect(g).toContainText('In de winter groeit gras bijna niet');await expect(p.locator('[data-tv="Weide"]')).toContainText('Bewerkingen');expect(p.fout).toEqual([])});

/* weer zoals MET Norway het geeft: 54 uur per uur, daarna per zes uur. f(uur) = [graden, wind, regen] */
const weer=(c,t0,f,tel=[])=>c.route('https://api.met.no/**',r=>{tel.push(r.request().url());const u=[];for(let h=0;h<216;h+=h<54?1:6){const[g,w,n]=f(h);u.push({time:new Date(t0+h*36e5).toISOString().replace('.000',''),data:{instant:{details:{air_temperature:g,wind_speed:w,relative_humidity:70}},[h<54?'next_1_hours':'next_6_hours']:{summary:{},details:{precipitation_amount:n}}}})}return r.fulfill({headers:PCH,json:{type:'Feature',properties:{meta:{},timeseries:u}}})});
const teeltOp=async(browser,dag,l,f,tel)=>{const p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{akker:1},u:1},...l]),c=p.context(),t0=Date.parse(dag+'T08:00:00Z');await c.clock.setSystemTime(t0);await c.route('https://planetarycomputer.microsoft.com/**',r=>r.fulfill({headers:PCH,json:{features:[]}}));await c.route('https://api.pdok.nl/rvo/**',r=>r.fulfill({headers:PCH,json:{features:[],links:[]}}));await weer(c,t0,f,tel);await p.evaluate(()=>{location.hash='teelt'});return p};
test('teelt: goed moment voor zaaien met het weer, en weg zodra het gedaan is',async({browser})=>{
  const tel=[],A=(id,i,gew)=>vlak(id,i*300,0,200,200,{tl:{2026:gew},hsj:2026}),p=await teeltOp(browser,'2026-04-27',[A('Akker',0,'Snijmaïs'),A('Kamp',1,'Snijmaïs'),A('Bouwland',2,'Zaaiuien'),A('Weide',3,'Blijvend grasland')],h=>[h<100?6:5,3,0],tel),g=p.locator('#gm');
  await expect(g.locator('.gmx')).toHaveCount(1);await expect(g).toContainText('Snijmaïs zaaien');await expect(g).toContainText('Tot en met 15 mei');await expect(g).toContainText('Waarschijnlijk nog te koud, gemiddeld 6 graden');await expect(g).toContainText('Akker, Kamp');await expect(g).toContainText('MET Norway');expect(tel).toEqual(['https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=52.10&lon=5.50']);
  await g.locator('#gmj>summary').click();await expect(g.locator('.gmy')).toHaveCount(3);await foto(p,'gm-zaaien');
  await g.locator('.gmx>summary').click();await foto(p,'gm-open');await g.locator('[data-a="gmk"]').click();const d=p.locator('#dlg');await expect(d.locator('[name=bws]:checked')).toHaveValue('Zaaien');await d.locator('button.p').click();await expect(g.locator('.gmx')).toHaveCount(0);expect((await lokaal(p)).filter(x=>x.k==='werk').map(x=>x.pid+x.s).sort()).toEqual(['AkkerZaaien','KampZaaien']);expect(tel.length).toBe(1);expect(p.fout).toEqual([])});

test('teelt: spuitweer alleen bij groeiend gewas, met wind, regen en temperatuur',async({browser})=>{
  const k='T',p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{akker:1},u:1},vlak('Tarwe',0,0,200,200,{tl:{2026:'Wintertarwe'},hsj:2026})]),c=p.context(),t0=Date.parse('2026-05-11T04:00:00Z');await c.clock.setSystemTime(t0);
  /* 6 uur plaatselijk is uur 0: droog en rustig tot 10 uur, dan wind, en vanaf morgen regen */
  await weer(c,t0,h=>[14,h<4?3:7,h>20?1:0]);await c.route('https://planetarycomputer.microsoft.com/**',r=>r.fulfill({headers:PCH,json:{features:[]}}));
  await p.evaluate(()=>{const t='2026-05-11',r=['2026-03-10','2026-04-02','2026-04-20','2026-05-08'].map((d,i)=>[d,.4+i*.1,.4+i*.1]);localStorage.setItem('boerderijhulp1tg',JSON.stringify({'Tarwe|400|2026|Wintertarwe':{r,dg:[],bj:1,op:t}}));location.hash='teelt'});
  const g=p.locator('#gm');await expect(g).toContainText('Spuitweer');await expect(g).toContainText('Vandaag 6 tot 10 uur');await expect(g).not.toContainText('Morgen');await expect(g.locator('.gmx')).toHaveCount(1);await foto(p,'gm-spuiten');expect(p.fout).toEqual([])});

test('teelt: oogst en zaaien van wintergraan in de herfst, en in de winter niets',async({browser})=>{
  const l=[vlak('Mais',0,0,200,200,{tl:{2026:'Snijmaïs',2027:'Wintertarwe'},hsj:2026}),vlak('Biet',300,0,200,200,{tl:{2026:'Suikerbieten',2027:'Zaaiuien'},hsj:2026})];
  const p=await teeltOp(browser,'2026-10-05',l,h=>[h>150?-4:9,3,h<24?2:0]),g=p.locator('#gm');await expect(g.locator('.gmx')).toHaveCount(3);await expect(g).toContainText('Suikerbieten rooien');await expect(g).toContainText('Vorst verwacht');await expect(g).toContainText('uiterlijk 1 oktober');await expect(g).toContainText('Wintertarwe zaaien');await expect(g).toContainText('Vanaf 15 oktober');await foto(p,'gm-herfst');expect(p.fout).toEqual([]);
  const tel=[],q=await teeltOp(browser,'2027-01-02',l,()=>[3,3,0],tel);await expect(q.locator('#gmj>summary')).toHaveText('Wanneer kan wat');await expect(q.locator('.gmx')).toHaveCount(0);await foto(q,'gm-winter');expect(tel).toEqual([]);expect(q.fout).toEqual([])});

test('grafieken: melk, kalveren, voorraad en rantsoen in het voorbeeld, met waarden bij aantikken',async({browser})=>{
  const p=await nieuw(browser);await p.clock.setSystemTime(Date.UTC(2026,6,12,8));await p.reload();await p.locator('[data-a="demo1"]').click();const k=n=>p.locator('#st').getByRole('button',{name:n,exact:true}).click(),breed=()=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
  await p.evaluate(()=>{location.hash='vee'});await k('Alle dieren');const g=p.locator('#vgr');await g.locator('>summary').click();await expect(g.locator('.st_')).toHaveCount(26);await g.locator('.st_[data-tip^="171 "]').click();await expect(g.locator('.gfr').first()).toHaveText(/^171 .*liter, \d+ dagen na kalven$/);await expect(g).toContainText('kalveren verwacht');await foto(p,'graf-vee');
  /* dicht blijft dicht */
  await g.locator('>summary').click();await p.evaluate(()=>{location.hash='teelt'});await expect(p.locator('.ring .rg')).toHaveCount(6);expect(await breed()).toBe(true);await p.evaluate(()=>{location.hash='vee'});await expect(g).not.toHaveAttribute('open','');
  await p.evaluate(()=>{location.hash='voer'});await k('Voorraad');await expect(p.locator('.gf').first()).toContainText('Voorraad tot hij op is');await expect(p.locator('.gf .ln')).toHaveCount(2);await p.locator('.gf .gft').nth(2).click();await expect(p.locator('.gfr').first()).toContainText('ton');
  await k('Rantsoen');await expect(p.locator('.rsb span')).toHaveCount(4);expect(await breed()).toBe(true);expect(p.fout).toEqual([])});

test('grafieken: weide-uren van melkkoeien met de grens van weidemelk, en niets bij een leeg bedrijf',async({browser})=>{
  const J=new Date().getFullYear(),p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1},vlak('Weide',0,0,200,200),{id:'g1',k:'groep',t:'Melkkoeien',n:40,w:'Weide',d:(J-1)+'-04-20',log:[],u:1,wu:{p:[[(J-1)+'-04-20',(J-1)+'-10-20']],b:(J-1)+'-10-20'}}]);await p.context().clock.setSystemTime(Date.UTC(J-1,8,1,8));
  await p.reload();await p.evaluate(()=>{location.hash='vee'});await expect(p.locator('#vgr')).toHaveCount(0);await p.evaluate(()=>{document.body.insertAdjacentHTML('beforeend','<button data-a="wu" data-id="g1" id="tst">x</button>');document.querySelector('#tst').click()});const d=p.locator('#dlg .gf');await expect(d).toContainText('Uren buiten, opgeteld');await expect(d).toContainText('weidemelk 720 uur');await expect(d.locator('.ln')).toHaveCount(1);await d.scrollIntoViewIfNeeded();await foto(p,'graf-wu');expect(p.fout).toEqual([])});

test('grafieken: weer van de week bij Goed moment',async({browser})=>{
  const p=await teeltOp(browser,'2026-04-25',[vlak('Mais',0,0,200,200,{gew:'Mais, snij-',gj:2026,tl:{2026:'Snijmaïs'}})],h=>[12+5*Math.sin(h/4),3,h>40&&h<50?1:0]);const g=p.locator('#gm .gf');await expect(g).toContainText('Weer komende week');await expect(g.locator('.gft')).toHaveCount(7);await g.locator('.gft').nth(2).click();await expect(g.locator('.gfr')).toContainText('graden');await g.scrollIntoViewIfNeeded();await foto(p,'graf-weer');expect(p.fout).toEqual([])});

/* dagwaarden zoals het KNMI ze geeft, in tienden. f(dag) = [graden, regen, verdamping] */
const knmi=(c,f,tel=[])=>c.route('https://www.daggegevens.knmi.nl/**',r=>{const q=new URLSearchParams(r.request().postData());tel.push(Object.fromEntries(q));const o=[],g=s=>Date.UTC(+s.slice(0,4),+s.slice(4,6)-1,+s.slice(6)),eind=Math.min(g(q.get('end')),tel.tot||9e15);for(const s of q.get('stns').split(':'))for(let t=g(q.get('start'));t<=eind;t+=864e5){const d=new Date(t).toISOString(),[a,b,e]=f(d.slice(0,10));o.push({station_code:+s,date:d,TG:a*10,RH:b?b*10:-1,EV24:e*10})}return r.fulfill({headers:PCH,json:o})});
test('teelt: warmte en vocht bij snijmaïs, zaaidatum in een tik, en een keer per dag ophalen',async({browser})=>{
  const zand={info:{bodem:['Veldpodzolgronden; leemarm en zwak lemig fijn zand']}},tel=[],p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{akker:1},u:1},vlak('Mais',0,0,200,200,{gew:'Mais, snij-',gj:2026,...zand}),vlak('Uien',300,0,200,200,{gew:'Uien, gele zaai-',gj:2026,...zand})]),c=p.context();await c.clock.setSystemTime(Date.UTC(2026,6,20,8));
  for(const u of['https://planetarycomputer.microsoft.com/**','https://api.pdok.nl/rvo/**'])await c.route(u,r=>r.fulfill({headers:PCH,json:{features:[],links:[]}}));await knmi(c,d=>[16,d<'2026-06-15'?3:0,4],tel);await p.evaluate(()=>{location.hash='teelt'});
  await p.locator('[data-tv="Mais"]').click();const d=p.locator('.wvs');/* 1 mei tot en met 20 juli is 81 dagen van 10 graden */await expect(d).toContainText('810 van ongeveer 1.500 graaddagen');await expect(d).toContainText('32% droge stof rond 20 sep bij een vroeg ras, en rond 4 okt bij een later ras');await expect(d).toContainText('Waarschijnlijk droog sinds');await expect(d).toContainText('Gerekend vanaf 1 mei');await foto(p,'teelt-vocht');
  expect(tel[0].stns.split(':').length).toBe(3);expect(tel.length).toBe(2);await d.getByRole('button',{name:'21 apr'}).click();await expect(d).toContainText('910 van');await expect(d).not.toContainText('Wanneer is er');expect((await lokaal(p)).filter(x=>x.k==='werk'&&!x.del).map(x=>[x.pid,x.s,x.d])).toEqual([['Mais','Zaaien','2026-04-21']]);
  await p.locator('#dlg [data-a="dicht"]').first().click();await p.locator('[data-tv="Uien"]').click();await expect(p.locator('#dlg')).toContainText('Bewerkingen');await expect(d).toHaveCount(0);await p.reload();await p.evaluate(()=>{location.hash='teelt'});await p.locator('[data-tv="Mais"]').click();await expect(d).toContainText('910 van');expect(tel.length).toBe(2);expect(p.fout).toEqual([])});

test('teelt: genoeg regen is niet droog, en zonder KNMI blijft Teelt werken',async({browser})=>{
  const p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{akker:1},u:1},vlak('Aard',0,0,200,200,{gew:'Aardappelen, consumptie-',gj:2026,info:{bodem:['Veldpodzolgronden; leemarm en zwak lemig fijn zand']}})]),c=p.context();let stuk=true;await c.clock.setSystemTime(Date.UTC(2026,6,20,8));
  for(const u of['https://planetarycomputer.microsoft.com/**','https://api.pdok.nl/rvo/**'])await c.route(u,r=>r.fulfill({headers:PCH,json:{features:[],links:[]}}));await knmi(c,()=>[16,5,4]);await c.route('https://www.daggegevens.knmi.nl/**',r=>stuk?r.abort():r.fallback());await p.evaluate(()=>{location.hash='teelt'});
  await p.locator('[data-tv="Aard"]').click();await expect(p.locator('#dlg')).toContainText('Het weer van het KNMI laden lukt nu niet');stuk=false;await p.reload();await p.evaluate(()=>{location.hash='teelt'});await p.locator('[data-tv="Aard"]').click();const d=p.locator('.wvs');await expect(d).toContainText('Genoeg, nog ongeveer');await expect(d).not.toContainText('Warmte');await expect(d).toContainText('Wanneer is er gepoot?');expect(p.fout).toEqual([])});

test('teelt: met alleen grasland staat de lijst open',async({browser})=>{
  const y=new Date().getFullYear(),p=await nieuw(browser,null,null,[{id:'Wei',k:'perc',t:'Wei',ha:3,tl:{[y]:'Blijvend grasland',[y+1]:'Blijvend grasland'},u:1}]);await p.evaluate(()=>{location.hash='teelt'});await expect(p.locator('main .tl',{hasText:'Wei'})).toBeVisible();expect(p.fout).toEqual([])});

test('indeling: vaste menubalk, Vandaag begint met het werk, brok boven de curve',async({browser})=>{
  const p=await nieuw(browser);await p.locator('[data-a="demo1"]').click();
  /* vijf knoppen, Gewassen zit bij Land en de Rekenhulp bij Meer */
  await expect(p.locator('#n button')).toHaveText(['Vandaag','Dieren','Land','Voer','Meer']);await expect(p.locator('h1')).toHaveText('Vandaag');
  expect((await p.locator('main h2').first().boundingBox()).y).toBeLessThan(200);await foto(p,'ind-vandaag');
  await p.setViewportSize({width:320,height:568});expect(await p.evaluate(()=>{const a=document.querySelector('.hero h1').getBoundingClientRect();return a.right<=innerWidth&&document.documentElement.scrollWidth<=innerWidth})).toBe(true);
  await p.locator('#n [data-t="meer"]').click();await p.locator('main [data-t="rekenen"]').click();await expect(p.locator('h1')).toHaveText('Rekenhulp');await expect(p.locator('#n [aria-current]')).toHaveText('Meer');
  await p.locator('#n [data-t="land"]').click();await expect(p.locator('#st button')).toHaveText(['Kaart','Gewassen','Werkkaarten']);await p.locator('#st [data-t="teelt"]').click();await expect(p.locator('#n [aria-current]')).toHaveText('Land');await expect(p.locator('#st [aria-current]')).toHaveText('Gewassen');
  /* brok: eerst de koeien, de curve na een tik */
  await p.locator('#n [data-t="voer"]').click();await p.locator('[data-a="vsel"][data-v="curve"]').click();await expect(p.locator('main .br').first()).toBeVisible();await expect(p.locator('#vcg')).toHaveCount(0);
  await p.locator('[data-a="vcu"]').click();await expect(p.locator('#vcg svg')).toBeVisible();await p.locator('[data-a="vwis"][data-w="v"]').click();await expect(p.locator('[data-a="vwis"][data-w="v"]')).toHaveAttribute('aria-pressed','true');
  /* melkstallen staan alleen nog bij Vee */
  await expect(p.locator('main [data-a="vst"]')).toHaveCount(0);await p.locator('#n [data-t="vee"]').click();await boer(p);await p.locator('#plb [data-a="vst"]').click();await expect(p.locator('#dlg h2')).toContainText('Melkstallen');expect(p.fout).toEqual([])});
test('indeling: met alleen vee is de balk hetzelfde, zonder Gewassen bij Land',async({browser})=>{
  const p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1},koe(12)]);await expect(p.locator('#n button')).toHaveText(['Vandaag','Dieren','Land','Voer','Meer']);await p.locator('#n [data-t="land"]').click();await expect(p.locator('#st button')).toHaveText(['Kaart','Werkkaarten']);expect(p.fout).toEqual([])});
test('vee: Groepen laat alle groepen zien, ook lege, en na verwijderen blijven de dieren staan',async({browser})=>{
  const p=await nieuw(browser,null,null,[...veeD().map(x=>x.nr==='12'?{...x,gr:'mk'}:x),{id:'mk',k:'groep',t:'Melkkoeien',n:0,w:'p1',wt:'Lange stuk',d:'2026-01-02',log:[],u:1},{id:'lg',k:'groep',t:'Pinken',n:0,w:'',log:[],u:1}]);await veeT(p);await p.locator('[data-a="vv"][data-v="g"]').click();const g=p.locator('main .lc [data-a="open"]');
  await expect(g).toHaveCount(2);await expect(g.first()).toContainText('1 dier');await expect(p.locator('main .lc h2')).toHaveText(['Lange stuk','Nog geen locatie']);await foto(p,'vee-beheer');
  await g.last().click();await p.locator('#dlg [data-a="gred"]').click();await p.fill('#gr-t','Vaarzen');await p.locator('#grf button.p').click();await expect(g.last()).toContainText('Vaarzen');
  await g.first().click();await p.locator('#dlg [data-a="gred"]').click();await p.locator('#dlg [data-a="grx"]').click();await expect(g).toHaveCount(1);const k=(await soort(p,'koe')).find(x=>x.nr==='12');expect([k.gr,k.w]).toEqual(['','p1']);
  await p.setViewportSize({width:320,height:568});expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await p.locator('#toast [data-a="undo"]').click();await expect(g).toHaveCount(2);expect(p.fout).toEqual([])});

/* pc: details naast de lijst en de kaart */
const pc=async(b,l)=>{const c=await b.newContext({viewport:{width:1440,height:860},isMobile:false,hasTouch:false,serviceWorkers:'block'});await c.route('**/percelen/index.json',r=>r.fulfill({status:404}));await rvo(c);if(l)await binnen(c,l);const p=await c.newPage();p.fout=fouten(p);await p.goto('/');return p};
const laatVallen=(p,naam,tekst)=>p.evaluate(([n,t])=>{const d=new DataTransfer;d.items.add(new File([t],n,{type:'text/csv'}));for(const s of['dragover','drop'])document.body.dispatchEvent(new DragEvent(s,{dataTransfer:d,bubbles:true,cancelable:true}))},[naam,tekst]);
test('pc: dier naast de lijst, pijltjes, Esc, en na wijzigen staat het er weer',async({browser})=>{
  const p=await pc(browser,[{id:'inst',k:'inst',mod:{vee:1,akker:1},u:1},koe(12),koe(48)]),d=p.locator('#dlg');await expect(p.locator('#n button')).toHaveText(['Vandaag','Dieren','Land','Voer','Meer']);
  await p.locator('#n [data-t="vee"]').click();await p.locator('[data-a="vv"][data-v="d"]').click();await p.locator('#kl button').first().click();await expect(d).toHaveClass('zij');await expect(d.locator('h2')).toContainText('12');
  /* de lijst blijft bruikbaar en valt er niet onder */
  const m=await p.locator('main').boundingBox(),z=await d.boundingBox();expect(m.x+m.width).toBeLessThanOrEqual(z.x+1);await p.keyboard.press('ArrowDown');await expect(d.locator('h2')).toContainText('48');await p.locator('#kl button').first().click();await expect(d.locator('h2')).toContainText('12');
  await d.locator('[data-a="edit"]').click();await expect(d).not.toHaveClass(/zij/);await p.fill('#f-nm','Bertha');await p.locator('#ff button.p').click();await expect(d).toHaveClass('zij');await expect(d.locator('h2')).toContainText('Bertha');
  /* ongedaan maken werkt ook door in wat ernaast staat */
  await p.locator('#toast button').click();await expect(d.locator('h2')).not.toContainText('Bertha');
  await p.keyboard.press('Escape');await expect(d).toBeHidden();await expect(p.locator('body')).not.toHaveClass(/mzij/);await p.keyboard.press('/');await expect(p.locator('#q')).toBeFocused();
  await p.locator('#kl button').first().click();await p.locator('#n [data-t="voer"]').click();await expect(d).toBeHidden();
  /* een smal venster werkt weer als de telefoon */
  await p.setViewportSize({width:800,height:860});await expect(p.locator('#n button')).toHaveCount(5);expect(p.fout).toEqual([])});
test('pc: aangetikt land staat naast de kaart',async({browser})=>{
  const p=await pc(browser,[{id:'inst',k:'inst',mod:{akker:1},u:1},vlak('Kamp',0,0,200,200),vlak('Hoek',260,0,200,200)]),d=p.locator('#dlg');await p.goto('/#land');await expect(p.locator('.leaflet-tooltip').first()).toBeVisible();await p.waitForTimeout(500);
  await tikOp(p,'Kamp');await expect(d).toHaveClass('zij');await expect(d.locator('h2')).toHaveText('Kamp');await expect(p.locator('#pn')).toBeHidden();await tikOp(p,'Hoek');await expect(d.locator('h2')).toHaveText('Hoek');
  await d.locator('[data-a="dicht"]').click();await expect(d).toBeHidden();await expect(p.locator('#pn')).toBeHidden();
  await p.locator('.mt [data-a="menu"]').click();await p.locator('[data-a="lijst"]').click();await expect(d).toHaveClass('zij');await d.locator('button',{hasText:'Kamp'}).click();await expect(d.locator('h2')).toHaveText('Kamp');
  await d.locator('[data-a="sp"]').click();await expect(d).toBeHidden();await expect(p.locator('#pn')).toBeVisible();expect(p.fout).toEqual([])});
test('pc: bestand in het scherm slepen',async({browser})=>{
  const p=await pc(browser,[{id:'inst',k:'inst',mod:{vee:1},u:1}]),d=p.locator('#dlg');await p.locator('#n [data-t="vee"]').click();await laatVallen(p,'vee.csv','Koenummer;Naam\n12;Bertha\n48;Klaske');await expect(d.locator('h2')).toContainText('2 dieren gevonden');await p.locator('#dlg [data-a="dicht"]').first().click();
  await p.locator('#n [data-t="vandaag"]').click();await laatVallen(p,'vee.csv','Koenummer;Naam\n12;Bertha\n48;Klaske');await expect(d.locator('h2')).toHaveText('Wat is dit?');await d.locator('[data-k="koe"]').click();await expect(d.locator('h2')).toContainText('2 dieren gevonden');expect(p.fout).toEqual([]);
  const g=await pc(browser);await laatVallen(g,'vee.csv','x');await expect(g.locator('#toast')).toContainText('Log eerst in');expect(g.fout).toEqual([])});
test('voorbeeld: veel dieren in groepen op verschillende locaties, met een gevuld register',async({browser})=>{
  const p=await nieuw(browser);await p.locator('[data-a="demo1"]').click();await foto(p,'vb-vandaag');await p.locator('#n [data-t="vee"]').click();
  await expect(p.locator('main .lc h2')).toHaveText(['Huurstal Dijkweg','Jongveestal','Lange stuk','Ligboxenstal','Natuurland Zeedijk']);await expect(p.locator('main')).toContainText('45 dieren');await foto(p,'vb-loc');
  await viaVeem(p,'[data-a="regd"]');await expect(p.locator('#rgf summary b')).toHaveText(['Ligboxenstal naar Huurstal Dijkweg','Huurstal Dijkweg naar Natuurland Zeedijk','Jongveestal naar Huurstal Dijkweg']);await foto(p,'vb-reg');await p.locator('#dlg [data-a="dicht"]').first().click();
  for(const v of await p.locator('[data-a="vv"]').evaluateAll(a=>a.map(x=>x.dataset.v))){await p.locator(`[data-a="vv"][data-v="${v}"]`).click();await foto(p,'vb-'+v)}
  await p.locator('#n [data-t="voer"]').click();await p.locator('[data-a="vsel"][data-v="curve"]').click();await foto(p,'vb-brok');
  expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect(p.fout).toEqual([])});

/* een grijs plaatje zoals Planetary Computer het geeft; f(x van 0 tot 1) is de waarde van -0,2 tot 1 */
const grijs=(w,h,f)=>{const z=require('zlib'),T=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^n>>>1:n>>>1;return n>>>0}),crc=b=>{let c=~0>>>0;for(const x of b)c=(T[(c^x)&255]^c>>>8)>>>0;return~c>>>0},st=(t,d)=>{const b=Buffer.concat([Buffer.from(t),d]),l=Buffer.alloc(4),e=Buffer.alloc(4);l.writeUInt32BE(d.length);e.writeUInt32BE(crc(b));return Buffer.concat([l,b,e])},k=Buffer.alloc(13);k.writeUInt32BE(w);k.writeUInt32BE(h,4);k[8]=8;
  const r=Buffer.alloc((w+1)*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)r[y*(w+1)+1+x]=Math.round((f(x/w)+.2)/1.2*255);return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),st('IHDR',k),st('IDAT',z.deflateSync(r)),st('IEND',Buffer.alloc(0))])};
test('gras vergelijken: percelen op volgorde uit het satellietbeeld, zonder kilo\'s',async({browser})=>{
  const dag=n=>new Date(Date.now()-n*864e5).toLocaleDateString('sv-SE',{timeZone:'Europe/Amsterdam'}),id=n=>'S2A_MSIL2A_'+dag(n).replace(/-/g,'')+'T105051_R051_T31UGT_x',vraag=[];
  const l=[vlak('Links',0,0,300,300,{gew:'Grasland, blijvend'}),vlak('Rechts',700,0,300,300,{gew:'Grasland, blijvend',gh:12,ghd:dag(2)}),vlak('Mais',400,0,200,200,{gew:'Maïs, snij-'})],p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1},...l]);await rvo(p.context());
  let stuk=true,ls=false,landsat=0;await p.context().route('https://planetarycomputer.microsoft.com/**',r=>{const u=new URL(r.request().url()),h={'access-control-allow-origin':'*'};if(stuk)return r.fulfill({status:500,headers:h});
    if(u.pathname.includes('/search'))return r.fulfill({headers:h,json:{features:[2,4,12].map(n=>({id:id(n),properties:{'eo:cloud_cover':5}})).concat(ls?[{id:'HLS.L30.T31UGT.x.v2.0',properties:{datetime:dag(1)+'T10:30:00Z','eo:cloud_cover':5}}]:[])}});
    if(u.searchParams.get('collection')==='hls2-l30'){landsat++;const[w,h2]=/(\d+)x(\d+)\.png/.exec(u.pathname).slice(1).map(Number);return r.fulfill({headers:h,contentType:'image/png',body:grijs(w,h2,x=>x<.5?.31:.5)})}
    vraag.push(u.searchParams.get('expression'));const it=u.searchParams.get('item'),[w,hh]=/(\d+)x(\d+)\.png/.exec(u.pathname).slice(1).map(Number);
    /* nieuwste beeld is bewolkt; daarna staat er rechts meer dan links, en rechts is gegroeid */
    r.fulfill({headers:h,contentType:'image/png',body:grijs(w,hh,x=>it===id(2)?-.2:it===id(4)?(x<.5?.3:.5):(x<.5?.4:.35))})});
  await p.locator('#n [data-t="land"]').click();const open=async()=>{await p.locator('.mt [data-a="menu"]').click();await p.locator('.mn').getByText('Gras vergelijken').click()};
  await open();await expect(p.locator('#gv')).toContainText('lukt nu niet');stuk=false;await p.locator('#gv [data-a="gras"]').click();
  const r=p.locator('#gv .it');await expect(r.locator('b')).toHaveText(['Rechts','Links']);await expect(p.locator('#gv')).toContainText('4 dagen geleden');
  await expect(r.nth(0)).toContainText('veel gras');await expect(r.nth(0)).toContainText('groeit het hardst, meer dan op');await expect(r.nth(0)).toContainText('gemeten 12 cm');await expect(r.nth(1)).toContainText('weinig gras');await expect(r.nth(1)).toContainText('minder dan op');await expect(p.locator('#gv')).not.toContainText('kg');
  expect(vraag.every(x=>x.includes('1.5*(B04-1000)'))).toBe(true);await foto(p,'gras-vergelijken');
  /* een nieuwer beeld van Landsat gaat voor */
  expect(landsat).toBe(0);ls=true;await p.locator('dialog [data-a="dicht"]').first().click();await open();await expect(p.locator('#gv')).toContainText('1 dag geleden');await expect(r.locator('b')).toHaveText(['Rechts','Links']);expect(landsat).toBe(1);
  await r.nth(0).locator('button').click();await expect(p.locator('dialog h2, #zij h2').filter({hasText:'Rechts'}).first()).toBeVisible();expect(p.fout).toEqual([])});
test('gras vergelijken werkt in het voorbeeld',async({browser})=>{
  const p=await nieuw(browser);await p.locator('[data-a="demo1"]').click();await p.locator('#n [data-t="land"]').click();await p.locator('.mt [data-a="menu"]').click();await p.locator('.mn').getByText('Gras vergelijken').click();
  await expect(p.locator('#gv .it')).toHaveCount(2);await expect(p.getByText('verzonnen metingen')).toBeVisible();await foto(p,'gras-voorbeeld');expect(p.fout).toEqual([])});
test('weiden: gras vergelijken zegt op welk weideperceel het meeste gras staat',async({browser})=>{
  const dag=n=>new Date(Date.now()-n*864e5).toLocaleDateString('sv-SE',{timeZone:'Europe/Amsterdam'}),l=['Een','Twee','Drie','Vier'].map((n,i)=>vlak(n,i*400,0,300,300,{gew:'Grasland, blijvend'}));
  /* ze lopen sinds 2 dagen op Twee, met 3 dagen per perceel: Een is na het beeld nog beweid, Drie is de volgende en op Vier staat meer */
  const p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1},...l,{id:'g',k:'groep',t:'Koeien',n:60,w:'Een',d:dag(5),wm:{t:'om',w:['Een','Twee','Drie','Vier'],m:[],n:3,s:dag(5),l:''},u:5}]);
  await p.context().route('https://planetarycomputer.microsoft.com/**',r=>{const u=new URL(r.request().url()),h={'access-control-allow-origin':'*'};if(u.pathname.includes('/search'))return r.fulfill({headers:h,json:{features:[4,12].map(n=>({id:'S2A_MSIL2A_'+dag(n).replace(/-/g,'')+'T105051_R051_T31UGT_x',properties:{'eo:cloud_cover':5}}))}});
    const[w,hh]=/(\d+)x(\d+)\.png/.exec(u.pathname).slice(1).map(Number);r.fulfill({headers:h,contentType:'image/png',body:grijs(w,hh,x=>[.55,.3,.35,.48][Math.min(3,Math.floor((x*(w+0)-16)/((w-32)/3.75)))]??.3)})});
  await p.evaluate(()=>{location.hash='vee'});await p.locator('[data-a="we"][data-id="g"]').first().click();await p.locator('[data-a="gras"]').click();
  const r=p.locator('#gv .it');await expect(r.locator('b')).toHaveText(['Een','Vier','Drie','Twee']);await expect(r.nth(0)).toContainText('na dit beeld nog beweid');await expect(r.nth(3)).toContainText('hier lopen ze nu');
  await expect(p.locator('#gv')).toContainText('hierna naar Drie, maar op Vier staat meer gras');await foto(p,'gras-weiden');await p.getByText('Terug naar weiden').click();await expect(p.locator('dialog h2, #zij h2').first()).toContainText('Koeien');expect(p.fout).toEqual([])});
/* kuilbult: 6 meter breed en gemiddeld 1 meter hoog met gronddek is 5,0 m³ per meter in tabel 5.6 van het Handboek Melkveehouderij, met folie van 8 meter */
test('kuilbult: maten volgens het handboek, hectares en grashoogte van je land, en daarna in een vaste silo',async({browser})=>{
  const p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1},vlak('Noord',0,0,200,200,{gew:'Grasland, blijvend',gh:22,ghd:dagen(0)}),vlak('Zuid',0,300,200,200,{gew:'Grasland, blijvend'}),vlak('Mais',0,600,200,200,{gew:'Mais, snij-'}),rant]);
  expect(await p.evaluate(()=>{const u=bult({kg:100000,s:'g',ds:40,op:'r',b:6,h:1,gd:true});return[Math.round(u.per/dens({s:'g',ds:40,op:'r',h:1,gd:true})*100)/100,u.fb,bult({kg:1,s:'g',ds:40,op:'r',b:3,h:2,gd:true})]})).toEqual([5,8,null]);
  await p.evaluate(()=>{location.hash='reken-bult'});await expect(p.locator('main h1')).toHaveText('Kuilbult');await expect(p.locator('#b-ha')).toHaveValue('8');await expect(p.locator('#b-opb')).toHaveValue('3060');await foto(p,'kb1');
  await expect(p.locator('#b-ms')).toHaveText('8 ha, 3.060 kg droge stof per ha, 40% droge stof');await p.locator('[data-bp="Noord"]').uncheck();await expect(p.locator('#b-ha')).toHaveValue('4');await expect(p.locator('#b-opb')).toHaveValue('3500');
  await p.fill('#b-gh','26');await expect(p.locator('#b-opb')).toHaveValue('3280');await p.locator('#b-h').focus();expect((await soort(p,'perc')).find(x=>x.id==='Zuid')).toMatchObject({gh:26,ghd:dagen(0)});
  await p.locator('[data-a="bk"][data-v="m"]').click();await expect(p.locator('#b-ha')).toHaveValue('4');await expect(p.locator('#b-opb')).toHaveValue('16000');await expect(p.locator('#b-gh')).toHaveCount(0);await expect(p.locator('#out')).toContainText('64 ton');await expect(p.locator('#bx')).toContainText('m per week');
  await p.selectOption('#b-si','+');await p.fill('#f-t','Silo links');await p.fill('#f-l','40');await p.fill('#f-b','8');await p.fill('#f-w','1,5');await p.locator('#ff button.p').click();await expect(p.locator('#b-si')).toHaveValue(/x/);await expect(p.locator('#b-h')).toHaveCount(0);await p.locator('#b-m summary').click();await expect(p.locator('#out')).toContainText('gemiddeld hoog in Silo links');await foto(p,'kb2');
  await p.fill('#b-ha','20');await expect(p.locator('#out')).toContainText('Past niet');await expect(p.locator('#out')).toContainText('droge stof blijft over');await expect(p.locator('[data-a="bkuil"]')).toHaveCount(0);
  await p.fill('#b-ha','4');await expect(p.locator('#b-t')).toHaveValue('Maïs '+dagen(0).slice(0,4));await p.fill('#b-t','Maïskuil');await p.locator('[data-a="bkuil"]').click();const s=(await soort(p,'silo'))[0];expect((await soort(p,'kuil'))[0]).toMatchObject({ton:64,b:8,op:'s',si:s.id,s:'m',use:false,n:100});
  await expect(p.locator('main .kuil')).toContainText('Silo links');
  /* een kuil toevoegen: de silo vult breedte en opslag in */
  await p.locator('[data-a="kuiln"]').click();await p.locator('[data-a="kuila"]').click();await p.selectOption('#f-si',s.id);await expect(p.locator('#f-b')).toHaveValue('8');await expect(p.locator('#f-op')).toHaveValue('s');await p.locator('#ff [data-a="dicht"]').click();
  /* beheren bij Mijn boerderij; een kuil overleeft het weghalen van zijn silo */
  await boer(p);await expect(p.locator('#silo')).toContainText('Nu: Maïskuil');await foto(p,'kb3');await p.locator('#silo [data-a="edit"]').click();await p.fill('#f-t','Silo rechts');await p.locator('#ff button.p').click();await expect(p.locator('#silo')).toContainText('Silo rechts');await p.locator('#silo [data-a="edit"]',{hasText:'Silo rechts'}).click();await p.locator('#dlg [data-a="wis"]').click();await expect(p.locator('#silo')).not.toContainText('Silo rechts');
  await p.evaluate(()=>{location.hash='voer'});await expect(p.locator('main .kuil')).toContainText('Maïskuil');await p.locator('[data-a="kuiln"]').click();await foto(p,'kb5');await p.locator('[data-a="nkuil"]').click();await expect(p.locator('#b-h')).toHaveValue('1,5');expect(p.fout).toEqual([])});

test('grashoogte op de werkkaart: één keer invullen, mee in de link, en de loonwerker kan hem verbeteren',async({browser})=>{
  const gr={gew:'Grasland, blijvend'},p=await kaart(browser,[vlak('Noord',0,0,200,200,gr),vlak('Zuid',0,300,200,200,gr)]);await knop(p,'onew');for(const i of['Noord','Zuid'])await p.locator(`[data-kp="${i}"]`).check();await expect(p.locator('#o-gh')).toBeHidden();await expect(p.locator('[data-kg="Zuid"]')).toBeHidden();
  await p.selectOption('#o-s','Maaien');await p.fill('#o-gh','26');await p.fill('[data-kg="Zuid"]','16');await expect(p.locator('#o-t')).toContainText('± 20 ton ds');await foto(p,'gh1');await p.locator('#of button.p').click();await expect(p.locator('#dl-w')).toBeVisible({timeout:20000});await foto(p,'gh2');
  expect((await soort(p,'perc')).map(x=>[x.id,x.gh,x.ghd]).sort()).toEqual([['Noord',26,dagen(0)],['Zuid',16,dagen(0)]]);const u=await p.locator('#dlg a',{hasText:'Bekijk als loonwerker'}).getAttribute('href');
  const q=await nieuw(browser);await q.goto(u);await q.reload();await expect(q.locator('main section')).toContainText('gras 26 cm, ± 13 ton ds');await expect(q.locator('#kbs')).toHaveText('± 20 ton ds');await q.locator('#kb summary').click();await expect(q.locator('#kbu')).toContainText('lang, met de oprit',{ignoreCase:true});
  await q.locator('[data-kb="p"]').nth(1).fill('26');await expect(q.locator('#o-tt')).toContainText('± 26 ton ds');await foto(q,'gh3');await q.locator('main [data-a="oaf"]').nth(1).click();expect(new URL(await q.locator('#afw a').getAttribute('href')).searchParams.get('text')).toContain('- Zuid, gras was 26 cm');
  await q.reload();await expect(q.locator('#kbs')).toHaveText('± 26 ton ds');await q.setViewportSize({width:320,height:568});await q.locator('#kb summary').click();expect(await past(q)).toBe(true);
  /* met een liniaal staat dezelfde maat er als 43,3 cm */
  await q.locator('[data-a="kbm"][data-v="l"]').click();await expect(q.locator('[data-kb="p"]').nth(1)).toHaveValue('43,3');await expect(q.locator('#kbs')).toHaveText('± 26 ton ds');await q.locator('[data-kb="p"]').nth(1).fill('30');await expect(q.locator('#kbs')).toHaveText('± 21 ton ds');
  /* van de werkkaart naar de kuilbult, zonder iets nog eens in te vullen */
  await p.locator('[data-a="bo"]').click();await expect(p.locator('#b-ha')).toHaveValue('8');await expect(p.locator('#b-opb')).toHaveValue('2460');await p.setViewportSize({width:320,height:568});expect(await past(p)).toBe(true);expect([...p.fout,...q.fout]).toEqual([])});


/* hulp bij het weiden: land nodig, verdelen op een kaartje, en schatten uit de grashoogte */
const zomer=async p=>{await p.clock.setFixedTime(new Date('2026-07-10T12:00'));await p.reload();await veeT(p)},weW=p=>p.locator('[data-a="vv"][data-v="w"]').click(),
  gr_=(id,t,x,y,b,h,e={})=>vlak(id,x,y,b,h,{id,t,gew:'Grasland, blijvend',...e}),hulpD=(...x)=>[{id:'inst',k:'inst',mod:{vee:1},u:1},...x,mk({w:'',wt:'',d:'',n:60})];
test('weiden: een groot stuk land laat de app verdelen, een draad verslepen, en in een keer terug',async({browser})=>{
  const p=await nieuw(browser,null,null,hulpD(gr_('kop','Kopland',0,0,400,300)));await zomer(p);await weW(p);await foto(p,'h-tab0');await p.locator('.it>button:last-child').click();await p.locator('[data-k="nnw"]').click();await p.locator('#dlg summary').first().click();await p.locator('[data-a="wet"]').click();
  /* 60 koeien x 6 kg / 60 kg groei = 6 ha */
  await expect(p.locator('#we-b')).toContainText('Voor 60 dieren heb je in de zomer ongeveer 6 ha nodig. Je hebt 12 ha: genoeg, met 6 ha over om te maaien.');await foto(p,'h-kiezen');
  await p.locator('[data-a="weOp"]').click();await expect(p.locator('#fe')).toContainText('Hulp bij verdelen');await p.locator('[data-a="wekaf"]').click();
  await expect(p.locator('#ka-n')).toHaveText('6 delen');const ha=async()=>(await p.locator('.kal b').allTextContents()).map(x=>+x.replace(' ha','').replace(',','.'));expect(await ha()).toEqual([2,2,2,2,2,2]);await expect(p.locator('#ka-l')).toContainText('5 draden, samen ongeveer 1.500 meter');await foto(p,'h-verdelen');
  await p.locator('[data-a="kan"][data-n="1"]').click();await expect(p.locator('#ka-n')).toHaveText('7 delen');await p.locator('[data-a="kan"][data-n="-1"]').click();await p.locator('[data-a="kadr"]').click();await expect(p.locator('#ka-l')).toContainText('samen ongeveer 2.000 meter');await p.locator('[data-a="kadr"]').click();
  const b=await p.locator('.dg').first().boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2;await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+6,y,{steps:3});await p.mouse.move(x+12,y,{steps:3});await p.mouse.up();
  const h=await ha();expect(Math.abs(h[0]-2)).toBeGreaterThan(.3);expect(h[0]+h[1]).toBeCloseTo(4,1);expect(h.slice(2)).toEqual([2,2,2,2]);
  await p.locator('[data-a="kaok"]').click();await expect(p.locator('#dlg .nl b')).toHaveText(['A','B','C','D','E','F'].map(l=>'Kopland '+l));await expect(p.locator('#dlg')).toContainText('Nu niet aan het weiden');
  const P=await soort(p,'perc');expect(P.length).toBe(6);expect(P.reduce((t,q)=>t+q.ha,0)).toBeCloseTo(12,5);expect(P.find(q=>q.t==='Kopland A').ha).toBeCloseTo(h[0],1);expect(P.find(q=>q.t==='Kopland A').id).toBe('kop');expect((await soort(p,'groep'))[0].wm.w.length).toBe(6);
  await foto(p,'h-plan');expect(await p.evaluate(()=>document.querySelector('#dlg').scrollWidth<=document.querySelector('#dlg').clientWidth)).toBe(true);await weDicht(p);await p.locator('#toast [data-a="undo"]').click();expect((await soort(p,'perc')).map(q=>[q.id,q.t,q.ha])).toEqual([['kop','Kopland',12]]);expect((await soort(p,'groep'))[0].wm).toBeUndefined();expect(p.fout).toEqual([])});
/* meten op de plek waar de telefoon is, x en y in meters zoals bij vlak; daarna terug naar waar je vandaan kwam */
const plek=async(p,x,y,accuracy=5)=>{await p.context().grantPermissions(['geolocation']);await p.context().setGeolocation({longitude:5.5+x/68500,latitude:52.1+y/111250,accuracy})};
const meet=async(p,x,y,t,cm)=>{await plek(p,x,y);await p.locator('[data-a="wemt"]').first().click();await expect(p.locator('#hm-s')).toHaveText(t);await p.fill('#hm-c',cm);await p.locator('#hmf button.p').click();await p.locator('[data-a="hmt"]').click()};
test('weiden: grashoogte schat hoeveel er staat en wanneer ze verder moeten, en staat op het perceel',async({browser})=>{
  const p=await nieuw(browser,null,null,[...hulpD(gr_('w1','Kamp 1',0,0,200,200),gr_('w2','Kamp 2',0,208,200,200),gr_('w3','Kamp 3',0,416,200,200)).slice(0,-1),mk({w:'w1',wt:'Kamp 1',d:'2026-07-10',n:60})]);await zomer(p);await weKies(p,'om',['w1','w2','w3'],async()=>p.fill('#we-n','7'));
  await expect(p.locator('#dlg')).toContainText('Vul je in hoe hoog het gras staat');await expect(p.locator('#dlg')).toContainText('te weinig');
  await meet(p,100,100,'Kamp 1','11');
  /* 5 cm x 164 = 820 per ha; 576 kg per dag op 4 ha = 144, min 60 groei = 84 per dag: negen dagen */
  await expect(p.locator('#dlg')).toContainText('Kamp 1: nu ongeveer 11 cm. Boven 6 cm staat er ongeveer 820 kg droge stof per ha, samen 3,3 ton. Genoeg tot rond zo 19 jul, over 9 dagen, dan verplaatsen.');await p.locator('#dlg h3',{hasText:/^Gras$/}).evaluate(e=>e.scrollIntoView());await foto(p,'h-gras');
  await p.locator('[data-a="wetot"]').click();await expect(p.locator('#dlg')).toContainText('over 9 dagen naar Kamp 2');await expect(p.locator('[data-a="wetot"]')).toHaveCount(0);expect((await soort(p,'perc')).find(x=>x.id==='w1')).toMatchObject({gh:11,ghd:'2026-07-10'});
  await meet(p,100,300,'Kamp 2','14');await expect(p.locator('#dlg')).toContainText('Ze kunnen er weer op rond zo 19 jul');await expect(p.locator('#dlg')).toContainText('Er staat nu gras voor ongeveer 9 dagen.');
  /* de uitkomst blijft gelijk als er een dag voorbij is */
  await p.clock.setFixedTime(new Date('2026-07-12T12:00'));await p.reload();await veeT(p);await weW(p);await expect(p.locator('main')).toContainText('over 7 dagen naar Kamp 2');await p.locator('main [data-a="we"]').first().click();await expect(p.locator('#dlg')).toContainText('Kamp 1: nu ongeveer 10 cm');await expect(p.locator('#dlg')).toContainText('Genoeg tot rond zo 19 jul, over 7 dagen, dan verplaatsen');
  /* eigen opname invullen */
  await p.locator('.how summary').first().click();await p.fill('#we-o','16');await p.locator('#weof button').click();await expect(p.locator('#dlg')).not.toContainText('Genoeg tot rond zo 19 jul');expect((await soort(p,'groep'))[0].wm.o).toBe(16);expect(p.fout).toEqual([])});
test('weiden: in een oogopslag op de kaart, met tijdlijn en balken, zonder te tikken',async({browser})=>{
  const K=[1,2,3,4].map(i=>gr_('w'+i,'Kamp '+i,(i-1)*208,0,200,200,i===3?{gh:18,ghd:'2026-07-09'}:{})),p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1},...K,gr_('m1','Hooiland',0,208,200,200),mk({w:'w1',wt:'Kamp 1',d:'2026-07-09',n:60,wm:{t:'om',w:K.map(x=>x.id),m:[],n:3}}),
    {id:'dr',k:'groep',t:'Vaarzen',n:10,w:'w2',wt:'Kamp 2',d:'2026-07-10',log:[],u:1,wm:{t:'nnw',w:['w2','w1'],m:['m1'],n:1,s:'2026-07-10'}}]);await zomer(p);await weW(p);
  const a=p.locator('main .lc',{hasText:'Omweiden'}),b=p.locator('main .lc',{hasText:'Nieuw Nederlands Weiden'});await expect(a.locator('svg.ka')).toHaveAttribute('aria-label','Kaart van het weideland van Melkkoeien. 1: Kamp 1, hier lopen ze. 2: Kamp 2, 2 dagen. 3: Kamp 3, 5 dagen. 4: Kamp 4, 8 dagen');
  expect(await a.locator('.vl path').evaluateAll(x=>x.map(e=>e.getAttribute('class')))).toEqual(['nu','na','ok','ru']);await expect(a.locator('.lgd span')).toHaveText(['hier lopen ze','volgende','klaar om te weiden','rust en groeit']);
  await expect(a.locator('.tl_ li')).toHaveText(['nu1Kamp 1nog 2 dagen','zo 12 jul2Kamp 23 dagen','wo 15 jul3Kamp 33 dagen','za 18 jul4Kamp 43 dagen','di 21 jul1Kamp 13 dagen']);await expect(a.locator('.bl').first()).toContainText('✓ 4,8 ha over');await expect(a.locator('.bl').nth(1)).toContainText('Kamp 3 18 cm');await expect(a.locator('.bl').nth(1)).toContainText('klaar');
  await expect(b.locator('.lgd')).toContainText('maaien');/* van methode wisselen kan meteen op het overzicht, met hetzelfde land */await a.locator('[data-a="we"]').first().click();await p.locator('#dlg [data-a="weK"]').click();await expect(p.locator('#dlg [aria-current]')).toContainText('Omweiden');await p.locator('#dlg [data-k="st"]').click();await expect(p.locator('#we-l [aria-pressed="true"]')).toHaveCount(4);await weDicht(p);await a.locator('[data-a="we"]').first().click();await expect(p.locator('#dlg [data-a="weK"]')).toBeInViewport();await foto(p,'k-bekijk');await weDicht(p);await expect(b.locator('.tl_ li').nth(1)).toContainText('morgen');await foto(p,'b-weiden');
  for(const w of[320,412]){await p.setViewportSize({width:w,height:800});expect(await p.evaluate(()=>{const m=document.querySelector('main');return m.scrollWidth<=m.clientWidth})).toBe(true)}expect(p.fout).toEqual([])});
test('weiden: met een liniaal meten, de app onthoudt dat en rekent om',async({browser})=>{
  const p=await nieuw(browser,null,null,[...hulpD(gr_('w1','Kamp 1',0,0,200,200),gr_('w2','Kamp 2',0,208,200,200)).slice(0,-1),mk({w:'w1',wt:'Kamp 1',d:'2026-07-10',n:60})]);await zomer(p);await weKies(p,'om',['w1','w2']);await plek(p,100,100);await p.locator('[data-a="wemt"]').click();await expect(p.locator('#hm-s')).toHaveText('Kamp 1');
  await p.locator('[data-a="gm"][data-v="l"]').click();await expect(p.locator('[data-a="gm"][data-v="l"]')).toHaveAttribute('aria-pressed','true');await expect(p.locator('#gm-u')).toContainText('rekent een liniaal om');await p.fill('#hm-c','18');await foto(p,'h-liniaal');await p.locator('#hmf button.p').click();await p.locator('[data-a="hmt"]').click();
  /* 18 cm liniaal = 10,8 cm schijf, 4,8 x 164 = 787; alle hoogtes op het scherm zijn liniaalhoogtes */
  await expect(p.locator('#dlg')).toContainText('Kamp 1: nu ongeveer 18 cm. Boven 10 cm staat er ongeveer 790 kg droge stof per ha');await expect(p.locator('#dlg')).toContainText('Is het gras al eerder ongeveer 10 cm?');await expect(p.locator('#dlg')).toContainText('50 tot 70%');
  expect((await soort(p,'perc')).find(x=>x.id==='w1').gh).toBeCloseTo(10.8,5);await p.reload();await veeT(p);await weW(p);await p.locator('main [data-a="wemt"]').first().click();await expect(p.locator('[data-a="gm"][data-v="l"]')).toHaveAttribute('aria-pressed','true');
  await p.locator('[data-a="gm"][data-v=""]').click();await expect(p.locator('#hm-s')).toHaveText('Kamp 1');await p.fill('#hm-c','11,2');await p.locator('#hmf button.p').click();
  /* een tweede punt op dezelfde dag: het perceel krijgt het gemiddelde van 10,8 en 11,2 */
  expect((await soort(p,'perc')).find(x=>x.id==='w1')).toMatchObject({gh:11,ghd:'2026-07-10'});await p.locator('[data-a="hmt"]').click();await p.locator('main [data-a="we"]').first().click();await expect(p.locator('#dlg')).toContainText('Kamp 1: nu ongeveer 11 cm. Boven 6 cm');expect(p.fout).toEqual([])});
test('grashoogte: punten met je plek of een tik op de kaart, gemiddelde per perceel, en alles blijft in het overzicht',async({browser})=>{
  const p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1},gr_('w1','Kamp 1',0,0,200,200,{gh:9,ghd:'2026-07-01'}),gr_('w2','Kamp 2',0,208,200,200),{id:'z',k:'perc',t:'Zonder grens',ha:1,gew:'Grasland, blijvend',u:3}]),w=async id=>(await soort(p,'perc')).find(x=>x.id===id),op=async cm=>{await p.fill('#hm-c',cm);await p.locator('#hmf button.p').click()};await zomer(p);
  await p.locator('#n [data-t="land"]').click();await p.locator('[data-a="menu"]').first().click();await p.locator('[data-a="wemt"]').click();await expect(p.locator('h1')).toHaveText('Grashoogte');await expect(p.locator('.hmd summary')).toContainText('9 cm');
  await op('12');await expect(p.locator('#fe')).toContainText('Zet eerst een punt');
  /* je plek loopt mee: lopen, hoogte typen, opslaan */
  await plek(p,50,50);await p.locator('[data-a="hmh"]').click();await expect(p.locator('#hm-s')).toHaveText('Kamp 1');await op('10');await plek(p,150,150);await p.waitForTimeout(300);await op('12');expect(await w('w1')).toMatchObject({gh:11,ghd:'2026-07-10'});
  /* een paar meter naast de rand telt mee, ver erbuiten niet */
  await plek(p,-6,100);await p.waitForTimeout(300);await expect(p.locator('#hm-s')).toHaveText('Kamp 1');await plek(p,-400,100);await expect(p.locator('#hm-s')).toContainText('niet op een van je percelen');await op('12');await expect(p.locator('#fe')).toContainText('niet op een van je percelen');
  /* tikken op de kaart stopt het meelopen */
  const b=await p.locator('#hm-m').boundingBox();await plek(p,100,300);await p.waitForTimeout(600);await p.locator('[data-a="hmh"]').click();await p.locator('[data-a="hmh"]').click();await expect(p.locator('#hm-s')).toHaveText('Kamp 2');await p.waitForTimeout(400);await p.mouse.click(b.x+b.width/2+4,b.y+b.height/2+4);await expect(p.locator('[data-a="hmh"]')).toHaveAttribute('aria-pressed','false');await expect(p.locator('#hm-s')).toHaveText('Kamp 2');await op('14,5');
  const M=await soort(p,'gm');expect(M.map(m=>[m.pid,m.c,m.d,!!m.x])).toEqual([['w1',10,'2026-07-10',true],['w1',12,'2026-07-10',true],['w2',14.5,'2026-07-10',true]]);expect(M[0].x[0]).toBeCloseTo(5.5+50/68500,5);
  await p.selectOption('#hm-p','z');await op('8');expect((await w('z')).gh).toBe(8);
  /* de volgende dag: de oude punten blijven staan, het perceel krijgt de nieuwe hoogte */
  await p.clock.setFixedTime(new Date('2026-07-11T12:00'));await p.reload();await expect(p.locator('h1')).toHaveText('Grashoogte');await plek(p,50,50);await p.locator('[data-a="hmh"]').click();await expect(p.locator('#hm-s')).toHaveText('Kamp 1');await op('13');expect(await w('w1')).toMatchObject({gh:13,ghd:'2026-07-11'});
  const d=p.locator('.hmd',{hasText:'Kamp 1'});await d.locator('summary').click();await expect(d.locator('.hmr>p')).toHaveText(['Vandaag','vr 10 jul gemiddeld 11 cm']);await foto(p,'m-lijst');
  /* weghalen zet het perceel terug op de vorige meetdag, en is terug te draaien */
  await d.locator('[data-a="hmx"]').first().click();expect(await w('w1')).toMatchObject({gh:11,ghd:'2026-07-10'});await p.locator('#toast [data-a="undo"]').click();expect(await w('w1')).toMatchObject({gh:13,ghd:'2026-07-11'});
  for(const b of[320,412]){await p.setViewportSize({width:b,height:800});expect(await p.evaluate(()=>{const m=document.querySelector('main');return m.scrollWidth<=m.clientWidth})).toBe(true)}expect(p.fout).toEqual([])});
test('weiden: paaltjes zetten wijst de weg naar elke draad, met de maat vanaf de hoek',async({browser})=>{
  const p=await nieuw(browser,null,null,hulpD(gr_('kop','Kopland',0,0,400,300)));await zomer(p);await p.evaluate(()=>{window.tr=0;DeviceOrientationEvent.requestPermission=async()=>'granted';navigator.vibrate=()=>{window.tr++}});await weKies(p,'nnw',['kop']);await expect(p.locator('[data-a="pz"]')).toHaveCount(0);await p.locator('[data-a="wekaf"]').click();await p.locator('[data-a="kaok"]').click();
  await p.locator('#dlg [data-a="pz"]').click();await expect(p.locator('h1')).toHaveText('Paaltjes zetten');await expect(p.locator('#pz-n')).toContainText('0 van 10 staan');await expect(p.locator('#pz-n')).toContainText('tussen Kopland A en Kopland B, 300 meter');await expect(p.locator('.pzm b')).toHaveText('67 meter');await expect(p.locator('.pzm')).toContainText('vanaf de hoek, langs de rand');
  /* een paaltje verderop meet vanaf de hoek zolang het vorige er niet staat */
  for(const n of[1,1])await p.locator(`[data-a="pzn"][data-n="${n}"]`).click();await expect(p.locator('#pz-n h2')).toHaveText('Paaltje 3');await expect(p.locator('.pzm')).toContainText('133 meter vanaf de hoek');for(const n of[1,2])await p.locator('[data-a="pzn"][data-n="-1"]').click();await expect(p.locator('#pz-n h2')).toHaveText('Paaltje 1');
  /* het dichtstbijzijnde paaltje, met afstand en richting; draad 1 staat op 66,7 meter van de linkerkant */
  await plek(p,66.7,-60);await p.locator('[data-a="hmh"]').click();await expect(p.locator('.pzr')).toContainText('60 meter');await expect(p.locator('#pz-w')).toHaveText('naar het noorden');await expect(p.locator('.pzr')).toContainText('je telefoon kan er 5 meter naast zitten');await p.waitForTimeout(300);await foto(p,'pz-loop');
  /* met kompas draait de pijl mee met de telefoon */
  await p.evaluate(()=>dispatchEvent(Object.assign(new Event('deviceorientationabsolute'),{absolute:true,alpha:270})));expect(await p.locator('#pz-p').evaluate(e=>e.style.transform)).toMatch(/rotate\(-9\ddeg\)|rotate\(270deg\)/);
  await plek(p,67,2);await expect(p.locator('.pzr')).toContainText('Hier ongeveer');expect(await p.evaluate(()=>window.tr)).toBe(1);await foto(p,'pz-er');await p.locator('[data-a="pzok"]').click();
  /* daarna de andere kant van dezelfde draad, en dan weer het dichtstbijzijnde */
  await expect(p.locator('.pzr')).toContainText('298 meter');await expect(p.locator('#pz-n')).toContainText('1 van 10 staan');await plek(p,67,298);await expect(p.locator('.pzr')).toContainText('Hier ongeveer');await p.locator('[data-a="pzok"]').click();await expect(p.locator('#pz-n')).toContainText('tussen Kopland B en Kopland C');await expect(p.locator('.pzr')).toContainText('66 meter');await expect(p.locator('.pzm')).toContainText('vanaf paaltje');
  /* na herladen staat het er nog, en er is niets in de gegevens bijgekomen */
  await p.reload();await expect(p.locator('#pz-n')).toContainText('2 van 10 staan');await p.locator('[data-a="pzop"]').click();await expect(p.locator('#pz-n')).toContainText('0 van 10 staan');
  for(const w of[320,412]){await p.setViewportSize({width:w,height:800});expect(await p.evaluate(()=>{const m=document.querySelector('main');return m.scrollWidth<=m.clientWidth})).toBe(true)}expect(p.fout).toEqual([])});
test('weiden: paaltjes bij stripweiden beginnen bij de draad van vandaag, met je eigen verschoven stroken',async({browser})=>{
  const p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1},gr_('w1','Kamp 1',0,0,400,200),mk({w:'w1',wt:'Kamp 1',d:'2026-07-09',n:60,wm:{t:'sw',w:['w1'],m:[],n:8,x:2}})]);await zomer(p);await weW(p);await p.locator('main [data-a="pz"]').click();
  /* dag twee: strook 3 en 4, dus de draad voor vandaag staat tussen 4 en 5, halverwege */
  await expect(p.locator('#pz-n')).toContainText('Draad tussen strook 4 en 5, 200 meter');await expect(p.locator('.pzm b')).toHaveText('200 meter');await expect(p.locator('#pz-n')).toContainText('van 14 staan');await p.locator('[data-a="hmt"]').click();
  await p.locator('main [data-a="we"]').first().click();await p.locator('[data-a="weka"]').click();const n=parseInt(await p.locator('#ka-n').textContent());for(let i=n;i>4;i--)await p.locator('[data-a="kan"][data-n="-1"]').click();await expect(p.locator('#ka-n')).toHaveText('4 stroken');const b=await p.locator('.dg').first().boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2;await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+10,y,{steps:3});await p.mouse.move(x+20,y,{steps:3});await p.mouse.up();await p.locator('[data-a="kaok"]').click();
  const g=(await soort(p,'groep'))[0].wm,m=(g.dr.w1[0][0][0][0]-5.5)*68500;expect(g.n).toBe(4);expect(m).toBeGreaterThan(110);await p.locator('#dlg [data-a="pz"]').click();await p.locator('[data-a="pzn"][data-n="1"]').click();await expect(p.locator('#pz-n')).toContainText('van 6 staan');expect(p.fout).toEqual([])});
test('weiden: paaltjes kiezen op de kaart, zonder locatie, en op samengevoegd land',async({browser})=>{
  const p=await nieuw(browser,null,null,hulpD({id:'l1',k:'land',t:'Grote kamp',u:5},gr_('a','Achter',0,0,200,200,{ld:'l1'}),gr_('b','Voor',208,0,200,200,{ld:'l1'})));await zomer(p);await p.evaluate(()=>{navigator.geolocation.watchPosition=(ok,nee)=>{setTimeout(()=>nee({code:1}),0);return 1}});
  await weKies(p,'nnw',['L:l1']);await p.locator('[data-a="wekaf"]').click();await p.locator('[data-a="kaok"]').click();await p.locator('#dlg [data-a="pz"]').click();await expect(p.locator('#pz-n')).toContainText(/0 van \d+ staan/);
  /* tik op de kaart kiest het paaltje */
  const k=await p.locator('#hm-k path.leaflet-interactive, #hm-k path').evaluateAll(E=>{const c=E.filter(e=>e.getAttribute('stroke-width')==='1.5').map(e=>e.getBoundingClientRect()).at(-1);return[c.x+c.width/2,c.y+c.height/2]});await p.mouse.click(...k);await expect(p.locator('#pz-n h2')).not.toHaveText('Paaltje 1');
  await p.locator('[data-a="hmh"]').click();await expect(p.locator('#pz-n')).toContainText(/locatie|plek/i);await expect(p.locator('.pzr')).toHaveCount(0);await foto(p,'pz-nee');expect(p.fout).toEqual([])});
const naarV=p=>p.locator('#n [data-t="vandaag"]').click();
test('vandaag: draad opschuiven bij stripweiden, met de meters vanaf waar hij stond',async({browser})=>{
  const p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1},gr_('w1','Kamp 1',0,0,400,200),mk({w:'w1',wt:'Kamp 1',d:'2026-07-09',n:60,wm:{t:'sw',w:['w1'],m:[],n:8,x:2}})]);await zomer(p);await naarV(p);const M=p.locator('main');
  /* dag twee: strook 3 en 4, dus twee keer 50 meter */
  await expect(M).toContainText('Draad 2 keer 50 meter opschuiven');await expect(M.locator('.drk rect')).toHaveCount(2);await foto(p,'dr-sw');await M.locator('[data-a="pz"]').click();
  await expect(p.locator('#pz-n')).toContainText('0 van 4 staan');await expect(p.locator('#pz-n h2')).toHaveText('Paaltje 1');await expect(p.locator('.pzm')).toContainText('Zet hem 50 meter verder dan waar de draad stond');await expect(p.locator('.pzm')).toContainText('Vanaf de hoek is het 150 meter');await foto(p,'dr-pz');
  for(let i=0;i<4;i++)await p.locator('[data-a="pzok"]').click();await expect(p.locator('#pz-n')).toContainText('Alle paaltjes staan');await p.locator('[data-a="hmt"]').click();await expect(M).toContainText('De draad staat goed voor vandaag');await expect(M.locator('.drk')).toHaveCount(0);
  for(const w of[320,412]){await p.setViewportSize({width:w,height:800});expect(await p.evaluate(()=>{const m=document.querySelector('main');return m.scrollWidth<=m.clientWidth})).toBe(true)}expect(p.fout).toEqual([])});
test('vandaag: draad op de eerste en de laatste dag van een perceel, ook als er maar één perceel is',async({browser})=>{
  for(const[d,n,x,t]of[['2026-07-10',8,2,'Eerste draad 50 meter vanaf de rand, daarna steeds 50 meter opschuiven'],['2026-07-07',8,2,'Draad 50 meter opschuiven'],['2026-07-03',8,1,'Laatste strook, de draad mag weg'],['2026-07-05',8,2,'Draad 2 keer 50 meter opschuiven']]){
    const p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1},gr_('w1','Kamp 1',0,0,400,200),mk({w:'w1',wt:'Kamp 1',d,n:60,wm:{t:'sw',w:['w1'],m:[],n,x}})]);await zomer(p);await naarV(p);await expect(p.locator('main')).toContainText(t);expect(p.fout).toEqual([]);await p.context().close()}});
test('vandaag: in een verdeeld stuk land de draden om het deel van vandaag',async({browser})=>{
  const p=await nieuw(browser,null,null,hulpD(gr_('kop','Kopland',0,0,400,300)));await zomer(p);await weKies(p,'nnw',['kop']);await p.locator('[data-a="wekaf"]').click();await p.locator('[data-a="kaok"]').click();await weDicht(p);
  const A=(await lokaal(p)).filter(x=>!x.del),g=A.find(x=>x.k==='groep');for(const[d,t,n]of[['2026-07-08','Draad verzetten naar Kopland C','0 van 2 staan'],['2026-07-10','Draad verzetten naar Kopland A','0 van 2 staan']]){
    const q=await nieuw(browser,null,null,A.map(x=>x===g?{...g,w:'kop',wt:'Kopland A',d}:x));await zomer(q);await naarV(q);await expect(q.locator('main')).toContainText(t);await foto(q,'dr-nnw'+d.slice(-2));await q.locator('main [data-a="pz"]').click();await expect(q.locator('#pz-n')).toContainText(n);expect(q.fout).toEqual([]);await q.context().close()}});
const WU=(x={},...r)=>[{id:'inst',k:'inst',mod:{vee:1},u:1},...['a','b','c','d'].map((i,n)=>gr_(i,'Kamp '+(n+1),n*110,0,100,200)),mk({w:'a',wt:'Kamp 1',d:'2026-04-15',n:60,wm:{t:'nnw',w:['a','b','c','d'],m:[],n:1,s:'2026-04-15'},...x}),...r];
test('weide-uren: tellen zonder invoer, met de gewone tijd in te stellen en een afwijkende dag met een tik',async({browser})=>{
  const p=await nieuw(browser,null,null,WU());await zomer(p);await weW(p);const D=p.locator('#dlg'),wu=async()=>(await soort(p,'groep'))[0].wu;
  /* 15 april tot en met 10 juli is 87 dagen van 7 uur */
  await expect(p.locator('.wuk')).toContainText('Weide-uren 2026609 uur87 dagen');await foto(p,'wu-weiden');await p.locator('.wuk').click();await expect(D.locator('.wug')).toContainText('609 uur in 2026');await expect(D).toContainText('87 van 120 dagen');await expect(D).toContainText('nog 111');await foto(p,'wu-o');
  await D.locator('[data-d="2026-07-08"]').click();await expect(D.locator('#wu-d')).toContainText('7 uur buiten');await D.locator('#wu-d').getByText('Binnen',{exact:true}).click();await expect(D.locator('.wug')).toContainText('602 uur in 2026');await expect(D.locator('.wug')).toContainText('86 dagen');expect((await wu()).a).toEqual({'2026-07-08':0});
  await D.locator('#wu-d').getByText('Buiten',{exact:true}).click();await expect(D.locator('.wug')).toContainText('609 uur');expect((await wu()).a).toEqual({});
  /* de eerste keer geldt de tijd voor alle dagen, later vanaf vandaag */
  await D.getByRole('button',{name:'Half uur meer',exact:true}).click();await D.getByRole('button',{name:'Half uur meer',exact:true}).click();await D.getByRole('button',{name:'Opslaan'}).click();await expect(D.locator('.wug')).toContainText('696 uur');
  await D.getByRole('button',{name:'Dag en nacht'}).click();await D.getByRole('button',{name:'Geldt vanaf vandaag'}).click();await expect(D.locator('.wug')).toContainText('704 uur');
  for(const w of[320,412]){await p.setViewportSize({width:w,height:800});expect(await p.evaluate(()=>{const d=document.querySelector('#dlg');return d.scrollWidth<=d.clientWidth})).toBe(true)}
  await foto(p,'wu-o2');await D.locator('[data-a="wum"]').first().click();await expect(D.locator('h3').filter({hasText:'juni 2026'})).toBeVisible();await D.locator('[data-d="2026-06-01"]').click();await D.getByText('Buiten sinds deze dag').click();await expect(D.locator('.wug')).toContainText('40 dagen');
  /* op Vandaag met een tik binnen, en weer terug */
  await weDicht(p);await naarV(p);await expect(p.locator('.wuv')).toContainText('Vandaag ongeveer 16 uur buiten');await foto(p,'wu-vd');await p.getByRole('button',{name:'Blijven binnen'}).click();await expect(p.locator('.wuv')).toContainText('Vandaag binnen');await p.getByRole('button',{name:'Toch buiten'}).click();await expect(p.locator('.wuv')).toContainText('16 uur');expect(p.fout).toEqual([])});
test('weide-uren: naar binnen sluit de periode, weer naar buiten begint een nieuwe, en verdelen of een andere methode telt door',async({browser})=>{
  const p=await nieuw(browser,null,null,WU({},{id:'pl',k:'plek',t:'Ligboxenstal',u:1},{id:'jv',k:'groep',t:'Pinken',n:20,w:'d',wt:'Kamp 4',d:'2026-07-01',log:[],u:1}));await zomer(p);const g=async()=>(await soort(p,'groep')).find(x=>x.id==='mk'),K=p.locator('main .wuk'),naar=async w=>{await p.locator('#st [data-a="vv"][data-v="g"]').click();await p.locator('main button',{hasText:'Dieren verplaatsen'}).click();await p.locator('#dlg button',{hasText:'Melkkoeien'}).first().click();await p.locator(`[data-a="grnaar"][data-w="${w}"]`).click()};
  /* een groep zonder planning op het land telt ook: tien dagen dag en nacht */
  await weW(p);await expect(K.nth(1)).toContainText('240 uur10 dagen');
  /* andere methode: de eerdere dagen blijven staan */
  await K.first().click();await weDicht(p);await p.locator('main [data-a="we"]').first().click();await p.locator('#dlg [data-a="weK"]').click();await p.locator('#dlg [data-k="kz"]').click();await p.locator('[data-a="weOp"]').click();await weDicht(p);await expect(K.first()).toContainText('87 dagen');
  /* naar binnen: vandaag telt niet meer mee, en daarna staat de teller stil */
  await naar('pl');await weW(p);await expect(K.first()).toContainText('86 dagen');expect((await g()).wu.p).toEqual([['2026-04-15','2026-07-10']]);
  await p.clock.setFixedTime(new Date('2026-07-20T12:00'));await p.reload();await veeT(p);await weW(p);await expect(K.first()).toContainText('86 dagen');
  await naar('a');await p.clock.setFixedTime(new Date('2026-07-21T12:00'));await p.reload();await veeT(p);await weW(p);await expect(K.first()).toContainText('88 dagen');
  /* ongedaan maken zet ook de uren terug */
  await naar('pl');await p.locator('#toast button').click();await weW(p);await expect(K.first()).toContainText('88 dagen');expect((await g()).wu.p.length).toBe(1);expect(p.fout).toEqual([])});
test('weide-uren: blijven ze binnen, dan gaat de hele periode er in één keer af, en de groep blijft waar hij is',async({browser})=>{
  const p=await nieuw(browser,null,null,WU({t:'Melkkoeien 2',ms:'st2'}));await zomer(p);await weW(p);const D=p.locator('#dlg'),G=async()=>(await soort(p,'groep'))[0];
  await p.locator('.wuk').click();await D.getByText('Ze staan binnen').click();await foto(p,'wu-bin');await D.getByText('De hele periode, sinds').click();await expect(D.locator('.wug')).toContainText('0 uur in 2026');await expect(D).toContainText('Binnen sinds wo 15 apr');let g=await G();expect(g.w).toBe('a');expect(g.wu.p).toEqual([]);
  await weDicht(p);await naarV(p);await expect(p.locator('main')).toContainText('Binnen sinds wo 15 apr');await foto(p,'wu-binvd');await p.getByRole('button',{name:'Weer naar buiten'}).click();await expect(p.locator('.wuv')).toContainText('7 uur');
  /* vanaf een andere dag: wat ervoor ligt blijft staan */
  await p.locator('.wuv .nn').click();await expect(D.locator('.wug')).toContainText('1 dag buiten');await D.locator('[data-a="wum"]').first().click();await D.locator('[data-d="2026-06-01"]').click();await D.getByText('Buiten sinds deze dag').click();await expect(D.locator('.wug')).toContainText('40 dagen');
  await D.getByText('Ze staan binnen').click();await p.fill('#wu-bd','2026-06-11');await D.getByText('Kiezen').click();await expect(D.locator('.wug')).toContainText('10 dagen');for(const w of[320,412]){await p.setViewportSize({width:w,height:800});expect(await p.evaluate(()=>{const d=document.querySelector('#dlg');return d.scrollWidth<=d.clientWidth})).toBe(true)}
  await weDicht(p);await p.locator('#toast button').click();await veeT(p);await weW(p);await expect(p.locator('main .wuk')).toContainText('40 dagen');expect(p.fout).toEqual([])});
test('weiden: samengevoegd land verdelen, stroken, blokken, en een groep die de app niet kent',async({browser})=>{
  const p=await nieuw(browser,null,null,[...hulpD({id:'l1',k:'land',t:'Grote kamp',u:5},gr_('a','Achter',0,0,200,200,{ld:'l1'}),gr_('b','Voor',208,0,200,200,{ld:'l1'}),gr_('c','Zij',0,300,200,200)),{id:'sch',k:'groep',t:'Schapen',n:45,w:'L:l1',wt:'Grote kamp',d:'2026-07-01',log:[],u:1}]);await zomer(p);
  await weKies(p,'nnw',['L:l1']).then(()=>p.locator('[data-a="wekaf"]').click());await expect(p.locator('#ka-n')).toHaveText('6 delen');await foto(p,'h-land');await p.locator('[data-a="kaok"]').click();await expect(p.locator('#dlg .nl button')).toHaveCount(6);
  const P=await soort(p,'perc');expect(P.reduce((t,q)=>t+q.ha,0)).toBeCloseTo(12,5);const s=(await soort(p,'groep')).find(g=>g.id==='sch'),w=(await soort(p,'groep')).find(g=>g.id==='mk').wm.w;expect(w).toContain(s.w);expect(s.d).toBe('2026-07-01');
  await weDicht(p);await weKies(p,'sw',[]);await p.locator('[data-a="weka"]').click();await expect(p.locator('#ka-n')).toContainText('stroken');await expect(p.locator('#ka-l')).toContainText('meter');await foto(p,'h-stroken');await p.setViewportSize({width:320,height:640});expect(await p.evaluate(()=>document.querySelector('#dlg').scrollWidth<=document.querySelector('#dlg').clientWidth)).toBe(true);await foto(p,'h-smal');await p.setViewportSize({width:412,height:860});await p.locator('[data-a="kaok"]').click();await expect(p.locator('#dlg')).toContainText('Stroken');await weDicht(p);expect((await soort(p,'perc')).length).toBe(P.length);
  await weW(p);await p.locator('[data-a="we"][data-id="sch"]').last().click();await p.locator('[data-k="st"]').click();await p.locator('[data-a="wet"][data-w="c"]').click();await expect(p.locator('#we-b')).toContainText('Hoeveel gras deze dieren eten weet de app niet');await p.locator('[data-a="weOp"]').click();await p.locator('.how summary').first().click();await p.fill('#we-o','1,5');await p.locator('#weof button').click();await expect(p.locator('#dlg')).toContainText('Voor 45 dieren heb je in de zomer ongeveer 1,1 ha nodig');
  await weDicht(p);await foto(p,'h-tab');expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect(p.fout).toEqual([])});
test('mijn boerderij: vanuit Meer, met locaties en de plek op de kaart, en terug',async({browser})=>{
  const p=await nieuw(browser,null,null,veeD());await p.locator('#n [data-t="meer"]').click();await p.locator('main [data-a="boer"]').click();await expect(p.locator('#n [aria-current]')).toHaveText('Meer');await expect(p.locator('main h2')).toHaveText(['Stallen en locaties','Voersilo\'s','Plek op de kaart']);await foto(p,'boerderij');
  await p.locator('[data-a="locn"]').click();await p.fill('#lc-t','Huurstal');await p.locator('#lcf button.p').click();await expect(p.locator('#plb')).toContainText('Huurstal');await p.locator('#plb [data-a="locb"]',{hasText:'Huurstal'}).click();await p.locator('#dlg [data-a="plx"]').click();await expect(p.locator('#plb')).not.toContainText('Huurstal');await p.locator('#toast [data-a="undo"]').click();await expect(p.locator('#plb')).toContainText('Huurstal');
  await p.reload();await expect(p.locator('h1')).toHaveText('Mijn boerderij');await p.setViewportSize({width:320,height:568});expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  /* de locaties zelf staan alleen hier, en Terug gaat naar Meer */
  await p.locator('#n [data-t="meer"]').click();await p.locator('main [data-a="boer"]').click();await p.locator('[data-a="boert"]').click();await expect(p.locator('h1')).toHaveText('Meer');
  await veeT(p);await viaVeem(p,'[data-v="b"]');await expect(p.locator('#plb')).toHaveCount(0);
  await boer(p);await p.locator('[data-a="erf"]').click();await expect(p.locator('#pn')).toContainText('Tik op de kaart');expect(p.fout).toEqual([]);
  const a=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{akker:1},u:1}]);await boer(a);await expect(a.locator('main h2')).toHaveText(['Plek op de kaart']);
  const g=await nieuw(browser);await g.evaluate(()=>{location.hash='boerderij'});await expect(g.locator('h1')).toHaveText('Boerderijapp')});

/* wat rekent of iets laat zien werkt zonder inloggen */
test('bezoeker: alle rekenhulpen werken zonder inloggen en houden hun invoer, ook na het inloggen',async({browser})=>{
  const G=maak(),p=await nieuw(browser,G,'jan@test.nl');await foto(p,'z1');await p.locator('main [data-t="rekenen"]').click();await expect(p.locator('main h1')).toHaveText('Rekenhulp');await foto(p,'z2');
  const ids=await p.locator('#cl [data-c]').evaluateAll(l=>l.map(x=>x.dataset.c));expect(ids.length).toBeGreaterThan(18);expect(ids).toContain('pot');
  for(const i of ids){await p.evaluate(i=>{location.hash='reken-'+i},i);await expect(p.locator('#out b').first()).toBeVisible();await expect(p.locator('main [data-a="login"]')).toHaveCount(0)}
  await p.evaluate(()=>{location.hash='reken-mest'});await p.fill('#c-mest-ha','11');await expect(p.locator('#out')).toContainText('275 m³');await p.reload();await expect(p.locator('#c-mest-ha')).toHaveValue('11');
  await p.evaluate(()=>{location.hash='reken-bult'});await p.fill('#b-ha','9');await p.selectOption('#b-si','+');await expect(p.locator('#f-op option',{hasText:'Torensilo'})).toHaveCount(0);await p.fill('#f-t','Plaat 1');for(const[k,v]of[['l','30'],['b','8']])await p.fill('#f-'+k,v);await p.locator('#ff button.p').click();await expect(p.locator('#toast')).toContainText('log in om hem te bewaren');await expect(p.locator('#b-si')).toContainText('Plaat 1');await foto(p,'z3');
  expect(await lokaal(p)).toEqual([]);expect(await p.evaluate(k=>localStorage.getItem(k+'c'),KEY)).toBeNull();
  await p.locator('#n [data-t="vandaag"]').click();await p.locator('main [data-a="login"]').click();await p.fill('#on-n','Hoeve');await p.locator('#onf button.p').click();await expect(p.locator('#dlg')).toContainText('zonder account 1 silo gemaakt');await p.locator('[data-a="gbew"]').click();
  await expect.poll(()=>Object.values(online(Object.values(G.F)[0])).some(x=>x.k==='silo'&&x.t==='Plaat 1')).toBe(true);await p.evaluate(()=>{location.hash='reken-bult'});await expect(p.locator('#b-ha')).toHaveValue('9');await expect(p.locator('#b-si')).toContainText('Plaat 1');expect(p.fout).toEqual([])});

test('bezoeker: vanuit een aangetikt perceel rekenen, en pas bij bewaren inloggen',async({browser})=>{
  const G=maak(),p=await bezoek(browser,buren,G);await tikM(p,100,100);await p.locator('#pn [data-a="pmeer"]').click();await foto(p,'z4');await p.locator('#dlg [data-c="mest"]').click();await expect(p.locator('#c-mest-ha')).toHaveValue('4');
  await p.evaluate(()=>{location.hash='land'});await p.waitForTimeout(600);if(!await p.locator('#pn [data-a="pmeer"]').count())await tikM(p,100,100);await p.locator('#pn [data-a="pmeer"]').click();await p.locator('#dlg [data-c="bult"]').click();await expect(p.locator('#b-ha')).toHaveValue('4');
  await p.evaluate(()=>{location.hash='land'});await p.waitForTimeout(600);if(!await p.locator('#pn [data-a="pmeer"]').count())await tikM(p,100,100);await p.locator('#pn [data-a="pmeer"]').click();await p.locator('#dlg [data-a="gmijn"]').click();await p.fill('#on-n','Hoeve');await p.locator('#onf button.p').click();
  await expect(p.locator('#dlg')).toContainText('zonder account 1 perceel gemaakt');await p.locator('[data-a="gbew"]').click();await expect.poll(()=>Object.values(online(Object.values(G.F)[0])).filter(x=>x.k==='perc').length).toBe(1);expect(p.fout).toEqual([])});

test('bezoeker: een tweede werkkaart laat de eerste heel, en beide gaan mee na het inloggen',async({browser})=>{
  const G=maak(),p=await bezoek(browser,buren,G),maakK=async(y,s)=>{await wkk(p);await tikM(p,100,y);await expect(p.locator('#pn h2')).toHaveText('4 ha');await p.locator('[data-a="kverder"]').click();await p.selectOption('#o-s',s);await p.locator('#of button.p').click();await expect(p.locator('#dlg')).toContainText('zolang dit tabblad open is');await p.locator('#dlg [data-a="dicht"]').first().click()};
  await maakK(100,'Maaien');await maakK(300,'Inkuilen');await wkk(p);await expect(p.locator('#pn h2')).toHaveText('Werkkaart maken');await wkk(p);
  expect(await p.evaluate(k=>JSON.parse(sessionStorage.getItem(k+'gast')).filter(x=>x.k==='perc'&&!x.del).length,KEY)).toBe(2);
  await p.locator('.mt [data-a="menu"]').click();await p.locator('.mn [data-a="login"]').click();await p.fill('#on-n','Hoeve');await p.locator('#onf button.p').click();await expect(p.locator('#dlg')).toContainText('2 percelen en 2 werkkaarten');await p.locator('[data-a="gbew"]').click();
  await expect.poll(()=>Object.values(online(Object.values(G.F)[0])).filter(x=>x.k==='opdr').length).toBe(2);expect(p.fout).toEqual([])});

test('werkkaarten: overzicht met open en klaar, vanaf de kaart en vanaf Vandaag',async({browser})=>{
  const d=n=>{const x=new Date();x.setDate(x.getDate()+n);return x.toLocaleDateString('sv')},o=(id,s,x)=>({id,k:'opdr',s,eh:'',pp:[['Noord',null]],...x}),n=p=>p.locator('#n button'),it=p=>p.locator('main .it');
  /* leeg, met vee en akkerbouw: niets op Vandaag, wel een vast plekje bij Land */
  let p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1,akker:1},u:1},vlak('Noord',0,0,200,200)]);await expect(n(p)).toHaveCount(5);await expect(p.locator('main section',{hasText:'Werkkaarten'})).toHaveCount(0);await foto(p,'wo-vandaag');
  await p.locator('#n [data-t="land"]').click();await p.locator('#st button',{hasText:'Werkkaarten'}).click();await expect(p.locator('h1')).toHaveText('Werkkaarten');await expect(p.locator('.empty')).toContainText('Nog geen werkkaarten');await foto(p,'wo-leeg');
  await expect(p.locator('#n [aria-current]')).toHaveText('Land');expect(p.fout).toEqual([]);
  /* alleen akkerbouw: ook bij Land */
  const ok=[-3,-10,-20,-30,-40,-50].map((x,i)=>o('g'+i,'Spuiten '+i,{d:d(x),ok:d(x)}));
  p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{akker:1},u:1},vlak('Noord',0,0,200,200),o('a','Ploegen',{d:''}),o('b','Maaien',{d:d(4)}),o('c','Mest uitrijden',{d:d(-1)}),...ok]);
  await expect(n(p)).toHaveText(['Vandaag','Land','Meer']);await p.locator('main section',{hasText:'Werkkaarten'}).locator('button').first().click();await expect(p.locator('#n [aria-current]')).toHaveText('Land');await expect(p.locator('#st [aria-current]')).toHaveText('Werkkaarten');
  await expect(it(p).locator('b')).toHaveText(['Mest uitrijden','Maaien','Ploegen','Spuiten 0','Spuiten 1','Spuiten 2','Spuiten 3','Spuiten 4','Spuiten 5']);await expect(p.locator('details.d1 summary')).toHaveText('Eerder: 1');await expect(it(p).nth(0).locator('.late')).toBeVisible();await foto(p,'wo-vol');
  for(const w of[320,390]){await p.setViewportSize({width:w,height:700});expect(await p.evaluate(()=>[document.documentElement,document.querySelector('#m'),document.querySelector('#n'),...document.querySelectorAll('#n button')].every(e=>e.scrollWidth<=e.clientWidth))).toBe(true);await foto(p,'wo-'+w)}
  await it(p).nth(1).locator('button').click();await expect(p.locator('#dlg h2')).toHaveText('Maaien');await p.locator('#dlg [data-a="ook"]').click();await p.locator('#dlg').evaluate(e=>e.open&&e.close());await expect(p.locator('main section').nth(0).locator('.it')).toHaveCount(2);await expect(p.locator('main section').nth(1)).toContainText('Maaien');
  /* van hieruit een nieuwe maken komt op de kaart uit, zonder land dat nog was aangetikt */
  await p.locator('main [data-a="kies"]').click();await expect(p.locator('#n [aria-current]')).toHaveText('Land');await expect(p.locator('#pn [data-a="kies"]')).toBeVisible();await p.locator('#pn [data-a="kies"]').click();
  await p.locator('.mt [data-a="menu"][data-m="m"]').click();await expect(p.locator('.mn button',{hasText:'erkkaart'})).toHaveCount(0);await foto(p,'wo-menu');await p.locator('#st [data-a="loon"]').click();await expect(p.locator('h1')).toHaveText('Werkkaarten');expect(p.fout).toEqual([])});

test('grashoogte met een liniaal: wisselen rekent de bewaarde maat om, en de link zegt waarmee gemeten is',async({browser})=>{
  const p=await kaart(browser,[vlak('Noord',0,0,200,200,{gew:'Grasland, blijvend',gh:24,ghd:dagen(0)})]);await knop(p,'onew');await p.locator('[data-kp="Noord"]').check();await p.selectOption('#o-s','Maaien');await expect(p.locator('[data-kg="Noord"]')).toHaveValue('24');
  await p.locator('#of [data-a="gm"][data-v="l"]').click();await expect(p.locator('[data-kg="Noord"]')).toHaveValue('40');await expect(p.locator('#o-t')).toContainText('± 12 ton ds');await p.fill('[data-kg="Noord"]','35');await expect(p.locator('#o-t')).toContainText('± 9,8 ton ds');await p.locator('#of button.p').click();await expect(p.locator('#dl-w')).toBeVisible({timeout:20000});await foto(p,'gl1');
  expect((await soort(p,'perc'))[0].gh).toBe(21);const q=await nieuw(browser);await q.goto(await p.locator('#dlg a',{hasText:'Bekijk als loonwerker'}).getAttribute('href'));await q.reload();await expect(q.locator('main section')).toContainText('gras 35 cm met liniaal, ± 9,8 ton ds');
  await p.locator('[data-a="bo"]').click();await expect(p.locator('#b-gh')).toHaveValue('35');await expect(p.locator('#b-opb')).toHaveValue('2460');await p.fill('#b-gh','40');await expect(p.locator('#b-opb')).toHaveValue('2950');expect([...p.fout,...q.fout]).toEqual([])});

test('werkkaarten zonder account: er kunnen er meer staan, en stoppen laat land van een andere kaart staan',async({browser})=>{
  const p=await bezoek(browser,buren),b=p.locator('main .it b'),maakt=async w=>{await p.locator('[data-a="kverder"]').click();await p.selectOption('#o-s',w);await p.locator('#of button.p').click();await expect(p.locator('#dlg h2')).toHaveText(w);await p.locator('#dlg [data-a="dicht"]').click()},open=async()=>{await p.locator('.mt [data-a="menu"][data-m="m"]').click();await p.locator('.mn [data-a="loon"]').click()};
  await wkk(p);await tikM(p,100,100);await maakt('Maaien');await wkk(p);await expect(p.locator('#pn h2')).toHaveText('Werkkaart maken');await tikM(p,100,300);await expect(p.locator('#pn h2')).toHaveText('4 ha');await maakt('Ploegen');
  await open();await expect(b).toHaveCount(2);await expect(p.locator('main')).toContainText('Bewaren kan na inloggen');await foto(p,'wo-gast');
  /* een derde beginnen, land van de eerste erbij en weer stoppen */
  await p.locator('main [data-a="kies"]').click();await p.waitForTimeout(400);await tikM(p,100,100);await expect(p.locator('#pn h2')).toHaveText('4 ha');await p.locator('#pn [data-a="kies"]').click();await expect(p.locator('.leaflet-tooltip')).toHaveCount(2);
  await p.reload();await open();await expect(b).toHaveCount(2);await expect(p.locator('main .it').first()).toContainText('1 stuk land, 4 ha');
  await p.locator('main .it button').first().click();await p.locator('#dlg [data-a="oed"]').click();await p.selectOption('#o-s','Zaaien');await p.locator('#of button.p').click();await expect(p.locator('#dlg h2')).toHaveText('Zaaien');await p.locator('#dlg [data-a="dicht"]').click();await expect(b).toHaveCount(2);await expect(b.filter({hasText:'Zaaien'})).toHaveCount(1);
  expect(await lokaal(p)).toEqual([]);expect(p.fout).toEqual([])});

test('bezoeker: gras vergelijken zonder inloggen, door grasland aan te tikken',async({browser})=>{
  const p=await bezoek(browser,buren);await p.context().route('https://planetarycomputer.microsoft.com/**',r=>r.fulfill({headers:{'access-control-allow-origin':'*'},json:{features:[],links:[]}}));await p.locator('#n [data-t="vandaag"]').click();await p.locator('main [data-a="bgr"]').click();await expect(p.locator('#pn h2')).toHaveText('Gras vergelijken');
  await tikM(p,100,100);await expect(p.locator('#pn')).toContainText('1 stuk grasland');await tikM(p,100,300);await expect(p.locator('#pn')).toContainText('2 stukken grasland');await foto(p,'z5');await p.locator('#pn [data-a="gras"]').click();await expect(p.locator('#dlg h2').first()).toHaveText('Gras vergelijken');await expect(p.locator('#dlg [data-a="login"]')).toHaveCount(0);await p.locator('#dlg [data-a="dicht"]').first().click();
  await p.locator('#pn [data-a="kies"]').click();await expect(p.locator('.leaflet-tooltip')).toHaveCount(0);expect(await lokaal(p)).toEqual([]);expect(p.fout).toEqual([])});

test('ontvangen werkkaart: blijft op het toestel zonder account, met de vinkjes, één keer, en is weg te halen',async({browser})=>{
  const p=await kaart(browser,[vlak('Noord',0,0,200,200),vlak('Zuid',0,300,200,200)]);await knop(p,'onew');for(const i of['Noord','Zuid'])await p.locator(`[data-kp="${i}"]`).check();await p.selectOption('#o-s','Maaien');await p.fill('#o-van','Jansen');await p.locator('#of button.p').click();
  const a=p.locator('#dlg a',{hasText:'Bekijk als loonwerker'}),u=await a.getAttribute('href'),it=q=>q.locator('main .it'),naar=async q=>{await q.goto('about:blank');await q.goto('/#werkkaarten');await expect(q.locator('h1')).toHaveText('Werkkaarten')};
  /* de maker zelf krijgt hem niet bij ontvangen */
  const [e]=await Promise.all([p.context().waitForEvent('page'),a.click()]);await expect(e.locator('main h1')).toHaveText('Maaien');expect(await e.evaluate(k=>localStorage.getItem(k+'ontv'),KEY)).toBe(null);await e.close();
  let q=await nieuw(browser);const c=q.context();await q.goto(u);await expect(q.locator('main')).toContainText('bewaard op dit toestel');await q.locator('main section [data-a="oaf"]').first().click();await foto(q,'on-kaart');await q.close();
  /* later, in een nieuw venster */
  q=await c.newPage();q.fout=fouten(q);await naar(q);await expect(it(q)).toHaveCount(1);await expect(q.locator('main h2')).toHaveText(['Ontvangen']);await expect(it(q)).toContainText('Maaien voor Jansen');await expect(it(q)).toContainText('2 stukken land');await expect(it(q)).toContainText('1 van 2 klaar');await foto(q,'on-lijst');
  await q.setViewportSize({width:320,height:568});expect(await past(q)).toBe(true);await foto(q,'on-320');
  await it(q).locator('[data-a="onto"]').click();await expect(q.locator('main h1')).toHaveText('Maaien');await expect(q.locator('main section [data-a="oaf"]')).toHaveText(['✓ Klaar','Klaar']);await q.locator('main section [data-a="oaf"]').nth(1).click();await q.goBack();await expect(it(q)).toContainText('alles klaar');
  await q.goto(u);await q.reload();await q.locator('main [data-a="loon"]').click();await expect(it(q)).toHaveCount(1);
  await it(q).locator('[data-a="ontx"]').click();await expect(q.locator('.empty')).toBeVisible();await q.locator('[data-a="ontu"]').click();await expect(it(q)).toContainText('alles klaar');await it(q).locator('[data-a="ontx"]').click();await naar(q);await expect(it(q)).toHaveCount(0);
  expect(await lokaal(q)).toEqual([]);expect([...p.fout,...q.fout]).toEqual([])});

test('torensilo hoort bij groepen: telt met hun dieren, volgt verplaatsen en deelt met een tweede silo',async({browser})=>{
  const g=(id,t,n=0)=>({id,k:'groep',t,n,w:'',log:[],u:1}),S=async p=>Object.fromEntries((await soort(p,'silo')).map(x=>[x.t,x]));
  const p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1},g('gm','Melkkoeien'),g('gs','Schapen',40),g('gd','Droog'),...[1,2,3,4].map(i=>({...koe(i),mlk:30,bk:5,gr:'gm'})),{id:'so',k:'silo',t:'Oud',op:'t',cap:10,vr:5,d:dagen(-10),vv:'b',u:1}]);
  /* zonder groep blijft alles zoals het was; een groep zonder melkkoeien vraagt om kilo's */
  await boer(p);await expect(p.locator('#silo')).toContainText('Nog ± 4,8 van 10 ton');await p.locator('#silo [data-a="new"]').click();await p.fill('#f-t','Silo 2');await p.selectOption('#f-op','t');await expect(p.locator('#f-vv')).toBeVisible();await p.fill('#f-cap','8');await p.fill('#f-vr','2');
  await p.locator('[data-sg="gs"]').check();await expect(p.locator('#f-vv')).toBeHidden();await expect(p.locator('[data-sk="gm"]')).toBeHidden();await p.locator('#ff button.p').click();await expect(p.locator('#fe')).toContainText('uit Schapen');await p.fill('[data-sk="gs"]','0,5');await p.locator('[data-sg="gm"]').check();await p.setViewportSize({width:320,height:568});expect(await past(p)).toBe(true);await foto(p,'sg1');await p.locator('#ff button.p').click();
  expect((await S(p))['Silo 2'].gr).toEqual([['gm',null],['gs',.5]]);await expect(p.locator('#silo')).toContainText('Torensilo voor Melkkoeien en Schapen');
  const dag=async()=>{await p.evaluate(()=>{location.hash='voer'});await p.locator('[data-a="vsel"][data-v="kuil"]').click();return p.locator('#bs')};
  await expect(await dag()).toContainText('40 kg per dag, voor Melkkoeien en Schapen');
  /* de oude silo ook voor de melkkoeien: samen delen ze de 20 kg, en wat er al uit was blijft eruit */
  await boer(p);await p.locator('#silo .it',{hasText:'Oud'}).locator('[data-a="edit"]').click();await p.locator('[data-sg="gm"]').check();await p.locator('#ff button.p').click();expect((await S(p)).Oud).toMatchObject({vr:4.8,d:dagen(0)});const d=await dag();await expect(d).toContainText('10 kg per dag, voor Melkkoeien');await expect(d).toContainText('30 kg per dag');expect(p.fout).toEqual([])});

test('broksilo volgt de groep: een koe eruit telt vanaf vandaag, en ongedaan maken zet alles terug',async({browser})=>{
  const p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1},{id:'gm',k:'groep',t:'Melkkoeien',n:0,w:'',log:[],u:1},...[1,2].map(i=>({...koe(i),mlk:30,bk:5,gr:'gm'})),{id:'so',k:'silo',t:'Silo',op:'t',cap:10,vr:5,d:dagen(-10),gr:[['gm',null]],u:1}]),s=async()=>(await soort(p,'silo'))[0];
  const kg=async n=>{await p.evaluate(()=>{location.hash='voer'});await p.locator('[data-a="vsel"][data-v="kuil"]').click();await expect(p.locator('#bs')).toContainText(n+' kg per dag, voor Melkkoeien')},groepen=async()=>{await p.evaluate(()=>{location.hash='vee'});await p.locator('[data-a="vv"][data-v="g"]').click()};
  await kg(10);await groepen();await p.locator('main [data-a="open"][data-id="gm"]').click();await expect(p.locator('#dlg')).toContainText('Eet uit Silo.');await p.locator('#dlg [data-a="grk"]').click();await p.locator('[data-a="grkf"][data-f="alle"]').click();await p.locator('[data-a="grkt"]',{hasText:'1'}).first().click();await p.locator('#gk-o').click();expect(await s()).toMatchObject({vr:4.9,d:dagen(0)});
  await p.locator('#toast button').click();expect(await s()).toMatchObject({vr:5,d:dagen(-10)});await kg(10);
  /* groep weg: de app zegt het, en de stand springt niet terug */
  await groepen();await p.locator('main [data-a="open"][data-id="gm"]').click();await p.locator('#dlg [data-a="gred"]').click();await p.locator('#dlg [data-a="grx"]').click();expect(await s()).toMatchObject({vr:4.9});await boer(p);await expect(p.locator('#silo')).toContainText('Nog ± 4,9 van 10 ton. De groep bestaat niet meer');expect(p.fout).toEqual([])});

test('torensilo voor brok: telt vanzelf af met de brok van de koeien, meldt op tijd, en bijvullen is een tik',async({browser})=>{
  const p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1},...[1,2,3,4].map(i=>({...koe(i),mlk:30,bk:5})),{id:'sx',k:'silo',t:'Silo oud',op:'t',cap:10,vr:.2,d:dagen(-4),vv:'b',u:1}]);
  /* 4 koeien x 5 kg = 20 kg per dag; van 200 kg is na 4 dagen 120 kg over, dus nog 6 dagen */
  await expect(p.locator('main')).toContainText('Silo oud is leeg');await foto(p,'to1');await p.locator('.it',{hasText:'Silo oud is leeg'}).locator('button').first().click();await expect(p.locator('#to-v')).toHaveValue('9,9');await p.fill('#to-v','12');await p.locator('#tof button.p').click();await expect(p.locator('#fe')).toContainText('Dat past niet');await p.fill('#to-v','6');await p.locator('#tof button.p').click();
  expect((await soort(p,'silo'))[0]).toMatchObject({vr:6.12,d:dagen(0)});await expect(p.locator('main')).not.toContainText('Silo oud is leeg');
  await boer(p);await p.locator('#silo [data-a="new"]').click();await p.fill('#f-t','Silo nieuw');await p.selectOption('#f-op','t');await expect(p.locator('#f-t')).toHaveValue('Silo nieuw');await expect(p.locator('#f-l')).toHaveCount(0);await p.fill('#f-cap','8');await p.fill('#f-vr','9');await p.locator('#ff button.p').click();await expect(p.locator('#fe')).toContainText('niet meer in zitten');await p.fill('#f-vr','2');await foto(p,'to2');await p.locator('#ff button.p').click();
  await expect(p.locator('#silo')).toContainText('Nog ± 2 van 8 ton');/* alleen de naam wijzigen laat de stand met rust */await p.locator('#silo .it',{hasText:'Silo oud'}).locator('[data-a="edit"]').click();await expect(p.locator('#f-vr')).toHaveValue('6,1');await p.fill('#f-t','Silo 1');await p.locator('#ff button.p').click();expect((await soort(p,'silo')).find(x=>x.t==='Silo 1').vr).toBe(6.12);
  await p.evaluate(()=>{location.hash='voer'});await p.locator('[data-a="vsel"][data-v="kuil"]').click();await expect(p.locator('main')).toContainText('20 kg per dag');await foto(p,'to3');
  /* een torensilo is geen plek voor een kuil */
  await p.evaluate(()=>{location.hash='reken-bult'});await expect(p.locator('#b-si option')).toHaveText(['Andere plek','Silo toevoegen']);await p.setViewportSize({width:320,height:568});await boer(p);expect(await past(p)).toBe(true);expect(p.fout).toEqual([])});

test('ontvangen werkkaart: een gewijzigde vervangt de oude, met vinkjes, en een oude link zet niets terug',async({browser})=>{
  const p=await kaart(browser,[vlak('Noord',0,0,200,200),vlak('Zuid',0,300,200,200),vlak('Oost',300,0,200,200)]),dl=p.locator('#dlg'),u=()=>dl.locator('a',{hasText:'Bekijk als loonwerker'}).getAttribute('href'),klaar=async()=>{await p.locator('#of button.p').click();await expect(dl.locator('[data-a="oed"]')).toBeVisible()};
  await knop(p,'onew');for(const i of['Noord','Zuid'])await p.locator(`[data-kp="${i}"]`).check();await p.selectOption('#o-s','Maaien');await klaar();const u1=await u();
  await p.waitForTimeout(1100);await dl.locator('[data-a="oed"]').click();await p.locator('[data-kp="Zuid"]').uncheck();await p.evaluate(()=>{document.querySelectorAll('#of details').forEach(d=>d.open=true)});await p.locator('[data-kp="Oost"]').check();await p.fill('#o-n','Hek dicht');await klaar();const u2=await u();expect(u2).not.toBe(u1);
  const q=await nieuw(browser),it=q.locator('main .it'),b=q.locator('#ontb'),open=async u=>{await q.goto('about:blank');await q.goto(u)},af=n=>q.locator('main section .it',{hasText:n}).locator('[data-a="oaf"]');
  await open(u1);await expect(b).toHaveCount(0);await af('Noord').click();await af('Zuid').click();await open(u2);await expect(b).toContainText('Gewijzigd');await expect(b).toContainText('Erbij: Oost.');await expect(b).toContainText('Vervallen: Zuid.');await expect(b).toContainText('opmerking');
  await expect(af('Noord')).toHaveText('✓ Klaar');await expect(af('Oost')).toHaveText('Klaar');await foto(q,'on-wijz');await q.setViewportSize({width:320,height:568});expect(await past(q)).toBe(true);await q.reload();await expect(b).toContainText('Erbij: Oost.');
  await open(u1);await expect(b).toContainText('oude versie');await foto(q,'on-oud');await b.locator('[data-a="onto"]').click();await expect(b).toContainText('Erbij: Oost.');
  await q.locator('main [data-a="loon"]').click();await expect(it).toHaveCount(1);await expect(it).toContainText('gewijzigd');await expect(it).toContainText('1 van 2 klaar');
  /* een link zonder nummer, van voor deze versie, blijft werken */
  const oud=await q.evaluate(()=>{const w=schrijver();w.v(1);w.v(0);w.t('Hooi halen');w.v(0);w.t('');w.v(0);w.t('Piet');w.v(1);w.v(0);w.t('Kamp');w.v(400);return w.uit()});await open('/#k='+oud);await expect(q.locator('main h1')).toHaveText('Hooi halen');await expect(b).toHaveCount(0);await q.locator('main [data-a="loon"]').click();await expect(it).toHaveCount(2);
  expect([...p.fout,...q.fout]).toEqual([])});

test('bezoeker: broksilo uitrekenen zonder inloggen',async({browser})=>{
  const p=await nieuw(browser);await p.evaluate(()=>{location.hash='reken-brok'});await expect(p.locator('#out')).toContainText('14 dagen');await p.fill('#c-brok-t','8,5');await expect(p.locator('#out')).toContainText('20 dagen');await p.fill('#c-brok-k','0');await expect(p.locator('#out')).toContainText('kan geen 0 zijn');
  await p.evaluate(()=>{location.hash='reken-bult'});await p.selectOption('#b-si','+');await expect(p.locator('#f-op option')).toHaveCount(2);expect(await lokaal(p)).toEqual([]);expect(p.fout).toEqual([])});
/* koeien verdelen: 24 koeien, twee stallen. Koe 1 geeft de meeste melk en is het langst gekalfd */
test('koeien verdelen: kiezen waarop, vergelijken, en soorten koeien bij elkaar',async({browser})=>{
  const dag=n=>new Date(Date.now()-n*864e5).toISOString().slice(0,10),K=Array.from({length:24},(_,i)=>({...koe(i+1),mlk:45-i,vet:4.4,eiw:3.5,g:i===23?'':dag(300-i*10),la:i%3===2?1:3,cg:i===4?400:i===5?200:i===6?200:80,sg:i%2?'b':'a'}));/* koe met oneven nummer staat in Stal 2 */
  const p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},st:[{id:'a',t:'Stal 2'},{id:'b',t:'Stal 3'}],u:1},...K]);
  await p.evaluate(()=>{location.hash='voer'});await p.locator('[data-a="vsel"][data-v="curve"]').click();await foto(p,'brok-knop');await p.locator('#vdb [data-a="vdeel"]').click();await expect(p.locator('#dlg h2')).toHaveText('Koeien verdelen');await p.locator('#dlg [data-a="dicht"]').click();await p.locator('[data-a="vmelk"]').click();await expect(p.locator('main h1')).toHaveText('Dieren');await expect(p.locator('#mkb .it')).toHaveText([/Stal 2\s*12 koeien/,/Stal 3\s*12 koeien/]);await foto(p,'vee-melkstal');
  await p.locator('#mkb [data-a="vsk"]').last().click();await expect(p.locator('#dlg h2')).toHaveText('Koeien in Stal 3');await expect(p.locator('#g-n')).toHaveValue(/^2, 4, 6/);await p.locator('#dlg [data-a="dicht"]').click();
  await p.locator('[data-a="vdeel"]').click();
  const R=()=>p.evaluate(()=>{const s={};for(let i=1;i<25;i++)s[i]=i%2?'a':'b';let weg=0;for(const d of document.querySelectorAll('#d-r details'))for(const u of d.querySelectorAll('.tgs u')){s[u.textContent]=d.querySelector('summary').textContent.startsWith('Naar Stal 2')?'a':'b';weg++}const f=g=>Object.keys(s).filter(n=>s[n]===g).map(Number);return{a:f('a'),b:f('b'),weg}}),reeks=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);
  await p.locator('summary',{hasText:'Meer keuzes'}).click();await p.locator('#d-m').uncheck();await p.selectOption('#d-o','m');expect((await R()).a).toEqual(reeks(1,12));await expect(p.locator('#d-r')).toContainText('33,5 liter');
  await p.selectOption('#d-o','d');await expect(p.locator('#d-hl')).toContainText('kortst gekalfd');await expect(p.locator('#d-r')).toContainText('Van 1 koe weet de app de kalfdatum niet');expect((await R()).a).toEqual(expect.arrayContaining(reeks(13,23)));
  await p.selectOption('#d-o','l');expect((await R()).a).toEqual(expect.arrayContaining([3,6,9,12,15,18,21,24]));
  /* gelijke mix: evenveel koeien, evenveel vaarzen, ongeveer evenveel melk; en met weinig verhuizen blijft meer staan */
  await p.selectOption('#d-o','g');await expect(p.locator('#d-hl')).toBeHidden();const g=await R(),som=a=>a.reduce((t,n)=>t+46-n,0);expect([g.a.length,g.a.filter(n=>n%3===0).length]).toEqual([12,4]);expect(Math.abs(som(g.a)-som(g.b))).toBeLessThan(24);
  await p.locator('#d-m').check();const g2=await R();expect(g2.weg).toBeLessThanOrEqual(g.weg);expect(g2.a.length).toBe(12);expect(Math.abs(som(g2.a)-som(g2.b))).toBeLessThan(36);
  /* hoog celgetal: koe 400, vaars boven 150, maar een oudere koe met 200 niet. Dit gaat voor op de vaarzen */
  await p.selectOption('[data-dr="cs"]','b');await p.selectOption('[data-dr="vz"]','a');let r=await R();expect(r.b).toEqual(expect.arrayContaining([5,6]));expect(r.a).toEqual(expect.arrayContaining([3,9,12,15,18,21,24]));
  await p.fill('[data-dc="a"]','3');await expect(p.locator('#d-r')).toContainText('meer koeien in Stal 2 dan je invulde: 7');await expect(p.locator('#d-rest')).toContainText('De andere 17');await p.fill('[data-dc="a"]','12');
  await p.locator('summary',{hasText:'Manieren vergelijken'}).click();await expect(p.locator('[data-dw]')).toHaveCount(5);await p.locator('[data-dw="m"]').click();await expect(p.locator('#d-o')).toHaveValue('m');await foto(p,'verdelen');
  expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('#dlg').scrollWidth<=document.querySelector('#dlg').clientWidth)).toBe(true);
  r=await R();await expect(p.locator('#d-k')).toHaveText('Verder met verhuizen');await p.locator('#d-k').click();await expect(p.locator('#dlg h2')).toHaveText('Koeien verhuizen');await p.locator('[data-a="vlal"]').click();await expect(p.locator('#dlg')).toContainText('Deze stap is klaar');await p.locator('#vl-l button.p[data-a="vlr"]').click();await p.locator('[data-a="vlal"]').click();await expect(p.locator('#dlg')).toContainText('Alle koeien zijn verhuisd');await p.locator('[data-a="vlweg"]').click();await expect(p.locator('#dlg')).toBeHidden();const l=await lokaal(p);expect(l.filter(x=>x.k==='koe'&&x.sg==='a').map(x=>+x.nr).sort((a,b)=>a-b)).toEqual(r.a.sort((a,b)=>a-b));expect(l.find(x=>x.k==='inst').vd).toMatchObject({op:'m',cs:'b',vz:'a'});
  /* de keuze blijft bewaard */
  await p.locator('[data-a="vdeel"]').click();await expect(p.locator('#d-o')).toHaveValue('m');await expect(p.locator('#d-r')).toContainText('Alle koeien staan al goed');expect(p.fout).toEqual([])});
/* vier koeien, 1 en 2 moeten ruilen. Koe 1 staat ook op de locatie Stal 2, koe 2 loopt in de wei */
const verhK=()=>{const K=[1,2,3,4].map(n=>({...koe(n),wn:String(1000+n),mlk:[20,40,41,19][n-1],la:3,sg:n%2?'a':'b'}));Object.assign(K[0],{w:'S:a',wt:'Stal 2',wd:'2026-01-02'});Object.assign(K[1],{w:'wei',wt:'Lange stuk',wd:'2026-01-02'});return K},
  verhI=x=>({id:'inst',k:'inst',mod:{vee:1},st:[{id:'a',t:'Stal 2'},{id:'b',t:'Stal 3'}],vd:{op:'m',hoog:'a',min:0,cap:{a:2}},u:1,...x}),wei={id:'wei',k:'perc',t:'Lange stuk',ha:2,gew:'Grasland, blijvend',u:1},
  naarVerd=async p=>{await veeT(p);await viaVeem(p,'[data-v="b"]');await p.locator('[data-a="vdeel"]').click()},
  vlK=(p,n)=>p.locator('#dlg .gk [data-a="vlt"][data-id="koe-'+n+'"]'),stap=(p,n)=>p.locator('#dlg .chips [data-a="vlr"]').nth(n-1);
test('verhuislijst: stap voor stap afvinken verhuist de koe, met register, en weer uitvinken laat niets achter',async({browser})=>{
  const p=await nieuw(browser,null,null,[verhI(),wei,...verhK()]),c=async n=>(await lokaal(p)).find(x=>x.id==='koe-'+n),vp=()=>soort(p,'vp');
  await naarVerd(p);await p.locator('#d-k').click();await expect(p.locator('#vl-s')).toContainText('Nog 2 koeien');await expect(p.locator('#dlg .chips button')).toHaveCount(2);await expect(p.locator('#dlg h3')).toHaveText('Van Stal 3 naar Stal 2');
  /* de koe staat nog in haar oude stal; het bericht heeft alle nummers per stap */
  expect([(await c(1)).sg,(await c(2)).sg]).toEqual(['a','b']);const wa=p.locator('#dlg a.kn');if(await wa.count())expect(decodeURIComponent(await wa.getAttribute('href'))).toContain('Van Stal 3 naar Stal 2 (1):\n2\n\nVan Stal 2 naar Stal 3 (1):\n1');
  const voor=await c(1);await stap(p,2).click();await vlK(p,1).click();await expect(p.locator('#vl-s')).toContainText('1 van 2 verhuisd');expect(await c(1)).toMatchObject({sg:'b',w:'S:b'});let v=await vp();expect(v.length).toBe(1);expect(v[0]).toMatchObject({w:'S:b',dr:[['koe-1','1','','Stal 2','','2026-01-02']]});
  /* per ongeluk: alles weer zoals het was */
  await vlK(p,1).click();await expect(p.locator('#vl-s')).toContainText('Nog 2 koeien');const na=await c(1);expect({...na,u:0}).toEqual({...voor,u:0});expect((await vp()).length).toBe(0);
  await vlK(p,1).click();await p.locator('#dlg [data-a="dicht"]').click();await expect(p.locator('#mkb')).toContainText('Nog 1 koe te verhuizen');
  await p.reload();await p.locator('#n [data-t="vandaag"]').click();await expect(p.locator('h1')).toHaveText('1 ding te doen');await expect(p.locator('main')).toContainText('1 naar Stal 2. 1 van 2 klaar');await foto(p,'verhuis-vandaag');await p.locator('main [data-a="vlo"]').click();
  /* het nummer typen, ook het werknummer. Koe 2 loopt in de wei: alleen de melkstal verandert */
  await p.fill('#vl-q','3');await expect(p.locator('#vl-l')).toContainText('Koe 3 hoeft niet te verhuizen. Ze hoort in Stal 2');await p.fill('#vl-q','99');await expect(p.locator('#vl-l')).toContainText('staat niet bij Dieren');await p.fill('#vl-q','1002');await expect(p.locator('#vl-l')).toContainText('Koe 2 moet naar');
  await p.locator('#vl-l button.p').click();await expect(p.locator('#vl-s')).toContainText('Alle koeien zijn verhuisd');await expect(p.locator('#vl-q')).toHaveValue('');expect(await c(2)).toMatchObject({sg:'a',w:'wei'});expect((await vp()).length).toBe(1);
  await p.locator('#vl-v [data-a="vlweg"]').click();await expect(p.locator('main [data-a="vlo"]')).toHaveCount(0);expect((await soort(p,'vl')).length).toBe(0);expect(p.fout).toEqual([])});
/* eerste keer: nog geen melkstal bij de koeien. 1, 2 en 3 staan in de Ligboxenstal, dat is Stal 2. Van koe 4 is niets bekend */
test('verhuislijst bij de eerste indeling: de app vraagt een keer waar de melkstal is en vergelijkt daarna met de locatie',async({browser})=>{
  const K=verhK().map((c,i)=>({...c,sg:'',...(i<3?{w:'lig',wt:'Ligboxenstal',wd:'2026-01-02'}:{w:undefined})}));
  const p=await nieuw(browser,null,null,[verhI(),{id:'lig',k:'plek',t:'Ligboxenstal',u:1},...K]),l=async()=>{const a=await lokaal(p);return[1,2,3,4].map(n=>{const c=a.find(x=>x.id==='koe-'+n);return[c.sg,c.w||'']})};
  await naarVerd(p);await expect(p.locator('#dlg h2')).toHaveText('Wat hoort bij welke melkstal?');await expect(p.locator('#wkf')).toContainText('Ligboxenstal, 3 koeien');await foto(p,'verhuis-vraag');await p.selectOption('[data-wk="lig"]','a');await p.locator('#wkf button.p').click();
  await p.locator('#d-k').click();await expect(p.locator('#dlg h2')).toHaveText('Staan de koeien al goed?');await expect(p.locator('#dlg')).toContainText('Van 1 koe weet de app nog niet');await p.locator('#vd-l').click();
  /* 2 en 3 staan al goed en zijn meteen vastgelegd; 1 moet weg en 4 is onbekend */
  expect(await l()).toEqual([['','lig'],['a','lig'],['a','lig'],['','']]);await expect(p.locator('#vl-s')).toContainText('Nog 2 koeien');await expect(p.locator('#dlg h3')).toHaveText('Van Ligboxenstal naar Stal 3');
  await p.locator('[data-a="vlal"]').click();await p.locator('#vl-l button.p').click();await expect(p.locator('#dlg h3')).toHaveText('Naar Stal 3');await p.locator('[data-a="vlal"]').click();await p.locator('#vl-v [data-a="vlweg"]').click();
  expect(await l()).toEqual([['b','S:b'],['a','lig'],['a','lig'],['b','']]);expect((await soort(p,'vp')).map(v=>v.dr.map(q=>q[3]))).toEqual([['Ligboxenstal']]);
  /* daarna vraagt hij het niet meer */
  await p.locator('[data-a="vdeel"]').click();await expect(p.locator('#dlg h2')).toHaveText('Koeien verdelen');await expect(p.locator('#d-r')).toContainText('Alle koeien staan al goed');expect(p.fout).toEqual([])});
test('melkstal en locatie kloppen niet: staat op Vandaag, en is op twee manieren op te lossen',async({browser})=>{
  const K=verhK();Object.assign(K[2],{w:'S:b',wt:'Stal 3',wd:'2026-01-02'});
  for(const zo of[0,1]){const p=await nieuw(browser,null,null,[verhI(),wei,...K]),c=async()=>(await lokaal(p)).find(x=>x.id==='koe-3');
    await p.locator('#n [data-t="vandaag"]').click();await expect(p.locator('main')).toContainText('1 koe staat niet in de goede melkstal');await p.locator('main [data-a="mkfout"]').click();await expect(p.locator('#dlg')).toContainText('1 koe van Stal 3 naar Stal 2');
    if(zo){await p.locator('[data-a="mkzo"]').click();expect(await c()).toMatchObject({sg:'b',w:'S:b'})}else{await p.locator('[data-a="mklijst"]').click();await expect(p.locator('#dlg h3')).toHaveText('Van Stal 3 naar Stal 2');await vlK(p,3).click();expect(await c()).toMatchObject({sg:'a',w:'S:a'});
      await vlK(p,3).click();expect(await c()).toMatchObject({sg:'a',w:'S:b'});await vlK(p,3).click();await p.locator('#vl-v [data-a="vlweg"]').click()}
    await expect(p.locator('main')).not.toContainText('goede melkstal');expect(p.fout).toEqual([]);await p.context().close()}});
/* verzonnen bedrijf: 176 koeien in twee groepen, 140 geven melk en zijn gelijk verdeeld, en de grote groep staat in januari op een weiland */
const stalGroepen=()=>{const stal=(i)=>i<140?(i%2?'a':'b'):'',K=Array.from({length:176},(_,i)=>({...koe(i+1),la:3,g:'2026-06-01',gr:i<25?'g2':'g3',sg:stal(i),...(i<140?{mlk:20+i%25}:i<164?{dr:'2026-12-01'}:{})}));
  return[{id:'inst',k:'inst',mod:{vee:1},st:[{id:'a',t:'Stal Oost'},{id:'b',t:'Stal West'}],u:1},{id:'wei1',k:'perc',t:'Kerkweide',ha:5,gew:'Grasland, blijvend',u:1},{id:'g2',k:'groep',t:'Melkkoeien Oost',n:0,w:'S:a',wt:'Stal Oost',d:'2026-12-20',log:[],u:1},{id:'g3',k:'groep',t:'Melkkoeien West',n:0,w:'wei1',wt:'Kerkweide',d:'2026-12-20',log:[],u:1},...K]},
  winter=p=>p.clock.setFixedTime(new Date('2027-01-02T10:00:00+01:00'));
test('groepen en melkstallen: ook van een groep in de wei weet de app de stal, dus er komt een verhuisactie',async({browser})=>{
  const c=await browser.newContext({serviceWorkers:'block'}),p=await c.newPage();await winter(p);await c.route('**/percelen/index.json',r=>r.fulfill({status:404}));await binnen(c,stalGroepen());p.fout=fouten(p);await p.goto('/');
  const K=async()=>(await lokaal(p)).filter(x=>x.k==='koe'),tel=async f=>(await K()).filter(f).length;
  await veeT(p);await viaVeem(p,'[data-v="b"]');await expect(p.locator('#mkr summary')).toHaveText('36 koeien zonder melkstal: 24 droog, 12 geen melk bekend uit de MPR');await foto(p,'stalgroep-voor');
  /* de groep hoort bij zijn stal en weidt ernaast. Dat leidt de app af uit de naam: geen vraag, en er is nog niets veranderd */
  await expect(p.locator('#mkb')).toContainText('71 koeien staan niet in de goede melkstal');expect((await soort(p,'groep')).some(g=>g.ms)).toBe(false);
  await p.locator('#mkb [data-a="mkfout"]').click();await expect(p.locator('#dlg h2')).toHaveText('Moeten deze koeien verhuizen?');
  /* in groep 2 (koe 1-25) horen de 13 oneven nummers in stal b; in groep 3 (26-140) de 58 even nummers in stal a */
  await expect(p.locator('#dlg')).toContainText('13 koeien van Stal Oost naar Stal West');await expect(p.locator('#dlg')).toContainText('58 koeien van Stal West naar Stal Oost');await foto(p,'stalgroep-keuze');await p.locator('[data-a="mklijst"]').click();await expect(p.locator('#vl-s')).toContainText('Nog 71 koeien');
  const k1=async()=>(await K()).find(x=>x.nr==='1'),voor=await k1();await p.fill('#vl-q','1');await p.locator('#vl-l button.p').click();expect(await k1()).toMatchObject({sg:'b',gr:'g3',w:'wei1'});await p.fill('#vl-q','1');await p.locator('#vl-l button[data-a="vlt"]').first().click();const na=await k1();expect({...na,u:0}).toEqual({...voor,u:0});
  await p.locator('[data-a="vlal"]').click();await p.locator('#vl-l button.p').click();await p.locator('[data-a="vlal"]').click();await expect(p.locator('#vl-s')).toContainText('Alle koeien zijn verhuisd');await p.locator('#vl-v [data-a="vlweg"]').click();
  /* groep, locatie en melkstal zeggen nu hetzelfde */
  expect(await tel(x=>x.mlk>0&&x.sg==='a'&&x.gr==='g2')).toBe(70);expect(await tel(x=>x.mlk>0&&x.sg==='b'&&x.gr==='g3')).toBe(70);await expect(p.locator('#mkb')).not.toContainText('goede melkstal');await expect(p.locator('#mkb')).not.toContainText('Kloppen je groepen');await foto(p,'stalgroep-na');
  /* in het register staat een verhuizing van stal naar stal, zonder het weiland */
  const V=(await soort(p,'vp')).filter(v=>v.mk);expect(V.map(v=>[v.w,v.dr.length]).sort()).toEqual([['S:a',58],['S:b',13]]);expect(new Set(V.flatMap(v=>v.dr.map(d=>d[3])))).toEqual(new Set(['Stal Oost','Stal West']));
  await p.locator('#st [data-a="vv"][data-v="g"]').click();await expect(p.locator('section.lc',{hasText:'Melkkoeien West'}).locator('h2')).toHaveText('Stal West');const W=p.locator('section.lc',{hasText:'Melkkoeien West'});await expect(W).toContainText('Weidt op Kerkweide');await foto(p,'stalgroep-locaties');
  /* een paar los in de stal gezet: nog steeds een regel, met het hele aantal */
  const tekst=await W.innerText();await vpl(p);await p.fill('#gk-q','27 29');await p.locator('[data-a="grka"]').click();await p.locator('#gk-o').click();await p.locator('[data-a="grnaar"][data-w="S:b"]').click();
  expect((await K()).filter(x=>x.gr==='g3'&&x.w==='S:b')).toHaveLength(2);await expect(W.locator('.it')).toHaveCount(1);expect(await W.innerText()).toBe(tekst);expect(p.fout).toEqual([]);await c.close()});
test('groepen en melkstallen: weiden geeft nooit een verhuisactie, en al verhuisd is een tik',async({browser})=>{
  const c=await browser.newContext({serviceWorkers:'block'}),p=await c.newPage();await winter(p);await c.route('**/percelen/index.json',r=>r.fulfill({status:404}));await binnen(c,stalGroepen());p.fout=fouten(p);await p.goto('/');
  await p.locator('main [data-a="mkfout"]').click();await p.locator('[data-a="mkal"]').click();const K=(await lokaal(p)).filter(x=>x.k==='koe'&&x.mlk>0);expect([K.filter(x=>x.gr==='g2').length,K.filter(x=>x.gr==='g3').length]).toEqual([70,70]);expect((await soort(p,'groep')).find(g=>g.id==='g3').w).toBe('wei1');
  await expect(p.locator('main')).not.toContainText('goede melkstal');
  expect(p.fout).toEqual([]);await c.close();
  /* kloppende groepen: op stal of in de wei maakt niets uit */
  for(const w of['S:b','wei1']){const c=await browser.newContext({serviceWorkers:'block'}),p=await c.newPage();await winter(p);await c.route('**/percelen/index.json',r=>r.fulfill({status:404}));await binnen(c,stalGroepen().map(x=>x.id==='g3'?{...x,w,wt:w==='wei1'?'Kerkweide':'Stal West'}:x.sg?{...x,gr:x.sg==='a'?'g2':'g3'}:x));await p.goto('/');
    await veeT(p);await p.locator('[data-a="vv"][data-v="g"]').click();await expect(p.locator('main')).toContainText('Stal West');if(w==='wei1')await expect(p.locator('main')).toContainText('Weidt op Kerkweide');await viaVeem(p,'[data-v="b"]');await expect(p.locator('#mkb')).not.toContainText('goede melkstal');await c.close()}});
test('groepen en melkstallen: zegt niets bij welke stal een groep hoort, dan vraagt de app het een keer',async({browser})=>{
  const c=await browser.newContext({serviceWorkers:'block'}),p=await c.newPage();await winter(p);await c.route('**/percelen/index.json',r=>r.fulfill({status:404}));await binnen(c,stalGroepen().map(x=>x.id==='g3'?{...x,t:'Koppel Noord'}:x));p.fout=fouten(p);await p.goto('/');
  await p.locator('main [data-a="wkal"]').click();await expect(p.locator('[data-gm="g2"]')).toHaveValue('a');await expect(p.locator('[data-gm="g3"]')).toHaveValue('');await foto(p,'stalgroep-vraag');await p.selectOption('[data-gm="g3"]','b');await p.locator('#wkf button.p').click();
  await expect(p.locator('#dlg')).toContainText('58 koeien van Stal West naar Stal Oost');expect((await soort(p,'groep')).find(g=>g.id==='g3')).toMatchObject({ms:'b',w:'wei1'});expect(p.fout).toEqual([]);await c.close()});
test('verhuislijst met 400 koeien blijft vlot',async({browser})=>{
  const K=Array.from({length:400},(_,i)=>({...koe(i+1),mlk:20+i%30,la:3,sg:i%2?'b':'a',w:i%2?'S:b':'S:a',wt:'x',wd:'2026-01-02'})),p=await nieuw(browser,null,null,[verhI({vd:{op:'m',hoog:'a',min:0,cap:{a:200}}}),...K]);
  await naarVerd(p);await p.locator('#d-k').click();const n=await p.locator('#dlg .gk button').count();expect(n).toBeGreaterThan(50);await foto(p,'verhuis-400');
  const ms=await p.evaluate(()=>{const b=document.querySelector('#dlg .gk [data-a="vlt"]'),t=performance.now();b.click();return performance.now()-t});console.log('tik',Math.round(ms),'ms');expect(ms).toBeLessThan(1500);
  await p.fill('#vl-q','2');await foto(p,'verhuis-nummer');await p.fill('#vl-q','');await p.locator('[data-a="vlal"]').click();await expect(p.locator('#vl-l')).toContainText('Deze stap is klaar');expect((await soort(p,'vp')).length).toBe(1);expect(p.fout).toEqual([])});
test('geen resten van een samenvoeging in de bestanden',()=>{for(const f of['app.js','style.css','sw.js','index.html'])expect(require('fs').readFileSync(require('path').join(__dirname,'..',f),'utf8')).not.toMatch(/^(<{7}|>{7}|\|{7}) /m)});

test('kuil vanuit de werkkaart: land, hectares en hoogte staan klaar, een lege silo ook, en bewaren is een tik',async({browser})=>{
  const gr={gew:'Grasland, blijvend'},op=(id,x)=>({id,k:'opdr',s:'Maaien',d:dagen(-1),eh:'',hv:null,pp:[['Noord',null],['Zuid',null]],u:1,...x}),si=(id,l)=>({id,k:'silo',t:id,op:'s',l,b:8,w:1.5,u:1}),K=async()=>soort(p,'kuil');
  const p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1},vlak('Noord',0,0,200,200,gr),vlak('Zuid',0,300,200,200,gr),vlak('Oost',300,0,200,200,gr),vlak('Mais',0,600,200,200,{gew:'Mais, snij-'}),op('o1',{gh:26,pg:{Zuid:16}}),op('o2',{s:'Inkuilen',pp:[['Mais',null]],d:dagen(-40)}),op('o3',{s:'Mest uitrijden'}),si('A vol',40),si('B klein',3),si('C leeg',40),{id:'k0',k:'kuil',t:'Oud',s:'g',ds:40,ton:50,l:20,h:1.5,b:8,op:'s',si:'A vol',d:dagen(-300),use:false,u:1}]);
  /* Kuil toevoegen kiest zelf de kaart van gisteren en de lege silo waar het in past */
  await p.evaluate(()=>{location.hash='voer'});await p.locator('[data-a="vsel"][data-v="kuil"]').click();await p.locator('[data-a="kuiln"]').click();await p.locator('[data-a="nkuil"]').click();await expect(p.locator('#b-p summary')).toContainText('werkkaart Maaien');await expect(p.locator('#b-p summary')).toContainText('Noord, Zuid');await expect(p.locator('#b-ha')).toHaveValue('8');await expect(p.locator('#b-opb')).toHaveValue('2460');await expect(p.locator('#b-si')).toHaveValue('C leeg');await expect(p.locator('#b-gh')).toHaveValue('21');await foto(p,'kw1');
  /* land erbij tikken rekent met het land zelf */
  await p.locator('#b-p summary').click();await p.locator('[data-bp="Oost"]').check();await expect(p.locator('#b-ha')).toHaveValue('12');await p.locator('[data-a="creset"]').click();await expect(p.locator('#b-ha')).toHaveValue('8');
  await expect(p.locator('#b-t')).toHaveValue('1e snede '+dagen(0).slice(0,4));await p.setViewportSize({width:320,height:568});expect(await past(p)).toBe(true);await p.locator('[data-a="bkuil"]').click();await expect(p.locator('main .kuil')).toHaveCount(2);
  const n=(await K()).find(x=>x.id!=='k0');expect(n).toMatchObject({t:'1e snede '+dagen(0).slice(0,4),s:'g',ton:19.7,si:'C leeg',op:'s',use:false,wk:'o1',od:dagen(0)});
  /* de volgende keer begint schoon: niet weer dezelfde kaart, en de volgende snede */
  await p.evaluate(()=>{location.hash='reken-bult'});await expect(p.locator('#b-p summary')).toContainText('Van al je grasland');await expect(p.locator('#b-t')).toHaveValue('2e snede '+dagen(0).slice(0,4));
  /* vanaf de kaart zelf: al bewaard, of uitrekenen, ook maïs en een oudere kaart */
  const kaartje=async s=>{await p.evaluate(()=>{location.hash='werkkaarten'});await p.locator('main .it',{hasText:s}).locator('button').first().click()};
  await kaartje('Maaien');await expect(p.locator('#dlg')).toContainText('Bewaard als kuil: 1e snede');await expect(p.locator('[data-a="bo"]')).toHaveCount(0);await p.locator('#dlg [data-a="dicht"]').first().click();
  await kaartje('Mest');await expect(p.locator('[data-a="bo"]')).toHaveCount(0);await p.locator('#dlg [data-a="dicht"]').first().click();
  await kaartje('Inkuilen');await p.locator('[data-a="bo"]').click();await expect(p.locator('#b-ha')).toHaveValue('4');await expect(p.locator('#b-opb')).toHaveValue('16000');await expect(p.locator('[data-v="m"][aria-pressed="true"]')).toHaveCount(1);await p.locator('[data-a="bkuil"]').click();expect((await K()).find(x=>x.s==='m')).toMatchObject({ton:64,wk:'o2'});expect(p.fout).toEqual([])});

test('bezoeker: kuilbult bewaren vraagt pas dan om inloggen',async({browser})=>{
  const p=await nieuw(browser);await p.evaluate(()=>{location.hash='reken-bult'});await p.fill('#b-ha','9');await expect(p.locator('#bx')).toContainText('log je in');await expect(p.locator('[data-a="bkuil"]')).toBeVisible();expect(await lokaal(p)).toEqual([]);expect(p.fout).toEqual([])});

test('leesbare tabbladen in het Google-blad',async({browser})=>{
  const c=await browser.newContext({serviceWorkers:'block'}),t=new Date().toLocaleDateString('sv');await c.route('**/percelen/index.json',r=>r.fulfill({status:404}));
  const G=await binnen(c,[{id:'inst',k:'inst',mod:{vee:1},u:1},{...koe(12),nm:'=1+1',geb:'2022-03-01',g:'2026-10-01',mlk:30.5,gr:'g1'},koe(9),{id:'pl',k:'plek',t:'Ligboxenstal',u:1},{id:'g1',k:'groep',t:'Melkkoeien',n:0,w:'pl',d:t,u:1},{id:'p1',k:'perc',t:'Lange stuk',ha:2.6,gew:'Grasland, blijvend',u:1},{id:'w1',k:'opdr',s:'Maaien',d:t,pp:[['p1',null]],u:1}]);
  const f=Object.values(G.F)[0],tab=n=>f.tabs?.find(x=>x.title===n);f.tabs=[{sheetId:5,title:'Dieren',index:0,gridProperties:{rowCount:9,columnCount:9},rij:[['van mij']]}];
  const p=await c.newPage();p.fout=fouten(p);await p.goto('/');await expect.poll(()=>!!tab('Overzicht')).toBe(true);
  expect(f.hidden).toBe(true);expect(f.blad).toBe('Gegevens');expect(tab('Dieren').rij).toEqual([['van mij']]);expect(f.tabs.slice(0,4).map(x=>x.title)).toEqual(['Overzicht','Dieren (app)','Percelen','Werkkaarten']);
  const d=tab('Dieren (app)');expect(d.rij.slice(1).map(r=>r[0])).toEqual([9,12]);expect(d.rij[2].slice(0,6)).toEqual([12,'=1+1','','','Melkgevend',44621]);expect(d.rij[2].slice(10,12)).toEqual(['Melkkoeien','Ligboxenstal']);expect(d.weg[3]).toBe(true);expect(d.weg[5]).toBe(false);
  expect(d.cel[2].values[1].userEnteredValue).toEqual({stringValue:'=1+1'});expect(tab('Percelen').rij[1].slice(0,4)).toEqual(['Lange stuk','',2.6,'Blijvend grasland']);expect(tab('Overzicht').rij.flat()).toContain('Ligboxenstal');
  /* een wijziging komt erin, en mislukt het bijwerken dan is het bewaren toch gewoon gelukt */
  f.hidden=false;await p.reload();G.bladStuk=true;await p.locator('#n [data-t="vee"]').click();await p.locator('[data-a="vv"][data-v="d"]').click();await zetKoe(p,77);await expect.poll(()=>Object.values(online(f)).some(x=>x.nr==='77')).toBe(true);await p.waitForTimeout(500);expect(tab('Dieren (app)').rij.length).toBe(3);expect(await p.evaluate(k=>Object.keys(JSON.parse(localStorage.getItem(k+'s')).uit).length,KEY)).toBe(0);
  G.bladStuk=false;await p.reload();await expect.poll(()=>tab('Dieren (app)').rij.length).toBe(4);expect(f.hidden).toBe(false);expect(f.tabs.filter(x=>x.title.startsWith('Dieren')).length).toBe(2);expect(p.fout).toEqual([])});

test('grondkaart in plaats van de luchtfoto, met uitleg van de kleuren',async({browser})=>{
  const c=await browser.newContext({serviceWorkers:'block'});await c.addInitScript(k=>localStorage.getItem(k)||localStorage.setItem(k,'[52.13,5.62,15]'),KEY+'k');await c.route('**/percelen/index.json',r=>r.fulfill({status:404}));await rvo(c);const p=await c.newPage(),f=fouten(p);await p.goto('/#land');await expect(p.locator('.leaflet-container')).toBeVisible();
  /* links veldpodzol, dan een mengkleur, dan zware klei, en rechts wit: dat is bebouwing */
  const png=Buffer.from((await p.evaluate(()=>{const t=document.createElement('canvas');t.width=t.height=256;const x=t.getContext('2d');[['#fe7f7c',0],['#8b9053',100],['#19fe49',101],['#ffffff',200]].forEach(([k,l])=>{x.fillStyle=k;x.fillRect(l,0,256,256)});return t.toDataURL('image/png')})).split(',')[1],'base64');
  let n=0;await c.route('https://service.pdok.nl/**',r=>r.abort());await c.route('https://service.pdok.nl/bzk/bro-bodemkaart/**',r=>{n++;return r.fulfill({contentType:'image/png',headers:{'access-control-allow-origin':'*'},body:png})});
  const menu=()=>p.locator('.mt [data-a="menu"][data-m="m"]').click(),knop=a=>p.locator(`.mn [data-a="${a}"]`);
  await menu();await expect(knop('foto')).toContainText('aan');await expect(knop('grond')).toContainText('uit');expect(n).toBe(0);await knop('grond').click();
  /* de legenda blijft staan, noemt alleen wat in beeld is, de beste grond eerst, en geeft uitleg na een tik */
  const grd=p.locator('#gl [data-a="gl"]');await expect(grd).toHaveText(['Zware klei','Zand']);await expect(p.locator('#gl [data-a="gw"]')).toHaveText(['gras','mais','tarwe']);await expect(p.locator('#gl [data-k="gras"]')).toHaveAttribute('aria-pressed','true');await expect(p.locator('#gl p')).toHaveCount(0);await grd.first().click();await expect(p.locator('#gl p')).toHaveText('Zware klei: krijgt weinig vocht van onderop.');await grd.first().click();await expect(p.locator('#gl p')).toHaveCount(0);
  await expect(p.locator('#map canvas.leaflet-tile-loaded').first()).toBeAttached();expect(await p.evaluate(()=>{const x=document.querySelector('#map canvas.leaflet-tile-loaded').getContext('2d');return[50,100,150,230].map(i=>[...x.getImageData(i,9,1,1).data])})).toEqual([[245,214,95,255],[245,214,95,255],[31,122,82,255],[0,0,0,0]]);
  await menu();await expect(p.locator('#gl')).toHaveCount(0);await expect(knop('foto')).toContainText('uit');await expect(knop('grond')).toContainText('aan');await menu();await expect(p.locator('#gl')).toBeVisible();
  /* de keuze blijft staan, en de luchtfoto aanzetten haalt de grondkaart weg */
  await p.reload();await expect(p.locator('#map canvas.leaflet-tile-loaded').first()).toBeAttached();await menu();await knop('foto').click();await expect(p.locator('#map canvas.leaflet-tile')).toHaveCount(0);await menu();await expect(knop('foto')).toContainText('aan');await expect(knop('grond')).toContainText('uit');expect(f).toEqual([])});

test('aangetikt perceel: de grondsoort en wat die met de opbrengst doet',async({browser})=>{
  const q=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1},{id:'p1',k:'perc',t:'Es',ha:2,g:{type:'MultiPolygon',coordinates:[[[[5.62,52.13],[5.624,52.13],[5.624,52.132],[5.62,52.132],[5.62,52.13]]]]},info:{bodem:['Veldpodzolgronden; lemig fijn zand','Beekeerdgronden; lemig fijn zand','Laarpodzolgronden; lemig fijn zand']},u:1}]);
  await q.locator('#n [data-t="land"]').click();await expect(q.locator('.leaflet-container')).toBeVisible();await q.evaluate(()=>pick('p1'));await expect(q.locator('#pn')).toContainText('Lemig zand, houdt meer vocht vast dan gewoon zand. Deels laag zand');});

test('weiden rekent met de grondsoort van het perceel, en haalt die zelf op als hij ontbreekt',async({browser})=>{
  const vl=(id,x,bodem)=>({id,k:'perc',t:'Wei '+id,ha:4,g:{type:'MultiPolygon',coordinates:[[[[x,52.13],[x+.003,52.13],[x+.003,52.132],[x,52.132],[x,52.13]]]]},...(bodem?{info:{bodem:[bodem]}}:{}),u:1}),
    groep=(id,w)=>({id,k:'groep',t:'Koeien '+id,n:60,log:[],wm:{t:'st',w:[w]},u:1});
  const c=await browser.newContext({serviceWorkers:'block'});await c.route('**/percelen/index.json',r=>r.fulfill({status:404}));let n=0;
  await c.route('https://service.pdok.nl/**',r=>r.abort());await c.route('https://service.pdok.nl/bzk/bro-bodemkaart/**',r=>{n++;return r.fulfill({headers:{'access-control-allow-origin':'*'},json:{type:'FeatureCollection',features:[{properties:{first_soilname:'Kalkrijke poldervaaggronden; lichte klei, profielverloop 5'}}]}})});
  await binnen(c,[{id:'inst',k:'inst',mod:{vee:1},u:1},vl('z',5.62,'Veldpodzolgronden; lemig fijn zand'),vl('k',5.63),groep('a','z'),groep('b','k')]);const p=await c.newPage(),f=fouten(p);await p.goto('/');
  const ha=()=>p.evaluate(()=>['z','k'].map(w=>weB({id:'x',t:'Koeien',n:60},{t:'st',w:[w]},2).ha));const[a,b0]=await ha();await expect.poll(()=>n).toBe(1);await expect.poll(async()=>(await ha())[1]<b0).toBe(true);const[,b]=await ha();
  expect(a/b0).toBeCloseTo(1/.95,5);expect(b/b0).toBeCloseTo(1/1.07,5);await p.evaluate(()=>weO('b'));await expect(p.locator('#dlg .how')).toContainText('Op jouw grond (klei) rekent de app 7% meer');
  /* na herladen is de bodem bekend, zonder opnieuw te vragen */await p.reload();expect((await ha())[1]).toBeCloseTo(b,5);expect(n).toBe(1);expect(f).toEqual([])});

test('legenda van de grondkaart: volgorde per gewas, en zonder cijfer geen plek in de volgorde',async({browser})=>{
  const c=await browser.newContext({serviceWorkers:'block'});await c.addInitScript(k=>{localStorage.getItem(k+'k')||localStorage.setItem(k+'k','[52.13,5.62,15]');localStorage.setItem(k+'gr','1')},KEY);await c.route('**/percelen/index.json',r=>r.fulfill({status:404}));await rvo(c);const p=await c.newPage(),f=fouten(p);await p.goto('/');
  /* veldpodzol, lichte klei, veen en löss */
  const png=Buffer.from((await p.evaluate(()=>{const t=document.createElement('canvas');t.width=t.height=256;const x=t.getContext('2d');['#fe7f7c','#32fe49','#1920fe','#fe0200'].forEach((k,i)=>{x.fillStyle=k;x.fillRect(i*64,0,64,256)});return t.toDataURL('image/png')})).split(',')[1],'base64');
  await c.route('https://service.pdok.nl/**',r=>r.abort());await c.route('https://service.pdok.nl/bzk/bro-bodemkaart/**',r=>r.fulfill({contentType:'image/png',headers:{'access-control-allow-origin':'*'},body:png}));await p.goto('/#land');await p.reload();
  const g=p.locator('#gl [data-a="gl"]'),k=x=>p.locator(`#gl [data-k="${x}"]`).click();await expect(g).toHaveText(['Klei','Veen','Zand','Leem en löss']);await expect(p.locator('#gl')).not.toContainText('Geen cijfer');
  await k('mais');await expect(g).toHaveText(['Leem en löss','Klei','Veen','Zand']);await k('tarwe');await expect(g).toHaveText(['Klei','Zand','Veen','Leem en löss']);await expect(p.locator('#gl small')).toHaveText('Geen cijfer:');
  await p.reload();await expect(p.locator('#gl [data-k="tarwe"]')).toHaveAttribute('aria-pressed','true');expect(f).toEqual([])});

test('werkkaart: de perceelgrenzen van RVO staan er dun onder, op het plaatje en bij de ontvanger',async({browser})=>{
  const A=vlak('Noord',0,0,200,200),f=[A,vlak('b',208,0,150,200),vlak('c',0,208,200,150)],lijn=q=>q.evaluate(()=>{const n=CanvasRenderingContext2D.prototype,o=n.stroke;window.lijnen=0;n.stroke=function(...a){if(this.lineWidth===1)window.lijnen++;return o.apply(this,a)}});
  const p=await kaart(browser,[A],f);let n=0;p.on('request',r=>{if(/\/rvo\//.test(r.url()))n++});await knop(p,'onew');await p.locator('[data-kp="Noord"]').check();await p.selectOption('#o-s','Maaien');await p.locator('#of button.p').click();const im=p.locator('#o-img img').first();await expect(im).toBeVisible({timeout:20000});expect(n).toBeGreaterThan(0);await foto(im,'bu-plaatje');
  const u=await p.locator('#dlg a',{hasText:'Bekijk als loonwerker'}).getAttribute('href'),q=await nieuw(browser);await rvo(q.context(),f);await q.goto(u);await q.reload();await expect(q.locator('.leaflet-tooltip')).toHaveText(['Noord']);await q.waitForTimeout(600);await lijn(q);await q.locator('[data-a="foto"]').click();await expect.poll(()=>q.evaluate(()=>window.lijnen)).toBeGreaterThanOrEqual(2);await q.waitForTimeout(500);await foto(q,'bu-kaart');
  /* een buurperceel aantikken doet niets */
  const b=await q.locator('.leaflet-tooltip').boundingBox();await q.mouse.click(b.x+b.width/2+190,b.y+10);await expect(q.locator('#pn')).toBeHidden();
  /* zonder kaart van RVO blijft alles werken */
  const z=await nieuw(browser);await z.context().route('https://api.pdok.nl/rvo/**',r=>r.abort());await z.goto(u);await z.reload();await expect(z.locator('main h1')).toHaveText('Maaien');await expect(z.locator('.leaflet-tooltip')).toHaveText(['Noord']);expect([...p.fout,...q.fout]).toEqual([])});

test('klaarmelding: korte link met de notitie erin, en de boer neemt het over, ook in twee keer',async({browser})=>{
  const p=await kaart(browser,[vlak('Noord',0,0,200,200),vlak('Zuid',0,300,200,200),vlak('Oost',300,0,200,200)]),dl=p.locator('#dlg');await knop(p,'onew');for(const i of['Noord','Zuid','Oost'])await p.locator(`[data-kp="${i}"]`).check();await p.selectOption('#o-s','Maaien');await p.locator('#of button.p').click();
  const u=await dl.locator('a',{hasText:'Bekijk als loonwerker'}).getAttribute('href');await dl.locator('[data-a="dicht"]').first().click();const q=await nieuw(browser);await q.goto(u);await q.reload();const af=n=>q.locator('main section .it',{hasText:n}).locator('[data-a="oaf"]'),tekst=async()=>new URL(await q.locator('#ml-a').getAttribute('href')).searchParams.get('text'),lk=t=>/http\S+#m=\S+/.exec(t)[0];
  await expect(q.locator('#afw')).toHaveCount(0);await af('Zuid').click();await q.locator('[data-ml="n"]').fill('Hek stond open & dicht gedaan');await q.locator('[data-ml="d"]').fill(dagen(-1));let t=await tekst();expect(t).toContain('1 van 3 stukken land klaar\n- Zuid');expect(t).toContain('Notitie: Hek stond open & dicht gedaan');expect(t).toContain('Gedaan op');const l1=lk(t);expect(l1.split('#')[1].length).toBeLessThan(45);await expect(q.locator('#ml-r')).toHaveText('Nog 91 tekens');await q.locator('#afw').scrollIntoViewIfNeeded();await foto(q,'ml-loon');
  await q.reload();await expect(q.locator('[data-ml="n"]')).toHaveValue('Hek stond open & dicht gedaan');await q.setViewportSize({width:320,height:568});expect(await past(q)).toBe(true);
  /* de boer */
  const it=p.locator('main .it'),naar=async l=>{await p.goto(l);await p.reload();await expect(p.locator('h1')).toHaveText('Klaarmelding')},werk=()=>soort(p,'werk').then(w=>w.map(x=>[x.pid,x.d]).sort());
  await naar(l1);await expect(p.locator('[data-a="mldt"][aria-pressed="true"]')).toHaveCount(1);await expect(it.filter({hasText:'Zuid'}).locator('[data-a="mldt"]')).toHaveText('✓ Klaar');await expect(p.locator('main')).toContainText('Notitie van de loonwerkerHek stond open & dicht gedaan');await foto(p,'ml-boer');await p.locator('[data-a="mlov"]').click();await expect(p.locator('h1')).toHaveText('Werkkaarten');await expect(it).toContainText('1 van 3 klaar');expect(await werk()).toEqual([['Zuid',dagen(-1)]]);const nt=()=>soort(p,'werk').then(w=>Object.fromEntries(w.map(x=>[x.pid,x.n])));expect(await nt()).toEqual({Zuid:'loonwerker: Hek stond open & dicht gedaan'});
  /* dezelfde nog eens doet niets dubbel; de tweede melding maakt hem af */
  await naar(l1);await expect(p.locator('main')).toContainText('✓ Genoteerd');await p.locator('[data-a="mlov"]').click();await expect(p.locator('#toast')).toContainText('Vink eerst aan');
  await af('Noord').click();await af('Oost').click();await q.locator('[data-ml="n"]').fill('');expect(lk(await tekst()).split('#')[1].length).toBeLessThan(20);await q.locator('[data-ml="d"]').fill(dagen(0));await q.locator('[data-kb="p"]').first().evaluate(e=>{e.closest('details').open=true});await q.locator('[data-kb="p"]').first().fill('26');await naar(lk(await tekst()));await expect(p.locator('main')).toContainText('gras was 26 cm');await p.locator('[data-a="mlov"]').click();await expect(p.locator('main section',{hasText:'Klaar'})).toContainText('Gedaan op');
  expect((await werk()).length).toBe(3);const o=(await soort(p,'opdr'))[0];expect(o.ok).toBe(dagen(0));expect(Object.values(o.pg||{})).toEqual([26]);
  /* een link van voor de notitie erin zat blijft werken, en een notitie achteraf komt er nog bij */
  const kort=lk(await tekst()),[a,b]=kort.split('#m='),B=Buffer.from(b,'base64url');B[0]|=1;await naar(a+'#m='+B.toString('base64url'));await expect(p.locator('main')).toContainText('Gedaan op');await expect(p.locator('main')).toContainText('ook een notitie');await expect(p.locator('[data-a="mlno"]')).toHaveCount(0);
  await q.locator('[data-ml="n"]').fill('Te NAT bij de sloot, 2 ha.\nCafé €5 🚜');await naar(lk(await tekst()));await expect(p.locator('main')).toContainText('🚜');await p.locator('[data-a="mlno"]').click();await expect(p.locator('[data-a="mlno"]')).toHaveCount(0);const n2='Te NAT bij de sloot, 2 ha. Café €5 🚜';expect(await nt()).toEqual({Noord:'loonwerker: '+n2,Oost:'loonwerker: '+n2,Zuid:'loonwerker: Hek stond open & dicht gedaan, '+n2});
  await q.locator('[data-ml="n"]').fill('Het land was op de achterste hoek nog te nat, daar is niet gereden. De rest ligt er netjes bij en het hek is dicht.');expect(lk(await tekst()).split('#')[1].length).toBeLessThan(125);await foto(q,'ml-lang');
  /* kaart van iemand anders, en zonder account */
  await naar(u.split('#')[0]+'#m=BP-A_wcBBwF0');await expect(p.locator('main')).toContainText(/niet gevonden|niet compleet/);const z=await nieuw(browser);await z.goto(l1);await z.reload();await expect(z.locator('main [data-a="login"]')).toBeVisible();await expect(z.locator('h1')).toHaveText('Klaarmelding');await expect(z.locator('main')).toContainText('Hek stond open');expect([...p.fout,...q.fout,...z.fout]).toEqual([])});

test('klaarmelding bij een kaart die intussen gewijzigd is: zelf aanvinken',async({browser})=>{
  const p=await kaart(browser,[vlak('Noord',0,0,200,200),vlak('Zuid',0,300,200,200)]),dl=p.locator('#dlg');await knop(p,'onew');await p.locator('[data-kp="Noord"]').check();await p.selectOption('#o-s','Maaien');await p.locator('#of button.p').click();const u=await dl.locator('a',{hasText:'Bekijk als loonwerker'}).getAttribute('href');
  const q=await nieuw(browser);await q.goto(u);await q.reload();await q.locator('main [data-a="oaf"]').click();const l=/http\S+#m=\S+/.exec(new URL(await q.locator('#ml-a').getAttribute('href')).searchParams.get('text'))[0];
  await dl.locator('[data-a="oed"]').click();await p.evaluate(()=>{document.querySelectorAll('#of details').forEach(d=>d.open=true)});await p.locator('[data-kp="Zuid"]').check();await p.locator('#of button.p').click();await expect(dl).toContainText('2 stukken land');
  await p.goto(l);await p.reload();await expect(p.locator('main .err')).toContainText('gewijzigd nadat');await expect(p.locator('[data-a="mldt"]')).toHaveText(['Klaar','Klaar']);await p.locator('[data-a="mldt"]').first().click();await p.locator('[data-a="mlov"]').click();await expect(p.locator('main .it')).toContainText('1 van 2 klaar');expect([...p.fout,...q.fout]).toEqual([])});

/* tankmelk: verzonnen uitslagen. De echte opbouw van een bestand van de zuivelfabriek is nog niet bekend */
const dnl=n=>dagen(n).split('-').reverse().join('-'),tmIn=async p=>{await p.locator('#n [data-t="voer"]').click();await p.locator('[data-a="vsel"][data-v="tank"]').click();await p.locator('main [data-a="tmh"]').first().click()};
const vee1={id:'inst',k:'inst',mod:{vee:1},u:1};
test('tankmelk: lijst inlezen, kilo vet is geen vetgehalte, opnieuw inlezen geeft geen dubbele',async({browser})=>{
  const p=await nieuw(browser,null,null,[vee1]),csv=u=>'Mijn leveringen\nDatum;Kg melk;Kg vet;Vet %;Eiwit %;Ureum;Celgetal;Kiemgetal;Boterzuur\n'+[-9,-6,-3].map((d,i)=>`${dnl(d)};5.0${i}0;222;4,4${i};3,60;${u+i};${i===1?'180;8;+-':';;'}`).join('\n');
  const lees=async(f)=>{await tmIn(p);await p.setInputFiles('#hf',f);await expect(p.locator('#dlg h2')).toHaveText('3 leveringen gevonden')};
  await lees({name:'l.csv',mimeType:'text/csv',buffer:Buffer.from(csv(20))});await p.locator('[data-a="tmneem"]').click();
  const T=async()=>(await soort(p,'tm')).sort((a,b)=>a.d<b.d?-1:1);let t=await T();expect(t).toHaveLength(3);expect(t[0]).toMatchObject({id:'tm-'+dagen(-9),l:5000,v:4.4,e:3.6,ur:20});expect(t[1]).toMatchObject({cg:180,kg:8,bz:'+-'});expect(t[0].cg).toBeUndefined();
  await lees({name:'l.csv',mimeType:'text/csv',buffer:Buffer.from(csv(21))});await expect(p.locator('#dlg')).toContainText('3 stonden er al');await p.locator('[data-a="tmneem"]').click();t=await T();expect(t).toHaveLength(3);expect(t[0].ur).toBe(21);
  /* dezelfde lijst als pdf en als Excel */
  const X=[60,130,200,260,320],pdf=pdfje([[...['Datum','Melk kg','Vet %','Eiwit %','Ureum'].map((k,i)=>[X[i],700,k]),...[-9,-6,-3].flatMap((d,i)=>[dnl(d),'5.000','4,50','3,55','2'+i].map((k,j)=>[X[j]+(j?4:0),680-i*15,k]))]]);
  await lees({name:'l.pdf',mimeType:'application/pdf',buffer:pdf});await p.locator('[data-a="tmneem"]').click();t=await T();expect(t[2]).toMatchObject({v:4.5,e:3.55,ur:22,l:5000});
  await p.addScriptTag({url:'/lib/xlsx.full.min.js'});const b=await p.evaluate(D=>{const w=XLSX.utils.book_new(),q=n=>Math.round((Date.parse(n)-Date.UTC(1899,11,30))/864e5);XLSX.utils.book_append_sheet(w,XLSX.utils.aoa_to_sheet([['Datum','Vetgehalte','Eiwitgehalte','Ureumgetal'],...D.map((d,i)=>[q(d),4.41,3.51,18+i])]),'Gehaltes');XLSX.utils.book_append_sheet(w,XLSX.utils.aoa_to_sheet([['Datum','Celgetal','Kiemgetal'],[q(D[0]),201,9]]),'Kwaliteit');return XLSX.write(w,{type:'base64',bookType:'xlsx'})},[-9,-6,-3].map(dagen));
  await lees({name:'l.xlsx',mimeType:'application/octet-stream',buffer:Buffer.from(b,'base64')});await p.locator('[data-a="tmneem"]').click();t=await T();expect(t).toHaveLength(3);expect(t[0]).toMatchObject({v:4.41,e:3.51,ur:18,cg:201,kg:9,l:5000});expect(p.fout).toEqual([])});

test('tankmelk: geplakte tekst uit een schermafbeelding, en zelf invullen',async({browser})=>{
  const p=await nieuw(browser,null,null,[vee1]),plak=async t=>{await tmIn(p);await p.fill('#h-p',t);await p.locator('[data-a="hplak"]').click()},T=async()=>(await soort(p,'tm')).sort((a,b)=>a.d<b.d?-1:1);
  const mnd=n=>{const[,m,d]=dagen(n).split('-');return+d+' '+['jan','feb','mrt','apr','mei','jun','jul','aug','sep','okt','nov','dec'][m-1]};
  await plak(`${mnd(-4)}\n5.120 kg\nVet\n4,45 %\nEiwit 3,61 %\nUreum (mg/100 g): 23\n${mnd(-1)}\n4.980 kg\nVet 4,39 % Eiwit 3,58 % Ureum 24\nBoterzuursporen ++`);await expect(p.locator('#dlg h2')).toHaveText('2 leveringen gevonden');await p.locator('[data-a="tmneem"]').click();
  let t=await T();expect(t[0]).toMatchObject({d:dagen(-4),l:5120,v:4.45,e:3.61,ur:23});expect(t[1]).toMatchObject({d:dagen(-1),l:4980,v:4.39,e:3.58,ur:24,bz:'++'});
  /* getal boven het woord, zonder datum: eerst nakijken */
  await plak('4,50\nVet\n3,65\nEiwit\n19\nUreum');await expect(p.locator('#dlg h2')).toHaveText('Klopt deze uitslag?');await expect(p.locator('#t-v')).toHaveValue('4,5');await expect(p.locator('#t-e')).toHaveValue('3,65');await expect(p.locator('#t-ur')).toHaveValue('19');await p.fill('#t-v','45');await p.locator('#tmf button.p').click();await expect(p.locator('#dlg #fe')).toContainText('Vet klopt niet');await p.fill('#t-v','4,5');await p.locator('#tmf button.p').click();
  t=await T();expect(t).toHaveLength(3);expect(t[2]).toMatchObject({d:dagen(0),v:4.5,ur:19});
  await plak('Beste leverancier, tot ziens');await expect(p.locator('#dlg #fe')).toContainText('geen tankmelkuitslag');await p.locator('[data-a="dicht"]').first().click();
  await p.locator('main summary',{hasText:'Alle leveringen'}).click();await p.locator('main [data-a="tmf"]').first().click();await p.locator('[data-a="tmweg"]').click();expect((await T()).filter(x=>!x.del)).toHaveLength(2);expect(p.fout).toEqual([])});

test('tankmelk: bijsturen met de reden, het voer uit het rantsoen, en een seintje op Vandaag',async({browser})=>{
  const tm=(n,x)=>({id:'tm-'+dagen(n),k:'tm',d:dagen(n),v:4.5,e:3.6,ur:20,u:1,...x}),serie=f=>Array.from({length:12},(_,i)=>tm(-1-3*i,f(i))),r2={...rant,r:rant.r.map(x=>({...x,oeb:x.t==='Sojaschroot'?190:x.t==='Maïskuil'?-45:5})),kg:[['Melkureum','20']]},droog={...rant,id:'rd',t:'Droge koeien',r:[{...rant.r[0],t:'Andere kuil',oeb:900}]},slecht={id:'ks',k:'kuil',t:'Kuil 1e snede',s:'g',op:'s',ds:40,ton:60,t0:60,d:dagen(0),use:false,n:null,kg:null,u:1,us:{v:{ds:[400,300,500],bz:[12.5,null,3]}}};
  const p=await nieuw(browser,null,null,[vee1,r2,droog,slecht,...serie(i=>i<3?{ur:26,e:3.45,...(i===0?{bz:'++',cg:190,kg:7}:{})}:{})]);
  await p.locator('#n [data-t="vandaag"]').click();const s=p.locator('#tmb');await expect(s).toContainText('Ureum is hoog: gemiddeld 26');await expect(s).toContainText('Boterzuur gevonden');await foto(p,'tm-vandaag');await s.locator('[data-a="naarv"]').click();
  const a=p.locator('#tma');await expect(a).toContainText('Je streeft naar 18 tot 22');await expect(a).toContainText('te weinig energie');await expect(a).toContainText('Rantsoen Melkkoeien is berekend op ureum 20');await expect(a).toContainText('Het meeste eiwitoverschot komt uit Sojaschroot');await expect(a).not.toContainText('Andere kuil');await expect(a).toContainText('is Kuil 1e snede niet goed geconserveerd');await expect(a).not.toContainText('Eiwit daalt: van');await expect(a).not.toContainText('Vet daalt');
  await expect(p.locator('main .gf')).toHaveCount(2);expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  /* eigen streefwaarde */
  await p.locator('#tmdd>summary').click();await p.locator('#tmd [data-a="tmd"]').click();await p.fill('#tu-a','20');await p.fill('#tu-b','27');await p.locator('#tmu button.p').click();await expect(a).not.toContainText('Ureum is hoog');await expect(a).toContainText('Ureum verandert snel');await expect(a).toContainText('Eiwit daalt');
  await p.locator('#n [data-t="vandaag"]').click();await s.locator('[data-a="tmz"]').click();await expect(s).toHaveCount(0);expect(p.fout).toEqual([]);
  /* vet onder eiwit, en een rustige tank */
  const q=await nieuw(browser,null,null,[vee1,...serie(i=>i<3?{v:3.4}:{})]);await q.locator('#n [data-t="voer"]').click();await q.locator('[data-a="vsel"][data-v="tank"]').click();await expect(q.locator('#tma')).toContainText('pensverzuring');
  const z=await nieuw(browser,null,null,[vee1,...serie(i=>({ur:20+i%2}))]);await z.locator('#n [data-t="vandaag"]').click();await expect(z.locator('#tmb')).toHaveCount(0);await z.locator('#n [data-t="voer"]').click();await z.locator('[data-a="vsel"][data-v="tank"]').click();await expect(z.locator('#tma')).toContainText('Er valt niets op')});

test('tankmelk: voorbeeldboerderij toont de grafieken',async({browser})=>{
  const p=await nieuw(browser);await p.locator('[data-a="demo1"]').click();await p.locator('#n [data-t="voer"]').click();await p.locator('[data-a="vsel"][data-v="tank"]').click();await expect(p.locator('main .gf')).toHaveCount(3);await p.locator('main .gf').first().locator('.gft').last().click();await expect(p.locator('main .gf').first().locator('.gfr')).toContainText('ureum');
  expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);if(process.env.PLAAT)await p.screenshot({path:process.env.PLAAT+'/tm-tank.png',fullPage:true});await foto(p,'tm-boven');await p.locator('main .gf').nth(1).scrollIntoViewIfNeeded();await foto(p,'tm-grafiek');expect(p.fout).toEqual([])});

/* nagemaakte schermen met verzonnen getallen, in de opbouw van de app van een zuivelfabriek: vakjes met witte letters, en een lijst met de tijd onder de datum */
const schermen=async b=>{const c=await b.newContext({viewport:{width:412,height:800},deviceScaleFactor:2.6}),p=await c.newPage(),wd=new Date(dagen(-2)+'T12:00').toLocaleDateString('nl-NL',{weekday:'long'}),vak=(t,w)=>`<div class="v"><i></i><small>${t}</small><b>${w}</b></div>`,mn=['jan','feb','mrt','apr','mei','jun','jul','aug','sep','okt','nov','dec'],L=[-2,-5,-8,-11].map((n,i)=>{const[y,m,d]=dagen(n).split('-');return[`${d}-${mn[m-1]}-${y}`,...[['5.238,4','5.395','3,58','4,36'],['5.102,3','5.255','3,54','4,42'],['5.310,8','5.470','3,60','4,39'],['5.066,2','5.218','3,57','4,48']][i]]});
  await p.setContent(`<style>body{margin:0;font:17px Arial,sans-serif;color:#444}h3{color:#0a93d8;font-size:20px;margin:14px}.g{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;padding:0 14px}.v{background:#0a93d8;color:#fff;border-radius:6px;padding:12px;height:130px}.v i{display:block;width:44px;height:44px;border-radius:50%;background:#fff;margin:0 auto 14px}.v small{display:block;font-size:14px}.v b{font-weight:400;font-size:19px;display:block;margin-top:10px}table{width:100%;border-collapse:collapse}td,th{padding:9px 8px;text-align:right;border-bottom:1px solid #ccc;font-weight:400}th{color:#0a93d8}td:first-child,th:first-child{text-align:left}</style><div id="a"><h3>Leverantie ${wd} ${dnl(-2)}<br>om 21:30</h3><p style="margin:14px;color:#999">Laatste update: ${dnl(-1)} om 21:10</p><div class="g">${vak('Kg','5.395')}${vak('Eiwit','3.58%')}${vak('Vet','4.36%')}${vak('Lactose','4.53%')}${vak('Ureum','24')}${vak('Zuurtegraad<br>Vet','0.3')}${vak('Antibiotica','-')}${vak('Celgetal','176')}${vak('Vriespunt','-0,521 °C')}</div></div><div id="b"><p style="margin:14px">${dnl(-60)} - ${dnl(0)}</p><table><tr><th>Leverantie<th>Liters<th>Kg<th>Eiwit<th>Vet</tr>${L.map(r=>`<tr><td>${r[0]}<br>21:30${r.slice(1).map(x=>'<td>'+x).join('')}</tr>`).join('')}</table></div>`);
  const r=[await p.locator('#a').screenshot(),await p.locator('#b').screenshot()];await c.close();return r};
const foutloos=p=>expect(p.fout).toEqual([]);
test('tankmelk: schermafbeelding van de laatste en van alle leveranties, nakijken en samen per dag',async({browser})=>{
  test.setTimeout(90000);const[a,b]=await schermen(browser),p=await nieuw(browser,null,null,[vee1]);const T=async()=>(await soort(p,'tm')).sort((a,b)=>a.d<b.d?1:-1),geef=async buffer=>{await tmIn(p);await p.setInputFiles('#hf',{name:'scherm.png',mimeType:'image/png',buffer})};
  await geef(b);await expect(p.locator('#dlg h2')).toHaveText('4 leveringen gelezen',{timeout:40000});await expect(p.locator('#dlg img.tmp')).toBeVisible();await foto(p,'df-lijst');await p.fill('[data-tmi="1"][data-k="v"]','45');await p.locator('[data-a="tmneem"]').click();await expect(p.locator('#dlg #fe')).toContainText('Vet op');await p.fill('[data-tmi="1"][data-k="v"]','4,42');await p.locator('[data-a="tmneem"]').click();
  let t=await T();expect(t.map(x=>[x.d,x.l,x.e,x.v])).toEqual([[dagen(-2),5395,3.58,4.36],[dagen(-5),5255,3.54,4.42],[dagen(-8),5470,3.6,4.39],[dagen(-11),5218,3.57,4.48]]);
  await geef(a);await expect(p.locator('#dlg h2')).toHaveText('Klopt deze uitslag?',{timeout:40000});await expect(p.locator('#t-d')).toHaveValue(dagen(-2));await expect(p.locator('#t-ur')).toHaveValue('24');await foto(p,'df-vak');await p.locator('#tmf button.p').click();
  t=await T();expect(t).toHaveLength(4);expect(t[0]).toMatchObject({l:5395,v:4.36,e:3.58,la:4.53,ur:24,cg:176});foutloos(p)});

test('delen vanuit een andere app: de service worker zet het klaar, en zonder account blijft het wachten',async({browser})=>{
  const c=await browser.newContext(),p=await c.newPage(),f=fouten(p);await p.goto('/');await p.waitForFunction(()=>navigator.serviceWorker.controller);
  await Promise.all([p.waitForURL(u=>!u.search&&u.pathname==='/'&&true,{waitUntil:'load'}),p.evaluate(()=>{const e=document.createElement('form');e.method='post';e.action='./deel';e.enctype='multipart/form-data';const i=document.createElement('input');i.type='file';i.name='bestand';const d=new DataTransfer;d.items.add(new File(['Datum;Vet;Eiwit;Ureum'],'mijn lijst ë.csv',{type:'text/csv'}));i.files=d.files;e.append(i);document.body.append(e);e.submit()})]);
  await expect(p.locator('#toast')).toContainText('Log eerst in');expect(await p.evaluate(async()=>{const r=await(await caches.open('gedeeld')).match('/gedeeld');return[decodeURIComponent(r.headers.get('x-naam')),await r.text()]})).toEqual(['mijn lijst ë.csv','Datum;Vet;Eiwit;Ureum']);expect(p.url()).not.toContain('gedeeld');expect(f).toEqual([])});

test('gedeeld bestand: de app herkent zelf wat het is',async({browser})=>{
  const p=await nieuw(browser,null,null,[vee1]),deel=async(naam,type,buf)=>{await p.evaluate(async([n,t,b])=>{await(await caches.open('gedeeld')).put('/gedeeld',new Response(Uint8Array.from(atob(b),c=>c.charCodeAt(0)),{headers:{'content-type':t,'x-naam':encodeURIComponent(n),'x-tijd':String(Date.now())}}))},[naam,type,Buffer.from(buf).toString('base64')]);await p.goto('/?gedeeld=1')};
  await deel('tank.csv','text/csv',`Datum;Vet;Eiwit;Ureum\n${dnl(-4)};4,40;3,55;21\n${dnl(-1)};4,42;3,56;22`);await expect(p.locator('#dlg h2')).toHaveText('2 leveringen gevonden');expect(await p.evaluate(()=>caches.has('gedeeld'))).toBe(false);
  await deel('uitslag.pdf','application/pdf',uitslagPdf());await expect(p.locator('#dlg')).toContainText('Kuiluitslag gevonden');
  await deel('dieren.csv','text/csv','Levensnummer;Werknummer;Naam\nNL 123456789;5678;Bertha\nNL 123456790;5679;Klaske');await expect(p.locator('#dlg h2')).toContainText('2 dieren gevonden');
  await deel('iets.csv','text/csv','a;b\n1;2');await expect(p.locator('#dlg h2')).toHaveText('Wat is dit?');await p.locator('[data-a="dicht"]').click();await p.goto('/');await p.waitForTimeout(300);await expect(p.locator('#dlg')).toBeHidden();foutloos(p)});

/* voeradvies op de proef: verzonnen getallen. 100 koeien, elke drie dagen opgehaald */
const proefTm=(n,f)=>Array.from({length:n},(_,i)=>{const d=-1-3*i;return{id:'tm-'+dagen(d),k:'tm',d:dagen(d),l:9000+(i%3-1)*60,v:4.5+(i%2?.02:-.02),e:3.6+(i%2?.01:-.01),ur:20+i%2,u:1,...f?.(d,i)}}),naarTank=async p=>{await p.locator('#n [data-t="voer"]').click();await p.locator('[data-a="vsel"][data-v="tank"]').click()};
const rn2={...rant,id:'r1',r:rant.r.map(x=>({...x,oeb:x.t==='Sojaschroot'?200:0}))},regels=(soja)=>rn2.r.map(x=>x.t==='Sojaschroot'?{...x,kg:soja}:x);
test('proef: effect, geld, verwachting en terug naar het vorige rantsoen',async({browser})=>{
  const pf={id:'pf1',k:'pf',d:dagen(-40),t:'Meer soja',ri:'r1',o:regels(1),w:regels(2),n0:100,b:{l:1,v:.1,ur:-2},u:1},nu={...rn2,r:regels(2)},na=d=>d>=-40?{l:9300+(d%2)*40,ur:23+Math.abs(d%2)}:{};
  const p=await nieuw(browser,null,null,[vee1,nu,pf,...proefTm(22,na)]);await naarTank(p);const s=p.locator('#pfs');
  await expect(s).toContainText('Het melkgeld ging met € 0,42 per koe per dag omhoog');await expect(s).not.toContainText('mist nog');await expect(s.locator('button.p')).toHaveCount(0);await s.locator('[data-a="pfp"]').click();await expect(p.locator('#pp-v')).toHaveValue('522,2');await p.fill('[data-vp="sojaschroot"]','400');await p.locator('#pfp button.p').click();for(const t of['Geen duidelijk verschil in geld','Verwacht +1 kg: gehaald','Verwacht +0,1%: niet gezien','Verwacht -2: andere kant op','+ € 0,40'])await expect(s).toContainText(t);
  await s.scrollIntoViewIfNeeded();await foto(p,'pf-uitslag');
  await s.locator('[data-a="pft"]').click();const r=(await soort(p,'rant'))[0];expect(r.r[2].kg).toBe(1);const P=await soort(p,'pf');expect(P).toHaveLength(2);expect(P.find(x=>x.id==='pf1').ok).toBe('t');expect(P.find(x=>x.id!=='pf1').d).toBe(dagen(0));foutloos(p)
});
test('proef: begint vanzelf bij zelf aanpassen, advies blijft ernaast staan, en weer terug wist hem',async({browser})=>{
  const p=await nieuw(browser,null,null,[vee1,rn2,...proefTm(8,()=>({ur:26}))]);await p.locator('#n [data-t="voer"]').click();await uitkl(p);await p.locator('main [data-a="rwk"]').click();const d=p.locator('#dlg');
  await expect(d).toContainText('Je tank geeft ureum 26');await expect(d.locator('#rka2')).toBeEmpty();await expect(d.locator('#rw-s')).toBeEmpty();await expect(d.locator('#rw-a')).toBeHidden();await d.locator('[data-a="rws"][data-i="2"][data-n="-1"]').click();await expect(p.locator('#rk2')).toHaveValue('0,9');await expect(d.locator('#rka2')).toHaveText('advies 1');await d.locator('[data-a="rws"][data-i="0"][data-n="1"]').click();await expect(p.locator('#rk0')).toHaveValue('20,5');await d.locator('[data-a="rws"][data-i="0"][data-n="-1"]').click();await expect(d.locator('#rka0')).toBeEmpty();await p.fill('[data-rk="2"]','0,8');await expect(d.locator('#rw-s')).toContainText('OEB');await expect(d.locator('#rw-s')).toContainText('-35');await expect(d).not.toContainText('geen kleine wijziging');
  await p.fill('[data-rk="2"]','3');await expect(d).toContainText('geen kleine wijziging');await p.fill('[data-rk="2"]','100');await p.locator('#rwf button.p').click();await expect(d.locator('#fe')).toContainText('tussen 0 en 80');await p.fill('[data-rk="2"]','0,8');await foto(p,'pf-aanpassen');await p.locator('#rwf button.p').click();
  await expect(p.locator('main')).toContainText('Afwijkend van het advies: Sojaschroot -0,2 kg per dier');await expect(p.locator('#r-r1')).toContainText('80');let P=await soort(p,'pf');expect(P).toHaveLength(1);expect(P[0]).toMatchObject({d:dagen(0),ri:'r1',z:1,n0:100});expect(P[0].o[2].kg).toBe(1);expect(P[0].w[2].kg).toBe(.8);
  await naarTank(p);await expect(p.locator('#pfs')).toContainText('De koeien wennen nog');await p.locator('#n [data-t="voer"]').click();await p.locator('[data-a="vsel"][data-v="rant"]').click();await uitkl(p);await p.locator('main [data-a="rwk"]').click();await p.locator('[data-a="rwa"]').click();await p.locator('#rwf button.p').click();await expect(p.locator('main')).not.toContainText('Afwijkend');
  expect((await soort(p,'pf')).filter(x=>!x.del)).toHaveLength(0);expect((await soort(p,'rant'))[0].r[2].ka).toBeUndefined();foutloos(p)});
test('proef: gewone schommeling is geen verschil, zelf beginnen met een dag in het verleden, en doelen',async({browser})=>{
  const p=await nieuw(browser,null,null,[vee1,rn2,...proefTm(22)]);await naarTank(p);await p.locator('[data-a="pfw"]').click();await p.fill('#p-t','Gistcultuur');await p.fill('#p-d',dagen(-40));await p.fill('#p-v','4,6');await p.locator('#pff button.p').click();await expect(p.locator('#dlg #fe')).toContainText('het verschil, en niet de stand');await p.fill('#p-v','0,10');await p.evaluate(()=>{document.querySelector('#pff details').open=true});await p.fill('#p-ek','0,15');await p.locator('#pff button.p').click();
  const s=p.locator('#pfs');await expect(s).toContainText('Dit kost je € 0,1');await expect(s).toContainText('niet gezien');await expect(s).toContainText('gelijk');
  await p.locator('#tmdd>summary').click();const t=p.locator('#tmd');await expect(t).toContainText('voorstel 18 tot 22');await expect(t).toContainText('Zit goed');await t.locator('[data-a="tmd"]').click();await p.fill('#tu-e','3,7');await p.fill('#tu-v','45');await p.locator('#tmu button.p').click();await expect(p.locator('#dlg #fe')).toContainText('Vet klopt niet');await p.fill('#tu-v','4,45');await p.locator('#tmu button.p').click();await expect(t).toContainText('jouw doel 3,7%');await expect(t).toContainText('Moet omhoog: meer energie');
  await t.locator('[data-a="tmd"]').click();await p.locator('[data-a="tmdv"]').click();await expect(t).not.toContainText('jouw doel');expect(await past(p)).toBe(true);foutloos(p)});
test('proef: een nieuw rantsoen van de adviseur overnemen begint er een, hetzelfde rantsoen niet',async({browser})=>{
  const p=await nieuw(browser,null,null,[vee1,rn2,...proefTm(8)]),lees=async soja=>{await p.locator('#n [data-t="voer"]').click();await p.locator('main [data-a="haal"]').first().click();
    const R=[['Kuil 1e snede',400,910,60,0,2000,20,1,1,1,1],['Maïskuil',350,975,60,0,1000,10,1,1,1,1],['Sojaschroot',880,1150,60,200,soja*100,soja,1,1,1,1]];await p.setInputFiles('#hf',{name:'r.pdf',mimeType:'application/pdf',buffer:pdfje([[[40,760,'Melkkoeien'],[200,760,'1-12-2026'],...R.flatMap((r,i)=>r.map((c,j)=>[j?200+j*32:40,720-i*15,String(c).replace('.',',')])),[40,600,'Basisrantsoen'],[40,580,'Totaal rantsoen'],[40,560,'Aantal dieren = 100']]])});
    await expect(p.locator('#dlg h2')).toHaveText('Rantsoen gevonden');await p.locator('[data-a="rneem"]').click()};
  await lees(1);expect(await soort(p,'pf')).toHaveLength(0);await lees(1.5);await expect(p.locator('#toast')).toContainText('meet wat het doet');const P=await soort(p,'pf');expect(P).toHaveLength(1);expect(P[0].w[2].kg-P[0].o[2].kg).toBeCloseTo(.5);foutloos(p)});
test('proef: voorbeeldboerderij',async({browser})=>{
  const p=await nieuw(browser);await p.locator('[data-a="demo1"]').click();await naarTank(p);await expect(p.locator('#pfs')).toContainText('Blijft over');expect(await past(p)).toBe(true);await p.setViewportSize({width:320,height:568});expect(await past(p)).toBe(true);foutloos(p)});
test('proef: zonder tankmelk en zonder invullen vraagt de app nergens om',async({browser})=>{
  const pf={id:'pf1',k:'pf',d:dagen(-60),t:'Meer soja',ri:'r1',o:regels(1),w:regels(2),n0:100,u:1},p=await nieuw(browser,null,null,[vee1,rn2,pf]);await p.locator('#n [data-t="voer"]').click();await uitkl(p);await p.locator('main [data-a="rwk"]').click();await p.fill('[data-rk="2"]','0,8');await p.locator('#rwf button.p').click();await expect(p.locator('#toast')).toContainText('Rantsoen aangepast');await expect(p.locator('#toast')).not.toContainText('meet');
  await p.locator('#n [data-t="vandaag"]').click();await expect(p.locator('#tmb')).toHaveCount(0);await expect(p.locator('main')).not.toContainText(/prijs|proef/i);
  const q=await nieuw(browser,null,null,[vee1,rn2,pf,...proefTm(3)]);await naarTank(q);await expect(q.locator('#pfs details[open]')).toHaveCount(0);await expect(q.locator('#pfs summary').first()).toContainText('Meer soja');await expect(q.locator('#tmd')).toContainText('voorstel 18 tot 22');foutloos(p);foutloos(q)});
test('rantsoen aanpassen: Opslaan blijft in beeld bij veel voer en lange namen, ook op een smalle telefoon',async({browser})=>{
  const veel={...rn2,r:['Kuil achter de grote schuur 1e snede (2026)','Aardappelpersvezelsmengsel extra','Maïskuil bij de buren silo 2','Sojaschroot','Mineralenmengsel Totaal Compleet','Tarwestro gehakseld','Productiebrok Voorbeeld','Bierbostel'].map((t,i)=>({t,ds:500,vem:900,dvp:60,oeb:0,kg:[20,7,8,1,.13,.5,4,3][i],b:1}))},p=await nieuw(browser,null,null,[vee1,veel]);
  await p.locator('#n [data-t="voer"]').click();await uitkl(p);await p.locator('main [data-a="rwk"]').click();for(const[width,height]of[[390,700],[320,568]]){await p.setViewportSize({width,height});await expect(p.locator('#rwf button.p')).toBeInViewport({ratio:1});expect(await p.evaluate(()=>{const d=document.querySelector('#dlg');return d.scrollWidth<=d.clientWidth})).toBe(true);await foto(p,'rk-'+width)}
  await p.locator('[data-a="rws"][data-i="4"][data-n="1"]').click();await expect(p.locator('#rk4')).toHaveValue('0,14');await foto(p,'rk-na');await p.locator('#rwf button.p').click();expect((await soort(p,'rant'))[0].r[4]).toMatchObject({kg:.14,ka:.13});foutloos(p)});
