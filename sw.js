var CACHE = 'stash-v3';
var ASSETS = ['./', './index.html', './app.js', './cards.js', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
var ART = [
  './img/acr_pdca.jpg',
  './img/acr_smq.jpg',
  './img/acr_smi.jpg',
  './img/acr_qhse.jpg',
  './img/acr_hse.jpg',
  './img/acr_iso.jpg',
  './img/acr_amdec.jpg',
  './img/acr_qqoqccp.jpg',
  './img/acr_5m.jpg',
  './img/acr_8d.jpg',
  './img/acr_capa.jpg',
  './img/acr_kpi.jpg',
  './img/acr_coq.jpg',
  './img/acr_swot.jpg',
  './img/acr_pestel.jpg',
  './img/acr_rex.jpg',
  './img/acr_trs.jpg',
  './img/acr_gmao.jpg',
  './img/acr_tpm.jpg',
  './img/acr_5s.jpg',
  './img/acr_mtbf.jpg',
  './img/acr_mttr.jpg',
  './img/acr_haccp.jpg',
  './img/acr_ccp.jpg',
  './img/acr_prp.jpg',
  './img/acr_duerp.jpg',
  './img/acr_epi.jpg',
  './img/acr_epc.jpg',
  './img/acr_ppsps.jpg',
  './img/acr_icpe.jpg',
  './img/acr_cse.jpg',
  './img/acr_cssct.jpg',
  './img/acr_chsct.jpg',
  './img/acr_loto.jpg',
  './img/acr_at.jpg',
  './img/acr_mp.jpg',
  './img/acr_tms.jpg',
  './img/acr_rps.jpg',
  './img/acr_qvct.jpg',
  './img/acr_papripact.jpg',
  './img/acr_fds.jpg',
  './img/acr_reach.jpg',
  './img/acr_clp.jpg',
  './img/acr_rse.jpg',
  './img/acr_csrd.jpg',
  './img/acr_esrs.jpg',
  './img/acr_csddd.jpg',
  './img/acr_odd.jpg',
  './img/acr_ges.jpg'
];
self.addEventListener('install', function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){ return c.addAll(ASSETS).then(function(){ return Promise.all(ART.map(function(u){ return c.add(u).catch(function(){}); })); }); }).then(function(){ return self.skipWaiting(); }));
});
self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(keys){ return Promise.all(keys.filter(function(k){ return k !== CACHE; }).map(function(k){ return caches.delete(k); })); }).then(function(){ return self.clients.claim(); }));
});
self.addEventListener('fetch', function(e){
  if(e.request.method !== 'GET') return;
  var url = new URL(e.request.url);
  if(url.origin !== location.origin) return;
  e.respondWith(caches.match(e.request, {ignoreSearch:true}).then(function(hit){
    if(hit) return hit;
    return fetch(e.request).then(function(res){
      if(res && res.ok){ var copy = res.clone(); caches.open(CACHE).then(function(c){ c.put(e.request, copy); }); }
      return res;
    }).catch(function(){ return caches.match('./index.html'); });
  }));
});
