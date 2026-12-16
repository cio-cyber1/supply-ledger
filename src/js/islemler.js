/* ===== Tum islem pencereleri (formlar) ===== */
import {
  modalAc, modalKapat, toast, onay, esc, TL, N, bugunISO, trTarih, sayi, tam, yeniId, secimKur, el,
  gorselAlaniKur, gorselKutucuk, gorselBuyut, paketYazi } from './util.js';
import * as S from './store.js';
import { gorselAc } from './gorsel.js';
import { KONUMLAR, ODEME_TIPLERI, GIDER_KATEGORILERI, GELIR_KATEGORILERI } from './store.js';

/* ---------- Ortak parcalar ---------- */
const alan = (etiket, ic, yardim = '') =>
  `<div class="alan"><label>${etiket}</label>${ic}${yardim ? `<div class="yardim">${yardim}</div>` : ''}</div>`;

const musteriDatalist = () =>
  `<datalist id="dl-musteri">${S.V.musteriler.map(m => `<option value="${esc(m.ad)}">`).join('')}</datalist>`;

function konumSecimHtml(ad, mevcutlar, secili) {
  return `<div class="secim-grup">` + Object.entries(KONUMLAR).map(([k, v]) => `
    <div class="secim ${k === secili ? 'secili' : ''}" data-secim="${ad}" data-deger="${k}">
      <span class="em">${v.ikon}</span>${v.ad}
      ${mevcutlar ? `<span class="kucuk">${N(mevcutlar[k] || 0)} seri</span>` : ''}
    </div>`).join('') + `</div>`;
}
function odemeSecimHtml(secili = 'nakit') {
  return `<div class="secim-grup">` + Object.entries(ODEME_TIPLERI).map(([k, v]) => `
    <div class="secim ${k === secili ? 'secili' : ''}" data-secim="odeme" data-deger="${k}">
      <span class="em">${v.ikon}</span>${v.ad}
    </div>`).join('') + `</div>`;
}
const hesapSecimHtml = (ad = 'hesap', secili = 'nakit') => `<div class="secim-grup">
  <div class="secim ${secili === 'nakit' ? 'secili' : ''}" data-secim="${ad}" data-deger="nakit"><span class="em">💵</span>Nakit Kasa</div>
  <div class="secim ${secili === 'banka' ? 'secili' : ''}" data-secim="${ad}" data-deger="banka"><span class="em">🏦</span>Banka</div>
</div>`;

/* ================= PARTI (KESIM) ================= */
export function partiModal(id = null) {
  const p = id ? S.parti(id) : null;
  const yeni = !p;
  modalAc({
    baslik: yeni ? 'Yeni Kesim Partisi' : 'Partiyi Düzenle', ikon: '✂️', genislik: 'genis',
    govde: `
      <div class="parti-ust">
        <div class="alan pu-gorsel">
          <label>Ürün Görseli <span class="ip">(opsiyonel)</span></label>
          <div id="f-gorsel"></div>
          <div class="yardim">Ürünü listelerde gözle tanımak için fotoğraf ekleyin.</div>
        </div>
        <div class="pu-alanlar">
          <div class="form-izgara" style="grid-template-columns:1fr 1fr 1fr">
            ${alan('Kesim Kodu *', `<input id="f-kod" value="${esc(p?.kod || '')}" placeholder="örn. K-1024" autocomplete="off">`)}
            ${alan('Model / Ürün', `<input id="f-model" value="${esc(p?.model || '')}" placeholder="örn. Slim Fit Erkek">`)}
            ${alan('Renk / Yıkama', `<input id="f-renk" value="${esc(p?.renk || '')}" placeholder="örn. Koyu Mavi">`)}
          </div>
          <div class="form-izgara" style="grid-template-columns:1fr 1fr 1fr;margin-top:14px">
            ${alan('Kesim Adedi *', `<input id="f-kesim" type="number" min="0" step="1" value="${p?.kesimAdet ?? ''}" placeholder="0">`, 'Üretime giren toplam adet')}
            ${alan('Kesim Tarihi', `<input id="f-tarih" type="date" value="${p?.kesimTarihi || bugunISO()}">`)}
            ${alan('Birim Maliyet <span class="ip">(opsiyonel)</span>', `<input id="f-maliyet" type="number" min="0" step="0.01" value="${p?.birimMaliyet ?? ''}" placeholder="0,00">`, 'Bir adet ürünün maliyeti')}
          </div>
        </div>
      </div>
      <div style="margin-top:14px">${alan('Not', `<textarea id="f-not" placeholder="Kumaş, fason atölye, teslim notu...">${esc(p?.not || '')}</textarea>`)}</div>`,
    altHtml: `<button class="btn" data-kapat>Vazgeç</button>
              <button class="btn btn-ana" data-kaydet>💾 ${yeni ? 'Partiyi Oluştur' : 'Kaydet'}</button>`,
    onMount(m) {
      // Eski kayitlarda tek boy (buyuk) 'gorsel' alanindaydi; onu tam boy sayiyoruz
      const gorselAl = gorselAlaniKur(m.querySelector('#f-gorsel'), {
        kucuk: p?.gorsel || '', tam: p?.gorselTam || ''
      });
      m.querySelector('[data-kaydet]').onclick = () => {
        const kod = m.querySelector('#f-kod').value.trim();
        const kesim = tam(m.querySelector('#f-kesim').value, 0);
        if (!kod) return toast('Kesim kodu zorunludur.', 'bad');
        if (kesim <= 0) return toast('Kesim adedi 0’dan büyük olmalı.', 'bad');
        const cakisma = S.V.partiler.find(x => x.kod.toLowerCase() === kod.toLowerCase() && x.id !== id);
        if (cakisma) return toast('Bu kesim kodu zaten var: ' + kod, 'bad');
        const o = {
          kod, model: m.querySelector('#f-model').value.trim(), renk: m.querySelector('#f-renk').value.trim(),
          kesimAdet: kesim, kesimTarihi: m.querySelector('#f-tarih').value || bugunISO(),
          birimMaliyet: sayi(m.querySelector('#f-maliyet').value, 0), not: m.querySelector('#f-not').value.trim()
        };
        const g = gorselAl();
        if (g.degisti) {
          o.gorsel = g.kucuk;      // listelerde gorunen minik hal, kayitla birlikte tasinir
          o.gorselTam = g.tam;     // tam boy: yerel; bulut baglandiginda dosya deposuna gider
          o.gorselDosya = '';      // depodaki eski dosya varsa gecersiz kaldi
        }
        if (yeni) S.ekle('partiler', Object.assign({
          durum: 'uretimde', gelenAdet: 0, fireAdet: 0,
          paketAdet: 0, seriSayisi: 0, seriler: [], seriDagitim: 'dagit',
          seriManuel: false, uretimTarihi: ''
        }, o));
        else S.duzenle('partiler', id, o);
        modalKapat();
        toast(yeni ? 'Parti oluşturuldu: ' + kod : 'Parti güncellendi.', 'ok');
      };
    }
  });
}

/* ================= URETIM GIRISI / PAKETLEME ================= */
export function paketlemeModal(id) {
  const p = S.parti(id); if (!p) return;
  const dahaOnce = p.durum === 'paketlendi';
  const dagitilmis = dahaOnce ? (S.partiKonum(p).magaza + S.partiKonum(p).eticaret + S.partiKonum(p).satilan + S.partiKonum(p).zayi) : 0;

  modalAc({
    baslik: (dahaOnce ? 'Üretim / Paketleme Bilgisini Düzenle' : 'Üretimden Giriş ve Paketleme') + ' · ' + p.kod,
    ikon: '📦', genislik: 'genis',
    govde: `
      <div class="kart" style="background:#f7f9fd;box-shadow:none;margin-bottom:16px">
        <div class="kart-gov" style="display:flex;gap:16px;align-items:center;flex-wrap:wrap;padding:12px 16px">
          ${p.gorsel ? `<div>${gorselKutucuk(p.gorsel, 52, true)}</div>` : ''}
          <div><div class="kucuk silik">Kesim Kodu</div><div class="kalin">${esc(p.kod)}</div></div>
          <div><div class="kucuk silik">Model</div><div class="kalin">${esc(p.model || '-')}</div></div>
          <div><div class="kucuk silik">Kesime Giren</div><div class="kalin num">${N(p.kesimAdet)} adet</div></div>
        </div>
      </div>

      <fieldset class="grup"><legend>1 · Üretimden Gelen</legend>
        <div class="form-izgara" style="grid-template-columns:1fr 1fr 1fr">
          ${alan('Elime Ulaşan Adet *', `<input id="f-gelen" type="number" min="0" step="1" value="${p.gelenAdet || ''}" placeholder="0">`, 'Fason/atölyeden dönen toplam')}
          ${alan('Fire / Hatalı Adet', `<input id="f-fire" type="number" min="0" step="1" value="${p.fireAdet || ''}" placeholder="0">`, 'Gelenlerin içindeki hatalı')}
          ${alan('Üretim Tarihi', `<input id="f-utarih" type="date" value="${p.uretimTarihi || bugunISO()}">`)}
        </div>
        <div id="ozet-uretim" style="margin-top:12px"></div>
      </fieldset>

      <fieldset class="grup" style="margin-top:14px"><legend>2 · Paketleme</legend>
        <div class="form-izgara" style="grid-template-columns:1fr 1fr">
          ${alan('Kaçlı Paketlendi? *', `<input id="f-paket" type="number" min="1" step="1" value="${p.paketAdet || ''}" placeholder="örn. 8">`, 'Bir seride kaç adet ürün var')}
          ${alan('Seri Sayısı', `<div class="satir" style="flex-wrap:nowrap">
              <input id="f-seri" type="number" min="0" step="1" value="${p.seriSayisi || ''}" placeholder="0">
              <button class="btn btn-k" id="f-oto" title="Otomatik hesapla">🔄 Oto</button>
            </div>`, 'Otomatik hesaplanır, elle değiştirebilirsiniz')}
        </div>
        <div style="margin-top:13px">${alan('Tam pakete girmeyen artan adetler ne olsun?', `<div class="secim-grup" style="grid-template-columns:1fr 1fr">
          <div class="secim" data-secim="dagitim" data-deger="dagit">
            <span class="em">➕</span>Serilere Dağıt
            <span class="kucuk">artan adetler bazı serilere eklenir, açıkta ürün kalmaz</span></div>
          <div class="secim" data-secim="dagitim" data-deger="birak">
            <span class="em">📤</span>Seri Dışı Bıraksın
            <span class="kucuk">artan adetler stoğa hiç girmez</span></div>
        </div>`)}</div>
        <div id="ozet-paket" style="margin-top:12px"></div>
      </fieldset>
      ${dahaOnce && dagitilmis > 0 ? `<div class="kucuk" style="margin-top:12px;color:var(--warn);font-weight:600">
        ⚠️ Bu partiden ${N(dagitilmis)} seri zaten dağıtıldı/satıldı. Seri sayısını bunun altına düşüremezsiniz.</div>` : ''}`,
    altHtml: `<button class="btn" data-kapat>Vazgeç</button>
              <button class="btn btn-ok" data-kaydet>✅ ${dahaOnce ? 'Kaydet' : 'Paketlemeyi Tamamla'}</button>`,
    onMount(m) {
      const gelenI = m.querySelector('#f-gelen'), fireI = m.querySelector('#f-fire'),
        paketI = m.querySelector('#f-paket'), seriI = m.querySelector('#f-seri');
      let elleDegisti = !!p.seriManuel;
      let dagitim = p.seriDagitim === 'birak' ? 'birak' : 'dagit';

      const kucukGorsel = m.querySelector('.tn');
      if (kucukGorsel && p.gorsel) kucukGorsel.onclick = () => gorselAc(p);

      const hesapla = () => {
        const gelen = tam(gelenI.value), fire = tam(fireI.value), paket = tam(paketI.value);
        const saglam = Math.max(0, gelen - fire);
        const eksik = Math.max(0, (p.kesimAdet || 0) - gelen);
        const toplamKayip = eksik + fire;
        const oran = p.kesimAdet ? (toplamKayip / p.kesimAdet) * 100 : 0;
        m.querySelector('#ozet-uretim').innerHTML = gelen <= 0
          ? '<div class="kucuk silik">Elinize ulaşan adedi girin; sağlam ürün ve fire oranı otomatik hesaplansın.</div>'
          : `
          <div class="satir kucuk" style="gap:18px">
            <span>Sağlam ürün: <b class="num">${N(saglam)}</b> adet</span>
            <span class="silik">·</span>
            <span>Eksik gelen: <b class="num">${N(eksik)}</b></span>
            <span class="silik">·</span>
            <span>Toplam fire: <b class="num" style="color:var(--bad)">${N(toplamKayip)}</b> adet
              (<b style="color:${oran > 5 ? 'var(--bad)' : 'var(--ok)'}">%${N(oran)}</b>)</span>
          </div>`;

        const oto = S.otoSeri(saglam, paket);
        if (!elleDegisti) seriI.value = oto || '';
        const seri = tam(seriI.value);
        const kap = m.querySelector('#ozet-paket');

        if (paket <= 0 || saglam <= 0) {
          kap.innerHTML = '<div class="kucuk silik">Sağlam adet ve paket boyunu girin, seriler otomatik hesaplansın.</div>';
          return;
        }

        if (dagitim === 'dagit') {
          const komp = S.seriDagit(saglam, seri);
          const toplam = komp.reduce((t, x) => t + x.adet * x.sayi, 0);
          kap.innerHTML = !komp.length
            ? '<div class="kucuk" style="color:var(--bad)">Seri sayısı 0’dan büyük olmalı.</div>'
            : `<div class="kucuk" style="line-height:1.9">
                <div>Toplam <b class="num" style="color:var(--brand);font-size:15px">${N(seri)} seri</b>
                  = <b class="num">${N(toplam)}</b> adet
                  ${seri > saglam ? `<span style="color:var(--bad);font-weight:700"> · seri sayısı sağlam üründen fazla!</span>` : ''}</div>
                <div>${komp.map(x => `<span class="rz ${x.adet === paket ? 'rz-gri' : 'rz-mor'}" style="margin-right:6px">
                  ${N(x.sayi)} seri × ${N(x.adet)} adet</span>`).join('')}</div>
                <div style="color:var(--ok);font-weight:600">✅ Seri dışı kalan yok — tüm sağlam ürün seriye girdi.</div>
              </div>`;
        } else {
          const artan = saglam - seri * paket;
          kap.innerHTML = `<div class="kucuk" style="line-height:1.9">
              <div>Otomatik: <b class="num">${N(oto)}</b> seri ·
                Girilen: <b class="num" style="color:var(--brand)">${N(seri)}</b> seri × ${N(paket)} adet =
                <b class="num">${N(seri * paket)}</b> adet</div>
              ${artan > 0 ? `<div style="color:var(--warn);font-weight:700">⚠️ Seri dışı kalan: ${N(artan)} adet — bu ürünler stoğa girmez.</div>`
              : artan < 0 ? `<div style="color:var(--bad);font-weight:700">Sağlam üründen ${N(-artan)} adet fazla!</div>`
              : `<div style="color:var(--ok);font-weight:600">✅ Tam bölündü, artan yok.</div>`}
            </div>`;
        }
      };

      [gelenI, fireI, paketI].forEach(i => i.addEventListener('input', hesapla));
      seriI.addEventListener('input', () => { elleDegisti = true; hesapla(); });
      m.querySelector('#f-oto').onclick = e => { e.preventDefault(); elleDegisti = false; hesapla(); };
      secimKur(m, 'dagitim', dagitim, v => { dagitim = v; hesapla(); });
      hesapla();

      m.querySelector('[data-kaydet]').onclick = () => {
        const gelen = tam(gelenI.value), fire = tam(fireI.value), paket = tam(paketI.value), seri = tam(seriI.value);
        const saglam = Math.max(0, gelen - fire);
        if (gelen <= 0) return toast('Elinize ulaşan adedi girin.', 'bad');
        if (fire > gelen) return toast('Fire adedi, gelen adetten fazla olamaz.', 'bad');
        if (paket <= 0) return toast('Kaçlı paketlendiğini girin.', 'bad');
        if (seri <= 0) return toast('Seri sayısı 0’dan büyük olmalı.', 'bad');
        if (seri > saglam) return toast(`Seri sayısı sağlam üründen (${N(saglam)}) fazla olamaz.`, 'bad');
        if (dagitim === 'birak' && seri * paket > saglam)
          return toast(`${N(seri)} × ${N(paket)} = ${N(seri * paket)} adet, sağlam üründen (${N(saglam)}) fazla.`, 'bad');
        if (seri < dagitilmis) return toast(`Seri sayısı ${N(dagitilmis)}’den az olamaz (dağıtılmış/satılmış).`, 'bad');

        const komp = dagitim === 'dagit' ? S.seriDagit(saglam, seri) : [{ adet: paket, sayi: seri }];
        if (!komp.length) return toast('Seri dağılımı hesaplanamadı.', 'bad');
        const taban = komp[0].adet;

        S.duzenle('partiler', p.id, {
          gelenAdet: gelen, fireAdet: fire, paketAdet: taban, seriSayisi: seri,
          seriler: komp, seriDagitim: dagitim,
          seriManuel: elleDegisti, uretimTarihi: m.querySelector('#f-utarih').value || bugunISO(),
          durum: 'paketlendi'
        });
        modalKapat();
        const ek = komp.length > 1 ? ` (${komp.map(x => N(x.sayi) + '×' + paketYazi(x.adet)).join(' + ')})` : '';
        toast(`${p.kod}: ${N(seri)} seri${ek} depoya alındı.`, 'ok');
      };
    }
  });
}

/* ================= HIZLI DAGITIM ================= */
export function dagitimModal(id) {
  const p = S.parti(id); if (!p || p.durum !== 'paketlendi') return;
  const k = S.partiKonum(p);
  modalAc({
    baslik: 'Sevk / Dağıtım · ' + p.kod, ikon: '🚚', genislik: 'genis',
    govde: `
      <div class="satir" style="margin-bottom:14px;gap:12px">
        ${p.gorsel ? gorselKutucuk(p.gorsel, 44) : ''}
        <div class="kucuk silik">
          Seriyi bir yerden diğerine aktarın. Toplam <b>${N(p.seriSayisi)}</b> seri ·
          <b>${N(S.partiToplamAdet(p))}</b> adet
          ${S.karisikMi(p)
            ? `<br><span style="color:var(--mor);font-weight:700">Karışık paketleme: ${esc(S.seriYazi(p))}</span>`
            : ` (1 seri = ${N(p.paketAdet)} adet)`}
        </div>
      </div>
      <div class="form-izgara" style="grid-template-columns:1fr 1fr">
        <div>${alan('Nereden', konumSecimHtml('kaynak', k, 'depo'))}</div>
        <div>${alan('Nereye', konumSecimHtml('hedef', k, 'magaza'))}</div>
      </div>
      <div class="form-izgara" style="grid-template-columns:1fr 1fr;margin-top:14px">
        ${alan('Seri Adedi *', `<input id="f-seri" type="number" min="1" step="1" placeholder="0">`, `<span id="f-mevcut"></span>`)}
        ${alan('Tarih', `<input id="f-tarih" type="date" value="${bugunISO()}">`)}
      </div>
      <div style="margin-top:14px">${alan('Not', `<input id="f-not" placeholder="opsiyonel">`)}</div>`,
    altHtml: `<button class="btn" data-kapat>Vazgeç</button><button class="btn btn-ana" data-kaydet>🚚 Aktar</button>`,
    onMount(m) {
      let kaynak = 'depo', hedef = 'magaza';
      const yenile = () => {
        m.querySelector('#f-mevcut').innerHTML =
          `${KONUMLAR[kaynak].ad}’da mevcut: <b>${N(k[kaynak])}</b> seri`;
      };
      secimKur(m, 'kaynak', kaynak, v => { kaynak = v; if (hedef === v) { hedef = Object.keys(KONUMLAR).find(x => x !== v); secimKur(m, 'hedef', hedef); } yenile(); });
      secimKur(m, 'hedef', hedef, v => { hedef = v; if (kaynak === v) { kaynak = Object.keys(KONUMLAR).find(x => x !== v); secimKur(m, 'kaynak', kaynak); } yenile(); });
      yenile();
      m.querySelector('[data-kaydet]').onclick = () => {
        const seri = tam(m.querySelector('#f-seri').value);
        if (kaynak === hedef) return toast('Kaynak ve hedef aynı olamaz.', 'bad');
        if (seri <= 0) return toast('Seri adedi girin.', 'bad');
        if (seri > k[kaynak]) return toast(`${KONUMLAR[kaynak].ad}’da sadece ${N(k[kaynak])} seri var.`, 'bad');
        S.ekle('hareketler', {
          partiId: p.id, tip: 'transfer', kaynak, hedef, seri,
          tarih: m.querySelector('#f-tarih').value || bugunISO(),
          not: m.querySelector('#f-not').value.trim()
        });
        modalKapat();
        toast(`${N(seri)} seri ${KONUMLAR[kaynak].ad} → ${KONUMLAR[hedef].ad}`, 'ok');
      };
    }
  });
}

/* ================= SATIS ================= */
export function satisModal(partiId = null, kaynakOn = null) {
  const uygunlar = S.V.partiler.filter(p => p.durum === 'paketlendi' && S.partiStokta(p) > 0);
  if (!uygunlar.length && !partiId) {
    return toast('Satılabilecek stok yok. Önce partiyi paketleyin.', 'warn');
  }
  let p = partiId ? S.parti(partiId) : uygunlar[0];
  let kaynak = kaynakOn || 'depo';

  modalAc({
    baslik: 'Yeni Satış', ikon: '💰', genislik: 'genis',
    govde: `
      ${musteriDatalist()}
      <fieldset class="grup"><legend>1 · Ürün</legend>
        <div class="form-izgara" style="grid-template-columns:1fr">
          ${alan('Parti / Kesim Kodu *', `<select id="f-parti">${
            (partiId ? [p] : uygunlar).map(x => `<option value="${x.id}" ${x.id === p.id ? 'selected' : ''}>${esc(x.kod)}${x.model ? ' — ' + esc(x.model) : ''} (${N(S.partiStokta(x))} seri stokta)</option>`).join('')
          }</select>`)}
        </div>
        <div id="f-parti-bilgi" style="margin-top:10px"></div>
        <div style="margin-top:12px">${alan('Nereden satılıyor?', `<div id="f-konum"></div>`)}</div>
        <div class="form-izgara" style="grid-template-columns:1fr 1fr;margin-top:12px">
          ${alan('Seri Adedi *', `<input id="f-seri" type="number" min="1" step="1" placeholder="0">`, `<span id="f-mevcut"></span>`)}
          ${alan('Satış Tarihi', `<input id="f-tarih" type="date" value="${bugunISO()}">`)}
        </div>
      </fieldset>

      <fieldset class="grup" style="margin-top:14px"><legend>2 · Müşteri ve Fiyat</legend>
        <div class="form-izgara" style="grid-template-columns:1fr">
          ${alan('Müşteri *', `<input id="f-musteri" list="dl-musteri" placeholder="İsim yazın (yoksa otomatik eklenir)" autocomplete="off">`)}
        </div>
        <div class="form-izgara" style="grid-template-columns:1.1fr 1fr 1fr;margin-top:12px">
          ${alan('Fiyat Türü', `<select id="f-fturu"><option value="seri">Seri başı fiyat</option><option value="adet">Adet başı fiyat</option></select>`)}
          ${alan('Birim Fiyat *', `<input id="f-birim" type="number" min="0" step="0.01" placeholder="0,00">`)}
          ${alan('Toplam Tutar', `<input id="f-toplam" type="number" min="0" step="0.01" placeholder="0,00">`, 'Otomatik hesaplanır')}
        </div>
        <div id="f-hesapozet" class="kucuk silik" style="margin-top:8px"></div>
      </fieldset>

      <fieldset class="grup" style="margin-top:14px"><legend>3 · Ödeme Şekli</legend>
        ${odemeSecimHtml('nakit')}
        <div id="f-odeme-ek" style="margin-top:12px"></div>
      </fieldset>
      <div style="margin-top:14px">${alan('Not', `<input id="f-not" placeholder="opsiyonel">`)}</div>`,
    altHtml: `<button class="btn" data-kapat>Vazgeç</button><button class="btn btn-ok" data-kaydet>💰 Satışı Kaydet</button>`,
    onMount(m) {
      const partiS = m.querySelector('#f-parti'), seriI = m.querySelector('#f-seri'),
        birimI = m.querySelector('#f-birim'), toplamI = m.querySelector('#f-toplam'),
        fturuS = m.querySelector('#f-fturu');
      let odeme = 'nakit', toplamElle = false;

      const partiBilgiYenile = () => {
        const kap = m.querySelector('#f-parti-bilgi');
        kap.innerHTML = `<div class="satir" style="gap:11px;background:#f7f9fd;border-radius:9px;padding:8px 11px">
          ${p.gorsel ? gorselKutucuk(p.gorsel, 40, true) : ''}
          <div class="kucuk">
            <b>${esc(p.kod)}</b>${p.model ? ' · ' + esc(p.model) : ''}${p.renk ? ' · ' + esc(p.renk) : ''}
            <div class="silik">${N(p.seriSayisi)} seri · ${N(S.partiToplamAdet(p))} adet ·
              ${S.karisikMi(p)
                ? `<span style="color:var(--mor);font-weight:700">karışık: ${esc(S.seriYazi(p))}</span>`
                : `${paketYazi(p.paketAdet)} paket`}</div>
          </div></div>`;
        const g = kap.querySelector('.tn');
        if (g && p.gorsel) g.onclick = () => gorselAc(p);
      };
      const konumYenile = () => {
        partiBilgiYenile();
        const k = S.partiKonum(p);
        if ((k[kaynak] || 0) <= 0) kaynak = Object.keys(KONUMLAR).find(x => k[x] > 0) || 'depo';
        m.querySelector('#f-konum').innerHTML = konumSecimHtml('kaynak', k, kaynak);
        secimKur(m.querySelector('#f-konum'), 'kaynak', kaynak, v => { kaynak = v; mevcutYenile(); });
        mevcutYenile();
      };
      const mevcutYenile = () => {
        const k = S.partiKonum(p);
        m.querySelector('#f-mevcut').innerHTML = `${KONUMLAR[kaynak].ad}’da <b>${N(k[kaynak] || 0)}</b> seri var · ${N(S.konumAdet(p)[kaynak] || 0)} adet`;
        hesapla();
      };
      const hesapla = () => {
        const seri = tam(seriI.value), birim = sayi(birimI.value);
        const miktar = fturuS.value === 'seri' ? seri : seri * (p.paketAdet || 0);
        if (!toplamElle) toplamI.value = (miktar * birim) ? (miktar * birim).toFixed(2) : '';
        const toplam = sayi(toplamI.value);
        const adet = seri * (p.paketAdet || 0);
        m.querySelector('#f-hesapozet').innerHTML = seri > 0
          ? `${N(seri)} seri = <b>${N(adet)} adet</b> · Toplam: <b style="color:var(--ok);font-size:14px">${TL(toplam)}</b>
             ${adet ? ` · Adet başı ${TL(toplam / adet)}` : ''}`
          : '';
      };
      const odemeEkYenile = () => {
        const kap = m.querySelector('#f-odeme-ek');
        if (odeme === 'vadeli') {
          kap.innerHTML = `<div class="form-izgara" style="grid-template-columns:1fr 2fr">
            ${alan('Vade Tarihi <span class="ip">(opsiyonel)</span>', `<input id="f-vade" type="date">`)}
            <div class="alan"><label>&nbsp;</label><div class="kucuk" style="padding-top:9px;color:var(--warn);font-weight:600">
              📅 Tutar müşterinin açık hesabına borç olarak yazılır.</div></div></div>`;
        } else if (odeme === 'cek') {
          kap.innerHTML = `<div class="form-izgara" style="grid-template-columns:1fr 1fr 1fr">
              ${alan('Vade Tarihi *', `<input id="f-cvade" type="date">`)}
              ${alan('Banka', `<input id="f-cbanka" placeholder="örn. Ziraat">`)}
              ${alan('Çek No', `<input id="f-cno" placeholder="opsiyonel">`)}
            </div>
            <div class="kucuk" style="margin-top:9px;color:var(--brand);font-weight:600">
              🧾 Çek kaydı otomatik oluşturulur ve vade yaklaştığında hatırlatılır.</div>`;
        } else {
          kap.innerHTML = `<div class="kucuk" style="color:var(--ok);font-weight:600">
            ✅ Tutar ${odeme === 'nakit' ? 'nakit kasaya' : 'banka hesabına'} peşin gelir olarak işlenir.</div>`;
        }
      };

      partiS.onchange = () => { p = S.parti(partiS.value); konumYenile(); };
      [seriI, birimI].forEach(i => i.addEventListener('input', () => { toplamElle = false; hesapla(); }));
      fturuS.onchange = () => { toplamElle = false; hesapla(); };
      toplamI.addEventListener('input', () => { toplamElle = true; hesapla(); });
      secimKur(m, 'odeme', odeme, v => { odeme = v; odemeEkYenile(); });
      konumYenile(); odemeEkYenile();

      m.querySelector('[data-kaydet]').onclick = () => {
        const seri = tam(seriI.value);
        const mevcut = S.partiKonum(p)[kaynak] || 0;
        const ad = m.querySelector('#f-musteri').value.trim();
        const toplam = sayi(toplamI.value);
        const tarih = m.querySelector('#f-tarih').value || bugunISO();
        if (seri <= 0) return toast('Seri adedi girin.', 'bad');
        if (seri > mevcut) return toast(`${KONUMLAR[kaynak].ad}’da sadece ${N(mevcut)} seri var.`, 'bad');
        if (!ad) return toast('Müşteri adı girin.', 'bad');
        if (toplam <= 0) return toast('Tutar 0’dan büyük olmalı.', 'bad');
        let cvade = '';
        if (odeme === 'cek') {
          cvade = m.querySelector('#f-cvade').value;
          if (!cvade) return toast('Çek vade tarihini girin.', 'bad');
        }
        S.topluIslem(() => {
          const mid = S.musteriBulVeyaEkle(ad);
          const hid = yeniId('h');
          let cekId = null;
          if (odeme === 'cek') {
            cekId = S.ekle('cekler', {
              yon: 'alinan', kisi: S.musteriAd(mid), musteriId: mid,
              banka: m.querySelector('#f-cbanka').value.trim(), cekNo: m.querySelector('#f-cno').value.trim(),
              tutar: toplam, vadeTarihi: cvade, durum: 'bekliyor', hesap: 'banka',
              not: 'Satış · ' + p.kod, satisId: hid
            }).id;
          }
          S.ekle('hareketler', {
            id: hid, partiId: p.id, tip: 'satis', kaynak, seri, tarih,
            musteriId: mid, fiyatTuru: fturuS.value, birimFiyat: sayi(birimI.value),
            tutar: toplam, odemeTipi: odeme,
            vadeTarihi: odeme === 'vadeli' ? (m.querySelector('#f-vade')?.value || '') : (odeme === 'cek' ? cvade : ''),
            cekId, not: m.querySelector('#f-not').value.trim()
          });
        });
        modalKapat();
        toast(`Satış kaydedildi: ${N(seri)} seri · ${TL(toplam)}`, 'ok');
      };
    }
  });
}

/* ================= IADE ================= */
export function iadeModal(satisId) {
  const h = S.V.hareketler.find(x => x.id === satisId); if (!h) return;
  const p = S.parti(h.partiId);
  const kalan = (Number(h.seri) || 0) - S.iadeEdilen(satisId);
  if (kalan <= 0) return toast('Bu satışın tamamı iade edilmiş.', 'warn');
  const birimTutar = (Number(h.tutar) || 0) / (Number(h.seri) || 1);

  modalAc({
    baslik: 'Satış İadesi · ' + (p?.kod || ''), ikon: '↩️',
    govde: `
      <div class="kucuk silik" style="margin-bottom:14px">
        ${S.musteriAd(h.musteriId)} · ${trTarih(h.tarih)} · ${N(h.seri)} seri · ${TL(h.tutar)}
        <br>İade edilebilir: <b>${N(kalan)}</b> seri
      </div>
      <div class="form-izgara" style="grid-template-columns:1fr 1fr">
        ${alan('İade Seri Adedi *', `<input id="f-seri" type="number" min="1" max="${kalan}" step="1" value="${kalan}">`)}
        ${alan('Tarih', `<input id="f-tarih" type="date" value="${bugunISO()}">`)}
      </div>
      <div style="margin-top:14px">${alan('Ürün nereye girsin?', konumSecimHtml('hedef', null, 'depo'))}</div>
      <div style="margin-top:14px">${alan('Para iadesi nasıl olsun?', `<div class="secim-grup">
        <div class="secim secili" data-secim="ise" data-deger="borctan"><span class="em">📉</span>Borçtan Düş<span class="kucuk">açık hesabı azalt</span></div>
        <div class="secim" data-secim="ise" data-deger="nakit"><span class="em">💵</span>Nakit İade<span class="kucuk">kasadan çıkar</span></div>
        <div class="secim" data-secim="ise" data-deger="havale"><span class="em">🏦</span>Havale İade<span class="kucuk">bankadan çıkar</span></div>
        <div class="secim" data-secim="ise" data-deger="yok"><span class="em">🚫</span>Para Hareketi Yok</div>
      </div>`)}</div>
      <div id="f-ozet" class="kucuk" style="margin-top:12px"></div>`,
    altHtml: `<button class="btn" data-kapat>Vazgeç</button><button class="btn btn-ana" data-kaydet>↩️ İadeyi Kaydet</button>`,
    onMount(m) {
      let hedef = 'depo', ise = 'borctan';
      const seriI = m.querySelector('#f-seri');
      const yenile = () => {
        const s = tam(seriI.value);
        m.querySelector('#f-ozet').innerHTML = `İade tutarı: <b>${TL(s * birimTutar)}</b>`;
      };
      secimKur(m, 'hedef', hedef, v => hedef = v);
      secimKur(m, 'ise', ise, v => ise = v);
      seriI.addEventListener('input', yenile); yenile();
      m.querySelector('[data-kaydet]').onclick = () => {
        const s = tam(seriI.value);
        if (s <= 0 || s > kalan) return toast(`1 ile ${N(kalan)} arasında bir değer girin.`, 'bad');
        S.ekle('hareketler', {
          partiId: p.id, tip: 'iade', hedef, seri: s, satisId,
          musteriId: h.musteriId, tutar: s * birimTutar, iadeSekli: ise,
          tarih: m.querySelector('#f-tarih').value || bugunISO()
        });
        modalKapat();
        toast(`${N(s)} seri iade alındı.`, 'ok');
      };
    }
  });
}

/* ================= ZAYI / STOK DUSUMU ================= */
export function zayiModal(partiId) {
  const p = S.parti(partiId); if (!p) return;
  const k = S.partiKonum(p);
  modalAc({
    baslik: 'Stok Düşümü (Zayi / Numune) · ' + p.kod, ikon: '⚠️',
    govde: `
      <div class="kucuk silik" style="margin-bottom:14px">Satılmadan stoktan çıkan seriler (numune, hasar, hediye vb.).</div>
      <div style="margin-bottom:14px">${alan('Nereden', konumSecimHtml('kaynak', k, 'depo'))}</div>
      <div class="form-izgara" style="grid-template-columns:1fr 1fr">
        ${alan('Seri Adedi *', `<input id="f-seri" type="number" min="1" step="1" placeholder="0">`)}
        ${alan('Tarih', `<input id="f-tarih" type="date" value="${bugunISO()}">`)}
      </div>
      <div style="margin-top:14px">${alan('Sebep', `<input id="f-not" placeholder="örn. numune / hasarlı">`)}</div>`,
    altHtml: `<button class="btn" data-kapat>Vazgeç</button><button class="btn btn-teh" data-kaydet>Stoktan Düş</button>`,
    onMount(m) {
      let kaynak = 'depo';
      secimKur(m, 'kaynak', kaynak, v => kaynak = v);
      m.querySelector('[data-kaydet]').onclick = () => {
        const s = tam(m.querySelector('#f-seri').value);
        if (s <= 0) return toast('Seri adedi girin.', 'bad');
        if (s > k[kaynak]) return toast(`${KONUMLAR[kaynak].ad}’da ${N(k[kaynak])} seri var.`, 'bad');
        S.ekle('hareketler', {
          partiId: p.id, tip: 'zayi', kaynak, seri: s,
          tarih: m.querySelector('#f-tarih').value || bugunISO(),
          not: m.querySelector('#f-not').value.trim()
        });
        modalKapat(); toast('Stoktan düşüldü.', 'ok');
      };
    }
  });
}

/* ================= MUSTERI ================= */
export function musteriModal(id = null) {
  const mu = id ? S.musteri(id) : null;
  modalAc({
    baslik: mu ? 'Müşteriyi Düzenle' : 'Yeni Müşteri', ikon: '👤',
    govde: `<div class="form-izgara" style="grid-template-columns:1fr 1fr">
        ${alan('Ad / Firma *', `<input id="f-ad" value="${esc(mu?.ad || '')}" placeholder="örn. Mehmet Tekstil">`)}
        ${alan('Telefon', `<input id="f-tel" value="${esc(mu?.telefon || '')}" placeholder="05..">`)}
      </div>
      <div style="margin-top:14px">${alan('Adres', `<input id="f-adres" value="${esc(mu?.adres || '')}">`)}</div>
      <div style="margin-top:14px">${alan('Not', `<textarea id="f-not">${esc(mu?.not || '')}</textarea>`)}</div>`,
    altHtml: `<button class="btn" data-kapat>Vazgeç</button><button class="btn btn-ana" data-kaydet>💾 Kaydet</button>`,
    onMount(m) {
      m.querySelector('[data-kaydet]').onclick = () => {
        const ad = m.querySelector('#f-ad').value.trim();
        if (!ad) return toast('Ad zorunludur.', 'bad');
        const o = {
          ad, telefon: m.querySelector('#f-tel').value.trim(),
          adres: m.querySelector('#f-adres').value.trim(), not: m.querySelector('#f-not').value.trim()
        };
        if (mu) S.duzenle('musteriler', mu.id, o);
        else S.ekle('musteriler', o);
        modalKapat(); toast('Kaydedildi.', 'ok');
      };
    }
  });
}

/* ================= TAHSILAT ================= */
export function tahsilatModal(musteriId = null) {
  const bakiye = musteriId ? S.musteriBakiye(musteriId) : null;
  modalAc({
    baslik: 'Tahsilat (Müşteriden Ödeme Al)', ikon: '🤝',
    govde: `${musteriDatalist()}
      ${alan('Müşteri *', `<input id="f-musteri" list="dl-musteri" value="${musteriId ? esc(S.musteriAd(musteriId)) : ''}" placeholder="İsim yazın">`)}
      ${bakiye ? `<div class="kucuk" style="margin:8px 0 14px;color:${bakiye.kalan > 0 ? 'var(--bad)' : 'var(--ok)'};font-weight:700">
        Güncel borç: ${TL(bakiye.kalan)}${bakiye.cekte > 0 ? ` · Çekte: ${TL(bakiye.cekte)}` : ''}</div>` : '<div style="height:14px"></div>'}
      <div class="form-izgara" style="grid-template-columns:1fr 1fr">
        ${alan('Tutar *', `<input id="f-tutar" type="number" min="0" step="0.01" placeholder="0,00" ${bakiye && bakiye.kalan > 0 ? `value="${bakiye.kalan.toFixed(2)}"` : ''}>`)}
        ${alan('Tarih', `<input id="f-tarih" type="date" value="${bugunISO()}">`)}
      </div>
      <div style="margin-top:14px">${alan('Ödeme Şekli', `<div class="secim-grup">
        <div class="secim secili" data-secim="tip" data-deger="nakit"><span class="em">💵</span>Nakit</div>
        <div class="secim" data-secim="tip" data-deger="havale"><span class="em">🏦</span>Havale / EFT</div>
        <div class="secim" data-secim="tip" data-deger="cek"><span class="em">🧾</span>Çek</div>
      </div>`)}</div>
      <div id="f-cek-ek" style="margin-top:12px"></div>
      <div style="margin-top:14px">${alan('Not', `<input id="f-not" placeholder="opsiyonel">`)}</div>`,
    altHtml: `<button class="btn" data-kapat>Vazgeç</button><button class="btn btn-ok" data-kaydet>🤝 Tahsilatı Kaydet</button>`,
    onMount(m) {
      let tip = 'nakit';
      const ekYenile = () => {
        m.querySelector('#f-cek-ek').innerHTML = tip !== 'cek' ? '' : `
          <div class="form-izgara" style="grid-template-columns:1fr 1fr 1fr">
            ${alan('Çek Vade Tarihi *', `<input id="f-cvade" type="date">`)}
            ${alan('Banka', `<input id="f-cbanka">`)}
            ${alan('Çek No', `<input id="f-cno">`)}
          </div>`;
      };
      secimKur(m, 'tip', tip, v => { tip = v; ekYenile(); });
      ekYenile();
      m.querySelector('[data-kaydet]').onclick = () => {
        const ad = m.querySelector('#f-musteri').value.trim();
        const tutar = sayi(m.querySelector('#f-tutar').value);
        const tarih = m.querySelector('#f-tarih').value || bugunISO();
        if (!ad) return toast('Müşteri seçin.', 'bad');
        if (tutar <= 0) return toast('Tutar girin.', 'bad');
        let cvade = '';
        if (tip === 'cek') { cvade = m.querySelector('#f-cvade').value; if (!cvade) return toast('Çek vade tarihi girin.', 'bad'); }
        S.topluIslem(() => {
          const mid = S.musteriBulVeyaEkle(ad);
          if (tip === 'cek') {
            S.ekle('cekler', {
              yon: 'alinan', kisi: S.musteriAd(mid), musteriId: mid,
              banka: m.querySelector('#f-cbanka').value.trim(), cekNo: m.querySelector('#f-cno').value.trim(),
              tutar, vadeTarihi: cvade, durum: 'bekliyor', hesap: 'banka',
              not: 'Tahsilat çeki'
            });
          }
          S.ekle('tahsilatlar', {
            musteriId: mid, tarih, tutar, tip,
            not: m.querySelector('#f-not').value.trim()
          });
        });
        modalKapat(); toast('Tahsilat kaydedildi: ' + TL(tutar), 'ok');
      };
    }
  });
}

/* ================= CEK ================= */
export function cekModal(id = null, yonOn = 'alinan') {
  const c = id ? S.cek(id) : null;
  const yon0 = c ? c.yon : yonOn;
  modalAc({
    baslik: c ? 'Çeki Düzenle' : 'Yeni Çek', ikon: '🧾', genislik: 'genis',
    govde: `${musteriDatalist()}
      <div style="margin-bottom:14px">${alan('Çek Türü', `<div class="secim-grup">
        <div class="secim ${yon0 === 'alinan' ? 'secili' : ''}" data-secim="yon" data-deger="alinan">
          <span class="em">📥</span>Aldığım Çek<span class="kucuk">tahsil edeceğim</span></div>
        <div class="secim ${yon0 === 'verilen' ? 'secili' : ''}" data-secim="yon" data-deger="verilen">
          <span class="em">📤</span>Verdiğim Çek<span class="kucuk">ödeyeceğim</span></div>
      </div>`)}</div>
      <div class="form-izgara" style="grid-template-columns:1.4fr 1fr 1fr">
        ${alan('<span id="lbl-kisi">Kimden</span> *', `<input id="f-kisi" list="dl-musteri" value="${esc(c?.kisi || '')}" placeholder="Kişi / firma adı">`)}
        ${alan('Banka', `<input id="f-banka" value="${esc(c?.banka || '')}" placeholder="örn. Ziraat">`)}
        ${alan('Çek No', `<input id="f-no" value="${esc(c?.cekNo || '')}">`)}
      </div>
      <div class="form-izgara" style="grid-template-columns:1fr 1fr;margin-top:14px">
        ${alan('Tutar *', `<input id="f-tutar" type="number" min="0" step="0.01" value="${c?.tutar ?? ''}" placeholder="0,00">`)}
        ${alan('Vade Tarihi *', `<input id="f-vade" type="date" value="${c?.vadeTarihi || ''}">`)}
      </div>
      <div style="margin-top:14px">${alan('Not', `<input id="f-not" value="${esc(c?.not || '')}" placeholder="opsiyonel">`)}</div>`,
    altHtml: `<button class="btn" data-kapat>Vazgeç</button><button class="btn btn-ana" data-kaydet>💾 Kaydet</button>`,
    onMount(m) {
      let yon = yon0;
      const etiket = () => m.querySelector('#lbl-kisi').textContent = yon === 'alinan' ? 'Kimden Aldım' : 'Kime Verdim';
      secimKur(m, 'yon', yon, v => { yon = v; etiket(); }); etiket();
      m.querySelector('[data-kaydet]').onclick = () => {
        const kisi = m.querySelector('#f-kisi').value.trim();
        const tutar = sayi(m.querySelector('#f-tutar').value);
        const vade = m.querySelector('#f-vade').value;
        if (!kisi) return toast('Kişi / firma adı girin.', 'bad');
        if (tutar <= 0) return toast('Tutar girin.', 'bad');
        if (!vade) return toast('Vade tarihi girin.', 'bad');
        const o = {
          yon, kisi, banka: m.querySelector('#f-banka').value.trim(),
          cekNo: m.querySelector('#f-no').value.trim(), tutar, vadeTarihi: vade,
          not: m.querySelector('#f-not').value.trim()
        };
        if (c) S.duzenle('cekler', c.id, o);
        else S.ekle('cekler', Object.assign({
          durum: 'bekliyor', hesap: 'banka',
          musteriId: yon === 'alinan'
            ? (S.V.musteriler.find(x => x.ad.toLowerCase() === kisi.toLowerCase()) || {}).id || null : null
        }, o));
        modalKapat(); toast('Çek kaydedildi.', 'ok');
      };
    }
  });
}

export function cekKapatModal(id) {
  const c = S.cek(id); if (!c) return;
  const alinan = c.yon === 'alinan';
  modalAc({
    baslik: alinan ? 'Çeki Tahsil Et' : 'Çeki Öde', ikon: alinan ? '📥' : '📤',
    govde: `<div class="kucuk silik" style="margin-bottom:14px">
        ${esc(c.kisi)} · ${trTarih(c.vadeTarihi)} · <b style="color:var(--ink);font-size:15px">${TL(c.tutar)}</b>
      </div>
      <div>${alan(alinan ? 'Para nereye girdi?' : 'Para nereden çıktı?', hesapSecimHtml('hesap', c.hesap || 'banka'))}</div>
      <div style="margin-top:14px">${alan('İşlem Tarihi', `<input id="f-tarih" type="date" value="${bugunISO()}">`)}</div>`,
    altHtml: `<button class="btn" data-kapat>Vazgeç</button>
      <button class="btn" data-karsiliksiz>🚫 Karşılıksız</button>
      ${alinan ? '<button class="btn" data-ciro>🔁 Ciro Et</button>' : ''}
      <button class="btn btn-ok" data-tamam>${alinan ? '📥 Tahsil Edildi' : '📤 Ödendi'}</button>`,
    onMount(m) {
      let hesap = c.hesap || 'banka';
      secimKur(m, 'hesap', hesap, v => hesap = v);
      const ciroBtn = m.querySelector('[data-ciro]');
      if (ciroBtn) ciroBtn.onclick = () => { modalKapat(); ciroModal(id); };
      m.querySelector('[data-tamam]').onclick = () => {
        S.duzenle('cekler', c.id, {
          durum: alinan ? 'tahsil' : 'odendi', hesap,
          kapanisTarihi: m.querySelector('#f-tarih').value || bugunISO()
        });
        modalKapat(); toast(alinan ? 'Çek tahsil edildi.' : 'Çek ödendi.', 'ok');
      };
      m.querySelector('[data-karsiliksiz]').onclick = async () => {
        if (!await onay('Çek karşılıksız olarak işaretlensin mi?', { onayYazi: 'Evet' })) return;
        S.duzenle('cekler', c.id, { durum: 'karsiliksiz', kapanisTarihi: bugunISO() });
        modalKapat(); toast('Karşılıksız olarak işaretlendi.', 'warn');
      };
    }
  });
}

/* ================= CEK CIROSU (alinan ceki baskasina verme) ================= */
/**
 * Alinan bir ceki tahsil etmeyi beklemeden baska birine (tedarikci, fasoncu vb.)
 * devretmek. Para kasadan gecmedigi icin bakiye degismez; istenirse alim
 * gider olarak da kaydedilir (kasaDefteri birbirini goturen cift kayit uretir).
 */
export function ciroModal(id) {
  const c = S.cek(id); if (!c) return;
  if (c.yon !== 'alinan') return toast('Sadece aldığınız çekler ciro edilebilir.', 'warn');
  if (c.durum !== 'bekliyor') return toast('Sadece bekleyen çekler ciro edilebilir.', 'warn');

  modalAc({
    baslik: 'Çeki Ciro Et · Başkasına Devret', ikon: '🔁', genislik: 'genis',
    govde: `${musteriDatalist()}
      <div class="kart" style="background:#f7f9fd;box-shadow:none;margin-bottom:16px">
        <div class="kart-gov" style="display:flex;gap:26px;flex-wrap:wrap;padding:12px 16px">
          <div><div class="kucuk silik">Çeki Veren</div><div class="kalin">${esc(c.kisi || '-')}</div></div>
          <div><div class="kucuk silik">Banka / No</div><div class="kalin">${esc(c.banka || '-')}${c.cekNo ? ' · ' + esc(c.cekNo) : ''}</div></div>
          <div><div class="kucuk silik">Vade</div><div class="kalin num">${trTarih(c.vadeTarihi)}</div></div>
          <div><div class="kucuk silik">Tutar</div><div class="kalin num" style="color:var(--ok);font-size:16px">${TL(c.tutar)}</div></div>
        </div>
      </div>

      <fieldset class="grup"><legend>1 · Çeki Kime Verdiniz?</legend>
        <div class="form-izgara" style="grid-template-columns:2fr 1fr">
          ${alan('Kişi / Firma *', `<input id="f-kime" list="dl-musteri" placeholder="örn. Yılmaz Kumaşçılık" autocomplete="off">`,
            'Çeki devrettiğiniz tedarikçi / kişi')}
          ${alan('Ciro Tarihi', `<input id="f-ctarih" type="date" value="${bugunISO()}">`)}
        </div>
      </fieldset>

      <fieldset class="grup" style="margin-top:14px"><legend>2 · Bu Çekle Ne Aldınız?</legend>
        <div style="margin-bottom:13px">${alan('Gider olarak da kaydedilsin mi?', `<div class="secim-grup" style="grid-template-columns:1fr 1fr">
          <div class="secim secili" data-secim="gider" data-deger="evet">
            <span class="em">🧾</span>Evet, Gider Yaz
            <span class="kucuk">alım gider raporlarında görünsün</span></div>
          <div class="secim" data-secim="gider" data-deger="hayir">
            <span class="em">🚫</span>Hayır, Sadece Ciro
            <span class="kucuk">gideri daha önce yazdıysanız</span></div>
        </div>`)}</div>
        <div id="f-gider-ek">
          <div class="form-izgara" style="grid-template-columns:1fr 2fr">
            ${alan('Gider Kategorisi', `<select id="f-kat">${GIDER_KATEGORILERI.map(x => `<option>${esc(x)}</option>`).join('')}</select>`)}
            ${alan('Açıklama', `<input id="f-ack" placeholder="örn. Mart ayı kumaş alımı">`)}
          </div>
          <div class="kucuk" style="margin-top:9px;color:var(--brand);font-weight:600">
            💡 Para kasanızdan çıkmadığı için nakit/banka bakiyeniz değişmez.
            Gider defterine, birbirini götüren bir gelir + gider satırı yazılır; böylece
            alım gider raporlarında görünür ama kasa şişmez.</div>
        </div>
      </fieldset>

      <div style="margin-top:14px">${alan('Not', `<input id="f-not" placeholder="opsiyonel">`)}</div>
      <div class="kucuk" style="margin-top:12px;color:var(--warn);font-weight:600">
        ⚠️ Çek "Ciro Edildi" olarak kapanır ve alacaklarınızdan düşer.
        Karşılıksız çıkarsa Çek Takibi'nden <b>Ciroyu Geri Al</b> diyebilirsiniz.</div>`,
    altHtml: `<button class="btn" data-kapat>Vazgeç</button>
              <button class="btn btn-ana" data-kaydet>🔁 Ciro Et</button>`,
    onMount(m) {
      let gider = 'evet';
      const ekYenile = () => m.querySelector('#f-gider-ek').style.display = gider === 'evet' ? '' : 'none';
      secimKur(m, 'gider', gider, v => { gider = v; ekYenile(); });
      ekYenile();

      m.querySelector('[data-kaydet]').onclick = () => {
        const kime = m.querySelector('#f-kime').value.trim();
        if (!kime) return toast('Çeki kime verdiğinizi yazın.', 'bad');
        const tarih = m.querySelector('#f-ctarih').value || bugunISO();
        S.duzenle('cekler', c.id, {
          durum: 'ciro', kapanisTarihi: tarih, ciroTarihi: tarih, ciroKime: kime,
          ciroGider: gider === 'evet',
          ciroKategori: gider === 'evet' ? m.querySelector('#f-kat').value : '',
          ciroAciklama: gider === 'evet' ? m.querySelector('#f-ack').value.trim() : '',
          ciroNot: m.querySelector('#f-not').value.trim()
        });
        modalKapat();
        toast(`Çek ${kime} adına ciro edildi: ${TL(c.tutar)}`, 'ok');
      };
    }
  });
}

/** Ciroyu geri alir; cek tekrar "bekliyor" olur, ciro gider/gelir kaydi silinir */
export async function ciroGeriAl(id) {
  const c = S.cek(id); if (!c || c.durum !== 'ciro') return;
  const ok = await onay(`Çek ${c.ciroKime || '-'} cirosundan geri alınsın mı?`, {
    onayYazi: 'Evet, geri al', tehlike: false,
    aciklama: 'Çek tekrar "Bekliyor" durumuna döner, ciroyla oluşan gelir/gider kaydı silinir.'
  });
  if (!ok) return;
  S.duzenle('cekler', c.id, {
    durum: 'bekliyor', kapanisTarihi: '', ciroTarihi: '', ciroKime: '',
    ciroGider: false, ciroKategori: '', ciroAciklama: '', ciroNot: ''
  });
  toast('Ciro geri alındı, çek tekrar bekliyor.', 'ok');
}

/* ================= BULUT SENKRON BILGISI ================= */
export function senkronBilgiModal({ durum, atolye, zaman, simdiEsitle, cakismalariTemizle }) {
  const d = durum;
  const renk = d.durum === 'bekliyor' ? 'var(--ok)'
    : d.durum === 'cevrimdisi' ? 'var(--warn)'
    : d.durum === 'hata' ? 'var(--bad)' : 'var(--brand)';
  const aciklama = {
    bekliyor: 'Bu cihazdaki kayıtlar bulutla eşit.',
    calisiyor: 'Kayıtlar şu anda gönderiliyor / alınıyor.',
    cevrimdisi: 'Sunucuya ulaşılamıyor. Girdiğiniz kayıtlar sırada bekliyor, ' +
                'bağlantı gelince kendiliğinden gönderilecek.',
    hata: 'Eşitleme sırasında bir sorun oldu.'
  }[d.durum] || '';

  modalAc({
    baslik: 'Bulut Durumu', ikon: '☁️', genislik: 'dar',
    govde: `
      <div class="ozet-satir"><span>Durum</span>
        <b style="color:${renk}">${esc({ bekliyor: 'Eşitlendi', calisiyor: 'Eşitleniyor', cevrimdisi: 'Çevrimdışı', hata: 'Hata' }[d.durum] || d.durum)}</b></div>
      <div class="ozet-satir"><span>Atölye</span><b>${esc((atolye && atolye.ad) || '-')}</b></div>
      <div class="ozet-satir"><span>Son eşitleme</span><b>${esc(zaman)}</b></div>
      <div class="ozet-satir"><span>Bekleyen kayıt</span>
        <b style="color:${d.bekleyen ? 'var(--warn)' : 'var(--ok)'}">${N(d.bekleyen)}</b></div>
      <div class="kucuk silik" style="margin-top:12px;line-height:1.6">${esc(aciklama)}</div>
      ${d.sonHata ? `<div class="kucuk" style="margin-top:9px;color:var(--bad)">${esc(d.sonHata)}</div>` : ''}
      ${d.cakisanlar.length ? `
        <div style="margin-top:15px;border:1px solid var(--warn);border-left:3px solid var(--warn);
             border-radius:9px;padding:12px 14px;background:var(--warn-soft)">
          <div class="kalin kucuk" style="color:var(--warn);margin-bottom:6px">
            ⚠️ ${N(d.cakisanlar.length)} kaydı başkası da değiştirdi</div>
          <div class="kucuk" style="line-height:1.6">
            ${d.cakisanlar.slice(0, 8).map(c => esc(c.kod)).join(', ')}
            ${d.cakisanlar.length > 8 ? ' ve diğerleri' : ''}
            <br><b>Sizin değişikliğiniz korundu</b> ve buluta gönderildi.
            Ötekinin girdiği hali görmek isterseniz o kişiyle konuşun.
          </div>
          <button class="btn btn-k" data-cakisma-tamam style="margin-top:9px">Anladım</button>
        </div>` : ''}`,
    altHtml: `<button class="btn" data-kapat>Kapat</button>
              <button class="btn btn-ana" data-esitle>🔄 Şimdi Eşitle</button>`,
    onMount(m) {
      m.querySelector('[data-esitle]').onclick = async e => {
        e.target.disabled = true;
        e.target.textContent = 'Eşitleniyor…';
        await simdiEsitle();
        modalKapat();
        toast('Eşitleme tamamlandı.', 'ok');
      };
      const ct = m.querySelector('[data-cakisma-tamam]');
      if (ct) ct.onclick = () => { cakismalariTemizle(); modalKapat(); };
    }
  });
}

/* ================= KASA: GELIR / GIDER ================= */
export function kasaModal(tip = 'gider', id = null) {
  const k = id ? S.V.kasa.find(x => x.id === id) : null;
  const t0 = k ? k.tip : tip;
  modalAc({
    baslik: k ? 'Kaydı Düzenle' : (t0 === 'gelir' ? 'Yeni Gelir' : 'Yeni Gider'), ikon: t0 === 'gelir' ? '📈' : '📉',
    govde: `
      <div style="margin-bottom:14px">${alan('İşlem Türü', `<div class="secim-grup">
        <div class="secim ${t0 === 'gelir' ? 'secili' : ''}" data-secim="tip" data-deger="gelir"><span class="em">📈</span>Gelir</div>
        <div class="secim ${t0 === 'gider' ? 'secili' : ''}" data-secim="tip" data-deger="gider"><span class="em">📉</span>Gider</div>
      </div>`)}</div>
      <div class="form-izgara" style="grid-template-columns:1fr 1fr">
        ${alan('Kategori', `<select id="f-kat"></select>`)}
        ${alan('Tutar *', `<input id="f-tutar" type="number" min="0" step="0.01" value="${k?.tutar ?? ''}" placeholder="0,00">`)}
      </div>
      <div style="margin-top:14px">${alan('Açıklama', `<input id="f-ack" value="${esc(k?.aciklama || '')}" placeholder="örn. Mart kumaş alımı">`)}</div>
      <div class="form-izgara" style="grid-template-columns:2fr 1fr;margin-top:14px">
        <div>${alan('Hesap', hesapSecimHtml('hesap', k?.hesap || 'nakit'))}</div>
        ${alan('Tarih', `<input id="f-tarih" type="date" value="${k?.tarih || bugunISO()}">`)}
      </div>`,
    altHtml: `<button class="btn" data-kapat>Vazgeç</button><button class="btn btn-ana" data-kaydet>💾 Kaydet</button>`,
    onMount(m) {
      let tipS = t0, hesap = k?.hesap || 'nakit';
      const katS = m.querySelector('#f-kat');
      const katYenile = () => {
        const liste = tipS === 'gelir' ? GELIR_KATEGORILERI : GIDER_KATEGORILERI;
        katS.innerHTML = liste.map(x => `<option ${k?.kategori === x ? 'selected' : ''}>${esc(x)}</option>`).join('');
      };
      secimKur(m, 'tip', tipS, v => { tipS = v; katYenile(); });
      secimKur(m, 'hesap', hesap, v => hesap = v);
      katYenile();
      m.querySelector('[data-kaydet]').onclick = () => {
        const tutar = sayi(m.querySelector('#f-tutar').value);
        if (tutar <= 0) return toast('Tutar girin.', 'bad');
        const o = {
          tip: tipS, kategori: katS.value, tutar, hesap,
          aciklama: m.querySelector('#f-ack').value.trim(),
          tarih: m.querySelector('#f-tarih').value || bugunISO()
        };
        if (k) S.duzenle('kasa', k.id, o);
        else S.ekle('kasa', o);
        modalKapat(); toast('Kaydedildi.', 'ok');
      };
    }
  });
}
