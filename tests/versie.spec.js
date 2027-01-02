/* Bijwerken op een telefoon: van de oude sw.js met alles erin naar de sw.js die versie.sh schrijft, en daarna nog een keer. */
const {test,expect}=require('@playwright/test'),fs=require('fs'),path=require('path'),os=require('os'),http=require('http'),{execFileSync}=require('child_process');
const WORTEL=path.join(__dirname,'..'),MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json','.woff2':'font/woff2'};

test('telefoons krijgen na elke samenvoeging de nieuwe versie',async({browser})=>{
  const map=fs.mkdtempSync(path.join(os.tmpdir(),'versie-')),lees=f=>fs.readFileSync(path.join(map,f),'utf8'),zet=(f,t)=>fs.writeFileSync(path.join(map,f),t);
  const git=(...a)=>execFileSync('git',['-c','user.name=t','-c','user.email=t@t','-c','commit.gpgsign=false',...a],{cwd:map});
  for(const f of['index.html','app.js','monster.js','config.js','pwa.js','style.css','manifest.webmanifest','sw-app.js','icons','fonts','lib','gereedschap'])fs.cpSync(path.join(WORTEL,f),path.join(map,f),{recursive:true});
  const samenvoegen=t=>{zet('config.js',lees('config.js')+`\nwindow.proef='${t}';`);git('add','-A');git('commit','-qm',t);return execFileSync('sh',['gereedschap/versie.sh'],{cwd:map}).toString().trim()};
  git('init','-q');zet('sw.js',"const VERSIE='39';\n"+lees('sw-app.js'));git('add','-A');git('commit','-qm','oud');
  /* net als GitHub Pages: tien minuten bewaren in de browser */
  const s=http.createServer((q,r)=>{let f=decodeURIComponent(q.url.split('?')[0]);if(f==='/')f='/index.html';const b=path.join(map,f);if(!fs.existsSync(b)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':MIME[path.extname(b)]||'text/plain','cache-control':'max-age=600'});r.end(fs.readFileSync(b))});
  await new Promise(k=>s.listen(0,k));
  try{
    const c=await browser.newContext({baseURL:`http://localhost:${s.address().port}`}),p=await c.newPage();
    const caches_=()=>p.evaluate(async()=>(await caches.keys()).filter(k=>k!=='boerderijapp-kaart'));
    await p.goto('/');await p.waitForFunction(()=>navigator.serviceWorker.controller);expect(await caches_()).toEqual(['boerderijapp-39']);
    for(const t of['een','twee']){
      const v=samenvoegen(t);await p.evaluate(()=>navigator.serviceWorker.getRegistration().then(r=>r.update()));
      await expect(p.locator('#nieuw')).toBeVisible();await p.locator('#nieuw button').click();
      await p.waitForFunction(t=>window.proef===t,t);await expect.poll(caches_).toEqual(['boerderijapp-'+v]);
      git('add','-A');git('commit','-qm','Versie '+v)}
    await c.setOffline(true);await p.reload();await expect(p.locator('#n button').first()).toBeVisible();expect(await p.evaluate(()=>window.proef)).toBe('twee')
  }finally{s.closeAllConnections();s.close();fs.rmSync(map,{recursive:true,force:true})}
});
