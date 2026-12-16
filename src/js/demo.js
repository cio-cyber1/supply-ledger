/* ===== Demo (deneme) veri seti =====
   Gercekci bir kot atolyesinin son 12 aylik hareketlerini uretir.
   Tarihler her zaman "bugune gore" hesaplanir, bu yuzden grafikler hep dolu gorunur. */
import { bugunISO, gunEkle } from './util.js';

/* Deterministik rastgelelik (her yuklemede ayni demo) */
function uretec(tohum) {
  let s = tohum >>> 0;
  return (min, maks) => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return min + Math.floor((s / 4294967296) * (maks - min + 1));
  };
}

const MODELLER = [
  { model: 'Slim Fit Erkek', renk: 'Koyu Mavi', hex: '#22406e' },
  { model: 'Mom Jean Kadın', renk: 'Açık Mavi', hex: '#7fa8d4' },
  { model: 'Yüksek Bel Kadın', renk: 'Siyah', hex: '#2b2f36' },
  { model: 'Regular Erkek', renk: 'Buz Mavi', hex: '#a8c6e2' },
  { model: 'Skinny Kadın', renk: 'Antrasit', hex: '#4a4f59' },
  { model: 'Baggy Unisex', renk: 'Yıkamalı', hex: '#6e8fb5' },
  { model: 'Straight Erkek', renk: 'Ham Denim', hex: '#1b2f4d' },
  { model: 'Flare Kadın', renk: 'Orta Mavi', hex: '#43689b' },
  { model: 'Jogger Erkek', renk: 'Taş Yıkama', hex: '#93a7bd' },
  { model: 'Culotte Kadın', renk: 'Beyaz', hex: '#dfe4ea' },
  { model: 'Cargo Unisex', renk: 'Haki', hex: '#6d6f4a' },
  { model: 'Boyfriend Kadın', renk: 'Vintage Mavi', hex: '#5b81ab' }
];

/* Demo icin basit bir pantolon silueti (gercek fotograf yerine SVG) */
function demoGorsel(hex, yazi) {
  const acik = hex === '#dfe4ea';
  const iz = acik ? '#9aa3ae' : 'rgba(255,255,255,.42)';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="360" viewBox="0 0 360 360">
    <rect width="360" height="360" fill="#eef2f8"/>
    <path d="M112 44h136l14 78-16 194h-52l-14-140-14 140h-52l-16-194z" fill="${hex}"/>
    <path d="M112 44h136l4 22H108z" fill="${iz}" opacity=".5"/>
    <path d="M180 70v168" stroke="${iz}" stroke-width="3" stroke-dasharray="7 6" fill="none"/>
    <path d="M124 92h34v26h-34z" fill="none" stroke="${iz}" stroke-width="3"/>
    <path d="M202 92h34v26h-34z" fill="none" stroke="${iz}" stroke-width="3"/>
    <text x="180" y="342" font-family="Segoe UI,sans-serif" font-size="20" font-weight="700"
      fill="#3d4f6d" text-anchor="middle">${yazi}</text>
  </svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

/** Toplam adedi seri sayisina esit dagitir (store.seriDagit ile ayni kural) */
function dagit(toplam, seri) {
  if (seri <= 0 || toplam <= 0) return [];
  const taban = Math.floor(toplam / seri), fazla = toplam % seri;
  const c = [];
  if (seri - fazla > 0) c.push({ adet: taban, sayi: seri - fazla });
  if (fazla > 0) c.push({ adet: taban + 1, sayi: fazla });
  return c;
}

const MUSTERILER = [
  { id: 'dm1', ad: 'Mehmet Tekstil', telefon: '0500 000 00 01', adres: 'Merter / İstanbul', not: 'En büyük alıcı, genelde havale.' },
  { id: 'dm2', ad: 'Osmanbey Jeans', telefon: '0500 000 00 02', adres: 'Şişli / İstanbul', not: 'Vadeli çalışıyor.' },
  { id: 'dm3', ad: 'Ali Toptan Giyim', telefon: '0500 000 00 03', adres: 'İnegöl / Bursa', not: '' },
  { id: 'dm4', ad: 'Ege Moda', telefon: '0500 000 00 04', adres: 'Konak / İzmir', not: 'Çek ile ödüyor.' },
  { id: 'dm5', ad: 'Başkent Butik', telefon: '0500 000 00 05', adres: 'Çankaya / Ankara', not: '' },
  { id: 'dm6', ad: 'Anadolu Giyim', telefon: '0500 000 00 06', adres: 'Gaziantep', not: '' }
];

export function demoVerisi() {
  const r = uretec(20260819);
  const partiler = [], hareketler = [], tahsilatlar = [], cekler = [], kasa = [];
  const sonKonum = {};                 // partiId -> {depo, magaza, eticaret}
  let no = 0;
  const yeni = on => on + '_' + (++no).toString(36).padStart(3, '0');
  const bugun = bugunISO();
  /** Hicbir gecmis kayit gelecege tarihlenmesin */
  const gecmis = t => (t > bugun ? bugun : t);

  /* ---------- Partiler ---------- */
  // 12 parti: en eskisi ~10 ay once, en yenisi bu hafta
  const partiPlani = [];
  for (let i = 0; i < 9; i++) partiPlani.push({ i, kesimGun: 320 - i * 32 - r(0, 8) });
  // Son 3 parti hala uretimde olsun (uretimden giris akisi gorunsun)
  partiPlani.push({ i: 9, kesimGun: 38 }, { i: 10, kesimGun: 21 }, { i: 11, kesimGun: 6 });

  for (const { i, kesimGun } of partiPlani) {
    const m = MODELLER[i];
    const kesim = [420, 480, 560, 600, 640, 700, 720, 780, 840][r(0, 8)];
    const p = {
      id: 'dp' + (i + 1),
      kod: 'K-24' + String(101 + i),
      model: m.model, renk: m.renk,
      kesimAdet: kesim,
      kesimTarihi: gunEkle(bugunISO(), -kesimGun),
      birimMaliyet: 190 + r(0, 6) * 8,
      not: '', durum: 'uretimde', gorsel: demoGorsel(m.hex, 'K-24' + String(101 + i)),
      gelenAdet: 0, fireAdet: 0, paketAdet: 0, seriSayisi: 0, seriler: [],
      seriDagitim: 'dagit', seriManuel: false, uretimTarihi: ''
    };

    // Son 3 parti hala uretimde kalsin
    const uretimdeKalsin = i >= 9;
    if (!uretimdeKalsin) {
      const eksik = r(0, 18);                          // fasondan eksik donen
      const gelen = kesim - eksik;
      const fire = Math.round(gelen * (r(4, 22) / 1000)); // %0,4 - %2,2 hatali
      const paket = [8, 10, 10, 12][r(0, 3)];
      const saglam = gelen - fire;
      const seriSayisi = Math.floor(saglam / paket);
      p.gelenAdet = gelen;
      p.fireAdet = fire;
      p.seriSayisi = seriSayisi;
      p.uretimTarihi = gunEkle(p.kesimTarihi, 18 + r(0, 14));
      p.durum = 'paketlendi';
      // Son paketli parti eski usul kalsin: artan adetler seri disi (karsilastirma icin)
      if (i === 8) {
        p.paketAdet = paket;
        p.seriler = [{ adet: paket, sayi: seriSayisi }];
        p.seriDagitim = 'birak';
      } else {
        const komp = dagit(saglam, seriSayisi);
        p.seriler = komp;
        p.paketAdet = komp.length ? komp[0].adet : paket;
        p.seriDagitim = 'dagit';
      }
    } else {
      p.not = ['Kumaş geldi, dikime girdi.', 'Fasonda, bu hafta çıkacak.', 'Yıkamada bekliyor.'][r(0, 2)];
    }
    partiler.push(p);
  }
  // Elle duzeltilmis seri ornegi (kullanicinin mudahale edebildigi gorunsun)
  const duzeltilen = partiler.find(p => p.durum === 'paketlendi' && p.seriDagitim === 'dagit' && p.seriSayisi > 30);
  if (duzeltilen) {
    duzeltilen.seriSayisi -= 1;
    duzeltilen.seriManuel = true;
    const komp = dagit(duzeltilen.gelenAdet - duzeltilen.fireAdet, duzeltilen.seriSayisi);
    duzeltilen.seriler = komp;
    duzeltilen.paketAdet = komp.length ? komp[0].adet : duzeltilen.paketAdet;
    duzeltilen.not = 'Seri sayısı elle düzeltildi (1 seri eksik çıktı).';
  }

  /* ---------- Hammadde ve fason giderleri ---------- */
  for (const p of partiler) {
    const k = p.kesimAdet;
    kasa.push({ id: yeni('k'), tip: 'gider', kategori: 'Kumaş', tutar: k * (105 + r(0, 25)), hesap: 'banka', tarih: gecmis(gunEkle(p.kesimTarihi, -3)), aciklama: p.kod + ' kumaş alımı' });
    kasa.push({ id: yeni('k'), tip: 'gider', kategori: 'Aksesuar / Tela', tutar: k * (12 + r(0, 6)), hesap: 'nakit', tarih: gecmis(gunEkle(p.kesimTarihi, -1)), aciklama: p.kod + ' düğme / fermuar / etiket' });
    kasa.push({ id: yeni('k'), tip: 'gider', kategori: 'Kesim', tutar: k * (6 + r(0, 4)), hesap: 'nakit', tarih: gecmis(p.kesimTarihi), aciklama: p.kod + ' kesim' });
    if (p.durum === 'paketlendi') {
      kasa.push({ id: yeni('k'), tip: 'gider', kategori: 'Dikim / Fason', tutar: k * (48 + r(0, 14)), hesap: 'nakit', tarih: gecmis(gunEkle(p.uretimTarihi, -6)), aciklama: p.kod + ' fason dikim' });
      kasa.push({ id: yeni('k'), tip: 'gider', kategori: 'Yıkama', tutar: k * (18 + r(0, 8)), hesap: 'nakit', tarih: gecmis(gunEkle(p.uretimTarihi, -2)), aciklama: p.kod + ' yıkama' });
    }
  }

  /* ---------- Sabit aylik giderler (son 12 ay) ---------- */
  for (let ay = 11; ay >= 0; ay--) {
    const t = gunEkle(bugunISO(), -(ay * 30 + 4));
    kasa.push({ id: yeni('k'), tip: 'gider', kategori: 'Kira', tutar: 18000, hesap: 'nakit', tarih: gecmis(t), aciklama: 'Atölye kirası' });
    kasa.push({ id: yeni('k'), tip: 'gider', kategori: 'İşçilik / Maaş', tutar: 52000 + r(0, 6) * 1000, hesap: 'banka', tarih: gecmis(gunEkle(t, 1)), aciklama: 'Personel maaşları' });
    kasa.push({ id: yeni('k'), tip: 'gider', kategori: 'Elektrik / Su / Doğalgaz', tutar: 6000 + r(0, 4) * 500, hesap: 'banka', tarih: gecmis(gunEkle(t, 3)), aciklama: 'Fatura ödemesi' });
    kasa.push({ id: yeni('k'), tip: 'gider', kategori: 'Vergi / SGK', tutar: 14000 + r(0, 5) * 800, hesap: 'banka', tarih: gecmis(gunEkle(t, 6)), aciklama: 'SGK primi' });
    if (ay % 3 === 0) kasa.push({ id: yeni('k'), tip: 'gider', kategori: 'Makine / Bakım', tutar: 4000 + r(0, 8) * 500, hesap: 'nakit', tarih: gecmis(gunEkle(t, 8)), aciklama: 'Makine bakımı' });
    if (ay % 2 === 0) kasa.push({ id: yeni('k'), tip: 'gider', kategori: 'Nakliye / Kargo', tutar: 3500 + r(0, 6) * 400, hesap: 'nakit', tarih: gecmis(gunEkle(t, 11)), aciklama: 'Sevkiyat / kargo' });
  }
  kasa.push({ id: yeni('k'), tip: 'gelir', kategori: 'Fason Gelir', tutar: 96000, hesap: 'banka', tarih: gunEkle(bugunISO(), -160), aciklama: 'Başkasına fason dikim yapıldı' });
  kasa.push({ id: yeni('k'), tip: 'gelir', kategori: 'Diğer Gelir', tutar: 42000, hesap: 'nakit', tarih: gunEkle(bugunISO(), -75), aciklama: 'Eski overlok makinesi satışı' });

  /* ---------- Sevkiyat + satislar ---------- */
  const ODEMELER = ['nakit', 'nakit', 'nakit', 'havale', 'havale', 'havale', 'vadeli', 'vadeli', 'cek'];
  const paketliler = partiler.filter(p => p.durum === 'paketlendi');

  for (const p of paketliler) {
    const konum = { depo: p.seriSayisi, magaza: 0, eticaret: 0 };
    const sevkBas = p.uretimTarihi;

    // Magaza ve e-ticarete sevk
    const mg = Math.min(konum.depo, Math.round(p.seriSayisi * (r(12, 25) / 100)));
    if (mg > 0) {
      konum.depo -= mg; konum.magaza += mg;
      hareketler.push({ id: yeni('h'), partiId: p.id, tip: 'transfer', kaynak: 'depo', hedef: 'magaza', seri: mg, tarih: gecmis(gunEkle(sevkBas, 2)), not: '' });
    }
    const et = Math.min(konum.depo, Math.round(p.seriSayisi * (r(8, 18) / 100)));
    if (et > 0) {
      konum.depo -= et; konum.eticaret += et;
      hareketler.push({ id: yeni('h'), partiId: p.id, tip: 'transfer', kaynak: 'depo', hedef: 'eticaret', seri: et, tarih: gecmis(gunEkle(sevkBas, 3)), not: '' });
    }

    // Satislar (eski partiler daha cok satilmis olsun)
    const yas = Math.max(1, Math.round((Date.parse(bugunISO()) - Date.parse(p.uretimTarihi)) / 86400000));
    const hedefOran = Math.min(0.92, 0.22 + yas / 260);
    let satilacak = Math.round(p.seriSayisi * hedefOran);
    let gun = 4;

    while (satilacak > 0) {
      const yerler = ['depo', 'magaza', 'eticaret'].filter(y => konum[y] > 0);
      if (!yerler.length) break;
      const yer = yerler[r(0, yerler.length - 1)];
      const seri = Math.min(konum[yer], satilacak, r(2, 12));
      if (seri <= 0) break;
      gun += r(4, 22);
      const tarih = gunEkle(sevkBas, gun);
      if (Date.parse(tarih) > Date.parse(bugunISO())) break;

      const mus = MUSTERILER[r(0, MUSTERILER.length - 1)];
      const adetFiyat = 380 + r(0, 14) * 10 + (yer === 'eticaret' ? 60 : yer === 'magaza' ? 30 : 0);
      const birimFiyat = adetFiyat * p.paketAdet;
      const tutar = birimFiyat * seri;
      const odeme = ODEMELER[r(0, ODEMELER.length - 1)];
      const hid = yeni('h');
      let cekId = null, vade = '';

      if (odeme === 'cek') {
        vade = gunEkle(tarih, 45 + r(0, 6) * 15);
        cekId = yeni('c');
        const gecti = Date.parse(vade) < Date.parse(bugunISO());
        cekler.push({
          id: cekId, yon: 'alinan', kisi: mus.ad, musteriId: mus.id,
          banka: ['Ziraat', 'İş Bankası', 'Garanti', 'Akbank', 'Vakıfbank', 'Yapı Kredi'][r(0, 5)],
          cekNo: '00' + r(10000, 99999), tutar, vadeTarihi: vade,
          durum: gecti ? 'tahsil' : 'bekliyor', hesap: 'banka',
          kapanisTarihi: gecti ? vade : undefined,
          not: 'Satış · ' + p.kod, satisId: hid, olusturma: tarih
        });
      } else if (odeme === 'vadeli') {
        vade = gunEkle(tarih, 30 + r(0, 4) * 15);
      }

      hareketler.push({
        id: hid, partiId: p.id, tip: 'satis', kaynak: yer, seri, tarih,
        musteriId: mus.id, fiyatTuru: 'seri', birimFiyat, tutar,
        odemeTipi: odeme, vadeTarihi: vade, cekId, not: '', olusturma: tarih
      });

      konum[yer] -= seri;
      satilacak -= seri;
    }

    // Satis sonrasi ikmal: depoda mal kaldiysa magaza/e-ticaret yeniden beslensin
    // (boylece demoda her uc noktada da urun gorunur)
    for (const [hedef, oran] of [['magaza', 0.12], ['eticaret', 0.10]]) {
      const ist = Math.round(p.seriSayisi * oran);
      const eksik = Math.max(0, ist - konum[hedef]);
      const adet = Math.min(konum.depo, eksik);
      if (adet > 0) {
        konum.depo -= adet; konum[hedef] += adet;
        hareketler.push({
          id: yeni('h'), partiId: p.id, tip: 'transfer', kaynak: 'depo', hedef,
          seri: adet, tarih: gecmis(gunEkle(sevkBas, gun + 6)), not: 'İkmal sevkiyatı'
        });
      }
    }
    sonKonum[p.id] = { ...konum };
  }

  /* ---------- Bir iade ornegi ---------- */
  const iadeAdayi = hareketler.filter(h => h.tip === 'satis' && h.seri >= 3 && h.odemeTipi === 'vadeli').pop();
  if (iadeAdayi) {
    hareketler.push({
      id: yeni('h'), partiId: iadeAdayi.partiId, tip: 'iade', hedef: 'depo', seri: 2,
      satisId: iadeAdayi.id, musteriId: iadeAdayi.musteriId,
      tutar: (iadeAdayi.tutar / iadeAdayi.seri) * 2, iadeSekli: 'borctan',
      tarih: gecmis(gunEkle(iadeAdayi.tarih, 9)), not: 'Ölçü hatası, 2 seri geri geldi.'
    });
  }

  /* ---------- Bir zayi ornegi ---------- */
  const zayiAdayi = paketliler.find(p => (sonKonum[p.id] || {}).depo >= 2);
  if (zayiAdayi) {
    hareketler.push({
      id: yeni('h'), partiId: zayiAdayi.id, tip: 'zayi', kaynak: 'depo', seri: 1,
      tarih: gecmis(gunEkle(zayiAdayi.uretimTarihi, 20)), not: 'Numune olarak verildi'
    });
  }

  /* ---------- Tahsilatlar (vadeli borclarin bir kismi odenmis) ---------- */
  for (const mus of MUSTERILER) {
    const vadeliler = hareketler.filter(h => h.tip === 'satis' && h.musteriId === mus.id && h.odemeTipi === 'vadeli');
    if (!vadeliler.length) continue;
    const borc = vadeliler.reduce((s, h) => s + h.tutar, 0);
    const oran = [0, 0.35, 0.6, 0.85, 1][r(0, 4)];
    if (oran <= 0) continue;
    const tutar = Math.round((borc * oran) / 500) * 500;
    if (tutar <= 0) continue;
    tahsilatlar.push({
      id: yeni('t'), musteriId: mus.id,
      tarih: gecmis(gunEkle(vadeliler[vadeliler.length - 1].tarih, 12 + r(0, 30))),
      tutar, tip: r(0, 1) ? 'havale' : 'nakit', not: oran >= 1 ? 'hesap kapatıldı' : 'kısmi ödeme'
    });
  }

  /* ---------- Verdigim cekler (kumas / fason odemeleri) ---------- */
  const verilenler = [
    { kisi: 'Anadolu Kumaş A.Ş.', banka: 'Garanti', tutar: 96000, gun: 5, not: 'Kumaş alımı' },
    { kisi: 'Yıldız Konfeksiyon', banka: 'Vakıfbank', tutar: 62000, gun: -4, not: 'Fason dikim bedeli' },
    { kisi: 'Demir Yıkama', banka: 'İş Bankası', tutar: 38000, gun: 19, not: 'Yıkama hizmeti' },
    { kisi: 'Şahin Aksesuar', banka: 'Ziraat', tutar: 26500, gun: 48, not: 'Fermuar / düğme' },
    { kisi: 'Anadolu Kumaş A.Ş.', banka: 'Garanti', tutar: 58000, gun: 78, not: 'Kumaş alımı 2. parti' },
    { kisi: 'Öz Denim Kumaş', banka: 'Akbank', tutar: 88000, gun: -55, not: 'Ödendi', odendi: true },
    { kisi: 'Yıldız Konfeksiyon', banka: 'Vakıfbank', tutar: 61000, gun: -25, not: 'Ödendi', odendi: true }
  ];
  for (const v of verilenler) {
    const vade = gunEkle(bugunISO(), v.gun);
    cekler.push({
      id: yeni('c'), yon: 'verilen', kisi: v.kisi, musteriId: null, banka: v.banka,
      cekNo: '00' + r(10000, 99999), tutar: v.tutar, vadeTarihi: vade,
      durum: v.odendi ? 'odendi' : 'bekliyor', hesap: 'banka',
      kapanisTarihi: v.odendi ? vade : undefined, not: v.not, olusturma: gunEkle(vade, -60)
    });
  }
  // Vadesi cok yaklasan bir alacak ceki garanti edelim (hatirlatma kutusu dolu gorunsun)
  cekler.push({
    id: yeni('c'), yon: 'alinan', kisi: 'Ege Moda', musteriId: 'dm4', banka: 'Yapı Kredi',
    cekNo: '00' + r(10000, 99999), tutar: 67500, vadeTarihi: gunEkle(bugunISO(), 9),
    durum: 'bekliyor', hesap: 'banka', not: 'Satış çeki', olusturma: gunEkle(bugunISO(), -50)
  });

  /* ---------- Ciro edilen cekler (musteriden alinip tedarikciye devredilenler) ----------
     Bekleyen alacak cekleri bozulmasin diye ciro icin ayri cek kayitlari uretilir. */
  const ciroPlani = [
    { musteri: 'dm1', kime: 'Anadolu Kumaş A.Ş.', tutar: 74000, ciroOnce: 62, vadeSonra: 28,
      banka: 'Garanti', gider: true, kategori: 'Kumaş', aciklama: 'Denim kumaş alımı' },
    { musteri: 'dm2', kime: 'Yıldız Konfeksiyon', tutar: 46500, ciroOnce: 24, vadeSonra: 41,
      banka: 'Akbank', gider: true, kategori: 'Dikim / Fason', aciklama: 'Fason dikim bedeli' },
    { musteri: 'dm4', kime: 'Şahin Aksesuar', tutar: 31000, ciroOnce: 11, vadeSonra: 55,
      banka: 'İş Bankası', gider: false, kategori: '', aciklama: '' }
  ];
  for (const cp of ciroPlani) {
    const ciroTarih = gunEkle(bugunISO(), -cp.ciroOnce);
    const mus = MUSTERILER.find(x => x.id === cp.musteri);
    cekler.push({
      id: yeni('c'), yon: 'alinan', kisi: mus.ad, musteriId: mus.id, banka: cp.banka,
      cekNo: '00' + r(10000, 99999), tutar: cp.tutar,
      vadeTarihi: gunEkle(ciroTarih, cp.vadeSonra),
      durum: 'ciro', hesap: 'banka', kapanisTarihi: ciroTarih, ciroTarihi: ciroTarih,
      ciroKime: cp.kime, ciroGider: cp.gider, ciroKategori: cp.kategori, ciroAciklama: cp.aciklama,
      ciroNot: cp.gider ? '' : 'Bu alımın gideri daha önce elle yazılmıştı.',
      not: 'Satış çeki', olusturma: gunEkle(ciroTarih, -20)
    });
  }

  /* ---------- Acilis bakiyeleri: hem nakit hem banka makul bir artida kapansin ---------- */
  const HEDEF = { nakit: 145000, banka: 265000 };
  const net = netHesaplar({ hareketler, tahsilatlar, cekler, kasa });
  const acilisTarih = gunEkle(bugunISO(), -345);
  for (const [hesap, aciklama] of [['banka', 'Devir / açılış sermayesi'], ['nakit', 'Kasa devir bakiyesi']]) {
    const tutar = Math.max(20000, Math.round((HEDEF[hesap] - net[hesap]) / 1000) * 1000);
    kasa.push({
      id: yeni('k'), tip: 'gelir', kategori: 'Diğer Gelir', tutar,
      hesap, tarih: acilisTarih, aciklama
    });
  }

  return {
    version: 1,
    ayarlar: { firma: 'Demo Tekstil (Örnek Veri)', paraBirimi: '₺', cekUyariGun: 30 },
    partiler, hareketler,
    musteriler: MUSTERILER.map(m => ({ ...m, olusturma: gunEkle(bugunISO(), -300) })),
    tahsilatlar, cekler, kasa
  };
}

/** store.js'teki kasa kurallarinin sadelestirilmis kopyasi (yalnizca acilis bakiyeleri icin) */
function netHesaplar({ hareketler, tahsilatlar, cekler, kasa }) {
  const n = { nakit: 0, banka: 0 };
  const hes = h => (h === 'nakit' ? 'nakit' : 'banka');
  for (const h of hareketler) {
    if (h.tip === 'satis' && (h.odemeTipi === 'nakit' || h.odemeTipi === 'havale')) n[hes(h.odemeTipi)] += h.tutar || 0;
    if (h.tip === 'iade' && (h.iadeSekli === 'nakit' || h.iadeSekli === 'havale')) n[hes(h.iadeSekli)] -= h.tutar || 0;
  }
  for (const t of tahsilatlar) if (t.tip !== 'cek') n[hes(t.tip)] += t.tutar || 0;
  for (const c of cekler) {
    if (c.yon === 'alinan' && c.durum === 'tahsil') n[hes(c.hesap)] += c.tutar || 0;
    if (c.yon === 'verilen' && c.durum === 'odendi') n[hes(c.hesap)] -= c.tutar || 0;
  }
  for (const k of kasa) n[hes(k.hesap)] += (k.tip === 'gelir' ? 1 : -1) * (k.tutar || 0);
  return n;
}
