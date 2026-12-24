// Written by scripts/build_ipad.mjs. The app opens from this cache, so it works without a connection.
const VERSION = 'a848a1099a';
const SHELL = ["./assets/OcscView-C7eij0q4.js","./assets/exam-hsk4-jDPBdl-F.js","./assets/exam-hsk5-CoEx8lRw.js","./assets/index-CQQQSHYO.css","./assets/index-r8twW0vA.js","./assets/ocscData-Dnt3yzWD.js","./assets/ocscGen-Me6JCEjp.js","./assets/ocscLogic-BMl29Zvj.js","./assets/vocab-data-BJ15DnEP.js","./audio/index.json","./bears/bear-celebrate.jpg","./bears/bear-hug.jpg","./bears/bear-study.jpg","./icons/apple-touch-icon.png","./icons/icon-192.png","./icons/icon-512.png","./index.html","./manifest.webmanifest"];
const AUDIO = ["./audio/h4o1.106f2df59b.bin","./audio/h4o2.becec64659.bin","./audio/h4o3.0d2147a666.bin","./audio/h4o4.64eb93456c.bin","./audio/h4o5.07cd019b81.bin","./audio/h4o6.a416580c50.bin","./audio/h5o1.10e5deca63.bin","./audio/h5o2.70a364d439.bin","./audio/h5o3.0a10f76469.bin","./audio/h5o4.b269b27a04.bin","./audio/h5o5.70fd2079fe.bin","./audio/h4b.41869c3a3d.bin","./audio/h5b.935956b5fb.bin","./audio/hsk4-30-set1.30a7152573.bin","./audio/hsk4-30-set2.91bfd17d02.bin","./audio/hsk4-30-set3.8913ebd8b6.bin","./audio/hsk4-30-set4.8360a647d4.bin","./audio/hsk4-30-set5.2996bede5c.bin","./audio/hsk5-30-set1.4037ce5068.bin","./audio/hsk5-30-set2.05421e7ea3.bin","./audio/hsk5-30-set3.1cf4170ef0.bin","./audio/hsk5-30-set4.6156638865.bin","./audio/hsk5-30-set5.09f84d4e4d.bin","./audio/words4.5632810ec2.bin","./audio/examples4.8c7845ecf2.bin","./audio/words5.ffd12eb318.bin","./audio/examples5.a692b477ff.bin","./audio/sentences.24fa823614.bin","./audio/checks.b9a8d819e2.bin","./audio/extra.b85bf088fb.bin"];
const SHELL_CACHE = `shell-${VERSION}`;

/** One file at a time: on a slow connection a broken install carries on where it stopped. */
async function saveShell() {
  const cache = await caches.open(SHELL_CACHE);
  for (const u of SHELL) {
    if (await cache.match(u)) continue;
    // Files in assets/ have their content in the name, so the previous version's copy is the same file.
    const old = u.startsWith('./assets/') && (await caches.match(u));
    const res = old || (await fetch(new Request(u, { cache: 'no-cache' })));
    if (!res.ok) throw new Error(`${u} answered ${res.status}`);
    await cache.put(u, res);
  }
}

self.addEventListener('install', (e) => e.waitUntil(saveShell()));

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      for (const name of await caches.keys()) if (name.startsWith('shell-') && name !== SHELL_CACHE) await caches.delete(name);
      // Recordings have their content in the name, so only the replaced ones go.
      const audio = await caches.open('audio');
      const keep = new Set(AUDIO.map((u) => new URL(u, self.location).href));
      for (const req of await audio.keys()) if (!keep.has(req.url)) await audio.delete(req);
      await self.clients.claim();
    })()
  );
});

// A new version waits until the learner accepts it, so an exam is never reloaded.
self.addEventListener('message', (e) => {
  if (e.data === 'update') self.skipWaiting();
});

async function cacheFirst(name, request) {
  const cache = await caches.open(name);
  const hit = await cache.match(request, { ignoreVary: true });
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) await cache.put(request, res.clone());
  return res;
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) return e.respondWith(cacheFirst('fonts', e.request));
  if (url.origin !== self.location.origin) return;
  if (e.request.mode === 'navigate')
    return e.respondWith(caches.open(SHELL_CACHE).then(async (c) => (await c.match('./index.html')) ?? fetch(e.request)));
  // The page saves the recordings itself (src/utils/clips.ts), so it can show how much has arrived.
  if (url.pathname.endsWith('.bin')) return;
  e.respondWith(caches.open(SHELL_CACHE).then(async (c) => (await c.match(e.request, { ignoreVary: true })) ?? fetch(e.request)));
});
