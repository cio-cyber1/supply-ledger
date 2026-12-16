/* ===== Yerel verinin buluta aktarilmasi =====
   Tek yonlu ve tekrar calistirilabilir: her kayit kendi kimligiyle
   yazildigi icin ikinci kez calistirmak kopya olusturmaz, uzerine yazar.
   Iki yonlu senkron Faz 5'te gelecek.                                     */

import { modalAc, modalKapat, toast, onay, esc, N, dataUrlBlob, dataUrlBoyut, gorselKucult, GORSEL_KUCUK } from './util.js';
import * as S from './store.js';
import * as B from './bulut.js';
import * as O from './oturum.js';

const TABLOLAR = S.TABLOLAR;

/** Buluta gonderilmeyecek, yalnizca bu cihazda anlamli alanlar */
function bulutKaydi(k) {
  const v = {};
  for (const a of Object.keys(k)) {
    if (a === 'gorselTam') continue;          // tam boy dosya deposuna gidiyor
    v[a] = k[a];
  }
  return v;
}

/** Eski kayitlarda tek boy gorsel vardi; minigi uretip tam boyu ayiriyoruz */
async function gorselleriHazirla(ilerle) {
  const hedefler = S.V.partiler.filter(p => (p.gorsel || p.gorselTam) && !p.gorselDosya);
  let i = 0;
  for (const p of hedefler) {
    i++;
    ilerle('Görseller hazırlanıyor', i, hedefler.length, p.kod);
    // Tam boy yoksa ama buyuk bir 'gorsel' varsa, onu tam boy sayip minigini uret
    if (!p.gorselTam && p.gorsel && dataUrlBoyut(p.gorsel) > 25000) {
      try {
        const blob = dataUrlBlob(p.gorsel);
        if (blob) {
          const mini = await gorselKucult(new File([blob], 'g.jpg', { type: blob.type }), GORSEL_KUCUK);
          S.duzenle('partiler', p.id, { gorselTam: p.gorsel, gorsel: mini });
        }
      } catch (e) { console.warn('Görsel küçültülemedi:', p.kod, e.message); }
    }
  }
  return hedefler.length;
}

/** Tam boy gorselleri dosya deposuna yukler */
async function gorselleriYukle(atolyeId, ilerle) {
  const hedefler = S.V.partiler.filter(p => p.gorselTam && !p.gorselDosya);
  let basarili = 0, hata = 0, bayt = 0;
  for (let i = 0; i < hedefler.length; i++) {
    const p = hedefler[i];
    ilerle('Fotoğraflar yükleniyor', i + 1, hedefler.length, p.kod);
    try {
      const blob = dataUrlBlob(p.gorselTam);
      if (!blob) { hata++; continue; }
      const dosya = p.id + '.jpg';
      await B.dosyaYukle(atolyeId + '/' + dosya, blob, blob.type || 'image/jpeg');
      S.duzenle('partiler', p.id, { gorselDosya: dosya });
      basarili++; bayt += blob.size;
    } catch (e) {
      hata++;
      console.warn('Fotoğraf yüklenemedi:', p.kod, e.message);
    }
  }
  return { basarili, hata, bayt };
}

/** Tablolari buluta yazar */
async function tablolariYaz(atolyeId, ilerle) {
  const sayac = {};
  for (const t of TABLOLAR) {
    const kayitlar = S.V[t] || [];
    sayac[t] = kayitlar.length;
    if (!kayitlar.length) continue;
    ilerle('Kayıtlar gönderiliyor', TABLOLAR.indexOf(t) + 1, TABLOLAR.length, t + ' (' + kayitlar.length + ')');
    const satirlar = kayitlar.map(k => ({
      atolye_id: atolyeId, id: k.id, veri: bulutKaydi(k), silindi: false
    }));
    await B.satirlariYaz(t, satirlar);
  }
  // Silinmis kayitlarin izi
  const izler = S.V.silinenler || [];
  if (izler.length) {
    ilerle('Silme izleri gönderiliyor', 1, 1, izler.length + ' kayıt');
    const grup = {};
    for (const z of izler) (grup[z.tablo] = grup[z.tablo] || []).push(z);
    for (const t of Object.keys(grup)) {
      if (!TABLOLAR.includes(t)) continue;
      await B.satirlariYaz(t, grup[t].map(z => ({
        atolye_id: atolyeId, id: z.id, veri: {}, silindi: true
      })));
    }
  }
  ilerle('Ayarlar gönderiliyor', 1, 1, '');
  await B.ayarYaz(atolyeId, S.V.ayarlar || {});
  return sayac;
}

/* ================= Aktarma penceresi ================= */

export function aktarmaModal() {
  const at = O.atolye();
  if (!at) return toast('Önce buluta giriş yapıp atölye seçin.', 'warn');

  const toplam = TABLOLAR.reduce((s, t) => s + (S.V[t] || []).length, 0);
  const fotoSayi = S.V.partiler.filter(p => p.gorsel || p.gorselTam).length;

  modalAc({
    baslik: 'Verileri Buluta Aktar', ikon: '⬆️', genislik: 'genis', kapatilabilir: true,
    govde: `
      <div class="kucuk silik" style="margin-bottom:15px;line-height:1.65">
        Bu cihazdaki kayıtlar <b>${esc(at.ad)}</b> atölyesine gönderilecek.
        Aynı kimlikteki kayıtların üzerine yazılır, kopya oluşmaz —
        istediğiniz kadar tekrar çalıştırabilirsiniz.
      </div>
      <div class="izgara i4" style="margin-bottom:16px">
        ${TABLOLAR.slice(0, 3).map(t => `<div class="kpi"><div class="kpi-ust">${esc(t)}</div>
          <div class="kpi-deger">${N((S.V[t] || []).length)}</div></div>`).join('')}
        <div class="kpi mor"><div class="kpi-ust">📷 Fotoğraf</div>
          <div class="kpi-deger">${N(fotoSayi)}</div></div>
      </div>
      <div class="kucuk silik" style="margin-bottom:15px">
        Toplam <b>${N(toplam)}</b> kayıt${fotoSayi ? ` ve <b>${N(fotoSayi)}</b> fotoğraf` : ''} aktarılacak.
        ${fotoSayi ? 'Fotoğrafların tam boyu dosya deposuna taşınacak; listelerde görünen minik hal kayıtla birlikte gidecek.' : ''}
      </div>
      <div id="ak-durum" style="display:none">
        <div class="kucuk kalin" id="ak-adim" style="margin-bottom:7px"></div>
        <div class="bar" style="height:10px"><span id="ak-cubuk" style="width:0%;background:var(--brand)"></span></div>
        <div class="kucuk silik" id="ak-detay" style="margin-top:7px"></div>
      </div>
      <div id="ak-sonuc"></div>`,
    altHtml: `<button class="btn" data-kapat>Kapat</button>
              <button class="btn btn-ana" data-basla>⬆️ Aktarmayı Başlat</button>`,
    onMount(m) {
      const dugme = m.querySelector('[data-basla]');
      const durum = m.querySelector('#ak-durum');
      const adimEl = m.querySelector('#ak-adim');
      const cubuk = m.querySelector('#ak-cubuk');
      const detay = m.querySelector('#ak-detay');
      const sonuc = m.querySelector('#ak-sonuc');

      const ilerle = (adim, i, n, ek) => {
        adimEl.textContent = adim;
        cubuk.style.width = (n ? Math.round((i / n) * 100) : 100) + '%';
        detay.textContent = (n > 1 ? i + ' / ' + n + '  ' : '') + (ek || '');
      };

      dugme.onclick = async () => {
        dugme.disabled = true;
        dugme.textContent = 'Aktarılıyor…';
        durum.style.display = 'block';
        sonuc.innerHTML = '';
        const bas = performance.now();
        try {
          await gorselleriHazirla(ilerle);
          const foto = await gorselleriYukle(at.atolye_id, ilerle);
          const sayac = await tablolariYaz(at.atolye_id, ilerle);
          await S.kaydet({ hemen: true });

          const sn = ((performance.now() - bas) / 1000).toFixed(1);
          cubuk.style.width = '100%';
          adimEl.textContent = 'Tamamlandı';
          detay.textContent = sn + ' saniye';
          sonuc.innerHTML = `
            <div class="uyari-kutu" style="margin-top:16px;border:1px solid var(--ok);
                 border-left:4px solid var(--ok);border-radius:9px;padding:13px 15px;background:var(--ok-soft)">
              <div class="kalin" style="color:var(--ok);margin-bottom:7px">✅ Aktarma tamamlandı</div>
              <div class="kucuk">
                ${TABLOLAR.map(t => `${esc(t)}: <b>${N(sayac[t] || 0)}</b>`).join(' · ')}
                ${foto.basarili ? `<br>Fotoğraf: <b>${N(foto.basarili)}</b> yüklendi
                  (${N(Math.round(foto.bayt / 1024))} KB)` : ''}
                ${foto.hata ? `<br><span style="color:var(--bad)">${N(foto.hata)} fotoğraf yüklenemedi</span>` : ''}
              </div>
            </div>`;
          dugme.textContent = '⬆️ Tekrar Aktar';
          dugme.disabled = false;
          toast('Veriler buluta aktarıldı.', 'ok');
          S.bildir();
        } catch (e) {
          sonuc.innerHTML = `
            <div style="margin-top:16px;border:1px solid var(--bad);border-left:4px solid var(--bad);
                 border-radius:9px;padding:13px 15px;background:var(--bad-soft)">
              <div class="kalin" style="color:var(--bad);margin-bottom:5px">✕ Aktarma yarıda kaldı</div>
              <div class="kucuk">${esc(e.message)}</div>
              <div class="kucuk silik" style="margin-top:7px">
                Gönderilen kayıtlar bulutta kaldı. Sorunu giderip tekrar başlatabilirsiniz;
                aynı kayıtlar ikinci kez oluşmaz.</div>
            </div>`;
          dugme.textContent = '⬆️ Tekrar Dene';
          dugme.disabled = false;
        }
      };
    }
  });
}

/** Buluttaki kayit sayilarini sayar (dogrulama icin) */
export async function bulutSayimi() {
  const sonuc = {};
  for (const t of TABLOLAR) {
    try {
      const r = await B.satirlariGetir(t, { silinmis: false });
      sonuc[t] = r.length;
    } catch (e) { sonuc[t] = '?'; }
  }
  return sonuc;
}
