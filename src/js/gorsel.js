/* ===== Urun gorseli cozumleme =====
   Bir partinin gorseli uc yerde olabilir:
     gorsel      : minik hal (data-URL) — kayidin icinde, her yerde var
     gorselTam   : tam boy (data-URL) — yalnizca bu cihazda
     gorselDosya : tam boyun bulut deposundaki dosya adi
   Buyutulmus hal istendiginde once yerele, sonra buluta bakilir.          */

import { gorselBuyut, toast } from './util.js';
import * as B from './bulut.js';
import * as O from './oturum.js';

/* Buluttan inen tam boylar bellekte tutulur; ayni fotograf iki kez inmez */
const bellek = new Map();

/** Partinin tam boy gorselini dondurur (yoksa minik hali, o da yoksa null) */
export async function tamGorsel(p) {
  if (!p) return null;
  if (p.gorselTam) return p.gorselTam;

  if (p.gorselDosya && O.baglıMi()) {
    if (bellek.has(p.gorselDosya)) return bellek.get(p.gorselDosya);
    try {
      const at = O.atolye();
      const blob = await B.dosyaIndir(at.atolye_id + '/' + p.gorselDosya);
      const url = URL.createObjectURL(blob);
      bellek.set(p.gorselDosya, url);
      return url;
    } catch (e) {
      if (!e.agHatasi) console.warn('Görsel indirilemedi:', e.message);
      // Baglanti yoksa minik halle yetiniyoruz
    }
  }
  return p.gorsel || null;
}

/** Partinin gorselini buyuk pencerede acar */
export async function gorselAc(p) {
  if (!p || !(p.gorsel || p.gorselTam || p.gorselDosya)) return;
  const baslik = p.kod + (p.model ? ' · ' + p.model : '');

  // Elde minik hal varsa once onu goster, tam boy inince degistir
  const anlik = p.gorselTam || p.gorsel;
  if (anlik) gorselBuyut(anlik, baslik);

  const tam = await tamGorsel(p);
  if (tam && tam !== anlik) {
    const img = document.querySelector('#modal-katman .modal-gov img');
    if (img) img.src = tam;
  } else if (!anlik && tam) {
    gorselBuyut(tam, baslik);
  } else if (!anlik && !tam) {
    toast('Görsel yüklenemedi.', 'warn');
  }
}

/** Bellekte tutulan nesne adreslerini birakir (cikista) */
export function belleginiBosalt() {
  bellek.forEach(url => { try { URL.revokeObjectURL(url); } catch (_) {} });
  bellek.clear();
}
