/* Fatura okuyucu: e-Arşiv / e-Fatura PDF'i ve GİB HTML'i cihazda okur, hiçbir yere göndermez.
   Çıktı: {faturalar:[{no,t,firma,vkn,mat,kdv,top,pb,sorun:[]}], atla:'irsaliye'|'okunamadi'|''}  (tutarlar kuruş) */
const PJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/legacy/build/';
let pdfjs, isci;
async function motor() {
  if (!pdfjs) { const m = await import(PJS + 'pdf.min.mjs'); isci = new m.PDFWorker({port: new Worker(URL.createObjectURL(new Blob([`import '${PJS}pdf.worker.min.mjs';`], {type: 'text/javascript'})), {type: 'module'})}); pdfjs = m; }
  return pdfjs;
}
const PARA = /(?<![\d.,])-?\d{1,3}(?:[.,]\d{3})*[.,]\d{2}(?![\d.,]*\d)|(?<![\d.,])\d+[.,]\d{2}(?![\d.,]*\d)/g;
const kurus = s => { s = String(s).trim(); const i = Math.max(s.lastIndexOf(','), s.lastIndexOf('.')); return i > 0 && s.length - i <= 3 ? Math.round(+(s.slice(0, i).replace(/[.,]/g, '') + '.' + s.slice(i + 1)) * 100) : Math.round(+s.replace(/[.,]/g, '') * 100); };
const AY = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const p2 = n => String(n).padStart(2, '0');
function gunu(s) {
  s = s.replace(/\s*([-./])\s*/g, '$1');
  let m = s.match(/(?<!\d)(\d{1,2})[-./](\d{1,2})[-./](20\d\d)(?!\d)/); if (m) return `${m[3]}-${p2(m[2])}-${p2(m[1])}`;
  m = s.match(/(?<!\d)(20\d\d)[-./](\d{1,2})[-./](\d{1,2})(?!\d)/); if (m) return `${m[1]}-${p2(m[2])}-${p2(m[3])}`;
  m = s.match(/([A-Z][a-z]+) (\d{1,2}), (20\d\d)/); const a = m ? AY.indexOf(m[1].toLowerCase()) : -1; return a >= 0 ? `${m[3]}-${p2(a + 1)}-${p2(m[2])}` : '';
}
/* Sayfadaki yazıları satırlara, satırları sütun parçalarına ayırır */
function satirla(items) {
  const L = [];
  for (const it of items) {
    if (!it.str.trim()) continue;
    const x = it.transform[4], y = it.transform[5], o = {s: it.str.replace(/\u0000/g, '-').replace(/\s+/g, ' '), x, r: x + it.width, h: it.height || 8};
    let l = L.find(l => Math.abs(l.y - y) < 2.6); if (!l) L.push(l = {y, i: []}); l.i.push(o);
  }
  return L.sort((a, b) => b.y - a.y).map(l => {
    const P = []; l.i.sort((a, b) => a.x - b.x);
    for (const o of l.i) { const k = P.at(-1), g = k ? o.x - k.r : 99; if (k && g < Math.max(9, o.h * 1.1)) { k.s += (g > o.h * .12 && !/\s$/.test(k.s) ? ' ' : '') + o.s; k.r = Math.max(k.r, o.r); } else P.push({...o}); }
    P.forEach(p => p.s = p.s.trim()); return {y: l.y, P, s: P.map(p => p.s).join('  ')};
  });
}
const NO = /(?:fatura|belge)\s*(?:s[ıi]ra\s*)?no\s*:?\s*([A-Z0-9]{3}20\d{11})(?!\d)/i, NOX = /(?<![A-Z0-9])([A-Z0-9]{3}20\d{11})(?![0-9A-Z])/, INV = /invoice number\s*:?\s*([A-Z0-9]{6,}[\s-]?\d{3,})/i;
const sayfaNo = S => { const t = S.map(l => l.s).join('\n'); let m = t.match(NO) || t.match(INV); if (m) return m[1].replace(/\s/, '-'); if (/e-?ar[şs]iv|e-?fatura/i.test(t)) { m = t.replace(/irsaliye\s*no\s*:?\s*\S+/gi, '').match(NOX); if (m) return m[1]; } return ''; };
function tutar(S, re, son) {
  for (let i = S.length - 1; i >= 0; i--) if (re.test(S[i].s)) {
    const kuyruk = S[i].s.slice(S[i].s.search(re)).replace(/\([^)]*\)/g, '');
    let m = kuyruk.match(PARA); if (m) return kurus(m.at(-1));
    if (son) for (const j of [i + 1, i + 2, i - 1]) { m = S[j]?.s.length < 60 && !/toplam|kdv|[iİ]skonto/i.test(S[j].s.replace(re, '')) && S[j].s.match(PARA); if (m) return kurus(m.at(-1)); }
  }
  return null;
}
const SIRKET = /(A\.?\s?Ş\.?|LTD|Ltd\.?|ŞTİ|Şti|ŞİRKETİ?|Şirketi|BAŞKANLIĞI|LLC|PBC|\bInc\b|GmbH|\bB\.V\.)(?![a-zçğıöşü])/, ADRES = /[:@]|\d{3}|\b(mah|cad|sok|sk|bulv|cd|street|avenue|date|invoice|bill)\b|\b(no|kat|tel|fax|faks)\s*[:.(]|www|özelleştirme|senaryo|e-?ar[şs]iv|e-?fatura/i;
function firma(S) {
  const son = S.findIndex(l => /^\s*(say[ıi]n\b|bill to)|\bSAYIN\b/i.test(l.s) && !/t[üu]ketici/i.test(l.s)), U = S.slice(0, Math.min(son > 3 ? son + 6 : 22, 26));
  for (let i = 0; i < U.length; i++) for (const p of U[i].P) if (SIRKET.test(p.s) && !/@|IBAN|banka/i.test(p.s)) {
    const ad = [p.s];
    for (let j = i - 1; j >= 0 && ad.length < 3; j--) { const q = U[j].P.find(q => (Math.abs(q.x - p.x) < 14 || Math.abs(q.r - p.r) < 14 || Math.abs(q.x + q.r - p.x - p.r) < 24) && S[j].y - S[i].y < 40 * (ad.length)); if (!q || ADRES.test(q.s)) break; ad.unshift(q.s); }
    const n = U[i + 1]?.P.find(q => Math.abs(q.x - p.x) < 14 || Math.abs(q.r - p.r) < 14); if (n && /^(ŞİRKETİ|Şirketi|LTD|Ltd|ŞTİ|BAŞKANLIĞI)/.test(n.s)) ad.push(n.s);
    return ad.join(' ').replace(/[\s.-]+$/, m => m.includes('.') && !/-/.test(m) ? '.' : '').trim();
  }
  /* Şahıs firması: şirket eki yok, satıcı bloğunun ilk satırı ad soyad */
  if (son > 0 && S.slice(0, son).some(l => /TCKN/.test(l.s))) for (const l of S.slice(0, son)) { const p = l.P[0]; if (/^[A-Za-zÇĞİÖŞÜçğıöşü.]+( [A-Za-zÇĞİÖŞÜçğıöşü.]+){1,4}$/.test(p.s) && !ADRES.test(p.s)) return p.s; }
  return '';
}
function coz(S) {
  const t = S.map(l => l.s).join('\n'), f = {no: sayfaNo(S), t: '', firma: firma(S), vkn: '', mat: null, kdv: null, top: null, pb: 'TRY', sorun: []};
  for (const re of [/fatura\s*tarihi/i, /düzenlen?me\s*tarihi/i, /date of issue|invoice date/i, /fatura\s*dönemi/i]) { const l = S.findIndex(l => re.test(l.s)); if (l >= 0) { const k = S[l].s.slice(S[l].s.search(re)); f.t = gunu(k) || gunu(S[l + 1]?.s || ''); if (f.t) break; } }
  const v = t.match(/VKN\s*:?\s*(\d{10})(?!\d)/) || t.match(/Vergi No[\s\S]{0,160}?(?<!\d)(\d{10})(?!\d)/); if (v) f.vkn = v[1];
  if (/invoice number/i.test(t)) {
    f.pb = /€/.test(t) ? 'EUR' : /\$/.test(t) ? 'USD' : 'TRY'; f.top = tutar(S, /^total\b|amount due/i); f.kdv = tutar(S, /\b(vat|tax)\b.*\d/i) || 0; f.mat = f.top === null ? null : f.top - f.kdv;
  } else {
    f.top = tutar(S, /vergiler\s*dahil\s*toplam/i, 1) ?? tutar(S, /kdv\s*dahil\s*toplam/i, 1) ?? tutar(S, /ödenecek\s*tutar/i, 1);
    if (f.top === null) { const i = S.findIndex(l => /ödenecek/i.test(l.s)); for (let j = i; i >= 0 && j < i + 5; j++) { const m = S[j]?.s.match(PARA); if (m) { f.top = kurus(m[0]); break; } } }
    f.mat = tutar(S, /mal\s*hizmet\s*toplam/i, 1) ?? tutar(S, /ara\s*toplam/i);
    const isk = tutar(S, /toplam\s*[iİ]skonto/i) || 0; if (f.mat !== null) f.mat -= isk;
    const K = S.filter(l => /hesaplanan\s*kdv/i.test(l.s)).map(l => l.s.slice(l.s.search(/hesaplanan/i)).replace(/\([^)]*\)/g, '').match(PARA)).filter(Boolean).map(m => kurus(m.at(-1)));
    if (K.length) f.kdv = K.reduce((a, b) => a + b, 0);
    else { f.kdv = tutar(S, /^kdv\s*%/i) ?? tutar(S, /kdv\s*\(matrah/i); if (f.kdv === null) { const l = S.find(l => /kdv\s*%\s*\d|kdv\s*\(matrah/i.test(l.s)); const m = l && l.s.slice(l.s.search(/kdv\s*(%|\()/i)).replace(/\([^)]*\)/, '').replace(/%\s*[\d.,]+/, '').match(PARA); if (m) f.kdv = kurus(m[0]); } }
    const mm = t.match(/KDV\s*\(Matrah\s*([\d.,]+)\)/i); if (mm && f.mat === null) f.mat = kurus(mm[1]);
    if (f.kdv === null && f.mat !== null && f.top !== null && f.top >= f.mat) f.kdv = f.top - f.mat;
    if (f.mat === null && f.top !== null && f.kdv !== null) f.mat = f.top - f.kdv;
  }
  return denetle(f);
}
function denetle(f) {
  f.sorun = [];
  if (!f.no) f.sorun.push('fatura no'); if (!f.t) f.sorun.push('tarih'); if (!f.firma) f.sorun.push('firma');
  if (f.top === null) f.sorun.push('tutar'); else if (f.kdv === null) f.sorun.push('KDV'); else if (Math.abs(f.mat + f.kdv - f.top) > Math.max(200, f.top * .01)) f.sorun.push('tutar ile KDV tutmuyor');
  return f;
}
async function pdfOku(buf) {
  const P = await motor(), d = await P.getDocument({data: buf, worker: isci, isEvalSupported: false, verbosity: 0}).promise, G = []; let yazi = 0, irs = false;
  for (let n = 1; n <= d.numPages; n++) {
    const S = satirla((await (await d.getPage(n)).getTextContent()).items), t = S.map(l => l.s).join('\n'); yazi += t.length;
    if (/irsaliye\s*tipi|TEMELIRSALIYE/i.test(t)) { irs = true; continue; }
    const no = sayfaNo(S), son = G.at(-1);
    if (son && (!no || no === son.no)) son.S.push(...S); else if (no || !son) G.push({no, S});
  }
  await d.destroy();
  const okunmayan = G.filter(g => !g.no).length;
  if (irs && !G.some(g => g.no)) return {faturalar: [], atla: 'irsaliye'};
  if (yazi < 60) return {faturalar: [], atla: 'okunamadi'};
  const K = new Map(), cok = new Set(G.map(g => g.no).filter(Boolean)).size > 1; for (const g of G) { if (cok && !g.no) continue; const f = coz(g.S), k = f.no || Math.random(); if (!K.has(k)) K.set(k, f); }
  return {faturalar: [...K.values()], atla: '', cok, okunmayan: cok ? okunmayan : 0};
}
function htmlOku(s) {
  const D = new DOMParser().parseFromString(s, 'text/html'), q = D.getElementById('qrvalue')?.textContent || '', al = k => q.match(new RegExp('"' + k + '"\\s*:\\s*"([^"]*)"', 'i'))?.[1].trim() || '';
  if (!al('no')) return {faturalar: [], atla: 'okunamadi'};
  D.querySelectorAll('script,style').forEach(e => e.remove());
  D.querySelectorAll('br,td,tr,div,p').forEach(e => e.append('\n'));
  const T = D.body.textContent.replace(/\u00a0/g, ' ').split('\n').map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean), i = T.findIndex(x => /^SAYIN$/i.test(x)), n = k => al(k) ? Math.round(+al(k) * 100) : null;
  let kdv = 0; for (const m of q.matchAll(/"hesaplanankdv\([^)]*\)"\s*:\s*"([^"]*)"/gi)) kdv += Math.round(+m[1].trim() * 100);
  const pb = al('parabirimi') || 'TRY';
  return {faturalar: [denetle({no: al('no'), t: gunu(al('tarih')), firma: i >= 0 ? T[i + 1] || '' : '', vkn: al('avkntckn').length === 10 ? al('avkntckn') : '', mat: (n('vergidahil') ?? n('odenecek')) - kdv, kdv, top: n('vergidahil') ?? n('odenecek'), pb, tip: al('tip'), sorun: []})], atla: ''};
}
export async function oku(dosya) {
  if (/\.html?$/i.test(dosya.name)) return htmlOku(await dosya.text());
  if (/\.pdf$/i.test(dosya.name)) return pdfOku(new Uint8Array(await dosya.arrayBuffer()));
  return {faturalar: [], atla: 'tur'};
}
