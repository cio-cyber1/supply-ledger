/* ===== Üretim / Partiler ===== */
import { esc, TL, N, trTarih, nrm, bosDurum, modalAc, modalKapat, onay, toast, csvYap,
  gorselKutucuk, gorselBuyut, paketYazi } from '../util.js';
import * as S from '../store.js';
import { gorselAc } from '../gorsel.js';
import * as depo from '../depo.js';
import { KONUMLAR, ODEME_TIPLERI } from '../store.js';
import * as I from '../islemler.js';

let filtre = { q: '', durum: 'hepsi' };

function dagilimBar(p) {
  const k = S.partiKonum(p);
  const t = (p.seriSayisi || 0) - k.zayi;
  if (t <= 0) return '<span class="silik kucuk">-</span>';
  const y = v => (v / t) * 100;
  return `<div style="min-width:120px">
    <div class="bar" title="Depo ${k.depo} · Mağaza ${k.magaza} · E-Tic ${k.eticaret} · Satılan ${k.satilan}">
      <span class="bar-depo" style="width:${y(k.depo)}%"></span>
      <span class="bar-magaza" style="width:${y(k.magaza)}%"></span>
      <span class="bar-eticaret" style="width:${y(k.eticaret)}%"></span>
      <span class="bar-satilan" style="width:${y(k.satilan)}%"></span>
    </div></div>`;
}

export function partiDetayModal(id) {
  const p = S.parti(id); if (!p) return;
  const k = S.partiKonum(p);
  const ka = S.konumAdet(p);
  const hs = S.partiHareketleri(id);
  const satislar = hs.filter(h => h.tip === 'satis');
  const ciro = satislar.reduce((s, h) => s + S.satisTutar(h), 0);
  const maliyet = (Number(p.birimMaliyet) || 0) * (Number(p.kesimAdet) || 0);
  const pak = p.durum === 'paketlendi';

  const hareketAd = h => {
    if (h.tip === 'transfer') return `🚚 ${KONUMLAR[h.kaynak].ad} → ${KONUMLAR[h.hedef].ad}`;
    if (h.tip === 'satis') return `💰 Satış · ${esc(S.musteriAd(h.musteriId))} <span class="silik">(${KONUMLAR[h.kaynak].ad})</span>`;
    if (h.tip === 'iade') return `↩️ İade · ${esc(S.musteriAd(h.musteriId))} → ${KONUMLAR[h.hedef].ad}`;
    if (h.tip === 'zayi') return `⚠️ Zayi · ${KONUMLAR[h.kaynak].ad}`;
    return h.tip;
  };

  modalAc({
    baslik: 'Parti Detayı · ' + p.kod, ikon: '👖', genislik: 'cokgenis',
    govde: `
      <div class="izgara i4" style="margin-bottom:16px">
        <div class="kpi"><div class="kpi-ust">✂️ Kesim</div><div class="kpi-deger">${N(p.kesimAdet)}</div>
          <div class="kpi-alt">${trTarih(p.kesimTarihi)}</div></div>
        <div class="kpi ${S.fireOrani(p) > 5 ? 'bad' : 'ok'}"><div class="kpi-ust">⚠️ Fire</div>
          <div class="kpi-deger">${N(S.toplamFire(p))}</div>
          <div class="kpi-alt">Oran <b>%${N(S.fireOrani(p))}</b> · Sağlam <b>${N(S.saglamAdet(p))}</b></div></div>
        <div class="kpi mor"><div class="kpi-ust">📦 Seri</div>
          <div class="kpi-deger">${pak ? N(p.seriSayisi) : '-'}</div>
          <div class="kpi-alt">${pak
            ? `${S.karisikMi(p) ? esc(S.seriYazi(p)) : paketYazi(p.paketAdet) + ' paket'} · <b>${N(S.partiToplamAdet(p))}</b> adet${p.seriManuel ? ' · elle düzenlendi' : ''}`
            : 'Henüz paketlenmedi'}</div></div>
        <div class="kpi ok"><div class="kpi-ust">💰 Ciro</div><div class="kpi-deger">${TL(ciro)}</div>
          <div class="kpi-alt">${maliyet ? `Maliyet <b>${TL(maliyet)}</b> · Kâr <b style="color:${ciro - maliyet >= 0 ? 'var(--ok)' : 'var(--bad)'}">${TL(ciro - maliyet)}</b>` : `${N(k.satilan)} seri satıldı`}</div></div>
      </div>

      <div class="izgara i2" style="margin-bottom:16px">
        <div class="kart"><div class="kart-bas"><h3>Parti Bilgileri</h3></div><div class="kart-gov">
          ${p.gorsel ? `<div style="margin-bottom:12px;text-align:center">
            <img class="tn tn-buyuk" src="${p.gorsel}" alt="" title="Büyütmek için tıklayın">
            <div class="kucuk silik" style="margin-top:5px">Büyütmek için tıklayın</div></div>` : ''}
          <div class="ozet-satir"><span>Model</span><b>${esc(p.model || '-')}</b></div>
          <div class="ozet-satir"><span>Renk / Yıkama</span><b>${esc(p.renk || '-')}</b></div>
          <div class="ozet-satir"><span>Durum</span><b>${pak ? '<span class="rz rz-yesil">Paketlendi</span>' : '<span class="rz rz-sari">Üretimde</span>'}</b></div>
          <div class="ozet-satir"><span>Elime ulaşan</span><b>${N(p.gelenAdet)} adet</b></div>
          <div class="ozet-satir"><span>Birim maliyet</span><b>${p.birimMaliyet ? TL(p.birimMaliyet) : '-'}</b></div>
          ${p.not ? `<div class="ozet-satir"><span>Not</span><b style="font-weight:500;text-align:right;max-width:60%">${esc(p.not)}</b></div>` : ''}
        </div></div>
        <div class="kart"><div class="kart-bas"><h3>Seri Dağılımı</h3></div><div class="kart-gov">
          ${pak ? `
            ${Object.entries(KONUMLAR).map(([kk, v]) => `<div class="ozet-satir">
              <span>${v.ikon} ${v.ad}</span><b>${N(k[kk])} seri <span class="silik" style="font-weight:400">· ${N(ka[kk])} adet</span></b></div>`).join('')}
            <div class="ozet-satir"><span>✅ Satılan</span><b>${N(k.satilan)} seri <span class="silik" style="font-weight:400">· ${N(ka.satilan)} adet</span></b></div>
            ${k.zayi ? `<div class="ozet-satir"><span>⚠️ Zayi</span><b>${N(k.zayi)} seri <span class="silik" style="font-weight:400">· ${N(ka.zayi)} adet</span></b></div>` : ''}
            <div class="ozet-satir toplam"><span>Toplam</span><b>${N(p.seriSayisi)} seri · ${N(S.partiToplamAdet(p))} adet</b></div>
            <div class="kucuk silik" style="margin-top:9px;line-height:1.7">
              Seri yapısı: ${S.seriKompozisyon(p).map(x => `<span class="rz ${x.adet === p.paketAdet ? 'rz-gri' : 'rz-mor'}" style="margin-right:5px">${N(x.sayi)} seri × ${N(x.adet)} adet</span>`).join('')}
              ${S.seriDisiAdet(p) > 0
                ? `<div style="color:var(--warn);font-weight:700;margin-top:5px">⚠️ Seri dışı kalan: ${N(S.seriDisiAdet(p))} adet (stokta sayılmaz)</div>`
                : `<div style="color:var(--ok);font-weight:600;margin-top:5px">✅ Seri dışı kalan yok</div>`}
              ${S.karisikMi(p) ? `<div style="margin-top:5px">Dolu seriler (${paketYazi(S.seriKompozisyon(p).slice(-1)[0].adet)}) konum listesinde önce depoda sayılır.</div>` : ''}
            </div>`
      : '<div class="bos-durum kucuk">Parti henüz paketlenmedi.</div>'}
        </div></div>
      </div>

      <div class="kart"><div class="kart-bas"><h3>Hareket Geçmişi (${hs.length})</h3></div>
        <div class="kart-gov sifir">
        ${hs.length ? `<div class="tablo-sar" style="max-height:320px"><table class="tbl"><thead><tr>
          <th>Tarih</th><th class="mob-bas">İşlem</th><th class="sag">Seri</th><th class="sag">Tutar</th>
          <th>Ödeme</th><th>Not</th><th class="mob-eylem"></th>
        </tr></thead><tbody>
        ${hs.map(h => `<tr>
          <td class="kucuk silik num">${trTarih(h.tarih)}</td>
          <td>${hareketAd(h)}</td>
          <td class="sag num kalin">${N(h.seri)}</td>
          <td class="sag num">${h.tutar ? TL(h.tutar) : '-'}</td>
          <td>${h.odemeTipi ? `<span class="rz rz-gri">${ODEME_TIPLERI[h.odemeTipi].ikon} ${ODEME_TIPLERI[h.odemeTipi].ad}</span>` : ''}</td>
          <td class="kucuk silik">${esc(h.not || '')}</td>
          <td class="sag"><button class="btn btn-xs" data-hsil="${h.id}" title="Bu hareketi sil">🗑</button></td>
        </tr>`).join('')}</tbody></table></div>` : bosDurum('📋', 'Hareket yok')}
        </div></div>`,
    altHtml: `
      <button class="btn sol btn-teh" data-sil>🗑 Partiyi Sil</button>
      <button class="btn" data-duzenle>✏️ Düzenle</button>
      ${pak ? `<button class="btn" data-zayi>⚠️ Zayi</button>
               <button class="btn" data-paketle>📦 Üretim Bilgisi</button>
               <button class="btn" data-dagit>🚚 Sevk / Dağıt</button>
               <button class="btn btn-ok" data-satis>💰 Satış</button>`
      : `<button class="btn btn-ok" data-paketle>📦 Üretimden Giriş Yap</button>`}`,
    onMount(m) {
      const bGorsel = m.querySelector('.tn-buyuk');
      if (bGorsel) bGorsel.onclick = () => gorselAc(p);
      m.querySelector('[data-duzenle]').onclick = () => { modalKapat(); I.partiModal(id); };
      m.querySelector('[data-paketle]').onclick = () => { modalKapat(); I.paketlemeModal(id); };
      const b = s => m.querySelector(s);
      if (b('[data-dagit]')) b('[data-dagit]').onclick = () => { modalKapat(); I.dagitimModal(id); };
      if (b('[data-satis]')) b('[data-satis]').onclick = () => { modalKapat(); I.satisModal(id); };
      if (b('[data-zayi]')) b('[data-zayi]').onclick = () => { modalKapat(); I.zayiModal(id); };
      b('[data-sil]').onclick = async () => {
        if (!await onay(`"${p.kod}" partisi ve tüm hareketleri silinecek.`,
          { onayYazi: 'Evet, sil', aciklama: 'Bu işlem geri alınamaz.' })) return;
        S.partiSil(id); modalKapat(); toast('Parti silindi.', 'ok');
      };
      m.querySelectorAll('[data-hsil]').forEach(x => x.onclick = async () => {
        if (!await onay('Bu hareket silinsin mi?', { onayYazi: 'Sil' })) return;
        S.hareketSil(x.dataset.hsil);
        modalKapat(); partiDetayModal(id);
      });
    }
  });
}

export default {
  baslik: 'Üretim / Partiler',
  ustHtml: () => `<button class="btn" data-e="disa">⬇ Excel</button>
                  <button class="btn btn-ana" data-e="yeni">✂️ Yeni Kesim Partisi</button>`,
  ustOlay: {
    yeni: () => I.partiModal(),
    disa: async () => {
      const b = ['Kod', 'Model', 'Renk', 'Durum', 'Kesim Tarihi', 'Kesim Adet', 'Gelen Adet', 'Fire', 'Fire %',
        'Paket Adedi', 'Seri Yapisi', 'Seri', 'Toplam Adet', 'Seri Disi Adet',
        'Depo', 'Magaza', 'E-Ticaret', 'Satilan', 'Ciro'];
      const r = S.V.partiler.map(p => {
        const k = S.partiKonum(p);
        const ciro = S.V.hareketler.filter(h => h.tip === 'satis' && h.partiId === p.id).reduce((s, h) => s + S.satisTutar(h), 0);
        return [p.kod, p.model, p.renk, p.durum === 'paketlendi' ? 'Paketlendi' : 'Uretimde', p.kesimTarihi,
        p.kesimAdet, p.gelenAdet, S.toplamFire(p), S.fireOrani(p).toFixed(1), p.paketAdet,
        S.seriKompozisyon(p).map(x => x.sayi + 'x' + x.adet).join(' + '), p.seriSayisi,
        S.partiToplamAdet(p), S.seriDisiAdet(p),
        k.depo, k.magaza, k.eticaret, k.satilan, ciro.toFixed(2)];
      });
      const r2 = await depo.csvKaydet('partiler.csv', csvYap(b, r));
      if (r2.ok) toast('Excel dosyası kaydedildi.', 'ok');
    }
  },

  ciz(kap) {
    const hepsi = S.V.partiler.slice().sort((a, b) => String(b.kesimTarihi).localeCompare(String(a.kesimTarihi)));
    const q = nrm(filtre.q);
    const liste = hepsi.filter(p =>
      (filtre.durum === 'hepsi' || p.durum === filtre.durum) &&
      (!q || nrm(p.kod).includes(q) || nrm(p.model).includes(q) || nrm(p.renk).includes(q)));

    const uretimdeSayi = hepsi.filter(p => p.durum === 'uretimde').length;
    const toplamKesim = hepsi.reduce((s, p) => s + (Number(p.kesimAdet) || 0), 0);
    // Fire orani sadece uretimden girisi yapilmis partiler uzerinden hesaplanir
    const paketliler = hepsi.filter(p => p.durum === 'paketlendi');
    const fireBaz = paketliler.reduce((s, p) => s + (Number(p.kesimAdet) || 0), 0);
    const toplamFire = paketliler.reduce((s, p) => s + S.toplamFire(p), 0);

    kap.innerHTML = `
      <div class="izgara i4" style="margin-bottom:16px">
        <div class="kpi"><div class="kpi-ust">📋 Toplam Parti</div><div class="kpi-deger">${N(hepsi.length)}</div>
          <div class="kpi-alt"><b>${N(uretimdeSayi)}</b> üretimde · <b>${N(hepsi.length - uretimdeSayi)}</b> paketlendi</div></div>
        <div class="kpi mor"><div class="kpi-ust">✂️ Kesilen Ürün</div><div class="kpi-deger">${N(toplamKesim)}</div>
          <div class="kpi-alt">adet (tüm partiler)</div></div>
        <div class="kpi ${fireBaz && (toplamFire / fireBaz) * 100 > 5 ? 'bad' : 'ok'}">
          <div class="kpi-ust">⚠️ Toplam Fire</div><div class="kpi-deger">${N(toplamFire)}</div>
          <div class="kpi-alt">Ortalama oran <b>%${N(fireBaz ? (toplamFire / fireBaz) * 100 : 0)}</b> <span class="silik">(giriş yapılanlarda)</span></div></div>
        <div class="kpi ok"><div class="kpi-ust">📦 Üretilen Seri</div>
          <div class="kpi-deger">${N(hepsi.reduce((s, p) => s + (p.durum === 'paketlendi' ? (Number(p.seriSayisi) || 0) : 0), 0))}</div>
          <div class="kpi-alt">paketlenmiş toplam</div></div>
      </div>

      <div class="arac">
        <div class="ara-kutu"><span class="ara-ikon">🔍</span>
          <input id="ara" placeholder="Kesim kodu, model veya renk ara..." value="${esc(filtre.q)}"></div>
        <select class="filtre" id="f-durum">
          <option value="hepsi" ${filtre.durum === 'hepsi' ? 'selected' : ''}>Tüm Durumlar</option>
          <option value="uretimde" ${filtre.durum === 'uretimde' ? 'selected' : ''}>🏭 Üretimde</option>
          <option value="paketlendi" ${filtre.durum === 'paketlendi' ? 'selected' : ''}>📦 Paketlendi</option>
        </select>
        <span class="silik kucuk" style="margin-left:auto">${N(liste.length)} parti listeleniyor</span>
      </div>

      <div class="kart"><div class="kart-gov sifir">
      ${liste.length ? `<div class="tablo-sar"><table class="tbl"><thead><tr>
        <th style="width:52px" class="mob-gorsel"></th>
        <th class="mob-bas">Kesim Kodu</th><th class="mob-bas">Model / Renk</th><th>Durum</th>
        <th class="sag">Kesim</th><th class="sag">Gelen</th><th class="sag">Fire</th>
        <th data-kisa="Paket">Paketleme</th><th class="sag">Seri</th>
        <th class="mob-gizle">Dağılım</th><th class="sag">Stok</th><th class="sag">Ciro</th>
        <th class="mob-eylem"></th>
      </tr></thead><tbody>
      ${liste.map(p => {
      const k = S.partiKonum(p);
      const ciro = S.V.hareketler.filter(h => h.tip === 'satis' && h.partiId === p.id).reduce((s, h) => s + S.satisTutar(h), 0);
      const fo = S.fireOrani(p);
      const sd = S.seriDisiAdet(p);
      return `<tr class="tikla" data-ac="${p.id}">
        <td data-gor="${p.id}">${gorselKutucuk(p.gorsel, 38, !!p.gorsel)}</td>
        <td><span class="kod">${esc(p.kod)}</span></td>
        <td><div class="kalin">${esc(p.model || '-')}</div>
            ${p.renk ? `<div class="kucuk silik">${esc(p.renk)}</div>` : ''}</td>
        <td>${p.durum === 'paketlendi' ? '<span class="rz rz-yesil">Paketlendi</span>' : '<span class="rz rz-sari">Üretimde</span>'}</td>
        <td class="sag num">${N(p.kesimAdet)}</td>
        <td class="sag num">${p.gelenAdet ? N(p.gelenAdet) : '-'}</td>
        <td class="sag num" style="color:${fo > 5 ? 'var(--bad)' : 'var(--ink-2)'}">${p.durum === 'paketlendi' ? N(S.toplamFire(p)) + ' <span class="kucuk">(%' + N(fo) + ')</span>' : '-'}</td>
        <td class="num kucuk">${p.durum !== 'paketlendi' ? '<span class="silik">-</span>'
          : S.karisikMi(p)
            ? S.seriKompozisyon(p).map(x => `<span class="rz ${x.adet === p.paketAdet ? 'rz-gri' : 'rz-mor'}" style="margin:1px 3px 1px 0">${N(x.sayi)}×${paketYazi(x.adet)}</span>`).join('')
            : `<span class="rz rz-gri">${paketYazi(p.paketAdet)}</span>`}
          ${sd > 0 ? `<div style="color:var(--warn);font-weight:700">seri dışı ${N(sd)} adet</div>` : ''}</td>
        <td class="sag num kalin" style="color:var(--brand)">${p.seriSayisi ? N(p.seriSayisi) : '-'}
          ${p.durum === 'paketlendi' ? `<div class="kucuk silik" style="font-weight:400">${N(S.partiToplamAdet(p))} adet</div>` : ''}</td>
        <td>${dagilimBar(p)}</td>
        <td class="sag num kalin">${p.durum === 'paketlendi' ? N(k.depo + k.magaza + k.eticaret) : '-'}</td>
        <td class="sag num">${ciro ? TL(ciro) : '-'}</td>
        <td class="sag" style="white-space:nowrap">
          ${p.durum === 'uretimde'
          ? `<button class="btn btn-xs btn-ok" data-paketle="${p.id}">📦 Giriş</button>`
          : `<button class="btn btn-xs" data-dagit="${p.id}">🚚</button>
               <button class="btn btn-xs btn-ok" data-satis="${p.id}">💰</button>`}
        </td></tr>`;
    }).join('')}
      </tbody></table></div>
      <div class="mini-lgn" style="padding:11px 14px;border-top:1px solid var(--line-2)">
        <span><i style="background:${KONUMLAR.depo.renk}"></i>Depo</span>
        <span><i style="background:${KONUMLAR.magaza.renk}"></i>Mağaza</span>
        <span><i style="background:${KONUMLAR.eticaret.renk}"></i>E-Ticaret</span>
        <span><i style="background:#0f9d63"></i>Satılan</span>
      </div>`
        : bosDurum('✂️', filtre.q || filtre.durum !== 'hepsi' ? 'Sonuç bulunamadı' : 'Henüz parti yok',
          filtre.q ? 'Farklı bir arama deneyin.' : 'İlk kesim partinizi ekleyerek başlayın.',
          '<button class="btn btn-ana" data-yeni2>✂️ Yeni Kesim Partisi</button>')}
      </div></div>`;

    const ara = kap.querySelector('#ara');
    if (ara) ara.oninput = () => { filtre.q = ara.value; this.ciz(kap); kap.querySelector('#ara').focus(); };
    const fd = kap.querySelector('#f-durum');
    if (fd) fd.onchange = () => { filtre.durum = fd.value; this.ciz(kap); };
    kap.querySelectorAll('[data-yeni2]').forEach(b => b.onclick = () => I.partiModal());
    kap.querySelectorAll('[data-ac]').forEach(tr => tr.onclick = () => partiDetayModal(tr.dataset.ac));
    kap.querySelectorAll('[data-gor]').forEach(td => {
      const p = S.parti(td.dataset.gor);
      if (p && p.gorsel) td.onclick = e => { e.stopPropagation(); gorselAc(p); };
    });
    kap.querySelectorAll('[data-paketle]').forEach(b => b.onclick = e => { e.stopPropagation(); I.paketlemeModal(b.dataset.paketle); });
    kap.querySelectorAll('[data-dagit]').forEach(b => b.onclick = e => { e.stopPropagation(); I.dagitimModal(b.dataset.dagit); });
    kap.querySelectorAll('[data-satis]').forEach(b => b.onclick = e => { e.stopPropagation(); I.satisModal(b.dataset.satis); });
  }
};
