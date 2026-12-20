// İzlerim · MUBI / CSV / JSON library import helpers.
// Text-only parsing: HTML is never executed, no URLs are loaded and no account data is read.
import {cleanEntry,keyOf} from './film-model.mjs?v=15';
import {fold,webArchiveHTML} from './film-v4.mjs?v=16';

const ENT={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '};
const decode=s=>String(s??'').replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,(m,c)=>c[0]==='#'?String.fromCodePoint(c[1]==='x'||c[1]==='X'?parseInt(c.slice(2),16):+c.slice(1)):ENT[c.toLowerCase()]??m);
const text=s=>decode(String(s??'').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi,' ').replace(/<[^>]*>/g,'\n')).split('\n').map(x=>x.replace(/\s+/g,' ').trim()).filter(Boolean);
const clip=(s,n=200)=>String(s??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,n);
const yearOf=v=>{const m=/^(1[89]\d{2}|20\d{2})$/.exec(String(v??'').trim());return m?m[1]:''};
const stars=v=>{const n=+v;return Number.isFinite(n)&&n>=0.5&&n<=5?n:0};
const time=v=>{const t=typeof v==='number'?(v<1e12?v*1000:v):Date.parse(v);return Number.isFinite(t)&&t>0&&t<4e12?t:0};
const TR_MONTHS={ocak:0,subat:1,mart:2,nisan:3,mayis:4,haziran:5,temmuz:6,agustos:7,eylul:8,ekim:9,kasim:10,aralik:11,january:0,february:1,march:2,april:3,may:4,june:5,july:6,august:7,september:8,october:9,november:10,december:11};
function dateText(s){const m=/^(\d{1,2})\s+(\p{L}+)\s+(\d{4})$/u.exec(fold(s));if(!m||!(m[2] in TR_MONTHS))return 0;return Date.UTC(+m[3],TR_MONTHS[m[2]],+m[1],12)}
// "/tr/us/films/the-great-dictator" → "the great dictator"; trailing year/director disambiguators stay as hints.
export function slugTitle(slug){return String(slug||'').replace(/-(18|19|20)\d{2}$/,'').replace(/-/g,' ').replace(/\s+/g,' ').trim()}

function addRow(map,row,stats){
 const key=row.slug||fold(row.title)+'|'+row.year;if(!key||key==='|')return;
 const prev=map.get(key);
 if(prev){stats.duplicates++;
  if(row.status==='watched'||prev.status==='watched')prev.status='watched';
  prev.rating||=row.rating;prev.watchedAt=Math.max(prev.watchedAt,row.watchedAt);
  for(const k of ['title','altTitle','year','director','imdbId','tmdbId'])prev[k]||=row[k];
  return;
 }
 map.set(key,row);
}
const row=(o,status)=>({slug:clip(o.slug,160).toLowerCase(),title:clip(o.title),altTitle:clip(o.altTitle),year:yearOf(o.year),director:clip(o.director,160),rating:stars(o.rating),status:stars(o.rating)?'watched':status,watchedAt:time(o.watchedAt)||0,imdbId:/^tt\d{7,12}$/.test(o.imdbId||'')?o.imdbId:null,tmdbId:/^[1-9]\d{0,11}$/.test(String(o.tmdbId??''))?+o.tmdbId:null});

// MUBI JSON (API responses or a page's embedded Next.js data): any object holding film.{title,year}.
function walkJSON(node,out,status,depth=0){
 if(!node||typeof node!=='object'||depth>40)return;
 if(Array.isArray(node)){for(const x of node)walkJSON(x,out,status,depth+1);return}
 const film=node.film&&typeof node.film==='object'?node.film:null;
 if(film&&(film.title||film.original_title)&&(film.year||film.slug)){
  out.push(row({slug:film.slug,title:film.original_title||film.title,altTitle:film.title,year:film.year,director:Array.isArray(film.directors)?film.directors.map(d=>d?.name).filter(Boolean).join(', '):'',rating:node.overall??node.rating??node.score,watchedAt:node.updated_at||node.created_at},node.overall??node.rating?'watched':status));
  return;
 }
 for(const v of Object.values(node))walkJSON(v,out,status,depth+1);
}
// Rendered MUBI profile pages (ratings or watchlist): one <li> per film card.
function parseCards(html,status){
 const out=[];
 for(const part of String(html).split(/<li[\s>]|role="listitem"/i).slice(1)){
  const slug=/href="[^"]*\/films\/([a-z0-9][a-z0-9-]{0,150})(?:["?#/])/i.exec(part)?.[1];if(!slug)continue;
  const alt=decode(/<img[^>]*\salt="([^"]{1,200})"/i.exec(part)?.[1]||'');
  const h3=text(/<h3[^>]*>([\s\S]*?)<\/h3>/i.exec(part)?.[1]||'')[0]||'';
  const lines=text(part),yi=lines.findIndex(x=>yearOf(x));
  const label=/(?:title|aria-label)="(\d(?:[.,]5)?)\s*(?:stars?|yıldız)"|>\s*(\d(?:[.,]5)?)\s*(?:stars?|yıldız)\s*</i.exec(part)?.slice(1).find(Boolean);
  const when=lines.map(dateText).find(Boolean)||lines.map(x=>/^\d{4}-\d{2}-\d{2}$/.test(x)?time(x):0).find(Boolean)||0;
  out.push(row({slug,title:alt||h3,year:yi>=0?lines[yi]:'',director:yi>0?lines[yi-1]:'',rating:label?.replace(',','.'),watchedAt:when},status));
 }
 return out;
}
const embeddedJSON=html=>[...String(html).matchAll(/<script[^>]*type="application\/(?:ld\+)?json"[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>{try{return JSON.parse(decode(m[1]))}catch{return null}}).filter(Boolean);

// CSV (Letterboxd and simple exports): Title/Name, Year, Rating (0–5 or 0–10), IMDb/TMDB id, Status.
export function parseCSV(input){
 const rows=[];let cur=[''],q=false;const s=String(input).replace(/^\uFEFF/,'');
 for(let i=0;i<s.length;i++){const c=s[i];
  if(q){if(c==='"'&&s[i+1]==='"'){cur[cur.length-1]+='"';i++}else if(c==='"')q=false;else cur[cur.length-1]+=c}
  else if(c==='"')q=true;else if(c===','||c===';'||c==='\t')cur.push('');else if(c==='\n'||c==='\r'){if(c==='\r'&&s[i+1]==='\n')i++;rows.push(cur);cur=['']}else cur[cur.length-1]+=c;
  if(rows.length>20000)break;
 }
 rows.push(cur);return rows.filter(r=>r.some(x=>x.trim()));
}
function fromTable(rows,status){
 if(rows.length<2)return [];
 const head=rows[0].map(h=>fold(h)),col=(...names)=>head.findIndex(h=>names.includes(h));
 const t=col('title','name','film','baslik','ad','film adi','original title'),y=col('year','yil','release year'),r=col('rating','puan','your rating','overall','stars'),im=col('imdb','imdb id','imdbid','const'),tm=col('tmdb','tmdb id','tmdbid'),st=col('status','durum'),mu=col('mubi','mubi url','url','link'),wd=col('watched date','date','tarih','date rated','watched at');
 if(t<0&&im<0&&tm<0)return [];
 const scale=r>=0&&rows.slice(1).some(x=>+String(x[r]).replace(',','.')>5)?2:1;
 return rows.slice(1).map(x=>{const raw=+String(x[r]??'').replace(',','.')||0,stv=fold(x[st]||'');
  const explicit=/watchlist|izleyecegim|plan/.test(stv)?'watchlist':/watched|izledim|seen/.test(stv)?'watched':'';
  const o=row({slug:/\/films\/([a-z0-9][a-z0-9-]{0,150})/i.exec(x[mu]??'')?.[1]||'',title:x[t],year:x[y],rating:raw/scale,imdbId:String(x[im]??'').trim(),tmdbId:String(x[tm]??'').trim(),watchedAt:x[wd]},explicit||status);
  if(explicit==='watched')o.status='watched';return o}).filter(o=>o.title||o.imdbId||o.tmdbId);
}

// One entry point for every supported file. status = default for rows without a rating ('watchlist').
export function parseMubiImport(input,{name='',status='watchlist'}={}){
 let source='',rows=[];
 const bytes=input instanceof Uint8Array?input:input instanceof ArrayBuffer?new Uint8Array(input):null;
 let content=bytes?null:String(input??'');
 if(bytes){
  if(new TextDecoder().decode(bytes.subarray(0,8))==='bplist00'||/\.webarchive$/i.test(name)){
   content=webArchiveHTML(bytes);source='archive';
  }else content=new TextDecoder().decode(bytes);
 }
 content=content.replace(/^\uFEFF/,'');
 const isHTML=/<(?:html|li|body|div)[\s>]/i.test(content.slice(0,200000));
 const trimmed=content.trim();
 if(!isHTML&&(trimmed.startsWith('{')||trimmed.startsWith('['))){
  try{const json=JSON.parse(trimmed);source||='json';
   walkJSON(json,rows,status);
   if(!rows.length){const list=Array.isArray(json)?json:json.items||json.films||json.library||json.entries||[];
    if(Array.isArray(list)&&list.length){const keys=[...new Set(list.flatMap(o=>o&&typeof o==='object'?Object.keys(o):[]))];rows=fromTable([keys,...list.map(o=>keys.map(k=>o?.[k]??''))],status)}}
  }catch{throw Error('invalid json')}
 }else if(isHTML){
  source||='html';
  // Page section decides the default: watchlist pages hold planned films, rating cards carry stars.
  const pageStatus=/\/watchlist\b|İzleme Listesi\s*-\s*MUBI|Watchlist\s*-\s*MUBI/i.test(content.slice(0,4000))?'watchlist':status;
  rows=parseCards(content,pageStatus);
  for(const j of embeddedJSON(content))walkJSON(j,rows,pageStatus);
 }else{source='csv';rows=fromTable(parseCSV(content),status)}
 const map=new Map(),stats={duplicates:0};for(const r of rows)addRow(map,r,stats);
 const list=[...map.values()];
 return {rows:list,duplicates:stats.duplicates,source,watched:list.filter(r=>r.status==='watched').length,watchlist:list.filter(r=>r.status==='watchlist').length,rated:list.filter(r=>r.rating).length};
}
// Combine several selected files (ratings page + watchlist page) without duplicates.
export function combineImports(results){
 const map=new Map(),stats={duplicates:0};for(const res of results)for(const r of res.rows)addRow(map,{...r},stats);
 const rows=[...map.values()];return {rows,duplicates:stats.duplicates+results.reduce((a,r)=>a+r.duplicates,0),watched:rows.filter(r=>r.status==='watched').length,watchlist:rows.filter(r=>r.status==='watchlist').length,rated:rows.filter(r=>r.rating).length};
}

// Choose a TMDB movie only when the release year agrees (±1) and the title matches; never guess wildly.
const releaseYear=c=>+String(c.release_date||c.first_air_date||'').slice(0,4)||0;
function titleMatch(c,names){const cand=[c.title,c.original_title,c.name,c.original_name].filter(Boolean).map(fold);
 return names.some(n=>cand.some(t=>t===n||(n.length>=4&&t.length>=4&&(t.startsWith(n)||n.startsWith(t)))))}
export function pickCandidate(rowIn,results,query){
 const y=+rowIn.year||0,names=[rowIn.title,rowIn.altTitle,slugTitle(rowIn.slug),query].filter(Boolean).map(fold);
 const ok=(results||[]).filter(c=>c&&!c.adult&&/^[1-9]\d{0,11}$/.test(String(c.id)));
 const near=ok.filter(c=>!y||!releaseYear(c)?!y:Math.abs(releaseYear(c)-y)<=1);
 const exact=near.filter(c=>titleMatch(c,names));
 if(exact.length)return exact.sort((a,b)=>Math.abs(releaseYear(a)-y)-Math.abs(releaseYear(b)-y)||(b.popularity||0)-(a.popularity||0))[0];
 const wide=ok.filter(c=>y&&releaseYear(c)&&Math.abs(releaseYear(c)-y)<=2&&[c.title,c.original_title,c.name,c.original_name].filter(Boolean).map(fold).some(t=>names.includes(t)));
 if(wide.length===1)return wide[0];
 // Translated titles: accept the top result only if it is also the sole same-year candidate.
 const sameYear=near.filter(c=>releaseYear(c)===y);
 if(y&&sameYear.length===1&&ok[0]===sameYear[0])return sameYear[0];
 return null;
}
export function searchQueries(r){
 const q=[r.title,slugTitle(r.slug),r.altTitle].map(x=>clip(x,120)).filter(x=>x.length>=1);
 // Slugs sometimes append the director ("what-remains-yesim-ustaoglu"): also try without the last two words.
 const s=slugTitle(r.slug).split(' ');if(s.length>3)q.push(s.slice(0,-2).join(' '));
 return [...new Set(q.map(x=>x.trim()).filter(Boolean))];
}

// Merge: new films are added; existing İzlerim status, notes and ratings stay untouched.
// The only enrichment is an empty rating on an already-watched film.
export function mergeMubi(lib,entries){
 const out={...lib};let added=0,kept=0,rated=0;
 for(const raw of entries){const e=cleanEntry(raw);if(!e)continue;const k=keyOf(e.type,e.id),old=out[k];
  if(!old){out[k]=e;added++;continue}
  kept++;
  if(old.status==='watched'&&!old.rating&&e.rating){out[k]={...old,rating:e.rating};rated++}
 }
 return {library:out,added,kept,rated};
}
export function mubiProfileLinks(link){
 const m=/^(?:https?:\/\/)?(?:www\.)?mubi\.com\/(?:([a-z]{2}(?:-[a-z]{2})?)\/)?users\/(\d{1,12})(?:[/?#]|$)/i.exec(String(link||'').trim());
 if(!m)return null;const base='https://mubi.com/'+(m[1]||'tr').toLowerCase()+'/users/'+m[2];
 return {id:m[2],ratings:base,watchlist:base+'/watchlist'};
}

// MUBI public average rating, fetched straight from the visitor's browser (CORS allows it).
export function pickMubiFilm(films,title,altTitle,year){
 const names=[title,altTitle].filter(Boolean).map(fold),y=+year||0;
 const ok=(films||[]).filter(f=>f&&/^[a-z0-9][a-z0-9-]{0,159}$/.test(f.slug||'')&&(!y||Math.abs((+f.year||0)-y)<=1));
 const t=f=>[f.title,f.original_title].filter(Boolean).map(fold);
 return ok.find(f=>t(f).some(v=>names.includes(v)))||ok.find(f=>t(f).some(v=>names.some(n=>n.length>=4&&v.length>=4&&(v.startsWith(n)||n.startsWith(v)))))||(y&&ok.filter(f=>+f.year===y).length===1&&ok[0]&&+ok[0].year===y?ok[0]:null);
}
export function mubiRating(f){const r=Number(f?.average_rating_out_of_ten??(f?.average_rating!=null?f.average_rating*2:NaN));return Number.isFinite(r)&&r>0&&r<=10?{rating:Math.round(r*10)/10,count:Number(f.number_of_ratings)||0,slug:f.slug,url:'https://mubi.com/tr/films/'+f.slug}:null}
export async function fetchMubiRating({title,altTitle,year},fetcher=fetch){
 for(const q of [...new Set([title,altTitle].filter(x=>x&&x.length>=1))]){
  const u=new URL('https://api.mubi.com/v4/search/films');u.searchParams.set('query',q.slice(0,120));u.searchParams.set('page','1');u.searchParams.set('per_page','12');
  const r=await fetcher(u,{headers:{Accept:'application/json',Client:'web','Client-Country':'TR'},credentials:'omit',signal:AbortSignal.timeout(8000)});
  if(!r.ok)throw Object.assign(Error('mubi '+r.status),{status:r.status});
  const f=pickMubiFilm((await r.json())?.films,title,altTitle,year);if(f)return mubiRating(f)||{ok:false};
 }
 return null;
}
