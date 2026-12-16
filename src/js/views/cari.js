/* ===== Müşteriler / Cari Hesap ===== */
import { esc, TL, N, trTarih, nrm, bosDurum, onay, toast, csvYap } from '../util.js';
import * as S from '../store.js';
import * as depo from '../depo.js';
import { ODEME_TIPLERI, KONUMLAR } from '../store.js';
import { yatayGrafik } from '../charts.js';
import * as I from '../islemler.js';

let secili = null, q = '';

export function musteriSec(id) { secili = id; }

/** Musterinin tum hareketlerini kronolojik ekstre olarak dondurur */
function ekstre(id) {
  const sat = [];
  for (const h of S.V.hareketler) {
    if (h.musteriId !== id) continue;
    if (h.tip === 'satis') {
      const p = S.parti(h.partiId) || {};
      sat.push({
        tarih: h.tarih, tip: 'satis', id: h.id,
        aciklama: `Satış · ${p.kod || '?'} · ${N(h.seri)} seri (${N((h.seri || 0) * (p.paketAdet || 0))} adet)`,
        odeme: h.odemeTipi, tutar: S.satisTutar(h),
        borc: h.odemeTipi === 'vadeli' ? S.satisTutar(h) : 0, alacak: 0, vade: h.vadeTarihi
      });
    } else if (h.tip === 'iade') {
      const p = S.parti(h.partiId) || {};
      sat.push({
        tarih: h.tarih, tip: 'iade', id: h.id,
        aciklama: `İade · ${p.kod || '?'} · ${N(h.seri)} seri`,
        tutar: -(Number(h.tutar) || 0),
        borc: 0, alacak: h.iadeSekli === 'borctan' ? (Number(h.tutar) || 0) : 0
      });
    }
  }
  for (const t of S.V.tahsilatlar) {
    if (t.musteriId !== id) continue;
    sat.push({
      tarih: t.tarih, tip: 'tahsilat', id: t.id,
      aciklama: `Tahsilat${t.not ? ' · ' + t.not : ''}`, odeme: t.tip,
      tutar: 0, borc: 0, alacak: Number(t.tutar) || 0
    });
  }
  sat.sort((a, b) => String(a.tarih).localeCompare(String(b.tarih)));
  let bak = 0;
  sat.forEach(s => { bak += (s.borc || 0) - (s.alacak || 0); s.bakiye = bak; });
  return sat.reverse();
}

function detayCiz(kap, ciz) {
  const m = S.musteri(secili);
  if (!m) { secili = null; return ciz(kap); }
  const b = S.musteriBakiye(secili);
  const eks = ekstre(secili);
  const cekler = S.V.cekler.filter(c => c.musteriId === secili);
  const satisSayisi = S.musteriSatislari(secili).length;
  const toplamSeri = S.musteriSatislari(secili).reduce((s, h) => s + (Number(h.seri) || 0), 0);

  kap.innerHTML = `
    <div class="satir yazdirilmaz" style="margin-bottom:14px">
      <button class="btn" data-geri>← Müşteri Listesi</button>
      <div style="margin-left:auto;display:flex;gap:8px">
        <button class="btn" data-duzenle>✏️ Düzenle</button>
        <button class="btn" data-yazdir>🖨 Yazdır</button>
        <button class="btn btn-ana" data-satis>💰 Satış Yap</button>
        <button class="btn btn-ok" data-tahsil>🤝 Tahsilat Al</button>
      </div>
    </div>

    <div class="kart" style="margin-bottom:16px"><div class="kart-gov" style="display:flex;align-items:center;gap:18px;flex-wrap:wrap">
      <div style="width:54px;height:54px;border-radius:14px;background:var(--brand-soft);color:var(--brand);
        display:grid;place-items:center;font-size:24px;font-weight:800">${esc((m.ad || '?').charAt(0).toLocaleUpperCase('tr'))}</div>
      <div>
        <div style="font-size:20px;font-weight:800">${esc(m.ad)}</div>
        <div class="kucuk silik">${[m.telefon, m.adres].filter(Boolean).map(esc).join(' · ') || 'İletişim bilgisi girilmemiş'}</div>
      </div>
      <div style="margin-left:auto;text-align:right">
        <div class="kucuk silik">GÜNCEL BAKİYE</div>
        <div style="font-size:27px;font-weight:800;color:${b.kalan > 0.5 ? 'var(--bad)' : b.kalan < -0.5 ? 'var(--ok)' : 'var(--ink)'}">${TL(b.kalan)}</div>
        <div class="kucuk silik">${b.kalan > 0.5 ? 'müşteri borçlu' : b.kalan < -0.5 ? 'fazla ödeme var' : 'hesap kapalı'}</div>
      </div>
    </div></div>

    <div class="izgara i5" style="margin-bottom:16px">
      <div class="kpi"><div class="kpi-ust">🛒 Toplam Satış</div><div class="kpi-deger" style="font-size:21px">${TL(b.toplamSatis)}</div>
        <div class="kpi-alt"><b>${N(satisSayisi)}</b> işlem · <b>${N(toplamSeri)}</b> seri</div></div>
      <div class="kpi ok"><div class="kpi-ust">💵 Peşin Ödenen</div><div class="kpi-deger" style="font-size:21px">${TL(b.pesin)}</div>
        <div class="kpi-alt">nakit + havale</div></div>
      <div class="kpi warn"><div class="kpi-ust">📅 Vadeli Satış</div><div class="kpi-deger" style="font-size:21px">${TL(b.borc)}</div>
        <div class="kpi-alt">açık hesaba yazılan</div></div>
      <div class="kpi"><div class="kpi-ust">🤝 Tahsil Edilen</div><div class="kpi-deger" style="font-size:21px">${TL(b.odenen)}</div>
        <div class="kpi-alt">toplam tahsilat</div></div>
      <div class="kpi mor"><div class="kpi-ust">🧾 Çekte Bekleyen</div><div class="kpi-deger" style="font-size:21px">${TL(b.cekte)}</div>
        <div class="kpi-alt">${N(cekler.filter(c => c.durum === 'bekliyor').length)} adet çek</div></div>
    </div>

    ${cekler.length ? `<div class="kart" style="margin-bottom:16px">
      <div class="kart-bas"><h3>🧾 Bu Müşteriye Ait Çekler</h3></div><div class="kart-gov sifir">
      <div class="tablo-sar"><table class="tbl"><thead><tr>
        <th class="mob-bas">Vade</th><th>Banka</th><th class="mob-gizle">Çek No</th>
        <th class="sag">Tutar</th><th>Durum</th></tr></thead><tbody>
      ${cekler.sort((a, c) => String(a.vadeTarihi).localeCompare(String(c.vadeTarihi))).map(c => `<tr>
        <td class="num">${trTarih(c.vadeTarihi)}</td><td>${esc(c.banka || '-')}</td><td class="silik">${esc(c.cekNo || '-')}</td>
        <td class="sag para">${TL(c.tutar)}</td>
        <td>${c.durum === 'bekliyor' ? '<span class="rz rz-sari">Bekliyor</span>'
        : c.durum === 'tahsil' ? '<span class="rz rz-yesil">Tahsil Edildi</span>'
          : '<span class="rz rz-kirmizi">Karşılıksız</span>'}</td></tr>`).join('')}
      </tbody></table></div></div></div>` : ''}

    <div class="kart"><div class="kart-bas"><h3>📋 Hesap Ekstresi</h3>
      <div class="sag kucuk silik">${N(eks.length)} hareket</div></div>
      <div class="kart-gov sifir">
      ${eks.length ? `<div class="tablo-sar"><table class="tbl"><thead><tr>
        <th>Tarih</th><th class="mob-bas">Açıklama</th><th>Ödeme</th><th class="sag mob-gizle">Tutar</th>
        <th class="sag">Borç (+)</th><th class="sag">Ödeme (−)</th><th class="sag">Bakiye</th></tr></thead><tbody>
      ${eks.map(s => `<tr>
        <td class="num silik kucuk">${trTarih(s.tarih)}</td>
        <td>${s.tip === 'satis' ? '💰' : s.tip === 'tahsilat' ? '🤝' : '↩️'} ${esc(s.aciklama)}
          ${s.vade ? `<span class="kucuk silik"> · vade ${trTarih(s.vade)}</span>` : ''}</td>
        <td>${s.odeme ? `<span class="rz rz-gri">${ODEME_TIPLERI[s.odeme]?.ikon || ''} ${ODEME_TIPLERI[s.odeme]?.ad || s.odeme}</span>` : ''}</td>
        <td class="sag num">${s.tutar ? TL(s.tutar) : '-'}</td>
        <td class="sag num" style="color:var(--bad)">${s.borc ? TL(s.borc) : ''}</td>
        <td class="sag num" style="color:var(--ok)">${s.alacak ? TL(s.alacak) : ''}</td>
        <td class="sag num kalin">${TL(s.bakiye)}</td></tr>`).join('')}
      </tbody></table></div>` : bosDurum('📋', 'Hareket yok', 'Bu müşteriye henüz satış yapılmamış.')}
      </div></div>`;

  kap.querySelector('[data-geri]').onclick = () => { secili = null; ciz(kap); };
  kap.querySelector('[data-duzenle]').onclick = () => I.musteriModal(secili);
  kap.querySelector('[data-satis]').onclick = () => I.satisModal();
  kap.querySelector('[data-tahsil]').onclick = () => I.tahsilatModal(secili);
  kap.querySelector('[data-yazdir]').onclick = () => depo.yazdir();
}

export default {
  baslik: 'Müşteriler / Cari',
  ustHtml: () => `<button class="btn" data-e="disa">⬇ Excel</button>
                  <button class="btn" data-e="tahsil">🤝 Tahsilat</button>
                  <button class="btn btn-ana" data-e="yeni">👤 Yeni Müşteri</button>`,
  ustOlay: {
    yeni: () => I.musteriModal(),
    tahsil: () => I.tahsilatModal(secili),
    disa: async () => {
      const b = ['Musteri', 'Telefon', 'Toplam Satis', 'Pesin', 'Vadeli', 'Tahsilat', 'Kalan Borc', 'Cekte'];
      const r = S.V.musteriler.map(m => {
        const x = S.musteriBakiye(m.id);
        return [m.ad, m.telefon, x.toplamSatis.toFixed(2), x.pesin.toFixed(2), x.borc.toFixed(2),
        x.odenen.toFixed(2), x.kalan.toFixed(2), x.cekte.toFixed(2)];
      });
      const r2 = await depo.csvKaydet('musteriler.csv', csvYap(b, r));
      if (r2.ok) toast('Excel dosyası kaydedildi.', 'ok');
    }
  },
  acilis(param) { if (param && param.musteriId) secili = param.musteriId; },

  ciz(kap) {
    if (secili) return detayCiz(kap, k => this.ciz(k));

    const qq = nrm(q);
    const liste = S.V.musteriler.map(m => ({ ...m, ...S.musteriBakiye(m.id) }))
      .filter(m => !qq || nrm(m.ad).includes(qq) || nrm(m.telefon).includes(qq))
      .sort((a, b) => b.kalan - a.kalan || b.toplamSatis - a.toplamSatis);

    const toplamAlacak = liste.reduce((s, m) => s + Math.max(0, m.kalan), 0);
    const toplamCiro = liste.reduce((s, m) => s + m.toplamSatis, 0);
    const toplamCekte = liste.reduce((s, m) => s + m.cekte, 0);
    const borclu = liste.filter(m => m.kalan > 0.5);

    kap.innerHTML = `
      <div class="izgara i4" style="margin-bottom:16px">
        <div class="kpi"><div class="kpi-ust">👥 Müşteri</div><div class="kpi-deger">${N(liste.length)}</div>
          <div class="kpi-alt"><b>${N(borclu.length)}</b> tanesi borçlu</div></div>
        <div class="kpi ${toplamAlacak > 0 ? 'bad' : 'ok'}"><div class="kpi-ust">🔔 Toplam Alacak</div>
          <div class="kpi-deger">${TL(toplamAlacak)}</div><div class="kpi-alt">açık hesap toplamı</div></div>
        <div class="kpi mor"><div class="kpi-ust">🧾 Çekte Bekleyen</div><div class="kpi-deger">${TL(toplamCekte)}</div>
          <div class="kpi-alt">müşterilerden alınan çekler</div></div>
        <div class="kpi ok"><div class="kpi-ust">💰 Toplam Ciro</div><div class="kpi-deger">${TL(toplamCiro)}</div>
          <div class="kpi-alt">tüm müşteriler</div></div>
      </div>

      ${borclu.length ? `<div class="kart" style="margin-bottom:16px">
        <div class="kart-bas"><h3>🔔 En Yüksek Borçlular</h3></div>
        <div class="kart-gov">${yatayGrafik({
      satirlar: borclu.slice(0, 6).map(m => ({ ad: m.ad, deger: m.kalan, renk: '#d0343a', alt: m.telefon || '' }))
    })}</div></div>` : ''}

      <div class="arac">
        <div class="ara-kutu"><span class="ara-ikon">🔍</span>
          <input id="ara" placeholder="Müşteri adı veya telefon ara..." value="${esc(q)}"></div>
        <span class="silik kucuk" style="margin-left:auto">${N(liste.length)} müşteri</span>
      </div>

      <div class="kart"><div class="kart-gov sifir">
      ${liste.length ? `<div class="tablo-sar"><table class="tbl"><thead><tr>
        <th class="mob-bas">Müşteri</th><th>Telefon</th><th class="sag" data-kisa="Satış">Toplam Satış</th>
        <th class="sag mob-gizle">Peşin</th>
        <th class="sag mob-gizle">Vadeli</th><th class="sag">Tahsilat</th><th class="sag">Çekte</th>
        <th class="sag">Kalan Borç</th><th class="mob-eylem"></th></tr></thead><tbody>
      ${liste.map(m => `<tr class="tikla" data-ac="${m.id}">
        <td class="kalin">${esc(m.ad)}</td>
        <td class="silik kucuk">${esc(m.telefon || '-')}</td>
        <td class="sag num">${TL(m.toplamSatis)}</td>
        <td class="sag num silik">${TL(m.pesin)}</td>
        <td class="sag num">${m.borc ? TL(m.borc) : '-'}</td>
        <td class="sag num" style="color:var(--ok)">${m.odenen ? TL(m.odenen) : '-'}</td>
        <td class="sag num" style="color:var(--mor)">${m.cekte ? TL(m.cekte) : '-'}</td>
        <td class="sag para ${m.kalan > 0.5 ? 'eks' : m.kalan < -0.5 ? 'art' : ''}">${TL(m.kalan)}</td>
        <td class="sag" style="white-space:nowrap">
          <button class="btn btn-xs btn-ok" data-tahsil="${m.id}" title="Tahsilat">🤝</button>
          <button class="btn btn-xs" data-sil="${m.id}" title="Sil">🗑</button>
        </td></tr>`).join('')}
      </tbody><tfoot><tr style="background:#f7f9fd;font-weight:800">
        <td colspan="2">TOPLAM</td>
        <td class="sag num">${TL(toplamCiro)}</td><td colspan="3"></td>
        <td class="sag num">${TL(toplamCekte)}</td>
        <td class="sag num" style="color:var(--bad)">${TL(toplamAlacak)}</td><td></td>
      </tr></tfoot></table></div>`
        : bosDurum('👥', 'Müşteri yok', 'Satış yaptığınızda müşteriler otomatik eklenir.',
          '<button class="btn btn-ana" data-yeni2>👤 Yeni Müşteri</button>')}
      </div></div>`;

    const ara = kap.querySelector('#ara');
    if (ara) ara.oninput = () => { q = ara.value; this.ciz(kap); kap.querySelector('#ara').focus(); };
    kap.querySelectorAll('[data-ac]').forEach(tr => tr.onclick = () => { secili = tr.dataset.ac; this.ciz(kap); });
    kap.querySelectorAll('[data-yeni2]').forEach(b => b.onclick = () => I.musteriModal());
    kap.querySelectorAll('[data-tahsil]').forEach(b => b.onclick = e => { e.stopPropagation(); I.tahsilatModal(b.dataset.tahsil); });
    kap.querySelectorAll('[data-sil]').forEach(b => b.onclick = async e => {
      e.stopPropagation();
      const id = b.dataset.sil;
      const kullanim = S.V.hareketler.some(h => h.musteriId === id) || S.V.cekler.some(c => c.musteriId === id);
      if (kullanim) return toast('Bu müşterinin satış/çek kaydı var, silinemez.', 'bad');
      if (!await onay('Müşteri silinsin mi?', { onayYazi: 'Sil' })) return;
      S.musteriSil(id);
      toast('Müşteri silindi.', 'ok');
    });
  }
};
