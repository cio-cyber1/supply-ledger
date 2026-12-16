/* ===== Uygulama iskeleti, menü ve çek hatırlatmaları ===== */
import { $, esc, TL, N, trTarih, trTarihSaat, toast, el, mobil, tabloMobilHazirla } from './util.js';
import * as S from './store.js';

import panel from './views/panel.js';
import uretim from './views/uretim.js';
import stok from './views/stok.js';
import satis from './views/satis.js';
import cari from './views/cari.js';
import cek from './views/cek.js';
import kasa from './views/kasa.js';
import ayarlar from './views/ayarlar.js';
import * as I from './islemler.js';
import * as O from './oturum.js';
import * as SK from './senkron.js';

const SAYFALAR = {
  panel: { v: panel, ad: 'Panel', kisa: 'Panel', ikon: '🏠', grup: 'Genel' },
  uretim: { v: uretim, ad: 'Üretim / Partiler', kisa: 'Üretim', ikon: '✂️', grup: 'Üretim' },
  stok: { v: stok, ad: 'Stok Takibi', kisa: 'Stok', ikon: '📦', grup: 'Üretim' },
  satis: { v: satis, ad: 'Satışlar', kisa: 'Satış', ikon: '💰', grup: 'Ticaret' },
  cari: { v: cari, ad: 'Müşteriler / Cari', kisa: 'Cari', ikon: '👥', grup: 'Ticaret' },
  cek: { v: cek, ad: 'Çek Takibi', kisa: 'Çek', ikon: '🧾', grup: 'Finans' },
  kasa: { v: kasa, ad: 'Kasa · Gelir/Gider', kisa: 'Kasa', ikon: '💵', grup: 'Finans' },
  ayarlar: { v: ayarlar, ad: 'Ayarlar', kisa: 'Ayarlar', ikon: '⚙️', grup: 'Finans' }
};

/** Telefonda alt menude duran 4 hizli sayfa; kalanlar "Menü" sayfasinda */
const ALT_MENU = ['panel', 'uretim', 'stok', 'satis'];

let aktif = 'panel';
const KAPALI_ANAHTAR = 'cek-uyarisi-kapali';
const ACIK_ANAHTAR = 'cek-uyarisi-acik';

/** Sayfalar arasi gecis */
export function git(sayfa, param = null) {
  if (!SAYFALAR[sayfa]) return;
  menuSayfaKapat();
  aktif = sayfa;
  if (SAYFALAR[sayfa].v.acilis) SAYFALAR[sayfa].v.acilis(param);
  ciz();
  $('#icerik').scrollTop = 0;
}

/* ---------- Menü ---------- */
function rozetleriHesapla() {
  return {
    cek: S.cekUyarilari().length,
    cari: S.V.musteriler.filter(m => S.musteriBakiye(m.id).kalan > 0.5).length,
    uretim: S.V.partiler.filter(p => p.durum === 'uretimde').length
  };
}

function menuCiz() {
  const rozetler = rozetleriHesapla();

  const gruplar = {};
  for (const [k, s] of Object.entries(SAYFALAR)) (gruplar[s.grup] = gruplar[s.grup] || []).push([k, s]);

  $('#menu').innerHTML = Object.entries(gruplar).map(([g, liste]) => `
    <div class="menu-baslik">${esc(g)}</div>
    ${liste.map(([k, s]) => `
      <button class="menu-oge ${k === aktif ? 'aktif' : ''}" data-git="${k}">
        <span class="ikon">${s.ikon}</span><span>${esc(s.ad)}</span>
        ${rozetler[k] ? `<span class="rozet" style="${k !== 'cek' ? 'background:#3d5a80' : ''}">${N(rozetler[k])}</span>` : ''}
      </button>`).join('')}`).join('');

  $('#menu').querySelectorAll('[data-git]').forEach(b => b.onclick = () => git(b.dataset.git));
  $('#marka-firma').textContent = S.V.ayarlar.firma || 'Üretim & Finans';
}

/* ---------- Servis iscisi (cevrimdisi acilis + guncelleme) ---------- */
async function servisIscisiKur() {
  // Electron'da dosya sisteminden aciliyoruz; servis iscisi hem gereksiz
  // hem de file: adresinde desteklenmiyor.
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  try {
    const kayit = await navigator.serviceWorker.register('./sw.js', { scope: './' });

    // Yeni surum indirildiginde kullaniciya soruyoruz; sayfayi altindan
    // cekmek yerine kendisi yenilesin.
    kayit.addEventListener('updatefound', () => {
      const yeni = kayit.installing;
      if (!yeni) return;
      yeni.addEventListener('statechange', () => {
        if (yeni.state === 'installed' && navigator.serviceWorker.controller) {
          guncellemeUyarisi(yeni);
        }
      });
    });
  } catch (e) {
    console.warn('Servis işçisi kurulamadı:', e);
  }
}

function guncellemeUyarisi(yeniIsci) {
  const k = el(`<div class="guncelleme-kutu">
      <span>🔄 <b>Yeni sürüm hazır.</b> Yenileyince güncellenecek.</span>
      <button class="btn btn-k btn-ana" data-yenile>Şimdi Yenile</button>
      <button class="btn btn-k" data-sonra>Sonra</button>
    </div>`);
  document.body.appendChild(k);
  k.querySelector('[data-yenile]').onclick = () => {
    yeniIsci.postMessage('HEMEN_GEC');
    setTimeout(() => location.reload(), 300);
  };
  k.querySelector('[data-sonra]').onclick = () => k.remove();
}

/* ---------- Bulut durum rozeti ---------- */
const SENKRON_GORUNUM = {
  kapali:     { ikon: '',   yazi: '',                sinif: '' },
  bekliyor:   { ikon: '☁️', yazi: 'Eşitlendi',        sinif: 'sd-ok' },
  calisiyor:  { ikon: '🔄', yazi: 'Eşitleniyor…',     sinif: 'sd-calisiyor' },
  cevrimdisi: { ikon: '📴', yazi: 'Çevrimdışı',       sinif: 'sd-cevrimdisi' },
  hata:       { ikon: '⚠️', yazi: 'Eşitlenemedi',     sinif: 'sd-hata' }
};

function senkronRozetCiz(d) {
  const kap = $('#senkron-durum');
  if (!kap) return;
  const g = SENKRON_GORUNUM[d.durum] || SENKRON_GORUNUM.kapali;
  if (!g.yazi) { kap.innerHTML = ''; return; }

  const bekleyen = d.bekleyen
    ? `<span class="sd-sayi" title="Gönderilmeyi bekleyen kayıt">${N(d.bekleyen)}</span>` : '';
  const cakisma = d.cakisanlar.length
    ? `<span class="sd-cakisma" title="Bu kayıtları başkası da değiştirdi">⚠ ${N(d.cakisanlar.length)}</span>` : '';

  kap.innerHTML = `<button class="sd ${g.sinif}" id="sd-dugme">
      <span class="sd-ikon">${g.ikon}</span>
      <span class="sd-yazi">${esc(g.yazi)}</span>${bekleyen}${cakisma}
    </button>`;
  kap.querySelector('#sd-dugme').onclick = () => senkronDetayModal(d);
}

function senkronDetayModal(d) {
  const at = O.atolye();
  const zaman = d.sonSenkron ? trTarihSaat(d.sonSenkron) : 'henüz yapılmadı';
  I.senkronBilgiModal({
    durum: d, atolye: at, zaman,
    simdiEsitle: async () => { await SK.senkronEt(); },
    cakismalariTemizle: () => SK.cakismalariTemizle()
  });
}

/* ---------- Telefon: alt menü ve menü sayfası ---------- */
function altMenuCiz() {
  const rozetler = rozetleriHesapla();
  const disarda = Object.keys(SAYFALAR).filter(k => !ALT_MENU.includes(k));
  const disRozet = disarda.reduce((t, k) => t + (rozetler[k] || 0), 0);
  const menudeyiz = !ALT_MENU.includes(aktif);

  $('#alt-menu').innerHTML = ALT_MENU.map(k => {
    const sf = SAYFALAR[k];
    return `<button class="alt-oge ${k === aktif ? 'aktif' : ''}" data-git="${k}">
      <span class="ikon">${sf.ikon}</span><span class="ad">${esc(sf.kisa)}</span>
      ${rozetler[k] ? `<span class="alt-rozet">${N(rozetler[k])}</span>` : ''}
    </button>`;
  }).join('') + `
    <button class="alt-oge ${menudeyiz ? 'aktif' : ''}" data-menu-ac>
      <span class="ikon">☰</span><span class="ad">${menudeyiz ? esc(SAYFALAR[aktif].kisa) : 'Menü'}</span>
      ${disRozet ? `<span class="alt-rozet">${N(disRozet)}</span>` : ''}
    </button>`;

  $('#alt-menu').querySelectorAll('[data-git]').forEach(b => b.onclick = () => git(b.dataset.git));
  $('#alt-menu').querySelector('[data-menu-ac]').onclick = menuSayfaAc;
}

function menuSayfaAc() {
  const rozetler = rozetleriHesapla();
  const gruplar = {};
  for (const [k, sf] of Object.entries(SAYFALAR)) (gruplar[sf.grup] = gruplar[sf.grup] || []).push([k, sf]);

  const kap = $('#menu-sayfa');
  kap.innerHTML = `
    <div class="ms-perde" data-ms-kapat></div>
    <div class="ms-govde" role="dialog" aria-label="Menü">
      <div class="ms-tut"></div>
      <div class="ms-bas">
        <div>
          <div class="ms-ad">${esc(S.V.ayarlar.firma || 'Supply Ledger')}</div>
          <div class="ms-alt">Tüm bölümler</div>
        </div>
        <button class="kapat" data-ms-kapat aria-label="Kapat">&times;</button>
      </div>
      <div class="ms-liste">
        ${Object.entries(gruplar).map(([g, liste]) => `
          <div class="ms-grup">${esc(g)}</div>
          ${liste.map(([k, sf]) => `
            <button class="ms-oge ${k === aktif ? 'aktif' : ''}" data-git="${k}">
              <span class="ikon">${sf.ikon}</span>
              <span class="ad">${esc(sf.ad)}</span>
              ${rozetler[k] ? `<span class="rozet">${N(rozetler[k])}</span>` : ''}
            </button>`).join('')}`).join('')}
      </div>
    </div>`;
  kap.classList.add('acik');
  kap.setAttribute('aria-hidden', 'false');
  kap.querySelectorAll('[data-ms-kapat]').forEach(b => b.onclick = menuSayfaKapat);
  kap.querySelectorAll('[data-git]').forEach(b => b.onclick = () => git(b.dataset.git));
}

function menuSayfaKapat() {
  const kap = $('#menu-sayfa');
  if (!kap || !kap.classList.contains('acik')) return;
  kap.classList.remove('acik');
  kap.setAttribute('aria-hidden', 'true');
  setTimeout(() => { if (!kap.classList.contains('acik')) kap.innerHTML = ''; }, 220);
}

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') menuSayfaKapat();
});

/* Dar ekran <-> geniş ekran geçişinde sayfayı yeniden çiz
   (grafik ölçeği ve tablo düzeni ekran genişliğine bağlı) */
let sonMobil = mobil();
let olcuZaman = null;
window.addEventListener('resize', () => {
  clearTimeout(olcuZaman);
  olcuZaman = setTimeout(() => {
    const m = mobil();
    if (m !== sonMobil) { sonMobil = m; ciz(); }
  }, 150);
});

/* ---------- Çek hatırlatma kutusu ---------- */
function hatirlatmaHtml() {
  if (sessionStorage.getItem(KAPALI_ANAHTAR) === '1') return '';
  const liste = S.cekUyarilari();
  if (!liste.length) return '';
  const acil = liste.some(c => c.kalanGun <= 7);
  const gecmis = liste.filter(c => c.kalanGun < 0).length;
  const alacak = liste.filter(c => c.yon === 'alinan').reduce((s, c) => s + (Number(c.tutar) || 0), 0);
  const borc = liste.filter(c => c.yon === 'verilen').reduce((s, c) => s + (Number(c.tutar) || 0), 0);

  // Telefonda kutu varsayilan olarak kapali gelir; basliga dokununca acilir.
  const acikMi = !mobil() || sessionStorage.getItem(ACIK_ANAHTAR) === '1';

  return `<div class="hat-kutu ${acil ? 'acil' : ''} ${acikMi ? 'acik' : ''}" id="hat-kutu">
    <div class="hat-bas">
      <span style="font-size:19px">${acil ? '🚨' : '🔔'}</span>
      <span>Vadesi Yaklaşan Çekler — ${N(liste.length)} adet${gecmis ? ` (${N(gecmis)} tanesinin vadesi geçti!)` : ''}</span>
      <button class="hat-ac" id="hat-ac" aria-expanded="${acikMi}" title="Ayrıntıları göster/gizle">
        <span class="ok">▾</span></button>
      <button class="hat-kapat" id="hat-kapat" title="Bu oturum için gizle">&times;</button>
    </div>
    <div class="hat-ozet">
      Alacak <b style="color:var(--ok)">${TL(alacak)}</b> · Ödeme <b style="color:var(--bad)">${TL(borc)}</b>
    </div>
    <div class="hat-icerik">
    <div class="hat-liste">
      ${liste.slice(0, 6).map(c => `
        <div class="hat-satir">
          <span class="gun ${c.kalanGun < 0 ? 'gecti' : c.kalanGun <= 7 ? 'acil' : ''}">
            ${c.kalanGun < 0 ? N(-c.kalanGun) + ' gün geçti' : c.kalanGun === 0 ? 'BUGÜN' : N(c.kalanGun) + ' gün kaldı'}
          </span>
          <span>${c.yon === 'alinan' ? '📥 <b>Alacak</b>' : '📤 <b>Ödeme</b>'}</span>
          <span>${esc(c.kisi || '-')}${c.banka ? ` <span class="silik">· ${esc(c.banka)}</span>` : ''}</span>
          <span class="silik kucuk">${trTarih(c.vadeTarihi)}</span>
          <span class="tut" style="color:${c.yon === 'alinan' ? 'var(--ok)' : 'var(--bad)'}">${TL(c.tutar)}</span>
        </div>`).join('')}
      ${liste.length > 6 ? `<div class="kucuk silik" style="padding-left:4px">ve ${N(liste.length - 6)} çek daha...</div>` : ''}
    </div>
    <div class="satir" style="margin-top:11px">
      <button class="btn btn-k" id="hat-git">🧾 Çek Takibine Git</button>
      <span class="kucuk silik" style="margin-left:auto">
        Alacak <b style="color:var(--ok)">${TL(alacak)}</b> · Ödeme <b style="color:var(--bad)">${TL(borc)}</b>
        &nbsp;·&nbsp; Uygulamayı kapatıp açtığınızda bu uyarı tekrar görünür.
      </span>
    </div>
    </div>
  </div>`;
}

/* ---------- Ana çizim ---------- */
function ciz() {
  const s = SAYFALAR[aktif];
  $('#ust-baslik').textContent = s.v.baslik || s.ad;

  const sag = $('#ust-sag');
  sag.innerHTML = s.v.ustHtml ? s.v.ustHtml() : '';
  sag.querySelectorAll('[data-e]').forEach(b => b.onclick = () => {
    const fn = (s.v.ustOlay || {})[b.dataset.e];
    if (fn) fn();
  });

  const icerik = $('#icerik');
  icerik.innerHTML = `<div id="hatirlatma">${hatirlatmaHtml()}</div><div class="sayfa"></div>`;
  const kapat = icerik.querySelector('#hat-kapat');
  if (kapat) kapat.onclick = () => {
    sessionStorage.setItem(KAPALI_ANAHTAR, '1');
    const k = icerik.querySelector('#hat-kutu');
    if (k) { k.style.transition = '.18s'; k.style.opacity = '0'; setTimeout(() => k.remove(), 180); }
  };
  const acBtn = icerik.querySelector('#hat-ac');
  if (acBtn) acBtn.onclick = () => {
    const k = icerik.querySelector('#hat-kutu');
    const acildi = k.classList.toggle('acik');
    acBtn.setAttribute('aria-expanded', String(acildi));
    sessionStorage.setItem(ACIK_ANAHTAR, acildi ? '1' : '0');
  };
  const gitBtn = icerik.querySelector('#hat-git');
  if (gitBtn) gitBtn.onclick = () => git('cek');

  const sayfaEl = icerik.querySelector('.sayfa');
  s.v.ciz(sayfaEl);
  tabloMobilHazirla(sayfaEl);
  menuCiz();
  altMenuCiz();
  senkronRozetCiz(SK.ozet());
}

/* ---------- Kısayollar ---------- */
document.addEventListener('keydown', e => {
  if (!e.ctrlKey) return;
  const k = e.key.toLowerCase();
  if (k === 's') { e.preventDefault(); I.satisModal(); }
  else if (k === 'k') { e.preventDefault(); I.partiModal(); }
});

/* ---------- Başlat ---------- */
(async function baslat() {
  try {
    await S.yukle();
  } catch (err) {
    toast('Veriler yüklenemedi: ' + err.message, 'bad', 8000);
  }
  // Bulut oturumu istege bagli: basarisiz olsa da uygulama yerel veriyle acilir
  try {
    await O.baslat();
  } catch (err) {
    console.warn('Bulut oturumu geri yüklenemedi:', err);
  }
  SK.durumDinle(d => senkronRozetCiz(d));
  SK.baslat();
  servisIscisiKur();

  // Ana ekran kisayollarindan gelen istek (uygulama.webmanifest)
  const kisayol = new URLSearchParams(location.search).get('kisayol');
  if (kisayol && SAYFALAR[kisayol]) git(kisayol);
  S.abone(() => ciz());
  ciz();
})();
