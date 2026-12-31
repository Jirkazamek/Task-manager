/* Offline support: newest files from the network, the saved copy when there is none. Sending a save is never cached. */
var CACHE="task-manager-2";
var FILES=["./","weekly.js","manifest.webmanifest","icon-180.png","icon-192.png","icon-512.png"];
self.addEventListener("install",function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){return c.addAll(FILES);}).then(function(){return self.skipWaiting();}));
});
self.addEventListener("activate",function(e){
  e.waitUntil(caches.keys().then(function(k){
    return Promise.all(k.filter(function(n){return n.indexOf("task-manager-")===0&&n!==CACHE;}).map(function(n){return caches.delete(n);}));
  }).then(function(){return self.clients.claim();}));
});
self.addEventListener("fetch",function(e){
  var u=new URL(e.request.url), own=u.origin===location.origin, font=/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if(e.request.method!=="GET"||!(own||font)) return;
  var key=e.request.mode==="navigate"?"./":e.request;
  e.respondWith(caches.open(CACHE).then(function(c){
    return c.match(key).then(function(hit){
      if(font&&hit) return hit;
      var net=fetch(e.request).then(function(r){if(r.ok) c.put(key,r.clone()); return r;});
      if(!hit) return net;
      /* a slow connection must not keep the app from opening */
      var wait=new Promise(function(r){setTimeout(function(){r(hit);},3000);});
      return Promise.race([net.then(function(r){return r.ok?r:hit;}).catch(function(){return hit;}),wait]);
    });
  }));
});
