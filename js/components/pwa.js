import { $ } from '../utils/dom.js?v=0.6.12';

export function initPwa(){
  if(typeof navigator==='undefined')return;
  const install=$('install-app'),banner=$('connection-banner');
  let installEvent=null,updating=false;
  const standalone=()=>window.matchMedia?.('(display-mode: standalone)').matches||navigator.standalone===true;
  install.hidden=!!standalone();
  window.addEventListener('beforeinstallprompt',event=>{
    event.preventDefault();installEvent=event;install.hidden=false;
  });
  window.addEventListener('appinstalled',()=>{installEvent=null;install.hidden=true;});
  install.onclick=async()=>{
    if(installEvent){
      const event=installEvent;installEvent=null;
      try{await event.prompt();await event.userChoice;}catch{$('install-dialog').showModal();}
    }else $('install-dialog').showModal();
  };
  function connection(){
    banner.hidden=navigator.onLine!==false;
    banner.textContent=navigator.onLine===false?'Hors connexion — l’espace privé nécessite Internet.':'';
  }
  window.addEventListener('online',connection);window.addEventListener('offline',connection);connection();
  if(!('serviceWorker' in navigator))return;
  const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  // En développement Vite, aucun service worker par défaut.
  if(local&&!new URLSearchParams(location.search).has('pwa'))return;
  const worker=new URL('../../sw.js',import.meta.url);
  function offer(registration){
    if(!registration.waiting)return;
    $('update-app').hidden=false;
    $('update-app').onclick=()=>{
      if(!registration.waiting)return;
      if(!confirm('Enregistre tes modifications avant de mettre à jour. Le carnet chiffré et les cartes téléchargées seront conservés. Continuer ?'))return;
      updating=true;
      registration.waiting.postMessage('ACTIVATE_LOULOUS_UPDATE');
    };
  }
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(updating)location.reload();});
  navigator.serviceWorker.register(worker,{scope:new URL('./',worker).pathname,updateViaCache:'none'}).then(registration=>{
    offer(registration);
    registration.addEventListener('updatefound',()=>{
      const installing=registration.installing;
      installing?.addEventListener('statechange',()=>{if(installing.state==='installed'&&navigator.serviceWorker.controller)offer(registration);});
    });
  }).catch(()=>{/* Le site normal reste accessible si l'installation échoue. */});
}
