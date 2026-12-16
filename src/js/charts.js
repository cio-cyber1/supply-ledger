/* ===== Bagimliliksiz SVG grafikler ===== */
import { esc, TL, TLkisa, N, mobil } from './util.js';

const P = { sol: 52, sag: 14, ust: 14, alt: 30 };
/* Dar ekranda viewBox'i daraltiyoruz: ayni piksel genisligine sigarken
   yazilar ve cizgiler oransal olarak buyudugu icin okunur kaliyor. */
const GEN = () => (mobil() ? 430 : 820);
const YZ = g => (g < 600 ? 15 : 10.5);      // eksen yazi boyu
const YZ2 = g => (g < 600 ? 14 : 10.5);

function guzelAdim(maks, bolum = 4) {
  if (maks <= 0) return 1;
  const ham = maks / bolum;
  const us = Math.pow(10, Math.floor(Math.log10(ham)));
  const n = ham / us;
  const kat = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return kat * us;
}
function eksenY(maks) {
  const adim = guzelAdim(maks);
  const tepe = Math.max(adim, Math.ceil(maks / adim) * adim);
  const isar = [];
  for (let v = 0; v <= tepe + 1e-9; v += adim) isar.push(v);
  return { tepe, isar };
}
const bicim = (v, para) => para ? TLkisa(v) : N(v);

/** Cizgi + alan grafigi */
export function cizgiGrafik({ etiketler = [], seriler = [], yukseklik = 260, para = true, g = GEN() }) {
  const y = yukseklik;
  const iw = g - P.sol - P.sag, ih = y - P.ust - P.alt;
  const tumDegerler = seriler.flatMap(s => s.degerler);
  const maks = Math.max(1, ...tumDegerler);
  const { tepe, isar } = eksenY(maks);
  const n = etiketler.length;
  const x = i => P.sol + (n <= 1 ? iw / 2 : (iw * i) / (n - 1));
  const yy = v => P.ust + ih - (v / tepe) * ih;

  let s = `<svg class="grafik" viewBox="0 0 ${g} ${y}" preserveAspectRatio="xMidYMid meet" role="img">`;
  s += `<defs>`;
  seriler.forEach((se, i) => {
    s += `<linearGradient id="grd${i}-${se.ad.replace(/\W/g, '')}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${se.renk}" stop-opacity=".28"/>
      <stop offset="100%" stop-color="${se.renk}" stop-opacity="0"/></linearGradient>`;
  });
  s += `</defs>`;
  isar.forEach(v => {
    s += `<line x1="${P.sol}" y1="${yy(v)}" x2="${g - P.sag}" y2="${yy(v)}" stroke="#eef2f8" stroke-width="1"/>`;
    s += `<text x="${P.sol - 8}" y="${yy(v) + 4}" font-size="${YZ(g)}" fill="#7286a6" text-anchor="end">${bicim(v, para)}</text>`;
  });
  etiketler.forEach((e, i) => {
    const atla = n > (g < 600 ? 7 : 14) && i % (g < 600 ? 3 : 2) !== 0;
    if (!atla) s += `<text x="${x(i)}" y="${y - 10}" font-size="${YZ2(g)}" fill="#7286a6" text-anchor="middle">${esc(e)}</text>`;
  });
  seriler.forEach((se, si) => {
    const nk = se.degerler.map((v, i) => `${x(i)},${yy(v)}`).join(' ');
    s += `<polygon points="${P.sol},${P.ust + ih} ${nk} ${x(n - 1)},${P.ust + ih}" fill="url(#grd${si}-${se.ad.replace(/\W/g, '')})"/>`;
    s += `<polyline points="${nk}" fill="none" stroke="${se.renk}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>`;
  });
  seriler.forEach(se => {
    se.degerler.forEach((v, i) => {
      const ip = `${etiketler[i]}\n${se.ad}: ${para ? TL(v) : N(v)}`;
      s += `<circle cx="${x(i)}" cy="${yy(v)}" r="3.4" fill="#fff" stroke="${se.renk}" stroke-width="2"/>`;
      s += `<circle cx="${x(i)}" cy="${yy(v)}" r="11" fill="transparent" data-ip="${esc(ip)}" style="cursor:pointer"/>`;
    });
  });
  s += `</svg>`;
  return s + lejant(seriler);
}

/** Gruplu sutun grafigi */
export function sutunGrafik({ etiketler = [], seriler = [], yukseklik = 260, para = true, g = GEN() }) {
  const y = yukseklik;
  const iw = g - P.sol - P.sag, ih = y - P.ust - P.alt;
  const maks = Math.max(1, ...seriler.flatMap(s => s.degerler));
  const { tepe, isar } = eksenY(maks);
  const n = etiketler.length || 1;
  const grupG = iw / n;
  const bosluk = Math.min(14, grupG * 0.24);
  const barG = Math.max(3, (grupG - bosluk) / seriler.length);
  const yy = v => P.ust + ih - (v / tepe) * ih;

  let s = `<svg class="grafik" viewBox="0 0 ${g} ${y}" preserveAspectRatio="xMidYMid meet" role="img">`;
  isar.forEach(v => {
    s += `<line x1="${P.sol}" y1="${yy(v)}" x2="${g - P.sag}" y2="${yy(v)}" stroke="#eef2f8" stroke-width="1"/>`;
    s += `<text x="${P.sol - 8}" y="${yy(v) + 4}" font-size="${YZ(g)}" fill="#7286a6" text-anchor="end">${bicim(v, para)}</text>`;
  });
  etiketler.forEach((e, i) => {
    const gx = P.sol + grupG * i + grupG / 2;
    const atla = n > (g < 600 ? 7 : 14) && i % (g < 600 ? 3 : 2) !== 0;
    if (!atla) s += `<text x="${gx}" y="${y - 10}" font-size="${YZ2(g)}" fill="#7286a6" text-anchor="middle">${esc(e)}</text>`;
    seriler.forEach((se, si) => {
      const v = se.degerler[i] || 0;
      const h = Math.max(0, ih - (yy(v) - P.ust));
      const bx = P.sol + grupG * i + bosluk / 2 + barG * si;
      const ip = `${e}\n${se.ad}: ${para ? TL(v) : N(v)}`;
      s += `<rect x="${bx}" y="${yy(v)}" width="${Math.max(1, barG - 2)}" height="${h}" rx="3" fill="${se.renk}"
        data-ip="${esc(ip)}" style="cursor:pointer"><title></title></rect>`;
    });
  });
  s += `</svg>`;
  return s + lejant(seriler);
}

/** Halka (donut) grafik */
export function halkaGrafik({ dilimler = [], boyut = 210, merkezUst = '', merkezAlt = '', para = false }) {
  if (mobil()) boyut = Math.max(boyut, 200);
  const gecerli = dilimler.filter(d => (Number(d.deger) || 0) > 0);
  const toplam = gecerli.reduce((s, d) => s + (Number(d.deger) || 0), 0);
  const r = boyut / 2, ir = r * 0.62, cx = r, cy = r;
  let s = `<svg class="grafik" viewBox="0 0 ${boyut} ${boyut}" style="max-width:${boyut}px;margin:0 auto" role="img">`;
  if (!toplam) {
    s += `<circle cx="${cx}" cy="${cy}" r="${(r + ir) / 2}" fill="none" stroke="#eef2f8" stroke-width="${r - ir}"/>`;
  } else {
    let a0 = -Math.PI / 2;
    gecerli.forEach(d => {
      const pay = (Number(d.deger) || 0) / toplam;
      const a1 = a0 + pay * Math.PI * 2;
      const buyuk = pay > 0.5 ? 1 : 0;
      const p = (ang, rad) => [cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad];
      const [x1, y1] = p(a0, r), [x2, y2] = p(a1, r), [x3, y3] = p(a1, ir), [x4, y4] = p(a0, ir);
      const ip = `${d.ad}: ${para ? TL(d.deger) : N(d.deger)}  (%${N(pay * 100)})`;
      s += `<path d="M${x1},${y1} A${r},${r} 0 ${buyuk} 1 ${x2},${y2} L${x3},${y3} A${ir},${ir} 0 ${buyuk} 0 ${x4},${y4} Z"
        fill="${d.renk}" data-ip="${esc(ip)}" style="cursor:pointer" stroke="#fff" stroke-width="1.5"/>`;
      a0 = a1;
    });
  }
  if (merkezUst) s += `<text x="${cx}" y="${cy - 2}" text-anchor="middle" font-size="21" font-weight="800" fill="#12203a">${esc(merkezUst)}</text>`;
  if (merkezAlt) s += `<text x="${cx}" y="${cy + 16}" text-anchor="middle" font-size="11" fill="#7286a6">${esc(merkezAlt)}</text>`;
  s += `</svg>`;
  return s;
}

/** Yatay bar listesi */
export function yatayGrafik({ satirlar = [], para = true }) {
  if (!satirlar.length) return '<div class="bos-durum kucuk">Veri yok</div>';
  const maks = Math.max(1, ...satirlar.map(r => Number(r.deger) || 0));
  let s = '<div style="display:flex;flex-direction:column;gap:11px">';
  satirlar.forEach(r => {
    const yuzde = ((Number(r.deger) || 0) / maks) * 100;
    s += `<div>
      <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px;gap:10px">
        <span style="font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.ad)}</span>
        <span class="num" style="font-weight:700;color:${r.renk || '#1e5ba8'}">${para ? TL(r.deger) : N(r.deger)}</span>
      </div>
      <div class="bar"><span style="width:${yuzde}%;background:${r.renk || '#1e5ba8'}"></span></div>
      ${r.alt ? `<div class="kucuk silik" style="margin-top:3px">${esc(r.alt)}</div>` : ''}
    </div>`;
  });
  return s + '</div>';
}

function lejant(seriler) {
  if (seriler.length < 2) return '';
  return '<div class="mini-lgn" style="justify-content:center;margin-top:2px">' +
    seriler.map(s => `<span><i style="background:${s.renk}"></i>${esc(s.ad)}</span>`).join('') + '</div>';
}

/* ---- Ipucu (tooltip) ---- */
let ipEl = null;
document.addEventListener('mouseover', e => {
  const t = e.target.closest('[data-ip]');
  if (!t) return;
  ipEl = ipEl || document.getElementById('g-ipucu');
  if (!ipEl) return;
  ipEl.textContent = t.getAttribute('data-ip');
  ipEl.style.display = 'block';
});
document.addEventListener('mousemove', e => {
  if (!ipEl || ipEl.style.display !== 'block') return;
  const x = Math.min(e.clientX + 14, window.innerWidth - ipEl.offsetWidth - 10);
  const y = Math.max(8, e.clientY - ipEl.offsetHeight - 12);
  ipEl.style.left = x + 'px'; ipEl.style.top = y + 'px';
});
document.addEventListener('mouseout', e => {
  if (e.target.closest && e.target.closest('[data-ip]') && ipEl) ipEl.style.display = 'none';
});
