// Quiet Chart : service worker de l'appli installable.
// Fichiers du site : réseau d'abord (une modification est vue tout de suite), copie locale si le réseau ou le serveur local ne répond pas.
// Bibliothèque de graphiques : copie locale d'abord. Les cours (Binance, Yahoo, Twelve Data) ne passent jamais par ici.
const CACHE = 'quiet-chart-v7';
const SHELL = ['./', 'index.html', 'css/style.css', 'js/i18n.js', 'js/symbols.js', 'js/data.js', 'js/app.js', 'manifest.webmanifest', 'icons/favicon.ico', 'icons/icon-16.png', 'icons/icon-24.png', 'icons/icon-64.png', 'icons/icon-sans-graphe-64.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'relais/relais.js',
  'fonts/inter-latin.woff2', 'fonts/inter-latin-ext.woff2', 'fonts/inter-vietnamese.woff2', 'fonts/inter-greek.woff2', 'fonts/inter-greek-ext.woff2', 'fonts/inter-cyrillic.woff2', 'fonts/inter-cyrillic-ext.woff2'];
const LIBS = ['https://unpkg.com/lightweight-charts@5.0.8/dist/lightweight-charts.standalone.production.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL).then(() => c.addAll(LIBS).catch(() => {}))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // seulement les anciennes copies de Quiet Chart : d'autres outils peuvent partager la même adresse
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('quiet-chart-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (u.origin === location.origin) {
    e.respondWith(fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); } return res; })
      .catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || caches.match('index.html'))));
    return;
  }
  if (u.host === 'unpkg.com') {
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); return res; })));
  }
});
