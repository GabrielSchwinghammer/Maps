// Keeps the app itself available with no signal. Map data is cached by app.js.
// The file list and version live in files.js.
importScripts('files.js');
const { version, styles, scripts, other } = APP_FILES, V = 'shell-' + version;
const FILES = ['./', 'index.html', 'files.js', ...other, ...[...styles, ...scripts].map(f => f + '?v=' + version)];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('shell-')&&n!==V).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url); if(e.request.method!=='GET'||u.origin!==location.origin) return;
  // Newest copy when online, saved copy when not (or when signal is too weak to answer in 4 s).
  e.respondWith((async()=>{const c=await caches.open(V);
    const net=fetch(e.request).then(r=>{if(r.ok)c.put(e.request,r.clone());return r});
    const saved=async()=>(await c.match(e.request))||c.match(e.request,{ignoreSearch:true});
    try{return await Promise.race([net,new Promise((_,n)=>setTimeout(n,4000))])}catch{return (await saved())||net}})());
});
