/* ═══ Service worker de Habits ═══
   But : afficher l'app depuis le téléphone, sans attendre le réseau.

   - La page et les fichiers de l'app : version en cache tout de suite,
     mise à jour en arrière-plan. Une nouvelle version apparaît donc au
     lancement SUIVANT celui qui l'a téléchargée.
   - La police : en cache pour de bon (le fichier ne change jamais).
   - La bibliothèque Supabase sur esm.sh : en cache pour de bon (l'URL
     contient son numéro de version).
   - Tout le reste — l'API Supabase, la connexion Google — n'est JAMAIS
     touché : ces requêtes passent directement au réseau, comme avant. */

const CACHE = 'habits-v9';
const PRECACHE = ['/', '/cloud-store.js', '/repas.js', '/outfits.js', '/rappel.js', '/ciqual.js', '/fonts/geist-latin.woff2', '/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Télécharge et range en cache (seulement les réponses valides).
function fetchAndCache(request, key) {
  return fetch(request).then((res) => {
    if (res && res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(key || request, copy));
    }
    return res;
  });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Bibliothèque versionnée : cache d'abord.
  if (url.hostname === 'esm.sh') {
    e.respondWith(caches.match(req).then((m) => m || fetchAndCache(req)));
    return;
  }

  // Tout ce qui n'est pas l'app elle-même (Supabase, Google…) : on ne touche pas.
  if (url.origin !== self.location.origin) return;

  // Ouverture de l'app (y compris le retour de la connexion Google avec ?code=…) :
  // la page en cache tout de suite, la version réseau rangée pour la prochaine fois.
  if (req.mode === 'navigate') {
    const net = fetchAndCache(new Request('/', { cache: 'no-cache' }), '/');
    e.waitUntil(net.catch(() => {}));
    e.respondWith(caches.match('/').then((m) => m || net));
    return;
  }

  // Liste des références : le réseau d'abord (elle change à chaque ajout), le cache hors ligne.
  if (url.pathname === '/outfits/outfits.json') {
    e.respondWith(fetchAndCache(req).catch(() => caches.match(req)));
    return;
  }

  // Police : ne change jamais.
  if (url.pathname.startsWith('/fonts/')) {
    e.respondWith(caches.match(req).then((m) => m || fetchAndCache(req)));
    return;
  }

  // Autres fichiers de l'app : cache tout de suite, mise à jour en fond.
  const net = fetchAndCache(req);
  e.waitUntil(net.catch(() => {}));
  e.respondWith(caches.match(req).then((m) => m || net));
});

/* ─── Rappel de 21h ───
   L'iPhone (iOS 18.4 et plus) affiche la notification et ouvre le lien sans
   passer par ici. Ce code sert aux iPhone plus anciens et aux autres navigateurs. */
self.addEventListener('push', (e) => {
  let n = {};
  try { n = e.data.json().notification || {}; } catch (err) {}
  e.waitUntil(self.registration.showNotification(n.title || 'Tes habitudes du jour', {
    body: n.body || 'Ouvre Habits pour remplir ta journée.',
    icon: '/icon-192.png', lang: 'fr', tag: n.tag || 'rappel-21h',
    data: { url: n.navigate || '/' },
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/', self.location.origin);
  if (url.origin !== self.location.origin) return;
  e.waitUntil((async () => {
    const [app] = await self.clients.matchAll({ type: 'window' });
    if (!app) return self.clients.openWindow(url.href);
    app.postMessage({ rappel: url.searchParams.get('rappel') });
    await app.focus().catch(() => {});
  })());
});
