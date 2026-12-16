/* ===== Yardimci fonksiyonlar ===== */

export const nfPara = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const nfSayi = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });

let _simge = '₺';
export function paraSimgesiAyarla(s) { _simge = s || '₺'; }
export function paraSimgesi() { return _simge; }

/** 1234.5 -> "1.234,50 ₺" */
export function TL(n, simgeGoster = true) {
  const v = Number(n) || 0;
  return nfPara.format(v) + (simgeGoster ? ' ' + _simge : '');
}
/** Kisa para: 1.250.000 -> "1,25 Mn ₺" (grafik eksenleri icin) */
export function TLkisa(n) {
  const v = Number(n) || 0; const m = Math.abs(v);
  if (m >= 1e9) return nfSayi.format(v / 1e9) + ' Mr';
  if (m >= 1e6) return nfSayi.format(Math.round(v / 1e5) / 10) + ' Mn';
  if (m >= 1e3) return nfSayi.format(Math.round(v / 100) / 10) + ' B';
  return nfSayi.format(v);
}
export function N(n) { return nfSayi.format(Number(n) || 0); }

/* ---- Tarih ---- */
export function bugunISO() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
export function trTarih(iso) {
  if (!iso) return '-';
  const p = String(iso).slice(0, 10).split('-');
  if (p.length !== 3) return iso;
  return p[2] + '.' + p[1] + '.' + p[0];
}
export function trTarihSaat(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (isNaN(d)) return trTarih(iso);
  return trTarih(iso) + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}
/** Iki ISO tarih arasindaki tam gun farki (b - a) */
export function gunFarki(a, b) {
  const d1 = new Date(String(a).slice(0, 10) + 'T00:00:00');
  const d2 = new Date(String(b).slice(0, 10) + 'T00:00:00');
  return Math.round((d2 - d1) / 86400000);
}
export function gunEkle(iso, gun) {
  const d = new Date(String(iso).slice(0, 10) + 'T00:00:00');
  d.setDate(d.getDate() + gun);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
export const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const AYLAR_KISA = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
export function ayEtiket(ym) { // "2026-03" -> "Mar 26"
  const [y, m] = ym.split('-');
  return AYLAR_KISA[Number(m) - 1] + ' ' + y.slice(2);
}

/* ---- Metin ---- */
export function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
/** Turkce duyarli arama normalizasyonu */
export function nrm(s) {
  return String(s == null ? '' : s).toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g')
    .replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').trim();
}
export function yeniId(on = 'x') {
  return on + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
export function sayi(v, vars = 0) {
  const n = parseFloat(String(v).replace(',', '.'));
  return isNaN(n) ? vars : n;
}
export function tam(v, vars = 0) {
  const n = parseInt(String(v).replace(/[^\d-]/g, ''), 10);
  return isNaN(n) ? vars : n;
}

/* ---- Turkce ek uyumu: 8'li, 9'lu, 3'lü, 6'lı ... ---- */
const EK_BIRLER = ['', 'li', 'li', 'lü', 'lü', 'li', 'lı', 'li', 'li', 'lu'];   // bir iki üç dört beş altı yedi sekiz dokuz
const EK_ONLAR = ['', 'lu', 'li', 'lu', 'lı', 'li', 'lı', 'li', 'li', 'lı'];    // on yirmi otuz kırk elli altmış yetmiş seksen doksan
/** Sayiya "-li / -lı / -lu / -lü" ekini okunuşuna göre secer */
export function ekLi(n) {
  const s = Math.abs(Math.floor(Number(n) || 0));
  if (s === 0) return 'lı';                       // sıfır
  const bir = s % 10, on = Math.floor(s / 10) % 10, yuz = Math.floor(s / 100) % 10;
  if (bir) return EK_BIRLER[bir];
  if (on) return EK_ONLAR[on];
  if (yuz) return 'lü';                           // yüz
  return 'li';                                    // bin, milyon...
}
/** "8’li" / "9’lu" seklinde paket boyu yazisi */
export function paketYazi(n) { return N(n) + '’' + ekLi(n); }

/* ---- Ekran genisligi ----
   DIKKAT: Bu deger styles.css'teki @media (max-width:900px) ile ayni olmali. */
export const MOBIL_ESIK = 900;
/** Dar ekran (telefon) modunda miyiz? */
export function mobil() { return window.innerWidth <= MOBIL_ESIK; }

/* ---- DOM ---- */
export const $ = (s, k = document) => k.querySelector(s);
export const $$ = (s, k = document) => Array.from(k.querySelectorAll(s));

export function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

/* ---- Toast ---- */
export function toast(mesaj, tip = '', sure = 3000) {
  const ikon = tip === 'ok' ? '✓' : tip === 'bad' ? '✕' : tip === 'warn' ? '⚠' : 'ℹ';
  const t = el(`<div class="toast ${tip}"><span>${ikon}</span><span>${esc(mesaj)}</span></div>`);
  $('#toastlar').appendChild(t);
  setTimeout(() => { t.style.opacity = '0'; t.style.transform = 'translateX(30px)'; t.style.transition = '.2s'; }, sure - 200);
  setTimeout(() => t.remove(), sure);
}

/* ---- Modal ---- */
let modalYigin = [];
export function modalKapat() {
  const k = $('#modal-katman');
  modalYigin.pop();
  if (modalYigin.length === 0) { k.classList.remove('acik'); k.innerHTML = ''; }
  else { k.innerHTML = ''; k.appendChild(modalYigin[modalYigin.length - 1]); }
}
/**
 * modalAc({ baslik, govde, altHtml, genislik, onMount })
 * govde: HTML string. altHtml: butonlar. onMount(modalEl)
 */
export function modalAc({ baslik, govde, altHtml = '', genislik = '', ikon = '', kapatilabilir = true, onMount }) {
  const k = $('#modal-katman');
  const m = el(`
    <div class="modal ${genislik}">
      <div class="modal-bas">
        ${ikon ? `<span style="font-size:20px">${ikon}</span>` : ''}
        <h3>${esc(baslik)}</h3>
        ${kapatilabilir ? '<button class="kapat" data-kapat title="Kapat (Esc)">&times;</button>' : ''}
      </div>
      <div class="modal-gov">${govde}</div>
      ${altHtml ? `<div class="modal-alt">${altHtml}</div>` : ''}
    </div>`);
  modalYigin.push(m);
  k.innerHTML = '';
  k.appendChild(m);
  k.classList.add('acik');
  m.querySelectorAll('[data-kapat]').forEach(b => b.addEventListener('click', modalKapat));
  if (onMount) onMount(m);
  const ilk = m.querySelector('input:not([type=hidden]):not([readonly]),select,textarea');
  if (ilk) setTimeout(() => ilk.focus(), 60);
  return m;
}
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && modalYigin.length) {
    const ust = modalYigin[modalYigin.length - 1];
    if (ust.querySelector('[data-kapat]')) modalKapat();
  }
});
document.addEventListener('click', e => {
  const k = $('#modal-katman');
  if (e.target === k && modalYigin.length) {
    const ust = modalYigin[modalYigin.length - 1];
    if (ust.querySelector('[data-kapat]')) modalKapat();
  }
});

/** Onay penceresi */
export function onay(mesaj, { baslik = 'Emin misiniz?', onayYazi = 'Evet, devam et', tehlike = true, aciklama = '' } = {}) {
  return new Promise(res => {
    modalAc({
      baslik, ikon: tehlike ? '⚠️' : '❓', genislik: 'dar',
      govde: `<div style="font-size:14.8px;line-height:1.6">${esc(mesaj)}</div>
              ${aciklama ? `<div class="kucuk silik" style="margin-top:8px">${esc(aciklama)}</div>` : ''}`,
      altHtml: `<button class="btn" data-hayir>Vazgeç</button>
                <button class="btn ${tehlike ? 'btn-teh' : 'btn-ana'}" data-evet>${esc(onayYazi)}</button>`,
      onMount(m) {
        m.querySelector('[data-hayir]').onclick = () => { modalKapat(); res(false); };
        m.querySelector('[data-evet]').onclick = () => { modalKapat(); res(true); };
      }
    });
  });
}

/* ---- Secim kutulari (radyo yerine) ---- */
export function secimKur(kap, ad, deger, onDegisim) {
  const uygula = v => {
    kap.querySelectorAll(`[data-secim="${ad}"]`).forEach(s => s.classList.toggle('secili', s.dataset.deger === v));
  };
  kap.querySelectorAll(`[data-secim="${ad}"]`).forEach(s => {
    s.addEventListener('click', () => { uygula(s.dataset.deger); if (onDegisim) onDegisim(s.dataset.deger); });
  });
  uygula(deger);
  return () => (kap.querySelector(`[data-secim="${ad}"].secili`) || {}).dataset?.deger;
}

/* ---- CSV ---- */
export function csvYap(basliklar, satirlar) {
  const kacis = v => {
    const s = String(v == null ? '' : v);
    return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  return [basliklar.map(kacis).join(';')]
    .concat(satirlar.map(r => r.map(kacis).join(';')))
    .join('\r\n');
}

/* ---- Tablolari dar ekranda karta cevirmeye hazirlama ----
   Her <td>'ye basligindaki metni data-etiket olarak yazar; boylece CSS
   dar ekranda satirlari "ETIKET  deger" seklinde karta donusturebilir.
   <th> uzerindeki mob-* siniflari ayni sutunun hucrelerine kopyalanir:
     mob-bas    -> kartin baslik satiri (etiket gosterilmez)
     mob-gizle  -> dar ekranda gizlenir
     mob-eylem  -> kartin altindaki dugme satiri
     mob-tam    -> etiketsiz, tam genislik
   <th data-kisa="..."> ile karta yazilacak etiket kisaltilabilir.          */
export function tabloMobilHazirla(kap) {
  if (!kap) return;
  kap.querySelectorAll('table.tbl').forEach(t => {
    const basliklar = Array.from(t.querySelectorAll('thead th'));
    if (!basliklar.length) return;
    const bilgi = basliklar.map(th => ({
      etiket: (th.dataset.kisa != null ? th.dataset.kisa : th.textContent || '').trim(),
      siniflar: Array.from(th.classList).filter(c => c.indexOf('mob-') === 0)
    }));
    t.querySelectorAll('tbody tr').forEach(tr => {
      const hucreler = Array.from(tr.children);
      // Birlestirilmis hucreli satirlarda sutun eslesmesi bozulur, dokunma
      if (hucreler.some(td => (Number(td.getAttribute('colspan')) || 1) > 1)) return;
      hucreler.forEach((td, i) => {
        const b = bilgi[i];
        if (!b) return;
        if (b.etiket) td.setAttribute('data-etiket', b.etiket);
        b.siniflar.forEach(c => td.classList.add(c));
      });
    });
  });
}

/* ---- Bos durum ---- */
export function bosDurum(ikon, baslik, aciklama = '', btn = '') {
  return `<div class="bos-durum"><span class="bd-ikon">${ikon}</span><b>${esc(baslik)}</b>
    ${aciklama ? `<div class="kucuk">${esc(aciklama)}</div>` : ''}
    ${btn ? `<div style="margin-top:14px">${btn}</div>` : ''}</div>`;
}

/* ---- Gorsel (urun fotografi) ---- */
/** Secilen dosyayi kucultup sikistirilmis JPEG data-URL olarak dondurur */
export function gorselKucult(dosya, { maks = 900, kalite = 0.72 } = {}) {
  return new Promise((coz, hata) => {
    if (!dosya || !/^image\//.test(dosya.type || '')) return hata(new Error('Bu bir resim dosyası değil.'));
    const fr = new FileReader();
    fr.onerror = () => hata(new Error('Dosya okunamadı.'));
    fr.onload = () => {
      const im = new Image();
      im.onerror = () => hata(new Error('Resim açılamadı ya da bozuk.'));
      im.onload = () => {
        let g = im.naturalWidth || im.width, y = im.naturalHeight || im.height;
        if (!g || !y) return hata(new Error('Resim boyutu okunamadı.'));
        const o = Math.min(1, maks / Math.max(g, y));
        g = Math.max(1, Math.round(g * o)); y = Math.max(1, Math.round(y * o));
        const c = document.createElement('canvas');
        c.width = g; c.height = y;
        const x = c.getContext('2d');
        x.fillStyle = '#ffffff'; x.fillRect(0, 0, g, y);
        x.drawImage(im, 0, 0, g, y);
        coz(c.toDataURL('image/jpeg', kalite));
      };
      im.src = fr.result;
    };
    fr.readAsDataURL(dosya);
  });
}

/* Gorseller iki boyda tutulur:
     kucuk : listelerde gorunen, kayidin icinde tasinan minik hal (~12 KB)
     tam   : buyutunce gorunen hal; bulut baglandiginda dosya deposuna tasinir
   Sebep: liste ekranlari 20-30 fotograf gosteriyor. Tek boy kullanilirsa
   ucretsiz katmanin aylik trafik siniri hizla dolar.                        */
export const GORSEL_KUCUK = { maks: 240, kalite: 0.62 };
export const GORSEL_TAM = { maks: 1000, kalite: 0.75 };

/** Bir dosyadan hem kucuk hem tam boyu uretir */
export async function gorselIkiBoy(dosya) {
  const [kucuk, tam] = await Promise.all([
    gorselKucult(dosya, GORSEL_KUCUK),
    gorselKucult(dosya, GORSEL_TAM)
  ]);
  return { kucuk, tam };
}

/** data-URL'i Blob'a cevirir (dosya deposuna yuklemek icin) */
export function dataUrlBlob(dataUrl) {
  const [bas, govde] = String(dataUrl || '').split(',');
  if (!govde) return null;
  const tur = (/data:([^;]+)/.exec(bas) || [])[1] || 'image/jpeg';
  const ikili = atob(govde);
  const dizi = new Uint8Array(ikili.length);
  for (let i = 0; i < ikili.length; i++) dizi[i] = ikili.charCodeAt(i);
  return new Blob([dizi], { type: tur });
}

/** data-URL'in yaklasik bayt boyutu */
export function dataUrlBoyut(dataUrl) {
  const g = String(dataUrl || '').split(',')[1] || '';
  return Math.round(g.length * 0.75);
}

/** Dosya secme penceresi acar; kucultulmus data-URL dondurur (iptal edilirse null) */
export function gorselSecDialog() {
  return new Promise(coz => {
    let bitti = false;
    const bit = v => { if (!bitti) { bitti = true; coz(v); } };
    const g = document.createElement('input');
    g.type = 'file'; g.accept = 'image/*'; g.style.display = 'none';
    document.body.appendChild(g);
    g.onchange = async () => {
      const d = g.files && g.files[0];
      g.remove();
      if (!d) return bit(null);
      try { bit(await gorselIkiBoy(d)); }
      catch (e) { toast(e.message, 'bad'); bit(null); }
    };
    // Pencere iptal edilirse (onchange hic tetiklenmez) temizle
    window.addEventListener('focus', () => setTimeout(() => {
      if (document.body.contains(g) && !(g.files || []).length) { g.remove(); bit(null); }
    }, 500), { once: true });
    g.click();
  });
}

/** Tabloda / listede kullanilan kucuk gorsel kutucugu */
export function gorselKutucuk(src, boyut = 38, tiklanir = false) {
  const st = `width:${boyut}px;height:${boyut}px`;
  return src
    ? `<img class="tn${tiklanir ? ' tikla' : ''}" src="${src}" alt="" style="${st}" loading="lazy">`
    : `<span class="tn tn-bos" style="${st}">👖</span>`;
}

/** Gorseli buyuk halde ayri pencerede gosterir */
export function gorselBuyut(src, baslik = 'Ürün Görseli') {
  if (!src) return;
  modalAc({
    baslik, ikon: '🖼️', genislik: 'genis',
    govde: `<div style="text-align:center;background:#0f2544;border-radius:10px;padding:10px">
      <img src="${src}" alt="" style="max-width:100%;max-height:64vh;border-radius:6px;display:block;margin:0 auto"></div>`
  });
}

/**
 * Form icinde gorsel secme alani kurar.
 * kap: kapsayici element. baslangic: mevcut data-URL. Geri donen fn() guncel degeri verir.
 */
export function gorselAlaniKur(kap, baslangic = {}) {
  // baslangic: { kucuk, tam } — eski kayitlarda yalnizca tek boy olabilir
  let kucuk = (baslangic && baslangic.kucuk) || '';
  let tam = (baslangic && baslangic.tam) || '';
  let degisti = false;

  const yenile = () => {
    const onizleme = tam || kucuk;
    kap.innerHTML = onizleme
      ? `<div class="gorsel-kutu dolu"><img src="${onizleme}" alt="">
           <button type="button" class="gorsel-sil" data-gsil title="Görseli kaldır">&times;</button>
           <button type="button" class="gorsel-degis" data-gsec>Değiştir</button>
         </div>`
      : `<button type="button" class="gorsel-kutu bos" data-gsec>
           <span class="gk-ikon">🖼️</span><b>Görsel Ekle</b>
           <span class="kucuk">tıklayın veya sürükleyin</span>
         </button>`;
    kap.querySelectorAll('[data-gsec]').forEach(b => b.onclick = async e => {
      e.preventDefault();
      const y = await gorselSecDialog();
      if (y) { kucuk = y.kucuk; tam = y.tam; degisti = true; yenile(); }
    });
    const sil = kap.querySelector('[data-gsil]');
    if (sil) sil.onclick = e => {
      e.preventDefault(); e.stopPropagation();
      kucuk = ''; tam = ''; degisti = true; yenile();
    };
  };
  const durdur = e => { e.preventDefault(); e.stopPropagation(); };
  kap.addEventListener('dragover', e => { durdur(e); kap.classList.add('surukle'); });
  kap.addEventListener('dragleave', e => { durdur(e); kap.classList.remove('surukle'); });
  kap.addEventListener('drop', async e => {
    durdur(e); kap.classList.remove('surukle');
    const d = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (!d) return;
    try {
      const y = await gorselIkiBoy(d);
      kucuk = y.kucuk; tam = y.tam; degisti = true; yenile();
    } catch (err) { toast(err.message, 'bad'); }
  });
  yenile();
  return () => ({ kucuk, tam, degisti });
}
