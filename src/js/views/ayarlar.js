/* ===== Ayarlar & Yedekleme ===== */
import { esc, N, TL, toast, onay, tam, paraSimgesiAyarla, trTarih } from '../util.js';
import * as S from '../store.js';
import { demoVerisi } from '../demo.js';
import * as depo from '../depo.js';
import * as B from '../bulut.js';
import * as O from '../oturum.js';
import { aktarmaModal, bulutSayimi } from '../aktarma.js';

/** Demo veri setini yukler (once onay alir) */
export async function demoYukle(sorMesaji = 'Demo veriler yüklensin mi?') {
  const doluMu = S.V.partiler.length || S.V.hareketler.length || S.V.kasa.length;
  if (!await onay(sorMesaji, {
    baslik: 'Demo Verileri Yükle', onayYazi: 'Evet, demo verileri yükle', tehlike: !!doluMu,
    aciklama: doluMu
      ? 'DİKKAT: Şu anki tüm kayıtlarınız silinip yerine örnek veriler gelecek. Önce yedek almanız önerilir.'
      : 'Örnek partiler, satışlar, müşteriler, çekler ve kasa hareketleri yüklenecek. İstediğiniz zaman "Tüm Verileri Sil" ile temizleyebilirsiniz.'
  })) return false;
  S.hepsiniDegistir(demoVerisi());
  paraSimgesiAyarla(S.V.ayarlar.paraBirimi);
  await S.kaydet({ hemen: true });
  toast('Demo veriler yüklendi.', 'ok');
  S.bildir();
  return true;
}

/* ---------- Bulut baglantisi karti ---------- */
function bulutKartiCiz(kap) {
  const gov = kap.querySelector('#bulut-gov');
  if (!gov) return;

  const girisli = B.girisliMi();
  const at = O.atolye();
  const kisi = B.kullanici();

  if (!girisli) {
    gov.innerHTML = `
      <div class="kucuk silik" style="margin-bottom:13px;line-height:1.6">
        Şu an kayıtlarınız <b>yalnızca bu cihazda</b> duruyor. Buluta bağlanırsanız
        aynı kayıtlara telefondan ve diğer bilgisayarlardan da ulaşabilirsiniz.
        <br><br>Bağlanmadan da uygulamayı bugünkü gibi kullanmaya devam edebilirsiniz.
      </div>
      <button class="btn btn-ana" id="b-giris">☁️ Buluta Giriş Yap</button>`;
    gov.querySelector('#b-giris').onclick = () => O.girisModal(() => S.bildir());
    return;
  }

  if (!at) {
    gov.innerHTML = `
      <div class="satir" style="margin-bottom:12px">
        <span class="rz rz-sari">Atölye seçilmedi</span>
        <span class="kucuk silik">${esc((kisi && kisi.email) || '')}</span>
      </div>
      <div class="kucuk silik" style="margin-bottom:13px">
        Giriş yaptınız ama henüz bir atölyeye bağlı değilsiniz.
      </div>
      <div class="satir">
        <button class="btn btn-ana" id="b-atolye">🏭 Atölye Kur / Katıl</button>
        <button class="btn" id="b-cikis">Çıkış Yap</button>
      </div>`;
    gov.querySelector('#b-atolye').onclick = () => O.atolyeModal(() => S.bildir());
    gov.querySelector('#b-cikis').onclick = async () => { if (await O.cikis()) S.bildir(); };
    return;
  }

  gov.innerHTML = `
    <div class="satir" style="margin-bottom:12px">
      <span class="rz rz-yesil">✓ Bağlı</span>
      <span class="kucuk silik">${esc((kisi && kisi.email) || '')}</span>
    </div>
    <div class="ozet-satir"><span>Atölye</span><b>${esc(at.ad || '-')}</b></div>
    <div class="ozet-satir"><span>Rolünüz</span><b>${at.rol === 'yonetici' ? 'Yönetici' : 'Çalışan'}</b></div>
    <div class="ozet-satir"><span>Katılım Kodu</span>
      <b><span class="kod" style="font-size:15px;letter-spacing:2px">${esc(at.katilim_kodu || '-')}</span></b></div>
    <div class="kucuk silik" style="margin:12px 0 13px;line-height:1.6">
      Yeni bir cihaz eklemek için: o cihazda giriş yapıp <b>Koda Katıl</b> deyin ve
      yukarıdaki kodu girin.
    </div>
    <div class="satir" style="margin-bottom:9px">
      <button class="btn btn-ana" id="b-aktar">⬆️ Verileri Buluta Aktar</button>
      <button class="btn" id="b-say">🔢 Buluttakini Say</button>
    </div>
    <div class="satir">
      <button class="btn" id="b-kopya">📋 Kodu Kopyala</button>
      <button class="btn" id="b-dene">🔌 Bağlantıyı Sına</button>
      <button class="btn" id="b-cikis">Çıkış Yap</button>
    </div>
    <div id="b-sonuc" class="kucuk" style="margin-top:11px"></div>`;

  gov.querySelector('#b-aktar').onclick = () => aktarmaModal();
  gov.querySelector('#b-say').onclick = async e => {
    const sonuc = gov.querySelector('#b-sonuc');
    e.target.disabled = true;
    sonuc.innerHTML = '<span class="silik">Sayılıyor…</span>';
    try {
      const s2 = await bulutSayimi();
      sonuc.innerHTML = 'Bulutta: ' +
        Object.entries(s2).map(([k, v]) => `${esc(k)} <b>${N(v)}</b>`).join(' · ');
    } catch (err) {
      sonuc.innerHTML = `<span style="color:var(--bad)">${esc(err.message)}</span>`;
    }
    e.target.disabled = false;
  };

  gov.querySelector('#b-kopya').onclick = async () => {
    try { await navigator.clipboard.writeText(at.katilim_kodu); toast('Kod kopyalandı.', 'ok'); }
    catch (_) { toast('Kopyalanamadı.', 'warn'); }
  };
  gov.querySelector('#b-cikis').onclick = async () => { if (await O.cikis()) S.bildir(); };
  gov.querySelector('#b-dene').onclick = async e => {
    const sonuc = gov.querySelector('#b-sonuc');
    e.target.disabled = true;
    sonuc.innerHTML = '<span class="silik">Sınanıyor…</span>';
    const bas = performance.now();
    try {
      const a = await B.atolyem();
      const ms = Math.round(performance.now() - bas);
      sonuc.innerHTML = a
        ? `<span style="color:var(--ok);font-weight:700">✓ Bağlantı çalışıyor</span>
           <span class="silik"> · ${ms} ms · ${esc(a.ad)}</span>`
        : '<span style="color:var(--bad);font-weight:700">Atölye bulunamadı</span>';
    } catch (err) {
      sonuc.innerHTML = `<span style="color:var(--bad);font-weight:700">✕ ${esc(err.message)}</span>`;
    }
    e.target.disabled = false;
  };
}

export default {
  baslik: 'Ayarlar',
  ustHtml: () => depo.yetenek.klasorAc
    ? `<button class="btn" data-e="klasor">📂 Veri Klasörü</button>` : '',
  ustOlay: { klasor: async () => { await depo.klasorAc(); } },

  ciz(kap) {
    const a = S.V.ayarlar;
    const sayilar = {
      Parti: S.V.partiler.length, Hareket: S.V.hareketler.length, Müşteri: S.V.musteriler.length,
      Tahsilat: S.V.tahsilatlar.length, Çek: S.V.cekler.length, 'Kasa Kaydı': S.V.kasa.length
    };

    kap.innerHTML = `
      <div class="izgara i2" style="align-items:start">
        <div style="display:flex;flex-direction:column;gap:16px">

          <div class="kart" id="bulut-kart"><div class="kart-bas"><h3>☁️ Bulut Bağlantısı</h3></div>
            <div class="kart-gov" id="bulut-gov"></div></div>

          <div class="kart"><div class="kart-bas"><h3>🏢 Genel Ayarlar</h3></div><div class="kart-gov">
            <div class="alan" style="margin-bottom:14px">
              <label>Firma / Atölye Adı</label>
              <input id="s-firma" value="${esc(a.firma || '')}" placeholder="örn. Örnek Tekstil">
              <div class="yardim">Sol üstte görünür.</div>
            </div>
            <div class="form-izgara" style="grid-template-columns:1fr 1fr">
              <div class="alan"><label>Para Birimi Simgesi</label>
                <input id="s-para" value="${esc(a.paraBirimi || '₺')}" maxlength="4"></div>
              <div class="alan"><label>Çek Hatırlatma Süresi</label>
                <select id="s-cek">
                  ${[7, 15, 30, 45, 60, 90].map(g => `<option value="${g}" ${Number(a.cekUyariGun) === g ? 'selected' : ''}>${g} gün kala</option>`).join('')}
                </select>
                <div class="yardim">Vadesine bu kadar gün kalan çekler panelde uyarı verir.</div>
              </div>
            </div>
            <div style="margin-top:16px"><button class="btn btn-ana" id="s-kaydet">💾 Ayarları Kaydet</button></div>
          </div></div>

          <div class="kart"><div class="kart-bas"><h3>💾 Yedekleme</h3></div><div class="kart-gov">
            <div class="kucuk silik" style="margin-bottom:14px">
              Tüm verileriniz bu cihazda saklanır ve her değişiklikte otomatik kaydedilir.
              ${depo.yetenek.otoYedek
                ? 'Uygulama ayrıca son 30 güne ait günlük yedek tutar. Yine de düzenli olarak'
                : 'Bu ortamda otomatik günlük yedek tutulmaz, bu yüzden düzenli olarak'}
              <b>dışa aktarıp</b> USB/bulut gibi ikinci bir yere kopyalamanız önerilir.
            </div>
            <div class="satir">
              <button class="btn btn-ana" id="s-disa">⬇️ Yedek Al (Dışa Aktar)</button>
              <button class="btn" id="s-ice">⬆️ Yedekten Geri Yükle</button>
              ${depo.yetenek.klasorAc ? `<button class="btn" id="s-klasor">📂 Veri Klasörünü Aç</button>` : ''}
            </div>
            <div class="kucuk silik" style="margin-top:12px">
              Çalışma ortamı: <b>${esc(depo.ORTAM_ADI)}</b><br>
              Veriler: <span id="s-yol" class="kod" style="background:#eef2f8;color:var(--ink-2)">...</span></div>
          </div></div>

          <div class="kart"><div class="kart-bas"><h3>🎬 Demo (Deneme) Verileri</h3></div><div class="kart-gov">
            <div class="kucuk silik" style="margin-bottom:14px">
              Programı gerçek verilerinizle kullanmadan önce nasıl göründüğünü denemek isterseniz,
              örnek bir atölyenin <b>12 aylık kayıtlarını</b> yükleyebilirsiniz: partiler, fireler,
              seri dağılımları, satışlar, müşteri borçları, çekler ve kasa hareketleri.
              <br><br>Denemeniz bittiğinde aşağıdaki <b>Tüm Verileri Sil</b> ile temizleyip
              sıfırdan kendi kayıtlarınıza başlayabilirsiniz.
            </div>
            <button class="btn btn-ana" id="s-demo">🎬 Demo Verileri Yükle</button>
          </div></div>

          <div class="kart" style="border-color:#f2bcbc"><div class="kart-bas"><h3 style="color:var(--bad)">⚠️ Tehlikeli Bölge</h3></div>
            <div class="kart-gov">
            <div class="kucuk silik" style="margin-bottom:12px">Bu işlemler geri alınamaz. Önce yedek alın.</div>
            <button class="btn btn-teh" id="s-sifirla">🗑 Tüm Verileri Sil</button>
          </div></div>
        </div>

        <div style="display:flex;flex-direction:column;gap:16px">
          <div class="kart"><div class="kart-bas"><h3>📊 Veri Özeti</h3></div><div class="kart-gov">
            ${Object.entries(sayilar).map(([k, v]) => `<div class="ozet-satir"><span>${k}</span><b>${N(v)} kayıt</b></div>`).join('')}
            <div class="ozet-satir toplam"><span>Toplam</span><b>${N(Object.values(sayilar).reduce((s, x) => s + x, 0))} kayıt</b></div>
          </div></div>

          <div class="kart"><div class="kart-bas"><h3>❓ Nasıl Kullanılır?</h3></div><div class="kart-gov">
            <ol style="margin:0;padding-left:20px;line-height:1.85;font-size:13.6px">
              <li><b>Üretim</b> sayfasından <b>Yeni Kesim Partisi</b> ekleyin (kesim kodu + adet).</li>
              <li>Mal elinize ulaşınca <b>📦 Giriş</b> ile gelen adedi ve fireyi girin, kaçlı paketlendiğini yazın —
                  seri sayısı otomatik hesaplanır, isterseniz elle düzeltirsiniz.</li>
              <li>Seriler önce <b>Depo</b>ya girer. <b>🚚 Sevk</b> ile mağazaya veya e-ticarete aktarın.</li>
              <li><b>💰 Satış</b> ile müşteri, fiyat ve ödeme şeklini (nakit / havale / vadeli / çek) girin.</li>
              <li>Vadeli satışlar <b>Müşteriler</b> sayfasında borç olarak görünür; para gelince <b>🤝 Tahsilat</b> girin.</li>
              <li>Aldığınız ve verdiğiniz çekleri <b>Çekler</b> sayfasına işleyin — vadesi yaklaşınca panelde uyarı çıkar.</li>
              <li>Diğer tüm gelir/giderleri <b>Kasa</b> sayfasından girin.</li>
            </ol>
          </div></div>

          <div class="kart"><div class="kart-bas"><h3>⌨️ Kısayollar</h3></div><div class="kart-gov">
            <div class="ozet-satir"><span>Yeni satış</span><b>Ctrl + S</b></div>
            <div class="ozet-satir"><span>Yeni kesim partisi</span><b>Ctrl + K</b></div>
            <div class="ozet-satir"><span>Pencereyi kapat</span><b>Esc</b></div>
            <div class="ozet-satir"><span>Yazdır</span><b>Ctrl + P</b></div>
          </div></div>
        </div>
      </div>`;

    bulutKartiCiz(kap);

    depo.veriYolu().then(y => { const e = kap.querySelector('#s-yol'); if (e) e.textContent = y; });

    kap.querySelector('#s-kaydet').onclick = () => {
      S.ayarKaydet({
        firma: kap.querySelector('#s-firma').value.trim(),
        paraBirimi: kap.querySelector('#s-para').value.trim() || '₺',
        cekUyariGun: tam(kap.querySelector('#s-cek').value, 30)
      });
      paraSimgesiAyarla(S.V.ayarlar.paraBirimi);
      toast('Ayarlar kaydedildi.', 'ok');
      S.bildir();
    };
    const klasorDugme = kap.querySelector('#s-klasor');
    if (klasorDugme) klasorDugme.onclick = () => depo.klasorAc();
    kap.querySelector('#s-demo').onclick = () => demoYukle();
    kap.querySelector('#s-disa').onclick = async () => {
      const r = await depo.disaAktar(S.disaAktarilacak());
      if (r.ok) toast(r.indirildi ? 'Yedek indirildi: ' + r.yol : 'Yedek kaydedildi.', 'ok');
    };
    kap.querySelector('#s-ice').onclick = async () => {
      const r = await depo.iceAktar();
      if (!r.ok) { if (r.hata) toast(r.hata, 'bad'); return; }
      if (!await onay('Yedekteki veriler yüklensin mi?', {
        onayYazi: 'Evet, geri yükle',
        aciklama: 'Şu anki tüm veriler yedektekiyle değiştirilecek.'
      })) return;
      S.hepsiniDegistir(r.veri);
      paraSimgesiAyarla(S.V.ayarlar.paraBirimi);
      await S.kaydet({ hemen: true });
      toast('Yedek geri yüklendi.', 'ok');
      S.bildir();
    };
    kap.querySelector('#s-sifirla').onclick = async () => {
      if (!await onay('TÜM veriler silinecek!', {
        baslik: 'Tüm Verileri Sil', onayYazi: 'Evet, hepsini sil',
        aciklama: 'Partiler, satışlar, müşteriler, çekler ve kasa kayıtları kalıcı olarak silinir.'
      })) return;
      if (!await onay('Son kez soruyorum: emin misiniz?', { onayYazi: 'Sil' })) return;
      S.hepsiniTemizle();
      await S.kaydet({ hemen: true });
      toast('Tüm veriler silindi.', 'warn');
    };
  }
};
