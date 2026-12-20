// Read-only source report. No playback, file names, hashes, URLs, or credentials are retained.
const ENDPOINT='https://torrentio.strem.fun';
const RESOLUTIONS=['4320p','2160p','1440p','1080p','720p','576p','480p','360p','Belirtilmemiş'];
const MAX_ROWS=1000,MAX_BODY=3_000_000;
const tags=(s,patterns)=>patterns.filter(([,re])=>re.test(s)).map(([label])=>label);
const codecs=[['HEVC',/\b(?:HEVC|H[ ._-]?265|x265)\b/i],['H.264',/\b(?:AVC|H[ ._-]?264|x264)\b/i],['AV1',/\bAV1\b/i],['VP9',/\bVP9\b/i]];
const audio=[['Atmos',/\bAtmos\b/i],['TrueHD',/\bTrue[ ._-]?HD\b/i],['DTS-HD',/\bDTS[ ._-]?HD\b/i],['DTS',/\bDTS\b(?![ ._-]?HD)/i],['Dolby Digital Plus',/\b(?:DDP|E[ ._-]?AC3|DD\+)\b/i],['Dolby Digital',/\b(?:AC3|DD)\b/i],['AAC',/\bAAC\b/i],['7.1',/\b7[ .]1\b/],['5.1',/\b5[ .]1\b/],['Stereo',/\bstereo\b/i]];
const languages=[['Türkçe',/\b(?:Turkish|Türkçe|Turkce)\b|🇹🇷/iu],['İngilizce',/\bEnglish\b|🇬🇧|🇺🇸/iu],['İspanyolca',/\bSpanish\b|🇪🇸/iu],['Fransızca',/\bFrench\b|🇫🇷/iu],['Almanca',/\bGerman\b|🇩🇪/iu],['İtalyanca',/\bItalian\b|🇮🇹/iu],['Japonca',/\bJapanese\b|🇯🇵/iu],['Korece',/\bKorean\b|🇰🇷/iu],['Rusça',/\bRussian\b|🇷🇺/iu]];
function quality(s){
 const m=s.match(/(?:^|[^\d])(4320|2160|1440|1080|720|576|480|360)p(?:\b|$)/i);
 if(m)return m[1]+'p';
 if(/\b8k\b/i.test(s))return '4320p';
 if(/\b(?:4k|UHD)\b/i.test(s))return '2160p';
 return 'Belirtilmemiş';
}
function bytes(row,text){
 const n=row?.behaviorHints?.videoSize;
 if(typeof n==='number'&&Number.isFinite(n)&&n>0&&n<=1e15)return n;
 const m=text.match(/\b(\d{1,6}(?:[.,]\d{1,3})?)\s*(GiB|MiB|TiB|GB|MB|TB)\b/i);
 if(!m)return null;
 const value=Number(m[1].replace(',','.')),unit=m[2].toLowerCase();
 const factor=({gb:1e9,mb:1e6,tb:1e12,gib:1024**3,mib:1024**2,tib:1024**4})[unit];
 return Number.isFinite(value)&&value>0&&value*factor<=1e15?Math.round(value*factor):null;
}
export function summarizeReportedSources(body){
 if(!body||!Array.isArray(body.streams))throw Error('source-format');
 const groups=new Map();let count=0;
 for(const row of body.streams.slice(0,MAX_ROWS)){
  if(!row||typeof row!=='object')continue;
  // Ignore playback-only information and errors. Never return text from the upstream response.
  const name=typeof row.name==='string'?row.name.slice(0,1200):'';
  const detail=[row.title,row.description].filter(v=>typeof v==='string').map(v=>v.slice(0,3000)).join(' ');
  const text=name+' '+detail;
  if(!text.trim()||/\b(?:rate.limit|too many requests|addon is disabled|invalid api key|error loading)\b/i.test(text))continue;
  const q=quality(name)!=='Belirtilmemiş'?quality(name):quality(detail);
  const size=bytes(row,detail),group=groups.get(q)||{quality:q,count:0,sized:0,minBytes:null,maxBytes:null,codecs:new Set(),audio:new Set(),languages:new Set()};
  group.count++;count++;
  if(size!==null){group.sized++;group.minBytes=group.minBytes===null?size:Math.min(group.minBytes,size);group.maxBytes=group.maxBytes===null?size:Math.max(group.maxBytes,size)}
  for(const tag of tags(text,codecs))group.codecs.add(tag);
  for(const tag of tags(text,audio))group.audio.add(tag);
  for(const tag of tags(text,languages))group.languages.add(tag);
  groups.set(q,group);
 }
 if(body.streams.length&&!count)throw Error('source-format');
 return {count,partial:body.streams.length>MAX_ROWS,groups:RESOLUTIONS.filter(q=>groups.has(q)).map(q=>{const g=groups.get(q);return {...g,codecs:[...g.codecs],audio:[...g.audio],languages:[...g.languages]}})};
}
export function sourceRequestKey(type,imdbId,season,episode){
 if(!/^tt\d{7,12}$/.test(imdbId||'')||!['movie','tv'].includes(type))throw Error('source-id');
 if(type==='movie')return 'movie/'+imdbId;
 if(!Number.isInteger(season)||season<1||season>1000||!Number.isInteger(episode)||episode<1||episode>10000)throw Error('source-episode');
 return 'series/'+imdbId+':'+season+':'+episode;
}
export async function fetchReportedSources(type,id,season,episode,fetcher=globalThis.fetch){
 const key=sourceRequestKey(type,id,season,episode),controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{
  const r=await fetcher(ENDPOINT+'/stream/'+key+'.json',{method:'GET',headers:{Accept:'application/json'},credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store',signal:controller.signal});
  if(!r.ok)throw Error('source-http-'+r.status);
  if(Number(r.headers?.get('content-length'))>MAX_BODY)throw Error('source-format');
  const body=await r.text();if(body.length>MAX_BODY)throw Error('source-format');
  let parsed;try{parsed=JSON.parse(body)}catch{throw Error('source-format')}
  return summarizeReportedSources(parsed);
 }catch(e){if(controller.signal.aborted||e?.name==='AbortError')throw Error('source-timeout');if(e?.message?.startsWith('source-'))throw e;throw Error('source-network')}
 finally{clearTimeout(timer)}
}
export function sourceErrorMessage(e){
 const c=e?.message;
 return ({'source-id':'IMDb kimliği henüz bulunamadı.','source-episode':'Geçerli sezon ve bölüm numarası seç.','source-timeout':'Kaynak servisi zamanında yanıt vermedi.','source-network':'Kaynak servisine ulaşılamadı.','source-http-429':'Kaynak servisi istek sınırına ulaştı. Bir süre sonra tekrar dene.','source-format':'Kaynak servisi beklenen bilgileri döndürmedi.'})[c]||'Kaynak kontrolü tamamlanamadı. Daha sonra tekrar dene.';
}
