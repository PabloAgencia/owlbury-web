// Funciona sin conexión (solo en la versión web; en Android la app ya lleva todo dentro y no usa esto).
// VERSION y FILES los rellena tools/gen_sw.mjs antes de publicar: no editarlos a mano.
const VERSION = 'd272d0773fcc';
const FILES = ["./","assets/fondo_inicio.webp","assets/fondo_mapa.webp","assets/fondo_mapa_2.webp","assets/fondo_mapa_3.webp","assets/fondo_mapa_4.webp","assets/fondo_mapa_5.webp","assets/fondo_mapa_6.webp","assets/icon-180.png","assets/icon-192.png","assets/icon-48.png","assets/icon-512.png","assets/icon.svg","assets/owlby_cheer.webp","assets/owlby_happy.webp","assets/owlby_sleep.webp","assets/owlby_think.webp","assets/owlby_trophy.webp","assets/owlby_wow.webp","assets/tarjeta_cripto.webp","assets/tarjeta_sopa.webp","assets/tarjeta_sudoku.webp","audio/achievement.mp3","audio/chest.mp3","audio/coin.mp3","audio/found.mp3","audio/levelup.mp3","audio/place.mp3","audio/pop.mp3","audio/tap.mp3","audio/unit.mp3","audio/whoosh.mp3","audio/win.mp3","audio/wrong.mp3","css/app.css","css/games/cr.css","css/games/su.css","css/games/ws.css","data/quotes_en.json","data/quotes_es.json","data/wordpacks_en.json","data/wordpacks_es.json","fonts/Fredoka.ttf","fonts/Nunito.ttf","fonts/OFL-Fredoka.txt","fonts/OFL-Nunito.txt","fonts/OFL-Playfair.txt","fonts/Playfair.ttf","js/app.js","js/core/audio.js","js/core/bg.js","js/core/fx.js","js/core/icons.js","js/core/levels.js","js/core/progress.js","js/core/store.js","js/core/ui.js","js/engines/cryptogram.js","js/engines/rng.js","js/engines/sudoku.js","js/engines/wordsearch.js","js/games/cr.js","js/games/su.js","js/games/ws.js","js/screens/main.js","js/screens/play.js","js/screens/select.js","manifest.webmanifest","index.html"];
const PREFIX = 'owlby-', SHELL = PREFIX + 'shell-' + VERSION, RUNTIME = PREFIX + 'runtime';

self.addEventListener('install', (e) => {
  // precarga de la app completa (menos la música, que se guarda cuando suena); si algo falla, no se instala a medias
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  // borra solo cachés antiguas propias (también la 'owlby-v1' de la primera versión)
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== SHELL && k !== RUNTIME).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const offlinePage = () => new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body style="font-family:sans-serif;background:#14213D;color:#fff;text-align:center;padding:40px"><h1>🦉</h1><p>No connection. Open the app again when you are online.</p><p>Sin conexión. Vuelve a abrir la app cuando tengas internet.</p>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
const putIfOk = (cacheName, req, res) => { if (res && res.ok && res.status === 200 && res.type === 'basic') { const cp = res.clone(); return caches.open(cacheName).then(c => c.put(req, cp)).then(() => res, () => res); } return res; };

self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (req.headers.has('range')) return; // audio por partes: lo gestiona el navegador
  // páginas: red primero, si no hay conexión la app guardada
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(r => r.ok ? r : caches.match('index.html').then(c => c || r)).catch(() => caches.match('index.html').then(c => c || offlinePage())));
    return;
  }
  // datos: red primero (por si cambian) con copia guardada de respaldo
  if (url.pathname.includes('/data/')) {
    e.respondWith(fetch(req).then(r => r.ok ? putIfOk(SHELL, req, r) : caches.match(req).then(c => c || r)).catch(() => caches.match(req).then(c => c || Response.error())));
    return;
  }
  // resto (código, estilos, arte, sonidos): caché primero; lo que no esté, de la red y se guarda si llegó bien
  e.respondWith(caches.match(req).then(c => c || fetch(req).then(r => (e.waitUntil(putIfOk(RUNTIME, req, r.clone()).catch(() => {})), r))).catch(() => caches.match(req).then(c => c || Response.error())));
});
