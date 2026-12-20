import test from 'node:test';
import assert from 'node:assert/strict';
import {libraryPage,mubiSearchUrl} from '../film-view.mjs';
const entries=Array.from({length:1218},(_,i)=>({id:i+1,title:i===17?'Yıldızlararası':'Film '+i,originalTitle:i===17?'Interstellar':'',year:i%2?'2025':'2024',type:i%3?'movie':'tv',status:i%4?'watchlist':'watched',at:i,rating:i%10}));
test('large imported library is paginated without modifying records',()=>{
 const copy=JSON.stringify(entries);const first=libraryPage(entries),last=libraryPage(entries,{page:999});
 assert.equal(first.count,1218);assert.equal(first.rows.length,24);assert.equal(last.page,51);assert.equal(last.rows.length,18);
 const all=Array.from({length:first.pages},(_,i)=>libraryPage(entries,{page:i+1}).rows).flat();
 assert.equal(new Set(all.map(x=>x.id)).size,1218);assert.equal(JSON.stringify(entries),copy);
});
test('Turkish, original names, year, personal score and status remain filterable',()=>{
 assert.equal(libraryPage(entries,{query:'yildizlararasi'}).rows[0].id,18);
 assert.equal(libraryPage(entries,{query:'interstellar 2025'}).rows[0].id,18);
 const p=libraryPage(entries,{year:2025,status:'watchlist',rating:8,type:'movie',size:36,sort:'rating'});
 assert.ok(p.count>0);assert.ok(p.rows.every(e=>e.year==='2025'&&e.status==='watchlist'&&e.rating>=8&&e.type==='movie'));
 assert.equal(libraryPage(entries,{query:'not-found',page:55}).page,1);
});

test('MUBI search opens the full film archive, with correctly encoded titles',()=>{
 for(const title of ['Dumb and Dumber To','Kış Uykusu','A & B: Şehir']){
  const url=new URL(mubiSearchUrl(title));
  assert.equal(url.origin,'https://mubi.com');
  assert.equal(url.pathname,'/en/search/films');
  assert.equal(url.searchParams.get('all_films'),'true');
  assert.equal(url.searchParams.get('query'),title);
 }
});
test('library infinite-scroll limit returns the first N rows and a more flag',()=>{
 const entries=Array.from({length:80},(_,i)=>({id:i+1,type:'movie',title:'F'+i,status:'watched',at:i}));
 const a=libraryPage(entries,{limit:36});assert.equal(a.rows.length,36);assert.equal(a.more,true);assert.equal(a.count,80);
 const b=libraryPage(entries,{limit:108});assert.equal(b.rows.length,80);assert.equal(b.more,false);
 assert.deepEqual(libraryPage(entries,{limit:72}).rows.slice(0,36),a.rows);
});
