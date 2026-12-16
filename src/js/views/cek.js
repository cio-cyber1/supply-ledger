/* ===== Çek Takibi ===== */
import { esc, TL, N, trTarih, nrm, bosDurum, onay, toast, csvYap, bugunISO, gunFarki, ayEtiket } from '../util.js';
import * as S from '../store.js';
import * as depo from '../depo.js';
import { sutunGrafik } from '../charts.js';
import * as I from '../islemler.js';

let sekme = 'bekleyen', q = '';

const DURUM = {
  bekliyor: { ad: 'Bekliyor', rz: 'rz-sari' },
  tahsil: { ad: 'Tahsil Edildi', rz: 'rz-yesil' },
  odendi: { ad: 'Ödendi', rz: 'rz-mavi' },
  ciro: { ad: 'Ciro Edildi', rz: 'rz-mor' },
  karsiliksiz: { ad: 'Karşılıksız', rz: 'rz-kirmizi' }
};

export function gunRozet(kalanGun) {
  if (kalanGun < 0) return `<span class="rz rz-kirmizi">${N(-kalanGun)} gün geçti</span>`;
  if (kalanGun === 0) return `<span class="rz rz-kirmizi">BUGÜN</span>`;
  if (kalanGun <= 7) return `<span class="rz rz-kirmizi">${N(kalanGun)} gün kaldı</span>`;
  if (kalanGun <= 30) return `<span class="rz rz-sari">${N(kalanGun)} gün kaldı</span>`;
  return `<span class="rz rz-gri">${N(kalanGun)} gün</span>`;
};

export default {
  baslik: 'Çek Takibi',
  ustHtml: () => `<button class="btn" data-e="disa">⬇ Excel</button>
                  <button class="btn" data-e="verilen">📤 Verdiğim Çek</button>
                  <button class="btn btn-ana" data-e="alinan">📥 Aldığım Çek</button>`,
  ustOlay: {
    alinan: () => I.cekModal(null, 'alinan'),
    verilen: () => I.cekModal(null, 'verilen'),
    disa: async () => {
      const b = ['Tur', 'Kisi/Firma', 'Banka', 'Cek No', 'Tutar', 'Vade', 'Durum', 'Kapanis',
        'Ciro Edilen Kisi', 'Ciro Gider Kategorisi', 'Ciro Aciklama', 'Not'];
      const r = S.V.cekler.slice().sort((a, c) => String(a.vadeTarihi).localeCompare(String(c.vadeTarihi)))
        .map(c => [c.yon === 'alinan' ? 'Alinan' : 'Verilen', c.kisi, c.banka, c.cekNo,
        Number(c.tutar || 0).toFixed(2), c.vadeTarihi, DURUM[c.durum]?.ad, c.kapanisTarihi || '',
        c.ciroKime || '', c.ciroGider ? (c.ciroKategori || '') : '', c.ciroAciklama || '', c.not || '']);
      const r2 = await depo.csvKaydet('cekler.csv', csvYap(b, r));
      if (r2.ok) toast('Excel dosyası kaydedildi.', 'ok');
    }
  },

  ciz(kap) {
    const bug = bugunISO();
    const hepsi = S.V.cekler.map(c => ({ ...c, kalanGun: c.vadeTarihi ? gunFarki(bug, c.vadeTarihi) : 9999 }))
      .sort((a, b) => String(a.vadeTarihi).localeCompare(String(b.vadeTarihi)));
    const oz = S.cekOzet();
    const qq = nrm(q);
    const liste = hepsi.filter(c => {
      if (qq && !(nrm(c.kisi).includes(qq) || nrm(c.banka).includes(qq) || nrm(c.cekNo).includes(qq))) return false;
      if (sekme === 'bekleyen') return c.durum === 'bekliyor';
      if (sekme === 'alinan') return c.yon === 'alinan';
      if (sekme === 'verilen') return c.yon === 'verilen';
      if (sekme === 'ciro') return c.durum === 'ciro';
      if (sekme === 'gecmis') return c.durum !== 'bekliyor';
      return true;
    });

    // Yaklasan 6 ay icin vade takvimi
    const d = new Date(); d.setDate(1);
    const aylar = [];
    for (let i = 0; i < 6; i++) {
      const t = new Date(d.getFullYear(), d.getMonth() + i, 1);
      aylar.push(t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0'));
    }
    const gel = aylar.map(a => hepsi.filter(c => c.durum === 'bekliyor' && c.yon === 'alinan' && String(c.vadeTarihi).slice(0, 7) === a)
      .reduce((s, c) => s + (Number(c.tutar) || 0), 0));
    const cik = aylar.map(a => hepsi.filter(c => c.durum === 'bekliyor' && c.yon === 'verilen' && String(c.vadeTarihi).slice(0, 7) === a)
      .reduce((s, c) => s + (Number(c.tutar) || 0), 0));

    const yakin = hepsi.filter(c => c.durum === 'bekliyor' && c.kalanGun <= 30);

    kap.innerHTML = `
      <div class="izgara i5" style="margin-bottom:16px">
        <div class="kpi ok"><div class="kpi-ust">📥 Alacağım Çekler</div><div class="kpi-deger">${TL(oz.alinanBekleyen)}</div>
          <div class="kpi-alt"><b>${N(oz.alinanAdet)}</b> adet bekliyor</div></div>
        <div class="kpi bad"><div class="kpi-ust">📤 Ödeyeceğim Çekler</div><div class="kpi-deger">${TL(oz.verilenBekleyen)}</div>
          <div class="kpi-alt"><b>${N(oz.verilenAdet)}</b> adet bekliyor</div></div>
        <div class="kpi ${oz.alinanBekleyen - oz.verilenBekleyen >= 0 ? '' : 'warn'}">
          <div class="kpi-ust">⚖️ Net Durum</div>
          <div class="kpi-deger" style="color:${oz.alinanBekleyen - oz.verilenBekleyen >= 0 ? 'var(--ok)' : 'var(--bad)'}">${TL(oz.alinanBekleyen - oz.verilenBekleyen)}</div>
          <div class="kpi-alt">alacak − borç</div></div>
        <div class="kpi ${yakin.length ? 'warn' : ''}"><div class="kpi-ust">⏰ 30 Güne Kalan</div>
          <div class="kpi-deger">${N(yakin.length)}</div>
          <div class="kpi-alt">${yakin.length ? 'toplam <b>' + TL(yakin.reduce((s, c) => s + (Number(c.tutar) || 0), 0)) + '</b>' : 'yaklaşan çek yok'}</div></div>
        <div class="kpi mor"><div class="kpi-ust">🔁 Ciro Ettiklerim</div>
          <div class="kpi-deger">${TL(oz.ciroToplam)}</div>
          <div class="kpi-alt">${oz.ciroAdet ? '<b>' + N(oz.ciroAdet) + '</b> çek başkasına devredildi' : 'ciro edilen çek yok'}</div></div>
      </div>

      <div class="kart" style="margin-bottom:16px">
        <div class="kart-bas"><h3>📅 Vade Takvimi (önümüzdeki 6 ay)</h3></div>
        <div class="kart-gov">${sutunGrafik({
      etiketler: aylar.map(ayEtiket),
      seriler: [
        { ad: 'Alacak (gelen çek)', renk: '#0f9d63', degerler: gel },
        { ad: 'Borç (verilen çek)', renk: '#d0343a', degerler: cik }
      ], yukseklik: 220
    })}</div></div>

      <div class="sekmeler">
        <button class="sekme ${sekme === 'bekleyen' ? 'aktif' : ''}" data-sekme="bekleyen">⏳ Bekleyenler (${N(oz.alinanAdet + oz.verilenAdet)})</button>
        <button class="sekme ${sekme === 'alinan' ? 'aktif' : ''}" data-sekme="alinan">📥 Aldıklarım</button>
        <button class="sekme ${sekme === 'verilen' ? 'aktif' : ''}" data-sekme="verilen">📤 Verdiklerim</button>
        <button class="sekme ${sekme === 'ciro' ? 'aktif' : ''}" data-sekme="ciro">🔁 Ciro Ettiklerim${oz.ciroAdet ? ' (' + N(oz.ciroAdet) + ')' : ''}</button>
        <button class="sekme ${sekme === 'gecmis' ? 'aktif' : ''}" data-sekme="gecmis">✅ Kapananlar</button>
        <button class="sekme ${sekme === 'hepsi' ? 'aktif' : ''}" data-sekme="hepsi">Tümü</button>
      </div>

      <div class="arac">
        <div class="ara-kutu"><span class="ara-ikon">🔍</span>
          <input id="ara" placeholder="Kişi, banka veya çek no ara..." value="${esc(q)}"></div>
        <span class="silik kucuk" style="margin-left:auto">${N(liste.length)} çek</span>
      </div>

      <div class="kart"><div class="kart-gov sifir">
      ${liste.length ? `<div class="tablo-sar"><table class="tbl"><thead><tr>
        <th>Tür</th><th class="mob-bas">Kişi / Firma</th><th>Banka</th><th class="mob-gizle">Çek No</th>
        <th class="sag">Tutar</th><th>Vade</th><th data-kisa="Kalan">Kalan Süre</th><th>Durum</th>
        <th class="mob-eylem"></th>
      </tr></thead><tbody>
      ${liste.map(c => `<tr>
        <td>${c.yon === 'alinan' ? '<span class="rz rz-yesil">📥 Alınan</span>' : '<span class="rz rz-kirmizi">📤 Verilen</span>'}</td>
        <td class="kalin">${esc(c.kisi || '-')}${c.not ? `<div class="kucuk silik">${esc(c.not)}</div>` : ''}
          ${c.durum === 'ciro' ? `<div class="kucuk" style="color:var(--mor);font-weight:700">
            🔁 ${esc(c.ciroKime || '-')} adına ciro${c.ciroGider && c.ciroKategori ? ' · ' + esc(c.ciroKategori) : ''}
            ${c.ciroAciklama ? `<span class="silik" style="font-weight:400"> · ${esc(c.ciroAciklama)}</span>` : ''}</div>` : ''}</td>
        <td>${esc(c.banka || '-')}</td>
        <td class="silik kucuk">${esc(c.cekNo || '-')}</td>
        <td class="sag para ${c.yon === 'alinan' ? 'art' : 'eks'}">${TL(c.tutar)}</td>
        <td class="num">${trTarih(c.vadeTarihi)}</td>
        <td>${c.durum === 'bekliyor' ? gunRozet(c.kalanGun)
          : `<span class="silik kucuk">${c.durum === 'ciro' ? 'Ciro: ' : ''}${c.kapanisTarihi ? trTarih(c.kapanisTarihi) : '-'}</span>`}</td>
        <td><span class="rz ${DURUM[c.durum]?.rz || 'rz-gri'}">${DURUM[c.durum]?.ad || c.durum}</span></td>
        <td class="sag" style="white-space:nowrap">
          ${c.durum === 'bekliyor' ? `<button class="btn btn-xs btn-ok" data-kapat2="${c.id}">${c.yon === 'alinan' ? '📥 Tahsil' : '📤 Öde'}</button>` : ''}
          ${c.durum === 'bekliyor' && c.yon === 'alinan' ? `<button class="btn btn-xs" data-ciro="${c.id}" title="Çeki başkasına ciro et">🔁 Ciro</button>` : ''}
          ${c.durum === 'ciro' ? `<button class="btn btn-xs" data-cirogeri="${c.id}" title="Ciroyu geri al">↩ Ciroyu Geri Al</button>` : ''}
          <button class="btn btn-xs" data-duz="${c.id}">✏️</button>
          <button class="btn btn-xs" data-sil="${c.id}">🗑</button>
        </td></tr>`).join('')}
      </tbody></table></div>`
        : bosDurum('🧾', 'Çek kaydı yok', 'Aldığınız veya verdiğiniz çekleri ekleyerek vadeleri takip edin.',
          '<button class="btn btn-ana" data-yeni2>📥 Aldığım Çek Ekle</button>')}
      </div></div>`;

    kap.querySelectorAll('[data-sekme]').forEach(b => b.onclick = () => { sekme = b.dataset.sekme; this.ciz(kap); });
    const ara = kap.querySelector('#ara');
    if (ara) ara.oninput = () => { q = ara.value; this.ciz(kap); kap.querySelector('#ara').focus(); };
    kap.querySelectorAll('[data-yeni2]').forEach(b => b.onclick = () => I.cekModal(null, 'alinan'));
    kap.querySelectorAll('[data-kapat2]').forEach(b => b.onclick = () => I.cekKapatModal(b.dataset.kapat2));
    kap.querySelectorAll('[data-ciro]').forEach(b => b.onclick = () => I.ciroModal(b.dataset.ciro));
    kap.querySelectorAll('[data-cirogeri]').forEach(b => b.onclick = () => I.ciroGeriAl(b.dataset.cirogeri));
    kap.querySelectorAll('[data-duz]').forEach(b => b.onclick = () => I.cekModal(b.dataset.duz));
    kap.querySelectorAll('[data-sil]').forEach(b => b.onclick = async () => {
      if (!await onay('Bu çek kaydı silinsin mi?', { onayYazi: 'Sil' })) return;
      S.sil('cekler', b.dataset.sil);
      toast('Çek silindi.', 'ok');
    });
  }
};
