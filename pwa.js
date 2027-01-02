/* installeren, werken zonder internet en bijwerken */
{
let vraag=null,klaar=false,gehad=false,stil=false,plek='';
const WEG='boerderijapp-installeren'; // los van de bedrijfsgegevens, zodat uitloggen dit niet wist
const los=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const ios=/iPhone|iPad/.test(navigator.userAgent)||/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1,android=/Android/.test(navigator.userAgent);
const iosT='Tik op Delen, soms eerst op de drie puntjes, en kies Zet op beginscherm.';
const menuT='Open het menu van je browser en kies App installeren of Toevoegen aan startscherm.';
/* na wegklikken blijft de balk twee weken weg */
let dicht=false;try{dicht=Date.now()-localStorage.getItem(WEG)<14*864e5}catch(e){}
const uitleg=()=>{const t=vraag?'<p class="mut">Zet de app als icoon op je beginscherm of bureaublad. Dan opent hij zonder adresbalk.</p><button type="button" data-a="pwain">Installeren</button>'
  :ios?`<p class="mut">${iosT}</p>`:android||gehad?`<p class="mut">${menuT}</p>`:'';
  return los()||klaar||!t?'':'<h3>App installeren</h3>'+t};
/* de browser meldt soms pas na het tekenen dat installeren kan, daarom werkt dit ook bij wat al in beeld staat */
function teken(){
  for(const e of document.querySelectorAll('.pwa')){e.innerHTML=uitleg();e.hidden=!e.innerHTML}
  const b=document.querySelector('#in'),toon=!!plek&&!dicht&&!klaar&&!los()&&(!!vraag||ios||stil);
  b.innerHTML=toon?`<img src="icons/icon.svg" alt="" width="40" height="40"><p><b>Installeer de app</b><br>${vraag?'Werkt ook zonder bereik.':ios?iosT:menuT}</p>${vraag?'<button type="button" class="p" data-a="pwain">Installeren</button>':''}<button type="button" class="x" data-a="pwaweg" aria-label="Sluiten">×</button>`:'';
  b.hidden=!toon}
const sluit=()=>{dicht=true;try{localStorage.setItem(WEG,Date.now())}catch(e){}teken();return`Installeren kan later ook nog: ${plek}.`};
addEventListener('beforeinstallprompt',e=>{e.preventDefault();vraag=e;gehad=true;teken()});
addEventListener('appinstalled',()=>{vraag=null;klaar=true;teken()});
/* Android: meldt de browser niets, dan staat de app er al op of moet het via het menu van de browser */
if(android&&!los())setTimeout(async()=>{if(vraag||gehad)return;let er=[];try{er=await navigator.getInstalledRelatedApps?.()||[]}catch(e){}if(er.length)klaar=true;else stil=true;teken()},3000);
window.pwa={
  /* delen vanuit een andere app kan alleen op Android, als de app is geïnstalleerd */
  deel:android&&los(),
  knop:()=>{const u=uitleg();return`<div class="pwa" ${u?'':'hidden'}>${u}</div>`},
  /* p: waar de uitleg later te vinden is; leeg betekent geen balk, zoals op de kaart */
  balk:p=>{plek=p;teken()},
  sluit,
  /* geeft de melding terug als iemand toch niet installeert */
  zet:async()=>{const v=vraag;if(!v)return'';vraag=null;v.prompt();const k=await v.userChoice;if(k?.outcome!=='accepted')return sluit();klaar=true;teken();navigator.storage?.persist?.().catch(()=>{});return''}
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
