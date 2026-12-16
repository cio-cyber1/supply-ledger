/* ===== Bulut oturumu: giris, atolye kurma / katilma =====
   Faz 4'te bulut baglantisi ISTEGE BAGLI bir eklentidir: uygulama giris
   yapilmadan da bugunku gibi yerel veriyle calisir. Iki yonlu senkron
   Faz 5'te devreye girecek.                                              */

import { modalAc, modalKapat, toast, onay, esc, el, $ } from './util.js';
import * as B from './bulut.js';
import * as SK from './senkron.js';

/* Bellekte tutulan atolye bilgisi (giristen sonra doldurulur) */
let atolyeBilgi = null;

export const atolye = () => atolyeBilgi;
export const baglıMi = () => B.girisliMi() && !!atolyeBilgi;

/** Sayfa acilisinda: saklanan oturumu geri yukle, atolyeyi ogren */
export async function baslat() {
  B.oturumuGeriYukle();
  if (!B.girisliMi()) return null;
  try {
    atolyeBilgi = await B.atolyem();
  } catch (e) {
    if (!e.agHatasi) atolyeBilgi = null;   // cevrimdisiysek eldekini koru
  }
  return atolyeBilgi;
}

/** Giris sonrasi atolye bilgisini tazeler */
async function atolyeTazele() {
  try { atolyeBilgi = await B.atolyem(); }
  catch (_) { atolyeBilgi = null; }
  return atolyeBilgi;
}

/* ================= Giris penceresi ================= */

export function girisModal(bitince) {
  modalAc({
    baslik: 'Buluta Giriş Yap', ikon: '☁️', genislik: 'dar', kapatilabilir: true,
    govde: `
      <div class="kucuk silik" style="margin-bottom:16px;line-height:1.6">
        Kayıtlarınızı diğer cihazlarla paylaşmak için giriş yapın.
        Hesabı size atölye yöneticisi verir.
      </div>
      <div class="alan" style="margin-bottom:13px">
        <label>E-posta</label>
        <input id="o-eposta" type="email" autocomplete="username" placeholder="ornek@eposta.com">
      </div>
      <div class="alan">
        <label>Şifre</label>
        <input id="o-sifre" type="password" autocomplete="current-password" placeholder="••••••••">
      </div>
      <div id="o-hata" class="kucuk" style="margin-top:12px;color:var(--bad);font-weight:600;display:none"></div>`,
    altHtml: `<button class="btn" data-kapat>Vazgeç</button>
              <button class="btn btn-ana" data-gir>☁️ Giriş Yap</button>`,
    onMount(m) {
      const eposta = m.querySelector('#o-eposta');
      const sifre = m.querySelector('#o-sifre');
      const hataEl = m.querySelector('#o-hata');
      const dugme = m.querySelector('[data-gir]');
      const hata = msj => { hataEl.textContent = msj; hataEl.style.display = 'block'; };

      const gir = async () => {
        hataEl.style.display = 'none';
        const e = eposta.value.trim(), s = sifre.value;
        if (!e || !s) return hata('E-posta ve şifre girin.');
        dugme.disabled = true;
        dugme.textContent = 'Bağlanıyor…';
        try {
          await B.girisYap(e, s);
          await atolyeTazele();
          modalKapat();
          toast('Giriş yapıldı.', 'ok');
          if (!atolyeBilgi) atolyeModal(bitince);
          else { SK.oturumDegisti(); if (bitince) bitince(atolyeBilgi); }
        } catch (err) {
          const m2 = String(err.message || '');
          hata(/invalid login/i.test(m2) ? 'E-posta veya şifre hatalı.'
             : /not confirmed/i.test(m2) ? 'Hesap henüz onaylanmamış. Yöneticinizden onaylatın.'
             : m2);
          dugme.disabled = false;
          dugme.textContent = '☁️ Giriş Yap';
        }
      };
      dugme.onclick = gir;
      [eposta, sifre].forEach(i => i.addEventListener('keydown', ev => { if (ev.key === 'Enter') gir(); }));
    }
  });
}

/* ================= Atolye kurma / katilma ================= */

export function atolyeModal(bitince) {
  modalAc({
    baslik: 'Atölye Bağlantısı', ikon: '🏭', genislik: 'genis', kapatilabilir: true,
    govde: `
      <div class="kucuk silik" style="margin-bottom:16px;line-height:1.6">
        Kayıtlar bir <b>atölyeye</b> bağlı tutulur. İlk kuran kişi atölyeyi oluşturur ve
        bir <b>katılım kodu</b> alır; diğerleri o kodla aynı kayıtlara bağlanır.
      </div>
      <div class="izgara i2" style="gap:14px">
        <div class="kart" style="box-shadow:none">
          <div class="kart-bas"><h3>🏭 Yeni Atölye Kur</h3></div>
          <div class="kart-gov">
            <div class="kucuk silik" style="margin-bottom:12px">İlk kuran kişi bunu seçer.</div>
            <div class="alan" style="margin-bottom:11px">
              <label>Atölye / Firma Adı *</label>
              <input id="a-ad" placeholder="örn. Örnek Tekstil">
            </div>
            <div class="alan" style="margin-bottom:13px">
              <label>Adınız <span class="ip">(opsiyonel)</span></label>
              <input id="a-kisi" placeholder="örn. Ali">
            </div>
            <button class="btn btn-ana btn-blok" data-kur>🏭 Atölyeyi Kur</button>
          </div>
        </div>
        <div class="kart" style="box-shadow:none">
          <div class="kart-bas"><h3>🔑 Koda Katıl</h3></div>
          <div class="kart-gov">
            <div class="kucuk silik" style="margin-bottom:12px">Atölye zaten kurulduysa bunu seçin.</div>
            <div class="alan" style="margin-bottom:11px">
              <label>Katılım Kodu *</label>
              <input id="a-kod" placeholder="örn. KRT4M9" maxlength="8"
                     style="text-transform:uppercase;letter-spacing:3px;font-weight:700">
            </div>
            <div class="alan" style="margin-bottom:13px">
              <label>Adınız <span class="ip">(opsiyonel)</span></label>
              <input id="a-kisi2" placeholder="örn. Ahmet">
            </div>
            <button class="btn btn-blok" data-katil>🔑 Katıl</button>
          </div>
        </div>
      </div>
      <div id="a-hata" class="kucuk" style="margin-top:14px;color:var(--bad);font-weight:600;display:none"></div>`,
    onMount(m) {
      const hataEl = m.querySelector('#a-hata');
      const hata = msj => { hataEl.textContent = msj; hataEl.style.display = 'block'; };
      const kilit = (dugme, yazi) => { dugme.disabled = true; dugme.textContent = yazi; };

      m.querySelector('[data-kur]').onclick = async e => {
        hataEl.style.display = 'none';
        const ad = m.querySelector('#a-ad').value.trim();
        if (!ad) return hata('Atölye adını yazın.');
        kilit(e.target, 'Kuruluyor…');
        try {
          const r = await B.atolyeKur(ad, m.querySelector('#a-kisi').value.trim());
          await atolyeTazele();
          modalKapat();
          kodModal(r && (r.katilim_kodu || r.katilimKodu));
          SK.oturumDegisti();
          if (bitince) bitince(atolyeBilgi);
        } catch (err) {
          hata(err.message); e.target.disabled = false; e.target.textContent = '🏭 Atölyeyi Kur';
        }
      };

      m.querySelector('[data-katil]').onclick = async e => {
        hataEl.style.display = 'none';
        const kod = m.querySelector('#a-kod').value.trim().toUpperCase();
        if (!kod) return hata('Katılım kodunu yazın.');
        kilit(e.target, 'Bağlanıyor…');
        try {
          await B.atolyeyeKatil(kod, m.querySelector('#a-kisi2').value.trim());
          await atolyeTazele();
          modalKapat();
          toast('Atölyeye bağlandınız: ' + (atolyeBilgi ? atolyeBilgi.ad : ''), 'ok');
          SK.oturumDegisti();
          if (bitince) bitince(atolyeBilgi);
        } catch (err) {
          hata(err.message); e.target.disabled = false; e.target.textContent = '🔑 Katıl';
        }
      };
    }
  });
}

/** Atolye kurulunca katilim kodunu buyuk puntoyla gosterir */
export function kodModal(kod) {
  if (!kod) return;
  modalAc({
    baslik: 'Atölye Kuruldu', ikon: '✅', genislik: 'dar',
    govde: `
      <div style="text-align:center;padding:6px 0 4px">
        <div class="kucuk silik" style="margin-bottom:12px">Diğer cihazlar bu kodla bağlanacak:</div>
        <div style="font-family:'Cascadia Mono',Consolas,monospace;font-size:34px;font-weight:800;
                    letter-spacing:7px;color:var(--brand);background:var(--brand-soft);
                    padding:16px 10px;border-radius:12px;user-select:all">${esc(kod)}</div>
        <div class="kucuk silik" style="margin-top:14px;line-height:1.6">
          Bu kodu bir yere not edin. Ayarlar → Bulut Bağlantısı bölümünden
          her zaman tekrar görebilirsiniz.
        </div>
      </div>`,
    altHtml: `<button class="btn" data-kopya>📋 Kopyala</button>
              <button class="btn btn-ana" data-kapat>Tamam</button>`,
    onMount(m) {
      m.querySelector('[data-kopya]').onclick = async () => {
        try { await navigator.clipboard.writeText(kod); toast('Kod kopyalandı.', 'ok'); }
        catch (_) { toast('Kopyalanamadı, elle not alın.', 'warn'); }
      };
    }
  });
}

/** Cikis yapar (yerel kayitlara dokunmaz) */
export async function cikis() {
  if (!await onay('Buluttan çıkış yapılsın mı?', {
    onayYazi: 'Evet, çıkış yap', tehlike: false,
    aciklama: 'Bu cihazdaki kayıtlarınız silinmez, yerinde durur.'
  })) return false;
  await B.cikisYap();
  atolyeBilgi = null;
  SK.oturumDegisti();
  toast('Çıkış yapıldı.', 'ok');
  return true;
}
