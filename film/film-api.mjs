// Only the public service URL belongs here. Never store API keys in this file.
export const PUBLIC_API_URL='https://izlerim-api.baturayatis87.workers.dev/';
export const shared={tmdb:false,omdb:false,mubi:false,rt:false,seriesgraph:false,push:false,reachable:false};
export async function publicHealth(endpoint=PUBLIC_API_URL,fetcher=fetch){
 if(!endpoint)return {...shared};
 try{
  const u=new URL(endpoint);u.searchParams.set('service','health');
  const r=await fetcher(u,{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(5000)});
  if(!r.ok)throw Error('unavailable');
  const h=await r.json();return {tmdb:h.ok===true&&h.tmdb===true,omdb:h.ok===true&&h.omdb===true,mubi:h.ok===true&&h.mubi===true,rt:h.ok===true&&h.rt===true,seriesgraph:h.ok===true&&h.seriesgraph===true,push:h.ok===true&&h.push===true,reachable:h.ok===true};
 }catch{return {tmdb:false,omdb:false,mubi:false,rt:false,seriesgraph:false,push:false,reachable:false}}
}
export function publicURL(endpoint,service,params={}){
 const url=new URL(endpoint);if(url.protocol!=='https:')throw Error('Invalid API service URL');
 url.searchParams.set('service',service);for(const [k,v] of Object.entries(params))if(v!==undefined&&v!=='')url.searchParams.set(k,String(v));return url;
}
export async function sharedFetch(service,params,fetcher=fetch,endpoint=PUBLIC_API_URL){
 if(!endpoint)throw Error('unavailable');
 return fetcher(publicURL(endpoint,service,params),{credentials:'omit',headers:{Accept:'application/json'},signal:AbortSignal.timeout(15000)});
}
