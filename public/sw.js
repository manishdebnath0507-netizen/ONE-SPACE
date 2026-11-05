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
  if(url.pathname==="/dashboard/offline"){
   event.respondWith(fetch(request).then(async response=>{
    if(response&&response.ok){const copy=response.clone();await caches.open(CACHE_NAME).then(cache=>cache.put("/dashboard/offline",copy));}
    return response;
   }).catch(async()=>{
    const cached=await caches.match("/dashboard/offline");
    if(cached)return cached;
    const fallback=await caches.match("/offline");
    return fallback||new Response("Open Offline Access once while connected, then prepare an encrypted local copy.",{status:503,headers:{"Content-Type":"text/plain"}});
   }));
   return;
  }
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

self.addEventListener("push",event=>{
 let payload={title:"ONE SPACE",body:"You have a new reminder.",url:"/dashboard/notifications"};
 try{if(event.data){const parsed=event.data.json();payload={...payload,...parsed};}}catch{try{payload.body=event.data.text();}catch{}}
 event.waitUntil(self.registration.showNotification(payload.title||"ONE SPACE",{
  body:payload.body||"You have a new reminder.",
  icon:"/icon.svg",
  badge:"/icon.svg",
  tag:payload.tag||"one-space-push",
  data:{url:payload.url||"/dashboard/notifications"}
 }));
});
self.addEventListener("notificationclick",event=>{
 event.notification.close();
 const target=event.notification.data?.url||"/dashboard/notifications";
 event.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(clients=>{
  for(const client of clients){if("focus"in client){client.navigate(target);return client.focus();}}
  return self.clients.openWindow(target);
 }));
});
