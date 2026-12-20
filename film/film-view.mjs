import {foldTitle} from './film-search.mjs?v=15';
export function libraryPage(entries,view={}){
 const query=foldTitle(view.query||''),size=[24,36,60].includes(Number(view.size))?Number(view.size):24;
 const rows=entries.filter(e=>(!view.status||view.status==='all'||e.status===view.status)&&(!view.type||view.type==='all'||e.type===view.type)&&(!query||foldTitle([e.title,e.originalTitle,e.year].join(' ')).includes(query))&&(!view.rating||Number(e.rating)>=Number(view.rating))&&(!view.year||String(e.year||'')===String(view.year)));
 rows.sort((a,b)=>view.sort==='rating'?(b.rating||0)-(a.rating||0)||(b.at||0)-(a.at||0):view.sort==='title'?(a.title||'').localeCompare(b.title||'','tr'):view.sort==='year'?String(b.year||'').localeCompare(String(a.year||''))||(b.at||0)-(a.at||0):(b.at||0)-(a.at||0));
 const count=rows.length,limit=Math.floor(Number(view.limit)||0);
 if(limit>0)return {rows:rows.slice(0,limit),count,pages:1,page:1,start:0,size:limit,more:count>limit};
 const pages=Math.max(1,Math.ceil(count/size)),page=Math.max(1,Math.min(pages,Math.floor(Number(view.page)||1))),start=(page-1)*size;
 return {rows:rows.slice(start,start+size),count,pages,page,start,size};
}

export function mubiSearchUrl(title){
 const url=new URL('https://mubi.com/en/search/films');
 url.searchParams.set('all_films','true');
 url.searchParams.set('query',String(title||'').trim());
 return url.href;
}
