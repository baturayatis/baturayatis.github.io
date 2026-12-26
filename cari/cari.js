/* Atış Cari
   Veri: musteriler/{id} = {ad, tel, not, arsiv, ts, k:{kayitId: kayit|null}}
   kayit = {g:'b'|'a', tur, t:'YYYY-MM-DD'|'', sd: sıralama tarihi, i: sıra, no, ac, tut: kuruş, not, vade, dur}
   g 'b' borç (tur: fatura|is), g 'a' alınan (tur: nakit|havale|pos|cek|takas|''). null = silinmiş kayıt. */
{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const nf = new Intl.NumberFormat('tr-TR', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const tl = k => nf.format(k / 100);
const PRIVACY_KEY='atis-cari-private-view-v1';
let privateMode=false;try{privateMode=localStorage.getItem(PRIVACY_KEY)==='1';}catch{}
const uiTL=k=>privateMode?'••••':tl(k);
function applyPrivacy(){
  document.documentElement.classList.toggle('private-view',privateMode);
  document.querySelectorAll('[data-privacy]').forEach(b=>{b.setAttribute('aria-pressed',String(privateMode));b.setAttribute('aria-label',privateMode?'Tutarları göster':'Tutarları gizle');b.querySelector('.privacy-label').textContent=privateMode?'Göster':'Gizlilik';});
}
function togglePrivacy(){privateMode=!privateMode;try{localStorage.setItem(PRIVACY_KEY,privateMode?'1':'0');}catch{}applyPrivacy();if(loaded)render();}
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
  $('sum').textContent = uiTL(top) + ' TL'; $('sum').classList.toggle('zero', top === 0);
  $('sumNote').textContent = borclu ? borclu + ' müşteride açık bakiye var' : 'Açık bakiye yok';
  if (eksi.length) $('sumNote').textContent += `, ${eksi.length} müşteri ${uiTL(-eksi.reduce((s, c) => s + c.K, 0))} TL alacaklı`;
  renderList();
  const ars = all().length - act.length;
  if (!ars) arsiv = false;
  $('arcT').hidden = !ars; $('arcT').textContent = arsiv ? 'Aktif müşteriler' : 'Arşiv (' + ars + ')';
  if (sel && !C.has(sel)) { sel = ''; }
  $('app').dataset.view = sel ? 'cust' : 'home';
  $('home').hidden = !!sel; $('cust').hidden = !sel;
  sel ? renderCust(C.get(sel)) : renderHome(act);
  globalThis.cariCiz?.();
  if($('dTrash').open)renderTrash();if($('dQuick').open)renderQuick();
}
function renderList() {
  const q = low($('q').value.trim());
  const filter = $('qBal').value;
  const L = all().filter(c => !!c.arsiv === arsiv && (low(c.ad).includes(q) || c.rows.some(r=>low([r.no,r.ac,r.cekNo].filter(Boolean).join(' ')).includes(q))) && customerMatches(c, filter)).sort((a, b) => b.K - a.K || a.ad.localeCompare(b.ad, 'tr'));
  $('list').innerHTML = L.map(c => `<button data-c="${esc(c.id)}" aria-current="${c.id === sel}"><span class="customer-avatar avatar-${(c.ad.codePointAt(0) || 0) % 5}" aria-hidden="true">${esc(c.ad.trim().split(/\s+/).slice(0,2).map(w => Array.from(w)[0] || '').join('').toLocaleUpperCase('tr'))}</span><strong>${esc(c.ad)}</strong><span class="n ${c.K > 0 ? 'red' : c.K < 0 ? 'credit' : 'dim'}">${uiTL(c.K)}</span><small class="dim">${acikMetin(c)}${lastPaid(c)?' · Son cari tahsilat '+tr(lastPaid(c)):''}</small></button>`).join('')
    || `<p class="empty dim">${q ? 'Bu aramaya uyan müşteri yok.' : filter !== 'all' ? 'Bu filtreye uyan müşteri yok.' : 'Henüz müşteri yok. “+ Müşteri” ile ekle veya Excel’den aktar.'}</p>`;
}
function acikMetin(c) {
  if (c.K < 0) return 'Müşteri alacaklı';
  if (!c.acik.length) return c.rows.length ? 'Borcu yok' : 'Kayıt yok';
  const d = c.acik[0].sd ? gun(c.acik[0].sd, today()) : 0;
  return `${c.acik.length} ödenmemiş kayıt` + (d > 0 ? `, en eskisi ${d} günlük` : '');
}
const lastPaid=c=>c.rows.filter(r=>r.g==='a'&&r.dur!=='karsiliksiz'&&validDate(r.t)).reduce((d,r)=>r.t>d?r.t:d,'');
let reportDetail=null;
const reportMonthNames=['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
const reportMonthShort=['Oc','Şu','Ma','Ni','My','Ha','Te','Ağ','Ey','Ek','Ka','Ar'];
const reportMonthLabel=m=>reportMonthNames[Number(m.slice(5,7))-1]+' '+m.slice(0,4);
function renderAnnualReport(act) {
  const current=today().slice(0,4), yearSelect=$('reportYear'), selected=yearSelect.value||current;
  const years=[...new Set([current,...act.flatMap(c=>c.rows).map(r=>(r.sd||'').slice(0,4)).filter(y=>/^\d{4}$/.test(y))])].sort((a,b)=>b.localeCompare(a));
  yearSelect.innerHTML=years.map(y=>`<option value="${y}">${y}</option>`).join('');
  yearSelect.value=years.includes(selected)?selected:current;
  const y=yearSelect.value,m=Array.from({length:12},()=>[0,0]),T=[0,0];
  for(const c of act)for(const r of c.rows){
    if((r.sd||'').startsWith(y)){const month=+r.sd.slice(5,7)-1;if(month<0||month>11||!Number.isInteger(month))continue;const j=r.g==='b'?0:1,v=alt(r);m[month][j]+=v;T[j]+=v;}
  }
  $('yT').textContent=y+' yılı';
  $('yF').innerHTML=`<div><i></i>Yapılan iş<b class="n">${uiTL(T[0])} TL</b></div><div><i class="r"></i>Alınan<b class="n">${uiTL(T[1])} TL</b></div>`;
  const mx=Math.max(1,...m.flat());
  $('yB').innerHTML=m.map((v,i)=>{
    const key=y+'-'+p2(i+1),label=reportMonthLabel(key),title=label+' · Yapılan iş '+uiTL(v[0])+' TL, cari tahsilat '+uiTL(v[1])+' TL';
    return `<button type="button" class="report-bar-month" data-report-bar="${key}" aria-pressed="false" aria-label="${esc(title)}; hareketleri göster" title="${esc(title)}"><span class="report-bar-stack" aria-hidden="true"><i style="height:${v[0]/mx*100}%"></i><i style="height:${v[1]/mx*100}%"></i></span><span class="report-bar-label">${reportMonthShort[i]}</span></button>`;
  }).join('');
  $('reportBarMonth').innerHTML='<option value="">Ay seç</option>'+reportMonthNames.map((n,i)=>`<option value="${y}-${p2(i+1)}">${n}</option>`).join('');
  syncReportMonth();
}
function syncReportMonth(){
  const picked=reportDetail?.source==='sd'?reportDetail.month:'';
  $('yB').querySelectorAll('[data-report-bar]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.reportBar===picked)));
  $('reportBarMonth').value=picked.startsWith($('reportYear').value+'-')?picked:'';
}
function renderReportDetail(act){
  const panel=$('reportDetail');panel.hidden=!reportDetail;syncReportMonth();if(!reportDetail)return;
  const {month,source,kind}=reportDetail;
  const matching=act.flatMap(c=>c.rows.filter(r=>(r[source]||'').startsWith(month)).map(r=>[c,r]));
  const totals=matching.reduce((sum,[,r])=>{sum[r.g==='b'?'b':'a']+=alt(r);return sum;},{b:0,a:0});
  $('reportDetailTitle').textContent=reportMonthLabel(month);
  $('reportDetailBasis').textContent=source==='sd'?'Yıllık çizelge · sıralama tarihine göre':'Aylık karşılaştırma · işlem tarihine göre';
  $('reportDetailWork').textContent=uiTL(totals.b)+' TL';$('reportDetailPaid').textContent=uiTL(totals.a)+' TL';
  $('reportKind').value=kind;
  const rows=matching.filter(([,r])=>kind==='all'||r.g===kind).sort((a,b)=>(b[1][source]||'').localeCompare(a[1][source]||'')||(b[1].i||0)-(a[1].i||0));
  $('reportDetailCount').textContent=rows.length+' kayıt';
  $('reportDetailRows').innerHTML=rows.map(([c,r])=>{
    const type=r.g==='b'?(r.tur==='fatura'?'Fatura':'İş'):(YON[r.tur]||'Tahsilat'),rejected=r.g==='a'&&r.dur==='karsiliksiz';
    return `<a class="report-detail-row" href="#m-${esc(c.id)}"><span class="report-detail-info"><strong>${esc(c.ad)}</strong><small>${esc(type)}${r.no?' · '+esc(r.no):''}${r.ac?' · '+esc(r.ac):''}${rejected?' · Karşılıksız':''}</small></span><span class="report-detail-value"><b class="n ${r.g==='a'?'credit':''}">${uiTL(alt(r))} TL</b><small>${esc(tr(r.t)||'Tarih yok')}</small></span></a>`;
  }).join('')||'<p class="report-detail-empty">Bu seçimde hareket yok.</p>';
}
function openReportDetail(month,source,kind='all'){
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))return;
  reportDetail={month,source,kind};renderReportDetail(active());
  $('reportDetailTitle').focus({preventScroll:true});
  $('reportDetail').scrollIntoView({block:'start'});
}
function renderHome(act) {
  const son=act.flatMap(c=>c.rows.map(r=>[c,r])),cek=[];
  renderAnnualReport(act);renderReportDetail(act);
  cek.push(...checkEntries(all()).filter(([,r])=>r.dur==='bekliyor'));
  const pending=posEntries(all()).pending;
  renderChecks(cek); renderPos(all()); renderSummary(act,cek,pending); setCalendar(cek,pending);
  renderForecast(cek,pending);renderPlans(act);renderBankHistory(all());renderMonthly(act);renderBankBreakdown(cek,pending);renderRisk(act);
  $('son').innerHTML = son.sort((a, b) => (a[1].sd || '') < (b[1].sd || '') ? 1 : (a[1].sd || '') > (b[1].sd || '') ? -1 : (b[1].i || 0) - (a[1].i || 0)).slice(0, 12).map(([c, r]) =>
    `<div class="row"><span class="n dim">${tr(r.t) || 'Tarih yok'}</span><span><a href="#m-${esc(c.id)}">${esc(c.ad)}</a><br><small class="dim">${esc(r.ac)}</small></span><b class="n ${r.g === 'a' ? 'credit' : 'red'}">${r.g === 'a' ? '− ' : ''}${uiTL(r.tut)}</b></div>`).join('') || '<p class="dim">Henüz hareket yok.</p>';
  renderHomeFeed(cek,pending,son);renderDashboardFlow(cek,pending);
}
/* V13 · Yalnızca ekrana yansıyan, mevcut bekleyen kayıtların görsel özeti. */
let dashboardFlowRange = null, dashboardFlowBins = [];
const dashDateShort = d => validDate(d) ? new Intl.DateTimeFormat('tr-TR',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z')) : '—';
const dashDateLong = d => new Intl.DateTimeFormat('tr-TR',{day:'numeric',month:'long',year:'numeric',weekday:'long',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z'));
const dashIcon = (kind,klass='') => {
  const paths={
    fatura:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8m-8 4h8m-8 4h5"/>',
    is:'<rect x="3" y="7" width="18" height="14" rx="3"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>',
    cek:'<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M6 9h6m-6 6h3l2-3 2 3h5"/>',
    pos:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18M7 15h3m4 0h3"/>',
    nakit:'<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 12h1m10 0h1"/>',
    havale:'<path d="m3 9 9-5 9 5M4 20h16M6 11v6m6-6v6m6-6v6"/>',
    default:'<path d="M3 8h17m-4-4 4 4-4 4M21 16H4m4-4-4 4 4 4"/>'
  };
  return `<span class="dash-feed-icon ${klass}" aria-hidden="true"><svg viewBox="0 0 24 24">${paths[kind]||paths.default}</svg></span>`;
};
function renderDashboardFlow(checks,pending) {
  const now=today(), data=forecast(checks,pending);
  const items=[
    ...checks.map(([c,r])=>({c,kind:'cek',date:checkDate(r),net:r.tut})),
    ...pending.map(([c,r])=>({c,kind:'pos',date:r.posVade,net:posNet(r)}))
  ].filter(x=>validDate(x.date)&&x.net!==null&&gun(now,x.date)>=0&&gun(now,x.date)<=30);
  dashboardFlowBins=Array.from({length:5},(_,i)=>{
    const start=i*7,end=i===4?30:start+6;
    const rows=items.filter(x=>gun(now,x.date)>=start&&gun(now,x.date)<=end).sort((a,b)=>a.date.localeCompare(b.date));
    return {start:posDate(now,start),end:posDate(now,end),rows,pos:rows.filter(r=>r.kind==='pos').reduce((sum,r)=>sum+r.net,0),cek:rows.filter(r=>r.kind==='cek').reduce((sum,r)=>sum+r.net,0)};
  });
  const max=Math.max(0,...dashboardFlowBins.map(b=>b.pos+b.cek)),unit=max>0?Math.pow(10,Math.floor(Math.log10(max))):1,
    axisMax=max>0?Math.ceil(max/unit)*unit:0,axisFmt=new Intl.NumberFormat('tr-TR',{notation:'compact',maximumFractionDigits:1});
  $('dashToday').textContent=dashDateLong(now);$('dashToday').dateTime=now;
  $('dashFlowTotal').textContent=uiTL(data.days30.pos+data.days30.cek)+' TL';
  $('dashFlowLate').textContent=data.late>0?'Geciken: '+uiTL(data.late)+' TL':'';
  $('dashFlowHint').textContent=items.length?'Tarih aralığına dokun · Ayrıntıları gör':(data.unknown?'Bu dönemde tarihli ve tutarı belirli ödeme yok':'Önümüzdeki 30 günde beklenen ödeme yok');
  $('dashFlowBins').closest('.dash-flow-card').classList.toggle('flow-empty',!items.length);
  $('dashFlowAxis').innerHTML=[1,2/3,1/3,0].map(k=>`<span>${privateMode?'':axisFmt.format(axisMax*k/100)}</span>`).join('');
  $('dashFlowBins').innerHTML=dashboardFlowBins.map((b,i)=>{
    const label=dashDateShort(b.start)+' – '+dashDateShort(b.end),amount=b.pos+b.cek;
    const parts=[['pos',b.pos],['cek',b.cek]].filter(([,v])=>v>0);
    const bar=parts.map(([kind,v])=>`<i class="flow-${kind}" style="height:${axisMax?v/axisMax*100:0}%"></i>`).join('');
    const accessible=label+': '+uiTL(amount)+' TL; POS '+uiTL(b.pos)+' TL, çek '+uiTL(b.cek)+' TL';
    return `<button type="button" class="dash-flow-bin" data-flow-range="${i}" aria-pressed="false" title="${esc(accessible)}" aria-label="${esc(accessible)}"><span class="dash-flow-bars" aria-hidden="true">${bar}</span><small>${esc(dashDateShort(b.start))}</small></button>`;
  }).join('');
  if(privateMode)dashboardFlowRange=null;
  renderDashboardFlowSelection();
}
function renderDashboardFlowSelection() {
  const b=dashboardFlowBins[dashboardFlowRange];
  $('dashFlowBins').querySelectorAll('[data-flow-range]').forEach(el=>el.setAttribute('aria-pressed',String(Number(el.dataset.flowRange)===dashboardFlowRange)));
  $('dashFlowDetail').hidden=!b;
  if(!b)return;
  $('dashFlowDetailTitle').textContent=dashDateShort(b.start)+' – '+dashDateShort(b.end)+' · '+uiTL(b.pos+b.cek)+' TL';
  $('dashFlowRows').innerHTML=b.rows.map(x=>`<a href="#m-${esc(x.c.id)}"><span><strong>${esc(x.c.ad)}</strong><small>${x.kind==='pos'?'POS':'Çek'} · ${tr(x.date)}</small></span><b class="n">${uiTL(x.net)} TL</b></a>`).join('')||'<p>Bu tarih aralığında ödeme beklenmiyor.</p>';
}

/* Özet ekranı aynı mevcut kayıtları gösterir; hiçbir kayıt veya bakiye değiştirilmez. */
function renderHomeFeed(checks,pending,recent) {
  const payments=[
    ...checks.map(([c,r])=>({c,kind:'Çek',date:checkDate(r),net:r.tut})),
    ...pending.map(([c,r])=>({c,kind:'POS',date:r.posVade,net:posNet(r)}))
  ].sort((a,b)=>(validDate(a.date)?a.date:'9999').localeCompare(validDate(b.date)?b.date:'9999'));
  $('homeUpcomingRows').innerHTML=payments.slice(0,5).map(({c,kind,date,net})=>{
    const status=dueStatus(date);
    const dated=validDate(date),diff=dated?gun(today(),date):null;
    return `<a class="home-feed-row" href="#m-${esc(c.id)}"><span class="dash-timeline-date ${diff===0?'today':diff!==null&&diff<0?'overdue':''}" aria-hidden="true"><b>${dated?date.slice(8,10):'–'}</b><small>${dated?esc(dashDateShort(date).split(' ').slice(1).join(' ')):'Tarih'}</small></span><span class="home-feed-info"><strong>${esc(c.ad)}</strong><small>${kind} · ${dated?esc(tr(date)):'Tarih belirtilmedi'}</small></span><span class="home-feed-value"><b class="n">${net===null?'Net belirsiz':uiTL(net)+' TL'}</b><span class="due-badge ${status.cls}">${status.text}</span></span></a>`;
  }).join('')||'<p class="home-feed-empty">Bekleyen çek veya POS ödemesi yok.</p>';
  $('homeRecentRows').innerHTML=recent.slice(0,5).map(([c,r])=>{
    const type=r.g==='b'?(r.tur==='fatura'?'Fatura':'İş'):(YON[r.tur]||'Tahsilat');
    const rejected=r.g==='a'&&r.dur==='karsiliksiz',incoming=r.g==='a'&&!rejected;
    return `<a class="home-feed-row" href="#m-${esc(c.id)}">${dashIcon(r.tur,incoming?'credit':'receivable')}<span class="home-feed-info"><strong>${esc(c.ad)}</strong><small title="${esc(r.ac||type)}">${incoming?'Tahsilat · ':''}${esc(type)}${rejected?' · Karşılıksız':r.ac?' · '+esc(r.ac):''}</small></span><span class="home-feed-value"><b class="n ${incoming?'credit':'red'}">${uiTL(r.tut)} TL</b><small>${esc(tr(r.t)||'Tarih yok')}</small></span></a>`;
  }).join('')||'<p class="home-feed-empty">Henüz hareket yok.</p>';
}
/* POS koşulları sadece banka takibini etkiler; cari tahsilat tutarı brüt kalır. */
const POS_DEFAULT = {ad: 'QNB VPOS Online', gun: 40, bps: 0, bank:'QNB'};
const POS_KEY = 'atis-cari-pos-profilleri-v1';
const validDays = n => Number.isInteger(n) && n >= 0 && n <= 3650;
const validBps = n => Number.isInteger(n) && n >= 0 && n <= 10000;
const readDays = s => /^\d+$/.test(String(s).trim()) && validDays(Number(s)) ? Number(s) : null;
const readRate = s => /^\d{1,3}([.,]\d{1,2})?$/.test(String(s).trim()) && validBps(Math.round(Number(String(s).replace(',', '.')) * 100)) ? Math.round(Number(String(s).replace(',', '.')) * 100) : null;
const rateText = bps => validBps(bps) ? new Intl.NumberFormat('tr-TR', {maximumFractionDigits: 2}).format(bps / 100) : '';
const validDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
function posDate(t, days) {
  if (!validDate(t) || !validDays(days)) return '';
  const d = new Date(t + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
const posCut = (tut, bps) => validBps(bps) && Number.isFinite(tut) ? Math.round(tut * bps / 10000) : null;
const posNet = r => posCut(r.tut, r.posBps) === null ? null : r.tut - posCut(r.tut, r.posBps);
const posProfileKey = ad => low(ad).trim();
const defaultBank=ad=>posProfileKey(ad)===posProfileKey(POS_DEFAULT.ad)?'QNB':'';
const posBank=r=>String(r.posBanka??defaultBank(r.posAd)).trim();
const profileBank=p=>String(p?.bank??defaultBank(p?.ad)).trim();
function posProfiles() {
  const map = new Map([[posProfileKey(POS_DEFAULT.ad), POS_DEFAULT]]);
  // Başka cihazda kaydedilmiş POS adlarını işlem anındaki koşullardan tanı.
  // Açıkça kaydedilen yeni profil sürümü, daha eski yerel varsayılandan önceliklidir.
  const known = all().flatMap(c => c.rows).filter(r => r.tur === 'pos' && r.posAd && validDays(r.posBloke) && validBps(r.posBps)).sort((a,b) => (b.i || 0) - (a.i || 0));
  for (const r of known) if (!map.has(posProfileKey(r.posAd))) map.set(posProfileKey(r.posAd), {ad:r.posAd,gun:r.posBloke,bps:r.posBps,bank:posBank(r)});
  for(const r of known){const key=posProfileKey(r.posAd),previous=map.get(key);if(Number.isFinite(r.posProfilTs)&&r.posProfilTs>(previous?.ts||0))map.set(key,{ad:r.posAd,gun:r.posBloke,bps:r.posBps,bank:posBank(r),ts:r.posProfilTs});}
  try {
    const saved = JSON.parse(localStorage.getItem(POS_KEY) || '[]');
    if (Array.isArray(saved)) for (const p of saved) if (typeof p?.ad === 'string' && p.ad.trim() && validDays(p.gun) && validBps(p.bps)) {const key=posProfileKey(p.ad);if((p.ts||0)>=(map.get(key)?.ts||0))map.set(key,p);}
  } catch {}
  return [...map.values()];
}
function savePosProfile(p) {
  let stored = [];
  try { const s = JSON.parse(localStorage.getItem(POS_KEY) || '[]'); if (Array.isArray(s)) stored = s; } catch {}
  const next = stored.filter(x => posProfileKey(x?.ad) !== posProfileKey(p.ad));
  next.push({...p,ts:Date.now()});
  try { localStorage.setItem(POS_KEY, JSON.stringify(next)); return true; } catch { return false; }
}
function refreshPosProfiles() {
  const profiles = posProfiles();
  $('posNames').replaceChildren(...profiles.map(p => { const o = document.createElement('option'); o.value = p.ad; return o; }));
}
function getProfile(ad) { return posProfiles().find(p => posProfileKey(p.ad) === posProfileKey(ad)); }
function showPosSettings() {
  const profiles = posProfiles();
  $('pProfile').replaceChildren(...profiles.map(p => { const o=document.createElement('option'); o.value=p.ad; o.textContent=p.ad; return o; }), Object.assign(document.createElement('option'),{value:'',textContent:'Yeni POS ekle'}));
  const fill = () => { const p = getProfile($('pProfile').value); $('pAd').value = p?.ad || ''; $('pDays').value = p?.gun ?? ''; $('pRate').value = rateText(p?.bps);$('pBank').value=profileBank(p); };
  $('pProfile').value = profiles[0].ad; fill(); $('pProfile').onchange = fill; $('pErr').textContent = ''; $('dPosSettings').showModal();
}
function profileFromForm(ad, days, rate, bank) {
  const p = {ad:ad.trim(), gun:readDays(days), bps:readRate(rate),bank:bank.trim()};
  return p.ad && p.ad.length <= 80 && p.bank.length <= 80 && p.gun !== null && p.bps !== null ? p : null;
}
function updatePosPreview() {
  if (!rec || rec.g !== 'a' || radio('yon') !== 'pos') return;
  const days = readDays($('rPosDays').value), bps = readRate($('rPosRate').value), tut = parseTL($('rTut').value);
  if (rec.posOto) $('rPosVade').value = posDate($('rTar').value, days);
  $('posMode').textContent = rec.posOto ? 'Otomatik · takvim günü' : 'Manuel tarih';
  const cut = posCut(tut, bps);
  $('posEstimate').textContent = cut === null ? 'Net tutar için tutarı ve komisyon oranını gir.' : 'Kesinti: ' + uiTL(cut) + ' TL · Beklenen net: ' + uiTL(tut - cut) + ' TL';
}
function applyPosPreset() {
  if (!rec) return;
  const p = getProfile($('rPosAd').value);
  if (p) { $('rPosAd').value = p.ad; $('rPosDays').value = p.gun; $('rPosRate').value = rateText(p.bps); $('rPosBank').value=profileBank(p); if (!$('rPosVade').value) rec.posOto = true; }
  else { $('rPosDays').value = ''; $('rPosRate').value = ''; $('rPosBank').value=defaultBank($('rPosAd').value); }
  updatePosPreview();
}
function posEntries(cs) {
  const pending=[], unknown=[];
  for (const c of cs) for (const r of c.rows) if (r.g === 'a' && r.tur === 'pos' && r.posDur !== 'yatti') (r.posDur === 'bekliyor' ? pending : unknown).push([c,r]);
  pending.sort((a,b)=>(a[1].posVade || '9999').localeCompare(b[1].posVade || '9999') || (a[1].t || '').localeCompare(b[1].t || ''));
  return {pending, unknown};
}
function posTotals(pending) {
  let net=0, unknown=0, unknownCount=0;
  for (const [,r] of pending) { const n=posNet(r); if (n===null) { unknown+=r.tut; unknownCount++; } else net+=n; }
  return {net, unknown, unknownCount};
}
function dueStatus(v) {
  if (!validDate(v)) return {cls:'undated',text:'Tarih belirtilmedi'};
  const d=gun(today(),v);
  return d<0 ? {cls:'late',text:(-d)+' gün gecikti'} : d===0 ? {cls:'due',text:'Bugün bekleniyor'} : d<=7 ? {cls:'soon',text:d+' gün kaldı'} : {cls:'later',text:d+' gün kaldı'};
}
function renderPos(cs) {
  const {pending,unknown}=posEntries(cs), totals=posTotals(pending);
  $('posS').hidden=false;
  $('posTotal').textContent=uiTL(totals.net)+' TL';
  $('posCount').textContent=pending.length+' bekleyen ödeme · hesaplanan net toplam';
  $('posUnknownNet').hidden=!totals.unknownCount;
  $('posUnknownNet').textContent=totals.unknownCount+' bekleyen kaydın komisyonu bilinmiyor; brüt '+uiTL(totals.unknown)+' TL net toplama dahil değil.';
  const row=([c,r],takip)=>{
    const status=takip?dueStatus(r.posVade):{cls:'undated',text:'Takip belirtilmedi'}, net=posNet(r);
    return `<div class="pos-row" data-pos-status="${status.cls}"><div class="pos-who"><a href="#m-${esc(c.id)}">${esc(c.ad)}</a><small class="dim">${esc(r.posAd || 'POS adı belirtilmedi')}${posBank(r)?' · '+esc(posBank(r)):''}${c.arsiv?' · Arşiv':''}</small></div><div class="pos-cell pos-transaction"><small class="dim">İşlem tarihi</small><span class="n">${esc(tr(r.t)||'—')}</span></div><div class="pos-cell pos-net"><small class="dim">Beklenen net</small><b class="n">${net===null?'—':uiTL(net)+' TL'}</b><small class="dim">${net===null?'Brüt '+uiTL(r.tut)+' TL':'Brüt '+uiTL(r.tut)+' TL · %'+rateText(r.posBps)}</small></div><div class="pos-cell pos-due"><small class="dim">Hesaba geçiş</small><span class="n">${esc(tr(r.posVade)||'—')}</span><span class="due-badge ${status.cls}">${status.text}</span></div><div class="pos-actions"><button data-pos-edit="${esc(c.id)}/${esc(r.rid)}">${takip?'Düzenle':'Takibi ayarla'}</button>${takip?`<button class="pos-paid" data-pos-paid="${esc(c.id)}/${esc(r.rid)}">Hesaba yattı</button>`:''}</div></div>`;
  };
  $('posList').innerHTML=pending.map(x=>row(x,true)).join('')||'<p class="dim pos-empty">Bekleyen POS ödemesi yok.</p>';
  $('posUnknown').hidden=!unknown.length;
  $('posUnknownCount').textContent='Takibi ayarlanmamış eski POS kayıtları ('+unknown.length+')';
  $('posUnknownList').innerHTML=unknown.sort((a,b)=>(b[1].sd||'').localeCompare(a[1].sd||'')).map(x=>row(x,false)).join('');
}

/* Banka takibi: bu alanlar cari bakiye hesabından bağımsızdır. */
const checkBank = r => (r.cekTahsilBanka || '').trim();
const checkDestination = r => [r.cekHesapBanka,r.cekHesap].filter(Boolean).join(' · ');
const checkDate = r => validDate(r.cekYatis) ? r.cekYatis : validDate(r.vade) ? r.vade : '';
const checkStage = r => r.cekTeslim === 'bankada' ? 'Bankaya verildi' : r.cekTeslim === 'portfoy' ? 'Portföyde' : 'Teslim durumu belirtilmedi';
const checkEntries = cs => cs.flatMap(c=>c.rows.filter(r=>r.g==='a'&&r.tur==='cek').map(r=>[c,r]));
let pendingChecks = [];
function renderChecks(items) {
  pendingChecks=items.slice().sort((a,b)=>(checkDate(a[1])||'9999').localeCompare(checkDate(b[1])||'9999'));
  const banks=[...new Set(items.map(([,r])=>checkBank(r)).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'tr'));
  const sel=$('cekBankFilter'), before=sel.value;
  sel.replaceChildren(Object.assign(document.createElement('option'),{value:'',textContent:'Tüm bankalar'}),...banks.map(b=>Object.assign(document.createElement('option'),{value:b,textContent:b})),Object.assign(document.createElement('option'),{value:'__unknown',textContent:'Bankası belirtilmemiş'}));
  if([...sel.options].some(x=>x.value===before))sel.value=before;
  $('cekS').hidden=false;
  $('cekTotal').textContent=uiTL(items.reduce((s,[,r])=>s+r.tut,0))+' TL';
  $('cekCount').textContent=items.length+' bekleyen çek';
  renderFilteredChecks();
  const unknown=checkEntries(all()).filter(([,r])=>!r.dur);
  $('checkUnknown').hidden=!unknown.length;
  $('checkUnknownCount').textContent='Durumu belirtilmemiş eski çekler ('+unknown.length+')';
  $('checkUnknownList').innerHTML=unknown.map(([c,r])=>`<div class="plan-row"><div><a href="#m-${esc(c.id)}">${esc(c.ad)}</a><small>Vade: ${esc(tr(r.vade)||'—')} · ${esc(checkBank(r)||'Banka belirtilmedi')}</small></div><b class="n">${uiTL(r.tut)} TL</b><button type="button" data-cek-edit="${esc(c.id)}/${esc(r.rid)}">Takibi ayarla</button></div>`).join('');
}
function renderFilteredChecks() {
  const f=$('cekBankFilter').value;
  const selected=pendingChecks.filter(([,r])=>!f||(f==='__unknown'?!checkBank(r):checkBank(r)===f));
  $('cekFilteredTotal').textContent=f?selected.length+' çek · '+uiTL(selected.reduce((s,[,r])=>s+r.tut,0))+' TL':'';
  $('cek').innerHTML=selected.map(([c,r])=>{
    const status=dueStatus(checkDate(r)), id=esc(c.id)+'/'+esc(r.rid);
    const bank=checkBank(r);
    return `<div class="row check-row"><div class="check-who"><a href="#m-${esc(c.id)}">${esc(c.ad)}</a><small>${esc(checkStage(r))}${c.arsiv?' · Arşiv':''}</small>${r.cekNo?`<small>Çek no: ${esc(r.cekNo)}</small>`:''}</div><div class="check-bank"><small>Çekin bankası</small><span>${esc(r.cekBanka||'Belirtilmedi')}</span><small>Tahsilata verilen banka</small><span>${esc(bank||'Belirtilmedi')}</span><small>Yatacağı banka / hesap</small><span>${esc(checkDestination(r)||'Belirtilmedi')}</span>${r.cekTeslimT?`<small>Teslim: ${esc(tr(r.cekTeslimT))}</small>`:''}</div><div class="check-date"><small>Çek vadesi</small><span class="n">${esc(tr(r.vade)||'—')}</span><small>${validDate(r.cekYatis)?'Beklenen yatış':'Yatış tahmini (vade)'}</small><span class="n">${esc(tr(checkDate(r))||'—')}</span><span class="due-badge ${status.cls}">${status.text}</span></div><div class="check-amount"><small>Çek tutarı</small><b class="n">${uiTL(r.tut)} TL</b></div><div class="check-actions"><button type="button" data-cek-edit="${id}">Düzenle</button><button type="button" class="pos-paid" data-tah="${id}">Tahsil edildi</button></div></div>`;
  }).join('')||'<p class="dim pos-empty">Bekleyen çek yok.</p>';
}
function renderBankHistory(cs) {
  const pos=cs.flatMap(c=>c.rows.filter(r=>r.g==='a'&&r.tur==='pos'&&r.posDur==='yatti').map(r=>[c,r]));
  const checks=checkEntries(cs).filter(([,r])=>r.dur==='tahsil');
  const q=$('bankHistoryQuery').value.trim(), kind=$('bankHistoryKind').value;
  const items=[...pos.map(([c,r])=>({c,r,kind:'pos',date:r.posPaidOn,bank:[r.posAd,posBank(r)].filter(Boolean).join(' · '),net:posNet(r)})),...checks.map(([c,r])=>({c,r,kind:'cek',date:r.cekPaidOn,bank:[checkBank(r),checkDestination(r)].filter(Boolean).join(' → '),net:r.tut}))];
  const visible=items.filter(x=>(!kind||x.kind===kind)&&(!q||low([x.c.ad,x.bank,x.r.ac,x.r.cekNo].filter(Boolean).join(' ')).includes(low(q)))).sort((a,b)=>(b.date||'').localeCompare(a.date||'')||(b.r.t||'').localeCompare(a.r.t||''));
  $('bankHistoryCount').textContent=items.length+' banka tahsilatı';
  $('bankHistoryList').innerHTML=visible.map(x=>`<div class="bank-history-row"><span class="cal-type ${x.kind}">${x.kind==='cek'?'Çek':'POS'}</span><div><a href="#m-${esc(x.c.id)}">${esc(x.c.ad)}</a><small>${esc(x.bank||'Banka belirtilmedi')}${x.c.arsiv?' · Arşiv':''}</small></div><div><small>Fiilî yatış</small><span>${esc(tr(x.date)||'Tarih bilinmiyor')}</span></div><b class="n">${x.net===null?'Net belirsiz':uiTL(x.net)+' TL'}</b></div>`).join('')||'<p class="dim pos-empty">Bu filtrede tamamlanan banka tahsilatı yok.</p>';
}
function forecast(checks,pending) {
  const items=[...checks.map(([,r])=>({kind:'cek',date:checkDate(r),net:r.tut,fallback:!validDate(r.cekYatis)})),...pending.map(([,r])=>({kind:'pos',date:r.posVade,net:posNet(r)}))];
  const range=n=>items.reduce((out,x)=>{const d=validDate(x.date)?gun(today(),x.date):null;if(d!==null&&d>=0&&d<=n&&x.net!==null)out[x.kind]+=x.net;return out;},{cek:0,pos:0});
  return {days7:range(7),days30:range(30),late:items.filter(x=>validDate(x.date)&&x.date<today()&&x.net!==null).reduce((s,x)=>s+x.net,0),unknown:items.filter(x=>!validDate(x.date)||x.net===null).length,fallback:items.filter(x=>x.fallback&&validDate(x.date)).length};
}
function renderForecast(checks,pending) {
  const f=forecast(checks,pending);
  for(const n of [7,30]){const x=f['days'+n], total=x.cek+x.pos;$('cash'+n).textContent=uiTL(total)+' TL';$('cashPos'+n).textContent='POS '+uiTL(x.pos)+' TL';$('cashCheck'+n).textContent='Çek '+uiTL(x.cek)+' TL';$('cashBar'+n).style.setProperty('--pos-share',total>0?Math.max(0,Math.min(100,x.pos/total*100))+'%':'0%');$('cashBar'+n).style.opacity=total>0?'1':'.25';}
  $('cashLate').textContent=uiTL(f.late)+' TL';
  $('cashNote').textContent=[f.fallback?f.fallback+' çekte yatış tarihi yerine vade kullanıldı.':'',f.unknown?f.unknown+' tarih/neti belirsiz ödeme hesaplamaya alınmadı.':'','Bugün dahil; gecikenler ayrı gösterilir. Müşteri ödeme sözleri dahil değildir.'].filter(Boolean).join(' ');
}
const paymentPlan = c => c.K>0 && (validDate(c.odemeVade)||validDate(c.hatirlatma));
function renderPlans(act) {
  const plans=act.filter(paymentPlan).sort((a,b)=>(a.hatirlatma||a.odemeVade||'9999').localeCompare(b.hatirlatma||b.odemeVade||'9999'));
  $('planCount').textContent=plans.length+' müşteri';
  $('planList').innerHTML=plans.map(c=>{const stat=dueStatus(c.hatirlatma||c.odemeVade);return `<div class="plan-row"><div><a href="#m-${esc(c.id)}">${esc(c.ad)}</a><small>Vade: ${esc(tr(c.odemeVade)||'—')} · Hatırlatma: ${esc(tr(c.hatirlatma)||'—')}</small><span class="due-badge ${stat.cls}">${stat.text}</span></div><b class="n red">${uiTL(c.K)} TL</b><button type="button" data-plan-wa="${esc(c.id)}">Hatırlat</button></div>`;}).join('')||'<p class="dim pos-empty">Planlanmış açık müşteri ödemesi yok.</p>';
}
function monthOffset(s,n) {const [y,m]=s.split('-').map(Number);return new Date(Date.UTC(y,m-1+n,1)).toISOString().slice(0,7);}
function renderMonthly(act) {
  const m=/^\d{4}-\d{2}$/.test($('reportMonth').value)?$('reportMonth').value:today().slice(0,7), prev=monthOffset(m,-1), sums=key=>act.flatMap(c=>c.rows).filter(r=>(r.t||'').startsWith(key)).reduce((x,r)=>{x[r.g==='b'?'b':'a']+=alt(r);return x;},{a:0,b:0});
  const cur=sums(m), old=sums(prev);$('monthCurrent').textContent=new Intl.DateTimeFormat('tr-TR',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(m+'-01T00:00:00Z'));$('monthPrevious').textContent=new Intl.DateTimeFormat('tr-TR',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(prev+'-01T00:00:00Z'));
  for(const [key,name] of [['b','Work'],['a','Paid']]){$('month'+name).textContent=uiTL(cur[key])+' TL';$('prev'+name).textContent=uiTL(old[key])+' TL';const difference=cur[key]-old[key];$('diff'+name).textContent=(difference>0?'+':'')+uiTL(difference)+' TL';const type=key==='b'?'Yapılan iş':'Cari tahsilat';$('month'+name).closest('button').setAttribute('aria-label',reportMonthLabel(m)+' '+type+' '+uiTL(cur[key])+' TL; ayrıntıları göster');$('prev'+name).closest('button').setAttribute('aria-label',reportMonthLabel(prev)+' '+type+' '+uiTL(old[key])+' TL; ayrıntıları göster');}
}

/* V6 — görsel gizlilik, hızlı işlem ve raporlama. Tüm tutarlar hesapta kuruş olarak kalır. */
const DEST_UNKNOWN='Hedef banka belirtilmedi';
function bankBreakdown(checks,pending) {
  const groups=new Map();
  const group=name=>{name=String(name||'').trim();const key=name?'bank:'+low(name):'unknown';if(!groups.has(key))groups.set(key,{name:name||DEST_UNKNOWN,cek:0,pos:0,unknownGross:0,unknownCount:0,count:0});return groups.get(key);};
  for(const [,r] of checks){const g=group(r.cekHesapBanka);g.cek+=r.tut;g.count++;}
  for(const [,r] of pending){const g=group(posBank(r)),net=posNet(r);if(net===null){g.unknownGross+=r.tut;g.unknownCount++;}else g.pos+=net;g.count++;}
  return [...groups.values()].sort((a,b)=>b.cek+b.pos-a.cek-a.pos||a.name.localeCompare(b.name,'tr'));
}
function renderBankBreakdown(checks,pending) {
  const groups=bankBreakdown(checks,pending),total=groups.reduce((s,g)=>s+g.cek+g.pos,0),unknown=groups.reduce((s,g)=>s+g.unknownCount,0);
  $('bankBreakTotal').textContent=uiTL(total)+' TL';
  $('bankBreakNote').textContent='Çek tutarı + POS neti. Hedef bankası bilinmeyenler ayrı gösterilir.'+(unknown?' '+unknown+' POS kaydının neti bilinmediğinden toplam dışında.':'');
  $('bankBreakRows').innerHTML=groups.map(g=>`<div class="bank-break-row"><span class="bank-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m3 9 9-5 9 5M4 10h16M6 12v6m6-6v6m6-6v6M3 20h18"/></svg></span><div class="bank-break-info"><strong>${esc(g.name)}</strong><small>POS ${uiTL(g.pos)} TL · Çek ${uiTL(g.cek)} TL</small>${g.unknownCount?`<small>${g.unknownCount} neti belirsiz POS · Brüt ${uiTL(g.unknownGross)} TL</small>`:''}</div><b class="n">${uiTL(g.pos+g.cek)} TL</b></div>`).join('')||'<p class="dim pos-empty">Bekleyen banka ödemesi yok.</p>';
}
function riskInfo(c) {
  if(!(c.K>0))return [];
  const oldest=c.acik.reduce((n,r)=>Math.max(n,ageOf(r)??0),0),last=lastPaid(c),flags=[];
  if(oldest>60)flags.push(oldest+' günlük açık kayıt');
  if(last&&gun(last,today())>30)flags.push('Son tahsilat '+gun(last,today())+' gün önce');
  else if(!last&&oldest>30)flags.push('Cari tahsilat tarihi yok');
  if(validDate(c.odemeVade)&&c.odemeVade<today())flags.push('Ödeme vadesi geçti');
  return flags;
}
function renderRisk(cs) {
  const rows=cs.map(c=>({c,flags:riskInfo(c)})).filter(x=>x.flags.length).sort((a,b)=>b.c.K-a.c.K||a.c.ad.localeCompare(b.c.ad,'tr'));
  $('riskCount').textContent=rows.length+' müşteri';
  $('riskTotal').textContent=uiTL(rows.reduce((s,x)=>s+x.c.K,0))+' TL';
  $('riskRows').innerHTML=rows.map(({c,flags})=>`<div class="risk-row"><div><a href="#m-${esc(c.id)}">${esc(c.ad)}</a><small>${esc(flags.join(' · '))}</small></div><b class="n red">${uiTL(c.K)} TL</b><button type="button" data-plan-wa="${esc(c.id)}">Hatırlat</button></div>`).join('')||'<p class="dim pos-empty">Belirtilen ölçütlerde açık bakiyeli müşteri yok.</p>';
}
function renderQuick() {
  const q=low($('quickQuery').value.trim()), list=active().filter(c=>low(c.ad).includes(q)).sort((a,b)=>b.K-a.K||a.ad.localeCompare(b.ad,'tr'));
  $('quickRows').innerHTML=list.map(c=>`<button type="button" data-quick-c="${esc(c.id)}"><strong>${esc(c.ad)}</strong><span class="n ${c.K>0?'red':c.K<0?'credit':'dim'}">${uiTL(c.K)} TL</span><small>${esc(acikMetin(c))}</small></button>`).join('')||'<p class="dim pos-empty">Müşteri bulunamadı.</p>';
}
function openQuick() {if(!loaded)return toast('Müşteri kayıtları henüz yüklenmedi.');$('quickQuery').value='';renderQuick();$('dQuick').showModal();$('quickQuery').focus();}
function deletedEntries() {
  return all().flatMap(c=>Object.entries(c.silinenler||{}).filter(([rid,e])=>e&&e.r&&c.k?.[rid]===null&&typeof e.ts==='number'&&Number.isFinite(e.ts)).map(([rid,e])=>({c,rid,e}))).sort((a,b)=>b.e.ts-a.e.ts);
}
function renderTrash() {
  const rows=deletedEntries();
  $('trashCount').textContent=rows.length+' kayıt';
  $('trashRows').innerHTML=rows.map(({c,rid,e})=>`<div class="trash-row"><div><strong>${esc(c.ad)}</strong><small>${esc(e.r.ac||'Kayıt')} · ${esc(tr(e.r.t)||'Tarih yok')}</small><small>Silinme: ${esc(tr(iso(new Date(e.ts))))}${c.arsiv?' · Arşiv':''}</small></div><b class="n ${e.r.g==='b'?'red':'credit'}">${uiTL(e.r.tut)} TL</b><div class="trash-actions"><button type="button" data-trash-restore="${esc(c.id)}/${esc(rid)}">Geri al</button><button type="button" class="trash-danger" data-trash-purge="${esc(c.id)}/${esc(rid)}">Kalıcı sil</button></div></div>`).join('')||'<p class="dim pos-empty">Geri alınabilir silinmiş kayıt yok.</p>';
}
// Aynı kaydı (aynı kimlik) geri getir; yeni tahsilat ya da fatura kimliği oluşturma.
const trashBusy=new Set();
async function restoreDeleted(cid,rid,purge=false) {
  const key=cid+'/'+rid;if(trashBusy.has(key))return false;
  const c=C.get(cid),e=c?.silinenler?.[rid];
  if(!e?.r||c?.k?.[rid]!==null){toast('Kayıt artık silinenler listesinde değil.');return false;}
  trashBusy.add(key);
  try {
    await write(cid,d=>{
      const current=C.get(cid);
      if(!current||current.k?.[rid]!==null||current.silinenler?.[rid]?.ts!==e.ts)throw {code:'changed'};
      return d.update(purge?{silinenler:{[rid]:null}}:{k:{[rid]:e.r},silinenler:{[rid]:null}});
    });
    toast(purge?'Silinen kayıt kalıcı kaldırıldı':'Kayıt geri yüklendi');return true;
  }catch(err){toast(err?.code==='changed'?'Kayıt başka bir işlemde değişti; yeniden kontrol et.':hata(err));return false;}
  finally{trashBusy.delete(key);}
}

/* Ana ekran rakamları mevcut cari hesaplardan okunur; yazma işlemi yapılmaz. */
const ageOf = r => validDate(r.t) ? gun(r.t,today()) : null;
function customerMatches(c, filter) {
  if (filter==='risk') return riskInfo(c).length>0;
  if (filter==='debt') return c.K>0;
  if (filter==='zero') return c.K===0;
  if (filter==='credit') return c.K<0;
  if (/^age\d+$/.test(filter)) return c.acik.some(r=>ageOf(r)!==null && ageOf(r)>Number(filter.slice(3)));
  return true;
}
function renderSummary(act, checks, pending) {
  const p=posTotals(pending);
  $('dashReceivable').textContent=uiTL(act.reduce((s,c)=>s+Math.max(c.K,0),0))+' TL';
  $('dashChecks').textContent=uiTL(checks.reduce((s,[,r])=>s+r.tut,0))+' TL';
  $('dashPos').textContent=uiTL(p.net)+' TL';
  $('dashPosNote').textContent=p.unknownCount?p.unknownCount+' neti belirsiz kayıt':pending.length+' bekleyen ödeme · Net tutar';
  $('dashReceivableMeta').textContent=act.filter(c=>c.K>0).length+' müşteride açık bakiye';
  $('dashCheckMeta').textContent=checks.length+' bekleyen çek';
  const receivables=act.filter(c=>c.K>0).sort((a,b)=>b.K-a.K||a.ad.localeCompare(b.ad,'tr'));
  $('receivableCount').textContent=receivables.length+' müşteri';
  $('receivableDetailTotal').textContent=$('dashReceivable').textContent;
  $('receivableRows').innerHTML=receivables.map(c=>`<div class="receivable-row"><a href="#m-${esc(c.id)}">${esc(c.ad)}</a><b class="n red">${uiTL(c.K)} TL</b></div>`).join('')||'<p class="dim">Açık müşteri bakiyesi yok.</p>';
  for (const d of [30,60,90]) {
    const rows=act.flatMap(c=>c.acik.filter(r=>ageOf(r)!==null&&ageOf(r)>d));
    $('age'+d).textContent=uiTL(rows.reduce((s,r)=>s+r.acik,0))+' TL';
    $('ageN'+d).textContent=rows.length+' açık kayıt';
  }
}
let calMonth=today().slice(0,7), calDay='', calItems=[];
function calendarMonth(delta) {
  const [y,m]=calMonth.split('-').map(Number), d=new Date(Date.UTC(y,m-1+delta,1));
  calMonth=d.toISOString().slice(0,7);calDay='';renderCalendar();
}
function renderCalendar() {
  const [y,m]=calMonth.split('-').map(Number), first=new Date(Date.UTC(y,m-1,1)), count=new Date(Date.UTC(y,m,0)).getUTCDate(), blanks=(first.getUTCDay()+6)%7;
  $('calTitle').textContent=new Intl.DateTimeFormat('tr-TR',{month:'long',year:'numeric',timeZone:'UTC'}).format(first);
  const match=calItems.filter(x=>validDate(x.date)&&x.date.startsWith(calMonth)), byDate=new Map();
  for(const x of match){if(!byDate.has(x.date))byDate.set(x.date,[]);byDate.get(x.date).push(x);}
  let html='<span></span>'.repeat(blanks);
  for(let i=1;i<=count;i++){const date=calMonth+'-'+p2(i), items=byDate.get(date)||[], cek=items.some(x=>x.kind==='cek'),pos=items.some(x=>x.kind==='pos'),plan=items.some(x=>x.kind==='plan');
    html+=`<button type="button" class="cal-day${date===today()?' cal-today':''}" data-cal-day="${date}" aria-pressed="${calDay===date}" aria-label="${tr(date)}, ${items.length} ödeme"><span>${i}</span><span class="cal-dots">${cek?'<i class="check-dot"></i>':''}${pos?'<i class="pos-dot"></i>':''}${plan?'<i class="plan-dot"></i>':''}</span></button>`;
  }
  $('calGrid').innerHTML=html;
  const rows=(calDay?match.filter(x=>x.date===calDay):match).sort((a,b)=>a.date.localeCompare(b.date));
  $('calSelection').textContent=(calDay?tr(calDay):'Seçili ay')+' · '+rows.length+' ödeme';
  $('calRows').innerHTML=rows.map(x=>`<div class="cal-payment"><span class="cal-type ${x.kind}">${x.kind==='cek'?'Çek':x.kind==='pos'?'POS':'Hatırlat'}</span><div><a href="#m-${esc(x.c.id)}">${esc(x.c.ad)}</a><small class="dim">${tr(x.date)}${x.kind==='cek'&&!validDate(x.r.cekYatis)?' · Vade tahmini':''}</small></div><span class="n">${x.kind==='plan'?'Müşteri planı':x.net===null?'Net belirsiz':uiTL(x.net)+' TL'}</span></div>`).join('')||'<p class="dim cal-empty">Bu tarihte bekleyen ödeme yok.</p>';
}
function setCalendar(checks,pending) {
  calItems=[...checks.map(([c,r])=>({c,r,kind:'cek',date:checkDate(r),net:r.tut})),...pending.map(([c,r])=>({c,r,kind:'pos',date:r.posVade,net:posNet(r)})),...active().filter(paymentPlan).map(c=>({c,kind:'plan',date:c.hatirlatma||c.odemeVade,net:null}))];
  $('calUndated').textContent=calItems.filter(x=>!validDate(x.date)).length ? calItems.filter(x=>!validDate(x.date)).length+' bekleyen ödemenin tarihi henüz belirtilmedi.' : '';
  renderCalendar();
}

function sub(r) {
  const s = [];
  if (r.g === 'b' && r.tur === 'is') s.push('Faturasız iş');
  if (r.g === 'a' && r.tur) s.push(YON[r.tur] + (r.tur === 'cek' ? (r.vade ? ', vade ' + tr(r.vade) : '') + (r.dur ? ', ' + DUR[r.dur] : '') : ''));
  if (r.g==='a'&&r.tur==='cek'&&(r.cekBanka||r.cekNo||r.cekTahsilBanka||r.cekTeslim||r.cekYatis||r.cekPaidOn)) s.push([r.cekNo?'Çek no: '+r.cekNo:'',r.cekBanka?'Çekin bankası: '+r.cekBanka:'',r.cekTahsilBanka?'Tahsil bankası: '+r.cekTahsilBanka:'',checkDestination(r)?'Hedef: '+checkDestination(r):'',checkStage(r),r.cekYatis?'Beklenen yatış: '+tr(r.cekYatis):'',r.cekPaidOn?'Fiilî yatış: '+tr(r.cekPaidOn):''].filter(Boolean).join(' · '));
  if (r.g === 'a' && r.tur === 'pos') s.push([r.posAd,posBank(r)?'Banka: '+posBank(r):'', r.posVade ? 'Yatış: ' + tr(r.posVade) : '', POS_DUR[r.posDur] || 'POS takibi belirtilmedi',r.posPaidOn?'Fiilî yatış: '+tr(r.posPaidOn):'', posNet(r)===null ? '' : 'Net: '+uiTL(posNet(r))+' TL'].filter(Boolean).join(' · '));
  if (r.not) s.push('Not: ' + r.not);
  return s.map(x => `<small class="dim">${esc(x)}</small>`).join('') + (r.acik > 0 ? `<span class="tag n">${r.acik < r.tut ? 'Kalan ' + uiTL(r.acik) : 'Ödenmedi'}</span>` : '');
}
function renderCust(c) {
  $('cAd').textContent = c.ad;
  $('cInfo').textContent = [acikMetin(c),lastPaid(c)?'Son cari tahsilat: '+tr(lastPaid(c)):'',c.odemeVade?'Ödeme vadesi: '+tr(c.odemeVade):'',c.hatirlatma?'Hatırlatma: '+tr(c.hatirlatma):'', c.tel, c.not].filter(Boolean).join(' · ');
  $('sB').textContent = uiTL(c.B); $('sA').textContent = uiTL(c.A); $('sK').textContent = uiTL(c.K); $('sK').classList.toggle('red', c.K > 0);
  for (const [id, v] of [['sB', c.B], ['sA', c.A], ['sK', c.K]]) $(id).classList.toggle('zero', v === 0);
  if (shown !== c.id) { $('moveFilter').value = 'all'; $('moveQuery').value=''; }
  const filter = $('moveFilter').value, q=low($('moveQuery').value.trim()), rows = c.rows.filter(r=>(filter==='all'||(filter==='other'?r.g==='a'&&!r.tur:r.tur===filter))&&(!q||low([r.no,r.ac,r.cekNo,r.not].filter(Boolean).join(' ')).includes(q)));
  $('moveCount').textContent = rows.length + ' / ' + c.rows.length + ' kayıt';
  $('waReminder').hidden = !(c.K > 0);
  const box = $('led'), keep = box.scrollTop, end = box.scrollHeight - keep - box.clientHeight < 40;
  box.innerHTML = rows.length ? `<table><thead><tr><th>Tarih</th><th>Fatura no</th><th>Açıklama</th><th class="m">Borç</th><th class="m">Alınan</th><th class="m">Bakiye</th></tr></thead><tbody>` + rows.map(r =>
    `<tr data-r="${esc(r.rid)}" tabindex="0"><td class="d n">${tr(r.t) || 'Tarih yok'}</td><td class="f">${esc(r.no)}</td><td class="a">${esc(r.ac)}${sub(r)}</td><td class="m n ${r.tut === 0 ? 'zero' : 'red'}">${r.g === 'b' ? uiTL(r.tut) : ''}</td><td class="m al n ${r.tut === 0 ? 'zero' : 'credit'}">${r.g === 'a' ? uiTL(r.tut) : ''}</td><td class="m b n ${r.bak > 0 ? 'red' : r.bak === 0 ? 'zero' : ''}">${uiTL(r.bak)}</td></tr>`).join('') + '</tbody></table>'
    : (filter !== 'all'||q) ? '<p class="empty dim">Bu türde hesap hareketi yok.</p>' : '<p class="empty dim">Bu müşteride kayıt yok. Yaptığın işi veya aldığın parayı yukarıdan ekle.</p>';
  box.scrollTop = shown !== c.id || end ? box.scrollHeight : keep;
  shown = c.id;
}
const homePanels=new Set(['overview','alacak','cek','pos','takvim','banka','rapor','hareket','faturalar']);
const homePanelFromHash=()=>{const p=location.hash.slice(7);return location.hash.startsWith('#genel-')&&homePanels.has(p)?p:'overview';};
function openHomePanel(panel){
  if(!homePanels.has(panel))return;
  const h=panel==='overview'?'#genel':'#genel-'+panel;
  if(location.hash===h){route();$('home').scrollTop=0;$('home').scrollIntoView({block:'start'});}
  else location.hash=h;
}
function route() {
  const h = location.hash;
  $('home').dataset.homeView=homePanelFromHash();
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
const CHECK_FIELDS={rCekNo:'cekNo',rCekBanka:'cekBanka',rCekTeslim:'cekTeslim',rCekTahsilBanka:'cekTahsilBanka',rCekHesap:'cekHesap',rCekHesapBanka:'cekHesapBanka',rCekTeslimT:'cekTeslimT',rCekYatis:'cekYatis',rCekPaidOn:'cekPaidOn'};
const checkForm=()=>Object.fromEntries(Object.entries(CHECK_FIELDS).map(([id,k])=>[k,$(id).value.trim()]));
function openRec(cid, g, rid, vals) {
  const o = rid && C.get(cid)?.rows.find(r => r.rid === rid);
  rec = {cid, g, rid: rid || newId(), old: o || null, yeni: !o};
  const v = vals || (o ? {tut: tl(o.tut), t: o.t, no: o.no, ac: o.ac, not: o.not, vade: o.vade, dur: o.dur, tur: o.tur, posVade: o.posVade, posDur: o.posDur, posAd: o.posAd, posBloke: o.posBloke, posBps: o.posBps, posOto: o.posOto, posPaidOn:o.posPaidOn,posBanka:o.posBanka,...Object.fromEntries(Object.values(CHECK_FIELDS).map(k=>[k,o[k]]))}
    : {tut: '', t: today(), tur: g === 'b' ? 'fatura' : 'nakit', ac: '', dur: 'bekliyor', posDur: 'bekliyor'});
  $('rT').textContent = (o ? 'Kaydı düzenle' : g === 'b' ? 'Yeni iş / fatura' : 'Para alındı') + ': ' + (C.get(cid)?.ad || '');
  $('rTut').value = v.tut; $('rTar').value = v.t || ''; $('rNo').value = v.no || ''; $('rAc').value = v.ac || ''; $('rNot').value = v.not || '';
  $('rVade').value = v.vade || ''; $('rDur').value = v.dur || '';
  $('rPosVade').value = v.posVade || ''; $('rPosDur').value = v.posDur || ''; $('rPosPaidOn').value=v.posPaidOn||'';
  for(const [id,k] of Object.entries(CHECK_FIELDS))$(id).value=v[k]||'';
  refreshPosProfiles();
  const preset = getProfile(POS_DEFAULT.ad) || POS_DEFAULT;
  const fresh = !o && !vals || (o && o.tur !== 'pos' && !vals);
  if (fresh) $('rPosDur').value = 'bekliyor';
  $('rPosAd').value = fresh ? preset.ad : v.posAd || '';
  $('rPosBank').value=fresh?profileBank(preset):posBank(v);
  $('rPosDays').value = fresh ? preset.gun : validDays(v.posBloke) ? v.posBloke : '';
  $('rPosRate').value = fresh ? rateText(preset.bps) : rateText(v.posBps);
  rec.posOto = fresh || v.posOto === true;
  setRadio(g === 'b' ? 'tur' : 'yon', v.tur); $('rErr').textContent = ''; $('rSil').hidden = !o;
  recUI(); $('dRec').showModal(); if (!o) $('rTut').focus();
}
function recUI() {
  const b = rec.g === 'b', cek = !b && radio('yon') === 'cek', fat = b && radio('tur') === 'fatura';
  $('segB').hidden = !b; $('segA').hidden = b; $('lNo').hidden = !fat; $('lVade').hidden = $('lDur').hidden = !cek; $('kdv').hidden = !b;
  const pos = !b && radio('yon') === 'pos';
  $('lPosVade').hidden = $('lPosDur').hidden = $('posHelp').hidden = $('posTerms').hidden = $('posModeRow').hidden = !pos;
  $('checkTerms').hidden=!cek;
  $('lCekPaidOn').hidden=!cek||$('rDur').value!=='tahsil';
  $('lPosPaidOn').hidden=!pos||$('rPosDur').value!=='yatti';
  if (pos) updatePosPreview();
  $('rAc').placeholder = b ? (fat ? 'Kesilen Fatura' : 'Yapılan iş') : cek ? 'Alınan Çek' : radio('yon') === 'takas' ? 'Alınan mal' : 'Yapılan Tahsilat';
}
$('fRec').addEventListener('change', recUI);
$('rPosAd').addEventListener('change', applyPosPreset);
for (const id of ['rPosDays','rPosRate','rTar','rTut']) $(id).addEventListener('input', updatePosPreview);
$('rPosVade').addEventListener('input', () => { if (rec) rec.posOto=false; updatePosPreview(); });
$('rPosAuto').onclick = () => { if (rec) rec.posOto=true; updatePosPreview(); };
$('rPosSavePreset').onclick = () => { const p=profileFromForm($('rPosAd').value,$('rPosDays').value,$('rPosRate').value,$('rPosBank').value); if (!p) return $('rErr').textContent='POS adı, 0–3650 gün ve %0–100 komisyon gir.'; if (!savePosProfile(p)) return $('rErr').textContent='Bu cihazda varsayılan kaydedilemedi.'; refreshPosProfiles(); rec.presetExplicit=true; $('rErr').textContent=''; $('posEstimate').textContent += ' · Varsayılan kaydedildi.'; };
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
  if(cek&&!b) {
    const x=checkForm();
    if(x.cekTeslim==='bankada'&&!x.cekTahsilBanka) return $('rErr').textContent='Teslim ettiğin bankayı yaz.';
    if([x.cekTeslimT,x.cekYatis,x.cekPaidOn].some(d=>d&&!validDate(d)))return $('rErr').textContent='Çek takip tarihlerini kontrol et.';
    if(x.cekPaidOn&&x.cekPaidOn>today())return $('rErr').textContent='Fiilî yatış tarihi gelecekte olamaz.';
    if(r.dur==='tahsil')x.cekPaidOn=x.cekPaidOn||(o?.dur==='tahsil'?'':today());else x.cekPaidOn='';
    Object.assign(r,x);
  }else if(o?.tur==='cek')Object.assign(r,Object.fromEntries(Object.values(CHECK_FIELDS).map(k=>[k,''])));
  if (tur === 'pos' && !b) {
    const ad=$('rPosAd').value.trim(),bank=$('rPosBank').value.trim(), days=readDays($('rPosDays').value), bps=readRate($('rPosRate').value), fresh=!o || o.tur!=='pos';
    if (ad.length>80 || bank.length>80 || ($('rPosDays').value!==''&&days===null) || ($('rPosRate').value!==''&&bps===null) || (fresh&&(!ad||days===null||bps===null))) return $('rErr').textContent='POS adını, bloke gününü (0–3650) ve komisyonu (%0–100) kontrol et.';
    const vade=rec.posOto?posDate(t,days):$('rPosVade').value;
    if (rec.posOto&&!vade) return $('rErr').textContent='Otomatik yatış için tarih ve bloke gününü gir.';
    if (vade&&(!validDate(vade)||(validDate(t)&&vade<t))) return $('rErr').textContent='Yatış tarihi işlem tarihinden önce olamaz.';
    const status=$('rPosDur').value, paid=$('rPosPaidOn').value;
    if(status==='yatti'&&paid&&(!validDate(paid)||paid>today()))return $('rErr').textContent='Fiilî yatış tarihi gelecekte olamaz.';
    Object.assign(r,{posVade:vade,posDur:status,posAd:ad,posBanka:bank,posBloke:days,posBps:bps,posOto:!!rec.posOto,posPaidOn:status==='yatti'?(paid||(o?.posDur==='yatti'?'':today())):''});
    const profile=getProfile(ad);
    // Sadece açıkça kaydedilmiş varsayılanlar ve aynı koşullarla kaydedilen işlem üzerinden cihazlara aktar.
    if(profile?.ts>0&&profile.gun===days&&profile.bps===bps&&profileBank(profile)===bank&&(fresh||rec.presetExplicit))r.posProfilTs=profile.ts;
    else if(o?.posProfilTs&&o.posAd===ad&&o.posBloke===days&&o.posBps===bps&&posBank(o)===bank)r.posProfilTs=o.posProfilTs;
    else r.posProfilTs=0;
  } else if (o?.tur === 'pos' || o?.posVade || o?.posDur) { Object.assign(r,{posVade:'',posDur:'',posAd:'',posBanka:'',posBloke:null,posBps:null,posOto:false,posPaidOn:'',posProfilTs:0}); }
  const no = low(r.no), ayni = no && all().flatMap(c => c.rows.map(x => [c, x])).find(([, x]) => x.rid !== rec.rid && low(x.no) === no);
  if (ayni && rec.uyar !== no) { rec.uyar = no; return $('rErr').textContent = `Bu fatura no ${ayni[0].ad} hesabında zaten var. Yine de eklemek için tekrar Kaydet’e bas.`; }
  if (await busy($('rOk'), $('rErr'), () => saveRec(rec.cid, rec.rid, r))) { const cid=rec.cid,quick=rec.quick;$('dRec').close(); toast('Kaydedildi');if(quick)go(cid); }
};
$('rSil').onclick = async () => {
  const {cid,rid}=rec, original=C.get(cid)?.k?.[rid];
  if(!original)return $('rErr').textContent='Kayıt zaten yok veya başka cihazda değiştirilmiş.';
  if(await busy($('rSil'),$('rErr'),()=>write(cid,d=>d.update({k:{[rid]:null},silinenler:{[rid]:{r:original,ts:Date.now()}}})))){$('dRec').close();toast('Kayıt son silinenlere taşındı',()=>restoreDeleted(cid,rid));}
};

/* ---------- müşteri formu ---------- */
function openCus(id, vals) {
  const c = id && C.get(id); cus = {id: id || newId(), yeni: !c};
  const v = vals || c || {};
  $('uT').textContent = c ? 'Müşteriyi düzenle' : 'Yeni müşteri';
  $('uAd').value = v.ad || ''; $('uTel').value = v.tel || ''; $('uNot').value = v.not || ''; $('uVade').value=v.odemeVade||''; $('uHatirlatma').value=v.hatirlatma||''; $('uErr').textContent = '';
  $('uSil').hidden = $('uArs').hidden = !c; $('uArs').textContent = c?.arsiv ? 'Arşivden çıkar' : 'Arşivle';
  $('dCus').showModal(); if (!c) $('uAd').focus();
}
$('fCus').onsubmit = async e => {
  e.preventDefault();
  const ad = $('uAd').value.trim(), d = {ad, tel: $('uTel').value.trim(), not: $('uNot').value.trim(),odemeVade:$('uVade').value,hatirlatma:$('uHatirlatma').value};
  if([d.odemeVade,d.hatirlatma].some(x=>x&&!validDate(x)))return $('uErr').textContent='Ödeme tarihlerini kontrol et.';
  if (!ad) return $('uErr').textContent = 'Müşteri adını yaz.';
  if (all().some(c => c.id !== cus.id && low(c.ad) === low(ad))) return $('uErr').textContent = 'Bu isimde bir müşteri zaten var.';
  const {id, yeni} = cus;
  if (await busy(e.submitter || $('uArs'), $('uErr'), () => write(id, x => yeni ? x.set({...d, arsiv: false, ts: Date.now(), k: {}}) : x.update(d)))) { $('dCus').close(); if (yeni) { C.has(id) || C.set(id, calc(id, {...d, k: {}})); go(id); } }
};
$('uArs').onclick = () => {
  const c = C.get(cus.id), yap = () => write(c.id, d => d.update({arsiv: !c.arsiv})).then(() => { $('dCus').close(); toast(c.arsiv ? 'Arşivden çıkarıldı' : 'Arşivlendi'); if (!c.arsiv) go(''); }, e => toast(hata(e)));
  if (!c.arsiv && c.K) sor('Arşivlensin mi?', `${c.ad} hesabında ${uiTL(c.K)} TL bakiye var. Arşivlenince toplam alacağından çıkar, kayıtlar silinmez.`, 'Arşivle', yap); else yap();
};
$('uSil').onclick = () => {
  const c = C.get(cus.id);
  sor('Müşteri silinsin mi?', `${c.ad} ve ${c.rows.length} aktif kaydı, varsa son silinenleriyle birlikte kalıcı olarak silinir; geri alınamaz. Saklamak istiyorsan Arşivle’yi kullan.`, 'Kalıcı olarak sil',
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
function eksUI() { $('eO').hidden = $('eD').value !== 'ozel'; $('eS').textContent = privateMode?curT().ozet.replace(/-?\d[\d.,]* TL/g,'•••• TL'):curT().ozet; }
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
    s.addRow(['Sıra', 'Tarih', 'Fatura No.', 'Açıklama', 'Borç (kdv dahil)', 'Alacak', 'Bakiye', 'Tür', 'Çek vadesi', 'Not', 'POS yatış tarihi', 'POS durumu', 'POS adı', 'POS bloke günü', 'POS komisyon (%)', 'POS tarih modu', 'Çek no', 'Çekin bankası', 'Çek teslim durumu', 'Çek tahsil bankası', 'Çek hedef hesap', 'Çek teslim tarihi', 'Çek beklenen yatış', 'Çek fiili yatış', 'Çek banka durumu', 'POS fiili yatış', 'POS profil sürümü', 'Müşteri ödeme vadesi', 'Müşteri hatırlatma tarihi','Çek hedef banka','POS hedef banka']).font = {bold: true};
    const xd=x=>validDate(x)?new Date(x+'T00:00:00Z'):null;
    c.rows.forEach((r, j) => {
      const q = s.addRow([j + 1, r.t ? new Date(r.t + 'T00:00:00Z') : null, r.no || null, r.ac, r.g === 'b' ? r.tut / 100 : null, r.g === 'a' ? alt(r) / 100 : null, r.bak / 100, r.g === 'b' ? (r.tur === 'is' ? 'Faturasız iş' : 'Fatura') : (YON[r.tur] || 'Tahsilat') + (r.tur === 'cek' ? ' ' + (DUR[r.dur] || '') + (r.dur === 'karsiliksiz' ? ' ' + tl(r.tut) : '') : ''), r.vade ? new Date(r.vade + 'T00:00:00Z') : null, r.not || null, r.tur === 'pos' && r.posVade ? new Date(r.posVade + 'T00:00:00Z') : null, r.tur === 'pos' ? POS_DUR[r.posDur] || null : null, r.tur === 'pos' ? r.posAd || null : null, r.tur === 'pos' && validDays(r.posBloke) ? r.posBloke : null, r.tur === 'pos' && validBps(r.posBps) ? r.posBps / 100 : null, r.tur === 'pos' && typeof r.posOto === 'boolean' ? (r.posOto ? 'Otomatik' : 'Manuel') : null,
        ...(r.tur==='cek'?[r.cekNo||null,r.cekBanka||null,r.cekTeslim||null,r.cekTahsilBanka||null,r.cekHesap||null,xd(r.cekTeslimT),xd(r.cekYatis),xd(r.cekPaidOn),r.dur||'belirtilmemis']:Array(9).fill(null)),
        r.tur==='pos'?xd(r.posPaidOn):null,r.tur==='pos'&&r.posProfilTs>0?r.posProfilTs:null,j===0?xd(c.odemeVade):null,j===0?xd(c.hatirlatma):null,r.tur==='cek'?r.cekHesapBanka||null:null,r.tur==='pos'?posBank(r)||null:null]);
      [2,9,11,22,23,24,26,28,29].forEach(i=>q.getCell(i).numFmt='dd.mm.yyyy');
    });
    if(!c.rows.length&&(c.odemeVade||c.hatirlatma)){const q=s.addRow([...Array(27).fill(null),xd(c.odemeVade),xd(c.hatirlatma)]);[28,29].forEach(i=>q.getCell(i).numFmt='dd.mm.yyyy');}
    const L = s.rowCount, f = s.addRow([null, null, null, 'TOPLAM', {formula: `SUM(E2:E${Math.max(L, 2)})`, result: c.B / 100}, {formula: `SUM(F2:F${Math.max(L, 2)})`, result: c.A / 100}, {formula: `E${L + 1}-F${L + 1}`, result: c.K / 100}]); f.font = {bold: true};
    [6, 12, 20, 40, 16, 15, 15, 20, 12, 30, 18, 19, 24, 16, 19, 16, 17, 22, 22, 22, 22, 18, 18, 18, 20, 18, 20, 20, 20, 22].forEach((w, i) => s.getColumn(i + 1).width = w); [5, 6, 7].forEach(i => s.getColumn(i).numFmt = '#,##0.00');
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
      if (s === 'tarih') h.t = i; else if (s.startsWith('fatura no')) h.no = i; else if (s.startsWith('açıklama')) h.ac = i; else if (s.startsWith('borç')) h.b = i; else if (s.startsWith('alacak') || s.startsWith('alınan')) h.a = i; else if (s === 'bakiye') h.k = i; else if (s.startsWith('sıra')) h.s = i; else if (s === 'tür') h.tur = i; else if (s === 'çek vadesi') h.v = i; else if (s === 'pos yatış tarihi') h.pv = i; else if (s === 'pos durumu') h.ps = i; else if (s === 'pos adı') h.pn = i; else if (s === 'pos bloke günü') h.pg = i; else if (s === 'pos komisyon (%)') h.pc = i; else if (s === 'pos tarih modu') h.pm = i; else if (s === 'çek no') h.cn = i; else if (s === 'çekin bankası') h.cb = i; else if (s === 'çek teslim durumu') h.ct = i; else if (s === 'çek tahsil bankası') h.cbb = i; else if (s === 'çek hedef hesap') h.ch = i; else if (s === 'çek teslim tarihi') h.cd = i; else if (s === 'çek beklenen yatış') h.cy = i; else if (s === 'çek fiili yatış') h.cp = i; else if (s === 'çek banka durumu') h.cs = i; else if (s === 'pos fiili yatış') h.pp = i; else if (s === 'pos profil sürümü') h.pts = i; else if (s === 'müşteri ödeme vadesi') h.uv = i; else if (s === 'müşteri hatırlatma tarihi') h.uh = i; else if (s === 'çek hedef banka') h.chb = i; else if(s==='pos hedef banka')h.pb=i; else if (s === 'adet') h.ad = i; else if (s.length > 1 && s !== 'not') (h.x ||= {})[i] = String(val(c)).trim(); });
    if (h.t && h.b && h.a) { H = h; hr = r; }
  }
  if (!H) { // başlık satırı olmayan sayfa: bilinen sütun düzeni ve altında TOPLAM varsa kabul et
    let top = false; ws.eachRow(r => { if (TOP(val(r.getCell(4)))) top = true; });
    if (!top || !tarih(val(ws.getRow(1).getCell(2)))) return null;
    H = {t: 2, no: 3, ac: 4, b: 5, a: 6, k: 7};
  }
  const X = H.x || {}; delete H.x;
  const k = {}, bil = new Set(Object.values(H)); let sd = '', n = 0, B = 0, A = 0, sB = null, sA = null, tarihsiz = 0, odemeVade='',hatirlatma='';
  const g = (r, x) => x ? val(r.getCell(x)) : null;
  for (let i = hr + 1; i <= ws.rowCount; i++) {
    const r = ws.getRow(i), ac = (H.ad && g(r, H.ad) ? g(r, H.ad) + ' adet ' : '') + String(g(r, H.ac) ?? '').trim(), b = para(g(r, H.b)), a = para(g(r, H.a));
    if(H.uv&&!odemeVade)odemeVade=tarih(g(r,H.uv));
    if(H.uh&&!hatirlatma)hatirlatma=tarih(g(r,H.uh));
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
      const bilinen = {nakit: 'nakit', havale: 'havale', pos: 'pos', 'mal / takas': 'takas', tahsilat: ''}[T.trim()]; // yedekteki tür kesindir, açıklamadan tahmin edilmez
      const cek = bilinen === undefined && (T.startsWith('çek') || /(^|\s)çek(?=$|[\s(:,.-])/.test(L));
      const tur = cek ? 'cek' : bilinen !== undefined ? bilinen : T.startsWith('mal') || (/al[ıi]nan/.test(L) && !/tahsilat|para|ödeme|ücret|havale|nakit|avans/.test(L)) ? 'takas' : /(^|\s)pos(\s|$)/.test(L + ' ' + T) ? 'pos' : /havale|eft|banka/.test(L + T) ? 'havale' : /nakit|elden/.test(L + T) ? 'nakit' : '';
      const pd = low(g(r, H.ps)).trim();
      const posMeta = tur === 'pos' && (H.pv || H.ps || H.pn || H.pg || H.pc || H.pm) ? {posVade: tarih(g(r, H.pv)), posDur: pd === 'bekliyor' ? 'bekliyor' : pd === 'hesaba yattı' || pd === 'yatti' ? 'yatti' : '', posAd:String(g(r,H.pn) ?? '').trim().slice(0,80), posBloke:readDays(g(r,H.pg) ?? ''),posBps:readRate(g(r,H.pc) ?? ''),posOto:low(g(r,H.pm))==='otomatik'} : {};
      // İçe alırken mevcut tarih değiştirilmez; otomatik işareti sadece tutarlıysa korunur.
      if (posMeta.posOto && (!posMeta.posVade || posDate(t,posMeta.posBloke)!==posMeta.posVade)) posMeta.posOto=false;
      if(tur==='pos'&&H.pb)posMeta.posBanka=String(g(r,H.pb)??'').slice(0,80);
      if(tur==='pos'&&H.pp)posMeta.posPaidOn=tarih(g(r,H.pp));
      if(tur==='pos'&&H.pts){const ts=Number(g(r,H.pts));if(Number.isSafeInteger(ts)&&ts>0)posMeta.posProfilTs=ts;}
      const checkMeta=cek?{cekNo:String(g(r,H.cn)??'').slice(0,80),cekBanka:String(g(r,H.cb)??'').slice(0,80),cekTeslim:['bankada','portfoy'].includes(g(r,H.ct))?g(r,H.ct):'',cekTahsilBanka:String(g(r,H.cbb)??'').slice(0,80),cekHesap:String(g(r,H.ch)??'').slice(0,80),cekHesapBanka:String(g(r,H.chb)??'').slice(0,80),cekTeslimT:tarih(g(r,H.cd)),cekYatis:tarih(g(r,H.cy)),cekPaidOn:tarih(g(r,H.cp))}:{};
      const importedCheckStatus=String(g(r,H.cs)??'');
      ek('a', tur, a || kars, cek ? {vade: tarih(g(r, H.v)) || tarih(ac), dur: (H.cs&&['bekliyor','tahsil','karsiliksiz','belirtilmemis'].includes(importedCheckStatus))?(importedCheckStatus==='belirtilmemis'?'':importedCheckStatus):kars ? 'karsiliksiz' : T.includes('tahsil') ? 'tahsil' : T.includes('bekliyor') || !((tarih(g(r, H.v)) || tarih(ac)) < today()) ? 'bekliyor' : '',...checkMeta} : posMeta);
    }
  }
  return n||odemeVade||hatirlatma ? {ad: ws.name.trim(), k, n, B, A, tarihsiz,odemeVade,hatirlatma, uyum: sB === null ? null : sB === B && sA === A} : null;
}
$('iF').onchange = async () => {
  const f = $('iF').files[0]; $('iErr').textContent = ''; $('iL').innerHTML = ''; $('iOk').disabled = true; sheets = []; if (!f) return;
  try { $('iL').textContent = 'Okunuyor…'; await needX(); const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await f.arrayBuffer()); sheets = wb.worksheets.map(oku).filter(Boolean); }
  catch (e) { console.error(e); $('iL').textContent = ''; return $('iErr').textContent = 'Dosya okunamadı. .xlsx olarak kaydedip tekrar dene.'; }
  $('iL').innerHTML = sheets.map((s, i) => {
    const var_ = all().some(c => low(c.ad) === low(s.ad)); s.var = var_;
    return `<label class="pick"><input type="checkbox" data-i="${i}" ${var_ ? 'disabled' : 'checked'}><span>${esc(s.ad)}</span><span class="n ${s.B > s.A ? 'red' : s.B < s.A ? 'credit' : ''}">${uiTL(s.B - s.A)}</span><small class="dim">${var_ ? 'Zaten kayıtlı, atlanacak' : s.n + ' kayıt' + (s.tarihsiz ? `, ${s.tarihsiz} tanesinde tarih yok` : '') + (s.uyum === true ? ', toplam Excel ile aynı' : s.uyum === false ? ', DİKKAT: toplam Excel’den farklı' : '')}</small></label>`;
  }).join('');
  if (!sheets.length) $('iErr').textContent = 'Bu dosyada Tarih, Borç ve Alacak sütunları olan bir sayfa bulunamadı.';
  $('iOk').disabled = !sheets.some(s => !s.var);
};
$('fImp').onsubmit = async e => {
  e.preventDefault(); const L = [...$('iL').querySelectorAll('input:checked')].map(x => sheets[x.dataset.i]); let ok = 0;
  if (!L.length) return $('iErr').textContent = 'En az bir müşteri seç.';
  if (await busy($('iOk'), $('iErr'), async () => { for (const s of L) if (!s.ok) { await write(s.id ||= newId(), d => d.set({ad: s.ad, tel: '', not: '', arsiv: false, ts: Date.now(), k: s.k,odemeVade:s.odemeVade||'',hatirlatma:s.hatirlatma||''})); s.ok = 1; ok++; } })) { $('dImp').close(); toast(ok + ' müşteri aktarıldı'); }
};

/* ---------- olaylar ---------- */
document.querySelectorAll('[data-x]').forEach(b => b.onclick = () => b.closest('dialog').close());
$('q').oninput = renderList;
document.querySelectorAll('[data-privacy]').forEach(b=>b.onclick=togglePrivacy);
document.querySelectorAll('[data-quick-open]').forEach(b=>b.onclick=openQuick);
document.querySelectorAll('[data-trash-open]').forEach(b=>b.onclick=()=>{if(!loaded)return toast('Kayıtlar henüz yüklenmedi.');renderTrash();$('dTrash').showModal();});
$('quickQuery').oninput=renderQuick;
$('quickRows').onclick=e=>{const b=e.target.closest('[data-quick-c]');if(!b)return;const c=C.get(b.dataset.quickC);if(!c||c.arsiv)return toast('Müşteri artık aktif değil.');$('dQuick').close();openRec(c.id,'a');rec.quick=true;};
$('riskFilter').onclick=()=>{arsiv=false;$('q').value='';$('qBal').value='risk';render();if(matchMedia('(max-width:860px)').matches)navigateMobile('customers');};
$('riskRows').onclick=e=>{const b=e.target.closest('[data-plan-wa]');if(b)openReminder(C.get(b.dataset.planWa));};
$('trashRows').onclick=e=>{const restore=e.target.closest('[data-trash-restore]'),purge=e.target.closest('[data-trash-purge]'),b=restore||purge;if(!b)return;const [cid,rid]=(restore?b.dataset.trashRestore:b.dataset.trashPurge).split('/');if(purge){sor('Silinen kayıt kalıcı kaldırılsın mı?','Bu kayıt artık geri yüklenemez. Cari bakiyede değişiklik olmaz.','Kalıcı olarak sil',()=>restoreDeleted(cid,rid,true));}else{b.disabled=true;restoreDeleted(cid,rid).finally(()=>{b.disabled=false;});}};
applyPrivacy();
$('qBal').onchange=renderList;
$('moveFilter').onchange=()=>{ if(sel&&C.has(sel))renderCust(C.get(sel)); };
$('moveQuery').oninput=$('moveFilter').onchange;
$('cekBankFilter').onchange=renderFilteredChecks;
$('reportMonth').value=today().slice(0,7);
$('reportMonth').onchange=()=>{renderMonthly(active());if(reportDetail?.source==='t'){reportDetail=null;renderReportDetail(active());}};
$('reportYear').onchange=()=>{reportDetail=null;renderAnnualReport(active());renderReportDetail(active());};
$('yB').onclick=e=>{const b=e.target.closest('[data-report-bar]');if(b)openReportDetail(b.dataset.reportBar,'sd');};
$('reportBarMonth').onchange=()=>{const month=$('reportBarMonth').value;if(month)openReportDetail(month,'sd');else{reportDetail=null;renderReportDetail(active());}};
$('reportsSection').onclick=e=>{const b=e.target.closest('[data-report-period]');if(!b)return;const m=/^\d{4}-(0[1-9]|1[0-2])$/.test($('reportMonth').value)?$('reportMonth').value:today().slice(0,7);openReportDetail(b.dataset.reportPeriod==='previous'?monthOffset(m,-1):m,'t',b.dataset.reportKind);};
$('reportKind').onchange=()=>{if(reportDetail){reportDetail.kind=$('reportKind').value;renderReportDetail(active());$('reportDetailRows').scrollTop=0;}};
$('reportDetailClose').onclick=()=>{const previous=reportDetail;reportDetail=null;renderReportDetail(active());(previous?.source==='t'?$('reportsSection'):$('annualReport')).scrollIntoView({block:'start'});};
$('bankHistoryKind').onchange=$('bankHistoryQuery').oninput=()=>renderBankHistory(all());
$('planList').onclick=e=>{const b=e.target.closest('[data-plan-wa]');if(b)openReminder(C.get(b.dataset.planWa));};
$('ageCards').onclick=e=>{const b=e.target.closest('[data-age]');if(!b)return;arsiv=false;$('q').value='';$('qBal').value='age'+b.dataset.age;render();if(matchMedia('(max-width:860px)').matches)navigateMobile('customers');};
$('posSettings').onclick=showPosSettings;
$('fPosSettings').onsubmit=e=>{e.preventDefault();const p=profileFromForm($('pAd').value,$('pDays').value,$('pRate').value,$('pBank').value);if(!p)return $('pErr').textContent='POS adı, 0–3650 gün ve %0–100 komisyon gir.';if(!savePosProfile(p))return $('pErr').textContent='Bu cihazda varsayılan kaydedilemedi.';refreshPosProfiles();$('dPosSettings').close();toast('POS varsayılanı kaydedildi');};
$('calPrev').onclick=()=>calendarMonth(-1);$('calNext').onclick=()=>calendarMonth(1);$('calAll').onclick=()=>{calDay='';renderCalendar();};
$('calGrid').onclick=e=>{const b=e.target.closest('[data-cal-day]');if(!b)return;calDay=b.dataset.calDay;renderCalendar();};
function openReminder(c){if(!c||c.K<=0)return;if(privateMode)return toast('Mesajı hazırlamak için gizlilik modunu kapat.');$('waTel').value=c.tel||'';$('waText').value='Merhaba '+c.ad+', Atış Ajans olarak güncel cari bakiyeniz '+tl(c.K)+' TL. Ödeme konusunda uygun olduğunuzda yardımcı olabilir misiniz? Teşekkür ederiz.';$('waErr').textContent='';$('dWa').showModal();}
$('waReminder').onclick=()=>openReminder(C.get(sel));
$('waCopy').onclick=async()=>{try{await navigator.clipboard.writeText($('waText').value);$('waErr').textContent='Mesaj kopyalandı.';}catch{$('waText').focus();$('waText').select();$('waErr').textContent='Metni seçip kopyalayabilirsin.';}};
$('waOpen').onclick=()=>{let tel=$('waTel').value.replace(/[^\d+]/g,'');if(tel.startsWith('+'))tel=tel.slice(1);else if(tel.startsWith('00'))tel=tel.slice(2);else if(/^0\d{10}$/.test(tel))tel='90'+tel.slice(1);else if(/^\d{10}$/.test(tel))tel='90'+tel;if(!/^\d{8,15}$/.test(tel))return $('waErr').textContent='Ülke koduyla geçerli bir telefon yaz.';window.open('https://wa.me/'+tel+'?text='+encodeURIComponent($('waText').value),'_blank','noopener,noreferrer');};
let previewUrl='';
$('ePreview').onclick=async()=>{if(privateMode)return $('eErr').textContent='PDF önizlemesi için gizlilik modunu kapat.';const b=$('ePreview'),T=curT();b.disabled=true;$('eErr').textContent='';try{const bytes=await pdf(T);if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));$('pdfFrame').src=previewUrl;$('pdfOpen').href=previewUrl;$('dPdfPreview').showModal();}catch(e){console.error(e);$('eErr').textContent='PDF önizleme hazırlanamadı. Tekrar dene.';}finally{b.disabled=false;}};
$('dPdfPreview').addEventListener('close',()=>{const old=previewUrl;previewUrl='';$('pdfFrame').removeAttribute('src');$('pdfOpen').removeAttribute('href');if(old)setTimeout(()=>URL.revokeObjectURL(old),60000);});
$('list').onclick = e => { const b = e.target.closest('[data-c]'); if (b) go(b.dataset.c); };
$('goOverview').onclick = () => navigateMobile('overview');
$('home').addEventListener('click',e=>{const b=e.target.closest('[data-home-panel]');if(b)openHomePanel(b.dataset.homePanel);});
$('dashFlowBins').addEventListener('click',e=>{const b=e.target.closest('[data-flow-range]');if(!b||privateMode)return;const i=Number(b.dataset.flowRange);dashboardFlowRange=dashboardFlowRange===i?null:i;renderDashboardFlowSelection();});
$('dashFlowClose').onclick=()=>{dashboardFlowRange=null;renderDashboardFlowSelection();};
$('goCustomers').onclick = () => navigateMobile('customers');
$('newCust').onclick = () => openCus(); $('edC').onclick = () => openCus(sel); $('back').onclick = () => go('');
document.querySelector('.brand h1').onclick = () => go(''); document.querySelector('.brand h1').style.cursor = 'pointer';
$('addB').onclick = () => openRec(sel, 'b'); $('addA').onclick = () => openRec(sel, 'a');
$('eks').onclick = () => openEks(sel); $('genEks').onclick = () => openEks('');
$('imp').onclick = () => { $('iF').value = ''; $('iL').innerHTML = ''; $('iErr').textContent = ''; $('iOk').disabled = true; $('dImp').showModal(); };
$('arcT').onclick = () => { arsiv = !arsiv; render(); };
const openRow = e => { const r = e.target.closest('[data-r]'); if (r) openRec(sel, C.get(sel).rows.find(x => x.rid === r.dataset.r).g, r.dataset.r); };
$('led').onclick = openRow; $('led').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); openRow(e); } };
$('cekS').onclick = e=>{
  const edit=e.target.closest('[data-cek-edit]'), b=e.target.closest('[data-tah]');
  if(edit){const [cid,rid]=edit.dataset.cekEdit.split('/');if(C.get(cid)?.rows.find(r=>r.rid===rid)?.tur==='cek')openRec(cid,'a',rid);return;}
  if(!b)return;const [cid,rid]=b.dataset.tah.split('/'), r=C.get(cid)?.rows.find(x=>x.rid===rid);
  if(r?.tur!=='cek'||r.dur!=='bekliyor')return;
  b.disabled=true;write(cid,d=>d.update({k:{[rid]:{dur:'tahsil',cekPaidOn:today()}}})).then(()=>toast('Çek tahsil edildi',()=>write(cid,d=>d.update({k:{[rid]:{dur:'bekliyor',cekPaidOn:r.cekPaidOn||''}}})).catch(e=>toast(hata(e)))),e=>{b.disabled=false;toast(hata(e));});
};
$('posS').onclick = e => {
  const edit = e.target.closest('[data-pos-edit]'), paid = e.target.closest('[data-pos-paid]');
  if (edit) { const [cid, rid] = edit.dataset.posEdit.split('/'); const r = C.get(cid)?.rows.find(x => x.rid === rid); if (r?.tur === 'pos') openRec(cid, 'a', rid); return; }
  if (!paid) return;
  const [cid, rid] = paid.dataset.posPaid.split('/'), r = C.get(cid)?.rows.find(x => x.rid === rid);
  if (r?.tur !== 'pos' || r.posDur !== 'bekliyor') return;
  paid.disabled = true;
  write(cid, d => d.update({k: {[rid]: {posDur:'yatti',posPaidOn:today()}}})).then(() => toast('POS ödemesi hesaba yattı', () => write(cid, d => d.update({k: {[rid]: {posDur:'bekliyor',posPaidOn:r.posPaidOn||''}}})).catch(e => toast(hata(e)))), e => { paid.disabled = false; toast(hata(e)); });
};
let mobileTarget='';
function markMobileTab(tab){
  for(const b of $('mobileNav').querySelectorAll('[data-mobile-tab]'))b.setAttribute('aria-current',String(b.dataset.mobileTab===tab));
}
function navigateMobile(tab){
  markMobileTab(tab);
  if(tab==='calendar'||tab==='reports'){openHomePanel(tab==='calendar'?'takvim':'rapor');return;}
  const target=tab==='customers'?'customerSidebar':'home';
  if(sel||$('home').dataset.homeView!=='overview'){mobileTarget=target;openHomePanel('overview');}
  else {$(target)?.scrollIntoView({block:'start'});if(tab==='overview')$('home').scrollTop=0;}
}
$('mobileNav').onclick=e=>{const b=e.target.closest('[data-mobile-tab]');if(b)navigateMobile(b.dataset.mobileTab);};
addEventListener('hashchange',()=>{
  const previous=$('home').dataset.homeView;route();
  if(sel){markMobileTab('customers');window.scrollTo(0,0);return;}
  const panel=$('home').dataset.homeView;
  if(mobileTarget){const target=mobileTarget;mobileTarget='';requestAnimationFrame(()=>{$(target)?.scrollIntoView({block:'start'});if(target==='home')$('home').scrollTop=0;});}
  else if(panel!=='overview'||previous!=='overview'){
    markMobileTab(panel==='takvim'?'calendar':panel==='rapor'?'reports':'overview');
    requestAnimationFrame(()=>{$('home').scrollTop=0;$('home').scrollIntoView({block:'start'});});
  }
});

/* Faturalar bölümünün (faturalar.js) kullandığı ortak yardımcılar */
globalThis.cariApp = {$, esc, uiTL, tl, tr, low, toast, sor, hata, today, parseTL, validDate, needX, indir, C: () => C, git: go, gizli: () => privateMode};

/* ---------- başlat ---------- */
const hot = window.claude?.hot;
hot?.snapshot(() => ({f: $('dRec').open ? {w: 'r', cid: rec.cid, g: rec.g, rid: rec.rid, yeni: rec.yeni, v: {tut: $('rTut').value, t: $('rTar').value, no: $('rNo').value, ac: $('rAc').value, not: $('rNot').value, vade: $('rVade').value, dur: $('rDur').value, posVade: $('rPosVade').value, posDur: $('rPosDur').value,posAd:$('rPosAd').value,posBanka:$('rPosBank').value,posBloke:readDays($('rPosDays').value),posBps:readRate($('rPosRate').value),posOto:rec.posOto,posPaidOn:$('rPosPaidOn').value,...checkForm(), tur: radio(rec.g === 'b' ? 'tur' : 'yon')}}
  : $('dCus').open ? {w: 'c', id: cus.yeni ? '' : cus.id, v: {ad: $('uAd').value, tel: $('uTel').value, not: $('uNot').value,odemeVade:$('uVade').value,hatirlatma:$('uHatirlatma').value}} : null}));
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
  globalThis.cariAc?.(db);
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
if (location.hostname === 'a.test') window.__test = {oku, tablo, pdf, xls, yedek, C: () => C, parseTL, tarih, posDate, posNet, posCut, dueStatus, posProfiles,forecast,checkDate,bankBreakdown,riskInfo,deletedEntries};
}
