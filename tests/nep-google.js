/* nagebootst Google (Drive en Sheets) en inlogserver, zodat de tests geen account nodig hebben */
exports.maak=()=>{const F={};let nr=0;const G={F,log:[],stuk:false};
G.zet=async(ctx,wie)=>{
  await ctx.route('**/config.js',r=>r.fulfill({contentType:'text/javascript',body:"window.BOERDERIJ={login:'https://login.test/',apiKey:'k',appId:'1'}"}));
  await ctx.route('https://login.test/**',r=>{const u=new URL(r.request().url()),cors={'Access-Control-Allow-Origin':'http://localhost:4180','Access-Control-Allow-Headers':'Content-Type'};
    if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:cors});
    if(u.searchParams.has('start'))return r.fulfill({status:302,headers:{location:'http://localhost:4180/?login=ok#k='+u.searchParams.get('start')+'&s=sessie-'+wie}});
    if(G.uit)return r.fulfill({status:401,headers:cors,json:{fout:'niet ingelogd'}});
    return r.fulfill({headers:cors,json:{access_token:wie,expires_in:3599}})});
  const api=async r=>{const q=r.request(),u=new URL(q.url()),cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'*'},J=(j,status=200)=>r.fulfill({status,headers:cors,json:j}),b=q.postData()?JSON.parse(q.postData()):null,m=q.method();
    if(m==='OPTIONS')return r.fulfill({status:204,headers:cors});
    if(G.stuk)return r.abort();
    G.log.push(m+' '+u.pathname);
    const mag=(f,rol)=>f&&f.open.has(wie)&&(rol==='kijk'||f.rol[wie]!=='reader');
    let p=u.pathname.match(/^\/drive\/v3\/files(?:\/([^/]+))?(\/permissions)?/);
    if(p){if(!p[1]&&m==='GET')return J({files:Object.values(F).filter(f=>f.open.has(wie)&&f.ap).map(f=>({id:f.id,name:f.name,ownedByMe:f.rol[wie]==='owner'}))});
      if(!p[1]){const id='bestand-000000000000'+(++nr);F[id]={id,name:b.name,ap:b.appProperties?.boerderijapp,blad:'Blad1',rij:[],rol:{[wie]:'owner'},open:new Set([wie])};return J({id})}
      const f=F[p[1]];if(!mag(f,'kijk'))return J({error:{message:'File not found'}},404);
      if(p[2]){if(m==='POST'){f.rol[b.emailAddress]=b.role;return J({id:'p'})}return J({permissions:Object.entries(f.rol).map(([e,role],i)=>({id:'p'+i,type:'user',role,emailAddress:e}))})}
      return J({id:f.id,name:f.name,capabilities:{canEdit:f.rol[wie]!=='reader'}})}
    p=decodeURIComponent(u.pathname).match(/^\/v4\/spreadsheets\/([^/:]+)(.*)$/);const f=F[p[1]];if(!mag(f,'kijk'))return J({error:{message:'not found'}},404);
    if(m!=='GET'&&!mag(f))return J({error:{message:'The caller does not have permission'}},403);
    if(!p[2])return J({sheets:[{properties:{sheetId:0,title:f.blad}}]});
    if(p[2]===':batchUpdate'){f.blad=b.requests[0].updateSheetProperties.properties.title;return J({})}
    if(p[2].endsWith(':append')){for(const x of b.values)if(x.some(c=>String(c).length>50000))return J({error:{message:'50000 characters'}},400);f.rij.push(...b.values);return J({})}
    if(m==='PUT'){f.rij[0]=b.values[0];return J({})}
    const van=+/!A(\d+):Z/.exec(p[2])[1];if(van>f.rij.length+1000)return J({error:{message:'Range exceeds grid limits'}},400);
    return J({values:f.rij.slice(van-1)})};
  await ctx.route('https://www.googleapis.com/**',api);await ctx.route('https://sheets.googleapis.com/**',api)};
return G};
