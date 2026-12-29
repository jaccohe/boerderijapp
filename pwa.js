/* installeren, werken zonder internet en bijwerken */
{
let vraag=null;
const los=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const ios=/iPhone|iPad/.test(navigator.userAgent);
addEventListener('beforeinstallprompt',e=>{e.preventDefault();vraag=e});
addEventListener('appinstalled',()=>{vraag=null});
window.pwa={
  knop:()=>los()?'':vraag?'<div><h3>Op je telefoon</h3><p class="mut">Zet de app als icoon op je beginscherm. Dan opent hij zonder adresbalk.</p><button type="button" data-a="pwain">Op beginscherm zetten</button></div>'
    :ios?'<div><h3>Op je telefoon</h3><p class="mut">Tik in Safari op Delen en kies Zet op beginscherm.</p></div>':'',
  zet:async()=>{const v=vraag;if(!v)return;vraag=null;v.prompt();await v.userChoice;navigator.storage?.persist?.().catch(()=>{})}
};
/* vraag de browser om gegevens niet vanzelf op te ruimen */
if(los())navigator.storage?.persist?.().catch(()=>{});
if('serviceWorker'in navigator&&/^https?:$/.test(location.protocol)){
  const balk=document.querySelector('#nieuw');let wacht=null,herlaad=false;
  const toon=w=>{wacht=w;balk.hidden=false};
  balk.querySelector('button').onclick=()=>{herlaad=true;wacht?.postMessage('nu')};
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(herlaad)location.reload()});
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{
    if(r.waiting&&navigator.serviceWorker.controller)toon(r.waiting);
    r.addEventListener('updatefound',()=>{const w=r.installing;w?.addEventListener('statechange',()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)toon(w)})});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)r.update().catch(()=>{})});
  }).catch(()=>{});
}
}
