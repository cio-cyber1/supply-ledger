/* ===== Servis iscisi =====
   Tek isi var: uygulamanin kendisini (HTML, CSS, JS, ikon) cihazda tutmak.
   Boylece internet olmasa da uygulama aciliyor; veriler zaten IndexedDB'de
   ve senkron kuyrugu baglanti gelince kendiliginden bosaliyor.

   Veri istekleri (Supabase) ASLA onbellege alinmaz — eski veri gostermek,
   veri gostermemekten daha tehlikelidir.                                    */

const SURUM = 'kot-takip-v2';
const KABUK = [
  './',
  './index.html',
  './css/styles.css',
  './uygulama.webmanifest',
  './ikon/ikon-192.png',
  './ikon/ikon-512.png',
  './js/app.js',
  './js/store.js',
  './js/depo.js',
  './js/util.js',
  './js/charts.js',
  './js/demo.js',
  './js/islemler.js',
  './js/bulut.js',
  './js/bulut-ayar.js',
  './js/oturum.js',
  './js/senkron.js',
  './js/aktarma.js',
  './js/gorsel.js',
  './js/views/panel.js',
  './js/views/uretim.js',
  './js/views/stok.js',
  './js/views/satis.js',
  './js/views/cari.js',
  './js/views/cek.js',
  './js/views/kasa.js',
  './js/views/ayarlar.js'
];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(SURUM);
    // Tek tek ekliyoruz: bir dosya bulunamazsa tum kurulum cokmesin
    await Promise.all(KABUK.map(y => c.add(y).catch(err => console.warn('SW: alınamadı', y, err))));
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const adlar = await caches.keys();
    await Promise.all(adlar.filter(a => a !== SURUM).map(a => caches.delete(a)));
    await self.clients.claim();
  })());
});

/** Yeni surum hazir oldugunda sayfa "hemen gec" diyebilir */
self.addEventListener('message', e => {
  if (e.data === 'HEMEN_GEC') self.skipWaiting();
});

self.addEventListener('fetch', e => {
  const istek = e.request;
  if (istek.method !== 'GET') return;

  const url = new URL(istek.url);
  // Baska bir sunucuya giden her sey (Supabase dahil) dogrudan aga gider
  if (url.origin !== self.location.origin) return;

  e.respondWith((async () => {
    const c = await caches.open(SURUM);
    const kayitli = await c.match(istek, { ignoreSearch: true });

    // Once onbellek: uygulama aninda acilir. Arka planda yenisini indirip
    // saklariz; guncelleme bir sonraki acilista devreye girer.
    const agdan = fetch(istek).then(cevap => {
      if (cevap && cevap.ok && cevap.type === 'basic') c.put(istek, cevap.clone());
      return cevap;
    }).catch(() => null);

    if (kayitli) return kayitli;
    const cevap = await agdan;
    if (cevap) return cevap;

    // Ne onbellekte var ne de aga ulasilabiliyor
    if (istek.mode === 'navigate') {
      const kabuk = await c.match('./index.html');
      if (kabuk) return kabuk;
    }
    return new Response('Çevrimdışısınız ve bu dosya cihazda yok.', {
      status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  })());
});
