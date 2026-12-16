/* ===== Veri katmani ve is kurallari ===== */
import { yeniId, bugunISO, gunFarki, paraSimgesiAyarla, nrm, ekLi } from './util.js';
import * as depo from './depo.js';

export const KONUMLAR = {
  depo: { ad: 'Depo', ikon: '🏬', renk: '#1e5ba8', sinif: 'bar-depo' },
  magaza: { ad: 'Mağaza', ikon: '🏪', renk: '#7048b6', sinif: 'bar-magaza' },
  eticaret: { ad: 'E-Ticaret', ikon: '🛒', renk: '#0d9aa8', sinif: 'bar-eticaret' }
};
export const ODEME_TIPLERI = {
  nakit: { ad: 'Nakit', ikon: '💵', hesap: 'nakit', pesin: true },
  havale: { ad: 'Havale / EFT', ikon: '🏦', hesap: 'banka', pesin: true },
  vadeli: { ad: 'Vadeli (Açık Hesap)', ikon: '📅', hesap: null, pesin: false },
  cek: { ad: 'Çek', ikon: '🧾', hesap: null, pesin: false }
};
export const GIDER_KATEGORILERI = ['Kumaş', 'Aksesuar / Tela', 'Dikim / Fason', 'Yıkama', 'Kesim', 'İşçilik / Maaş',
  'Kira', 'Elektrik / Su / Doğalgaz', 'Nakliye / Kargo', 'Vergi / SGK', 'Makine / Bakım', 'Diğer Gider'];
export const GELIR_KATEGORILERI = ['Ürün Satışı', 'Fason Gelir', 'Diğer Gelir'];

export const BOS = {
  version: 2,
  ayarlar: { firma: '', paraBirimi: '₺', cekUyariGun: 30 },
  partiler: [], hareketler: [], musteriler: [], tahsilatlar: [], cekler: [], kasa: [],
  /* Silinen kayitlarin izi: bulut senkronunda "bu kayit silindi" bilgisi */
  silinenler: [],
  /* Buluta henuz gonderilmemis kayitlar: [{t: tablo, i: id}]
     Uygulama kapanip acilsa da duruyor; internet gelince gonderilecek. */
  kirli: [],
  /* Senkron durumu: her tablo icin en son alinan sunucu damgasi */
  senkron: { imlecler: {}, sonSenkron: '', ayarImleci: '' }
};

/** Satir bazli tutulan tablolar */
export const TABLOLAR = depo.TABLOLAR;

export let V = JSON.parse(JSON.stringify(BOS));

/* ---- Yukleme / kaydetme ---- */
const dinleyiciler = new Set();
export function abone(fn) { dinleyiciler.add(fn); return () => dinleyiciler.delete(fn); }
export function bildir() { dinleyiciler.forEach(f => f()); }

let kayitZaman = null, kayitBekliyor = false;
export async function yukle() {
  const g = await depo.oku();
  V = Object.assign(JSON.parse(JSON.stringify(BOS)), g);
  for (const k of Object.keys(BOS)) if (Array.isArray(BOS[k]) && !Array.isArray(V[k])) V[k] = [];
  V.ayarlar = Object.assign({}, BOS.ayarlar, V.ayarlar || {});
  V.version = 2;
  if (!Array.isArray(V.kirli)) V.kirli = [];
  if (!V.senkron || typeof V.senkron !== 'object') V.senkron = { imlecler: {}, sonSenkron: '', ayarImleci: '' };
  if (!V.senkron.imlecler) V.senkron.imlecler = {};
  bekleyenIslemler = [];
  tamYazGerekli = false;
  paraSimgesiAyarla(V.ayarlar.paraBirimi);
  return V;
}
export function kaydet({ hemen = false } = {}) {
  kayitBekliyor = true;
  const gonder = async () => {
    kayitBekliyor = false;
    const tam = tamYazGerekli;
    const islemler = bekleyenIslemler;
    tamYazGerekli = false;
    bekleyenIslemler = [];
    await depo.yaz(V, tam ? null : islemler);
  };
  if (hemen) { clearTimeout(kayitZaman); return gonder(); }
  clearTimeout(kayitZaman);
  kayitZaman = setTimeout(gonder, 400);
}
/** Bekleyen kayit varsa hemen yaz (sekme kapanirken / arka plana alinirken) */
function bosalt() { if (kayitBekliyor) { clearTimeout(kayitZaman); kayitBekliyor = false; depo.yaz(V); } }
window.addEventListener('beforeunload', bosalt);
window.addEventListener('pagehide', bosalt);
// Tarayicida sekme kapanisi her zaman beklenmez; gizlenir gizlenmez yaziyoruz.
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') bosalt(); });

/* ================== SATIR ISLEMLERI ==================
   Butun veri degisiklikleri buradan gecer. Her islem:
     - bellekteki V'yi gunceller
     - kaydin guncelleme zamanini damgalar
     - depoya gonderilecek "degisen satir" listesine yazilir
     - kaydetmeyi ve arayuz tazelemeyi tetikler
   Boylece tek bir satir degistiginde tum belge yeniden yazilmaz ve
   bulut senkronu icin gereken "neyin ne zaman degistigi" bilgisi olusur.  */

let bekleyenIslemler = [];   // depoya gidecek satir islemleri
let tamYazGerekli = false;   // demo/yedek gibi toptan degisimlerde true
let topluDerinlik = 0;       // topluIslem() ic ice cagrilabilsin

const damga = () => new Date().toISOString();

/* Buluttan gelen degisiklikler uygulanirken kayitlar "kirli" sayilmamali,
   yoksa aldigimiz seyi geri gondermeye calisiriz. */
let uzaktanUygulaniyor = false;
export function uzaktanKip(acik) { uzaktanUygulaniyor = !!acik; }

/** Kaydi "gonderilmeyi bekliyor" olarak isaretler */
function kirlet(tablo, id) {
  if (uzaktanUygulaniyor) return;
  if (!V.kirli.some(k => k.t === tablo && k.i === id)) V.kirli.push({ t: tablo, i: id });
}

/** Gonderilmis kayitlari kuyruktan cikarir */
export function kirliTemizle(liste) {
  if (!liste || !liste.length) return;
  const kume = new Set(liste.map(k => k.t + '\u0000' + k.i));
  V.kirli = V.kirli.filter(k => !kume.has(k.t + '\u0000' + k.i));
}
export const kirliSayisi = () => (V.kirli || []).length;
export const kirliListe = () => (V.kirli || []).slice();

function degisti() {
  if (topluDerinlik > 0) return;   // toplu islem bitince bir kez tetiklenecek
  kaydet();
  bildir();
}

/**
 * Birden fazla kaydi tek seferde degistirir; tek kaydetme, tek ekran tazeleme.
 * Ornek: satis = musteri + cek + hareket
 */
export function topluIslem(fn) {
  topluDerinlik++;
  try {
    return fn();
  } finally {
    topluDerinlik--;
    if (topluDerinlik === 0) degisti();
  }
}

/** Yeni kayit ekler; id ve zaman damgalarini kendisi koyar. */
export function ekle(tablo, kayit) {
  if (!Array.isArray(V[tablo])) throw new Error('Bilinmeyen tablo: ' + tablo);
  const k = Object.assign({}, kayit);
  if (!k.id) k.id = yeniId(tablo.slice(0, 1));
  const z = damga();
  if (!k.olusturma) k.olusturma = bugunISO();
  k.guncelleme = z;
  V[tablo].push(k);
  bekleyenIslemler.push({ tablo, tip: 'yaz', kayit: k });
  kirlet(tablo, k.id);
  degisti();
  return k;
}

/** Var olan kaydin alanlarini gunceller. */
export function duzenle(tablo, id, degisiklikler) {
  if (!Array.isArray(V[tablo])) throw new Error('Bilinmeyen tablo: ' + tablo);
  const k = V[tablo].find(x => x.id === id);
  if (!k) return null;
  Object.assign(k, degisiklikler);
  k.guncelleme = damga();
  bekleyenIslemler.push({ tablo, tip: 'yaz', kayit: k });
  kirlet(tablo, id);
  degisti();
  return k;
}

/** Kaydi siler ve silindigine dair iz birakir. */
export function sil(tablo, id) {
  if (!Array.isArray(V[tablo])) throw new Error('Bilinmeyen tablo: ' + tablo);
  const i = V[tablo].findIndex(x => x.id === id);
  if (i < 0) return false;
  V[tablo].splice(i, 1);
  if (!uzaktanUygulaniyor) V.silinenler.push({ tablo, id, zaman: damga() });
  bekleyenIslemler.push({ tablo, tip: 'sil', id });
  kirlet(tablo, id);
  degisti();
  return true;
}

/** Kosula uyan kayitlarin hepsini siler; kac tane silindigini dondurur. */
export function silKosullu(tablo, kosul) {
  return topluIslem(() => {
    const hedefler = V[tablo].filter(kosul).map(x => x.id);
    hedefler.forEach(id => sil(tablo, id));
    return hedefler.length;
  });
}

/** Ayarlari gunceller (satir degil, tek parca kayit). */
export function ayarKaydet(degisiklikler) {
  Object.assign(V.ayarlar, degisiklikler);
  if (!uzaktanUygulaniyor) V.ayarlarKirli = true;
  degisti();
  return V.ayarlar;
}
export const ayarlarKirliMi = () => !!V.ayarlarKirli;
export function ayarlarTemizle() { delete V.ayarlarKirli; }

/** Butun veriyi degistirir: demo yukleme, yedekten donme. */
export function hepsiniDegistir(veri) {
  const yeni = Object.assign(JSON.parse(JSON.stringify(BOS)), veri);
  for (const k of Object.keys(BOS)) if (Array.isArray(BOS[k]) && !Array.isArray(yeni[k])) yeni[k] = [];
  yeni.ayarlar = Object.assign({}, BOS.ayarlar, yeni.ayarlar || {});
  yeni.version = 2;
  V = yeni;
  if (!Array.isArray(V.kirli)) V.kirli = [];
  if (!V.senkron) V.senkron = { imlecler: {}, sonSenkron: '', ayarImleci: '' };
  bekleyenIslemler = [];
  tamYazGerekli = true;
  degisti();
  return V;
}

/** Kayitlari temizler, ayarlari korur. */
export function hepsiniTemizle() {
  for (const t of TABLOLAR) V[t] = [];
  V.silinenler = [];
  bekleyenIslemler = [];
  tamYazGerekli = true;
  degisti();
}

/** Yedege yazilacak veri (ic kullanim alanlari cikarilir) */
const YEDEK_DISI = new Set(['kirli', 'senkron', 'ayarlarKirli']);
export function disaAktarilacak() {
  const d = {};
  for (const k of Object.keys(V)) if (k.charAt(0) !== '_' && !YEDEK_DISI.has(k)) d[k] = V[k];
  return d;
}

/**
 * @deprecated Faz 3 oncesinden kalan tam-belge guncellemesi.
 * Yeni kod ekle / duzenle / sil / topluIslem kullanmali.
 * Kaldigi yerde tam yazma yapar, yani satir bazli kazanci iptal eder.
 */
export function guncelle(fn) {
  const r = fn(V);
  tamYazGerekli = true;
  kaydet();
  bildir();
  return r;
}

/* ---- Kayit yardimcilari ---- */
export const parti = id => V.partiler.find(p => p.id === id);
export const musteri = id => V.musteriler.find(m => m.id === id);
export const musteriAd = id => (musteri(id) || {}).ad || 'Bilinmiyor';
export const cek = id => V.cekler.find(c => c.id === id);

export function musteriBulVeyaEkle(ad) {
  const t = String(ad || '').trim();
  if (!t) return null;
  const v = V.musteriler.find(m => nrm(m.ad) === nrm(t));
  if (v) return v.id;
  return ekle('musteriler', { ad: t, telefon: '', adres: '', not: '' }).id;
}

/* ================== PARTI / URETIM ================== */

/** Otomatik seri hesabi: paketlenen adet / paket buyuklugu (asagi yuvarlanir) */
export function otoSeri(gelenAdet, paketAdet) {
  const g = Number(gelenAdet) || 0, p = Number(paketAdet) || 0;
  if (p <= 0) return 0;
  return Math.floor(g / p);
}
export function saglamAdet(p) { return Math.max(0, (Number(p.gelenAdet) || 0) - (Number(p.fireAdet) || 0)); }

/* ---- Seri kompozisyonu (karisik paketleme) ----
   490 adet 8'li paketlenirse 61 seri cikar, 2 adet artar.
   Artan adetler seri disi birakilmaz; 2 seri 9'lu yapilir:
   59 seri x 8 + 2 seri x 9 = 490 adet, toplam 61 seri.                     */

/** Toplam adedi verilen seri sayisina esit dagitir -> [{adet, sayi}] (kucukten buyuge) */
export function seriDagit(toplamAdet, seriSayisi) {
  const t = Math.max(0, Math.floor(Number(toplamAdet) || 0));
  const s = Math.max(0, Math.floor(Number(seriSayisi) || 0));
  if (s <= 0 || t <= 0) return [];
  const taban = Math.floor(t / s), fazla = t % s;
  if (taban < 1) return [{ adet: 1, sayi: t }];   // seri sayisi adetten fazla olamaz
  const c = [];
  if (s - fazla > 0) c.push({ adet: taban, sayi: s - fazla });
  if (fazla > 0) c.push({ adet: taban + 1, sayi: fazla });
  return c;
}

/** Partinin seri kompozisyonu: [{adet, sayi}]. Eski kayitlar tek boyutlu sayilir. */
export function seriKompozisyon(p) {
  if (!p || p.durum !== 'paketlendi') return [];
  const ham = Array.isArray(p.seriler) ? p.seriler : [];
  const c = ham.map(x => ({ adet: Math.floor(Number(x.adet) || 0), sayi: Math.floor(Number(x.sayi) || 0) }))
    .filter(x => x.adet > 0 && x.sayi > 0).sort((a, b) => a.adet - b.adet);
  if (c.length) return c;
  const pa = Number(p.paketAdet) || 0, ss = Number(p.seriSayisi) || 0;
  return pa > 0 && ss > 0 ? [{ adet: pa, sayi: ss }] : [];
}
/** Partide kac ayri seri boyu var (1 = duz paketleme, 2 = karisik) */
export function karisikMi(p) { return seriKompozisyon(p).length > 1; }
/** Serilerin icindeki toplam urun adedi */
export function partiToplamAdet(p) {
  return seriKompozisyon(p).reduce((s, x) => s + x.adet * x.sayi, 0);
}
/** Taban paket boyunun uzerine dagitilmis fazla adet (dolu serilerdeki +1'ler) */
export function fazlaAdet(p) {
  return Math.max(0, partiToplamAdet(p) - (Number(p.seriSayisi) || 0) * (Number(p.paketAdet) || 0));
}
/** Hicbir seriye girmemis, aciktaki adet (yeni kayitlarda 0 olur) */
export function seriDisiAdet(p) {
  if (!p || p.durum !== 'paketlendi') return 0;
  return Math.max(0, saglamAdet(p) - partiToplamAdet(p));
}
/** Ortalama seri buyuklugu */
export function ortalamaSeriAdet(p) {
  const s = Number(p.seriSayisi) || 0;
  return s > 0 ? partiToplamAdet(p) / s : 0;
}
/** "59 x 8'li + 2 x 9'lu" seklinde kompozisyon yazisi */
export function seriYazi(p, { uzun = false } = {}) {
  const c = seriKompozisyon(p);
  if (!c.length) return '-';
  if (c.length === 1) return uzun ? `${c[0].sayi} seri x ${c[0].adet} adet` : `${c[0].adet}'${ekLi(c[0].adet)}`;
  return c.map(x => `${x.sayi} x ${x.adet}'${ekLi(x.adet)}`).join(' + ');
}
/** Fire yalnizca uretimden giris yapilmis (paketlenmis) partiler icin hesaplanir */
export function toplamFire(p) {
  if (p.durum !== 'paketlendi') return 0;
  const kes = Number(p.kesimAdet) || 0, g = Number(p.gelenAdet) || 0;
  return Math.max(0, kes - g) + (Number(p.fireAdet) || 0);
}
export function fireOrani(p) {
  const kes = Number(p.kesimAdet) || 0;
  return kes > 0 ? (toplamFire(p) / kes) * 100 : 0;
}

/** Bir partinin seri bazli konum dagilimi */
export function partiKonum(p) {
  const k = { depo: 0, magaza: 0, eticaret: 0, satilan: 0, zayi: 0 };
  if (p.durum !== 'paketlendi') return k;
  k.depo = Number(p.seriSayisi) || 0;
  for (const h of V.hareketler) {
    if (h.partiId !== p.id) continue;
    const s = Number(h.seri) || 0;
    if (h.tip === 'transfer') { k[h.kaynak] -= s; k[h.hedef] += s; }
    else if (h.tip === 'satis') { k[h.kaynak] -= s; k.satilan += s; }
    else if (h.tip === 'iade') { k[h.hedef] += s; k.satilan -= s; }
    else if (h.tip === 'zayi') { k[h.kaynak] -= s; k.zayi += s; }
  }
  return k;
}
export function partiStokta(p) { const k = partiKonum(p); return k.depo + k.magaza + k.eticaret; }
export function mevcutSeri(p, konum) { return partiKonum(p)[konum] || 0; }

/**
 * Konum bazli TAM urun adedi.
 * Karisik paketlemede fazla adetli (dolu) seriler once depoda sayilir,
 * depo tukendikce sirasiyla magaza / e-ticaret / satilan / zayi'ye gecer.
 * Boylece konumlarin adet toplami her zaman partinin toplam adedine esittir.
 */
export function konumAdet(p) {
  const k = partiKonum(p);
  const pa = Number(p.paketAdet) || 0;
  const a = { depo: 0, magaza: 0, eticaret: 0, satilan: 0, zayi: 0 };
  let fazla = fazlaAdet(p);
  for (const key of ['depo', 'magaza', 'eticaret', 'satilan', 'zayi']) {
    const s = Math.max(0, k[key] || 0);
    const ek = Math.min(fazla, s);
    fazla -= ek;
    a[key] = s * pa + ek;
  }
  return a;
}

/** Tum partilerin toplam konum dagilimi (seri ve adet) */
export function stokOzeti(partiListe = V.partiler) {
  const t = {
    depo: 0, magaza: 0, eticaret: 0, satilan: 0, zayi: 0, seriDisi: 0,
    adet: { depo: 0, magaza: 0, eticaret: 0, satilan: 0, zayi: 0 }
  };
  for (const p of partiListe) {
    if (p.durum !== 'paketlendi') continue;
    const k = partiKonum(p), ka = konumAdet(p);
    for (const a of ['depo', 'magaza', 'eticaret', 'satilan', 'zayi']) { t[a] += k[a]; t.adet[a] += ka[a]; }
    t.seriDisi += seriDisiAdet(p);
  }
  return t;
}

export const partiHareketleri = id => V.hareketler.filter(h => h.partiId === id)
  .slice().sort((a, b) => (b.tarih || '').localeCompare(a.tarih || '') || (b.id > a.id ? 1 : -1));

/* ================== SATIS ================== */
export const satislar = () => V.hareketler.filter(h => h.tip === 'satis');
export const musteriSatislari = id => satislar().filter(h => h.musteriId === id);

/** Satisin toplam tutari */
export function satisTutar(h) { return Number(h.tutar) || 0; }

/** Bir hareketteki seri adedinin karsiligi olan urun adedi (taban paket boyu uzerinden) */
export function hareketAdet(h) {
  const p = parti(h.partiId);
  return (Number(h.seri) || 0) * (Number(p?.paketAdet) || 0);
}

/** Bir satisin iade edilmis seri adedi */
export function iadeEdilen(satisId) {
  return V.hareketler.filter(h => h.tip === 'iade' && h.satisId === satisId)
    .reduce((s, h) => s + (Number(h.seri) || 0), 0);
}

/* ================== CARI ================== */
/**
 * Musteri bakiyesi.
 *  borc      : vadeli satislardan dogan acik hesap (+ iade dusulmus)
 *  odenen    : tahsilatlar
 *  kalan     : borc - odenen  (pozitif ise musteri borclu)
 *  cekte     : bekleyen alinan cekler
 *  toplamSatis: tum satislarin tutari
 */
export function musteriBakiye(id) {
  let borc = 0, toplamSatis = 0, pesin = 0, cekli = 0;
  for (const h of satislar()) {
    if (h.musteriId !== id) continue;
    const t = satisTutar(h);
    toplamSatis += t;
    if (h.odemeTipi === 'vadeli') borc += t;
    else if (h.odemeTipi === 'cek') cekli += t;
    else pesin += t;
  }
  // Iadelerde borctan dusulenler
  for (const h of V.hareketler) {
    if (h.tip !== 'iade' || h.musteriId !== id) continue;
    toplamSatis -= Number(h.tutar) || 0;
    if (h.iadeSekli === 'borctan') borc -= Number(h.tutar) || 0;
  }
  const odenen = V.tahsilatlar.filter(t => t.musteriId === id).reduce((s, t) => s + (Number(t.tutar) || 0), 0);
  const cekte = V.cekler.filter(c => c.yon === 'alinan' && c.musteriId === id && c.durum === 'bekliyor')
    .reduce((s, c) => s + (Number(c.tutar) || 0), 0);
  return { borc, odenen, kalan: borc - odenen, cekte, toplamSatis, pesin, cekli };
}

export function toplamAlacak() {
  return V.musteriler.reduce((s, m) => s + Math.max(0, musteriBakiye(m.id).kalan), 0);
}

/* ================== KASA ================== */
/** Tum para hareketlerini tek bir deftere toplar */
export function kasaDefteri() {
  const d = [];
  for (const h of satislar()) {
    const ot = ODEME_TIPLERI[h.odemeTipi];
    if (ot && ot.pesin) {
      d.push({
        id: h.id, tarih: h.tarih, tip: 'gelir', hesap: ot.hesap, tutar: satisTutar(h),
        kategori: 'Ürün Satışı', aciklama: 'Satış · ' + (parti(h.partiId)?.kod || '-') + ' · ' + musteriAd(h.musteriId),
        kaynak: 'satis', kaynakId: h.id
      });
    }
  }
  for (const h of V.hareketler) {
    if (h.tip !== 'iade') continue;
    if (h.iadeSekli === 'nakit' || h.iadeSekli === 'havale') {
      d.push({
        id: h.id, tarih: h.tarih, tip: 'gider', hesap: h.iadeSekli === 'nakit' ? 'nakit' : 'banka',
        tutar: Number(h.tutar) || 0, kategori: 'Satış İadesi',
        aciklama: 'İade · ' + (parti(h.partiId)?.kod || '-') + ' · ' + musteriAd(h.musteriId),
        kaynak: 'iade', kaynakId: h.id
      });
    }
  }
  for (const t of V.tahsilatlar) {
    if (t.tip === 'cek') continue; // cek tahsil edilince kasaya girer
    d.push({
      id: t.id, tarih: t.tarih, tip: 'gelir', hesap: t.tip === 'nakit' ? 'nakit' : 'banka',
      tutar: Number(t.tutar) || 0, kategori: 'Tahsilat',
      aciklama: 'Tahsilat · ' + musteriAd(t.musteriId) + (t.not ? ' · ' + t.not : ''),
      kaynak: 'tahsilat', kaynakId: t.id
    });
  }
  for (const c of V.cekler) {
    if (c.yon === 'alinan' && c.durum === 'tahsil') {
      d.push({
        id: c.id, tarih: c.kapanisTarihi || c.vadeTarihi, tip: 'gelir', hesap: c.hesap || 'banka',
        tutar: Number(c.tutar) || 0, kategori: 'Çek Tahsilatı',
        aciklama: 'Çek tahsil · ' + (c.kisi || '-') + (c.cekNo ? ' · No:' + c.cekNo : ''),
        kaynak: 'cek', kaynakId: c.id
      });
    } else if (c.yon === 'alinan' && c.durum === 'ciro' && c.ciroGider) {
      // Cek nakde donmedi, dogrudan bir alimda kullanildi.
      // Kasa bakiyesi degismesin diye birbirini goturen gelir + gider yazilir;
      // boylece gider raporlarinda o alim gorunur.
      const ct = Number(c.tutar) || 0;
      const ctar = c.ciroTarihi || c.kapanisTarihi || c.vadeTarihi;
      const kime = c.ciroKime || '-';
      d.push({
        id: c.id + '@cg', tarih: ctar, tip: 'gelir', hesap: 'nakit', tutar: ct,
        kategori: 'Çek Cirosu', aciklama: 'Çek ciro edildi · ' + kime + (c.cekNo ? ' · No:' + c.cekNo : ''),
        kaynak: 'cek', kaynakId: c.id
      });
      d.push({
        id: c.id + '@ch', tarih: ctar, tip: 'gider', hesap: 'nakit', tutar: ct,
        kategori: c.ciroKategori || 'Diğer Gider',
        aciklama: (c.ciroAciklama || 'Ciro edilen çekle ödeme') + ' · ' + kime,
        kaynak: 'cek', kaynakId: c.id
      });
    } else if (c.yon === 'verilen' && c.durum === 'odendi') {
      d.push({
        id: c.id, tarih: c.kapanisTarihi || c.vadeTarihi, tip: 'gider', hesap: c.hesap || 'banka',
        tutar: Number(c.tutar) || 0, kategori: 'Çek Ödemesi',
        aciklama: 'Çek ödendi · ' + (c.kisi || '-') + (c.cekNo ? ' · No:' + c.cekNo : ''),
        kaynak: 'cek', kaynakId: c.id
      });
    }
  }
  for (const k of V.kasa) {
    d.push({
      id: k.id, tarih: k.tarih, tip: k.tip, hesap: k.hesap || 'nakit', tutar: Number(k.tutar) || 0,
      kategori: k.kategori || (k.tip === 'gelir' ? 'Diğer Gelir' : 'Diğer Gider'),
      aciklama: k.aciklama || '', kaynak: 'elle', kaynakId: k.id
    });
  }
  return d.sort((a, b) => String(b.tarih).localeCompare(String(a.tarih)));
}

export function kasaBakiye(defter = kasaDefteri()) {
  const b = { nakit: 0, banka: 0 };
  for (const d of defter) {
    const y = d.tip === 'gelir' ? 1 : -1;
    b[d.hesap === 'nakit' ? 'nakit' : 'banka'] += y * (Number(d.tutar) || 0);
  }
  b.toplam = b.nakit + b.banka;
  return b;
}

/* ================== CEKLER ================== */
export function cekUyarilari(gun = null) {
  const limit = gun == null ? (Number(V.ayarlar.cekUyariGun) || 30) : gun;
  const b = bugunISO();
  return V.cekler
    .filter(c => c.durum === 'bekliyor' && c.vadeTarihi)
    .map(c => ({ ...c, kalanGun: gunFarki(b, c.vadeTarihi) }))
    .filter(c => c.kalanGun <= limit)
    .sort((a, b2) => a.kalanGun - b2.kalanGun);
}
export function cekOzet() {
  const o = { alinanBekleyen: 0, verilenBekleyen: 0, alinanAdet: 0, verilenAdet: 0, ciroAdet: 0, ciroToplam: 0 };
  for (const c of V.cekler) {
    if (c.durum === 'ciro') { o.ciroAdet++; o.ciroToplam += Number(c.tutar) || 0; continue; }
    if (c.durum !== 'bekliyor') continue;
    if (c.yon === 'alinan') { o.alinanBekleyen += Number(c.tutar) || 0; o.alinanAdet++; }
    else { o.verilenBekleyen += Number(c.tutar) || 0; o.verilenAdet++; }
  }
  return o;
}

/* ================== ISTATISTIK ================== */
/** Son n ay icin {ay, ciro, gelir, gider, seri} dizisi */
export function aylikOzet(n = 12) {
  const d = new Date(); d.setDate(1);
  const aylar = [];
  for (let i = n - 1; i >= 0; i--) {
    const t = new Date(d.getFullYear(), d.getMonth() - i, 1);
    aylar.push(t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0'));
  }
  const harita = {};
  aylar.forEach(a => harita[a] = { ay: a, ciro: 0, gelir: 0, gider: 0, seri: 0, adet: 0 });

  for (const h of satislar()) {
    const a = String(h.tarih).slice(0, 7);
    if (!harita[a]) continue;
    harita[a].ciro += satisTutar(h);
    harita[a].seri += Number(h.seri) || 0;
    harita[a].adet += (Number(h.seri) || 0) * (Number(parti(h.partiId)?.paketAdet) || 0);
  }
  for (const d2 of kasaDefteri()) {
    const a = String(d2.tarih).slice(0, 7);
    if (!harita[a]) continue;
    if (d2.tip === 'gelir') harita[a].gelir += Number(d2.tutar) || 0;
    else harita[a].gider += Number(d2.tutar) || 0;
  }
  return aylar.map(a => harita[a]);
}

/** En cok satan partiler */
export function enCokSatan(n = 6) {
  const h = {};
  for (const s of satislar()) {
    if (!h[s.partiId]) h[s.partiId] = { partiId: s.partiId, seri: 0, ciro: 0 };
    h[s.partiId].seri += Number(s.seri) || 0;
    h[s.partiId].ciro += satisTutar(s);
  }
  return Object.values(h).sort((a, b) => b.ciro - a.ciro).slice(0, n)
    .map(x => ({ ...x, kod: parti(x.partiId)?.kod || '?' }));
}

/** En cok borclu musteriler */
export function enCokBorclu(n = 6) {
  return V.musteriler.map(m => ({ ...m, ...musteriBakiye(m.id) }))
    .filter(m => m.kalan > 0.5).sort((a, b) => b.kalan - a.kalan).slice(0, n);
}

/* ---- Silme yardimcilari (bagli kayitlari da temizler) ---- */
export function partiSil(id) {
  return topluIslem(() => {
    const sayi = silKosullu('hareketler', x => x.partiId === id);
    sil('partiler', id);
    return sayi;
  });
}
export function hareketSil(id) {
  return topluIslem(() => {
    const h = V.hareketler.find(x => x.id === id);
    if (h && h.cekId) sil('cekler', h.cekId);
    sil('hareketler', id);
  });
}
/** Musteriyi ve ona bagli tahsilatlari siler */
export function musteriSil(id) {
  return topluIslem(() => {
    silKosullu('tahsilatlar', t => t.musteriId === id);
    sil('musteriler', id);
  });
}
