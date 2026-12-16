/* ===== Stok Takibi ===== */
import { esc, TL, N, nrm, bosDurum, toast, csvYap, trTarih, gorselKutucuk, gorselBuyut, paketYazi } from '../util.js';
import { gorselAc } from '../gorsel.js';
import * as S from '../store.js';
import * as depo from '../depo.js';
import { KONUMLAR } from '../store.js';
import { halkaGrafik, yatayGrafik } from '../charts.js';
import * as I from '../islemler.js';
import { partiDetayModal } from './uretim.js';

let sekme = 'hepsi', q = '';

export default {
  baslik: 'Stok Takibi',
  ustHtml: () => `<button class="btn" data-e="disa">⬇ Excel</button>
                  <button class="btn" data-e="dagit">🚚 Sevk / Dağıt</button>
                  <button class="btn btn-ana" data-e="satis">💰 Yeni Satış</button>`,
  ustOlay: {
    satis: () => I.satisModal(),
    dagit: () => {
      const p = S.V.partiler.find(x => x.durum === 'paketlendi' && S.partiStokta(x) > 0);
      if (!p) return toast('Sevk edilecek stok yok.', 'warn');
      I.dagitimModal(p.id);
    },
    disa: async () => {
      const b = ['Kod', 'Model', 'Renk', 'Paket', 'Seri Yapisi', 'Toplam Seri', 'Toplam Adet',
        'Depo Seri', 'Depo Adet', 'Magaza Seri', 'Magaza Adet', 'E-Ticaret Seri', 'E-Ticaret Adet',
        'Satilan Seri', 'Stok Seri', 'Stok Adet', 'Seri Disi Adet'];
      const r = S.V.partiler.filter(p => p.durum === 'paketlendi').map(p => {
        const k = S.partiKonum(p), ka = S.konumAdet(p);
        const st = k.depo + k.magaza + k.eticaret;
        return [p.kod, p.model, p.renk, p.paketAdet,
          S.seriKompozisyon(p).map(x => x.sayi + 'x' + x.adet).join(' + '),
          p.seriSayisi, S.partiToplamAdet(p),
          k.depo, ka.depo, k.magaza, ka.magaza, k.eticaret, ka.eticaret,
          k.satilan, st, ka.depo + ka.magaza + ka.eticaret, S.seriDisiAdet(p)];
      });
      const r2 = await depo.csvKaydet('stok.csv', csvYap(b, r));
      if (r2.ok) toast('Excel dosyası kaydedildi.', 'ok');
    }
  },

  ciz(kap) {
    const paketli = S.V.partiler.filter(p => p.durum === 'paketlendi');
    const stok = S.stokOzeti();
    const qq = nrm(q);
    const liste = paketli
      .map(p => ({ p, k: S.partiKonum(p), ka: S.konumAdet(p) }))
      .filter(({ p, k }) => {
        if (qq && !(nrm(p.kod).includes(qq) || nrm(p.model).includes(qq) || nrm(p.renk).includes(qq))) return false;
        if (sekme === 'hepsi') return (k.depo + k.magaza + k.eticaret) > 0;
        if (sekme === 'tukenen') return (k.depo + k.magaza + k.eticaret) === 0;
        return k[sekme] > 0;
      })
      .sort((a, b) => (b.k.depo + b.k.magaza + b.k.eticaret) - (a.k.depo + a.k.magaza + a.k.eticaret));

    const stoktaSeri = stok.depo + stok.magaza + stok.eticaret;
    const enCokStok = paketli.map(p => { const k = S.partiKonum(p); return { ad: p.kod, deger: k.depo + k.magaza + k.eticaret }; })
      .filter(x => x.deger > 0).sort((a, b) => b.deger - a.deger).slice(0, 6)
      .map(x => ({ ...x, renk: '#7048b6', alt: null }));

    kap.innerHTML = `
      <div class="izgara i4" style="margin-bottom:16px">
        ${Object.entries(KONUMLAR).map(([k, v]) => `
          <div class="kpi" style="cursor:pointer" data-sek="${k}">
            <div class="kpi-ust">${v.ikon} ${v.ad}</div>
            <div class="kpi-deger" style="color:${v.renk}">${N(stok[k])} <span style="font-size:15px;font-weight:600;color:var(--ink-3)">seri</span></div>
            <div class="kpi-alt"><b>${N(stok.adet[k])}</b> adet ürün</div>
          </div>`).join('')}
        <div class="kpi ok"><div class="kpi-ust">✅ Satılan</div>
          <div class="kpi-deger">${N(stok.satilan)} <span style="font-size:15px;font-weight:600;color:var(--ink-3)">seri</span></div>
          <div class="kpi-alt"><b>${N(stok.adet.satilan)}</b> adet · toplam</div></div>
      </div>

      ${stok.seriDisi > 0 ? `<div class="kart" style="margin-bottom:16px;border-left:4px solid var(--warn)">
        <div class="kart-gov kucuk" style="padding:11px 16px">
          <span style="color:var(--warn);font-weight:700">⚠️ Seri dışı kalan ${N(stok.seriDisi)} adet ürün var.</span>
          <span class="kucuk silik"> Bu ürünler hiçbir seriye girmediği için stokta sayılmıyor.
          Partiyi açıp <b>Üretim Bilgisi → Serilere Dağıt</b> derseniz açıkta ürün kalmaz.</span>
        </div></div>` : ''}

      <div class="izgara i23" style="margin-bottom:16px">
        <div class="kart"><div class="kart-bas"><h3>📦 En Çok Stoğu Olan Partiler</h3></div>
          <div class="kart-gov">${enCokStok.length ? yatayGrafik({ satirlar: enCokStok, para: false })
        : bosDurum('📦', 'Stokta ürün yok')}</div></div>
        <div class="kart"><div class="kart-bas"><h3>Dağılım</h3></div><div class="kart-gov">
          ${halkaGrafik({
          dilimler: Object.entries(KONUMLAR).map(([k, v]) => ({ ad: v.ad, deger: stok[k], renk: v.renk })),
          boyut: 175, merkezUst: N(stoktaSeri), merkezAlt: 'seri'
        })}
          <div style="margin-top:12px">
            ${Object.entries(KONUMLAR).map(([k, v]) => `<div class="ozet-satir">
              <span><i class="nokta" style="background:${v.renk};margin-right:7px"></i>${v.ad}</span>
              <b>%${N(stoktaSeri ? (stok[k] / stoktaSeri) * 100 : 0)}</b></div>`).join('')}
          </div>
        </div></div>
      </div>

      <div class="sekmeler">
        <button class="sekme ${sekme === 'hepsi' ? 'aktif' : ''}" data-sekme="hepsi">Tüm Stok</button>
        ${Object.entries(KONUMLAR).map(([k, v]) =>
          `<button class="sekme ${sekme === k ? 'aktif' : ''}" data-sekme="${k}">${v.ikon} ${v.ad} (${N(stok[k])})</button>`).join('')}
        <button class="sekme ${sekme === 'tukenen' ? 'aktif' : ''}" data-sekme="tukenen">🚫 Tükenenler</button>
      </div>

      <div class="arac">
        <div class="ara-kutu"><span class="ara-ikon">🔍</span>
          <input id="ara" placeholder="Kesim kodu veya model ara..." value="${esc(q)}"></div>
        <span class="silik kucuk" style="margin-left:auto">${N(liste.length)} parti</span>
      </div>

      <div class="kart"><div class="kart-gov sifir">
      ${liste.length ? `<div class="tablo-sar"><table class="tbl"><thead><tr>
        <th style="width:52px" class="mob-gorsel"></th>
        <th class="mob-bas">Kesim Kodu</th><th class="mob-bas">Model / Renk</th>
        <th data-kisa="Paket">Paketleme</th>
        <th class="sag">🏬 Depo</th><th class="sag">🏪 Mağaza</th><th class="sag">🛒 E-Tic.</th>
        <th class="sag">Toplam Stok</th><th class="sag mob-gizle">Adet</th><th class="sag">✅ Satılan</th>
        <th class="mob-eylem"></th>
      </tr></thead><tbody>
      ${liste.map(({ p, k, ka }) => {
          const st = k.depo + k.magaza + k.eticaret;
          const stAdet = ka.depo + ka.magaza + ka.eticaret;
          const sd = S.seriDisiAdet(p);
          const hc = (v, a, renk) => v > 0
            ? `<b style="color:${renk}">${N(v)}</b><div class="kucuk silik" style="font-weight:400">${N(a)} adet</div>`
            : '<span class="silik">0</span>';
          return `<tr class="tikla" data-ac="${p.id}">
          <td data-gor="${p.id}">${gorselKutucuk(p.gorsel, 38, !!p.gorsel)}</td>
          <td><span class="kod">${esc(p.kod)}</span></td>
          <td><div class="kalin">${esc(p.model || '-')}</div>${p.renk ? `<div class="kucuk silik">${esc(p.renk)}</div>` : ''}</td>
          <td class="num kucuk">${S.karisikMi(p)
            ? S.seriKompozisyon(p).map(x => `<span class="rz ${x.adet === p.paketAdet ? 'rz-gri' : 'rz-mor'}" style="margin:1px 3px 1px 0">${N(x.sayi)}×${paketYazi(x.adet)}</span>`).join('')
            : `<span class="rz rz-gri">${paketYazi(p.paketAdet)}</span>`}
            ${sd > 0 ? `<div style="color:var(--warn);font-weight:700">seri dışı ${N(sd)} adet</div>` : ''}</td>
          <td class="sag num">${hc(k.depo, ka.depo, KONUMLAR.depo.renk)}</td>
          <td class="sag num">${hc(k.magaza, ka.magaza, KONUMLAR.magaza.renk)}</td>
          <td class="sag num">${hc(k.eticaret, ka.eticaret, KONUMLAR.eticaret.renk)}</td>
          <td class="sag num kalin">${N(st)} seri</td>
          <td class="sag num silik">${N(stAdet)}</td>
          <td class="sag num" style="color:var(--ok);font-weight:700">${N(k.satilan)}
            <div class="kucuk silik" style="font-weight:400">${N(ka.satilan)} adet</div></td>
          <td class="sag" style="white-space:nowrap">
            <button class="btn btn-xs" data-dagit="${p.id}" title="Sevk / Dağıt">🚚</button>
            <button class="btn btn-xs btn-ok" data-satis="${p.id}" title="Satış yap">💰</button>
          </td></tr>`;
        }).join('')}
      </tbody></table></div>`
        : bosDurum('📦', 'Bu bölümde ürün yok',
          sekme === 'tukenen' ? 'Tükenen parti bulunmuyor.' : 'Partileri paketleyip sevk ederek stok oluşturun.')}
      </div></div>`;

    kap.querySelectorAll('[data-sekme]').forEach(b => b.onclick = () => { sekme = b.dataset.sekme; this.ciz(kap); });
    kap.querySelectorAll('[data-sek]').forEach(b => b.onclick = () => { sekme = b.dataset.sek; this.ciz(kap); });
    const ara = kap.querySelector('#ara');
    if (ara) ara.oninput = () => { q = ara.value; this.ciz(kap); kap.querySelector('#ara').focus(); };
    kap.querySelectorAll('[data-ac]').forEach(tr => tr.onclick = () => partiDetayModal(tr.dataset.ac));
    kap.querySelectorAll('[data-gor]').forEach(td => {
      const p = S.parti(td.dataset.gor);
      if (p && p.gorsel) td.onclick = e => { e.stopPropagation(); gorselAc(p); };
    });
    kap.querySelectorAll('[data-dagit]').forEach(b => b.onclick = e => { e.stopPropagation(); I.dagitimModal(b.dataset.dagit); });
    kap.querySelectorAll('[data-satis]').forEach(b => b.onclick = e => { e.stopPropagation(); I.satisModal(b.dataset.satis); });
  }
};
