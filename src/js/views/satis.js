/* ===== Satışlar ===== */
import { esc, TL, N, trTarih, nrm, bosDurum, onay, toast, csvYap, bugunISO, gunEkle, ayEtiket, gorselKutucuk } from '../util.js';
import * as S from '../store.js';
import * as depo from '../depo.js';
import { ODEME_TIPLERI, KONUMLAR } from '../store.js';
import { cizgiGrafik, halkaGrafik } from '../charts.js';
import * as I from '../islemler.js';
import { git } from '../app.js';

let f = { q: '', odeme: 'hepsi', bas: '', bit: '', aralik: '90' };

const ARALIKLAR = { '30': 'Son 30 Gün', '90': 'Son 3 Ay', '365': 'Son 1 Yıl', 'hepsi': 'Tümü', 'ozel': 'Özel Tarih' };

export default {
  baslik: 'Satışlar',
  ustHtml: () => `<button class="btn" data-e="disa">⬇ Excel</button>
                  <button class="btn btn-ana" data-e="yeni">💰 Yeni Satış</button>`,
  ustOlay: {
    yeni: () => I.satisModal(),
    disa: async () => {
      const b = ['Tarih', 'Kesim Kodu', 'Model', 'Musteri', 'Nereden', 'Seri', 'Adet', 'Birim Fiyat', 'Fiyat Turu', 'Toplam', 'Odeme', 'Vade', 'Not'];
      const r = S.satislar().slice().sort((a, b2) => String(b2.tarih).localeCompare(String(a.tarih))).map(h => {
        const p = S.parti(h.partiId) || {};
        return [h.tarih, p.kod, p.model, S.musteriAd(h.musteriId), KONUMLAR[h.kaynak]?.ad, h.seri,
        (h.seri || 0) * (p.paketAdet || 0), h.birimFiyat, h.fiyatTuru === 'adet' ? 'Adet basi' : 'Seri basi',
        Number(h.tutar || 0).toFixed(2), ODEME_TIPLERI[h.odemeTipi]?.ad, h.vadeTarihi || '', h.not || ''];
      });
      const r2 = await depo.csvKaydet('satislar.csv', csvYap(b, r));
      if (r2.ok) toast('Excel dosyası kaydedildi.', 'ok');
    }
  },

  ciz(kap) {
    let bas = f.bas, bit = f.bit;
    if (f.aralik !== 'ozel') {
      bit = bugunISO();
      bas = f.aralik === 'hepsi' ? '' : gunEkle(bugunISO(), -Number(f.aralik));
    }
    const qq = nrm(f.q);
    const hepsi = S.satislar().slice().sort((a, b) => String(b.tarih).localeCompare(String(a.tarih)));
    const liste = hepsi.filter(h => {
      const p = S.parti(h.partiId) || {};
      if (bas && String(h.tarih) < bas) return false;
      if (bit && String(h.tarih) > bit) return false;
      if (f.odeme !== 'hepsi' && h.odemeTipi !== f.odeme) return false;
      if (qq && !(nrm(p.kod).includes(qq) || nrm(p.model).includes(qq) || nrm(S.musteriAd(h.musteriId)).includes(qq))) return false;
      return true;
    });

    const ciro = liste.reduce((s, h) => s + S.satisTutar(h), 0);
    const seri = liste.reduce((s, h) => s + (Number(h.seri) || 0), 0);
    const adet = liste.reduce((s, h) => s + (Number(h.seri) || 0) * (Number(S.parti(h.partiId)?.paketAdet) || 0), 0);
    const odemeDagilim = {};
    Object.keys(ODEME_TIPLERI).forEach(k => odemeDagilim[k] = 0);
    liste.forEach(h => odemeDagilim[h.odemeTipi] = (odemeDagilim[h.odemeTipi] || 0) + S.satisTutar(h));
    const aylar = S.aylikOzet(12);

    kap.innerHTML = `
      <div class="izgara i4" style="margin-bottom:16px">
        <div class="kpi ok"><div class="kpi-ust">💰 Toplam Ciro</div><div class="kpi-deger">${TL(ciro)}</div>
          <div class="kpi-alt"><b>${N(liste.length)}</b> satış işlemi</div></div>
        <div class="kpi"><div class="kpi-ust">📦 Satılan Seri</div><div class="kpi-deger">${N(seri)}</div>
          <div class="kpi-alt"><b>${N(adet)}</b> adet ürün</div></div>
        <div class="kpi mor"><div class="kpi-ust">📊 Ortalama Seri Fiyatı</div>
          <div class="kpi-deger">${TL(seri ? ciro / seri : 0)}</div>
          <div class="kpi-alt">Adet başı <b>${TL(adet ? ciro / adet : 0)}</b></div></div>
        <div class="kpi warn"><div class="kpi-ust">📅 Vadeli + Çek</div>
          <div class="kpi-deger">${TL(odemeDagilim.vadeli + odemeDagilim.cek)}</div>
          <div class="kpi-alt">Peşin: <b>${TL(odemeDagilim.nakit + odemeDagilim.havale)}</b></div></div>
      </div>

      <div class="izgara i23" style="margin-bottom:16px">
        <div class="kart"><div class="kart-bas"><h3>📈 Aylık Satış Ciroları</h3></div>
          <div class="kart-gov">${cizgiGrafik({
      etiketler: aylar.map(a => ayEtiket(a.ay)),
      seriler: [{ ad: 'Ciro', renk: '#0f9d63', degerler: aylar.map(a => a.ciro) }], yukseklik: 230
    })}</div></div>
        <div class="kart"><div class="kart-bas"><h3>💳 Ödeme Şekli Dağılımı</h3></div>
          <div class="kart-gov">
          ${halkaGrafik({
      dilimler: [
        { ad: 'Nakit', deger: odemeDagilim.nakit, renk: '#0f9d63' },
        { ad: 'Havale/EFT', deger: odemeDagilim.havale, renk: '#1e5ba8' },
        { ad: 'Vadeli', deger: odemeDagilim.vadeli, renk: '#c47a06' },
        { ad: 'Çek', deger: odemeDagilim.cek, renk: '#7048b6' }
      ], boyut: 165, para: true, merkezUst: '', merkezAlt: ''
    })}
          <div style="margin-top:10px">
            ${[['nakit', '#0f9d63'], ['havale', '#1e5ba8'], ['vadeli', '#c47a06'], ['cek', '#7048b6']].map(([k, c]) =>
      `<div class="ozet-satir"><span><i class="nokta" style="background:${c};margin-right:7px"></i>${ODEME_TIPLERI[k].ad}</span>
                <b>${TL(odemeDagilim[k])}</b></div>`).join('')}
          </div></div></div>
      </div>

      <div class="arac">
        <div class="ara-kutu"><span class="ara-ikon">🔍</span>
          <input id="ara" placeholder="Müşteri, kesim kodu veya model ara..." value="${esc(f.q)}"></div>
        <select class="filtre" id="f-aralik">
          ${Object.entries(ARALIKLAR).map(([k, v]) => `<option value="${k}" ${f.aralik === k ? 'selected' : ''}>${v}</option>`).join('')}
        </select>
        ${f.aralik === 'ozel' ? `<input class="filtre" type="date" id="f-bas" value="${f.bas}">
          <span class="silik">—</span><input class="filtre" type="date" id="f-bit" value="${f.bit}">` : ''}
        <select class="filtre" id="f-odeme">
          <option value="hepsi" ${f.odeme === 'hepsi' ? 'selected' : ''}>Tüm Ödemeler</option>
          ${Object.entries(ODEME_TIPLERI).map(([k, v]) => `<option value="${k}" ${f.odeme === k ? 'selected' : ''}>${v.ikon} ${v.ad}</option>`).join('')}
        </select>
        <span class="silik kucuk" style="margin-left:auto">${N(liste.length)} kayıt</span>
      </div>

      <div class="kart"><div class="kart-gov sifir">
      ${liste.length ? `<div class="tablo-sar"><table class="tbl"><thead><tr>
        <th>Tarih</th><th class="mob-bas">Kesim Kodu</th><th class="mob-bas">Müşteri</th><th>Nereden</th>
        <th class="sag">Seri</th><th class="sag">Adet</th><th class="sag mob-gizle">Birim</th>
        <th class="sag">Toplam</th>
        <th>Ödeme</th><th>Vade</th><th class="mob-eylem"></th>
      </tr></thead><tbody>
      ${liste.map(h => {
      const p = S.parti(h.partiId) || {};
      const ot = ODEME_TIPLERI[h.odemeTipi] || {};
      const iade = S.iadeEdilen(h.id);
      const rz = h.odemeTipi === 'nakit' ? 'rz-yesil' : h.odemeTipi === 'havale' ? 'rz-mavi'
        : h.odemeTipi === 'vadeli' ? 'rz-sari' : 'rz-mor';
      return `<tr>
        <td class="num silik kucuk">${trTarih(h.tarih)}</td>
        <td><div class="satir" style="gap:8px;flex-wrap:nowrap">
          ${p.gorsel ? gorselKutucuk(p.gorsel, 30) : ''}
          <div><span class="kod">${esc(p.kod || '?')}</span>${p.model ? `<div class="kucuk silik">${esc(p.model)}</div>` : ''}</div>
        </div></td>
        <td><a class="kalin" style="color:var(--brand);cursor:pointer" data-cari="${h.musteriId}">${esc(S.musteriAd(h.musteriId))}</a>
          ${iade ? `<div class="kucuk" style="color:var(--bad)">↩ ${N(iade)} seri iade</div>` : ''}</td>
        <td class="kucuk">${KONUMLAR[h.kaynak]?.ikon || ''} ${KONUMLAR[h.kaynak]?.ad || '-'}</td>
        <td class="sag num kalin">${N(h.seri)}</td>
        <td class="sag num silik">${N((h.seri || 0) * (p.paketAdet || 0))}</td>
        <td class="sag num silik kucuk">${TL(h.birimFiyat)}<br>/${h.fiyatTuru === 'adet' ? 'adet' : 'seri'}</td>
        <td class="sag para">${TL(h.tutar)}</td>
        <td><span class="rz ${rz}">${ot.ikon || ''} ${ot.ad || h.odemeTipi}</span></td>
        <td class="num kucuk silik">${h.vadeTarihi ? trTarih(h.vadeTarihi) : '-'}</td>
        <td class="sag" style="white-space:nowrap">
          <button class="btn btn-xs" data-iade="${h.id}" title="İade al">↩</button>
          <button class="btn btn-xs" data-sil="${h.id}" title="Sil">🗑</button>
        </td></tr>`;
    }).join('')}
      </tbody><tfoot><tr style="background:#f7f9fd;font-weight:800">
        <td colspan="4">TOPLAM (${N(liste.length)} satış)</td>
        <td class="sag num">${N(seri)}</td><td class="sag num">${N(adet)}</td><td></td>
        <td class="sag num" style="color:var(--ok)">${TL(ciro)}</td><td colspan="3"></td>
      </tr></tfoot></table></div>`
        : bosDurum('💰', 'Satış kaydı yok', 'Bu filtreye uyan satış bulunamadı.',
          '<button class="btn btn-ana" data-yeni2>💰 Yeni Satış</button>')}
      </div></div>`;

    const ara = kap.querySelector('#ara');
    if (ara) ara.oninput = () => { f.q = ara.value; this.ciz(kap); kap.querySelector('#ara').focus(); };
    kap.querySelector('#f-aralik').onchange = e => {
      f.aralik = e.target.value;
      if (f.aralik === 'ozel' && !f.bas) { f.bas = gunEkle(bugunISO(), -30); f.bit = bugunISO(); }
      this.ciz(kap);
    };
    kap.querySelector('#f-odeme').onchange = e => { f.odeme = e.target.value; this.ciz(kap); };
    const fb = kap.querySelector('#f-bas'), fs = kap.querySelector('#f-bit');
    if (fb) fb.onchange = () => { f.bas = fb.value; this.ciz(kap); };
    if (fs) fs.onchange = () => { f.bit = fs.value; this.ciz(kap); };
    kap.querySelectorAll('[data-yeni2]').forEach(b => b.onclick = () => I.satisModal());
    kap.querySelectorAll('[data-iade]').forEach(b => b.onclick = () => I.iadeModal(b.dataset.iade));
    kap.querySelectorAll('[data-cari]').forEach(b => b.onclick = () => git('cari', { musteriId: b.dataset.cari }));
    kap.querySelectorAll('[data-sil]').forEach(b => b.onclick = async () => {
      if (!await onay('Bu satış kaydı silinsin mi?', {
        onayYazi: 'Evet, sil',
        aciklama: 'Stok geri eklenir, varsa oluşturulan çek kaydı da silinir.'
      })) return;
      S.hareketSil(b.dataset.sil);
      toast('Satış silindi.', 'ok');
    });
  }
};
