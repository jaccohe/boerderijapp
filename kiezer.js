/* bestandskiezer van Google, op een eigen pagina zodat de app zelf geen scripts van buiten hoeft te laden */
{
const KEY='boerderijhulp1',C=window.BOERDERIJ||{},k=document.querySelector('#k'),t=document.querySelector('#t');
let tok=null;try{tok=JSON.parse(localStorage.getItem(KEY+'tok'))}catch(e){}
const mis=()=>{t.textContent='De bestandskiezer van Google laadt niet. Kijk of je internet hebt en ga terug naar de app om het opnieuw te proberen.'};
const id=new URLSearchParams(location.search).get('id');
function open(){
  const P=google.picker,lijst=()=>new P.DocsView(P.ViewId.SPREADSHEETS).setMode(P.DocsViewMode.LIST);
  const views=id?[lijst().setFileIds(id)]:[lijst().setQuery('Boerderijapp'),lijst()];
  views.reduce((b,v)=>b.addView(v),new P.PickerBuilder()).setOAuthToken(tok.t).setDeveloperKey(C.apiKey).setAppId(C.appId).setLocale('nl').setTitle('Kies het bedrijf')
    .setCallback(d=>{if(d.action===P.Action.PICKED){localStorage.setItem(KEY+'kies',JSON.stringify({id:d.docs[0].id,gek:1}));location.replace('./')}}).build().setVisible(true)}
if(!tok||Date.now()>tok.exp)location.replace('./');
else{const s=document.createElement('script');s.src='https://apis.google.com/js/api.js';s.onerror=mis;
  s.onload=()=>gapi.load('picker',{callback:()=>{k.disabled=false;k.onclick=open;open()},onerror:mis});document.head.append(s)}
}
