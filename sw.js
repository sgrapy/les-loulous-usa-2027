/* v0.9.12 : instantané statique versionné. Aucune donnée privée dans le cache. */
const ROOT = new URL('./', self.location.href);
const VERSION = '0.9.12';
const PREFIX = 'loulous-usa-offline:' + ROOT.pathname + ':';
const CACHE = PREFIX + VERSION;
const asset = path => new URL(path+'?v='+VERSION,ROOT).href;
const OFFLINE = asset('offline.html');
const STATIC = [OFFLINE, ...[
  'js/modules/games/offline-ui.js','js/modules/games/offline-model.js','js/modules/games/offline-vault.js','css/modules/offline-games.css','assets/vendor/chartjs/chart.umd.js','assets/icons/app-192.png','assets/icons/app-512.png','assets/icons/app-maskable-512.png',
  'assets/icons/apple-touch-180.png','assets/icons/favicon.png','assets/images/brand/logo-web.webp',
  'js/modules/stats-transfer/summary.js','js/modules/stats-transfer/offline-ui.js','js/modules/stats-transfer/model.js','js/modules/stats-transfer/vault.js','js/modules/statistics/daily-model.js','js/offline-view.js','js/services/offline.js','js/modules/preparation/model.js',
  'js/modules/preparation/offline-merge.js','js/modules/preparation/poi.js',
  'assets/images/maps/roadtrip-2027.webp','css/modules/offline-maps.css',
  'css/modules/offline-carnet.css','js/modules/offline-maps/packs.js','js/modules/offline-maps/ui.js',
  'assets/reactions/love.png','assets/reactions/like.png','assets/reactions/laugh.png','assets/reactions/heart-eyes.png','assets/reactions/clap.png',
  'assets/reactions/usa.png','assets/reactions/moved.png','assets/reactions/wow.png','assets/reactions/star.png','assets/reactions/flight.png'
].map(asset)];
self.addEventListener('install', event => {
  // Instantané complet avant activation ; ne pas forcer une bascule en cours d'édition.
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
  // Flux externes, API, liens signés et mutations jamais mis en cache.
  if(req.method!=='GET'||url.origin!==ROOT.origin||req.headers.has('authorization'))return;
  const entry=url.pathname===ROOT.pathname||url.pathname===ROOT.pathname+'index.html';
  const offlineEntry=url.pathname===ROOT.pathname+'offline.html';
  if(req.mode==='navigate'&&(entry||offlineEntry)){
    // En ligne, récupérer le document actuel. Hors ligne, un seul instantané cohérent.
    event.respondWith(fetch(req,{cache:'no-cache'}).catch(async()=>{
      const cache=await caches.open(CACHE);
      return (await cache.match(OFFLINE))||new Response('Connexion nécessaire.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
    }));
    return;
  }
  // Une URL d'une autre version (ou sans version) ne doit jamais recevoir un vieux module.
  if(STATIC.includes(url.href)){
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE);
      return (await cache.match(req))||fetch(req);
    })());
  }
});
