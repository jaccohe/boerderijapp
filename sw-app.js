/* Hier staat hoe de app zonder internet werkt en zich bijwerkt. VERSIE komt uit sw.js, dat de actie versie.yml na elke samenvoeging schrijft. */
const APP='boerderijapp-'+VERSIE,KAART='boerderijapp-kaart',MAX=1500;
const BESTANDEN=['./','app.js','config.js','pwa.js','style.css','manifest.webmanifest','icons/icon.svg','icons/icon-192.png','icons/icon-512.png',
  'fonts/signika-latin-400-normal.woff2','fonts/signika-latin-500-normal.woff2','fonts/signika-latin-600-normal.woff2','fonts/signika-latin-700-normal.woff2',
  'lib/leaflet.js','lib/leaflet.css','lib/xlsx.full.min.js','lib/pdf.min.js','lib/pdf.worker.min.js','lib/pmtiles.js',
  'monster.js','lib/zxing.min.js'];
self.addEventListener('install',e=>e.waitUntil(caches.open(APP).then(c=>c.addAll(BESTANDEN.map(u=>new Request(u,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('boerderijapp-')&&k!==APP&&k!==KAART)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('message',e=>{if(e.data==='nu')self.skipWaiting()});
let n=0;
async function snoei(c){if(++n%50)return;const k=await c.keys();for(const r of k.slice(0,Math.max(0,k.length-MAX)))await c.delete(r)}
/* kaartbeelden die je al bekeken hebt blijven bruikbaar in het land zonder bereik */
async function tegel(e){
  const c=await caches.open(KAART),oud=await c.match(e.request.url);if(oud)return oud;
  let r;try{r=await fetch(e.request.url,{mode:'cors',credentials:'omit'})}catch(x){return fetch(e.request)}
  if(r.ok){const k=r.clone();e.waitUntil(c.put(e.request.url,k).then(()=>snoei(c)).catch(()=>{}))}
  return r}
/* welk jaar er in percelen/ staat: van internet als het kan, anders de laatste keer */
async function vers(e){const c=await caches.open(KAART);try{const r=await fetch(e.request.url,{cache:'no-cache'});if(r.ok)await c.put(e.request.url,r.clone());return r}catch(x){return await c.match(e.request.url)||Response.error()}}
/* gedeeld vanuit een andere app (share_target in het manifest): klaarzetten op het toestel en de app openen, die leest het in (deelIn in app.js) */
async function deel(r){try{const d=await r.formData(),f=d.get('bestand'),t=['title','text','url'].map(k=>d.get(k)).filter(Boolean).join('\n'),b=f&&f.size?f:t?new Blob([t],{type:'text/plain'}):null;
  if(b)await(await caches.open('gedeeld')).put('/gedeeld',new Response(b,{headers:{'content-type':b.type||'application/octet-stream','x-naam':encodeURIComponent(b.name||'gedeeld.txt'),'x-tijd':String(Date.now())}}))}catch(x){}
  return Response.redirect('./?gedeeld=1',303)}
/* lezen van schermafbeeldingen is 6 MB: pas ophalen als iemand het gebruikt, daarna bewaren. Komt er een nieuwe versie in lib/lezen, geef de opslag dan een ander nummer */
async function lezen(e){const c=await caches.open('lezen-1'),oud=await c.match(e.request.url);if(oud)return oud;const r=await fetch(e.request);if(r.ok)await c.put(e.request.url,r.clone()).catch(()=>{});return r}
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);if(e.request.method==='POST'&&u.origin===location.origin&&u.pathname.endsWith('/deel'))return e.respondWith(deel(e.request));
  if(e.request.method!=='GET')return;
  if(u.hostname==='service.pdok.nl'&&(u.pathname.includes('/wmts/')||u.pathname.includes('/bro-bodemkaart/')&&/request=GetMap/.test(u.search)))return e.respondWith(tegel(e));
  if(u.origin!==location.origin)return;
  if(u.pathname.includes('/lib/lezen/'))return e.respondWith(lezen(e));
  if(u.pathname.includes('/percelen/'))return e.respondWith(u.pathname.endsWith('.bin')?tegel(e):vers(e));
  /* kiezer, privacy en voorwaarden zijn gewone pagina's die internet nodig hebben */
  if(e.request.mode==='navigate'&&/\.html$/.test(u.pathname)&&!u.pathname.endsWith('/index.html'))return;
  if(e.request.mode==='navigate')return e.respondWith(caches.open(APP).then(c=>c.match('./')).then(r=>r||fetch(e.request)));
  e.respondWith(caches.open(APP).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
