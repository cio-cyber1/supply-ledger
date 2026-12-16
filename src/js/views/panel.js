/* ===== Panel (Ana Ekran) ===== */
import { esc, TL, N, trTarih, bugunISO, bosDurum, gunFarki } from '../util.js';
import * as S from '../store.js';
import { KONUMLAR, ODEME_TIPLERI } from '../store.js';
import { cizgiGrafik, sutunGrafik, halkaGrafik, yatayGrafik } from '../charts.js';
import * as I from '../islemler.js';
import { ayEtiket } from '../util.js';
import { git } from '../app.js';
import { demoYukle } from './ayarlar.js';

export default {
  baslik: 'Panel',
  ustHtml: () => `
    <button class="btn" data-e="yeni-parti">✂️ Yeni Kesim</button>
    <button class="btn btn-ana" data-e="yeni-satis">💰 Yeni Satış</button>`,
  ustOlay: {
    'yeni-parti': () => I.partiModal(),
    'yeni-satis': () => I.satisModal()
  },

  ciz(kap) {
    // Hic veri yoksa karsilama ekrani
    if (!S.V.partiler.length && !S.V.hareketler.length && !S.V.kasa.length && !S.V.cekler.length) {
      kap.innerHTML = `
        <div class="kart" style="max-width:820px;margin:30px auto 16px">
          <div class="kart-gov" style="text-align:center;padding:38px 34px">
            <div style="font-size:52px;line-height:1">👖</div>
            <h2 style="margin:12px 0 6px;font-size:23px">Supply Ledger’a hoş geldiniz</h2>
            <div class="silik" style="max-width:520px;margin:0 auto 26px;line-height:1.6">
              Kesimden paketlemeye, stoktan satışa, cari hesaptan çek ve kasa takibine kadar
              her şeyi tek yerden yönetin. Başlamak için bir yol seçin:
            </div>
            <div class="izgara i2" style="gap:14px;text-align:left">
              <div style="border:1px solid var(--line);border-radius:var(--r-sm);padding:18px">
                <div style="font-size:26px">✂️</div>
                <div class="kalin" style="margin:6px 0 4px">Hemen başla</div>
                <div class="kucuk silik" style="margin-bottom:14px;min-height:56px">
                  İlk kesim partinizi ekleyin. Kesim kodu ve adedi girmeniz yeterli,
                  gerisini program adım adım soracak.</div>
                <button class="btn btn-ana btn-blok" data-e="yeni-parti2">✂️ İlk Kesim Partisini Ekle</button>
              </div>
              <div style="border:1px solid var(--line);border-radius:var(--r-sm);padding:18px;background:#fafcff">
                <div style="font-size:26px">🎬</div>
                <div class="kalin" style="margin:6px 0 4px">Önce dene</div>
                <div class="kucuk silik" style="margin-bottom:14px;min-height:56px">
                  Örnek bir atölyenin 12 aylık kayıtlarını yükleyip programın dolu halini
                  görün. Sonra tek tıkla temizleyebilirsiniz.</div>
                <button class="btn btn-blok" data-e="demo">🎬 Demo Verileri Yükle</button>
              </div>
            </div>
          </div>
        </div>`;
      kap.querySelector('[data-e="yeni-parti2"]').onclick = () => I.partiModal();
      kap.querySelector('[data-e="demo"]').onclick = () => demoYukle();
      return;
    }

    const stok = S.stokOzeti();
    const defter = S.kasaDefteri();
    const bakiye = S.kasaBakiye(defter);
    const aylar = S.aylikOzet(12);
    const buAy = aylar[aylar.length - 1] || { ciro: 0, gelir: 0, gider: 0 };
    const gecenAy = aylar[aylar.length - 2] || { ciro: 0 };
    const alacak = S.toplamAlacak();
    const cekOz = S.cekOzet();
    const uretimde = S.V.partiler.filter(p => p.durum === 'uretimde');
    const stoktaSeri = stok.depo + stok.magaza + stok.eticaret;
    const stoktaAdet = stok.adet.depo + stok.adet.magaza + stok.adet.eticaret;
    const degisim = gecenAy.ciro > 0 ? ((buAy.ciro - gecenAy.ciro) / gecenAy.ciro) * 100 : null;

    kap.innerHTML = `
    <div class="izgara i4" style="margin-bottom:16px">
      <div class="kpi ok">
        <div class="kpi-ust">💰 Kasadaki Para</div>
        <div class="kpi-deger">${TL(bakiye.toplam)}</div>
        <div class="kpi-alt">Nakit <b>${TL(bakiye.nakit)}</b> · Banka <b>${TL(bakiye.banka)}</b></div>
      </div>
      <div class="kpi">
        <div class="kpi-ust">📈 Bu Ay Ciro</div>
        <div class="kpi-deger">${TL(buAy.ciro)}</div>
        <div class="kpi-alt">${degisim === null ? 'Geçen ay veri yok'
        : `Geçen aya göre <b style="color:${degisim >= 0 ? 'var(--ok)' : 'var(--bad)'}">${degisim >= 0 ? '▲' : '▼'} %${N(Math.abs(degisim))}</b>`}</div>
      </div>
      <div class="kpi ${alacak > 0 ? 'warn' : ''}">
        <div class="kpi-ust">🧾 Tahsil Edilecek</div>
        <div class="kpi-deger">${TL(alacak + cekOz.alinanBekleyen)}</div>
        <div class="kpi-alt">Açık hesap <b>${TL(alacak)}</b> · Çek <b>${TL(cekOz.alinanBekleyen)}</b></div>
      </div>
      <div class="kpi mor">
        <div class="kpi-ust">📦 Stoktaki Ürün</div>
        <div class="kpi-deger">${N(stoktaSeri)} <span style="font-size:15px;font-weight:600;color:var(--ink-3)">seri</span></div>
        <div class="kpi-alt"><b>${N(stoktaAdet)}</b> adet · ${N(uretimde.length)} parti üretimde</div>
      </div>
    </div>

    <div class="izgara i23" style="margin-bottom:16px">
      <div class="kart">
        <div class="kart-bas"><h3>📈 Aylık Ciro (son 12 ay)</h3>
          <div class="sag kucuk silik">Toplam: <b style="color:var(--ink)">${TL(aylar.reduce((s, a) => s + a.ciro, 0))}</b></div></div>
        <div class="kart-gov">${cizgiGrafik({
      etiketler: aylar.map(a => ayEtiket(a.ay)),
      seriler: [{ ad: 'Ciro', renk: '#1e5ba8', degerler: aylar.map(a => a.ciro) }],
      yukseklik: 250
    })}</div>
      </div>
      <div class="kart">
        <div class="kart-bas"><h3>📦 Stok Dağılımı</h3></div>
        <div class="kart-gov">
          ${halkaGrafik({
      dilimler: [
        { ad: 'Depo', deger: stok.depo, renk: KONUMLAR.depo.renk },
        { ad: 'Mağaza', deger: stok.magaza, renk: KONUMLAR.magaza.renk },
        { ad: 'E-Ticaret', deger: stok.eticaret, renk: KONUMLAR.eticaret.renk }
      ], boyut: 190, merkezUst: N(stoktaSeri), merkezAlt: 'seri stokta'
    })}
          <div style="margin-top:14px;display:flex;flex-direction:column;gap:7px">
            ${Object.entries(KONUMLAR).map(([k, v]) => `
              <div class="ozet-satir"><span><i class="nokta" style="background:${v.renk};margin-right:7px"></i>${v.ad}</span>
              <b>${N(stok[k])} seri<span class="silik" style="font-weight:400"> · ${N(stok.adet[k])} adet</span></b></div>`).join('')}
            <div class="ozet-satir"><span class="silik">✅ Satılan (toplam)</span><b>${N(stok.satilan)} seri</b></div>
          </div>
        </div>
      </div>
    </div>

    <div class="izgara i2" style="margin-bottom:16px">
      <div class="kart">
        <div class="kart-bas"><h3>💵 Gelir / Gider Karşılaştırma</h3>
          <div class="sag"><button class="btn btn-k" data-e="kasa-git">Detay →</button></div></div>
        <div class="kart-gov">${sutunGrafik({
      etiketler: aylar.slice(-6).map(a => ayEtiket(a.ay)),
      seriler: [
        { ad: 'Gelir', renk: '#0f9d63', degerler: aylar.slice(-6).map(a => a.gelir) },
        { ad: 'Gider', renk: '#d0343a', degerler: aylar.slice(-6).map(a => a.gider) }
      ], yukseklik: 240
    })}
          <div class="izgara i3" style="margin-top:12px;gap:10px">
            <div class="ozet-satir" style="border:none"><span>Bu ay gelir</span><b class="para art">${TL(buAy.gelir)}</b></div>
            <div class="ozet-satir" style="border:none"><span>Bu ay gider</span><b class="para eks">${TL(buAy.gider)}</b></div>
            <div class="ozet-satir" style="border:none"><span>Fark</span><b class="para ${buAy.gelir - buAy.gider >= 0 ? 'art' : 'eks'}">${TL(buAy.gelir - buAy.gider)}</b></div>
          </div>
        </div>
      </div>
      <div class="kart">
        <div class="kart-bas"><h3>🏆 En Çok Ciro Yapan Partiler</h3></div>
        <div class="kart-gov">${(() => {
        const l = S.enCokSatan(6);
        return l.length ? yatayGrafik({
          satirlar: l.map(x => ({ ad: x.kod, deger: x.ciro, alt: N(x.seri) + ' seri satıldı', renk: '#1e5ba8' }))
        }) : bosDurum('📊', 'Henüz satış yok', 'İlk satışınızı kaydedin.');
      })()}</div>
      </div>
    </div>

    <div class="izgara i2">
      <div class="kart">
        <div class="kart-bas"><h3>🏭 Üretimdeki Partiler</h3>
          <div class="sag"><button class="btn btn-k" data-e="uretim-git">Tümü →</button></div></div>
        <div class="kart-gov sifir">
          ${uretimde.length ? `<div class="tablo-sar"><table class="tbl"><thead><tr>
            <th class="mob-bas">Kod</th><th class="mob-bas">Model</th><th class="sag">Kesim</th>
            <th>Tarih</th><th class="mob-eylem"></th></tr></thead><tbody>
            ${uretimde.slice(0, 6).map(p => `<tr>
              <td><span class="kod">${esc(p.kod)}</span></td>
              <td>${esc(p.model || '-')}</td>
              <td class="sag num">${N(p.kesimAdet)}</td>
              <td class="silik kucuk">${trTarih(p.kesimTarihi)}</td>
              <td class="sag"><button class="btn btn-xs btn-ok" data-e="paketle" data-id="${p.id}">📦 Girişi Yap</button></td>
            </tr>`).join('')}</tbody></table></div>`
        : bosDurum('🏭', 'Üretimde parti yok', 'Yeni kesim ekleyerek başlayın.',
          '<button class="btn btn-ana" data-e="yeni-parti2">✂️ Yeni Kesim</button>')}
        </div>
      </div>

      <div class="kart">
        <div class="kart-bas"><h3>🔔 Borçlu Müşteriler</h3>
          <div class="sag"><button class="btn btn-k" data-e="cari-git">Tümü →</button></div></div>
        <div class="kart-gov sifir">
          ${(() => {
        const b = S.enCokBorclu(6);
        return b.length ? `<div class="tablo-sar"><table class="tbl"><thead><tr>
              <th class="mob-bas">Müşteri</th><th class="sag">Borç</th><th class="sag">Çekte</th>
              <th class="mob-eylem"></th></tr></thead><tbody>
              ${b.map(m => `<tr class="tikla" data-e="cari-ac" data-id="${m.id}">
                <td class="kalin">${esc(m.ad)}</td>
                <td class="sag para eks">${TL(m.kalan)}</td>
                <td class="sag silik num">${m.cekte ? TL(m.cekte) : '-'}</td>
                <td class="sag"><button class="btn btn-xs" data-e="tahsil" data-id="${m.id}">🤝 Tahsilat</button></td>
              </tr>`).join('')}</tbody></table></div>`
          : bosDurum('✅', 'Borçlu müşteri yok', 'Tüm hesaplar kapalı.');
      })()}
        </div>
      </div>
    </div>`;

    kap.querySelectorAll('[data-e]').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation();
      const t = b.dataset.e, id = b.dataset.id;
      if (t === 'paketle') I.paketlemeModal(id);
      else if (t === 'yeni-parti2') I.partiModal();
      else if (t === 'tahsil') I.tahsilatModal(id);
      else if (t === 'cari-ac') git('cari', { musteriId: id });
      else if (t === 'uretim-git') git('uretim');
      else if (t === 'cari-git') git('cari');
      else if (t === 'kasa-git') git('kasa');
    }));
  }
};
