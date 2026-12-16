/* ===== Supabase istemcisi =====
   Resmi kutuphane yerine ihtiyacimiz olan kadari. Sebebi: projede derleme
   adimi ve bagimlilik yok, CSP de disaridan betik yuklemeye kapali.
   Kullandigimiz kisim duz HTTPS: giris, tablo okuma/yazma, dosya deposu.   */

import { BULUT_AYAR } from './bulut-ayar.js';

const KOK = BULUT_AYAR.url.replace(/\/+$/, '');
const ANON = BULUT_AYAR.anonAnahtar;
const OTURUM_ANAHTAR = 'kot-takip-oturum';

/* ================= Hata tipleri ================= */

export class BulutHatasi extends Error {
  constructor(mesaj, { kod = '', durum = 0, agHatasi = false } = {}) {
    super(mesaj);
    this.name = 'BulutHatasi';
    this.kod = kod;
    this.durum = durum;
    this.agHatasi = agHatasi;      // internet yok / sunucuya ulasilamadi
  }
}
const agHatasi = e => new BulutHatasi('Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin.',
  { agHatasi: true, kod: 'AG' });

/* ================= Oturum ================= */

let oturum = null;          // { access_token, refresh_token, expires_at, user }
const dinleyiciler = new Set();

/** Oturum degisince haber verilir (giris / cikis / tazeleme) */
export function oturumDinle(fn) { dinleyiciler.add(fn); return () => dinleyiciler.delete(fn); }
const haberVer = () => dinleyiciler.forEach(f => { try { f(oturum); } catch (_) {} });

function oturumYaz(o) {
  oturum = o;
  try {
    if (o) localStorage.setItem(OTURUM_ANAHTAR, JSON.stringify(o));
    else localStorage.removeItem(OTURUM_ANAHTAR);
  } catch (_) {}
  haberVer();
}

/** Sayfa acilisinda saklanan oturumu geri yukler */
export function oturumuGeriYukle() {
  try {
    const ham = localStorage.getItem(OTURUM_ANAHTAR);
    oturum = ham ? JSON.parse(ham) : null;
  } catch (_) { oturum = null; }
  return oturum;
}

export const girisliMi = () => !!(oturum && oturum.access_token);
export const kullanici = () => (oturum && oturum.user) || null;

function oturumKur(cevap) {
  const o = {
    access_token: cevap.access_token,
    refresh_token: cevap.refresh_token,
    // Sunucunun verdigi omru saniye cinsinden aliyoruz
    expires_at: Date.now() + (Number(cevap.expires_in) || 3600) * 1000,
    user: cevap.user || null
  };
  oturumYaz(o);
  return o;
}

/* ================= Temel istek ================= */

async function ham(yol, { yontem = 'GET', govde = null, basliklar = {}, jeton = null, ciktiBlob = false } = {}) {
  // Ayar bossa (bulut-ayar.js) hic ag istegi yapilmaz; uygulama yerel modda calisir.
  if (!KOK || !ANON) {
    throw new BulutHatasi('Bulut bağlantısı bu sürümde ayarlı değil. Uygulama yerel modda çalışır.', { kod: 'AYAR' });
  }
  const b = Object.assign({ apikey: ANON }, basliklar);
  b.Authorization = 'Bearer ' + (jeton || ANON);
  if (govde != null && !(govde instanceof Blob) && !b['Content-Type']) b['Content-Type'] = 'application/json';

  let c;
  try {
    c = await fetch(KOK + yol, {
      method: yontem,
      headers: b,
      body: govde == null ? undefined : (govde instanceof Blob ? govde : JSON.stringify(govde))
    });
  } catch (e) {
    throw agHatasi(e);
  }

  if (ciktiBlob) {
    if (!c.ok) throw new BulutHatasi('Dosya indirilemedi', { durum: c.status });
    return c.blob();
  }

  const metin = await c.text();
  let veri = null;
  if (metin) { try { veri = JSON.parse(metin); } catch (_) { veri = metin; } }

  if (!c.ok) {
    const mesaj = (veri && (veri.message || veri.error_description || veri.error || veri.msg)) || ('Sunucu hatası (' + c.status + ')');
    throw new BulutHatasi(mesaj, { kod: (veri && veri.code) || '', durum: c.status });
  }
  return veri;
}

/** Erisim jetonu suresi dolmaya yakinsa yeniler */
async function jetonHazirla() {
  if (!oturum) return null;
  if (oturum.expires_at && oturum.expires_at - Date.now() > 60000) return oturum.access_token;
  if (!oturum.refresh_token) return oturum.access_token;
  try {
    const c = await ham('/auth/v1/token?grant_type=refresh_token', {
      yontem: 'POST', govde: { refresh_token: oturum.refresh_token }
    });
    return oturumKur(c).access_token;
  } catch (e) {
    if (e.agHatasi) return oturum.access_token;   // cevrimdisi: eldekiyle devam
    oturumYaz(null);                              // yenileme reddedildi: cikis
    throw new BulutHatasi('Oturumunuzun süresi doldu, tekrar giriş yapın.', { kod: 'OTURUM' });
  }
}

/** Giris gerektiren istek; jeton suresi dolduysa bir kez yenileyip tekrar dener */
async function yetkili(yol, secenekler = {}) {
  if (!girisliMi()) throw new BulutHatasi('Giriş yapmalısınız.', { kod: 'OTURUM' });
  const jeton = await jetonHazirla();
  try {
    return await ham(yol, Object.assign({}, secenekler, { jeton }));
  } catch (e) {
    if (e.durum !== 401 || !oturum || !oturum.refresh_token) throw e;
    oturum.expires_at = 0;                        // zorla yenile
    const yeni = await jetonHazirla();
    return ham(yol, Object.assign({}, secenekler, { jeton: yeni }));
  }
}

/* ================= Giris / cikis ================= */

export async function girisYap(eposta, sifre) {
  const c = await ham('/auth/v1/token?grant_type=password', {
    yontem: 'POST', govde: { email: String(eposta || '').trim(), password: sifre }
  });
  if (!c || !c.access_token) throw new BulutHatasi('Giriş yapılamadı.');
  return oturumKur(c);
}

export async function cikisYap() {
  try {
    // scope=local: yalnizca BU cihazin oturumunu kapatir.
    // Varsayilan (global) kullanicinin butun cihazlardaki yenileme jetonlarini
    // iptal eder — hesap paylasildigi icin biri cikis yapinca herkes atilirdi.
    if (girisliMi()) await ham('/auth/v1/logout?scope=local', { yontem: 'POST', jeton: oturum.access_token });
  } catch (_) { /* sunucuya ulasilamasa da yereli temizliyoruz */ }
  oturumYaz(null);
}

/** Oturumun hâlâ gecerli oldugunu sunucuya dogrulatir */
export async function oturumGecerliMi() {
  if (!girisliMi()) return false;
  try {
    await yetkili('/auth/v1/user');
    return true;
  } catch (e) {
    if (e.agHatasi) return true;     // cevrimdisi: gecerli varsayiyoruz
    return false;
  }
}

/* ================= Uzak yordam cagrilari ================= */

export function cagir(ad, parametreler = {}) {
  return yetkili('/rest/v1/rpc/' + encodeURIComponent(ad), { yontem: 'POST', govde: parametreler });
}

/** Giris yapanin atolyesi: {atolye_id, ad, katilim_kodu, rol, kisi_adi} veya null */
export async function atolyem() {
  const r = await cagir('atolyem');
  return Array.isArray(r) ? (r[0] || null) : (r || null);
}

export async function atolyeKur(atolyeAdi, kisiAdi) {
  const r = await cagir('atolye_kur', { atolye_adi: atolyeAdi, kisi_adi: kisiAdi || null });
  return Array.isArray(r) ? r[0] : r;
}

export function atolyeyeKatil(kod, kisiAdi) {
  return cagir('atolyeye_katil', { kod, kisi_adi: kisiAdi || null });
}

/* ================= Tablolar ================= */

/**
 * Bir tablonun satirlarini getirir.
 *  sonrasi : ISO zaman damgasi — yalnizca bundan sonra degisenler (delta)
 *  silinmis: true ise silinmis satirlar da gelir (senkron icin gerekli)
 */
export async function satirlariGetir(tablo, { sonrasi = null, silinmis = true, limit = 1000 } = {}) {
  const hepsi = [];
  let sayfa = 0;
  for (;;) {
    let s = '/rest/v1/' + encodeURIComponent(tablo) + '?select=*&order=guncelleme.asc';
    if (sonrasi) s += '&guncelleme=gt.' + encodeURIComponent(sonrasi);
    if (!silinmis) s += '&silindi=is.false';
    const parca = await yetkili(s, {
      basliklar: { Range: (sayfa * limit) + '-' + (sayfa * limit + limit - 1), 'Range-Unit': 'items' }
    });
    const dizi = Array.isArray(parca) ? parca : [];
    hepsi.push(...dizi);
    if (dizi.length < limit) break;
    sayfa++;
    if (sayfa > 200) break;              // guvenlik freni
  }
  return hepsi;
}

/** Satirlari ekler ya da gunceller (birincil anahtar: atolye_id + id) */
export async function satirlariYaz(tablo, satirlar) {
  if (!satirlar || !satirlar.length) return [];
  const sonuc = [];
  for (let i = 0; i < satirlar.length; i += 200) {          // istek boyutunu sinirli tut
    const dilim = satirlar.slice(i, i + 200);
    const c = await yetkili('/rest/v1/' + encodeURIComponent(tablo), {
      yontem: 'POST',
      govde: dilim,
      basliklar: { Prefer: 'resolution=merge-duplicates,return=representation' }
    });
    if (Array.isArray(c)) sonuc.push(...c);
  }
  return sonuc;
}

/** Ayarlar atolye basina tek satir oldugu icin ayri */
export async function ayarYaz(atolyeId, veri) {
  const c = await yetkili('/rest/v1/ayarlar', {
    yontem: 'POST',
    govde: [{ atolye_id: atolyeId, veri }],
    basliklar: { Prefer: 'resolution=merge-duplicates,return=representation' }
  });
  return Array.isArray(c) ? c[0] : c;
}

export async function ayarOku() {
  const c = await yetkili('/rest/v1/ayarlar?select=*&limit=1');
  return Array.isArray(c) ? (c[0] || null) : null;
}

/* ================= Dosya deposu ================= */

const KOVA = BULUT_AYAR.gorselKovasi;

export function dosyaYukle(yol, blob, tur = 'image/jpeg') {
  return yetkili('/storage/v1/object/' + KOVA + '/' + yol, {
    yontem: 'POST',
    govde: blob,
    basliklar: { 'Content-Type': tur, 'x-upsert': 'true', 'Cache-Control': '31536000' }
  });
}

export function dosyaIndir(yol) {
  return yetkili('/storage/v1/object/' + KOVA + '/' + yol, { ciktiBlob: true });
}

export function dosyaSil(yollar) {
  const liste = Array.isArray(yollar) ? yollar : [yollar];
  if (!liste.length) return Promise.resolve([]);
  return yetkili('/storage/v1/object/' + KOVA, { yontem: 'DELETE', govde: { prefixes: liste } });
}

/** Sunucuya ulasilabiliyor mu (giris gerekmez) */
export async function erisilebilirMi() {
  try {
    await ham('/auth/v1/settings');
    return true;
  } catch (_) {
    return false;
  }
}
