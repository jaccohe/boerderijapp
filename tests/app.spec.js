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
