// V4 helpers: no credentials, contact information or add-on URLs are imported.
import {cleanEntry,keyOf,recalculate,todayISO,validDate} from './film-model.mjs?v=9';
export const fold=s=>String(s??'').toLocaleLowerCase('tr-TR').normalize('NFD').replace(/\p{M}/gu,'').replace(/ı/g,'i').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const imdb=s=>typeof s==='string'&&/^tt\d{7,12}$/.test(s)?s:null;
const date=s=>{const t=Date.parse(s);return Number.isFinite(t)&&t>0?t:0};
const safeText=(s,n=200)=>typeof s==='string'?s.slice(0,n):'';
const num=v=>Number.isFinite(+v)?+v:0;
export function parseStremio(json){
 const root=json?.library??json?.data?.library??json?.result?.library??json?.data?.datastore?.library??json?.result??json;
 const rows=Array.isArray(root)?root:root&&typeof root==='object'?Object.values(root):[];
 const map=new Map();let ignored=0,duplicates=0,ambiguous=0;
 for(const wrapper of rows){
  const x=wrapper?.d??wrapper?.data??wrapper;if(!x||typeof x!=='object'){ignored++;continue}
  const id=imdb(x._id)||imdb(x.imdb_id)||imdb(x.id)||imdb(wrapper?._id);
  const type=x.type==='series'||x.type==='tv'?'tv':x.type==='movie'?'movie':null;
  if(!id||!type){ignored++;continue}
  const st=x.state&&typeof x.state==='object'?x.state:{};
  if(x.removed===true&&!(num(st.timesWatched)>0||num(st.flaggedWatched)>0||st.watched)){ignored++;continue}
  const seenAt=date(st.lastWatched)||date(x._mtime)||date(x._ctime),at=date(x._ctime)||seenAt||Date.now();
  const eps={};const watched=st.watched;
  // Import explicit video IDs only. Compressed Stremio bitmaps are order-sensitive:
  // without the original video ordering, they must not mark speculative episodes.
  const compactWatched=typeof watched==='string'&&/^tt\d+:\d+:\d+:\d+:[A-Za-z0-9+/=]+$/.test(watched);
  const explicit=Array.isArray(watched)?watched:Array.isArray(x.watchedEpisodes)?x.watchedEpisodes:[];
  for(const v of explicit){const s=typeof v==='string'?v:v?.id??v?.video_id; const m=/^(tt\d+):(\d+):(\d+)$/.exec(s||'');
   if(m&&m[1]===id&&+m[2]>0&&+m[3]>0)eps[m[2]+'x'+m[3]]=seenAt||at;
  }
  if(type==='tv'&&compactWatched)ambiguous++;
  const completed=type==='movie'&&(num(st.timesWatched)>0||num(st.flaggedWatched)>0||x.watched===true||watched===true);
  const status=completed?'watched':type==='tv'&&(Object.keys(eps).length||num(st.timesWatched)>0||num(st.timeOffset)>0||compactWatched)?'watching':'watchlist';
  const value={imdbId:id,type,title:safeText(x.name||x.title),year:safeText(String(x.year??''),4),status,eps,at,watchedAt:completed?seenAt||at:0,compactWatched};
  const k=type+':'+id,prev=map.get(k);
  if(prev){duplicates++;const order={watchlist:0,watching:1,watched:2};if(order[prev.status]>order[value.status])value.status=prev.status;value.eps={...prev.eps,...value.eps};value.title||=prev.title;value.watchedAt=Math.max(prev.watchedAt,value.watchedAt);value.at=Math.min(prev.at,value.at);value.compactWatched||=prev.compactWatched}
  map.set(k,value);
 }
 return{rows:[...map.values()],ignored,duplicates,ambiguous};
}
export function mergeImported(lib,entries){
 const out={...lib};let added=0,merged=0;
 for(const raw of entries){const e=cleanEntry(raw);if(!e)continue;const k=keyOf(e.type,e.id),old=out[k];
  if(!old){out[k]=e;added++;continue}
  const eps={...e.eps,...old.eps};for(const [k,t]of Object.entries(e.eps))eps[k]=Math.max(t,old.eps?.[k]||0);
  // Keep existing explicit status, favorites, notes, ratings and metadata.
  out[k]={...old,imdbId:old.imdbId||e.imdbId,eps,watchedAt:old.watchedAt||e.watchedAt};
  merged++;
 }
 return{library:out,added,merged};
}
export function providerState(d,today=todayISO()){
 if(!d)return null;
 const tr=d['watch/providers']?.results?.TR;
 const providers=[...new Set(['flatrate','free','ads','rent','buy'].flatMap(k=>(tr?.[k]||[]).map(x=>safeText(x.provider_name,80)).filter(Boolean)))].slice(0,20);
 const release=d.release_date||d.first_air_date;
 const last=d.last_episode_to_air;
 const next=d.next_episode_to_air;
 const known=!!d['watch/providers'];
 return {providers,known,date:validDate(release)?release:null,
  state:providers.length?'available':validDate(release)&&release>today?'upcoming':known?'not-listed':'unknown',
  episode:last&&validDate(last.air_date)&&last.air_date<=today?{id:String(last.id||last.season_number+'x'+last.episode_number),number:last.episode_number,season:last.season_number,date:last.air_date}:null,
  next:next&&validDate(next.air_date)?{date:next.air_date,season:next.season_number,number:next.episode_number}:null};
}
export function trackChanges(previous,next,entry,today=todayISO()){
 if(!next)return[];const notes=[];const k=keyOf(entry.type,entry.id);
 const add=(suffix,title,description)=>notes.push({id:k+':'+suffix,key:k,title,description,time:Date.now()});
 if(next.providers.length&&(!previous?.providers?.length))add('available:'+next.providers.join('|'),entry.title,'Türkiye’de listelenen yayın seçenekleri: '+next.providers.join(', '));
 if(next.date===today&&previous?.checkedDate!==today)add('release:'+today,entry.title,'TMDB yayın tarihi bugün.');
 if(next.episode&&previous&&next.episode.id!==previous.episode?.id&&(!previous.episode?.date||next.episode.date>=previous.episode.date))add('ep:'+next.episode.id,entry.title,'Yayınlanan bölüm: S'+next.episode.season+' B'+next.episode.number);
 return notes;
}
export function rankedPersonal(items,lib){
 const taste=new Map();
 for(const e of Object.values(lib))if(e.status==='watched'||e.rating>=7||e.status==='watching'){
  const weight=e.rating?Math.max(-2,e.rating-5):1;for(const id of e.genreIds||[])taste.set(id,(taste.get(id)||0)+weight)
 }
 const score=e=>(e.genreIds||[]).reduce((n,id)=>n+(taste.get(id)||0),0)+num(e.vote)/4;
 return [...new Map(items.filter(e=>!lib[keyOf(e.type,e.id)]).map(e=>[keyOf(e.type,e.id),e])).values()].sort((a,b)=>score(b)-score(a));
}
export function pairExport(lib){return{format:'izlerim-ortak-liste',version:1,items:Object.values(lib).filter(e=>e.status==='watchlist').map(e=>({type:e.type,id:e.id,title:e.title,year:e.year,poster:e.poster,vote:e.vote,genreIds:e.genreIds}))}}
export function parsePair(raw){
 if(raw?.format!=='izlerim-ortak-liste'||!Array.isArray(raw.items))throw Error('invalid');
 return [...new Map(raw.items.slice(0,5000).map(x=>cleanEntry(x)).filter(Boolean).map(x=>[keyOf(x.type,x.id),x])).values()];
}
export function pairMatches(lib,partner){
 return partner.filter(e=>lib[keyOf(e.type,e.id)]?.status==='watchlist').map(e=>lib[keyOf(e.type,e.id)]);
}
// Conservative filename match for the user's own authorized media, not a source search.
export function personalMediaMatches(rows,lib){
 const matches={};for(const e of Object.values(lib)){
  const names=[e.title,e.originalTitle].map(fold).filter(x=>x.length>=5);
  matches[keyOf(e.type,e.id)]=rows.some(r=>r.download_finished===true&&names.some(n=>(' '+fold(r.name)+' ').includes(' '+n+' '))&&(!e.year||fold(r.name).split(' ').includes(e.year)));
 }
 return matches;
}
