/* v0.6.11 : cache statique du carnet hors ligne uniquement. */
const ROOT = new URL('./', self.location.href);
const PREFIX = 'loulous-usa-offline:' + ROOT.pathname + ':';
const CACHE = PREFIX + '0.6.11';
const OFFLINE = new URL('offline.html',ROOT).href;
const STATIC = [OFFLINE, ...['assets/icons/app-192.png','assets/icons/app-512.png','js/offline-view.js','js/services/offline.js','js/modules/preparation/model.js','js/modules/preparation/offline-merge.js','js/modules/preparation/poi.js','assets/images/maps/roadtrip-2027.webp','css/modules/offline-maps.css','css/modules/offline-carnet.css','js/modules/offline-maps/packs.js','js/modules/offline-maps/ui.js'].map(x=>new URL(x,ROOT).href)];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(STATIC.map(url=>new Request(url,{cache:'reload',credentials:'omit'})))));
});
self.addEventListener('activate', event => {
  event.waitUntil((async()=>{
    for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener('message',event=>{
  if(event.data==='ACTIVATE_LOULOUS_UPDATE')event.waitUntil(self.skipWaiting());
});
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url);
  // Ne jamais intercepter Auth, API, B2, liens signés, autres pages, diagnostic, ou POST.
  if(req.method!=='GET'||url.origin!==ROOT.origin||req.headers.has('authorization'))return;
  if(req.mode==='navigate'&&(url.pathname===ROOT.pathname||url.pathname===ROOT.pathname+'index.html')){
    event.respondWith(fetch(req).catch(async()=>{
      const cache=await caches.open(CACHE);
      return (await cache.match(OFFLINE))||new Response('Connexion nécessaire.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
    }));
    return;
  }
  if(STATIC.includes(url.href)){
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE);
      return (await cache.match(req))||fetch(req);
    })());
  }
});
