// Multi-language, typed search. All upstream calls are capped and results are deduplicated.
export const foldTitle = text => String(text ?? '').toLocaleLowerCase('tr-TR')
  .normalize('NFD').replace(/\p{M}/gu,'').replace(/ı/g,'i')
  .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const compact = s => foldTitle(s).replace(/ /g,'');
const titles = r => [...new Set([r.title,r.name,r.original_title,r.original_name,...(r.searchAliases||[])].filter(Boolean))];
function editDistance(a,b) {
  if(Math.abs(a.length-b.length)>2)return 3;
  let prev=Array.from({length:b.length+1},(_,i)=>i), before=null;
  for(let i=1;i<=a.length;i++){let next=[i];
    for(let j=1;j<=b.length;j++){let v=Math.min(prev[j]+1,next[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));
      if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])v=Math.min(v,before[j-2]+1);
      next[j]=v}
    before=prev;prev=next;
  }
  return prev[b.length];
}
export function titleScore(query,title){
  const q=foldTitle(query),t=foldTitle(title),qc=compact(q),tc=compact(t);
  if(!qc||!tc)return 0;
  if(qc===tc)return 1000;
  if(tc.startsWith(qc))return 880-Math.min(50,tc.length-qc.length);
  if(t.split(' ').some(w=>w.startsWith(qc)))return 760;
  if(tc.includes(qc))return 680;
  const qw=q.split(' '),tw=t.split(' ');
  if(qw.length>1&&qw.every(w=>tw.some(v=>v.startsWith(w))))return 730;
  if(qc.length>=4){
    const limit=qc.length>=8?2:1;
    const candidates=[tc,...tw,tc.slice(0,qc.length),tc.slice(0,qc.length-1),tc.slice(0,qc.length+1)];
    if(candidates.some(v=>editDistance(qc,v)<=limit))return 480;
  }
  return 0;
}
export function searchScore(query,r){return Math.max(0,...titles(r).map(t=>titleScore(query,t)))}
export function mergeSearchRows(previous, incoming, type, language){
  const found=new Map(previous.map(r=>[r.media_type+':'+r.id,r]));
  for(const raw of incoming||[]){
    if(!raw||raw.adult||!['movie','tv','person'].includes(type)||!Number.isSafeInteger(+raw.id)||+raw.id<=0)continue;
    const row={...raw,media_type:type,_language:language},k=type+':'+raw.id,old=found.get(k);
    if(!old){found.set(k,{...row,searchAliases:titles(row)});continue}
    const primary=language==='tr-TR'&&old._language!=='tr-TR'?row:old, secondary=primary===row?old:row;
    found.set(k,{...secondary,...primary,poster_path:primary.poster_path||secondary.poster_path,profile_path:primary.profile_path||secondary.profile_path,backdrop_path:primary.backdrop_path||secondary.backdrop_path,overview:primary.overview||secondary.overview,searchAliases:[...new Set([...titles(old),...titles(row)])]});
  }
  return [...found.values()];
}
export function splitSearch(q){const raw=String(q||'').trim(),m=/^(.*?)\s*\(?((?:18|19|20)\d{2})\)?$/.exec(raw);return m&&m[1].trim().length>=2?{title:m[1].trim(),year:m[2]}:{title:raw,year:''}}
export function rankSearchRows(q,rows){const {title,year}=splitSearch(q);const score=r=>{const text=searchScore(title,r),pop=Math.log1p(Math.max(0,+r.popularity||0))*18,votes=Math.log1p(Math.max(0,+r.vote_count||0))*12;return text+Math.min(220,pop+votes)+(year&&String(r.release_date||r.first_air_date||'').startsWith(year)?500:0)};return [...rows].sort((a,b)=>score(b)-score(a)||a.id-b.id)}
export function fallbackQueries(query){
  const q=String(query).trim(),f=foldTitle(q),words=f.split(' ').filter(Boolean),out=[];
  if(f&&f!==q.toLowerCase())out.push(f);
  if(words.length>1){out.push(words.filter(w=>w.length>=3).slice(0,2).join(' '));for(const w of [...words].filter(w=>w.length>=3).sort((a,b)=>b.length-a.length))out.push(w)}
  else if(f.length>=5){out.push(f.slice(0,Math.max(3,f.length-2)));if(f.length>=8)out.push(f.slice(0,Math.max(4,f.length-4)))}
  return [...new Set(out.filter(x=>x.length>=3&&x.toLowerCase()!==q.toLowerCase()))].slice(0,4);
}
export function createSearchSession(query){
  const q=String(query).trim().slice(0,120);
  const term=splitSearch(q).title;return {query:q,term,rows:[],streams:[['movie','tr-TR'],['movie','en-US'],['tv','tr-TR'],['tv','en-US'],['person','tr-TR']].map(([type,language])=>({type,language,query:term,page:0,total:1})),failed:0,success:0,partial:false,loading:false,started:false};
}
export const searchHasMore=s=>s.streams.some(x=>x.page<x.total);
async function advance(s,streams,fetcher,active){
  for(let i=0;i<streams.length;i+=4){
    if(!active())return;
    const batch=streams.slice(i,i+4).filter(x=>x.page<x.total);
    const results=await Promise.allSettled(batch.map(x=>fetcher('/search/'+x.type,{query:x.query,language:x.language,include_adult:'false',page:x.page+1},{ttl:5*60e3})));
    if(!active())return;
    for(let j=0;j<results.length;j++){
      const x=batch[j],r=results[j];
      if(r.status==='fulfilled'){x.page++;x.total=Math.min(500,Math.max(0,+r.value.total_pages||0));s.success++;let incoming=r.value.results||[];if(x.query!==s.term)incoming=incoming.filter(v=>searchScore(s.term,v)>=480);s.rows=mergeSearchRows(s.rows,incoming,x.type,x.language)}
      else{s.failed++;s.partial=true;if(!s.error)s.error=r.reason;}
    }
  }
}
// Include recent/high-interest titles that TMDB's token-based search can omit.
 // The catalogue is query-independent so these requests are shared by the regular API cache.
async function enrichCatalogue(s,fetcher,active,year){
  const jobs=[];
  for(const [y,count] of [[year,5],[year-1,2],[year+1,2]])for(let page=1;page<=count;page++)jobs.push({type:'movie',path:'/discover/movie',params:{primary_release_year:y,page,sort_by:'popularity.desc',include_adult:'false'}});
  for(let page=1;page<=2;page++)jobs.push({type:'tv',path:'/discover/tv',params:{first_air_date_year:year,page,sort_by:'popularity.desc',include_adult:'false'}});
  jobs.push({type:'movie',path:'/movie/now_playing',params:{region:'TR'}},{type:'tv',path:'/tv/on_the_air',params:{}});
  for(let i=0;i<jobs.length;i+=4){
    if(!active())return;
    const batch=jobs.slice(i,i+4),results=await Promise.allSettled(batch.map(j=>fetcher(j.path,{...j.params,language:'tr-TR'},{ttl:12*3600e3})));
    if(!active())return;
    for(let j=0;j<results.length;j++){
      const r=results[j];if(r.status!=='fulfilled')continue;
      const matched=(r.value?.results||[]).filter(x=>searchScore(s.term,x)>=680);
      s.rows=mergeSearchRows(s.rows,matched,batch[j].type,'tr-TR');
    }
  }
}
export async function runSearchPage(s,fetcher,{active=()=>true,year=new Date().getFullYear(),catalogue=true,onProgress=()=>{}}={}){
  if(s.loading)return s;s.loading=true;s.partial=false;s.error=null;s.failed=0;s.success=0;
  try{
    const initial=!s.started;s.started=true;
    await advance(s,s.streams.filter(x=>x.page<x.total),fetcher,active);
    if(!active()||!initial)return s;onProgress(s);
    // Search the next English movie/TV page for partial names as well, not only a popularity-heavy first page.
    if(foldTitle(s.term).length>=3)await advance(s,s.streams.filter(x=>x.language==='en-US'&&x.page===1&&x.total>1),fetcher,active);
    if(!active()||!s.success)return s;onProgress(s);
    if(catalogue&&foldTitle(s.term).length>=3&&foldTitle(s.term).length<=14){await enrichCatalogue(s,fetcher,active,year);onProgress(s)}
    if((!s.rows.some(r=>r.media_type!=='person'&&searchScore(s.term,r)>=480)|| (s.rows.some(r=>r.media_type!=='person'&&searchScore(s.term,r)===1000)&&!s.rows.some(r=>r.media_type!=='person'&&searchScore(s.term,r)>=480&&(+r.vote_count>=30||+r.popularity>=8))))&&foldTitle(s.term).length>=5){
      for(const q of fallbackQueries(s.term)){
        if(!active())break;
        const fallback=['movie','tv'].map(type=>({type,language:'en-US',query:q,page:0,total:1}));
        await advance(s,fallback,fetcher,active);
        if(s.rows.some(r=>r.media_type!=='person'&&searchScore(s.term,r)>=480&&(+r.vote_count>=30||+r.popularity>=8)))break;
      }
    }
    return s;
  }finally{s.loading=false}
}
