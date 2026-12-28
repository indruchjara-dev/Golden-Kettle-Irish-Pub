const CACHE = "golden-kettle-bible-v4";
const CORE = ["./index.html","./styles.css","./rooms.js","./plan-assets.js","./app.js","./manifest.webmanifest"];
const IMAGES = ["1vchod.png","3VIP.png","2VIP.png","4stred.png","5wc.png","6schodygt.png","7gt.png","8dolni.png","9velky.png","10pasaz.png","11maly.png","12mycka.png","13kuchyn.png","rozvadecwc.png","rozvadecschody.png","rozvadecgt.png"];
self.addEventListener("install",event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 await cache.addAll(CORE);
 await Promise.allSettled([...IMAGES,...Array.from({length:13},(_,i)=>"podklady/"+String(i+1).padStart(2,"0")+".jpeg")].map(path=>cache.add("./"+path)));
 await self.skipWaiting();
})()));
self.addEventListener("activate",event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key!==CACHE&&(key.startsWith("golden-kettle-bible-")||key==="bible-v1"))await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener("fetch",event=>{
 const req=event.request;
 if(req.method!=="GET"||new URL(req.url).origin!==self.location.origin)return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  try{const response=await fetch(req);if(response.ok)await cache.put(req,response.clone());return response}
  catch(error){return (await cache.match(req))||(req.mode==="navigate"?await cache.match("./index.html"):Response.error())}
 })());
});
