// Data model compatible with the original Sinevu localStorage keys.
export const MEDIA=['movie','tv'];
export const STATUS=['watchlist','watching','watched'];
export const keyOf=(type,id)=>type+':'+id;
export const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v+'T12:00:00'));
export const todayISO=(now=new Date())=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
export const validId=v=>Number.isSafeInteger(+v)&&+v>0;
const num=(v,min=0,max=1e7)=>Number.isFinite(+v)?Math.max(min,Math.min(max,+v)):0;
const str=(v,n=4000)=>typeof v==='string'?v.slice(0,n):'';
const img=v=>typeof v==='string'&&/^\/[\w.-]+\.(?:jpg|jpeg|png|webp)$/i.test(v)?v:null;
export function normalizeMedia(r,type=r.media_type||(r.first_air_date!==undefined?'tv':'movie')){
 if(!MEDIA.includes(type)||!validId(r.id))return null;
 return {id:+r.id,type,title:str(r.title||r.name||r.original_title||r.original_name,300)||'İsimsiz',originalTitle:str(r.original_title||r.original_name||r.originalTitle,300),year:str(r.release_date||r.first_air_date||r.year,10).slice(0,4),poster:img(r.poster_path??r.poster),backdrop:img(r.backdrop_path??r.backdrop),overview:str(r.overview),vote:num(r.vote_average??r.vote,0,10),genreIds:Array.from(new Set((r.genre_ids||r.genreIds||r.genres?.map(g=>g.id)||[]).filter(validId).map(Number))),genres:(r.genres||[]).map(g=>str(typeof g==='string'?g:g.name,100)).filter(Boolean),releaseDate:validDate(r.release_date||r.first_air_date||r.releaseDate)?r.release_date||r.first_air_date||r.releaseDate:null};
}
function cleanEpisodeMap(m){const out={};if(m&&typeof m==='object'&&!Array.isArray(m))for(const [k,v] of Object.entries(m))if(/^\d+x\d+$/.test(k)&&+v>0&&Number.isFinite(+v))out[k]=+v;return out}
function cleanDurations(m){const out={};if(m&&typeof m==='object')for(const [k,v]of Object.entries(m))if(/^\d+x\d+$/.test(k)&&Number.isFinite(+v)&&+v>0&&+v<=1000)out[k]=+v;return out}
export function cleanEntry(v,type=v?.type,id=v?.id){
 if(!v||typeof v!=='object'||!MEDIA.includes(type)||!validId(id))return null;
 const normalized=normalizeMedia({...v,id},type);if(!normalized)return null;
 const e={...normalized,status:STATUS.includes(v.status)?v.status:'watchlist',eps:cleanEpisodeMap(v.eps),durations:cleanDurations(v.durations),rating:num(v.rating,0,10),notes:str(v.notes,3000),at:num(v.at,0,1e14),watchedAt:num(v.watchedAt,0,1e14),runtime:num(v.runtime,0,1000),seasonInfo:Array.isArray(v.seasonInfo)?v.seasonInfo.filter(s=>validId(s.season)&&Number.isInteger(+s.count)&&+s.count>=0&&+s.count<=10000).map(s=>({season:+s.season,count:+s.count,name:str(s.name,150),airDate:validDate(s.airDate)?s.airDate:null,poster:img(s.poster)})):[],aired:Math.floor(num(v.aired,0,10000)),airKnown:!!v.airKnown,last:cleanEpisode(v.last),next:cleanEpisode(v.next),showStatus:str(v.showStatus,80),metadataAt:num(v.metadataAt,0,1e14),imdbId:/^tt\d+$/.test(v.imdbId||'')?v.imdbId:null,manualWatched:!!v.manualWatched};
 if(!e.watchedAt&&e.type==='movie'&&e.status==='watched')e.watchedAt=e.at||0;
 return e
}
function cleanEpisode(ep){if(!ep||!validId(ep.season??ep.season_number)||!validId(ep.number??ep.episode_number))return null;return{season:+(ep.season??ep.season_number),number:+(ep.number??ep.episode_number),date:validDate(ep.date??ep.air_date)?ep.date??ep.air_date:null,name:str(ep.name,180),runtime:num(ep.runtime,0,1000),epType:/^(finale|mid_season)$/.test(ep.epType??ep.episode_type??'')?(ep.epType??ep.episode_type):''}}
export function loadLibrary(raw){const out={};if(!raw||typeof raw!=='object'||Array.isArray(raw))return out;for(const [k,v]of Object.entries(raw)){const m=/^(movie|tv):(\d+)$/.exec(k);if(!m)continue;const e=cleanEntry(v,m[1],+m[2]);if(e)out[keyOf(e.type,e.id)]=e}return out}
export function mergeLibrary(current,incoming){const result={...current};for(const [k,newEntry]of Object.entries(loadLibrary(incoming))){const old=current[k];if(!old){result[k]=newEntry;continue}const newer=(newEntry.at||0)>(old.at||0)?newEntry:old,older=newer===old?newEntry:old;const eps={...old.eps};for(const [ek,t]of Object.entries(newEntry.eps))eps[ek]=Math.max(eps[ek]||0,t);result[k]={...older,...newer,eps,durations:{...older.durations,...newer.durations},rating:newer.rating||older.rating,notes:newer.notes||older.notes,watchedAt:Math.max(old.watchedAt||0,newEntry.watchedAt||0)};recalculate(result[k])}return result}
export const epKey=(s,n)=>s+'x'+n;
export function airedKeys(entry){if(!entry||!entry.airKnown)return [];const list=[];let left=entry.aired;for(const s of [...entry.seasonInfo].sort((a,b)=>a.season-b.season)){const count=Math.min(left,s.count);for(let n=1;n<=count;n++)list.push(epKey(s.season,n));left-=count;if(left<=0)break}return list}
export function progress(entry){const keys=airedKeys(entry);const all=Object.keys(entry?.eps||{}).filter(k=>+k.split('x')[0]>0);const n=keys.length?keys.filter(k=>!!entry.eps[k]).length:all.length;return{watched:n,total:entry?.airKnown?entry.aired:0,percent:entry?.airKnown&&entry.aired?Math.min(100,Math.round(n*100/entry.aired)):0,known:!!entry?.airKnown}}
export function nextUnwatched(entry){if(!entry||entry.type!=='tv')return null;const k=airedKeys(entry).find(k=>!entry.eps?.[k]);if(k){const [season,number]=k.split('x').map(Number);return{season,number,key:k}}if(!entry.airKnown){const list=Object.keys(entry.eps||{}).map(k=>k.split('x').map(Number)).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);if(list.length){const [s,n]=list.at(-1);return{season:s,number:n+1,key:epKey(s,n+1),estimated:true}}}return null}
export function recalculate(e){if(e.type!=='tv')return e;const p=progress(e);if(p.known&&p.total>0&&p.watched===p.total){e.status='watched';e.watchedAt=e.watchedAt||Math.max(0,...Object.values(e.eps));e.manualWatched=false}else if(p.watched>0){e.status='watching';e.manualWatched=false}else if(!(e.status==='watched'&&(e.manualWatched||!p.known))&&e.status!=='watching'){e.status='watchlist'}return e}
export function enrich(e,d){
 const base=normalizeMedia(d,e.type);if(base)Object.assign(e,base);
 e.runtime=e.type==='movie'?num(d.runtime,0,1000):num((d.episode_run_time||[]).filter(x=>+x>0)[0],0,1000);
 e.imdbId=/^tt\d+$/.test(d.external_ids?.imdb_id||d.imdb_id||'')?d.external_ids?.imdb_id||d.imdb_id:e.imdbId;
 e.metadataAt=Date.now();
 if(e.type==='tv'){
  e.seasonInfo=(d.seasons||[]).filter(s=>validId(s.season_number)&&Number.isInteger(+s.episode_count)&&+s.episode_count>=0).map(s=>({season:+s.season_number,count:+s.episode_count,name:str(s.name,150),airDate:validDate(s.air_date)?s.air_date:null,poster:img(s.poster_path)})).sort((a,b)=>a.season-b.season);
  e.last=cleanEpisode(d.last_episode_to_air);e.next=cleanEpisode(d.next_episode_to_air);e.showStatus=str(d.status,80);
  // Only already aired episodes count toward completion. Missing data stays unknown.
  e.airKnown=!!e.last; e.aired=e.last?e.seasonInfo.reduce((n,s)=>n+(s.season<e.last.season?s.count:s.season===e.last.season?Math.min(s.count,e.last.number):0),0):0;
  if(e.status==='watched'&&e.manualWatched&&e.airKnown){for(const k of airedKeys(e))if(!e.eps[k])e.eps[k]=e.watchedAt||e.at||Date.now();e.manualWatched=false}
  // Legacy records explicitly marked watched without episode checkboxes are preserved.
  if(e.status==='watched'&&!Object.keys(e.eps).length){if(e.airKnown&&e.aired){for(const k of airedKeys(e))e.eps[k]=e.watchedAt||e.at||Date.now();e.manualWatched=false}else e.manualWatched=true}
  recalculate(e)
 }
 return e
}
export function markStatus(e,status,now=Date.now()){if(!STATUS.includes(status))return e;e.status=status;e.at=now;if(status==='watched'){e.watchedAt=now;if(e.type==='tv'){for(const k of airedKeys(e))if(!e.eps[k])e.eps[k]=now;e.manualWatched=!e.airKnown}}else if(e.type==='movie'){e.watchedAt=0}else{e.manualWatched=false}return e}
export function markEpisodes(e,changes,now=Date.now()){e.eps||={};e.durations||={};for(const {season,number,on,runtime}of changes){if(!validId(season)||!validId(number))continue;const k=epKey(season,number);if(on){e.eps[k]=e.eps[k]||now;if(+runtime>0)e.durations[k]=num(runtime,0,1000)}else{delete e.eps[k];delete e.durations[k]}}e.at=now;e.manualWatched=false;if(!Object.keys(e.eps).length)e.status='watchlist';return recalculate(e)}
export function libraryStats(lib,now=new Date()){
 const entries=Object.values(lib),movies=entries.filter(e=>e.type==='movie'&&e.status==='watched'),tv=entries.filter(e=>e.type==='tv'),history=[],genres={};let minutes=0,missing=0,episodes=0,estimated=0;
 const countGenre=e=>{for(const g of e.genres||[])genres[g]=(genres[g]||0)+1};
 for(const e of movies){const date=e.watchedAt||e.at;if(date)history.push({date,kind:'movie',title:e.title});if(e.runtime)minutes+=e.runtime;else missing++;countGenre(e)}
 for(const e of tv){const es=Object.entries(e.eps||{}).filter(([k])=>+k.split('x')[0]>0);episodes+=es.length;if(es.length)countGenre(e);for(const[k,date]of es){history.push({date,kind:'episode',title:e.title});const duration=e.durations?.[k];if(duration)minutes+=duration;else if(e.runtime){minutes+=e.runtime;estimated++}else missing++}}
 const months=[];for(let i=5;i>=0;i--){const d=new Date(now.getFullYear(),now.getMonth()-i,1),m=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');const count=history.filter(x=>todayISO(new Date(x.date)).startsWith(m)).length;months.push({label:new Intl.DateTimeFormat('tr-TR',{month:'short'}).format(d),count})}
 return{movies:movies.length,completedTV:tv.filter(e=>e.status==='watched').length,watching:entries.filter(e=>e.status==='watching').length,watchlist:entries.filter(e=>e.status==='watchlist').length,episodes,minutes,missing,estimated,genres:Object.entries(genres).sort((a,b)=>b[1]-a[1]).slice(0,6),history:history.sort((a,b)=>b.date-a.date),months}
}
export function calendarEvents(lib,today=todayISO()){return Object.values(lib).flatMap(e=>{if(e.type==='movie')return e.status!=='watched'&&validDate(e.releaseDate)&&e.releaseDate>=today?[{date:e.releaseDate,id:e.id,title:e.title,poster:e.poster,type:'movie',movie:true}]:[];if(e.type!=='tv')return[];const next=e.next?.date&&e.next.date>=today?e.next:null;const future=[...(e.seasonInfo||[])].filter(s=>s.airDate&&s.airDate>=today&&s.season>(e.last?.season||0)).sort((a,b)=>a.airDate.localeCompare(b.airDate))[0];const event=next|| (future?{date:future.airDate,season:future.season,number:1,name:'Sezon başlangıcı',premiere:true}:null);if(!event)return[];return[{...event,id:e.id,title:e.title,poster:e.poster,type:'tv',showStatus:e.showStatus||'',seasonCount:(e.seasonInfo||[]).find(s=>s.season===event.season)?.count||0}]}).sort((a,b)=>a.date.localeCompare(b.date)||a.title.localeCompare(b.title,'tr'))}
export function icsEvent(e){const escape=s=>String(s).replace(/\\/g,'\\\\').replace(/[,;]/g,'\\$&').replace(/[\r\n]+/g,'\\n'),start=e.date.replaceAll('-',''),endD=new Date(e.date+'T12:00:00Z');endD.setUTCDate(endD.getUTCDate()+1);const end=endD.toISOString().slice(0,10).replaceAll('-','');return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Atis Ajans//Izlerim//TR','CALSCALE:GREGORIAN','BEGIN:VEVENT','UID:izlerim-'+e.id+'-'+e.season+'-'+e.number+'@baturayatis.github.io','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+/,''),'DTSTART;VALUE=DATE:'+start,'DTEND;VALUE=DATE:'+end,'SUMMARY:'+escape(e.movie?e.title+' — vizyon':e.title+' — S'+e.season+' B'+e.number),'DESCRIPTION:'+escape('Tahmini yayın tarihi. Program değişebilir.'),'END:VEVENT','END:VCALENDAR',''].join('\r\n')}
