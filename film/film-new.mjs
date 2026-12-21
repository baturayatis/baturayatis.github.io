// "Yeni çıkanlar": pure helpers for the live new-releases section on the home page.
// No network, DOM or account state here; film-app.mjs fetches and renders.
const DAY=864e5;
const dayNumber=iso=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso||''));return m?Date.UTC(+m[1],+m[2]-1,+m[3])/DAY:NaN};
export function daysAgo(date,today){const a=dayNumber(date),b=dayNumber(today);return Number.isFinite(a)&&Number.isFinite(b)?Math.round(b-a):NaN}
export function relativeDay(date,today){
 const d=daysAgo(date,today);if(!Number.isFinite(d))return '';
 if(d===0)return 'Bugün';if(d===1)return 'Dün';if(d>1&&d<7)return d+' gün önce';if(d>=7&&d<14)return 'Geçen hafta';
 if(d>=14&&d<31)return Math.floor(d/7)+' hafta önce';
 const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(date);const months=['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
 return m?(+m[3])+' '+months[+m[2]-1]:'';
}
// Years to ask TMDB for, so early January still shows December releases.
export function releaseYears(today){const y=+String(today).slice(0,4),m=+String(today).slice(5,7);return m<=2?[y,y-1]:[y]}
// lists: [{source:'cinema'|providerId, items:[normalized media]}]. Keeps released items inside the window, newest first.
export function mergeNew(lists,today,{days=90,limit=60}={}){
 const byKey=new Map();
 for(const {source,items} of lists)for(const m of items||[]){
  const d=daysAgo(m?.releaseDate,today);if(!m||!Number.isFinite(d)||d<0||d>days||!m.poster)continue;
  const k=m.type+':'+m.id,prev=byKey.get(k);
  if(prev){if(!prev.sources.includes(source))prev.sources.push(source)}else byKey.set(k,{...m,sources:[source],age:d});
 }
 return [...byKey.values()].sort((a,b)=>a.age-b.age||(b.vote||0)-(a.vote||0)).slice(0,limit);
}
export function filterNew(items,{type='all',source='all'}={}){
 return items.filter(x=>(type==='all'||x.type===type)&&(source==='all'||x.sources.map(String).includes(String(source))));
}
// Only offer chips for sources that have something to show, in the order given.
export function activeSources(items,order){const have=new Set(items.flatMap(x=>x.sources.map(String)));return order.filter(s=>have.has(String(s)))}
export function badgeFor(age){return age===0?'BUGÜN':age<=7?'YENİ':''}
export function updatedText(at,now){if(!at)return '';const m=Math.floor((now-at)/60000);return m<1?'az önce güncellendi':m<60?m+' dk önce güncellendi':Math.floor(m/60)+' sa önce güncellendi'}
// Turkish locative suffix for a platform name: Netflix'te, Prime Video'da, Disney Plus'ta, MUBI'de. Unknown endings get no suffix.
export function locativeTR(name){
 const n=String(name||'').trim();if(!n)return '';const low=n.replace(/İ/g,'i').replace(/I/g,'i').toLowerCase(),last=low.at(-1);
 if(!/[a-zçğıöşü]/.test(last))return n;
 const vowels=[...low].filter(c=>'aeıioöuü'.includes(c)),v=vowels.at(-1)||'e';
 const back='aıou'.includes(v),hard='fstkçşhpx'.includes(last);
 return n+'’'+(hard?'t':'d')+(back?'a':'e');
}
// Top 10 for Turkey: TMDB results from Turkish platforms (and cinemas), ranked by popularity, de-duplicated.
// rows: [{type:'movie'|'tv', results:[raw TMDB rows]}]. Titles first released before minMovieYear are skipped (films and series).
export function topTen(rows,type,{minMovieYear=0,limit=10}={}){
 const best=new Map();
 for(const row of rows)if(row.type===type)for(const r of row.results||[]){
  if(!r||r.adult||!r.poster_path||!Number.isFinite(+r.popularity))continue;
  const y=+String(r.release_date||r.first_air_date||'').slice(0,4);if(minMovieYear&&!(y>=minMovieYear))continue;
  const prev=best.get(r.id);if(!prev||+r.popularity>+prev.popularity)best.set(r.id,r);
 }
 return [...best.values()].sort((a,b)=>b.popularity-a.popularity).slice(0,limit);
}
// Home type switch: keep only the chosen kind.
export const byType=(items,type)=>type==='movie'||type==='tv'?items.filter(x=>x.type===type):items;
// ---- Episode rating heat map ----
// TMDB vote_average with too few votes is noise, so it shows as unknown.
export function heatClass(vote,count,minVotes=3){const v=+vote;if(!(v>0)||!(+count>=minVotes))return 'na';return v>=9?'h9':v>=8?'h8':v>=7?'h7':v>=6?'h6':v>=5?'h5':'h4'}
// seasons: [{season, episodes:[{episode_number, vote_average, vote_count, name, air_date}]}] → columns per season and the longest run.
export function heatGrid(seasons,{today='',minVotes=3}={}){
 const cols=seasons.filter(s=>s&&s.season>0).sort((a,b)=>a.season-b.season).map(s=>{const eps=(s.episodes||[]).filter(e=>+e.episode_number>0&&(!today||!e.air_date||e.air_date<=today)).sort((a,b)=>a.episode_number-b.episode_number).map(e=>({n:+e.episode_number,name:e.name||'',vote:+e.vote_average||0,count:+e.vote_count||0,cls:heatClass(e.vote_average,e.vote_count,minVotes)}));const rated=eps.filter(e=>e.cls!=='na');return{season:s.season,eps,avg:rated.length?Math.round(rated.reduce((t,e)=>t+e.vote,0)/rated.length*10)/10:0}}).filter(c=>c.eps.length);
 const all=cols.flatMap(c=>c.eps.map(e=>({...e,season:c.season}))).filter(e=>e.cls!=='na');
 const best=all.reduce((b,e)=>!b||e.vote>b.vote?e:b,null),worst=all.reduce((w,e)=>!w||e.vote<w.vote?e:w,null);
 return{cols,rows:Math.max(0,...cols.map(c=>c.eps.at(-1)?.n||0)),best,worst};
}
// ---- Year in review ("Senin 2026'n") ----
const yearOf=d=>{const t=typeof d==='number'?d:Date.parse(d);return Number.isFinite(t)?new Date(t).getFullYear():NaN};
const monthOf=d=>{const t=typeof d==='number'?d:Date.parse(d);return Number.isFinite(t)?new Date(t).getMonth():-1};
export function yearWrap(entries,year){
 let movies=0,episodes=0,minutes=0;const genres={},months=Array(12).fill(0),shows=[],timeline=[],titles=new Set();
 for(const e of entries){
  if(e.type==='movie'&&e.status==='watched'){const d=e.watchedAt||e.at;if(yearOf(d)!==year)continue;movies++;minutes+=+e.runtime||0;months[monthOf(d)]++;timeline.push({d:+new Date(d),title:e.title});titles.add(e);for(const g of e.genres||[])genres[g]=(genres[g]||0)+1}
  else if(e.type==='tv'){const eps=Object.entries(e.eps||{}).filter(([k,d])=>+k.split('x')[0]>0&&yearOf(d)===year);if(!eps.length)continue;episodes+=eps.length;titles.add(e);shows.push({title:e.title,poster:e.poster,count:eps.length});for(const[k,d]of eps){minutes+=+(e.durations?.[k]||e.runtime||0);months[monthOf(d)]++;timeline.push({d:+new Date(d),title:e.title})}for(const g of e.genres||[])genres[g]=(genres[g]||0)+eps.length}
 }
 const topGenre=Object.entries(genres).sort((a,b)=>b[1]-a[1])[0]?.[0]||'';
 const topShow=shows.sort((a,b)=>b.count-a.count)[0]||null;
 const rated=[...titles].filter(e=>+e.rating>0).sort((a,b)=>b.rating-a.rating);
 const busiest=months.some(Boolean)?months.indexOf(Math.max(...months)):-1;
 timeline.sort((a,b)=>a.d-b.d);
 return{year,movies,episodes,minutes,hours:Math.round(minutes/60),titles:titles.size,topGenre,topShow,topRated:rated[0]?{title:rated[0].title,rating:+rated[0].rating,poster:rated[0].poster}:null,busiest,months,first:timeline[0]?.title||'',last:timeline.at(-1)?.title||''};
}
export const MONTHS_TR=['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
// ---- Countdown to an air date (TMDB gives the day, not the hour: count to that day's start in Türkiye) ----
export function countdown(dateISO,now=Date.now()){
 const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateISO||''));if(!m)return{label:'',today:false,past:true};
 const start=Date.UTC(+m[1],+m[2]-1,+m[3])-3*3600e3,end=start+864e5;
 if(now>=end)return{label:'',today:false,past:true};
 if(now>=start)return{label:'Bugün yeni bölüm',today:true,past:false};
 const left=start-now,d=Math.floor(left/864e5),h=Math.floor(left%864e5/3600e3),mi=Math.floor(left%3600e3/60e3);
 return{label:d>0?d+' gün '+h+' sa':h>0?h+' sa '+mi+' dk':mi+' dk',today:false,past:false,days:d};
}
// "Dune Serisi" → "Dune": the search term that finds a collection's films.
export const collectionQuery=name=>String(name||'').replace(/\s*[-–:]?\s*(serisi|seri|koleksiyonu|koleksiyon|collection|saga|filmleri)\s*$/i,'').trim();

// OMDb "Awards" text → short Turkish summary. Returns null when there is nothing to show.
const PRIZES=[[/oscars?/i,'Oscar'],[/primetime emmys?|emmys?/i,'Emmy'],[/golden globes?/i,'Altın Küre'],[/bafta( (film|tv))?( awards?)?/i,'BAFTA']];
export function awardsTR(text){
 const t=String(text||'').trim();if(!t||/^n\/a$/i.test(t))return null;
 let main='',big=false;
 const won=t.match(/won\s+(\d+)\s+([a-z ]+?)(?:\.|$)/i),nom=t.match(/nominated for\s+(\d+)\s+([a-z ]+?)(?:\.|$)/i);
 const prize=s=>PRIZES.find(([rx])=>rx.test(s||''))?.[1]||'';
 if(won&&prize(won[2])){main=won[1]+' '+prize(won[2])+' kazandı';big=true}
 else if(nom&&prize(nom[2])){main=nom[1]+' '+prize(nom[2])+' adaylığı';big=/Oscar|Emmy/.test(prize(nom[2]))}
 const w=t.match(/(\d+)\s+wins?/i),n=t.match(/(\d+)\s+nominations?/i);
 const total=[w?w[1]+' ödül':'',n?n[1]+' aday':''].filter(Boolean).join(', ');
 if(!main&&!total)return null;
 return {text:main?(total?main+' · toplam '+total:main):'Toplam '+total,big,wins:w?+w[1]:0};
}

// Favourite genres of one type, weighted by the user's own rating and watch status.
export function favoriteGenres(entries,type,n=2){
 const score=new Map();
 for(const e of entries||[]){if(e.type!==type)continue;const r=+e.rating||0,w=r>=8?3:r>=7?2:(e.status==='watched'||e.status==='watching')?1:0;if(!w)continue;
  for(const g of e.genreIds||[])score.set(+g,(score.get(+g)||0)+w)}
 return [...score].sort((a,b)=>b[1]-a[1]||a[0]-b[0]).slice(0,n).map(x=>x[0]);
}
// Interleave several candidate lists, drop duplicates and anything already in the library.
export function missedPicks(lists,owned,limit=20){
 const out=[],seen=new Set(),has=k=>owned instanceof Set?owned.has(k):!!owned?.[k];
 for(let i=0;out.length<limit&&lists.some(l=>i<l.length);i++)for(const l of lists){const x=l[i];if(!x)continue;const k=x.type+':'+x.id;if(seen.has(k)||has(k))continue;seen.add(k);out.push(x);if(out.length>=limit)break}
 return out;
}

// ---- Sinema DNA: genre profile + persona ----
const GENRE_NORM={'Bilim Kurgu & Fantazi':'Bilim-Kurgu','Bilim-Kurgu & Fantastik':'Bilim-Kurgu','Aksiyon & Macera':'Aksiyon','Savaş & Politik':'Savaş','Bilim Kurgu':'Bilim-Kurgu','Gerilim':'Gerilim'};
const PERSONA={'Gerilim':['Gerilim avcısı','Nefesini tutturan hikâyeler senin işin.'],'Bilim-Kurgu':['Gelecek kâşifi','Başka dünyalar, büyük fikirler.'],'Dram':['Duygu ustası','Karakterlerin derinine inmeyi seviyorsun.'],'Komedi':['Kahkaha koleksiyoncusu','İyi bir espri her şeye değer.'],'Korku':['Karanlık sever','Işıklar sönünce keyfin yerine geliyor.'],'Aksiyon':['Adrenalin bağımlısı','Hız, patlama, kovalamaca.'],'Suç':['Dedektif ruhlu','Her olayın arkasındaki adamı arıyorsun.'],'Animasyon':['Çizgi büyücüsü','Hayal gücünün sınırı yok.'],'Belgesel':['Gerçek peşinde','Gerçek hikâyeler kurgudan ilginç.'],'Romantik':['Romantik kalp','Güzel bir aşk hikâyesine hayır demezsin.'],'Fantastik':['Masal yolcusu','Ejderhalar, büyüler, efsaneler.'],'Gizem':['Bilmece çözücü','Sonu tahmin etmeye bayılıyorsun.'],'Macera':['Maceraperest','Yol nereye giderse oraya.'],'Aile':['Aile sineması dostu','Herkesle birlikte izlenecek filmler.'],'Tarih':['Zaman yolcusu','Geçmişin hikâyeleri seni çekiyor.'],'Savaş':['Cephe tanığı','Büyük çatışmalar, büyük insanlar.'],'Müzik':['Ritim tutkunu','Müziği olan hikâyeler.'],'Vahşi Batı':['Çöl kovboyu','Toz, at ve kasaba.']};
export function genreDNA(entries,axes=6){
 const score=new Map();let total=0;
 for(const e of entries||[]){const r=+e.rating||0,w=r>=8?3:r>=7?2:(e.status==='watched'||e.status==='watching')?1:0;if(!w)continue;total++;
  for(const raw of e.genres||[]){const g=GENRE_NORM[raw]||raw;if(!g)continue;score.set(g,(score.get(g)||0)+w)}}
 const ranked=[...score].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'tr')).slice(0,axes);
 if(ranked.length<3)return {total,axes:[],top:null,title:'',line:''};
 const max=ranked[0][1],top=ranked[0][0],[title,line]=PERSONA[top]||[top+' tutkunu','Bu türde gözün kapalı seçim yaparsın.'];
 return {total,axes:ranked.map(([name,v])=>({name,value:+(v/max).toFixed(3),score:v})),top,title,line};
}
// Radar polygon points for n axes around (cx,cy) radius r.
export function radarPoints(values,cx,cy,r){const n=values.length;return values.map((v,i)=>{const a=-Math.PI/2+i*2*Math.PI/n;return [+(cx+Math.cos(a)*r*v).toFixed(1),+(cy+Math.sin(a)*r*v).toFixed(1)]})}
