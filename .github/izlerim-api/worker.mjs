// İzlerim: read-only server-side TMDB/OMDb proxy.
// Configure TMDB_TOKEN and optionally OMDB_KEY as encrypted Worker secrets.
const ORIGIN='https://baturayatis.github.io';
/** @type {Array<[RegExp,string[]]>} */
const allowedRoutes=[
 [/^\/configuration$/,[]],
 [/^\/trending\/all\/week$/,[]],
 [/^\/movie\/now_playing$/,['region','page']],
 [/^\/tv\/on_the_air$/,['page']],
 [/^\/search\/(movie|tv|person)$/,['query','page','include_adult']],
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
}[k]?.test(v)??false);
export function normalizeRequest(url){
 const type=url.searchParams.get('service')||'tmdb';
 if(type==='health')return {type,params:new URLSearchParams()};
 if(type==='omdb'){
  const id=url.searchParams.get('imdb')||'';
  if(!/^tt\d{7,12}$/.test(id)||[...url.searchParams.keys()].some(k=>!['service','imdb'].includes(k)))throw Error('invalid request');
  return {type,params:new URLSearchParams({i:id})};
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
const headers=(origin,extra={})=>({'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin','X-Content-Type-Options':'nosniff',...extra});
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
export async function handler(request,env,ctx,upstreamFetch=(input,init)=>fetch(input,init),cache=Reflect.get(globalThis,'caches')?.default){
 const origin=request.headers.get('Origin');
 // Health can be read from allowed browser origin or directly for deployment checks.
 const url=new URL(request.url);
 if(url.pathname!=='/'&&url.pathname!=='/api')return reply({error:'not found'},404);
 if(origin!==ORIGIN&&!(origin===null&&url.searchParams.get('service')==='health'))return reply({error:'forbidden'},403);
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers:headers(ORIGIN,{'Access-Control-Max-Age':'86400'})});
 if(request.method!=='GET')return reply({error:'method not allowed'},405);
 let req;try{req=normalizeRequest(url)}catch{return reply({error:'invalid request'},400)}
 if(req.type==='health')return reply({ok:true,tmdb:!!env.TMDB_TOKEN,omdb:!!env.OMDB_KEY});
 if(!await allow(request,env))return reply({error:'rate limit'},429,ORIGIN,{'Retry-After':'60'});
 const token=req.type==='tmdb'?env.TMDB_TOKEN:env.OMDB_KEY;
 if(!token)return reply({error:'service not configured'},503);
 const keyURL=new URL('/__izlerim_cache',url.origin);keyURL.searchParams.set('service',req.type);if(req.path)keyURL.searchParams.set('path',req.path);for(const [k,v] of req.params)keyURL.searchParams.set(k,v);
 const key=new Request(keyURL.toString());
 if(cache){try{const hit=await cache.match(key);if(hit)return hit}catch{}}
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
export default {fetch(request,env,ctx){return handler(request,env,ctx)}};
