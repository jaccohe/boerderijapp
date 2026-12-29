const{test,expect}=require('@playwright/test'),{maak}=require('./nep-google');
const KEY='boerderijhulp1';
const fouten=p=>{const f=[];p.on('pageerror',e=>f.push(String(e)));p.on('console',m=>{if(/Content Security Policy|Refused to/.test(m.text()))f.push(m.text())});return f};
const koe=nr=>({id:'koe-'+nr,k:'koe',nr:String(nr),u:Date.now()-1000});
const zaai=(ctx,l)=>ctx.addInitScript(([k,l])=>{if(!localStorage.getItem(k)&&!sessionStorage.zaad){sessionStorage.zaad=1;localStorage.setItem(k,JSON.stringify(l))}},[KEY,l]);
const lokaal=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)||'[]'),KEY);
const online=f=>{const m={};for(const r of f.rij.slice(1)){const v=JSON.parse(r.slice(3).join(''));if(!m[v.id]||v.u>m[v.id].u)m[v.id]=v}return m};
const nieuw=async(b,G,wie,l)=>{const c=await b.newContext({serviceWorkers:'block'});if(G)await G.zet(c,wie);if(l)await zaai(c,l);const p=await c.newPage();p.fout=fouten(p);await p.goto('/');return p};
const zetKoe=(p,nr)=>(async()=>{await p.locator('#n [data-t="vee"]').click();await p.locator('main [data-a="new"][data-k="koe"]').click();await p.fill('#f-nr',String(nr));await p.locator('#ff button.p').click()})();
const inst=p=>p.locator('#n [data-t="vandaag"]').click().then(()=>p.locator('[data-a="inst"]').click());

test('zonder account: voorbeeld en alle tabs werken',async({browser})=>{
  const p=await nieuw(browser);await expect(p.locator('h1')).toHaveText('Boerderijapp');await expect(p.getByText('Inloggen met Google')).toHaveCount(1);
  for(const k of['vee','akker','loon'])await p.check('#s-'+k);await p.locator('#mdf button.p').click();await p.locator('[data-a="demo1"]').click();
  for(const[t,h]of[['vandaag',null],['vee','Vee'],['voer','Voer'],['werk','Werk'],['teelt','Teelt'],['rekenen','Rekenen']]){await p.evaluate(t=>{location.hash=t},t);if(h)await expect(p.locator('main h1').first()).toHaveText(h);expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)}
  await p.locator('#n [data-t="land"]').click();await expect(p.locator('.leaflet-container')).toBeVisible();expect(p.fout).toEqual([])});

test('installeren en zonder internet openen',async({browser})=>{
  const c=await browser.newContext(),p=await c.newPage(),f=fouten(p);await p.goto('/');await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForFunction(()=>navigator.serviceWorker.controller);
  await c.setOffline(true);await p.goto('/#rekenen');await expect(p.locator('h1')).toHaveText('Rekenen');await p.reload();await expect(p.locator('h1')).toHaveText('Rekenen');
  expect(await p.evaluate(()=>Promise.all(['lib/leaflet.js','lib/pdf.min.js','lib/xlsx.full.min.js'].map(u=>fetch(u).then(r=>r.ok))))).toEqual([true,true,true]);expect(f).toEqual([])});

test('Excel met koeien inlezen',async({browser})=>{
  const p=await nieuw(browser,null,null,[{id:'inst',k:'inst',mod:{vee:1},u:1}]);await p.addScriptTag({url:'/lib/xlsx.full.min.js'});
  const b=await p.evaluate(()=>{const w=XLSX.utils.book_new();XLSX.utils.book_append_sheet(w,XLSX.utils.aoa_to_sheet([['Koenummer','Naam'],[12,'Bertha'],[48,'Klaske']]),'Vee');return XLSX.write(w,{type:'base64',bookType:'xlsx'})});
  await p.locator('#n [data-t="vee"]').click();await p.locator('[data-a="haal"]').click();await p.setInputFiles('#hf',{name:'vee.xlsx',mimeType:'application/octet-stream',buffer:Buffer.from(b,'base64')});
  await expect(p.locator('#dlg h2')).toContainText('2 dieren gevonden');expect(p.fout).toEqual([])});

test('inloggen, bedrijf maken, bestaande gegevens gaan online',async({browser})=>{
  const G=maak(),groot={id:'perc-groot',k:'perc',t:'Grote kamp',ha:9,g:{type:'Polygon',coordinates:[Array.from({length:4000},(_,i)=>[5+i*1e-6,52.123456+i*1e-6])]},u:5};
  const p=await nieuw(browser,G,'jan@test.nl',[{id:'inst',k:'inst',mod:{vee:1},u:1},koe(12),groot]);
  await p.locator('[data-a="inst"]').click();await p.getByRole('button',{name:'Inloggen met Google'}).click();
  await expect(p.locator('#dlg h2')).toHaveText('Je bent ingelogd');expect(p.url()).toBe('http://localhost:4180/');
  await p.fill('#on-n','Hoeve Test');await p.locator('#onf button.p').click();await expect(p.locator('#dlg')).toBeHidden();
  const f=()=>Object.values(G.F)[0];await expect.poll(()=>Object.keys(online(f())).length).toBe(3);expect(f().blad).toBe('Gegevens');expect(f().name).toBe('Boerderijapp – Hoeve Test');
  expect(online(f())['perc-groot'].g).toEqual(groot.g);
  await zetKoe(p,77);await expect.poll(()=>Object.values(online(f())).some(x=>x.nr==='77')).toBe(true);
  const n=f().rij.length;await p.reload();await p.waitForTimeout(1500);expect(f().rij.length).toBe(n);expect(p.fout).toEqual([])});

test('twee telefoons blijven gelijk, ook na werken zonder internet',async({browser})=>{
  const G=maak(),a=await nieuw(browser,G,'jan@test.nl',[{id:'inst',k:'inst',mod:{vee:1},u:1},koe(12)]);
  await a.locator('[data-a="inst"]').click();await a.getByRole('button',{name:'Inloggen met Google'}).click();await a.fill('#on-n','Hoeve');await a.locator('#onf button.p').click();await expect(a.locator('#dlg')).toBeHidden();
  const f=Object.values(G.F)[0];
  const b=await nieuw(browser,G,'jan@test.nl');await b.getByRole('button',{name:'Inloggen met Google'}).click();await b.locator('#n [data-t="vee"]').click();await expect(b.locator('#kl')).toContainText('12');
  G.stuk=true;await zetKoe(b,55);await b.waitForTimeout(1600);await inst(b);await expect(b.locator('#dlg')).toContainText('wacht');await b.locator('[data-a="dicht"]').first().click();
  await b.reload();expect((await lokaal(b)).some(x=>x.nr==='55')).toBe(true);
  G.stuk=false;await b.evaluate(()=>dispatchEvent(new Event('online')));await expect.poll(()=>Object.values(online(f)).some(x=>x.nr==='55')).toBe(true);
  await a.evaluate(()=>dispatchEvent(new Event('online')));await expect.poll(async()=>(await lokaal(a)).some(x=>x.nr==='55')).toBe(true);
  expect([...a.fout,...b.fout]).toEqual([])});

test('delen: uitnodigen, link openen en alleen meekijken',async({browser})=>{
  const G=maak(),a=await nieuw(browser,G,'jan@test.nl',[{id:'inst',k:'inst',mod:{vee:1},u:1},koe(12)]);
  await a.locator('[data-a="inst"]').click();await a.getByRole('button',{name:'Inloggen met Google'}).click();await a.fill('#on-n','Hoeve');await a.locator('#onf button.p').click();await expect(a.locator('#dlg')).toBeHidden();
  await inst(a);await a.locator('[data-a="odeel"]').click();await a.fill('#od-e','piet@test.nl');await a.selectOption('#od-r','reader');await a.locator('#odf button.p').click();await expect(a.locator('#od-l')).toContainText('piet@test.nl');
  const f=Object.values(G.F)[0];
  const c=await browser.newContext({serviceWorkers:'block'});await G.zet(c,'piet@test.nl');await c.route('https://apis.google.com/**',r=>r.abort());const p=await c.newPage();
  await p.goto('/?bedrijf='+f.id);await expect(p.locator('#dlg h2')).toContainText('deelt een bedrijf');await p.locator('#dlg [data-a="login"]').click();
  await p.waitForURL('**/kiezer.html?id='+f.id);
  f.open.add('piet@test.nl');await p.evaluate(([k,id])=>localStorage.setItem(k+'kies',JSON.stringify({id,gek:1})),[KEY,f.id]);await p.goto('/');   // zoals na het kiezen bij Google
  await p.locator('#n [data-t="vee"]').click();await expect(p.locator('#kl')).toContainText('12');
  const n=f.rij.length;await p.locator('main [data-a="new"][data-k="koe"]').click();await p.fill('#f-nr','99');await p.locator('#ff button.p').click();await expect(p.locator('#toast')).toContainText('meekijken').catch(()=>expect(p.locator('#toast')).toContainText('kijkt mee'));
  expect(f.rij.length).toBe(n);expect((await lokaal(p)).some(x=>x.nr==='99')).toBe(false)});

test('uitgelogd door Google: gegevens blijven, en uitloggen wist het toestel',async({browser})=>{
  const G=maak(),a=await nieuw(browser,G,'jan@test.nl',[{id:'inst',k:'inst',mod:{vee:1},u:1},koe(12)]);
  await a.locator('[data-a="inst"]').click();await a.getByRole('button',{name:'Inloggen met Google'}).click();await a.fill('#on-n','Hoeve');await a.locator('#onf button.p').click();await expect(a.locator('#dlg')).toBeHidden();
  G.uit=true;await a.evaluate(k=>localStorage.removeItem(k+'tok'),KEY);await a.reload();await expect(a.getByText('Je bent uitgelogd')).toBeVisible();expect((await lokaal(a)).length).toBe(2);
  G.uit=false;await a.getByRole('button',{name:'Inloggen met Google'}).click();await expect(a.getByText('Je bent uitgelogd')).toHaveCount(0);
  await inst(a);await a.locator('[data-a="uitlog"]').click();await expect(a.getByText('Wat ga je gebruiken?')).toBeVisible();expect(await a.evaluate(()=>localStorage.length)).toBe(0);expect(Object.keys(online(Object.values(G.F)[0])).length).toBe(2)});

test('vreemde inlogterugkeer wordt geweigerd',async({browser})=>{
  const p=await nieuw(browser,maak(),'x');await p.goto('/?login=ok#k=vals&s=gestolen');await expect(p.locator('#toast')).toContainText('niet gelukt');expect(await p.evaluate(k=>localStorage.getItem(k+'ses'),KEY)).toBeNull()});

test('landkaart op desktop: menuknop rechtsboven, menu eronder, kaart ertussen vrij',async({browser})=>{
  const c=await browser.newContext({viewport:{width:1440,height:900},isMobile:false,hasTouch:false,serviceWorkers:'block'});await zaai(c,[{id:'inst',k:'inst',mod:{akker:1},u:1}]);const p=await c.newPage();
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
  await p.locator('#pn [data-a="sv"]').click();await tikOp(p,'Zij');await expect(p.locator('#pn')).toContainText('2 gekozen');await p.locator('[data-a="svok"]').click();
  await expect(p.locator('#l-t')).toHaveValue('Grote kamp');await p.locator('#lf button.p').click();await expect(p.locator('#dlg')).toBeHidden();expect(await land(p)).toEqual([['Grote kamp','Achter,Voor,Zij']]);
  await p.locator('[data-a="undo"]').click();expect(await land(p)).toEqual([['Grote kamp','Achter,Voor']]);expect(p.fout).toEqual([])});

test('twee landen samenvoegen laat er een over, en stoppen verandert niets',async({browser})=>{
  const p=await kaart(browser,[{id:'l1',k:'land',t:'Noord',u:5},{id:'l2',k:'land',t:'Zuid',u:5},vlak('a',0,208,100,200,{ld:'l1'}),vlak('b',100,208,100,200,{ld:'l1'}),vlak('c',0,0,100,200,{ld:'l2'}),vlak('d',100,0,100,200,{ld:'l2'})]);
  const open=async()=>{await p.locator('.mt [data-a="menu"]').click();await p.locator('.mn [data-a="sv"]').click()};
  await open();await tikOp(p,'Noord');await p.locator('#pn').getByText('Stop').click();await expect(p.locator('#pn')).toBeHidden();expect((await land(p)).length).toBe(2);
  await open();await tikOp(p,'Noord');await tikOp(p,'Zuid');await p.locator('[data-a="svok"]').click();await p.locator('#z-d').uncheck();await p.locator('#lf button.p').click();await expect(p.locator('#dlg')).toBeHidden();
  expect(await land(p)).toEqual([['Noord','a,b,c']]);expect((await lokaal(p)).find(x=>x.id==='d').ld).toBe('');expect(p.fout).toEqual([])});

test('een perceel dat nog niet van jou is wordt bij samenvoegen toegevoegd',async({browser})=>{
  const c=await browser.newContext({serviceWorkers:'block'});await zaai(c,[{id:'inst',k:'inst',mod:{akker:1},u:1},vlak('Voor',0,0,200,200)]);
  await rvo(c,[vlak('x',0,208,200,200)]);
  const p=await c.newPage();p.fout=fouten(p);const klaar=p.waitForResponse(/gewaspercelen/);await p.goto('/#land');await klaar;await p.waitForTimeout(500);
  const m=async()=>{const b=await p.locator('.leaflet-tooltip',{hasText:'Voor'}).last().boundingBox();return[b.x+b.width/2,b.y+b.height/2]};
  await tikOp(p,'Voor');await p.locator('#pn [data-a="sv"]').click();await p.waitForTimeout(350);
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
