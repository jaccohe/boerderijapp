/* Monstername (monster.js). Alle nummers en namen zijn verzonnen */
const{test,expect}=require('@playwright/test'),{maak}=require('./nep-google');
const KEY='boerderijhulp1',dag=new Date().toLocaleDateString('sv');
const koe=(nr,x)=>({id:'koe-'+nr,k:'koe',nr:String(nr),u:5,...x}),MI={type:'v',L:3,R:3,top:'boven',num:'zelf',reg:'nee',cols:10,rows:5};
const inst=x=>({id:'inst',k:'inst',mod:{vee:1},mi:MI,u:5,...x});
const begin=async(b,l,opt={})=>{const G=maak(),id='bestand-vast-0000000000';G.F[id]={id,name:'Boerderijapp – Test',ap:'1',blad:'Gegevens',rij:[['id'],...l.map(x=>[x.id,x.k,x.u,JSON.stringify(x)])],rol:{t:opt.lees?'reader':'owner'},open:new Set(['t'])};
  const c=await b.newContext({serviceWorkers:'block',viewport:{width:360,height:640},...opt.ctx});await c.route('**/percelen/index.json',r=>r.fulfill({status:404}));await G.zet(c,'t');
  await c.addInitScript(([k,id,l,lees])=>{if(!sessionStorage.in_){sessionStorage.in_=1;localStorage.setItem(k+'ses','"sessie-t"');localStorage.setItem(k+'s',JSON.stringify({id,naam:'Test',rij:2,dag:'',lees,uit:{}}));localStorage.setItem(k,JSON.stringify(l))}},[KEY,id,l,!!opt.lees]);
  const p=await c.newPage();p.fout=[];p.on('pageerror',e=>p.fout.push(String(e)));p.on('console',m=>{if(/Content Security Policy|Refused to/.test(m.text()))p.fout.push(m.text())});await p.goto('/');p.G=G;p.blad=G.F[id];return p};
const online=p=>{const m={};for(const r of p.blad.rij.slice(1)){const v=JSON.parse(r.slice(3).join(''));if(!m[v.id]||v.u>m[v.id].u)m[v.id]=v}return Object.values(m).filter(x=>!x.del)};
const knop=(p,m,x='')=>p.locator(`[data-m="${m}"]${x}`),dock=p=>p.locator('.mn-dock'),stand=(p,s,i)=>knop(p,'stand',`[data-s="${s}"][data-i="${i}"]`);
const tik=async(p,t)=>{for(const k of String(t))await knop(p,'key',`[data-k="${k}"]`).click();await knop(p,'ok').click()};
const naarBezoek=async p=>{await p.locator('#n [data-t="vee"]').click();await p.locator('main [data-a="veem"]').click();await p.locator('#dlg [data-a="mnga"]').click();await expect(p.locator('main h1')).toHaveText('Monstername');await knop(p,'new').click();await p.locator('#mn-sf button.p').click();await expect(dock(p)).toBeVisible()};
const plaat=(p,n)=>process.env.PLAAT?p.screenshot({path:process.env.PLAAT+'/'+n+'.png'}):null;
const breed=async p=>expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);

test('monstername: eerst nummers, dan kg en potje; melking 2 geeft dezelfde koe haar eigen potje',async({browser})=>{
  const p=await begin(browser,[inst(),koe(11),koe(22),koe(33),koe(44,{dr:'2026-12-01'}),koe(99,{jv:true})]);await naarBezoek(p);
  await expect(p.locator('#n')).toBeHidden();await expect(dock(p)).toContainText('Links 1');await tik(p,11);await tik(p,22);
  await tik(p,11);await expect(dock(p).getByRole('alert')).toHaveText('Koe 11 staat al op links 1 (groep 1). Kijk het nummer na.');
  /* aanvullen uit de veestapel, zonder droge koeien */
  await knop(p,'key','[data-k="4"]').click();await expect(knop(p,'kies')).toHaveCount(0);await knop(p,'key','[data-k="del"]').click();await knop(p,'key','[data-k="3"]').click();await expect(knop(p,'kies')).toHaveText(['33']);await knop(p,'kies').click();
  await expect(dock(p)).toContainText('Links 1 · koe 11');await tik(p,'12,5');await expect(dock(p)).toContainText('Potje 1Links 1 · koe 11');await plaat(p,'potje');await knop(p,'potok').click();
  /* aftrappen telt op */
  await expect(dock(p)).toContainText('koe 22');for(const k of'8,2')await knop(p,'key',`[data-k="${k}"]`).click();await knop(p,'trap').click();await expect(dock(p)).toContainText('koe 33');await expect(dock(p)).toContainText('8,2 kg onthouden voor koe 22');
  /* ongewone kg vraagt een tweede keer OK */
  await tik(p,55);await expect(dock(p)).toContainText('55,0 kg is ongewoon');await tik(p,10);await knop(p,'potok').click();await expect(dock(p)).toContainText('8,2 +');await tik(p,'5,1');await expect(dock(p)).toContainText('koe 22');await expect(stand(p,'L',1)).toContainText('13,3 kg');await expect(dock(p).locator('.mn-ps')).toHaveText('Potje 3');
  await knop(p,'potok').click();await expect(dock(p)).toContainText('alle 3 koeien klaar');await breed(p);
  /* de groep is klaar, dus nu pas online, met het id van de koe */
  await expect.poll(()=>online(p).filter(x=>x.k==='mg').length).toBe(1);expect(online(p).find(x=>x.k==='mg').st.map(x=>[x.c,x.k])).toEqual([['koe-11',12.5],['koe-22',13.3],['koe-33',10]]);
  await knop(p,'mel','[data-i="1"]').click();await tik(p,33);await knop(p,'liters').click();await tik(p,9);await expect(dock(p).locator('.mn-ps')).toHaveText('Potje 2');
  await knop(p,'f','[data-f="cow"]').click();await tik(p,77);await expect(dock(p).getByRole('alert')).toContainText('Koe 77 is bij melking 1 niet genoteerd');
  await knop(p,'undo').click();await expect(stand(p,'L',0)).toContainText('33');
  await knop(p,'tab','[data-t="check"]').click();await expect(p.locator('.mn-rol')).toContainText('Potje 2 nog niet bevestigd');await expect(p.locator('.mn-rol')).not.toContainText('44');await plaat(p,'controle');await breed(p);expect(p.fout).toEqual([])});

test('monstername: koenummer verbeteren neemt het potje mee, of waarschuwt als het monster niet meer klopt',async({browser})=>{
  const b={id:'mb1',k:'mb',d:dag,st:'',mi:MI,s:[1,1],tm:[{},{}],c:{'koe-11':{j:1},'koe-22':{j:2}},u:5},st=[{c:'koe-11',k:12,d:true},{c:'koe-22',k:13,d:true},null];
  const p=await begin(browser,[inst(),koe(11),koe(22),koe(33),b,{id:'mb1-0-L-1',k:'mg',b:'mb1',m:0,s:'L',n:1,st,u:5}]);await p.evaluate(()=>{location.hash='monster'});await knop(p,'open').click();
  const fout=async(i,n)=>{await stand(p,'L',i).click();await knop(p,'f','[data-f="cow"]').click();await tik(p,n)};
  await fout(0,33);await expect(stand(p,'L',0)).toContainText('33');await expect(stand(p,'L',0)).toContainText('potje 1 ✓');await expect(dock(p).getByRole('alert')).toHaveCount(0);
  /* nu staat de oude koe ook bij melking 2 */
  await knop(p,'mel','[data-i="1"]').click();await stand(p,'L',0).click();await tik(p,22);await knop(p,'mel','[data-i="0"]').click();await fout(1,11);await expect(dock(p).getByRole('alert')).toContainText('zat al in potje 2 van koe 22. Dat monster klopt nu niet meer');await expect(stand(p,'L',1)).toContainText('potje 3');
  await knop(p,'jar').click();await p.fill('#mn-jn','2');await p.locator('#mn-jf button.p').click();await expect(p.locator('#fe')).toHaveText('Potje 2 is al van koe 22.');await p.fill('#mn-jn','17');await p.locator('#mn-jf button.p').click();await expect(knop(p,'potok')).toHaveText('Zit in potje 17');expect(p.fout).toEqual([])});

test('monstername met nummerregistratie: per stand nummer, kg en potje, en de indeling blijft bij de stal',async({browser})=>{
  const p=await begin(browser,[inst({mi:undefined,st:[{id:'s1',t:'Stal Oost'},{id:'s2',t:'Stal West'}]}),koe(11,{sg:'s2'}),koe(12,{sg:'s1'})]);await p.evaluate(()=>{location.hash='monster'});await knop(p,'new').click();await expect(p.locator('#mn-sf button.p')).toHaveCount(0);await knop(p,'stal','[data-id="s2"]').click();
  /* niets hoeft ingevuld, maar wijzigen kan */
  await expect(p.locator('#mn-sf')).toContainText('Visgraat, 10 links en 10 rechts');await knop(p,'indeling').click();await p.fill('#mn-L','2');await p.fill('#mn-R','0');await p.selectOption('#mn-reg','ja');await plaat(p,'indeling');await breed(p);await p.locator('#mn-sf button.p').click();
  await knop(p,'key','[data-k="1"]').click();await expect(knop(p,'kies')).toHaveText(['11']);await knop(p,'kies').click();await expect(dock(p)).toContainText('kg melk');await expect(knop(p,'trap')).toHaveCount(0);await tik(p,14);await knop(p,'potok').click();await expect(dock(p)).toContainText('Links 2');await expect(dock(p)).toContainText('koenummer');
  await knop(p,'home').click();await expect.poll(()=>online(p).find(x=>x.id==='inst').st).toEqual([{id:'s1',t:'Stal Oost'},{id:'s2',t:'Stal West',mi:{...MI,L:2,R:0,reg:'ja',rows:10,rk:1}}]);expect(online(p).find(x=>x.k==='mb').st).toBe('s2');
  await knop(p,'new').click();await expect(p.locator('#mn-sf')).toContainText('2 links en 0 rechts');expect(p.fout).toEqual([])});

test('monstername: gebruikt wat de app al weet: melkgift, droogstand en wachttijd',async({browser})=>{
  const p=await begin(browser,[inst(),koe(11,{mlk:30}),koe(22,{dr:'2026-12-01'}),koe(33),{id:'bh1',k:'beh',nr:'33',mid:'Middel',t:new Date().toISOString().slice(0,16),wm:9,wu:'d',wv:20,u:5}]);await naarBezoek(p);const a=dock(p).getByRole('alert');
  await tik(p,22);await expect(a).toHaveText('Koe 22 staat in de app droog. Klopt het nummer?');await tik(p,33);await expect(a).toContainText('Koe 33: melk apart houden tot');await tik(p,11);await expect(dock(p)).toContainText('koe 22');await tik(p,10);await knop(p,'potok').click();await tik(p,10);await knop(p,'potok').click();await expect(dock(p)).toContainText('meestal rond 15');expect(p.fout).toEqual([])});

test('monstername: herladen zonder internet kost niets, en daarna gaat het alsnog online',async({browser})=>{
  const p=await begin(browser,[inst(),koe(11),koe(22)]);await expect.poll(()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k+'s')).dag,KEY)).toBe(dag);p.G.stuk=true;await naarBezoek(p);await tik(p,11);await tik(p,22);await knop(p,'liters').click();await tik(p,'12,4');await knop(p,'potok').click();
  await p.reload();await expect(dock(p)).toContainText('Links 2 · koe 22');await expect(stand(p,'L',0)).toContainText('12,4 kg');await expect(p.locator('#mn-sy')).toHaveText('Bewaard op dit toestel');await tik(p,13);await knop(p,'potok').click();await p.reload();
  await expect(stand(p,'L',1)).toContainText('13,0 kg');expect(online(p).some(x=>x.k==='mg')).toBe(false);p.G.stuk=false;await p.evaluate(()=>dispatchEvent(new Event('online')));await expect.poll(()=>online(p).find(x=>x.k==='mg')?.st.map(x=>x?.k)).toEqual([12.4,13,undefined]);
  /* leesbaar tabblad */
  await expect.poll(()=>p.blad.tabs?.find(x=>x.title==='Monstername')?.rij.slice(1).map(r=>r.slice(2,6)),{timeout:40000}).toEqual([[1,1,11,12.4],[1,2,22,13]]);expect(p.fout).toEqual([])});

test('monstername: melk per koe overnemen in liters, met voorbeeld, en nieuwere cijfers blijven staan',async({browser})=>{
  const st=k=>[{c:'koe-11',k,d:true},{c:'koe-22',k,d:true},k>12?{c:'koe-33',k,d:true}:null],b={id:'mb1',k:'mb',d:dag,st:'',mi:MI,s:[1,1],tm:[{},{}],c:{'koe-11':{j:1},'koe-22':{j:2},'koe-33':{j:3}},u:5},g=(m,k)=>({id:`mb1-${m}-L-1`,k:'mg',b:'mb1',m,s:'L',n:1,st:st(k),u:5});
  const p=await begin(browser,[inst(),koe(11,{mlk:30,mlkd:'2026-11-01'}),koe(22,{mlk:31,mlkd:'2099-01-01'}),koe(33,{mlk:20}),b,g(0,14),g(1,10)]);await p.evaluate(()=>{location.hash='monster'});await knop(p,'open').click();await knop(p,'tab','[data-t="check"]').click();await knop(p,'melk').click();
  await expect(p.locator('#dlg tbody tr')).toHaveText(['113023,3']);await expect(p.locator('#dlg')).toContainText('1 koe met maar één melking');await expect(p.locator('#dlg')).toContainText('al nieuwere cijfers');await knop(p,'melkok').click();await expect.poll(()=>online(p).filter(x=>x.k==='koe').map(x=>x.mlk)).toEqual([23.3,31,20]);
  await p.locator('#toast [data-a="undo"]').click();await expect.poll(()=>online(p).find(x=>x.nr==='11').mlk).toBe(30);expect(p.fout).toEqual([])});

test('monstername: in het voorbeeld werkt alles zonder iets te bewaren, en wie meekijkt wijzigt niets',async({browser})=>{
  for(const colorScheme of['light','dark']){const c=await browser.newContext({serviceWorkers:'block',viewport:{width:360,height:640},colorScheme}),p=await c.newPage(),f=[];p.on('pageerror',e=>f.push(String(e)));await p.goto('/');await p.evaluate(()=>{location.hash='monster'});await expect(p.locator('h1')).toHaveText('Boerderijapp');
    await p.locator('[data-a="demo1"]').click();await p.locator('#n [data-t="vee"]').click();await plaat(p,'vee-'+colorScheme);await p.locator('main [data-a="veem"]').click();await p.locator('#dlg [data-a="mnga"]').click();await plaat(p,'bezoeken-'+colorScheme);await knop(p,'open').click();await plaat(p,'stal-'+colorScheme);await knop(p,'potok').click();await expect(dock(p)).toContainText('kg melk');await plaat(p,'kg-'+colorScheme);await breed(p);await knop(p,'tab','[data-t="lijst"]').click();await plaat(p,'lijst-'+colorScheme);await breed(p);
    expect(await p.evaluate(k=>[localStorage.getItem(k),localStorage.getItem(k+'mn')],KEY)).toEqual([null,null]);expect(f).toEqual([]);await c.close()}
  const b={id:'mb1',k:'mb',d:dag,st:'',mi:MI,s:[1,1],tm:[{},{}],c:{'koe-11':{j:1}},u:5},p=await begin(browser,[inst(),koe(11),b,{id:'mb1-0-L-1',k:'mg',b:'mb1',m:0,s:'L',n:1,st:[{c:'koe-11',k:12},null,null],u:5}],{lees:true});
  await p.evaluate(()=>{location.hash='monster'});await expect(knop(p,'new')).toHaveCount(0);await knop(p,'open').click();await expect(dock(p)).toContainText('Je kijkt mee');await p.keyboard.type('5');await stand(p,'L',1).click();await expect(dock(p)).toContainText('leeg');await expect(dock(p).locator('button')).toHaveCount(0);await knop(p,'tab','[data-t="check"]').click();await expect(knop(p,'edit')).toHaveCount(0);expect(p.fout).toEqual([])});

test('monstername: de pagina werkt zonder internet',async({browser})=>{
  const c=await browser.newContext(),p=await c.newPage();await p.goto('/');await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForFunction(()=>navigator.serviceWorker.controller);await c.setOffline(true);await p.reload();await p.locator('[data-a="demo1"]').click();
  await p.locator('#n [data-t="vee"]').click();await p.locator('main [data-a="veem"]').click();await p.locator('#dlg [data-a="mnga"]').click();await knop(p,'open').click();await expect(dock(p)).toContainText('koe')});

/* vergeten verplaatsingen. Groep Oost hoort bij Stal Oost, groep West bij Stal West */
const tweeS=()=>[inst({mi:undefined,st:[{id:'s1',t:'Stal Oost',mi:{...MI,L:5,R:5}},{id:'s2',t:'Stal West'}]}),{id:'gO',k:'groep',t:'Melkkoeien Oost',w:'S:s1',wt:'Stal Oost',d:'2026-11-01',u:5},{id:'gW',k:'groep',t:'Melkkoeien West',w:'S:s2',wt:'Stal West',d:'2026-11-01',u:5},
  ...[1,2,3,4,5].map(n=>koe(n,{sg:'s1',gr:'gO',mlk:25})),...[21,22,23,24].map(n=>koe(n,{sg:'s2',gr:'gW',mlk:25}))];
const opOost=async p=>{await p.evaluate(()=>{location.hash='monster'});await knop(p,'new').click();await knop(p,'stal','[data-id="s1"]').click();await p.locator('#mn-sf button.p').click();await expect(dock(p)).toBeVisible()};
const lok=async(p,id)=>(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),KEY)).filter(x=>!x.del).find(x=>x.id===id),vps=async p=>(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),KEY)).filter(x=>x.k==='vp'&&!x.del);

test('monstername: vergeten koe met een tik hierheen, met groep, melkstal, register en ongedaan maken',async({browser})=>{
  const p=await begin(browser,tweeS());await opOost(p);await tik(p,1);await expect(p.locator('.mn-el')).toHaveCount(0);await tik(p,21);
  await expect(p.locator('.mn-el')).toContainText('Koe 21 staat in de app bij Stal West.');await expect(dock(p)).toContainText('Links 3');await plaat(p,'elders-dock');await breed(p);
  /* niets doen houdt niets op */
  await tik(p,2);await expect(p.locator('.mn-el')).toHaveCount(0);await tik(p,22);const voor=await lok(p,'koe-22');await knop(p,'neem1').click();
  await expect(p.locator('#toast')).toContainText('Koe 22 verplaatst naar Stal Oost');await plaat(p,'elders-klaar');await expect(p.locator('.mn-el')).toHaveCount(0);
  expect(await lok(p,'koe-22')).toMatchObject({sg:'s1',gr:'gO',w:'S:s1',wd:dag});const v=await vps(p);expect(v.length).toBe(1);expect(v[0]).toMatchObject({d:dag,w:'S:s1',dr:[['koe-22','22','','Stal West','','2026-11-01']]});
  await p.locator('#toast button').click();const na=await lok(p,'koe-22');expect({...na,u:0}).toEqual({...voor,u:0});expect((await vps(p)).length).toBe(0);expect(p.fout).toEqual([])});

test('monstername: na afloop een lijst met vergeten koeien, en de verhuislijst loopt mee',async({browser})=>{
  const vl={id:'verhuis',k:'vl',d:dag,l:[['koe-21','s1','s2','Stal West','','gW'],['koe-1','s2','s1','Stal Oost','','gO']],u:5},p=await begin(browser,[...tweeS(),koe(30,{sg:'s2',gr:'gW',mlk:20,dr:'2026-12-20'}),vl]);await opOost(p);
  for(const n of[1,2,3,4,21])await tik(p,n);await stand(p,'R',0).click();await tik(p,22);await tik(p,30);await expect(dock(p).getByRole('alert')).toContainText('droog');await knop(p,'tab','[data-t="check"]').click();
  const s=p.locator('#mn-el'),k=n=>knop(p,'sl',`[data-c="koe-${n}"]`);await expect(s).toContainText('Deze 3 koeien zijn hier gemolken');await expect(s).toContainText('Nu bij Stal West');
  await expect(k(30)).toHaveAttribute('aria-pressed','false');await k(22).click();await expect(knop(p,'neem')).toHaveText('Verplaats 1 koe naar Stal Oost');await k(22).click();await plaat(p,'elders-lijst');await breed(p);await knop(p,'neem').click();
  await expect(p.locator('#toast')).toContainText('2 koeien verplaatst naar Stal Oost');await expect(s).toContainText('Deze koe is hier gemolken');
  for(const n of[21,22])expect(await lok(p,'koe-'+n)).toMatchObject({sg:'s1',gr:'gO',w:'S:s1'});expect((await lok(p,'koe-30')).sg).toBe('s2');const v=await vps(p);expect(v.length).toBe(1);expect(v[0].dr.map(x=>x[1])).toEqual(['21','22']);
  /* koe 21 is vanzelf afgevinkt, koe 1 moet nog */
  await p.evaluate(()=>{location.hash='vandaag'});await expect(p.locator('main')).toContainText('1 naar Stal West. 1 van 2 klaar');expect(p.fout).toEqual([])});

test('monstername: wie na het melken is verplaatst komt niet terug in de lijst, en weiden telt niet',async({browser})=>{
  const mk=(d,c,ids)=>[{id:'mb1',k:'mb',d,st:'s1',sn:'Stal Oost',mi:{...MI,L:10},s:[1,1],tm:[{},{}],c,u:5},{id:'mb1-0-L-1',k:'mg',b:'mb1',m:0,s:'L',n:1,st:ids.map(n=>({c:'koe-'+n,k:12,d:true})),u:5}];
  const l=tweeS().map(x=>x.id==='gO'?{...x,w:'wei',wt:'Achter'}:x);l.push({id:'wei',k:'perc',t:'Achter',ha:2,u:5});
  /* 21 stond hier toen ze werd ingevuld en is daarna naar West gegaan, 22 stond toen al bij West */
  const p=await begin(browser,[...l,...mk(dag,{'koe-21':{j:1,w:'s1|S:s1'},'koe-22':{j:2,w:'s2|S:s2'}},[1,2,3,4,21,22])]);await p.evaluate(()=>{location.hash='monster'});await knop(p,'open').click();await knop(p,'tab','[data-t="check"]').click();
  await expect(knop(p,'sl')).toHaveCount(1);await expect(knop(p,'sl')).toContainText('22');await knop(p,'neem').click();await expect(p.locator('#mn-el')).toHaveCount(0);expect(await lok(p,'koe-22')).toMatchObject({sg:'s1',gr:'gO',w:'wei'});expect((await vps(p))[0]).toMatchObject({w:'S:s1'});expect(p.fout).toEqual([])});

test('monstername: staan de meeste koeien elders, dan kiest de app niets vooraf',async({browser})=>{
  const p=await begin(browser,tweeS());await opOost(p);for(const n of[21,22,23,24])await tik(p,n);await knop(p,'tab','[data-t="check"]').click();
  await expect(p.locator('#mn-el')).toContainText('Klopt de melkstal van dit bezoek?');await expect(knop(p,'neem')).toBeDisabled();await knop(p,'sl').first().click();await expect(knop(p,'neem')).toHaveText('Verplaats 1 koe naar Stal Oost')});

test('monstername met een melkstal: de locatie van bijna alle koeien telt, een tweede stal niet',async({browser})=>{
  const pl=(id,t)=>({id,k:'plek',t,u:5}),b={id:'mb1',k:'mb',d:dag,st:'',mi:{...MI,L:20},s:[1,1],tm:[{},{}],c:{},u:5},N=[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16],st=[...N,31,32,33,41].map(n=>({c:'koe-'+n,k:12,d:true}));
  const op=(w,wt)=>({w,wt,wd:'2026-11-01'}),p=await begin(browser,[inst(),pl('pl1','Ligboxenstal'),pl('pl2','Potstal'),pl('pl3','Strohok'),...N.map(n=>koe(n,op('pl1','Ligboxenstal'))),...[31,32,33].map(n=>koe(n,op('pl2','Potstal'))),...[41,42,43].map(n=>koe(n,op('pl3','Strohok'))),b,{id:'mb1-0-L-1',k:'mg',b:'mb1',m:0,s:'L',n:1,st,u:5}]);
  await p.evaluate(()=>{location.hash='monster'});await knop(p,'open').click();await knop(p,'tab','[data-t="check"]').click();await expect(knop(p,'sl')).toHaveCount(1);await expect(p.locator('#mn-el')).toContainText('Nu bij Strohok');
  await knop(p,'neem').click();expect(await lok(p,'koe-41')).toMatchObject({w:'pl1',wd:dag});expect((await vps(p))[0]).toMatchObject({w:'pl1',dr:[['koe-41','41','','Strohok','','2026-11-01']]});await expect(p.locator('#mn-el')).toHaveCount(0);expect(p.fout).toEqual([])});

test('monstername: het rek is standaard 10 bij 10, ook als eerder 10 bij 5 was bewaard',async({browser})=>{
  const p=await begin(browser,[inst(),koe(11)]);await naarBezoek(p);await tik(p,11);await knop(p,'liters').click();await tik(p,12);await expect(p.locator('.mn-rek i')).toHaveCount(100);for(const k of['potok','jar'])await expect(knop(p,k)).toBeInViewport({ratio:.9});await plaat(p,'rek');await breed(p);
  /* wie zelf weer 10 bij 5 kiest houdt dat */
  await knop(p,'tab','[data-t="check"]').click();await knop(p,'edit').click();await p.fill('#mn-rows','5');await p.locator('#mn-sf button.p').click();await knop(p,'home').click();await knop(p,'new').click();await expect(p.locator('#mn-sf')).toContainText('Doos van 10 bij 5 potjes');expect(p.fout).toEqual([])});

test('monstername: pdf van een bezoek, met kop op elke bladzijde en de koeien zonder potje',async({browser})=>{
  const N=[...Array(70).keys()].map(i=>i+1),c=Object.fromEntries(N.map(n=>['koe-'+n,{j:n,...(n===3?{n:'Mastitis',t:'linksachter, flink wat vlokken gezien en daarom apart gehouden'}:{})}])),b={id:'mb1',k:'mb',d:dag,st:'',mi:{...MI,L:70},s:[1,1],tm:[{a:'06:05',e:'07:10'},{}],c,u:5};
  const p=await begin(browser,[inst(),...N.map(n=>koe(n)),koe(80),koe(81,{dr:'2026-12-01'}),b,{id:'mb1-0-L-1',k:'mg',b:'mb1',m:0,s:'L',n:1,st:N.map(n=>({c:'koe-'+n,k:12.5,d:true})),u:5}]);
  await p.evaluate(()=>{location.hash='monster'});await knop(p,'open').click();await knop(p,'tab','[data-t="check"]').click();await knop(p,'pdf').click();const q=p.locator('#pdfv canvas');await expect(q.first()).toHaveAttribute('data-klaar','1',{timeout:20000});expect(await q.count()).toBe(2);await plaat(p,'pdf');
  const[d]=await Promise.all([p.waitForEvent('download'),p.locator('[data-a="pdfbew"]').click()]),a=require('fs').readFileSync(await d.path());expect(d.suggestedFilename()).toBe(`monstername-${dag}.pdf`);if(process.env.PLAAT)require('fs').writeFileSync(process.env.PLAAT+'/monster.pdf',a);
  const t=await p.evaluate(async a=>{const d=await pdfjsLib.getDocument({data:new Uint8Array(a),isEvalSupported:false}).promise,u=[];for(let i=1;i<=d.numPages;i++)u.push((await(await d.getPage(i)).getTextContent()).items.map(x=>x.str).filter(x=>x.trim()).join(' '));return u},[...a]);
  expect(t[0]).toContain('Melking 1: 06:05 tot 07:10, 70 koeien, 875 kg');expect(t[0]).toContain('Melking 2: niet ingevuld');expect(t[0]).toContain('12 12 12,5 12,5');for(const x of t)expect(x).toContain('Potje Koe Melking 1');expect(t[1]).toContain('Droog: 81');expect(t[1]).toContain('Niet gezien: 80');expect(p.fout).toEqual([])});

test('monstername: bij meer dan 100 koeien komt er een tweede doos, met doorlopende nummers',async({browser})=>{
  const N=[...Array(103).keys()].map(i=>i+1),c=Object.fromEntries(N.slice(0,99).map(n=>['koe-'+n,{j:n}])),b={id:'mb1',k:'mb',d:dag,st:'',mi:{...MI,rows:10,L:99,R:4},s:[1,1],tm:[{},{}],c,u:5};
  const p=await begin(browser,[inst(),...N.map(n=>koe(n)),b,{id:'mb1-0-L-1',k:'mg',b:'mb1',m:0,s:'L',n:1,st:N.slice(0,99).map(n=>({c:'koe-'+n,k:12.5,d:true})),u:5}]);
  await p.evaluate(()=>{location.hash='monster'});await knop(p,'open').click();await stand(p,'R',0).click();await tik(p,100);await tik(p,101);await knop(p,'liters').click();await tik(p,12);
  await expect(p.locator('.mn-ps')).toHaveText('Doos 1, potje 100');await knop(p,'potok').click();await tik(p,12);
  await expect(p.locator('.mn-ps')).toHaveText('Doos 2, potje 101');await expect(p.locator('.mn-rek i').first()).toHaveText('101');for(const k of['potok','jar'])await expect(knop(p,k)).toBeInViewport({ratio:.9});await plaat(p,'doos2');await breed(p);await expect(knop(p,'potok')).toHaveText('Zit in doos 2, potje 101');await knop(p,'potok').click();
  await knop(p,'tab','[data-t="check"]').click();const[x]=await Promise.all([p.waitForEvent('download'),knop(p,'csv').click()]),t=require('fs').readFileSync(await x.path(),'utf8');expect(t).toContain('"Doos";"Potje"');expect(t).toContain('"2";"101";"101"');
  await knop(p,'pdf').click();await expect(p.locator('#pdfv canvas').first()).toHaveAttribute('data-klaar','1',{timeout:20000});const[d]=await Promise.all([p.waitForEvent('download'),p.locator('[data-a="pdfbew"]').click()]),a=require('fs').readFileSync(await d.path(),'latin1');for(const q of['(2 dozen van 10 bij 10 potjes)','(Doos 1)','(Doos 2)'])expect(a).toContain(q);if(process.env.PLAAT)require('fs').writeFileSync(process.env.PLAAT+'/dozen.pdf',a,'latin1');expect(p.fout).toEqual([])});
