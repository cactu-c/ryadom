const V='ryadom-1',A='ryadom-audio-1';
const CORE=['./','index.html','css/app.css','css/fonts.css','js/app.js','js/core.js','js/lesson.js','js/cloud.js','data/course.json','data/audio.json','icons/icon.svg','manifest.webmanifest',...['onest','literata'].flatMap(f=>['cyrillic','latin','latin-ext'].map(s=>`fonts/${f}-${s}.woff2`))];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('ryadom-')&&x!==V&&x!==A).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  if(u.pathname.includes('/audio/')){e.respondWith(caches.open(A).then(async c=>await c.match(e.request)||fetch(e.request).then(r=>{if(r.ok)c.put(e.request,r.clone());return r})));return}
  e.respondWith(caches.open(V).then(async c=>{const h=await c.match(e.request,{ignoreSearch:true});const n=fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok)c.put(e.request,r.clone());return r});if(h){e.waitUntil(n.catch(()=>{}));return h}return n}))});
