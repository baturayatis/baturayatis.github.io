// İzlerim: read-only server-side TMDB/OMDb proxy.
// Configure TMDB_TOKEN and optionally OMDB_KEY as encrypted Worker secrets.
const ORIGIN='https://baturayatis.github.io';
/** @type {Array<[RegExp,string[]]>} */
const allowedRoutes=[
 [/^\/configuration$/,[]],
 [/^\/trending\/all\/week$/,[]],
 [/^\/movie\/(now_playing|upcoming)$/,['region','page']],
 [/^\/tv\/on_the_air$/,['page']],
 [/^\/search\/(movie|tv|person)$/,['query','page','include_adult','year','first_air_date_year','primary_release_year']],
 [/^\/find\/(?:tt\d{7,12}|[1-9]\d{0,9})$/,['external_source']],
 [/^\/discover\/(movie|tv)$/,['sort_by','include_adult','page','with_genres','watch_region','with_watch_providers','vote_average.gte','vote_count.gte','primary_release_year','first_air_date_year','with_runtime.lte']],
 [/^\/genre\/(movie|tv)\/list$/,[]],
 [/^\/watch\/providers\/(movie|tv)$/,['watch_region']],
 [/^\/(movie|tv)\/[1-9]\d{0,11}$/,['append_to_response']],
 [/^\/(movie|tv)\/[1-9]\d{0,11}\/recommendations$/,['page']],
 [/^\/tv\/[1-9]\d{0,11}\/season\/\d{1,4}$/,[]],
 [/^\/person\/[1-9]\d{0,11}$/,['append_to_response']],
];
const validParam=(k,v)=>({
 language:/^(tr-TR|en-US)$/,
 page:/^(?:[1-9]|[1-9]\d|[1-4]\d{2}|500)$/,
 include_adult:/^false$/,
 region:/^TR$/,
 watch_region:/^TR$/,
 sort_by:/^(popularity\.desc|vote_average\.desc|primary_release_date\.desc|first_air_date\.desc)$/,
 with_genres:/^[1-9]\d{0,6}$/,
 with_watch_providers:/^[1-9]\d{0,6}$/,
 'vote_average.gte':/^(?:[0-9](?:\.\d{1,2})?|10)$/,
 'vote_count.gte':/^\d{1,6}$/,
 primary_release_year:/^\d{4}$/,
 first_air_date_year:/^\d{4}$/,
 'with_runtime.lte':/^\d{1,3}$/,
 append_to_response:/^(?:(?:credits|videos|watch\/providers|external_ids|recommendations|combined_credits)(?:,|$))+$/,
 query:/^[^\u0000-\u001f\u007f]{2,120}$/,
 external_source:/^(imdb_id|tvdb_id)$/,
 year:/^\d{4}$/,
}[k]?.test(v)??false);
export function normalizeRequest(url){
 const type=url.searchParams.get('service')||'tmdb';
 if(type==='health')return {type,params:new URLSearchParams()};
 if(type==='omdb'){
  const id=url.searchParams.get('imdb')||'';
  if(!/^tt\d{7,12}$/.test(id)||[...url.searchParams.keys()].some(k=>!['service','imdb'].includes(k)))throw Error('invalid request');
  return {type,params:new URLSearchParams({i:id})};
 }
 if(type==='mubi'){
  const title=url.searchParams.get('title')||'',year=url.searchParams.get('year')||'',slug=url.searchParams.get('slug')||'';
  if([...url.searchParams.keys()].some(k=>!['service','title','year','slug'].includes(k))||url.searchParams.getAll('title').length>1)throw Error('invalid request');
  if(!/^[^\u0000-\u001f\u007f]{1,120}$/.test(title)||(year&&!/^(18|19|20)\d{2}$/.test(year))||(slug&&!/^[a-z0-9][a-z0-9-]{0,159}$/.test(slug)))throw Error('invalid parameter');
  return {type,params:new URLSearchParams({title,year,slug})};
 }
 if(type==='seriesgraph'){
  const id=url.searchParams.get('id')||'';
  if(!/^[1-9]\d{0,11}$/.test(id)||[...url.searchParams.keys()].some(k=>!['service','id'].includes(k)))throw Error('invalid request');
  return {type,params:new URLSearchParams({id})};
 }
 if(type==='rt'){
  const title=url.searchParams.get('title')||'',year=url.searchParams.get('year')||'';
  if([...url.searchParams.keys()].some(k=>!['service','title','year'].includes(k))||url.searchParams.getAll('title').length>1)throw Error('invalid request');
  if(!/^[^\u0000-\u001f\u007f]{1,120}$/.test(title)||(year&&!/^(18|19|20)\d{2}$/.test(year)))throw Error('invalid parameter');
  return {type,params:new URLSearchParams({title,year})};
 }
 if(type!=='tmdb')throw Error('invalid service');
 const path=url.searchParams.get('path')||'',rule=allowedRoutes.find(([rx])=>rx.test(path));
 if(!rule)throw Error('invalid route');
 const params=new URLSearchParams({language:'tr-TR'});
 for(const [k,v] of url.searchParams.entries()){
  if(k==='path'||k==='service')continue;
  if((k!=='language'&&!rule[1].includes(k))||url.searchParams.getAll(k).length!==1||!validParam(k,v))throw Error('invalid parameter');
  params.set(k,v);
 }
 if(path.startsWith('/search/')){if(!params.has('query'))throw Error('query required');params.set('include_adult','false')}
 if(path.startsWith('/discover/'))params.set('include_adult','false');
 params.sort();
 return {type,path,params};
}
const headers=(origin,extra={})=>({'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin','X-Content-Type-Options':'nosniff',...extra});
const reply=(o,status=200,origin=ORIGIN,extra={})=>new Response(JSON.stringify(o),{status,headers:headers(origin,{'Cache-Control':'no-store',...extra})});
const localBudget=new Map();
async function allow(request,env){
 const ip=request.headers.get('CF-Connecting-IP')||'unknown';
 if(env.RATE_LIMITER){const r=await env.RATE_LIMITER.limit({key:ip});return !!r.success}
 // Fallback only for isolated manual deployments: approximate per-isolate limit.
 const minute=Math.floor(Date.now()/60000),prev=localBudget.get(ip);
 if(localBudget.size>3000)localBudget.clear();
 const value=prev?.minute===minute?prev:{minute,count:0};value.count++;localBudget.set(ip,value);
 return value.count<=120;
}
// MUBI public film rating (average out of 10). Read-only; only fixed mubi.com hosts, no account data.
const MUBI_HEADERS={Accept:'application/json','Client':'web','Client-Country':'TR','Accept-Language':'en'};
const fold=s=>String(s??'').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/ı/g,'i').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
function mubiFilms(node,out=[],depth=0){
 if(!node||typeof node!=='object'||depth>12||out.length>200)return out;
 if(Array.isArray(node)){for(const x of node)mubiFilms(x,out,depth+1);return out}
 if(typeof node.slug==='string'&&(node.title||node.original_title)&&node.year)out.push(node);
 else for(const v of Object.values(node))mubiFilms(v,out,depth+1);
 return out;
}
const ratingOf=f=>{const r=Number(f?.average_rating_out_of_ten??(f?.average_rating!=null?f.average_rating*2:NaN));return Number.isFinite(r)&&r>0&&r<=10?{rating:Math.round(r*10)/10,count:Number(f.number_of_ratings)||0}:null};
export function pickMubiFilm(films,title,year){
 const t=fold(title),y=+year||0;
 const ok=films.filter(f=>/^[a-z0-9][a-z0-9-]{0,159}$/.test(f.slug)&&(!y||Math.abs((+f.year||0)-y)<=1));
 return ok.find(f=>[f.title,f.original_title].some(x=>fold(x)===t))||ok.find(f=>[f.title,f.original_title].some(x=>{const v=fold(x);return v&&t&&(v.startsWith(t)||t.startsWith(v))}))||(y&&ok.length===1?ok[0]:null);
}
export function mubiRatingFromHTML(html){
 const avg=/"average_rating_out_of_ten"\s*:\s*([\d.]+)/.exec(html)?.[1],n=/"number_of_ratings"\s*:\s*(\d+)/.exec(html)?.[1];
 if(avg)return ratingOf({average_rating_out_of_ten:avg,number_of_ratings:n});
 const json=/<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i.exec(html)?.[1];
 if(json){try{const f=mubiFilms(JSON.parse(json)).find(ratingOf);if(f)return ratingOf(f)}catch{}}
 const aria=/rating[^<>]{0,40}?(\d{1,2}(?:[.,]\d)?)\s*\/\s*10/i.exec(html);
 return aria?ratingOf({average_rating_out_of_ten:aria[1].replace(',','.')}):null;
}
async function mubiLookup(params,upstreamFetch){
 const title=params.get('title'),year=params.get('year');let slug=params.get('slug'),hit=null;
 const get=async(u,json=true)=>{const r=await upstreamFetch(u,{method:'GET',headers:json?MUBI_HEADERS:{Accept:'text/html','Accept-Language':'en'},redirect:'follow',signal:AbortSignal.timeout(10000)});if(!r.ok)throw Object.assign(Error('mubi '+r.status),{status:r.status});const body=await r.text();if(body.length>3_000_000)throw Error('too large');return body};
 if(!slug){
  try{const u=new URL('https://api.mubi.com/v4/search/films');u.searchParams.set('query',title);u.searchParams.set('page','1');u.searchParams.set('per_page','12');hit=pickMubiFilm(mubiFilms(JSON.parse(await get(u.toString()))),title,year)}catch{}
  if(!hit){try{const u=new URL('https://mubi.com/en/search/films');u.searchParams.set('query',title);const html=await get(u.toString(),false);const data=/<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i.exec(html)?.[1];if(data)hit=pickMubiFilm(mubiFilms(JSON.parse(data)),title,year)}catch{}}
  slug=hit?.slug;
 }
 if(!slug)return {ok:false};
 let score=ratingOf(hit);
 if(!score){try{score=mubiFilms(JSON.parse(await get('https://api.mubi.com/v4/films/'+slug))).map(ratingOf).find(Boolean)||null}catch{}}
 if(!score){try{score=mubiRatingFromHTML(await get('https://mubi.com/en/films/'+slug,false))}catch{}}
 return {ok:!!score,slug,url:'https://mubi.com/tr/films/'+slug,...(score||{})};
}
// Rotten Tomatoes audience (Popcornmeter) + critics score from the public film page. Read-only, fixed host.
export function rtSearchRows(html){
 return String(html).split('<search-page-media-row').slice(1,40).map(part=>{const head=part.slice(0,part.indexOf('>'));const slug=/href="https:\/\/www\.rottentomatoes\.com\/m\/([a-z0-9_]{1,120})"/i.exec(part)?.[1];const name=/slot="title"[^>]*>\s*([^<]{1,200}?)\s*</i.exec(part)?.[1]||'';return {slug,year:/release-year="(\d{4})"/.exec(head)?.[1]||'',title:name.replace(/&amp;/g,'&').replace(/&#39;|&apos;/g,"'")}}).filter(r=>r.slug);
}
export function rtPickRow(rows,title,year){const t=fold(title),y=+year||0;const ok=rows.filter(r=>!y||Math.abs((+r.year||0)-y)<=1);return ok.find(r=>fold(r.title)===t)||(y?ok.find(r=>+r.year===y&&(fold(r.title).startsWith(t)||t.startsWith(fold(r.title)))):null)||null}
export function rtScores(html){
 const j=/<script[^>]*id="media-scorecard-json"[^>]*>([\s\S]*?)<\/script>/i.exec(html)?.[1];if(!j)return null;
 let d;try{d=JSON.parse(j)}catch{return null}
 const pct=v=>{const n=parseInt(String(v||''),10);return Number.isFinite(n)&&n>=0&&n<=100?n:null};
 const audience=pct(d.audienceScore?.scorePercent),critics=pct(d.criticsScore?.scorePercent);
 return audience===null&&critics===null?null:{audience,critics,audienceCount:String(d.audienceScore?.bandedRatingCount||'').slice(0,40)};
}
async function rtLookup(params,upstreamFetch){
 const title=params.get('title'),year=params.get('year');
 const get=async u=>{const r=await upstreamFetch(u,{method:'GET',headers:{Accept:'text/html','Accept-Language':'en-US'},redirect:'follow',signal:AbortSignal.timeout(10000)});if(!r.ok)throw Object.assign(Error('rt '+r.status),{status:r.status});const b=await r.text();if(b.length>4_000_000)throw Error('too large');return b};
 const u=new URL('https://www.rottentomatoes.com/search');u.searchParams.set('search',title);
 const row=rtPickRow(rtSearchRows(await get(u.toString())),title,year);if(!row)return {ok:false};
 const sc=rtScores(await get('https://www.rottentomatoes.com/m/'+row.slug));
 return sc?{ok:true,url:'https://www.rottentomatoes.com/m/'+row.slug,...sc}:{ok:false};
}

// ---- Web push: payload-less pushes + per-subscription inbox (no message encryption needed) ----
const PUSH_HOST=/^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)$/;
const b64u=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const subId=async endpoint=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(endpoint)))].slice(0,16).map(x=>x.toString(16).padStart(2,'0')).join('');
const trToday=(now=Date.now())=>new Date(now+3*3600e3).toISOString().slice(0,10);
export function validEndpoint(e){try{const u=new URL(e);return u.protocol==='https:'&&PUSH_HOST.test(u.hostname)&&e.length<1000}catch{return false}}
async function vapid(env){
 let k=await env.PUSH.get('vapid',{type:'json'});
 if(!k){const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);k={jwk:await crypto.subtle.exportKey('jwk',pair.privateKey),pub:b64u(await crypto.subtle.exportKey('raw',pair.publicKey))};await env.PUSH.put('vapid',JSON.stringify(k))}
 return k;
}
export async function vapidJWT(k,endpoint,now=Date.now()){
 const enc=o=>b64u(new TextEncoder().encode(JSON.stringify(o)));
 const unsigned=enc({typ:'JWT',alg:'ES256'})+'.'+enc({aud:new URL(endpoint).origin,exp:Math.floor(now/1000)+12*3600,sub:'https://baturayatis.github.io/film/'});
 const key=await crypto.subtle.importKey('jwk',k.jwk,{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
 const sig=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,new TextEncoder().encode(unsigned));
 return unsigned+'.'+b64u(sig);
}
async function sendPush(env,endpoint,upstreamFetch=fetch){
 const k=await vapid(env),jwt=await vapidJWT(k,endpoint);
 const r=await upstreamFetch(endpoint,{method:'POST',headers:{TTL:'86400',Urgency:'normal','Content-Length':'0',Authorization:'vapid t='+jwt+', k='+k.pub},signal:AbortSignal.timeout(10000)});
 return r.status;
}
async function readJSON(request,max=20000){const t=await request.text();if(t.length>max)throw Error('too large');return JSON.parse(t)}
export async function pushHandler(request,env,url,upstreamFetch=fetch){
 if(!env.PUSH)return reply({error:'push not configured'},503);
 const svc=url.searchParams.get('service');
 if(svc==='push-key'&&request.method==='GET')return reply({key:(await vapid(env)).pub});
 if(svc==='push-inbox'&&request.method==='GET'){
  const id=url.searchParams.get('id')||'';if(!/^[0-9a-f]{32}$/.test(id))return reply({error:'invalid request'},400);
  const sub=await env.PUSH.get('sub:'+id,{type:'json'});if(!sub)return reply({items:[]});
  const items=sub.inbox||[];if(items.length){sub.inbox=[];await env.PUSH.put('sub:'+id,JSON.stringify(sub))}
  return reply({items});
 }
 if(request.method!=='POST')return reply({error:'method not allowed'},405);
 let body;try{body=await readJSON(request)}catch{return reply({error:'invalid request'},400)}
 const endpoint=String(body?.endpoint||'');if(!validEndpoint(endpoint))return reply({error:'invalid endpoint'},400);
 const id=await subId(endpoint),key='sub:'+id;
 if(svc==='push-unsub'){await env.PUSH.delete(key);return reply({ok:true})}
 const old=await env.PUSH.get(key,{type:'json'})||{endpoint,inbox:[],sent:[]};
 if(svc==='push-sub'){
  const shows=[...new Set((Array.isArray(body.shows)?body.shows:[]).map(Number).filter(n=>Number.isInteger(n)&&n>0&&n<1e10))].slice(0,500);
  await env.PUSH.put(key,JSON.stringify({...old,endpoint,shows,at:Date.now()}));return reply({ok:true,id,shows:shows.length});
 }
 if(svc==='push-test'){
  old.inbox=[...(old.inbox||[]),{title:'Sinevu bildirimleri açık',body:'Takip ettiğin dizilerin yeni bölümü çıktığı gün haber vereceğiz.',url:'./#tracking',tag:'sinevu-test'}].slice(-20);
  await env.PUSH.put(key,JSON.stringify({...old,endpoint,at:old.at||Date.now()}));
  let status=0;try{status=await sendPush(env,endpoint,upstreamFetch)}catch{}
  if(status===404||status===410){await env.PUSH.delete(key);return reply({ok:false,status},410)}
  return reply({ok:status>=200&&status<300,status});
 }
 return reply({error:'invalid request'},400);
}
async function tmdbShow(env,id,upstreamFetch){
 const target=new URL('https://api.themoviedb.org/3/tv/'+id);target.searchParams.set('language','tr-TR');
 const options={method:'GET',headers:{Accept:'application/json'},signal:AbortSignal.timeout(10000)};
 const value=String(env.TMDB_TOKEN||'').trim().replace(/^Bearer\s+/i,'').replace(/\s+/g,'');if(value.length>60)options.headers.Authorization='Bearer '+value;else target.searchParams.set('api_key',value);
 const r=await upstreamFetch(target.toString(),options);if(!r.ok)return null;return r.json();
}
export function episodeToday(show,today){
 for(const ep of [show?.last_episode_to_air,show?.next_episode_to_air])if(ep&&ep.air_date===today&&ep.season_number>0&&ep.episode_number>0)return ep;
 return null;
}
// Runs from the cron trigger several times a day; each run stays under the free-plan subrequest limit.
export async function runPushCron(env,now=Date.now(),upstreamFetch=fetch,limits={shows:30,pushes:15}){
 if(!env.PUSH||!env.TMDB_TOKEN)return {skipped:true};
 const today=trToday(now),dayKey='day:'+today,day=await env.PUSH.get(dayKey,{type:'json'})||{checked:[],hits:{}};
 const subs=[];let cursor;do{const page=await env.PUSH.list({prefix:'sub:',cursor});for(const k of page.keys)subs.push(k.name);cursor=page.list_complete?null:page.cursor}while(cursor);
 const records={};for(const k of subs){const v=await env.PUSH.get(k,{type:'json'});if(v)records[k]=v}
 const wanted=[...new Set(Object.values(records).flatMap(r=>r.shows||[]))].filter(id=>!day.checked.includes(id)).slice(0,limits.shows);
 for(const id of wanted){try{const sh=await tmdbShow(env,id,upstreamFetch);const ep=episodeToday(sh,today);if(ep)day.hits[id]={name:String(sh.name||'').slice(0,120),s:ep.season_number,e:ep.episode_number,title:String(ep.name||'').slice(0,120)}}catch{}day.checked.push(id)}
 await env.PUSH.put(dayKey,JSON.stringify(day),{expirationTtl:3*86400});
 let pushes=0;
 for(const [k,r] of Object.entries(records)){
  r.sent=r.sent||[];r.inbox=r.inbox||[];let changed=false;
  for(const id of r.shows||[]){const h=day.hits[id];if(!h)continue;const tag=id+':'+h.s+'x'+h.e;if(r.sent.includes(tag))continue;
   r.inbox.push({title:h.name,body:'S'+h.s+' · B'+h.e+(h.title&&!/^(Bölüm|Episode) \d+$/i.test(h.title)?' · '+h.title:'')+' bugün yayında',url:'./#open/tv:'+id,tag});r.sent.push(tag);r.pending=true;changed=true}
  r.inbox=r.inbox.slice(-20);r.sent=r.sent.slice(-400);
  if(r.pending&&pushes<limits.pushes){pushes++;let st=0;try{st=await sendPush(env,r.endpoint,upstreamFetch)}catch{}if(st===404||st===410){await env.PUSH.delete(k);continue}if(st>=200&&st<300){r.pending=false;changed=true}}
  if(changed)await env.PUSH.put(k,JSON.stringify(r));
 }
 return {today,checked:wanted.length,hits:Object.keys(day.hits).length,pushes};
}
export async function handler(request,env,ctx,upstreamFetch=(input,init)=>fetch(input,init),cache=Reflect.get(globalThis,'caches')?.default){
 const origin=request.headers.get('Origin');
 // Health can be read from allowed browser origin or directly for deployment checks.
 const url=new URL(request.url);
 if(url.pathname!=='/'&&url.pathname!=='/api')return reply({error:'not found'},404);
 if(origin!==ORIGIN&&!(origin===null&&url.searchParams.get('service')==='health'))return reply({error:'forbidden'},403);
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers:headers(ORIGIN,{'Access-Control-Max-Age':'86400'})});
 if(/^push-/.test(url.searchParams.get('service')||'')){if(!await allow(request,env))return reply({error:'rate limit'},429,ORIGIN,{'Retry-After':'60'});return pushHandler(request,env,url,upstreamFetch)}
 if(request.method!=='GET')return reply({error:'method not allowed'},405);
 let req;try{req=normalizeRequest(url)}catch{return reply({error:'invalid request'},400)}
 if(req.type==='health')return reply({ok:true,tmdb:!!env.TMDB_TOKEN,omdb:!!env.OMDB_KEY,mubi:true,rt:true,seriesgraph:!!env.SERIESGRAPH_KEY,push:!!env.PUSH});
 if(req.type==='rt'){
  const keyURL=new URL('/__izlerim_cache',url.origin);keyURL.searchParams.set('service','rt');for(const [k,v] of req.params)keyURL.searchParams.set(k,v);const key=new Request(keyURL.toString());
  if(cache){try{const hit=await cache.match(key);if(hit)return hit}catch{}}
  if(!await allow(request,env))return reply({error:'rate limit'},429,ORIGIN,{'Retry-After':'60'});
  let out;try{out=await rtLookup(req.params,upstreamFetch)}catch(e){return reply({error:'upstream unavailable',upstream_status:e?.status||0},502)}
  const response=new Response(JSON.stringify(out),{status:200,headers:headers(ORIGIN,{'Cache-Control':'public, max-age='+(out.ok?259200:43200)})});
  if(cache&&ctx?.waitUntil)ctx.waitUntil(cache.put(key,response.clone()).catch(()=>{}));
  return response;
 }
 if(req.type==='seriesgraph'){
  if(!env.SERIESGRAPH_KEY)return reply({error:'service not configured'},503);
  const keyURL=new URL('/__izlerim_cache',url.origin);keyURL.searchParams.set('service','seriesgraph');keyURL.searchParams.set('id',req.params.get('id'));const key=new Request(keyURL.toString());
  if(cache){try{const hit=await cache.match(key);if(hit)return hit}catch{}}
  if(!await allow(request,env))return reply({error:'rate limit'},429,ORIGIN,{'Retry-After':'60'});
  let out;try{
   const r=await upstreamFetch('https://api.seriesgraph.com/v1/shows/'+req.params.get('id')+'/episodes',{method:'GET',headers:{Accept:'application/json','X-API-Key':String(env.SERIESGRAPH_KEY).trim()},redirect:'manual',signal:AbortSignal.timeout(10000)});
   if(r.status===404)out={ok:false,episodes:[]};
   else if(!r.ok)return reply({error:'upstream unavailable',upstream_status:r.status},r.status===429?429:502);
   else{const j=await r.json();out={ok:true,url:String(j?.attribution?.url||''),episodes:(Array.isArray(j?.episodes)?j.episodes:[]).filter(e=>+e.season>0&&+e.episode>0&&+e.rating>0).slice(0,3000).map(e=>({season:+e.season,episode:+e.episode,rating:+e.rating,votes:+e.votes||0}))}}
  }catch{return reply({error:'upstream unavailable'},502)}
  const response=new Response(JSON.stringify(out),{status:200,headers:headers(ORIGIN,{'Cache-Control':'public, max-age=43200'})});
  if(cache&&ctx?.waitUntil)ctx.waitUntil(cache.put(key,response.clone()).catch(()=>{}));
  return response;
 }
 if(req.type==='mubi'){
  const keyURL=new URL('/__izlerim_cache',url.origin);keyURL.searchParams.set('service','mubi');for(const [k,v] of req.params)keyURL.searchParams.set(k,v);const key=new Request(keyURL.toString());
  if(cache){try{const hit=await cache.match(key);if(hit)return hit}catch{}}
  if(!await allow(request,env))return reply({error:'rate limit'},429,ORIGIN,{'Retry-After':'60'});
  let out;try{out=await mubiLookup(req.params,upstreamFetch)}catch{return reply({error:'upstream unavailable'},502)}
  const response=new Response(JSON.stringify(out),{status:200,headers:headers(ORIGIN,{'Cache-Control':'public, max-age='+(out.ok?604800:86400)})});
  if(cache&&ctx?.waitUntil)ctx.waitUntil(cache.put(key,response.clone()).catch(()=>{}));
  return response;
 }
 const token=req.type==='tmdb'?env.TMDB_TOKEN:env.OMDB_KEY;
 if(!token)return reply({error:'service not configured'},503);
 const keyURL=new URL('/__izlerim_cache',url.origin);keyURL.searchParams.set('service',req.type);if(req.path)keyURL.searchParams.set('path',req.path);for(const [k,v] of req.params)keyURL.searchParams.set(k,v);
 const key=new Request(keyURL.toString());
 if(cache){try{const hit=await cache.match(key);if(hit)return hit}catch{}}
  if(!await allow(request,env))return reply({error:'rate limit'},429,ORIGIN,{'Retry-After':'60'});
 const target=req.type==='tmdb'?new URL('https://api.themoviedb.org/3'+req.path):new URL('https://www.omdbapi.com/');
 target.search=req.params.toString();
 const options={method:'GET',headers:{Accept:'application/json'},redirect:'manual',signal:AbortSignal.timeout(10000)};
 if(req.type==='tmdb'){const value=String(token).trim().replace(/^Bearer\s+/i,'').replace(/\s+/g,'');if(value.length>60)options.headers.Authorization='Bearer '+value;else target.searchParams.set('api_key',value)}
 else target.searchParams.set('apikey',String(token));
 try{
  const r=await upstreamFetch(target.toString(),options);
  if(!r.ok){console.warn('izlerim upstream status',r.status,req.type);return reply({error:'upstream unavailable',upstream_status:r.status},r.status===401||r.status===403?401:r.status===429?429:r.status===404?404:502);}
  const body=await r.text();if(body.length>4_000_000)return reply({error:'response too large'},502);
  const ttl=req.type==='omdb'?86400:req.path.startsWith('/search/')?300:req.path.includes('providers')?21600:3600;
  const response=new Response(body,{status:200,headers:headers(ORIGIN,{'Cache-Control':'public, max-age='+ttl})});
  if(cache&&ctx?.waitUntil)ctx.waitUntil(cache.put(key,response.clone()).catch(()=>{}));
  return response;
 }catch(e){const m=String(e?.message||'').toLowerCase();const detail=String(e?.cause?.code||'');const cause=/^[A-Z0-9_]{1,40}$/.test(detail)?detail:'none';const kind=m.includes('illegal invocation')?'illegal_invocation':m.includes('url')?'url_error':m.includes('network')?'network_error':m.includes('timeout')?'timeout':m.includes('fetch')?'fetch_error':m.includes('invalid')?'invalid_input':'unknown';console.warn('izlerim upstream exception',String(e?.name||'Error'),kind,cause);return reply({error:'upstream unavailable',kind},502)}
}
export default {fetch(request,env,ctx){return handler(request,env,ctx)},scheduled(event,env,ctx){ctx.waitUntil(runPushCron(env))}};
