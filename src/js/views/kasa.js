/* ===== Kasa · Gelir / Gider ===== */
import { esc, TL, N, trTarih, nrm, bosDurum, onay, toast, csvYap, bugunISO, gunEkle, ayEtiket } from '../util.js';
import * as S from '../store.js';
import * as depo from '../depo.js';
import { cizgiGrafik, sutunGrafik, halkaGrafik, yatayGrafik } from '../charts.js';
import * as I from '../islemler.js';

let f = { q: '', tip: 'hepsi', hesap: 'hepsi', aralik: '90' };
const ARALIKLAR = { '30': 'Son 30 Gün', '90': 'Son 3 Ay', '365': 'Son 1 Yıl', 'hepsi': 'Tümü' };
const KAYNAK_AD = { satis: '💰 Satış', tahsilat: '🤝 Tahsilat', cek: '🧾 Çek', iade: '↩️ İade', elle: '✍️ Elle Girilen' };
const RENKLER = ['#1e5ba8', '#7048b6', '#0d9aa8', '#c47a06', '#d0343a', '#0f9d63', '#2f7ad1', '#a0559e', '#5b7083', '#b5651d'];

export default {
  baslik: 'Kasa · Gelir / Gider',
  ustHtml: () => `<button class="btn" data-e="disa">⬇ Excel</button>
                  <button class="btn btn-teh" data-e="gider">📉 Gider Ekle</button>
                  <button class="btn btn-ok" data-e="gelir">📈 Gelir Ekle</button>`,
  ustOlay: {
    gelir: () => I.kasaModal('gelir'),
    gider: () => I.kasaModal('gider'),
    disa: async () => {
      const b = ['Tarih', 'Tur', 'Kategori', 'Aciklama', 'Hesap', 'Tutar', 'Kaynak'];
      const r = S.kasaDefteri().map(d => [d.tarih, d.tip === 'gelir' ? 'Gelir' : 'Gider', d.kategori, d.aciklama,
      d.hesap === 'nakit' ? 'Nakit' : 'Banka', Number(d.tutar || 0).toFixed(2), d.kaynak]);
      const r2 = await depo.csvKaydet('kasa.csv', csvYap(b, r));
      if (r2.ok) toast('Excel dosyası kaydedildi.', 'ok');
    }
  },

  ciz(kap) {
    const defter = S.kasaDefteri();
    const bakiye = S.kasaBakiye(defter);
    const aylar = S.aylikOzet(12);
    const buAy = aylar[aylar.length - 1] || { gelir: 0, gider: 0 };

    const bas = f.aralik === 'hepsi' ? '' : gunEkle(bugunISO(), -Number(f.aralik));
    const qq = nrm(f.q);
    const liste = defter.filter(d => {
      if (bas && String(d.tarih) < bas) return false;
      if (f.tip !== 'hepsi' && d.tip !== f.tip) return false;
      if (f.hesap !== 'hepsi' && d.hesap !== f.hesap) return false;
      if (qq && !(nrm(d.aciklama).includes(qq) || nrm(d.kategori).includes(qq))) return false;
      return true;
    });
    const fGelir = liste.filter(d => d.tip === 'gelir').reduce((s, d) => s + d.tutar, 0);
    const fGider = liste.filter(d => d.tip === 'gider').reduce((s, d) => s + d.tutar, 0);

    // Gider kategori dagilimi (secili aralik)
    const katH = {};
    liste.filter(d => d.tip === 'gider').forEach(d => katH[d.kategori] = (katH[d.kategori] || 0) + d.tutar);
    const katListe = Object.entries(katH).map(([ad, deger], i) => ({ ad, deger, renk: RENKLER[i % RENKLER.length] }))
      .sort((a, b) => b.deger - a.deger).slice(0, 8);

    kap.innerHTML = `
      <div class="izgara i4" style="margin-bottom:16px">
        <div class="kpi ok"><div class="kpi-ust">💰 Toplam Varlık</div><div class="kpi-deger">${TL(bakiye.toplam)}</div>
          <div class="kpi-alt">nakit + banka</div></div>
        <div class="kpi"><div class="kpi-ust">💵 Nakit Kasa</div>
          <div class="kpi-deger" style="color:${bakiye.nakit < 0 ? 'var(--bad)' : 'var(--ink)'}">${TL(bakiye.nakit)}</div>
          <div class="kpi-alt">elinizdeki nakit</div></div>
        <div class="kpi mor"><div class="kpi-ust">🏦 Banka</div>
          <div class="kpi-deger" style="color:${bakiye.banka < 0 ? 'var(--bad)' : 'var(--ink)'}">${TL(bakiye.banka)}</div>
          <div class="kpi-alt">havale / EFT hesabı</div></div>
        <div class="kpi ${buAy.gelir - buAy.gider >= 0 ? 'ok' : 'bad'}"><div class="kpi-ust">📊 Bu Ay Net</div>
          <div class="kpi-deger">${TL(buAy.gelir - buAy.gider)}</div>
          <div class="kpi-alt">Gelir <b style="color:var(--ok)">${TL(buAy.gelir)}</b> · Gider <b style="color:var(--bad)">${TL(buAy.gider)}</b></div></div>
      </div>

      <div class="izgara i2" style="margin-bottom:16px">
        <div class="kart"><div class="kart-bas"><h3>📊 Gelir / Gider (son 12 ay)</h3></div>
          <div class="kart-gov">${sutunGrafik({
      etiketler: aylar.map(a => ayEtiket(a.ay)),
      seriler: [
        { ad: 'Gelir', renk: '#0f9d63', degerler: aylar.map(a => a.gelir) },
        { ad: 'Gider', renk: '#d0343a', degerler: aylar.map(a => a.gider) }
      ], yukseklik: 250
    })}</div></div>
        <div class="kart"><div class="kart-bas"><h3>📉 Gider Dağılımı <span class="kucuk silik" style="font-weight:500">(${ARALIKLAR[f.aralik]})</span></h3></div>
          <div class="kart-gov">${katListe.length
        ? `<div style="display:flex;gap:18px;align-items:center;flex-wrap:wrap">
                 <div style="flex:0 0 165px">${halkaGrafik({ dilimler: katListe, boyut: 165, para: true, merkezUst: '', merkezAlt: '' })}</div>
                 <div style="flex:1;min-width:200px">${yatayGrafik({ satirlar: katListe.slice(0, 6) })}</div>
               </div>`
        : bosDurum('📉', 'Gider kaydı yok', 'Gider ekleyerek nereye ne kadar harcadığınızı görün.')}</div></div>
      </div>

      <div class="arac">
        <div class="ara-kutu"><span class="ara-ikon">🔍</span>
          <input id="ara" placeholder="Açıklama veya kategori ara..." value="${esc(f.q)}"></div>
        <select class="filtre" id="f-aralik">${Object.entries(ARALIKLAR).map(([k, v]) =>
        `<option value="${k}" ${f.aralik === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
        <select class="filtre" id="f-tip">
          <option value="hepsi" ${f.tip === 'hepsi' ? 'selected' : ''}>Gelir + Gider</option>
          <option value="gelir" ${f.tip === 'gelir' ? 'selected' : ''}>📈 Sadece Gelir</option>
          <option value="gider" ${f.tip === 'gider' ? 'selected' : ''}>📉 Sadece Gider</option>
        </select>
        <select class="filtre" id="f-hesap">
          <option value="hepsi" ${f.hesap === 'hepsi' ? 'selected' : ''}>Tüm Hesaplar</option>
          <option value="nakit" ${f.hesap === 'nakit' ? 'selected' : ''}>💵 Nakit</option>
          <option value="banka" ${f.hesap === 'banka' ? 'selected' : ''}>🏦 Banka</option>
        </select>
        <div class="kucuk" style="margin-left:auto">
          <span style="color:var(--ok);font-weight:700">▲ ${TL(fGelir)}</span> &nbsp;
          <span style="color:var(--bad);font-weight:700">▼ ${TL(fGider)}</span> &nbsp;
          <span style="font-weight:800">= ${TL(fGelir - fGider)}</span>
        </div>
      </div>

      <div class="kart"><div class="kart-gov sifir">
      ${liste.length ? `<div class="tablo-sar"><table class="tbl"><thead><tr>
        <th>Tarih</th><th>Tür</th><th class="mob-bas">Kategori</th><th>Açıklama</th><th>Hesap</th>
        <th class="mob-gizle">Kaynak</th>
        <th class="sag">Tutar</th><th class="mob-eylem"></th></tr></thead><tbody>
      ${liste.map(d => `<tr>
        <td class="num silik kucuk">${trTarih(d.tarih)}</td>
        <td>${d.tip === 'gelir' ? '<span class="rz rz-yesil">📈 Gelir</span>' : '<span class="rz rz-kirmizi">📉 Gider</span>'}</td>
        <td class="kalin">${esc(d.kategori)}</td>
        <td class="kucuk">${esc(d.aciklama || '-')}</td>
        <td class="kucuk">${d.hesap === 'nakit' ? '💵 Nakit' : '🏦 Banka'}</td>
        <td class="kucuk silik">${KAYNAK_AD[d.kaynak] || d.kaynak}</td>
        <td class="sag para ${d.tip === 'gelir' ? 'art' : 'eks'}">${d.tip === 'gelir' ? '+' : '−'}${TL(d.tutar)}</td>
        <td class="sag" style="white-space:nowrap">
          ${d.kaynak === 'elle'
        ? `<button class="btn btn-xs" data-duz="${d.kaynakId}">✏️</button>
                 <button class="btn btn-xs" data-sil="${d.kaynakId}">🗑</button>`
        : `<span class="kucuk silik" title="Bu kayıt otomatik oluştu">otomatik</span>`}
        </td></tr>`).join('')}
      </tbody></table></div>`
        : bosDurum('💰', 'Kayıt yok', 'Gelir/gider ekleyin veya filtreyi değiştirin.',
          '<button class="btn btn-ok" data-yeni2>📈 Gelir Ekle</button>')}
      </div></div>`;

    const ara = kap.querySelector('#ara');
    if (ara) ara.oninput = () => { f.q = ara.value; this.ciz(kap); kap.querySelector('#ara').focus(); };
    kap.querySelector('#f-aralik').onchange = e => { f.aralik = e.target.value; this.ciz(kap); };
    kap.querySelector('#f-tip').onchange = e => { f.tip = e.target.value; this.ciz(kap); };
    kap.querySelector('#f-hesap').onchange = e => { f.hesap = e.target.value; this.ciz(kap); };
    kap.querySelectorAll('[data-yeni2]').forEach(b => b.onclick = () => I.kasaModal('gelir'));
    kap.querySelectorAll('[data-duz]').forEach(b => b.onclick = () => I.kasaModal('gider', b.dataset.duz));
    kap.querySelectorAll('[data-sil]').forEach(b => b.onclick = async () => {
      if (!await onay('Bu kayıt silinsin mi?', { onayYazi: 'Sil' })) return;
      S.sil('kasa', b.dataset.sil);
      toast('Kayıt silindi.', 'ok');
    });
  }
};
