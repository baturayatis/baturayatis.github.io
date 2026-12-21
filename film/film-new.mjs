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
