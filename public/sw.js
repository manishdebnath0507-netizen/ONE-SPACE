const CACHE_NAME="one-space-shell-v1";
const SHELL=["/offline","/manifest.webmanifest","/icon.svg"];
self.addEventListener("install",event=>{
 event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting()));
});
self.addEventListener("activate",event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("one-space-shell-")&&key!==CACHE_NAME).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener("fetch",event=>{
 const request=event.request;
 if(request.method!=="GET")return;
 const url=new URL(request.url);
 if(url.origin!==self.location.origin)return;
 if(url.pathname.startsWith("/rest/")||url.pathname.startsWith("/auth/")||url.pathname.startsWith("/storage/")||url.pathname.startsWith("/api/"))return;
 if(request.mode==="navigate"){
  event.respondWith(fetch(request).catch(async()=>{
   const cached=await caches.match("/offline");
   return cached||new Response("You are offline. Reconnect to use ONE SPACE.",{status:503,headers:{"Content-Type":"text/plain"}});
  }));
  return;
 }
 if(["style","script","font","image"].includes(request.destination)){
  event.respondWith(caches.match(request).then(cached=>{
   const network=fetch(request).then(response=>{
    if(response&&response.ok){const copy=response.clone();caches.open(CACHE_NAME).then(cache=>cache.put(request,copy));}
    return response;
   });
   return cached||network;
  }));
 }
});
