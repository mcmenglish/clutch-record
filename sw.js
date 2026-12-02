/* 클러치 실시간 기록: 오프라인 캐시. 한 번 열어 두면 인터넷 없이(비행기 모드) 작동한다.
   v6(2026-12-02): 화면(html)은 '인터넷 먼저'로 바꿈 → 인터넷이 되면 열 때마다 최신 버전, 안 되면(경기장) 저장해 둔 것을 쓴다.
   이전에는 '저장본 먼저'라 새 버전이 늦게 들어왔고, GitHub Pages의 10분 브라우저 캐시 때문에 옛 파일이 저장되기도 했다.
   앱을 고치면 아래 버전을 올리고 index.html의 APPV도 같이 올린다. */
const CACHE = 'clutch-live-v11';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const timeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;   // 온라인 저장(다른 주소) 요청은 건드리지 않는다
  const page = e.request.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html');
  e.respondWith(caches.open(CACHE).then(async c => {
    if (page) {   // 인터넷 먼저(4초 안에 안 오면 저장본)
      try {
        const r = await timeout(fetch(e.request, { cache: 'no-cache' }), 4000);
        if (r && r.ok) { c.put('index.html', r.clone()); c.put('./', r.clone()); return r; }
      } catch (err) {}
      return (await c.match('index.html')) || (await c.match('./')) || new Response('오프라인입니다', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
    const hit = await c.match(e.request, { ignoreSearch: true });
    if (hit) return hit;
    try { const r = await fetch(e.request); if (r && r.ok) c.put(e.request, r.clone()); return r; }
    catch (err) { return new Response('', { status: 504 }); }
  }));
});
