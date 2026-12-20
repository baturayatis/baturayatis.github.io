// V4 helpers: no credentials, contact information or add-on URLs are imported.
import {cleanEntry,keyOf,recalculate,todayISO,validDate} from './film-model.mjs?v=15';
export const fold=s=>String(s??'').toLocaleLowerCase('tr-TR').normalize('NFD').replace(/\p{M}/gu,'').replace(/ı/g,'i').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const imdb=s=>typeof s==='string'&&/^tt\d{7,12}$/.test(s)?s:null;
const date=s=>{const t=Date.parse(s);return Number.isFinite(t)&&t>0?t:0};
const safeText=(s,n=200)=>typeof s==='string'?s.slice(0,n):'';
const num=v=>Number.isFinite(+v)?+v:0;
const mediaType=t=>['series','tv','show'].includes(String(t).toLowerCase())?'tv':['movie','film'].includes(String(t).toLowerCase())?'movie':null;
const idFromRecord=(x,key)=>imdb(x?.__id)||imdb(x?._id)||imdb(x?.imdb_id)||imdb(x?.imdbId)||imdb(x?.id)||imdb(key);
const idFromPoster=s=>typeof s==='string'?imdb(/\/(tt\d{7,12})(?:\/|\.|$)/.exec(s)?.[1]):null;
const recordObject=x=>{if(typeof x==='string'){if(imdb(x))return {__id:x};try{const p=JSON.parse(x);return p&&typeof p==='object'&&!Array.isArray(p)?p:null}catch{return null}}return x&&typeof x==='object'&&!Array.isArray(x)?x:null};
// Only inspect explicit library containers, not unrelated add-ons, profile fields or credentials.
function libraryRoot(json){
 const containers=[json?.library,json?.libraryItems,json?.library_items,json?.data?.library,json?.data?.libraryItems,json?.data?.library_items,json?.result?.library,json?.result?.libraryItems,json?.data?.datastore?.library,json?.datastore?.library,json?.result?.data?.library,json?.result?.data?.libraryItems,json?.result?.datastore?.library];
 const present=containers.find(x=>x!==undefined&&x!==null);if(present!==undefined)return present;
 if(Array.isArray(json))return json;
 if(json&&typeof json==='object'&&Object.keys(json).some(k=>imdb(k)))return json;
 if(Array.isArray(json?.result))return json.result;
 if(Array.isArray(json?.data))return json.data;
 return null;
}
function libraryPairs(root){
 if(typeof root==='string'){try{root=JSON.parse(root)}catch{return[]}}
 if(Array.isArray(root))return root.map(x=>[null,x]);
 if(!root||typeof root!=='object')return[];
 // Some storage/API exports wrap library rows under items, entries, data or result.
 for(const k of ['items','entries','data','result','records','libraryItems','library_items'])if(root[k]&&typeof root[k]==='object')return libraryPairs(root[k]);
 if(idFromRecord(root,null))return [[null,root]];
 return Object.entries(root);
}
export function parseStremio(json){
 const map=new Map();let ignored=0,duplicates=0,ambiguous=0,missingMetadata=0,mismatched=0,rawCount=0;
 for(const [key,raw] of libraryPairs(libraryRoot(json))){
  rawCount++;
  const wrapper=recordObject(raw);if(!wrapper){ignored++;continue}
  let x=recordObject(wrapper.d??wrapper.data??wrapper.value??wrapper.item??wrapper)||wrapper;
  // Stremio's export stores MongoDB _id and IMDb __id on the outer row.
  // On mismatching nested data trust the explicit outer identity only, never its incorrect title/progress.
  const outer=idFromRecord(wrapper,key),inner=idFromRecord(x,null)||idFromPoster(x.poster);
  const id=outer||inner;if(!id){ignored++;continue}
  const mismatch=!!(outer&&inner&&outer!==inner);if(mismatch){mismatched++;x={}}
  const type=mediaType(x.type??x.media_type??wrapper.type??wrapper.media_type);
  const st=x.state&&typeof x.state==='object'?x.state:{};
  const history=num(st.timesWatched)>0||num(st.flaggedWatched)>0||num(st.timeOffset)>0||num(st.overallTimeWatched)>0||num(st.timeWatched)>0||!!st.watched||x.watched===true;
  if(x.removed===true&&!history){ignored++;continue}
  const seenAt=date(st.lastWatched)||date(x._mtime)||date(wrapper._mtime)||date(x._ctime),at=date(x._ctime)||seenAt||Date.now();
  const eps={};const watched=st.watched;
  const compactWatched=typeof watched==='string'&&/^tt\d+:\d+:\d+:\d+:[A-Za-z0-9+/=]+$/.test(watched);
  const explicit=Array.isArray(watched)?watched:Array.isArray(x.watchedEpisodes)?x.watchedEpisodes:[];
  for(const v of explicit){const s=typeof v==='string'?v:v?.id??v?.video_id; const m=/^(tt\d+):(\d+):(\d+)$/.exec(s||'');
   if(m&&m[1]===id&&+m[2]>0&&+m[3]>0)eps[m[2]+'x'+m[3]]=seenAt||at;
  }
  if(type==='tv'&&compactWatched)ambiguous++;
  const completed=type==='movie'&&(num(st.timesWatched)>0||num(st.flaggedWatched)>0||x.watched===true||watched===true);
  const status=completed?'watched':type==='tv'&&(Object.keys(eps).length||history||compactWatched)?'watching':'watchlist';
  const metadataMissing=!type||mismatch||!x.state;if(metadataMissing)missingMetadata++;
  const value={imdbId:id,type,title:safeText(x.name||x.title),year:safeText(String(x.year??''),4),status,eps,at,watchedAt:completed?seenAt||at:0,compactWatched};
  const prev=map.get(id);
  if(prev){duplicates++;const order={watchlist:0,watching:1,watched:2};if(order[prev.status]>order[value.status])value.status=prev.status;value.eps={...prev.eps,...value.eps};value.type||=prev.type;value.title||=prev.title;value.year||=prev.year;value.watchedAt=Math.max(prev.watchedAt,value.watchedAt);value.at=Math.min(prev.at,value.at);value.compactWatched||=prev.compactWatched}
  map.set(id,value);
 }
 return{rows:[...map.values()],ignored,duplicates,ambiguous,missingMetadata,mismatched,rawCount};
}
// A saved Stremio library HTML or copied library links: parse text only, never execute HTML, load URLs or read browser session data.
export function parseStremioLinks(text){
 const rows=[];let match;
 const re=/(?:#\/|https?:\/\/web\.stremio\.com\/(?:#\/)?|(?:^|[\s"'=])\/?)(?:detail|details)\/(movie|series|tv)\/(tt\d{7,12})(?!\d)/gi;
 const input=String(text??'');while((match=re.exec(input)))rows.push({_id:match[2].toLowerCase(),type:match[1].toLowerCase()});
 return parseStremio(rows);
}
// Read Safari's property-list archive without opening HTML or touching subresources.
// The binary decoder traverses only WebMainResource, and limits all offsets and lengths.
const WEBARCHIVE_HTML_MAX=20*1024*1024;
function binaryArchiveMain(bytes){
 const tail=bytes.length-32;if(tail<8)throw Error('truncated archive');
 const read=(at,n,limit=bytes.length)=>{if(!Number.isSafeInteger(at)||n<1||n>8||at<0||at+n>limit)throw Error('invalid plist offset');let v=0;for(let i=0;i<n;i++){v=v*256+bytes[at+i];if(!Number.isSafeInteger(v))throw Error('plist overflow')}return v};
 const offsetSize=bytes[tail+6],refSize=bytes[tail+7],count=read(tail+8,8),top=read(tail+16,8),table=read(tail+24,8);
 if(!count||count>1000000||top>=count||table<8||table>tail||!offsetSize||offsetSize>8||!refSize||refSize>8||count*offsetSize>tail-table)throw Error('invalid plist table');
 const offset=id=>{if(id<0||id>=count)throw Error('invalid plist reference');const at=read(table+id*offsetSize,offsetSize,tail);if(at<8||at>=table)throw Error('invalid plist object');return at};
 const object=id=>{const at=offset(id),marker=bytes[at],kind=marker>>4;let len=marker&15,start=at+1;
  if(len===15){if(start>=table||bytes[start]>>4!==1||(bytes[start]&15)>3)throw Error('invalid plist length');const n=2**(bytes[start++]&15);len=read(start,n,table);start+=n}
  return{kind,len,start};
 };
 const span=(start,len)=>{if(!Number.isSafeInteger(len)||len<0||start<8||start+len>table)throw Error('invalid plist object size');return bytes.subarray(start,start+len)};
 const string=id=>{const {kind,len,start}=object(id);if(len>1048576||![5,6,7].includes(kind))throw Error('invalid plist string');return new TextDecoder(kind===6?'utf-16be':'utf-8').decode(span(start,len*(kind===6?2:1)))};
 const lookup=(id,key)=>{const {kind,len,start}=object(id);if(kind!==13||len>10000)throw Error('invalid plist dictionary');span(start,len*refSize*2);
  for(let i=0;i<len;i++){const k=read(start+i*refSize,refSize,table);if(string(k)===key)return read(start+(len+i)*refSize,refSize,table)}return null;
 };
 const main=lookup(top,'WebMainResource');if(main===null)throw Error('missing main resource');
 const resource=lookup(main,'WebResourceData');if(resource===null)throw Error('missing main HTML');
 const mime=lookup(main,'WebResourceMIMEType');if(mime!==null&&!/^(text\/html|application\/xhtml\+xml)(?:;|$)/i.test(string(mime)))throw Error('not an HTML archive');
 const encoding=lookup(main,'WebResourceTextEncodingName'),{kind,len,start}=object(resource);
 if(kind!==4||len>WEBARCHIVE_HTML_MAX)throw Error('invalid main HTML');
 return decodeArchiveHTML(span(start,len),encoding===null?'utf-8':string(encoding));
}
function decodeArchiveHTML(bytes,encoding){
 try{return new TextDecoder(encoding||'utf-8').decode(bytes)}catch{return new TextDecoder('utf-8').decode(bytes)}
}
function xmlArchiveMain(bytes){
 const xml=new TextDecoder('utf-8').decode(bytes),main=/<key>\s*WebMainResource\s*<\/key>\s*<dict>([\s\S]*?)<\/dict>/i.exec(xml)?.[1];
 if(!main)throw Error('missing main resource');
 const field=key=>new RegExp('<key>\\s*'+key+'\\s*</key>\\s*<string>([^<]*)</string>','i').exec(main)?.[1];
 const mime=field('WebResourceMIMEType');if(mime&&!/^(text\/html|application\/xhtml\+xml)(?:;|$)/i.test(mime))throw Error('not an HTML archive');
 const value=/<key>\s*WebResourceData\s*<\/key>\s*<data>([\s\S]*?)<\/data>/i.exec(main)?.[1]?.replace(/\s/g,'');
 if(!value||value.length>Math.ceil(WEBARCHIVE_HTML_MAX/3)*4||!/^[A-Za-z0-9+/]*={0,2}$/.test(value))throw Error('invalid main HTML');
 const raw=atob(value);if(raw.length>WEBARCHIVE_HTML_MAX)throw Error('main HTML too large');
 return decodeArchiveHTML(Uint8Array.from(raw,c=>c.charCodeAt(0)),field('WebResourceTextEncodingName'));
}
export function webArchiveHTML(input){
 const bytes=input instanceof Uint8Array?input:new Uint8Array(input);
 if(bytes.length<8||bytes.length>150*1024*1024)throw Error('invalid webarchive size');
 const magic=new TextDecoder().decode(bytes.subarray(0,8));
 return magic==='bplist00'?binaryArchiveMain(bytes):xmlArchiveMain(bytes);
}
export function parseStremioWebArchive(input){return parseStremioLinks(webArchiveHTML(input))}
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
 const matches={},prepared=rows.filter(r=>r?.download_finished===true).map(r=>fold(r.name));
 for(const e of Object.values(lib)){
  const names=[e.title,e.originalTitle].map(fold).filter(x=>x.length>=5);
  matches[keyOf(e.type,e.id)]=prepared.some(name=>names.some(n=>(' '+name+' ').includes(' '+n+' '))&&(!e.year||name.split(' ').includes(String(e.year))));
 }
 return matches;
}
// TorBox API keys remain in memory; only read the user's own list, never return links or raw API responses.
export function parseTorboxLibrary(raw){
 const rows=Array.isArray(raw)?raw:raw?.success===true&&Array.isArray(raw.data)?raw.data:null;
 if(!rows||rows.length>10000||rows.some(r=>!r||typeof r.name!=='string')||(rows.length&&!rows.some(r=>typeof r.download_finished==='boolean')))throw Error('torbox-format');
 return rows.map(r=>({name:r.name.slice(0,1000),download_finished:r.download_finished===true}));
}
export async function fetchTorboxLibrary(key,fetcher=globalThis.fetch){
 const token=String(key??'').trim().replace(/^Bearer\s+/i,'').trim();
 if(!token||/\s/.test(token))throw Error('torbox-key');
 const request=async(path)=>{
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  try{
   const response=await fetcher('https://api.torbox.app/v1/api/'+path,{method:'GET',headers:{Authorization:'Bearer '+token,Accept:'application/json'},credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',redirect:'error',signal:controller.signal});
   if(!response.ok)throw Error('torbox-http-'+response.status);
   let body;try{body=await response.json()}catch{throw Error('torbox-format')}
   if(body?.success===false)throw Error('torbox-api');
   return body;
  }catch(e){if(controller.signal.aborted||e?.name==='TimeoutError'||e?.name==='AbortError')throw Error('torbox-timeout');if(e?.message?.startsWith('torbox-'))throw e;throw Error('torbox-network')}
  finally{clearTimeout(timer)}
 };
 const rows=[];let endpoint='downloads/mylist';
 for(let offset=0;offset<10000;offset+=1000){
  const query='?files=false&limit=1000&offset='+offset;let body;
  try{body=await request(endpoint+query)}catch(e){if(offset===0&&e.message==='torbox-http-404'){endpoint='torrents/mylist';body=await request(endpoint+query)}else throw e}
  const page=parseTorboxLibrary(body);rows.push(...page);
  if(page.length<1000)return {rows,partial:false};
 }
 return {rows,partial:true};
}
export function torboxErrorMessage(e){
 const code=e?.message;
 return ({
  'torbox-key':'API anahtarı boş veya hatalı biçimde. TorBox Ayarlar → API Key bölümünden anahtarı kopyala.',
  'torbox-http-401':'TorBox anahtarı kabul etmedi (401). TorBox Ayarlar → API Key bölümünden güncel anahtarı kopyala.',
  'torbox-http-403':'TorBox bu isteğe erişim vermedi (403). Hesap izinlerini ve üyelik durumunu kontrol et.',
  'torbox-http-422':'TorBox isteğin biçimini reddetti (422). Resmî API ekranından JSON liste aktarımını kullanabilirsin.',
  'torbox-http-429':'TorBox istek sınırına ulaşıldı (429). Biraz bekleyip yeniden dene.',
  'torbox-timeout':'TorBox 15 saniyede yanıt vermedi. Tekrar dene veya JSON liste aktarımını kullan.',
  'torbox-network':'TorBox’a tarayıcıdan ulaşılamadı. Ağ sorunu veya tarayıcılar arası erişim (CORS) engeli olabilir. Aşağıdaki resmî API ekranından JSON aktarabilirsin.',
  'torbox-format':'TorBox beklenen liste biçimini döndürmedi. Geçerli bir TorBox JSON liste yanıtı kullan.',
  'torbox-api':'TorBox isteği tamamlayamadı. Resmî API ekranından hesabını kontrol et.'
 })[code]||( /^torbox-http-\d{3}$/.test(code||'')?'TorBox HTTP '+code.slice(-3)+' hatası verdi. Tekrar dene.':'TorBox kontrolü tamamlanamadı. Tekrar dene.');
}

// Read-only tracking view: filter and page without changing library entries or tracking records.
export function trackingPage(entries,tracked={},view={},personalMatches={}){
 const query=fold(view.query),words=query.split(' ').filter(Boolean);
 const items=entries.filter(e=>e.status!=='watched'||e.type==='tv');
 const matched=items.filter(e=>{
  const key=keyOf(e.type,e.id),st=tracked[key],state=st?.state||'unchecked';
  if(view.type&&view.type!=='all'&&view.type!==e.type)return false;
  if(view.state&&view.state!=='all'){
   if(view.state==='personal'){if(!personalMatches[key])return false}
   else if(state!==view.state)return false;
  }
  const title=fold([e.title,e.originalTitle,e.year].filter(Boolean).join(' '));
  return words.every(word=>title.includes(word));
 });
 matched.sort((a,b)=>{
  if(view.sort==='title')return String(a.title||'').localeCompare(String(b.title||''),'tr');
  if(view.sort==='recent')return (b.at||0)-(a.at||0);
  return (tracked[keyOf(b.type,b.id)]?.time||0)-(tracked[keyOf(a.type,a.id)]?.time||0);
 });
 const size=[12,24,48].includes(+view.size)?+view.size:12,pages=Math.max(1,Math.ceil(matched.length/size));
 const page=Math.max(1,Math.min(pages,Math.floor(Number(view.page)||1))),start=(page-1)*size;
 return {total:items.length,count:matched.length,page,pages,size,start,rows:matched.slice(start,start+size)};
}
