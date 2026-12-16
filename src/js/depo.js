/* ===== Depolama katmani =====
   Uygulamanin dis dunyayla (dosya sistemi, indirme, yazdirma) tek temas noktasi.
   Iki arkasi vardir:
     - masaustu : Electron; preload'daki window.api uzerinden tek JSON dosyasi
     - tarayici : IndexedDB; her tablo ayri depoda, yalnizca degisen satir yazilir
   Uygulama kodu hangisinde oldugunu bilmez; sadece bu modulu cagirir.          */

const elektron = typeof window !== 'undefined' && !!window.api;

/** 'masaustu' | 'tarayici' */
export const ORTAM = elektron ? 'masaustu' : 'tarayici';
export const ORTAM_ADI = elektron ? 'Masaüstü uygulaması' : 'Tarayıcı';

/** Satir bazli tutulan tablolar */
export const TABLOLAR = ['partiler', 'hareketler', 'musteriler', 'tahsilatlar', 'cekler', 'kasa'];

/** Tablo olmayan, tek parca saklanan alanlar */
export const TEKIL_ALANLAR = ['ayarlar', 'silinenler', 'kirli', 'senkron', 'version'];

/** Bu ortamda hangi ozellikler var? Arayuz buna gore dugme gizler. */
export const yetenek = {
  klasorAc: elektron,      // veri klasorunu dosya gezgininde acabilir mi
  otoYedek: elektron,      // gunluk otomatik yedek tutuluyor mu
  sessizYazdir: elektron,
  satirBazliYazma: !elektron  // yalnizca degisen satiri yazabiliyor mu
};

/* ================= Tarayici tarafi: IndexedDB ================= */

const IDB_AD = 'kot-takip';
const IDB_SURUM = 2;
const TEKIL = 'tekil';     // ayarlar, silinenler gibi tek parca kayitlar
const ESKI = 'veri';       // surum 1'deki tek-belge deposu ('ana' anahtari)
let _db = null;

function db() {
  if (_db) return _db;
  _db = new Promise((coz, hata) => {
    const istek = indexedDB.open(IDB_AD, IDB_SURUM);
    istek.onupgradeneeded = () => {
      const d = istek.result;
      if (!d.objectStoreNames.contains(ESKI)) d.createObjectStore(ESKI);
      if (!d.objectStoreNames.contains(TEKIL)) d.createObjectStore(TEKIL);
      for (const t of TABLOLAR) {
        if (!d.objectStoreNames.contains(t)) d.createObjectStore(t, { keyPath: 'id' });
      }
    };
    istek.onsuccess = () => coz(istek.result);
    istek.onerror = () => hata(istek.error || new Error('IndexedDB açılamadı'));
  });
  return _db;
}

/** Bir islemi (transaction) calistirir, bitince coz */
function islem(depolar, kip, govde) {
  return db().then(d => new Promise((coz, hata) => {
    const t = d.transaction(depolar, kip);
    let sonuc;
    t.oncomplete = () => coz(sonuc);
    t.onerror = () => hata(t.error);
    t.onabort = () => hata(t.error || new Error('İşlem iptal edildi'));
    sonuc = govde(ad => t.objectStore(ad), t);
  }));
}

/** Tum tablolari okuyup tek bir belge halinde birlestirir */
async function tarayiciOku() {
  const belge = {};
  let eskiBelge = null;

  await islem([...TABLOLAR, TEKIL, ESKI], 'readonly', al => {
    for (const t of TABLOLAR) {
      const r = al(t).getAll();
      r.onsuccess = () => { belge[t] = r.result || []; };
    }
    for (const alan of TEKIL_ALANLAR) {
      const r = al(TEKIL).get(alan);
      r.onsuccess = () => { if (r.result !== undefined) belge[alan] = r.result; };
    }
    const e = al(ESKI).get('ana');
    e.onsuccess = () => { eskiBelge = e.result || null; };
  });

  const bos = TABLOLAR.every(t => !(belge[t] || []).length) && !belge.ayarlar;

  // Surum 1'den (tek belge) gecis: bir kereye mahsus tablolara dagit
  if (bos && eskiBelge) {
    await tarayiciTamYaz(eskiBelge);
    await islem([ESKI], 'readwrite', al => al(ESKI).delete('ana'));
    return eskiBelge;
  }
  return bos ? null : belge;
}

/** Butun belgeyi bastan yazar (demo yukleme, yedekten donme, ilk gecis) */
async function tarayiciTamYaz(veri) {
  await islem([...TABLOLAR, TEKIL], 'readwrite', al => {
    for (const t of TABLOLAR) {
      const d = al(t);
      d.clear();
      for (const k of veri[t] || []) if (k && k.id) d.put(k);
    }
    for (const alan of TEKIL_ALANLAR) {
      if (veri[alan] !== undefined) al(TEKIL).put(veri[alan], alan);
    }
  });
  return true;
}

/** Yalnizca degisen satirlari yazar */
async function tarayiciKismiYaz(islemler, veri) {
  const dokunulan = [...new Set(islemler.map(i => i.tablo))].filter(t => TABLOLAR.includes(t));
  await islem([...dokunulan, TEKIL], 'readwrite', al => {
    for (const i of islemler) {
      if (!TABLOLAR.includes(i.tablo)) continue;
      if (i.tip === 'sil') al(i.tablo).delete(i.id);
      else if (i.kayit && i.kayit.id) al(i.tablo).put(i.kayit);
    }
    // Kucuk olduklari icin her seferinde tam yaziliyorlar
    for (const alan of TEKIL_ALANLAR) {
      if (veri[alan] !== undefined) al(TEKIL).put(veri[alan], alan);
    }
  });
  return true;
}

/* ---- Tarayicida dosya kaydetme / acma ---- */

/** Once gercek "Farklı Kaydet" penceresini dener, olmazsa indirmeye duser */
async function tarayiciKaydet(ad, icerik, tur, tanim, uzanti) {
  const blob = new Blob([icerik], { type: tur });

  if (window.showSaveFilePicker) {
    try {
      const tutamac = await window.showSaveFilePicker({
        suggestedName: ad,
        types: [{ description: tanim, accept: { [tur]: ['.' + uzanti] } }]
      });
      const yazici = await tutamac.createWritable();
      await yazici.write(blob);
      await yazici.close();
      return { ok: true, yol: tutamac.name };
    } catch (e) {
      if (e && e.name === 'AbortError') return { ok: false };
      // Izin verilmediyse asagidaki klasik indirmeye dusuyoruz
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = ad;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return { ok: true, yol: ad, indirildi: true };
}

/** Dosya secme penceresi acar, metni dondurur (iptal -> null) */
function tarayiciAc(kabul) {
  return new Promise(coz => {
    let bitti = false;
    const bit = v => { if (!bitti) { bitti = true; coz(v); } };
    const g = document.createElement('input');
    g.type = 'file';
    g.accept = kabul;
    g.style.display = 'none';
    document.body.appendChild(g);
    g.onchange = async () => {
      const d = g.files && g.files[0];
      g.remove();
      if (!d) return bit(null);
      try { bit({ ad: d.name, metin: await d.text() }); }
      catch (e) { bit(null); }
    };
    window.addEventListener('focus', () => setTimeout(() => {
      if (document.body.contains(g) && !(g.files || []).length) { g.remove(); bit(null); }
    }, 500), { once: true });
    g.click();
  });
}

/* ================= Ortak arayuz ================= */

/** Kayitli veriyi dondurur. Hic kayit yoksa null. */
export async function oku() {
  if (elektron) return window.api.oku();
  try {
    return await tarayiciOku();
  } catch (e) {
    console.error('Veri okunamadı:', e);
    return null;
  }
}

/**
 * Veriyi kalici olarak yazar.
 *  veri     : bellekteki tam belge (masaustu bunu oldugu gibi dosyaya yazar)
 *  islemler : [{tablo, tip:'yaz'|'sil', kayit?, id?}] — yalnizca degisenler.
 *             null verilirse tam yazma yapilir.
 * Tarayicida islemler varsa sadece o satirlara dokunulur; masaustunde
 * dosya zaten tek parca oldugu icin her hâlükârda tamami yazilir.
 */
export async function yaz(veri, islemler = null) {
  if (elektron) return window.api.yaz(veri);
  try {
    if (islemler && islemler.length) return await tarayiciKismiYaz(islemler, veri);
    // Satir degismemis olabilir ama tekil alanlar (kuyruk, imlec) degismis olabilir
    if (islemler && !islemler.length) return await tarayiciKismiYaz([], veri);
    return await tarayiciTamYaz(veri);
  } catch (e) {
    console.error('Veri yazılamadı:', e);
    return false;
  }
}

/** Verinin nerede durdugunu anlatan, kullaniciya gosterilebilir metin */
export async function veriYolu() {
  if (elektron) return window.api.veriYolu();
  return 'Tarayıcı deposu (bu cihaz) · ' + (location.host || 'yerel');
}

/** Veri klasorunu acar. Tarayicida desteklenmez. */
export async function klasorAc() {
  if (elektron) return window.api.klasorAc();
  return null;
}

/** Tum veriyi JSON dosyasi olarak disari verir. */
export async function disaAktar(veri) {
  if (elektron) return window.api.disaAktar(veri);
  const g = new Date();
  const ad = 'kot-takip-yedek-' + g.getFullYear() + '-' +
    String(g.getMonth() + 1).padStart(2, '0') + '-' + String(g.getDate()).padStart(2, '0') + '.json';
  return tarayiciKaydet(ad, JSON.stringify(veri, null, 2), 'application/json', 'JSON Yedek', 'json');
}

/** Yedek dosyasi sectirir ve icindekini dogrulayip dondurur. */
export async function iceAktar() {
  if (elektron) return window.api.iceAktar();
  const d = await tarayiciAc('.json,application/json');
  if (!d) return { ok: false };
  try {
    const obj = JSON.parse(d.metin);
    if (!obj || typeof obj !== 'object' || !Array.isArray(obj.partiler)) {
      return { ok: false, hata: 'Dosya geçerli bir yedek değil.' };
    }
    return { ok: true, veri: obj };
  } catch (err) {
    return { ok: false, hata: 'Dosya okunamadı: ' + err.message };
  }
}

/** CSV metnini dosyaya yazar (Excel icin BOM eklenir). */
export async function csvKaydet(ad, icerik) {
  if (elektron) return window.api.csvKaydet(ad, icerik);
  return tarayiciKaydet(ad, '﻿' + icerik, 'text/csv', 'CSV', 'csv');
}

/** Yazdirma penceresini acar. */
export async function yazdir() {
  if (elektron) return window.api.yazdir();
  window.print();
}
