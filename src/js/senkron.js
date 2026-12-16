/* ===== Bulut senkronu =====

   Iki yonlu, artimli (delta) senkron:

     GONDER : "kirli" olarak isaretli kayitlar buluta yazilir

     AL     : her tablodan yalnizca son imlecten sonra degisenler cekilir



   Tasarim kararlari

   -----------------

   * Imlec HER ZAMAN sunucunun donderdigi 'guncelleme' degeridir; cihaz saati

     kullanilmaz (sunucu saati cihazdan farkli olabiliyor, kayit kacar).

   * Bir tablodaki tum degisiklikler tek seferde cekilir. Toplu yazmada

     birden cok satir ayni damgayi alabildigi icin sayfalama ortasinda

     kesmek satir kaybettirir.

   * Cakisma: hem yerelde degistirilmis hem de sunucuda yenilenmis kayitta

     YEREL kazanir (kullanicinin az once yazdigi sey silinmemeli) ve durum

     kullaniciya bildirilir. Sessizce ustune yazmak en tehlikeli davranistir.

   * Anlik degil, yoklamali (polling). Zayif baglantida WebSocket surekli

     kopup baglanirken yoklama sessizce bekler; bu ortam icin daha saglam.   */



import * as S from './store.js';

import * as B from './bulut.js';

import * as O from './oturum.js';



const TABLOLAR = S.TABLOLAR;



/* ---- Durum ---- */

export const DURUM = {

  kapali: 'kapali',        // giris yapilmamis

  bekliyor: 'bekliyor',    // bosta, baglanti var

  calisiyor: 'calisiyor',  // senkron suruyor

  cevrimdisi: 'cevrimdisi',// sunucuya ulasilamiyor

  hata: 'hata'

};



let durum = DURUM.kapali;

let sonHata = '';

let sonSenkron = '';

let cakisanlar = [];

const dinleyiciler = new Set();



export function durumDinle(fn) { dinleyiciler.add(fn); return () => dinleyiciler.delete(fn); }

function bildir() {

  const d = ozet();

  dinleyiciler.forEach(f => { try { f(d); } catch (_) {} });

}

export function ozet() {

  return {

    durum, sonHata, sonSenkron,

    bekleyen: S.kirliSayisi() + (S.ayarlarKirliMi() ? 1 : 0),

    cakisanlar: cakisanlar.slice()

  };

}

function durumAyarla(d, hata = '') {

  durum = d; sonHata = hata;

  bildir();

}



/* ---- Gonderme ---- */



async function gonder(atolyeId) {

  const kuyruk = S.kirliListe();

  if (!kuyruk.length && !S.ayarlarKirliMi()) return { gonderilen: 0 };



  // Tabloya gore grupla

  const grup = {};

  for (const k of kuyruk) (grup[k.t] = grup[k.t] || []).push(k.i);



  let gonderilen = 0;

  for (const tablo of Object.keys(grup)) {

    if (!TABLOLAR.includes(tablo)) { S.kirliTemizle(grup[tablo].map(i => ({ t: tablo, i }))); continue; }

    const satirlar = [];

    for (const id of grup[tablo]) {

      const kayit = (S.V[tablo] || []).find(x => x.id === id);

      if (kayit) {

        const veri = {};

        for (const a of Object.keys(kayit)) if (a !== 'gorselTam') veri[a] = kayit[a];

        satirlar.push({ atolye_id: atolyeId, id, veri, silindi: false });

      } else {

        // Kayit yerelde yok: silinmis demektir

        satirlar.push({ atolye_id: atolyeId, id, veri: {}, silindi: true });

      }

    }

    await B.satirlariYaz(tablo, satirlar);

    S.kirliTemizle(grup[tablo].map(i => ({ t: tablo, i })));

    gonderilen += satirlar.length;

  }



  if (S.ayarlarKirliMi()) {

    await B.ayarYaz(atolyeId, S.V.ayarlar || {});

    S.ayarlarTemizle();

    gonderilen++;

  }

  return { gonderilen };

}



/* ---- Alma ---- */



async function al() {

  const imlecler = Object.assign({}, S.V.senkron.imlecler || {});

  let alinan = 0, silinen = 0;

  const yeniCakisanlar = [];

  const kirliKume = new Set(S.kirliListe().map(k => k.t + '' + k.i));



  for (const tablo of TABLOLAR) {

    const satirlar = await B.satirlariGetir(tablo, { sonrasi: imlecler[tablo] || null, silinmis: true });

    if (!satirlar.length) continue;



    S.uzaktanKip(true);

    try {

      S.topluIslem(() => {

        for (const sat of satirlar) {

          const yerelKirli = kirliKume.has(tablo + '' + sat.id);

          const mevcut = (S.V[tablo] || []).find(x => x.id === sat.id);



          if (yerelKirli) {

            // Bu kaydi biz de degistirdik ve henuz gonderemedik.

            // Yerel kazanir; kullaniciyi haberdar ediyoruz.

            yeniCakisanlar.push({ tablo, id: sat.id, kod: (mevcut && (mevcut.kod || mevcut.ad)) || sat.id });

            continue;

          }

          if (sat.silindi) {

            if (mevcut) { S.sil(tablo, sat.id); silinen++; }

          } else {

            const gelen = Object.assign({}, sat.veri, { id: sat.id });

            if (mevcut) {

              // Yerelde tutulan tam boy gorsel buluttan gelmez, korunmali

              if (mevcut.gorselTam && !gelen.gorselTam) gelen.gorselTam = mevcut.gorselTam;

              S.duzenle(tablo, sat.id, gelen);

            } else {

              S.ekle(tablo, gelen);

            }

            alinan++;

          }

        }

      });

    } finally {

      S.uzaktanKip(false);

    }



    // Imlec: sunucunun donderdigi en buyuk damga

    const enBuyuk = satirlar.reduce((m, x) => (x.guncelleme > m ? x.guncelleme : m), imlecler[tablo] || '');

    imlecler[tablo] = enBuyuk;

  }



  // Ayarlar

  try {

    const uzak = await B.ayarOku();

    if (uzak && uzak.guncelleme && uzak.guncelleme !== S.V.senkron.ayarImleci && !S.ayarlarKirliMi()) {

      S.uzaktanKip(true);

      try { S.ayarKaydet(uzak.veri || {}); } finally { S.uzaktanKip(false); }

      S.V.senkron.ayarImleci = uzak.guncelleme;

    }

  } catch (_) { /* ayarlar kritik degil */ }



  S.V.senkron.imlecler = imlecler;

  cakisanlar = yeniCakisanlar;

  return { alinan, silinen, cakisma: yeniCakisanlar.length };

}



/* ---- Ana islem ---- */



let calisanSoz = null;      // suren turun sozu

let tekrarBekleyen = null;  // sura giren turun sozu



/** Tek bir senkron turu */

async function tur() {

  durumAyarla(DURUM.calisiyor);

  const at = O.atolye();

  let sonuc;

  try {

    // Sira onemli: ONCE AL, SONRA GONDER.

    // Tersi yapilirsa kendi kaydimizi gonderip geri okuruz ve karsi tarafin

    // degisikligini fark etmeden ustune yazmis oluruz.

    const a = await al();

    const g = await gonder(at.atolye_id);

    sonSenkron = new Date().toISOString();

    S.V.senkron.sonSenkron = sonSenkron;

    await S.kaydet({ hemen: true });

    sonuc = Object.assign({}, g, a);

    durumAyarla(DURUM.bekliyor);

  } catch (e) {

    if (e.agHatasi) durumAyarla(DURUM.cevrimdisi, e.message);

    else if (e.kod === 'OTURUM') durumAyarla(DURUM.kapali, e.message);

    else durumAyarla(DURUM.hata, e.message);

    sonuc = { hata: e.message };

  } finally {

    S.bildir();

  }

  return sonuc;

}



/**

 * Senkron calistirir.

 * Ayni anda iki tur donmez. Zaten bir tur suruyorsa cagirana YENI bir tur

 * sozu verilir — boylece "await senkronEt()" her zaman "benim degisikligim

 * de gonderildi" anlamina gelir. (Once hemen null donuyordu; bu yuzden

 * "Simdi Esitle" dugmesi hicbir sey yapmadan bitmis gorunebiliyordu.)

 */

export function senkronEt() {
  if (!O.baglıMi()) { durumAyarla(DURUM.kapali); return Promise.resolve(null); }



  if (calisanSoz) {

    if (!tekrarBekleyen) {

      tekrarBekleyen = calisanSoz.then(() => { tekrarBekleyen = null; return senkronEt(); });

    }

    return tekrarBekleyen;

  }

  calisanSoz = tur().finally(() => { calisanSoz = null; });

  return calisanSoz;

}



/* ---- Otomatik tetikleyiciler ---- */



let gecikmeli = null;

let dongu = null;



/** Yerel degisiklikten sonra kisa bir bekleyisle gonder (art arda yazmalari toplar) */

export function degisiklikOldu() {

  if (!O.baglıMi()) return;

  // Senkronun kendisi de bildirim uretir. Gonderilecek bir sey yoksa

  // yeni tur planlamiyoruz, yoksa uygulama kendini surekli esitler durur.

  if (!S.kirliSayisi() && !S.ayarlarKirliMi()) return;
  clearTimeout(gecikmeli);
  gecikmeli = setTimeout(() => {
    gecikmeli = null;
    // Bekleme suresince baska bir tur kuyrugu bosaltmis olabilir.
    // Kontrolu burada tekrarlamazsak bos yere bir tur daha donuyoruz.
    if (!S.kirliSayisi() && !S.ayarlarKirliMi()) return;
    senkronEt();
  }, 2500);
}



const ARALIK_ODAKLI = 20000;    // ekran aciksa 20 sn

const ARALIK_ARKA = 120000;     // arka plandaysa 2 dk



/** Duzenli yoklamayi durdurur (cikis, test) */
export function donguDurdur() { clearInterval(dongu); dongu = null; }

function donguKur() {

  clearInterval(dongu);

  const ms = document.visibilityState === 'visible' ? ARALIK_ODAKLI : ARALIK_ARKA;

  dongu = setInterval(() => {

    if (O.baglıMi() && navigator.onLine !== false) senkronEt();

  }, ms);

}



let kuruldu = false;

/** Uygulama acilisinda bir kez cagrilir */

export function baslat() {

  if (kuruldu) return;

  kuruldu = true;



  document.addEventListener('visibilitychange', () => {

    donguKur();

    if (document.visibilityState === 'visible' && O.baglıMi()) senkronEt();

  });

  window.addEventListener('online', () => { if (O.baglıMi()) senkronEt(); });

  window.addEventListener('offline', () => durumAyarla(DURUM.cevrimdisi, 'İnternet bağlantısı yok'));



  // Yerel her degisiklikte gecikmeli gonderim

  S.abone(() => degisiklikOldu());



  donguKur();

  if (O.baglıMi()) {

    durumAyarla(DURUM.bekliyor);

    setTimeout(() => senkronEt(), 800);

  } else {

    durumAyarla(DURUM.kapali);

  }

}



/** Giris / cikis sonrasi durumu tazeler */

export function oturumDegisti() {

  if (O.baglıMi()) { durumAyarla(DURUM.bekliyor); senkronEt(); }

  else { cakisanlar = []; durumAyarla(DURUM.kapali); }

}



/** Cakisma uyarisini kullanici gorunce temizler */

export function cakismalariTemizle() { cakisanlar = []; bildir(); }

