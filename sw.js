// Keeps the app itself available with no signal. Map data is cached by app.js.
const V='shell-1', FILES=['./','index.html','app.css','app.js','config.js','manifest.webmanifest','icon-192.png','icon-512.png','vendor/maplibre-gl.js','vendor/maplibre-gl.css'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('shell-')&&n!==V).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url); if(e.request.method!=='GET'||u.origin!==location.origin) return;
  // Newest copy when online, saved copy when not (or when signal is too weak to answer in 4 s).
  e.respondWith((async()=>{const c=await caches.open(V);
    const net=fetch(e.request).then(r=>{if(r.ok)c.put(e.request,r.clone());return r});
    const saved=()=>c.match(e.request,{ignoreSearch:true});
    try{return await Promise.race([net,new Promise((_,n)=>setTimeout(n,4000))])}catch{return (await saved())||net}})());
});
