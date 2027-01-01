const key='speakflow-app-1';
const files=['./','./index.html','./app.js','./studio.css','./mark.svg','./DMSans_400Regular.ttf','./DMSans_700Bold.ttf','./follow.js','./engine.js','./mic.js','./dm-sans-license.txt','./tinyasr-license.txt','./silero-license.txt'];
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(c=>c.addAll(files)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
 if(e.request.method==='GET'&&files.some(f=>new URL(f,self.registration.scope).href===e.request.url))
   e.respondWith(fetch(e.request).catch(()=>caches.open(key).then(c=>c.match(e.request))));
});
