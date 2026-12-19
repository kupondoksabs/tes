const C='pbm-v10',A=['./','index.html','css/styles.css','js/app.js','manifest.webmanifest','assets/icons/logo-192.png','assets/lib/qrcode.js','assets/icons/logo-128.png'];
self.addEventListener('install',e=>{self.skipWaiting();
  // add satu per satu: satu file 404 tidak lagi menggagalkan seluruh instalasi
  e.waitUntil(caches.open(C).then(c=>Promise.all(A.map(u=>c.add(u).catch(()=>{})))));});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request;
  if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return; // API Apps Script, CDN, dan Google Fonts tidak disentuh
  e.respondWith(fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp));}return res;})
    .catch(()=>caches.match(r).then(x=>x||(r.mode==='navigate'?caches.match('index.html'):Response.error()))));});
