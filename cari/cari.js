/* Atış Cari
   Veri: musteriler/{id} = {ad, tel, not, arsiv, ts, k:{kayitId: kayit|null}}
   kayit = {g:'b'|'a', tur, t:'YYYY-MM-DD'|'', sd: sıralama tarihi, i: sıra, no, ac, tut: kuruş, not, vade, dur}
   g 'b' borç (tur: fatura|is), g 'a' alınan (tur: nakit|havale|pos|cek|takas|''). null = silinmiş kayıt. */
{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const nf = new Intl.NumberFormat('tr-TR', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const tl = k => nf.format(k / 100);
const p2 = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
const today = () => iso(new Date());
const tr = s => s ? s.split('-').reverse().join('.') : '';
const low = s => String(s ?? '').toLocaleLowerCase('tr');
const gun = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const YON = {nakit: 'Nakit', havale: 'Havale', pos: 'POS', cek: 'Çek', takas: 'Mal / takas'};
const DUR = {bekliyor: 'bekliyor', tahsil: 'tahsil edildi', karsiliksiz: 'karşılıksız'};
const POS_DUR = {bekliyor: 'Bekliyor', yatti: 'Hesaba yattı'};
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

let db = null, dl = null, C = new Map(), loaded = false, sel = '', arsiv = false, rec = null, cus = null, eks = null, sheets = [], shown = '';

/* ---------- hesap ---------- */
function parseTL(s) {
  s = String(s).replace(/[^\d.,-]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return s && isFinite(s) ? Math.round(+s * 100) : NaN;
}
const alt = r => r.g === 'a' && r.dur === 'karsiliksiz' ? 0 : r.tut;
function calc(id, d) {
  const rows = Object.entries(d.k || {}).filter(e => e[1]).map(([rid, r]) => ({rid, ...r}))
    .sort((a, b) => (a.sd || '') < (b.sd || '') ? -1 : (a.sd || '') > (b.sd || '') ? 1 : (a.i || 0) - (b.i || 0));
  let B = 0, A = 0;
  for (const r of rows) { if (r.g === 'b') B += r.tut; else A += alt(r); r.bak = B - A; }
  let pay = A; // alınanlar en eski borçtan başlayarak düşülür
  const acik = [];
  for (const r of rows) if (r.g === 'b') {
    const o = Math.min(pay, r.tut); pay -= o; r.acik = r.tut - o;
    if (r.acik > 0) acik.push(r);
  }
  return {id, ...d, rows, B, A, K: B - A, acik};
}
const all = () => [...C.values()].sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
const active = () => all().filter(c => !c.arsiv);

/* ---------- ekran ---------- */
function render() {
  const act = active(), top = act.reduce((s, c) => s + Math.max(c.K, 0), 0), eksi = act.filter(c => c.K < 0), borclu = act.filter(c => c.K > 0).length;
  $('sum').textContent = tl(top) + ' TL'; $('sum').classList.toggle('zero', top === 0);
  $('sumNote').textContent = borclu ? borclu + ' müşteride açık bakiye var' : 'Açık bakiye yok';
  if (eksi.length) $('sumNote').textContent += `, ${eksi.length} müşteri ${tl(-eksi.reduce((s, c) => s + c.K, 0))} TL alacaklı`;
  renderList();
  const ars = all().length - act.length;
  if (!ars) arsiv = false;
  $('arcT').hidden = !ars; $('arcT').textContent = arsiv ? 'Aktif müşteriler' : 'Arşiv (' + ars + ')';
  if (sel && !C.has(sel)) { sel = ''; }
  $('app').dataset.view = sel ? 'cust' : 'home';
  $('home').hidden = !!sel; $('cust').hidden = !sel;
  sel ? renderCust(C.get(sel)) : renderHome(act);
}
function renderList() {
  const q = low($('q').value.trim());
  const L = all().filter(c => !!c.arsiv === arsiv && low(c.ad).includes(q)).sort((a, b) => b.K - a.K || a.ad.localeCompare(b.ad, 'tr'));
  $('list').innerHTML = L.map(c => `<button data-c="${esc(c.id)}" aria-current="${c.id === sel}"><span class="customer-avatar avatar-${(c.ad.codePointAt(0) || 0) % 5}" aria-hidden="true">${esc(c.ad.trim().split(/\s+/).slice(0,2).map(w => Array.from(w)[0] || '').join('').toLocaleUpperCase('tr'))}</span><strong>${esc(c.ad)}</strong><span class="n ${c.K > 0 ? 'red' : c.K < 0 ? 'credit' : 'dim'}">${tl(c.K)}</span><small class="dim">${acikMetin(c)}</small></button>`).join('')
    || `<p class="empty dim">${q ? 'Bu isimde müşteri yok.' : 'Henüz müşteri yok. “+ Müşteri” ile ekle veya Excel’den aktar.'}</p>`;
}
function acikMetin(c) {
  if (c.K < 0) return 'Müşteri alacaklı';
  if (!c.acik.length) return c.rows.length ? 'Borcu yok' : 'Kayıt yok';
  const d = c.acik[0].sd ? gun(c.acik[0].sd, today()) : 0;
  return `${c.acik.length} ödenmemiş kayıt` + (d > 0 ? `, en eskisi ${d} günlük` : '');
}
function renderHome(act) {
  const y = today().slice(0, 4), m = Array.from({length: 12}, () => [0, 0]), T = [0, 0], son = [], cek = [];
  for (const c of act) for (const r of c.rows) {
    son.push([c, r]);
    if (r.tur === 'cek' && r.dur === 'bekliyor') cek.push([c, r]);
    if ((r.sd || '').startsWith(y)) { const j = r.g === 'b' ? 0 : 1, v = alt(r); m[+r.sd.slice(5, 7) - 1][j] += v; T[j] += v; }
  }
  $('yT').textContent = y + ' yılı';
  $('yF').innerHTML = `<div><i></i>Yapılan iş<b class="n">${tl(T[0])} TL</b></div><div><i class="r"></i>Alınan<b class="n">${tl(T[1])} TL</b></div>`;
  const mx = Math.max(1, ...m.flat());
  $('yB').innerHTML = m.map((v, i) => `<div title="Yapılan iş ${tl(v[0])} TL, alınan ${tl(v[1])} TL"><span><i style="height:${v[0] / mx * 100}%"></i><i style="height:${v[1] / mx * 100}%"></i></span>${['Oc', 'Şu', 'Ma', 'Ni', 'My', 'Ha', 'Te', 'Ağ', 'Ey', 'Ek', 'Ka', 'Ar'][i]}</div>`).join('');
  $('cekS').hidden = !cek.length;
  $('cek').innerHTML = cek.sort((a, b) => (a[1].vade || '9') < (b[1].vade || '9') ? -1 : 1).map(([c, r]) => {
    const d = r.vade ? gun(today(), r.vade) : null;
    return `<div class="row"><span class="n">${tr(r.vade) || 'Vade yok'}</span><span><a href="#m-${esc(c.id)}">${esc(c.ad)}</a><br><small class="${d !== null && d < 0 ? 'red' : 'dim'}">${d === null ? '' : d < 0 ? 'Vadesi ' + -d + ' gün önce geldi' : d ? d + ' gün kaldı' : 'Vadesi bugün'}</small></span><span class="act"><b class="n">${tl(r.tut)}</b><button data-tah="${esc(c.id)}/${esc(r.rid)}">Tahsil edildi</button></span></div>`;
  }).join('');
  renderPos(all());
  $('son').innerHTML = son.sort((a, b) => (a[1].sd || '') < (b[1].sd || '') ? 1 : (a[1].sd || '') > (b[1].sd || '') ? -1 : (b[1].i || 0) - (a[1].i || 0)).slice(0, 12).map(([c, r]) =>
    `<div class="row"><span class="n dim">${tr(r.t) || 'Tarih yok'}</span><span><a href="#m-${esc(c.id)}">${esc(c.ad)}</a><br><small class="dim">${esc(r.ac)}</small></span><b class="n ${r.g === 'a' ? 'credit' : 'red'}">${r.g === 'a' ? '− ' : ''}${tl(r.tut)}</b></div>`).join('') || '<p class="dim">Henüz hareket yok.</p>';
}
// POS takibi müşteri bakiyesinden bağımsızdır; eski işaretlenmemiş kayıtlar bekleyen tutara dahil edilmez.
function renderPos(cs) {
  const pending = [], unknown = [];
  for (const c of cs) for (const r of c.rows) if (r.g === 'a' && r.tur === 'pos' && r.posDur !== 'yatti') {
    (r.posDur === 'bekliyor' ? pending : unknown).push([c, r]);
  }
  $('posS').hidden = !pending.length && !unknown.length;
  $('posTotal').textContent = tl(pending.reduce((sum, [, r]) => sum + r.tut, 0)) + ' TL';
  $('posCount').textContent = pending.length + ' bekleyen ödeme';
  const row = ([c, r], takip) => {
    const d = r.posVade ? gun(today(), r.posVade) : null;
    const status = !takip ? 'Takip durumu belirtilmedi' : !r.posVade ? 'Yatış tarihi belirtilmedi' : d < 0 ? (-d) + ' gün gecikti' : d === 0 ? 'Bugün bekleniyor' : d + ' gün kaldı';
    return `<div class="row pos-row"><span class="n pos-date">${r.posVade ? esc(tr(r.posVade)) : 'Tarih yok'}</span><span><a href="#m-${esc(c.id)}">${esc(c.ad)}</a><small class="dim pos-description">${esc(r.ac)} · ${esc(tr(r.t) || 'İşlem tarihi yok')}</small><small class="${takip && d !== null && d < 0 ? 'red' : 'dim'}">${status}</small></span><span class="act"><b class="n">${tl(r.tut)} TL</b><span class="pos-actions"><button data-pos-edit="${esc(c.id)}/${esc(r.rid)}">${takip ? 'Düzenle' : 'Takibi ayarla'}</button>${takip ? `<button class="pos-paid" data-pos-paid="${esc(c.id)}/${esc(r.rid)}">Hesaba yattı</button>` : ''}</span></span></div>`;
  };
  $('posList').innerHTML = pending.sort((a, b) => (a[1].posVade || '9999').localeCompare(b[1].posVade || '9999')).map(x => row(x, true)).join('') || '<p class="dim pos-empty">Bekleyen POS ödemesi yok.</p>';
  $('posUnknown').hidden = !unknown.length;
  $('posUnknownCount').textContent = 'Takibi ayarlanmamış eski POS kayıtları (' + unknown.length + ')';
  $('posUnknownList').innerHTML = unknown.sort((a, b) => (b[1].sd || '').localeCompare(a[1].sd || '')).map(x => row(x, false)).join('');
}
function sub(r) {
  const s = [];
  if (r.g === 'b' && r.tur === 'is') s.push('Faturasız iş');
  if (r.g === 'a' && r.tur) s.push(YON[r.tur] + (r.tur === 'cek' ? (r.vade ? ', vade ' + tr(r.vade) : '') + (r.dur ? ', ' + DUR[r.dur] : '') : ''));
  if (r.g === 'a' && r.tur === 'pos') s.push((r.posVade ? 'Yatış: ' + tr(r.posVade) + ' · ' : '') + (POS_DUR[r.posDur] || 'POS takibi belirtilmedi'));
  if (r.not) s.push('Not: ' + r.not);
  return s.map(x => `<small class="dim">${esc(x)}</small>`).join('') + (r.acik > 0 ? `<span class="tag n">${r.acik < r.tut ? 'Kalan ' + tl(r.acik) : 'Ödenmedi'}</span>` : '');
}
function renderCust(c) {
  $('cAd').textContent = c.ad;
  $('cInfo').textContent = [acikMetin(c), c.tel, c.not].filter(Boolean).join(' · ');
  $('sB').textContent = tl(c.B); $('sA').textContent = tl(c.A); $('sK').textContent = tl(c.K); $('sK').classList.toggle('red', c.K > 0);
  for (const [id, v] of [['sB', c.B], ['sA', c.A], ['sK', c.K]]) $(id).classList.toggle('zero', v === 0);
  const box = $('led'), keep = box.scrollTop, end = box.scrollHeight - keep - box.clientHeight < 40;
  box.innerHTML = c.rows.length ? `<table><thead><tr><th>Tarih</th><th>Fatura no</th><th>Açıklama</th><th class="m">Borç</th><th class="m">Alınan</th><th class="m">Bakiye</th></tr></thead><tbody>` + c.rows.map(r =>
    `<tr data-r="${esc(r.rid)}" tabindex="0"><td class="d n">${tr(r.t) || 'Tarih yok'}</td><td class="f">${esc(r.no)}</td><td class="a">${esc(r.ac)}${sub(r)}</td><td class="m n ${r.tut === 0 ? 'zero' : 'red'}">${r.g === 'b' ? tl(r.tut) : ''}</td><td class="m al n ${r.tut === 0 ? 'zero' : 'credit'}">${r.g === 'a' ? tl(r.tut) : ''}</td><td class="m b n ${r.bak > 0 ? 'red' : r.bak === 0 ? 'zero' : ''}">${tl(r.bak)}</td></tr>`).join('') + '</tbody></table>'
    : '<p class="empty dim">Bu müşteride kayıt yok. Yaptığın işi veya aldığın parayı yukarıdan ekle.</p>';
  box.scrollTop = shown !== c.id || end ? box.scrollHeight : keep;
  shown = c.id;
}
function route() {
  const h = location.hash;
  sel = h.startsWith('#m-') && (!loaded || C.has(h.slice(3))) ? h.slice(3) : '';
  if (!sel) shown = '';
  if (loaded) render();
}
const go = id => { const h = id ? '#m-' + id : '#genel'; if (location.hash === h) route(); else location.hash = h; };

let tT;
function toast(msg, undo) {
  const t = $('toast'), b = t.querySelector('button');
  t.firstElementChild.textContent = msg; b.hidden = !undo; t.hidden = false;
  b.onclick = () => { t.hidden = true; undo(); };
  clearTimeout(tT); tT = setTimeout(() => t.hidden = true, undo ? 9000 : 4000);
}

/* ---------- yazma: aynı belgeye sırayla ---------- */
const Q = {};
function write(id, fn) {
  if (!db) return Promise.reject({code: 'unavailable'});
  const run = () => Promise.race([fn(db.doc('musteriler/' + id)), new Promise((_, no) => setTimeout(() => no({code: 'timeout'}), 20000))]);
  const p = (Q[id] || Promise.resolve()).then(run, run);
  Q[id] = p.catch(() => {});
  return p;
}
const saveRec = (cid, rid, r) => write(cid, d => d.update({k: {[rid]: r}}));
const hata = e => e?.code === 'quota_exceeded' ? 'Kayıt alanı doldu. Yedek alıp eski kayıtları sil.'
  : e?.code === 'invalid_argument' ? 'Kaydedilemedi. Bu hesabın kayıt değiştirme yetkisi olmayabilir.'
  : 'Kaydedilemedi. İnternet bağlantını kontrol edip tekrar dene.';
async function busy(btn, err, fn) {
  err.textContent = ''; btn.disabled = true;
  try { await fn(); return true; } catch (e) { console.error(e); err.textContent = hata(e); return false; } finally { btn.disabled = false; }
}
function sor(t, m, ok, fn) {
  $('sT').textContent = t; $('sM').textContent = m; $('sOk').textContent = ok; $('sOk').classList.toggle('danger', ok === 'Kalıcı olarak sil');
  $('sOk').onclick = () => { $('dSor').close(); fn(); };
  $('dSor').showModal();
}

/* ---------- kayıt formu ---------- */
const radio = n => document.querySelector(`input[name=${n}]:checked`)?.value || '';
const setRadio = (n, v) => document.querySelectorAll(`input[name=${n}]`).forEach(e => e.checked = e.value === v);
function openRec(cid, g, rid, vals) {
  const o = rid && C.get(cid)?.rows.find(r => r.rid === rid);
  rec = {cid, g, rid: rid || newId(), old: o || null, yeni: !o};
  const v = vals || (o ? {tut: tl(o.tut), t: o.t, no: o.no, ac: o.ac, not: o.not, vade: o.vade, dur: o.dur, tur: o.tur, posVade: o.posVade, posDur: o.posDur}
    : {tut: '', t: today(), tur: g === 'b' ? 'fatura' : 'nakit', ac: '', dur: 'bekliyor', posDur: 'bekliyor'});
  $('rT').textContent = (o ? 'Kaydı düzenle' : g === 'b' ? 'Yeni iş / fatura' : 'Para alındı') + ': ' + (C.get(cid)?.ad || '');
  $('rTut').value = v.tut; $('rTar').value = v.t || ''; $('rNo').value = v.no || ''; $('rAc').value = v.ac || ''; $('rNot').value = v.not || '';
  $('rVade').value = v.vade || ''; $('rDur').value = v.dur || '';
  $('rPosVade').value = v.posVade || ''; $('rPosDur').value = v.posDur || '';
  setRadio(g === 'b' ? 'tur' : 'yon', v.tur); $('rErr').textContent = ''; $('rSil').hidden = !o;
  recUI(); $('dRec').showModal(); if (!o) $('rTut').focus();
}
function recUI() {
  const b = rec.g === 'b', cek = !b && radio('yon') === 'cek', fat = b && radio('tur') === 'fatura';
  $('segB').hidden = !b; $('segA').hidden = b; $('lNo').hidden = !fat; $('lVade').hidden = $('lDur').hidden = !cek; $('kdv').hidden = !b;
  const pos = !b && radio('yon') === 'pos';
  $('lPosVade').hidden = $('lPosDur').hidden = $('posHelp').hidden = !pos;
  $('rAc').placeholder = b ? (fat ? 'Kesilen Fatura' : 'Yapılan iş') : cek ? 'Alınan Çek' : radio('yon') === 'takas' ? 'Alınan mal' : 'Yapılan Tahsilat';
}
$('fRec').addEventListener('change', recUI);
$('kdv').onclick = () => { const k = parseTL($('rTut').value); if (k > 0) $('rTut').value = tl(Math.round(k * 1.2)); };
$('rTut').onblur = () => { const k = parseTL($('rTut').value); if (k) $('rTut').value = tl(k); };
$('fRec').onsubmit = async e => {
  e.preventDefault();
  const b = rec.g === 'b', tut = parseTL($('rTut').value), tur = radio(b ? 'tur' : 'yon'), t = $('rTar').value, o = rec.old;
  if (isNaN(tut) || (!tut && !(o && !o.tut)) || (tut < 0 && !(o && o.tut < 0))) return $('rErr').textContent = 'Tutarı yaz. Örnek: 1.250,50';
  if (!t && !(o && !o.t)) return $('rErr').textContent = 'Tarihi seç.';
  const cek = tur === 'cek';
  if (cek && !$('rVade').value && !(o?.tur === 'cek' && !o.vade)) return $('rErr').textContent = 'Çekin vade tarihini seç.';
  const r = {g: rec.g, tur, t, sd: t || o?.sd || '', i: o?.i || Date.now(), no: tur === 'fatura' ? $('rNo').value.trim() : '', ac: $('rAc').value.trim() || $('rAc').placeholder,
    tut, not: $('rNot').value.trim(), vade: cek ? $('rVade').value : '', dur: cek ? $('rDur').value : ''};
  if (tur === 'pos' && !b) { r.posVade = $('rPosVade').value; r.posDur = $('rPosDur').value; }
  else if (o?.tur === 'pos' || o?.posVade || o?.posDur) { r.posVade = ''; r.posDur = ''; }
  const no = low(r.no), ayni = no && all().flatMap(c => c.rows.map(x => [c, x])).find(([, x]) => x.rid !== rec.rid && low(x.no) === no);
  if (ayni && rec.uyar !== no) { rec.uyar = no; return $('rErr').textContent = `Bu fatura no ${ayni[0].ad} hesabında zaten var. Yine de eklemek için tekrar Kaydet’e bas.`; }
  if (await busy($('rOk'), $('rErr'), () => saveRec(rec.cid, rec.rid, r))) { $('dRec').close(); toast('Kaydedildi'); }
};
$('rSil').onclick = async () => {
  const {cid, rid, old} = rec, {bak, acik, rid: _, ...r} = old;
  if (await busy($('rSil'), $('rErr'), () => saveRec(cid, rid, null))) { $('dRec').close(); toast('Kayıt silindi', () => saveRec(cid, rid, r).catch(e => toast(hata(e)))); }
};

/* ---------- müşteri formu ---------- */
function openCus(id, vals) {
  const c = id && C.get(id); cus = {id: id || newId(), yeni: !c};
  const v = vals || c || {};
  $('uT').textContent = c ? 'Müşteriyi düzenle' : 'Yeni müşteri';
  $('uAd').value = v.ad || ''; $('uTel').value = v.tel || ''; $('uNot').value = v.not || ''; $('uErr').textContent = '';
  $('uSil').hidden = $('uArs').hidden = !c; $('uArs').textContent = c?.arsiv ? 'Arşivden çıkar' : 'Arşivle';
  $('dCus').showModal(); if (!c) $('uAd').focus();
}
$('fCus').onsubmit = async e => {
  e.preventDefault();
  const ad = $('uAd').value.trim(), d = {ad, tel: $('uTel').value.trim(), not: $('uNot').value.trim()};
  if (!ad) return $('uErr').textContent = 'Müşteri adını yaz.';
  if (all().some(c => c.id !== cus.id && low(c.ad) === low(ad))) return $('uErr').textContent = 'Bu isimde bir müşteri zaten var.';
  const {id, yeni} = cus;
  if (await busy(e.submitter || $('uArs'), $('uErr'), () => write(id, x => yeni ? x.set({...d, arsiv: false, ts: Date.now(), k: {}}) : x.update(d)))) { $('dCus').close(); if (yeni) { C.has(id) || C.set(id, calc(id, {...d, k: {}})); go(id); } }
};
$('uArs').onclick = () => {
  const c = C.get(cus.id), yap = () => write(c.id, d => d.update({arsiv: !c.arsiv})).then(() => { $('dCus').close(); toast(c.arsiv ? 'Arşivden çıkarıldı' : 'Arşivlendi'); if (!c.arsiv) go(''); }, e => toast(hata(e)));
  if (!c.arsiv && c.K) sor('Arşivlensin mi?', `${c.ad} hesabında ${tl(c.K)} TL bakiye var. Arşivlenince toplam alacağından çıkar, kayıtlar silinmez.`, 'Arşivle', yap); else yap();
};
$('uSil').onclick = () => {
  const c = C.get(cus.id);
  sor('Müşteri silinsin mi?', `${c.ad} ve ${c.rows.length} kaydı kalıcı olarak silinir, geri alınamaz. Saklamak istiyorsan Arşivle’yi kullan.`, 'Kalıcı olarak sil',
    () => write(c.id, d => d.delete()).then(() => { $('dCus').close(); go(''); toast('Müşteri silindi'); }, e => toast(hata(e))));
};

/* ---------- ekstre ---------- */
function openEks(id) { eks = {id}; $('eT').textContent = id ? 'Ekstre: ' + C.get(id).ad : 'Genel döküm'; $('eErr').textContent = ''; eksUI(); $('dEks').showModal(); }
function donem() {
  const n = new Date(), y = n.getFullYear(), m = n.getMonth(), D = (a, b, c) => iso(new Date(a, b, c));
  switch ($('eD').value) {
    case 'yil': return [y + '-01-01', y + '-12-31'];
    case 'gyil': return [y - 1 + '-01-01', y - 1 + '-12-31'];
    case 'ay': return [D(y, m, 1), D(y, m + 1, 0)];
    case 'gay': return [D(y, m - 1, 1), D(y, m, 0)];
    case 'ozel': return [$('e1').value, $('e2').value];
  }
  return ['', ''];
}
/* Ekstre tablosu: PDF ve Excel aynı veriden çıkar */
function tablo(id, [a, z], fat) {
  const ic = r => (!a || r.sd >= a) && (!z || r.sd <= z), once = r => a && r.sd < a;
  const don = a || z ? (tr(a) || 'Başlangıç') + ' – ' + (tr(z) || tr(today())) : 'Tüm hareketler';
  const N = 'n', cs = id ? [C.get(id)] : active();
  if (fat) {
    const L = cs.flatMap(c => c.rows.filter(r => r.tur === 'fatura' && ic(r)).map(r => [r, c])).sort((x, y) => x[0].sd < y[0].sd ? -1 : x[0].sd > y[0].sd ? 1 : 0);
    const top = L.reduce((s, [r]) => s + r.tut, 0);
    return {bas: id ? 'FATURA DÖKÜMÜ' : 'GENEL FATURA DÖKÜMÜ', ad: id ? cs[0].ad : 'Tüm müşteriler', don, cols: [['Tarih', 12], ['Fatura No.', 20], [id ? 'Açıklama' : 'Müşteri', 40], ['Tutar (KDV dahil)', 18, N]],
      rows: L.map(([r, c]) => [tr(r.t), r.no, id ? r.ac : c.ad, r.tut]), foot: ['TOPLAM', '', '', top], not: 'Yalnızca faturalı kayıtlar. Faturasız işler ve tahsilatlar bu dökümde yer almaz.', ozet: `${L.length} fatura, toplam ${tl(top)} TL`};
  }
  if (id) {
    let bak = 0, B = 0, A = 0; const rows = [];
    for (const r of cs[0].rows) if (once(r)) bak += r.g === 'b' ? r.tut : -alt(r);
    const devir = bak; if (devir) rows.push([tr(a), '', 'Önceki dönemden devir', devir > 0 ? devir : null, devir < 0 ? -devir : null, devir]);
    if (devir > 0) B = devir; else A = -devir;
    let n = 0;
    for (const r of cs[0].rows) if (ic(r)) {
      n++; const v = alt(r); if (r.g === 'b') { B += r.tut; bak += r.tut; } else { A += v; bak -= v; }
      const ek = r.tur === 'cek' ? (r.vade && !r.ac.includes(tr(r.vade)) ? ` (vade ${tr(r.vade)})` : '') + (r.dur === 'karsiliksiz' ? ' KARŞILIKSIZ ' + tl(r.tut) : '') : '';
      rows.push([tr(r.t), r.no, r.ac + ek, r.g === 'b' ? r.tut : null, r.g === 'a' ? v : null, bak]);
    }
    return {bas: 'HESAP EKSTRESİ', ad: cs[0].ad, don, cols: [['Tarih', 12], ['Fatura No.', 20], ['Açıklama', 40], ['Borç (KDV dahil)', 17, N], ['Alacak', 16, N], ['Bakiye', 16, N]],
      rows, foot: ['TOPLAM', '', '', B, A, bak], ozet: `${n} hareket, kalan bakiye ${tl(bak)} TL`};
  }
  const rows = [], F = [0, 0, 0, 0];
  for (const c of cs) {
    let d = 0, B = 0, A = 0, n = 0;
    for (const r of c.rows) { const v = alt(r); if (once(r)) d += r.g === 'b' ? v : -v; else if (ic(r)) { n++; if (r.g === 'b') B += v; else A += v; } }
    if (!n && !d) continue;
    rows.push([c.ad, d, B, A, d + B - A]); [d, B, A, d + B - A].forEach((v, i) => F[i] += v);
  }
  return {bas: 'GENEL CARİ DÖKÜMÜ', ad: 'Tüm müşteriler', don, cols: [['Müşteri', 40], ['Devir', 16, N], ['Borç (KDV dahil)', 17, N], ['Alacak', 16, N], ['Kalan', 16, N]], rows, foot: ['GENEL TOPLAM', ...F], ozet: `${rows.length} müşteri, net kalan ${tl(F[3])} TL`};
}
const curT = () => tablo(eks.id, donem(), radio('kap') === 'fatura');
function eksUI() { $('eO').hidden = $('eD').value !== 'ozel'; $('eS').textContent = curT().ozet; }
$('fEks').addEventListener('input', eksUI); $('fEks').onsubmit = e => e.preventDefault();

const libs = {};
const lib = u => libs[u] ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => { delete libs[u]; no(Error('yüklenemedi ' + u)); }; document.head.append(s); });
const CDN = 'https://cdn.jsdelivr.net/npm/';
const needX = () => lib(CDN + 'exceljs@4.4.0/dist/exceljs.min.js');
const needP = async () => { await lib(CDN + 'jspdf@2.5.2/dist/jspdf.umd.min.js'); await Promise.all([lib(CDN + 'jspdf-autotable@3.8.4/dist/jspdf.plugin.autotable.min.js'), lib('pdf-fonts.js')]); };
const fname = s => s.replace(/[^\p{L}\d ._-]+/gu, ' ').replace(/\s+/g, ' ').trim();

async function pdf(T) {
  await needP();
  const d = new jspdf.jsPDF({unit: 'mm', format: 'a4'}), W = 210, X = 14;
  for (const w of ['normal', 'bold']) { d.addFileToVFS(w + '.ttf', PDF_FONTS[w]); d.addFont(w + '.ttf', 'R', w); }
  d.setFont('R', 'bold').setFontSize(10).text('ATIŞ AJANS', X, 16);
  d.setFontSize(18).text(T.bas, X, 26);
  const ad = d.setFontSize(12).splitTextToSize(T.ad, W - 2 * X); d.text(ad, X, 34);
  let y = 34 + (ad.length - 1) * 5;
  d.setFont('R', 'normal').setFontSize(9).text(T.don, X, y + 6); d.text('Düzenleme: ' + tr(today()), W - X, y + 6, {align: 'right'});
  const g = v => typeof v === 'number' ? tl(v) : v ?? '', st = {};
  T.cols.forEach((c, i) => { if (c[2]) st[i] = {halign: 'right', cellWidth: T.cols.length > 4 ? 25 : 34}; else if (c[0] === 'Tarih') st[i] = {cellWidth: 20}; else if (c[0] === 'Fatura No.') st[i] = {cellWidth: 35}; });
  d.autoTable({startY: y + 10, margin: {left: X, right: X, bottom: 16}, theme: 'plain', showFoot: 'lastPage', head: [T.cols.map(c => c[0])], body: T.rows.map(r => r.map(g)), foot: [T.foot.map(g)],
    styles: {font: 'R', fontSize: 8.5, cellPadding: 1.7, lineColor: 210, lineWidth: {bottom: .1}, textColor: 0}, headStyles: {fontStyle: 'bold', lineColor: 0, lineWidth: {bottom: .5}}, footStyles: {fontStyle: 'bold', fontSize: 9, lineColor: 0, lineWidth: {top: .5}},
    columnStyles: st, didParseCell: h => { if (h.section !== 'body' && T.cols[h.column.index][2]) h.cell.styles.halign = 'right'; if (h.section === 'foot' && h.column.index === T.cols.length - 1) h.cell.styles.textColor = [209, 0, 39]; if (h.section === 'foot' && !h.column.index) h.cell.styles.overflow = 'visible'; }});
  if (T.not) d.setFont('R', 'normal').setFontSize(8.5).text(T.not, X, Math.min(d.lastAutoTable.finalY + 7, 288));
  const n = d.getNumberOfPages();
  for (let i = 1; i <= n; i++) d.setPage(i).setFont('R', 'normal').setFontSize(8).text(`${i} / ${n}`, W - X, 291, {align: 'right'});
  return d.output('arraybuffer');
}
async function xls(T) {
  await needX();
  const wb = new ExcelJS.Workbook(), s = wb.addWorksheet(T.bas.slice(0, 31), {views: [{state: 'frozen', ySplit: 5}], pageSetup: {paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0, orientation: 'landscape'}});
  s.addRow([T.bas]).font = {bold: true, size: 14}; s.addRow([T.ad]).font = {bold: true, size: 12}; s.addRow([T.don]); s.addRow([]);
  const h = s.addRow(T.cols.map(c => c[0])); h.font = {bold: true};
  const cell = (v, c) => typeof v === 'number' ? v / 100 : c[0] === 'Tarih' && v ? new Date(v.split('.').reverse().join('-') + 'T00:00:00Z') : v ?? null;
  T.rows.forEach(r => s.addRow(r.map((v, i) => cell(v, T.cols[i]))));
  const f = s.addRow(T.foot.map(v => typeof v === 'number' ? v / 100 : v)), L = f.number - 1; f.font = {bold: true};
  T.cols.forEach((c, i) => {
    const k = s.getColumn(i + 1); k.width = c[1];
    if (c[2]) { k.numFmt = '#,##0.00'; h.getCell(i + 1).alignment = {horizontal: 'right'}; const l = k.letter; if (c[0] !== 'Bakiye' && L > 5) f.getCell(i + 1).value = {formula: `SUM(${l}6:${l}${L})`, result: T.foot[i] / 100}; }
    if (c[0] === 'Tarih') for (let n = 6; n <= L; n++) { const q = s.getCell(n, i + 1); q.numFmt = 'dd.mm.yyyy'; q.alignment = {horizontal: 'left'}; }
    h.getCell(i + 1).border = {bottom: {style: 'medium'}}; f.getCell(i + 1).border = {top: {style: 'medium'}};
  });
  if (T.cols[5]?.[0] === 'Bakiye') f.getCell(6).value = {formula: `D${f.number}-E${f.number}`, result: T.foot[5] / 100};
  f.getCell(T.cols.length).font = {bold: true, color: {argb: 'FFD10027'}};
  if (T.not) { s.addRow([]); s.addRow([T.not]); }
  return wb.xlsx.writeBuffer();
}
/* Yedek: her müşteri ayrı sayfada, tekrar içeri alınabilir düzende */
async function yedek() {
  await needX();
  const wb = new ExcelJS.Workbook(), used = new Set();
  for (const c of all()) {
    let ad = c.ad.replace(/[*?:\\/[\]]/g, ' ').slice(0, 28).trim() || 'Müşteri', n = ad, i = 2; while (used.has(low(n))) n = ad + ' ' + i++; used.add(low(n));
    const s = wb.addWorksheet(n, {views: [{state: 'frozen', ySplit: 1}]});
    s.addRow(['Sıra', 'Tarih', 'Fatura No.', 'Açıklama', 'Borç (kdv dahil)', 'Alacak', 'Bakiye', 'Tür', 'Çek vadesi', 'Not', 'POS yatış tarihi', 'POS durumu']).font = {bold: true};
    c.rows.forEach((r, j) => {
      const q = s.addRow([j + 1, r.t ? new Date(r.t + 'T00:00:00Z') : null, r.no || null, r.ac, r.g === 'b' ? r.tut / 100 : null, r.g === 'a' ? alt(r) / 100 : null, r.bak / 100, r.g === 'b' ? (r.tur === 'is' ? 'Faturasız iş' : 'Fatura') : (YON[r.tur] || 'Tahsilat') + (r.tur === 'cek' ? ' ' + (DUR[r.dur] || '') + (r.dur === 'karsiliksiz' ? ' ' + tl(r.tut) : '') : ''), r.vade ? new Date(r.vade + 'T00:00:00Z') : null, r.not || null, r.tur === 'pos' && r.posVade ? new Date(r.posVade + 'T00:00:00Z') : null, r.tur === 'pos' ? POS_DUR[r.posDur] || null : null]);
      q.getCell(2).numFmt = q.getCell(9).numFmt = q.getCell(11).numFmt = 'dd.mm.yyyy';
    });
    const L = s.rowCount, f = s.addRow([null, null, null, 'TOPLAM', {formula: `SUM(E2:E${Math.max(L, 2)})`, result: c.B / 100}, {formula: `SUM(F2:F${Math.max(L, 2)})`, result: c.A / 100}, {formula: `E${L + 1}-F${L + 1}`, result: c.K / 100}]); f.font = {bold: true};
    [6, 12, 20, 40, 16, 15, 15, 20, 12, 30, 18, 19].forEach((w, i) => s.getColumn(i + 1).width = w); [5, 6, 7].forEach(i => s.getColumn(i).numFmt = '#,##0.00');
  }
  return wb.xlsx.writeBuffer();
}
async function indir(btn, err, ad, make) {
  const t = btn.textContent; btn.disabled = true; btn.textContent = 'Hazırlanıyor…'; if (err) err.textContent = '';
  const say = m => err ? err.textContent = m : toast(m);
  try {
    if (!dl) throw {code: 'unavailable'};
    await dl.save({filename: fname(ad), data: await make()});
    toast('Dosya hazır');
  } catch (e) {
    console.error(e);
    if (e?.code !== 'declined') say(e?.code === 'rate_limited' ? 'Açık bir indirme onayı var. Onu kapatıp tekrar dene.' : e?.code ? 'Bu ekranda dosya indirilemiyor. Uygulamayı tarayıcıda açıp tekrar dene.' : 'Dosya hazırlanamadı. İnternet bağlantını kontrol edip tekrar dene.');
  } finally { btn.disabled = false; btn.textContent = t; }
}
const eksAd = (T, u) => `${T.ad} ${low(T.bas)} ${today()}.${u}`;
$('eP').onclick = () => { const T = curT(); indir($('eP'), $('eErr'), eksAd(T, 'pdf'), () => pdf(T)); };
$('eX').onclick = () => { const T = curT(); indir($('eX'), $('eErr'), eksAd(T, 'xlsx'), () => xls(T)); };
$('bak').onclick = () => all().length ? indir($('bak'), null, `Atış Cari yedek ${today()}.xlsx`, yedek) : toast('Yedeklenecek müşteri yok');

/* ---------- Excel'den aktarma ---------- */
const val = c => { let v = c.value; if (v && typeof v === 'object' && !(v instanceof Date)) v = 'result' in v ? v.result : v.richText ? v.richText.map(x => x.text).join('') : v.text ?? null; return v?.error ? null : v; };
function tarih(v) {
  if (v instanceof Date) return v.getUTCFullYear() > 2000 ? v.toISOString().slice(0, 10) : '';
  const m = String(v ?? '').match(/(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})/); if (!m) return '';
  const y = m[3].length === 2 ? '20' + m[3] : m[3];
  return +m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1 && +m[1] <= 31 ? `${y}-${p2(m[2])}-${p2(m[1])}` : '';
}
// 'bedelsiz' veya '130 euro' gibi yazılar TL sayılmaz, nota taşınır
const para = v => typeof v === 'number' ? Math.round(v * 100) : /^[\d.,\s-]+(tl|₺)?\s*$/i.test(v ?? '') ? parseTL(v) || 0 : 0;
const TOP = v => /^(genel )?toplam:?$/.test(low(v).trim());
function oku(ws) {
  let H = null, hr = 0;
  for (let r = 1; r <= Math.min(ws.rowCount, 15) && !H; r++) {
    const h = {}; ws.getRow(r).eachCell((c, i) => { const s = low(val(c)).trim();
      if (s === 'tarih') h.t = i; else if (s.startsWith('fatura no')) h.no = i; else if (s.startsWith('açıklama')) h.ac = i; else if (s.startsWith('borç')) h.b = i; else if (s.startsWith('alacak') || s.startsWith('alınan')) h.a = i; else if (s === 'bakiye') h.k = i; else if (s.startsWith('sıra')) h.s = i; else if (s === 'tür') h.tur = i; else if (s === 'çek vadesi') h.v = i; else if (s === 'pos yatış tarihi') h.pv = i; else if (s === 'pos durumu') h.ps = i; else if (s === 'adet') h.ad = i; else if (s.length > 1 && s !== 'not') (h.x ||= {})[i] = String(val(c)).trim(); });
    if (h.t && h.b && h.a) { H = h; hr = r; }
  }
  if (!H) { // başlık satırı olmayan sayfa: bilinen sütun düzeni ve altında TOPLAM varsa kabul et
    let top = false; ws.eachRow(r => { if (TOP(val(r.getCell(4)))) top = true; });
    if (!top || !tarih(val(ws.getRow(1).getCell(2)))) return null;
    H = {t: 2, no: 3, ac: 4, b: 5, a: 6, k: 7};
  }
  const X = H.x || {}; delete H.x;
  const k = {}, bil = new Set(Object.values(H)); let sd = '', n = 0, B = 0, A = 0, sB = null, sA = null, tarihsiz = 0;
  const g = (r, x) => x ? val(r.getCell(x)) : null;
  for (let i = hr + 1; i <= ws.rowCount; i++) {
    const r = ws.getRow(i), ac = (H.ad && g(r, H.ad) ? g(r, H.ad) + ' adet ' : '') + String(g(r, H.ac) ?? '').trim(), b = para(g(r, H.b)), a = para(g(r, H.a));
    if (TOP(ac) || TOP(g(r, H.t))) { sB = b; sA = a; break; }
    const nv = g(r, H.no), nt0 = nv instanceof Date ? tarih(nv) : ''; // fatura no sütununa yazılmış tarih
    const t = tarih(g(r, H.t)) || nt0, no = nv instanceof Date ? '' : String(nv ?? '').trim(), T = low(g(r, H.tur)), L = low(ac);
    const gib = !no && /^[A-Z0-9]{3}20\d{11}$/.test(ac); // fatura no açıklamaya yazılmış
    const kars = T.includes('karşılıksız') ? parseTL(T.split('karşılıksız')[1]) || 0 : 0;
    const bos = !b && !a && !kars; // tutarı yazılmamış satır: 0 TL olarak, notuyla saklanır
    if (bos && !ac) continue;
    if (t) sd = t; else tarihsiz++;
    let nt = bos ? ['Excel’de tutar yok'] : []; for (const q of [H.b, H.a]) { const v = g(r, q); if (typeof v === 'string' && v.trim() && !para(v) && !/^[\d.,\s-]+$/.test(v)) nt.push(v.trim()); }
    r.eachCell((c, x) => { if (!bil.has(x)) { const v = val(c); if (v !== null && v !== '') nt.push((X[x] ? X[x] + ': ' : '') + (v instanceof Date ? tr(tarih(v)) : String(v).trim())); } });
    nt = [...new Set(nt.flatMap(x => x.split(', ')))];
    const ek = (gr, tur, tut, o = {}) => k['x' + String(++n).padStart(4, '0')] = {g: gr, tur, t, sd, i: n, no: gr === 'b' ? (gib ? ac : no) : '', ac: gib ? 'Kesilen Fatura' : ac || 'Açıklama yok', tut, not: nt.join(', '), vade: '', dur: '', ...o};
    const od = bos && (T ? !/^fatura/.test(T) : /tahsilat|ödeme/.test(L));
    if (b || (bos && !od)) { B += b; ek('b', T ? (T.startsWith('faturasız') ? 'is' : 'fatura') : no || gib || /kes\S*n fatura|fatura(sı|ların)(\s|$)|e-?arşiv/.test(L) ? 'fatura' : 'is', b); }
    if (a || kars || od) {
      A += a;
      const cek = T !== 'pos' && (T.startsWith('çek') || /(^|\s)çek(?=$|[\s(:,.-])/.test(L));
      const tur = cek ? 'cek' : T === 'pos' ? 'pos' : T.startsWith('mal') || (/al[ıi]nan/.test(L) && !/tahsilat|para|ödeme|ücret|havale|nakit|avans/.test(L)) ? 'takas' : /(^|\s)pos(\s|$)/.test(L + ' ' + T) ? 'pos' : /havale|eft|banka/.test(L + T) ? 'havale' : /nakit|elden/.test(L + T) ? 'nakit' : '';
      const pd = low(g(r, H.ps)).trim();
      const posMeta = tur === 'pos' && (H.pv || H.ps) ? {posVade: tarih(g(r, H.pv)), posDur: pd === 'bekliyor' ? 'bekliyor' : pd === 'hesaba yattı' || pd === 'yatti' ? 'yatti' : ''} : {};
      ek('a', tur, a || kars, cek ? {vade: tarih(g(r, H.v)) || tarih(ac), dur: kars ? 'karsiliksiz' : T.includes('tahsil') ? 'tahsil' : T.includes('bekliyor') || !((tarih(g(r, H.v)) || tarih(ac)) < today()) ? 'bekliyor' : ''} : posMeta);
    }
  }
  return n ? {ad: ws.name.trim(), k, n, B, A, tarihsiz, uyum: sB === null ? null : sB === B && sA === A} : null;
}
$('iF').onchange = async () => {
  const f = $('iF').files[0]; $('iErr').textContent = ''; $('iL').innerHTML = ''; $('iOk').disabled = true; sheets = []; if (!f) return;
  try { $('iL').textContent = 'Okunuyor…'; await needX(); const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await f.arrayBuffer()); sheets = wb.worksheets.map(oku).filter(Boolean); }
  catch (e) { console.error(e); $('iL').textContent = ''; return $('iErr').textContent = 'Dosya okunamadı. .xlsx olarak kaydedip tekrar dene.'; }
  $('iL').innerHTML = sheets.map((s, i) => {
    const var_ = all().some(c => low(c.ad) === low(s.ad)); s.var = var_;
    return `<label class="pick"><input type="checkbox" data-i="${i}" ${var_ ? 'disabled' : 'checked'}><span>${esc(s.ad)}</span><span class="n ${s.B > s.A ? 'red' : s.B < s.A ? 'credit' : ''}">${tl(s.B - s.A)}</span><small class="dim">${var_ ? 'Zaten kayıtlı, atlanacak' : s.n + ' kayıt' + (s.tarihsiz ? `, ${s.tarihsiz} tanesinde tarih yok` : '') + (s.uyum === true ? ', toplam Excel ile aynı' : s.uyum === false ? ', DİKKAT: toplam Excel’den farklı' : '')}</small></label>`;
  }).join('');
  if (!sheets.length) $('iErr').textContent = 'Bu dosyada Tarih, Borç ve Alacak sütunları olan bir sayfa bulunamadı.';
  $('iOk').disabled = !sheets.some(s => !s.var);
};
$('fImp').onsubmit = async e => {
  e.preventDefault(); const L = [...$('iL').querySelectorAll('input:checked')].map(x => sheets[x.dataset.i]); let ok = 0;
  if (!L.length) return $('iErr').textContent = 'En az bir müşteri seç.';
  if (await busy($('iOk'), $('iErr'), async () => { for (const s of L) if (!s.ok) { await write(s.id ||= newId(), d => d.set({ad: s.ad, tel: '', not: '', arsiv: false, ts: Date.now(), k: s.k})); s.ok = 1; ok++; } })) { $('dImp').close(); toast(ok + ' müşteri aktarıldı'); }
};

/* ---------- olaylar ---------- */
document.querySelectorAll('[data-x]').forEach(b => b.onclick = () => b.closest('dialog').close());
$('q').oninput = renderList;
$('list').onclick = e => { const b = e.target.closest('[data-c]'); if (b) go(b.dataset.c); };
$('goOverview').onclick = () => { if (sel) go(''); else if (matchMedia('(max-width:860px)').matches) $('home').scrollIntoView({block: 'start'}); else $('home').scrollTop = 0; };
$('goCustomers').onclick = () => document.querySelector('aside').scrollIntoView({block: 'start'});
$('newCust').onclick = () => openCus(); $('edC').onclick = () => openCus(sel); $('back').onclick = () => go('');
document.querySelector('.brand h1').onclick = () => go(''); document.querySelector('.brand h1').style.cursor = 'pointer';
$('addB').onclick = () => openRec(sel, 'b'); $('addA').onclick = () => openRec(sel, 'a');
$('eks').onclick = () => openEks(sel); $('genEks').onclick = () => openEks('');
$('imp').onclick = () => { $('iF').value = ''; $('iL').innerHTML = ''; $('iErr').textContent = ''; $('iOk').disabled = true; $('dImp').showModal(); };
$('arcT').onclick = () => { arsiv = !arsiv; render(); };
const openRow = e => { const r = e.target.closest('[data-r]'); if (r) openRec(sel, C.get(sel).rows.find(x => x.rid === r.dataset.r).g, r.dataset.r); };
$('led').onclick = openRow; $('led').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); openRow(e); } };
$('cek').onclick = e => { const b = e.target.closest('[data-tah]'); if (!b) return; const [c, r] = b.dataset.tah.split('/'); b.disabled = true;
  write(c, d => d.update({k: {[r]: {dur: 'tahsil'}}})).then(() => toast('Çek tahsil edildi', () => write(c, d => d.update({k: {[r]: {dur: 'bekliyor'}}})).catch(e => toast(hata(e)))), e => { b.disabled = false; toast(hata(e)); }); };
$('posS').onclick = e => {
  const edit = e.target.closest('[data-pos-edit]'), paid = e.target.closest('[data-pos-paid]');
  if (edit) { const [cid, rid] = edit.dataset.posEdit.split('/'); const r = C.get(cid)?.rows.find(x => x.rid === rid); if (r?.tur === 'pos') openRec(cid, 'a', rid); return; }
  if (!paid) return;
  const [cid, rid] = paid.dataset.posPaid.split('/'), r = C.get(cid)?.rows.find(x => x.rid === rid);
  if (r?.tur !== 'pos' || r.posDur !== 'bekliyor') return;
  paid.disabled = true;
  write(cid, d => d.update({k: {[rid]: {posDur: 'yatti'}}})).then(() => toast('POS ödemesi hesaba yattı', () => write(cid, d => d.update({k: {[rid]: {posDur: 'bekliyor'}}})).catch(e => toast(hata(e)))), e => { paid.disabled = false; toast(hata(e)); });
};
addEventListener('hashchange', route);

/* ---------- başlat ---------- */
const hot = window.claude?.hot;
hot?.snapshot(() => ({f: $('dRec').open ? {w: 'r', cid: rec.cid, g: rec.g, rid: rec.rid, yeni: rec.yeni, v: {tut: $('rTut').value, t: $('rTar').value, no: $('rNo').value, ac: $('rAc').value, not: $('rNot').value, vade: $('rVade').value, dur: $('rDur').value, posVade: $('rPosVade').value, posDur: $('rPosDur').value, tur: radio(rec.g === 'b' ? 'tur' : 'yon')}}
  : $('dCus').open ? {w: 'c', id: cus.yeni ? '' : cus.id, v: {ad: $('uAd').value, tel: $('uTel').value, not: $('uNot').value}} : null}));
let geri = null;
const setGeri = d => { geri = d?.f || null; if (loaded) don(); };
hot?.ready ? hot.ready(setGeri) : setGeri(hot?.data);
function don() { const f = geri; geri = null; if (!f) return; if (f.w === 'r' && C.has(f.cid)) openRec(f.cid, f.g, f.yeni ? '' : f.rid, f.v); if (f.w === 'c') openCus(f.id, f.v); }

const durum = m => { if (!loaded) { $('list').innerHTML = `<p class="empty">${esc(m)}</p>`; $('sum').textContent = '—'; } else toast(m); };
route();
(async () => {
  db = await window.claude?.use?.('db').catch(() => null) ?? null;
  if (!db) return durum('Kayıtlar açılamadı. Sayfayı yeniden aç.');
  const zaman = setTimeout(() => durum('Kayıtlara şu an ulaşılamıyor. İnternet gelince kendiliğinden açılacak.'), 12000);
  db.collection('musteriler').onSnapshot(s => {
    if (!s.metadata.fromCache) clearTimeout(zaman); else if (s.empty) return;
    const ilk = !loaded; loaded = true;
    C = new Map(s.docs.map(d => [d.id, calc(d.id, d.data())]));
    ilk ? route() : render();
    if (ilk) don();
  }, e => { clearTimeout(zaman); console.error(e); durum('Kayıtlarla bağlantı koptu. Sayfayı yeniden aç.'); });
})();
window.claude?.use?.('downloads').then(d => dl = d, () => {});
addEventListener('cari-hata', e => toast(hata(e.detail)));
addEventListener('cari-bilgi', e => toast(e.detail));
window.claude?.use?.('desktop').then(async d => {
  if (!d) return;
  if (d.app) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
    x.fillStyle = '#2469dc'; x.beginPath(); x.roundRect(20, 20, 216, 216, 48); x.fill(); x.fillStyle = '#fff'; x.font = '800 140px Archivo,Helvetica,sans-serif'; x.textAlign = 'center'; x.fillText('₺', 128, 176);
    return d.app.dock.setIcon(c.toDataURL('image/png')).catch(console.error);
  }
  const b = $('install'), s = await d.install?.state();
  const goster = s => { if (s === 'available' || (s === 'installed' && d.install.open)) { b.hidden = false; b.textContent = s === 'installed' ? 'Uygulamayı aç' : 'Mac’e kur'; b.onclick = () => d.install[s === 'installed' ? 'open' : 'request']().then(r => r === 'installed' && goster(r), console.error); } };
  goster(s);
}).catch(() => {});
if (location.hostname === 'a.test') window.__test = {oku, tablo, pdf, xls, yedek, C: () => C, parseTL, tarih};
}
