/* Atış Cari — Faturalar bölümü
   Veri: faturalar/{yıl} = {k:{kimlik: fatura|null}}
   fatura = {y:'k' kesilen|'g' gelen, no, t, firma, vkn, mat, kdv, top (kuruş), pb, dosya, not, sorun:[], ts} */
const A = globalThis.cariApp, {$, esc, uiTL, tl, tr, low, toast, sor, hata, today, parseTL, validDate} = A;
const AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
let db = null, F = [], yil = today().slice(0, 4), acik = new Set([today().slice(0, 7)]), aday = [], duz = null, is = 0;
const temizNo = no => low(no).replace(/[^a-z0-9]/g, '');
const kimlik = f => f.y + '-' + (temizNo(f.no) || 'x' + (f.ts || Date.now()).toString(36) + Math.random().toString(36).slice(2, 6));
const para = (k, pb = 'TRY') => pb === 'TRY' ? uiTL(k) + ' TL' : uiTL(k) + ' ' + pb;
const YON = {k: 'Kesilen', g: 'Gelen'};
/* Benim kestiğim iade alıştan, bana kesilen iade satıştan düşer */
const yan = f => f.iade ? (f.y === 'k' ? 'g' : 'k') : f.y;
const topla = L => { const o = {k: [0, 0, 0], g: [0, 0, 0]}; for (const f of L) if (f.pb === 'TRY') { const i = f.iade ? -1 : 1, y = yan(f); o[y][0] += i * f.top; o[y][1] += i * f.kdv; o[f.y][2]++; } return o; };
const cariNo = () => { const m = new Map(); for (const c of A.C().values()) for (const r of c.rows) if (r.g === 'b' && r.no) m.set(temizNo(r.no), [c, r]); return m; };

/* Kesilen faturayı müşteri kaydıyla eşleştir: önce numara, numarasız kayıtta aynı tutar ve en çok 10 gün fark. Her kayıt bir kez kullanılır. */
function eslestir(L) {
  const no = cariNo(), m = new Map(), bos = []; for (const c of A.C().values()) for (const r of c.rows) if (r.tur === 'fatura' && !r.no && r.t) bos.push([c, r]);
  const gun = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;
  for (const f of L.filter(f => f.y === 'k' && !f.iade).sort((a, b) => a.t < b.t ? -1 : 1)) {
    const x = f.no && no.get(temizNo(f.no)); if (x) { m.set(f.id, x); continue; }
    let e = -1; bos.forEach(([, r], i) => { if (Math.abs(r.tut - f.top) <= 100 && gun(r.t, f.t) <= 10 && (e < 0 || gun(r.t, f.t) < gun(bos[e][1].t, f.t))) e = i; });
    if (e >= 0) m.set(f.id, bos.splice(e, 1)[0]);
  }
  return m;
}

/* ---------- ekran ---------- */
function ciz() {
  const yy = [...new Set([today().slice(0, 4), yil, ...F.map(f => f.t.slice(0, 4))])].sort().reverse();
  $('fatYil').innerHTML = yy.map(y => `<option>${esc(y)}</option>`).join(''); $('fatYil').value = yil;
  const Y = F.filter(f => f.t.startsWith(yil)), T = topla(Y), cari = cariNo(), es = eslestir(Y);
  const doviz = Y.filter(f => f.pb !== 'TRY').reduce((o, f) => (o[f.pb] = (o[f.pb] || 0) + f.top, o), {});
  $('fatOzet').innerHTML = [['Kesilen', T.k[0], T.k[2] + ' fatura, KDV ' + para(T.k[1])], ['Gelen', T.g[0], T.g[2] + ' fatura, KDV ' + para(T.g[1])], ['KDV farkı', T.k[1] - T.g[1], Object.entries(doviz).map(([p, v]) => 'Ayrıca ' + para(v, p)).join(', ')]].map(([a, v, n]) => `<div><small>${a}</small><b class="n">${para(v)}</b><small>${esc(n)}</small></div>`).join('');
  const var_ = new Set(Y.filter(f => f.y === 'k').map(f => temizNo(f.no)));
  const eksik = !var_.size ? [] : [...cari.values()].filter(([, r]) => r.tur === 'fatura' && (r.t || '').startsWith(yil) && !var_.has(temizNo(r.no)));
  $('fatEksik').innerHTML = eksik.length ? `<details><summary>Müşteri hesabında olup burada olmayan ${eksik.length} fatura</summary>${eksik.map(([c, r]) => `<a class="report-detail-row" href="#m-${esc(c.id)}"><span class="report-detail-info"><strong>${esc(c.ad)}</strong><small>${esc(r.no)} · ${esc(tr(r.t))}</small></span><span class="report-detail-value"><b class="n">${para(r.tut)}</b></span></a>`).join('')}</details>` : '';
  const tur = $('fatTur').value, q = low($('fatAra').value.trim());
  const L = Y.filter(f => (!tur || (tur === '!' ? uyari(f, es).length : f.y === tur)) && (!q || low(f.firma + ' ' + f.no).includes(q)));
  $('fatAylar').innerHTML = [...Array(12).keys()].reverse().map(i => {
    const ay = yil + '-' + String(i + 1).padStart(2, '0'), M = L.filter(f => f.t.startsWith(ay)).sort((a, b) => a.y < b.y ? 1 : a.y > b.y ? -1 : a.t < b.t ? 1 : -1); if (!M.length) return '';
    const t = topla(M);
    return `<details data-ay="${ay}" ${acik.has(ay) || q || tur === '!' ? 'open' : ''}><summary><strong>${AY[i]}</strong><span><small>Kesilen (${t.k[2]})</small><span class="n">${para(t.k[0])}</span></span><span><small>Gelen (${t.g[2]})</small><span class="n">${para(t.g[0])}</span></span><span><small>KDV farkı</small><span class="n">${para(t.k[1] - t.g[1])}</span></span></summary>`
      + M.map(f => satir(f, uyari(f, es))).join('')
      + `<div class="fat-ay-is"><button type="button" data-xls="${ay}">${AY[i]} listesini Excel indir</button></div></details>`;
  }).join('') || `<p class="dim pos-empty">${Y.length ? 'Bu filtreye uyan fatura yok.' : esc(yil) + ' yılında fatura yok. “Fatura ekle” ile dosyalarını seç.'}</p>`;
}
const uyari = (f, es) => { const x = es.get(f.id); return [...(f.sorun?.length ? ['Kontrol et: ' + f.sorun.join(', ')] : []), ...(f.iade ? [f.y === 'k' ? 'İade: gelen toplamından düşüldü' : 'İade: kesilen toplamından düşüldü'] : []),
  ...(f.y === 'k' && !f.iade && !x ? ['Müşteri hesabında yok'] : []), ...(x && f.pb === 'TRY' && Math.abs(x[1].tut - f.top) > 100 ? ['Müşteri hesabındaki tutar farklı: ' + para(x[1].tut)] : [])]; };
const satir = (f, u) => `<button type="button" class="fat-satir" data-f="${esc(f.id)}"><strong>${esc(f.firma || 'Firma adı yok')}</strong><b class="n ${f.y === 'k' ? 'credit' : ''}">${para(f.top, f.pb)}</b><small>${YON[f.y]} · ${esc(f.no || 'No yok')} · ${esc(tr(f.t))}${u.map(x => `<br><span class="fat-uyar">${esc(x)}</span>`).join('')}</small><small>KDV ${para(f.kdv, f.pb)}</small></button>`;

$('fatYil').onchange = () => { yil = $('fatYil').value; ciz(); };
$('fatTur').onchange = $('fatAra').oninput = ciz;
$('fatAylar').addEventListener('toggle', e => { const a = e.target.dataset?.ay; if (a) e.target.open ? acik.add(a) : acik.delete(a); }, true);
$('fatAylar').onclick = e => {
  const x = e.target.closest('[data-xls]'), f = e.target.closest('[data-f]');
  if (x) A.indir(x, null, `Atış Ajans faturalar ${x.dataset.xls}.xlsx`, () => excel(x.dataset.xls));
  else if (f) duzenle(F.find(q => q.id === f.dataset.f));
};

/* ---------- dosya okuma ---------- */
function ekle() { is++; aday = []; $('fatListe').innerHTML = ''; $('fatDurum').textContent = ''; $('fatErr').textContent = ''; $('fatKaydet').disabled = true; $('fatKaydet').textContent = 'Kaydet'; $('dFat').showModal(); }
$('fatEkle').onclick = ekle;
$('fatDosya').onclick = () => $('fatF').click(); $('fatKlasor').onclick = () => $('fatK').click();
if (matchMedia('(pointer:coarse)').matches) $('fatKlasor').hidden = true;
$('fatF').onchange = $('fatK').onchange = e => { const L = [...e.target.files]; e.target.value = ''; okut(L); };
const bir = $('fatBirak');
for (const o of ['dragenter', 'dragover']) $('dFat').addEventListener(o, e => { e.preventDefault(); bir.classList.add('ust'); });
$('dFat').addEventListener('dragleave', () => bir.classList.remove('ust'));
$('dFat').addEventListener('drop', async e => {
  e.preventDefault(); bir.classList.remove('ust'); const L = [];
  const gez = async (n, yol) => { if (n.isFile) { const f = await new Promise((o, r) => n.file(o, r)); f.yol = yol + f.name; L.push(f); } else { const r = n.createReader(); for (;;) { const p = await new Promise((o, x) => r.readEntries(o, x)); if (!p.length) break; for (const c of p) await gez(c, yol + n.name + '/'); } } };
  for (const n of [...e.dataTransfer.items].map(i => i.webkitGetAsEntry?.()).filter(Boolean)) await gez(n, '');
  okut(L);
});
/* Önce klasör adı (KESİLEN / ALINAN); yoksa GİB'den inen HTML ya da müşteri hesabında geçen numara kesilen, gerisi gelen. */
const yonu = f => { const y = low(f.yol || f.webkitRelativePath || ''); return /kesilen/.test(y) ? 'k' : /al[ıi]nan|gelen/.test(y) ? 'g' : /\.html?$/i.test(f.name) ? 'k' : ''; };
async function okut(D) {
  D = D.filter(f => /\.(pdf|html?)$/i.test(f.name) && !f.name.startsWith('.')); if (!D.length) return $('fatErr').textContent = 'Seçimde PDF veya HTML fatura yok.';
  const ben = ++is, say = {irsaliye: 0, police: 0, okunamadi: [], tekrar: 0, sayfa: 0}; $('fatErr').textContent = ''; $('fatKaydet').disabled = true;
  let oku; try { ({oku} = await import('./fatura-oku.js')); } catch (e) { console.error(e); return $('fatErr').textContent = 'Okuyucu yüklenemedi. İnternetini kontrol edip tekrar dene.'; }
  const eski = new Set(F.map(f => f.id)), ad = new Map(F.filter(f => f.vkn && f.firma).map(f => [f.vkn, f.firma])), K = new Map(aday.map(f => [f.id, f])), toplu = [], cari = cariNo();
  let n = 0;
  const al = (f, d) => { f.y = yonu(d) || (cari.has(temizNo(f.no)) ? 'k' : 'g'); f.dosya = d.name; f.not = ''; f.iade = /iade/i.test(f.tip || ''); delete f.tip; f.ts = Date.now(); if (f.vkn && ad.has(f.vkn)) { f.firma = ad.get(f.vkn); f.sorun = f.sorun.filter(s => s !== 'firma'); } f.id = kimlik(f); if (eski.has(f.id) || K.has(f.id)) say.tekrar++; else K.set(f.id, f); };
  for (const d of D) {
    if (ben !== is) return; $('fatDurum').textContent = `Okunuyor… ${++n} / ${D.length}`;
    try { const r = await oku(d); if (r.atla === 'irsaliye' || r.atla === 'police') say[r.atla]++; else if (r.atla || !r.faturalar.length) say.okunamadi.push(d.name); else if (r.cok) toplu.push([r, d]); else r.faturalar.forEach(f => al(f, d)); }
    catch (e) { console.error(d.name, e); if (/fetch|import|network/i.test(e?.message || '')) { $('fatDurum').textContent = ''; return $('fatErr').textContent = 'PDF okuyucu yüklenemedi. İnternetini kontrol edip tekrar dene.'; } say.okunamadi.push(d.name); }
  }
  for (const [r, d] of toplu) { r.faturalar.forEach(f => al(f, d)); say.sayfa += r.okunmayan; } // toplu çıktılar en son: tek dosyası olan tekrar eklenmez
  if (ben !== is) return;
  aday = [...K.values()].sort((a, b) => (b.sorun.length - a.sorun.length) || (a.t < b.t ? 1 : -1));
  const s = aday.filter(f => f.sorun.length).length;
  $('fatDurum').textContent = [aday.length + ' yeni fatura', s ? s + ' tanesini kontrol et' : '', say.tekrar ? say.tekrar + ' tekrar atlandı' : '', say.irsaliye ? say.irsaliye + ' irsaliye atlandı' : '', say.police ? say.police + ' sigorta poliçesi atlandı' : '', say.sayfa ? 'toplu çıktıda ' + say.sayfa + ' sayfa okunamadı' : ''].filter(Boolean).join(' · ');
  $('fatErr').textContent = say.okunamadi.length ? 'Okunamayan dosyalar (taranmış olabilir), bunları elle ekle: ' + say.okunamadi.slice(0, 8).join(', ') + (say.okunamadi.length > 8 ? '…' : '') : '';
  adayCiz();
}
function adayCiz() {
  $('fatListe').innerHTML = aday.map((f, i) => `<div class="fat-satir"><select data-y="${i}" aria-label="Tür"><option value="g" ${f.y === 'g' ? 'selected' : ''}>Gelen</option><option value="k" ${f.y === 'k' ? 'selected' : ''}>Kesilen</option></select><span><strong>${esc(f.firma || f.dosya)}</strong><br><small>${esc(f.no || 'No yok')} · ${esc(tr(f.t) || 'Tarih yok')}${f.sorun.length ? `<br><span class="fat-uyar">Kontrol et: ${esc(f.sorun.join(', '))}</span>` : ''}</small></span><span style="text-align:right"><b class="n">${f.top === null ? '—' : para(f.top, f.pb)}</b><br><button type="button" class="plain" data-d="${i}">Düzelt</button></span></div>`).join('');
  const hazir = aday.filter(tamam).length; $('fatKaydet').disabled = !hazir; $('fatKaydet').textContent = hazir ? hazir + ' faturayı kaydet' : 'Kaydet';
}
const tamam = f => validDate(f.t) && Number.isFinite(f.top) && f.top !== null;
$('fatListe').onchange = e => { const i = e.target.dataset.y; if (i !== undefined) { aday[i].y = e.target.value; aday[i].id = kimlik(aday[i]); } };
$('fatListe').onclick = e => { const b = e.target.closest('[data-d]'); if (b) duzenle(aday[b.dataset.d], true); };
const kayit = ({id, ...f}) => ({y: f.y, no: f.no || '', t: f.t, firma: f.firma || '', vkn: f.vkn || '', mat: f.mat ?? f.top - (f.kdv || 0), kdv: f.kdv || 0, top: f.top, pb: f.pb || 'TRY', dosya: f.dosya || '', not: f.not || '', iade: !!f.iade, sorun: f.sorun || [], ts: f.ts || Date.now()});
const yaz = (y, k) => db ? db.doc('faturalar/' + y).update({k}) : Promise.reject({code: 'unavailable'});
$('fFat').onsubmit = async e => {
  e.preventDefault(); const L = aday.filter(tamam), G = {}; if (!L.length) return;
  for (const f of L) (G[f.t.slice(0, 4)] ||= {})[f.id] = kayit(f);
  $('fatKaydet').disabled = true; $('fatErr').textContent = '';
  try {
    for (const y in G) await yaz(y, G[y]);
    const kalan = aday.filter(f => !tamam(f)); aday = kalan; yil = Object.keys(G).sort().at(-1); L.forEach(f => acik.add(f.t.slice(0, 7)));
    toast(L.length + ' fatura kaydedildi'); if (kalan.length) { adayCiz(); $('fatDurum').textContent = kalan.length + ' faturanın tarihi veya tutarı eksik; Düzelt’e basıp tamamla.'; } else $('dFat').close(); ciz();
  } catch (x) { console.error(x); $('fatErr').textContent = hata(x); $('fatKaydet').disabled = false; }
};

/* ---------- düzeltme ---------- */
function duzenle(f, yeni) {
  if (!f) return; duz = {f, yeni}; const v = k => k === null || k === undefined ? '' : tl(k);
  document.querySelectorAll('input[name=fyon]').forEach(r => r.checked = r.value === f.y);
  $('fdFirma').value = f.firma || ''; $('fdNo').value = f.no || ''; $('fdT').value = f.t || ''; $('fdMat').value = v(f.mat); $('fdKdv').value = v(f.kdv); $('fdTop').value = v(f.top); $('fdPb').value = f.pb || 'TRY'; $('fdNot').value = f.not || '';
  $('fdBilgi').textContent = f.dosya ? 'Dosya: ' + f.dosya : ''; $('fdErr').textContent = f.sorun?.length ? 'Kontrol et: ' + f.sorun.join(', ') : ''; $('fdSil').hidden = false; $('fdSil').textContent = yeni ? 'Listeden çıkar' : 'Sil';
  $('fdDrive').hidden = !f.dosya; $('fdDrive').href = 'https://drive.google.com/drive/search?q=' + encodeURIComponent(f.no && f.dosya.includes(f.no) ? f.no : f.dosya);
  $('dFatD').showModal();
}
$('fFatD').onsubmit = async e => {
  e.preventDefault(); const {f, yeni} = duz, P = i => { const s = $(i).value.trim(); return s ? parseTL(s) : null; };
  let mat = P('fdMat'), kdv = P('fdKdv'), top = P('fdTop'); const t = $('fdT').value, no = $('fdNo').value.trim(), y = document.querySelector('input[name=fyon]:checked')?.value || 'g';
  if ([mat, kdv, top].some(Number.isNaN)) return $('fdErr').textContent = 'Tutarları kontrol et. Örnek: 1.250,50';
  if (!validDate(t)) return $('fdErr').textContent = 'Tarihi seç.';
  if (top === null && mat !== null) top = mat + (kdv || 0); if (top === null) return $('fdErr').textContent = 'Toplam tutarı yaz.';
  kdv ??= 0; mat ??= top - kdv;
  if (Math.abs(mat + kdv - top) > Math.max(200, Math.abs(top) * .01)) return $('fdErr').textContent = 'KDV hariç + KDV, toplamı tutmuyor.';
  const g = {...f, y, no, t, firma: $('fdFirma').value.trim(), mat, kdv, top, pb: $('fdPb').value, not: $('fdNot').value.trim(), sorun: []}; g.id = temizNo(no) === temizNo(f.no) && y === f.y ? f.id : kimlik(g);
  if (g.id !== f.id && (F.some(q => q.id === g.id) || aday.some(q => q.id === g.id))) return $('fdErr').textContent = 'Bu fatura numarası zaten kayıtlı.';
  if (yeni) { aday[aday.indexOf(f)] = g; adayCiz(); return $('dFatD').close(); }
  $('fdOk').disabled = true;
  try { const y1 = f.t.slice(0, 4), y2 = t.slice(0, 4); if (y1 === y2) await yaz(y2, {[g.id]: kayit(g), ...(g.id !== f.id ? {[f.id]: null} : {})}); else { await yaz(y2, {[g.id]: kayit(g)}); await yaz(y1, {[f.id]: null}); } $('dFatD').close(); toast('Kaydedildi'); }
  catch (x) { console.error(x); $('fdErr').textContent = hata(x); } finally { $('fdOk').disabled = false; }
};
$('fdSil').onclick = async () => {
  const {f, yeni} = duz; if (yeni) { aday.splice(aday.indexOf(f), 1); adayCiz(); return $('dFatD').close(); }
  const y = f.t.slice(0, 4); $('fdSil').disabled = true;
  try { await yaz(y, {[f.id]: null}); $('dFatD').close(); toast('Fatura silindi', () => yaz(y, {[f.id]: kayit(f)}).catch(e => toast(hata(e)))); } catch (x) { $('fdErr').textContent = hata(x); } finally { $('fdSil').disabled = false; }
};

/* ---------- muhasebe listesi ---------- */
async function excel(ay) {
  await A.needX(); const wb = new ExcelJS.Workbook();
  for (const y of ['k', 'g']) {
    const s = wb.addWorksheet(YON[y] + ' faturalar', {views: [{state: 'frozen', ySplit: 1}], pageSetup: {paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0}});
    s.addRow(['Tarih', 'Fatura No.', 'Firma', 'VKN', 'KDV hariç', 'KDV', 'Toplam', 'Para birimi', 'Not']).font = {bold: true};
    const L = F.filter(f => yan(f) === y && f.t.startsWith(ay)).sort((a, b) => a.t < b.t ? -1 : 1), S = L.filter(f => f.pb === 'TRY'), D = L.filter(f => f.pb !== 'TRY');
    const sat = f => { const i = f.iade ? -1 : 1; s.addRow([new Date(f.t + 'T00:00:00Z'), f.no, f.firma, f.vkn, i * f.mat / 100, i * f.kdv / 100, i * f.top / 100, f.pb, [f.iade ? (f.y === 'k' ? 'İade (benim kestiğim)' : 'İade (bana kesilen)') : '', f.not, f.sorun?.length ? 'Kontrol: ' + f.sorun.join(', ') : ''].filter(Boolean).join(' · ')]); };
    S.forEach(sat); const n = s.rowCount, r = s.addRow([null, null, 'TOPLAM (TL)']); r.font = {bold: true};
    ['mat', 'kdv', 'top'].forEach((k, i) => { const c = 'EFG'[i]; r.getCell(5 + i).value = S.length ? {formula: `SUM(${c}2:${c}${n})`, result: S.reduce((t, f) => t + (f.iade ? -1 : 1) * f[k], 0) / 100} : 0; });
    if (D.length) { s.addRow([]); s.addRow([null, null, 'Döviz faturaları (toplama dahil değil)']).font = {bold: true}; D.forEach(sat); }
    [12, 22, 48, 14, 15, 14, 15, 12, 34].forEach((w, i) => s.getColumn(i + 1).width = w); s.getColumn(1).numFmt = 'dd.mm.yyyy'; [5, 6, 7].forEach(i => s.getColumn(i).numFmt = '#,##0.00');
  }
  return wb.xlsx.writeBuffer();
}

/* ---------- veri ---------- */
globalThis.cariCiz = () => { if (db) ciz(); };
const ac = d => { if (db) return; db = d; db.collection('faturalar').onSnapshot(s => { F = s.docs.flatMap(d => Object.entries(d.data().k || {}).filter(e => e[1]).map(([id, f]) => ({id, ...f}))); ciz(); }, e => { console.error(e); $('fatAylar').innerHTML = '<p class="dim pos-empty">Faturalar açılamadı. Sayfayı yeniden aç.</p>'; }); };
globalThis.cariAc = ac;
window.claude?.use?.('db').then(d => d && ac(d), () => {});
