import test from 'node:test';
import assert from 'node:assert/strict';
import {daysAgo,relativeDay,releaseYears,mergeNew,filterNew,activeSources,badgeFor,updatedText} from '../film-new.mjs';
const m=(id,type,releaseDate,extra={})=>({id,type,title:'T'+id,releaseDate,poster:'/p.jpg',vote:5,...extra});
test('relative Turkish day labels',()=>{
 assert.equal(daysAgo('2026-12-20','2026-12-21'),1);
 assert.equal(relativeDay('2026-12-21','2026-12-21'),'Bugün');
 assert.equal(relativeDay('2026-12-20','2026-12-21'),'Dün');
 assert.equal(relativeDay('2026-12-18','2026-12-21'),'3 gün önce');
 assert.equal(relativeDay('2026-12-12','2026-12-21'),'Geçen hafta');
 assert.equal(relativeDay('2026-11-30','2026-12-21'),'3 hafta önce');
 assert.equal(relativeDay('2026-10-05','2026-12-21'),'5 Ekim');
 assert.equal(relativeDay('bad','2026-12-21'),'');
});
test('early January also asks for last year',()=>{
 assert.deepEqual(releaseYears('2027-01-03'),[2027,2026]);assert.deepEqual(releaseYears('2026-12-21'),[2026]);
});
test('merge keeps released items in the window, newest first, with every source',()=>{
 const today='2026-12-21';
 const out=mergeNew([
  {source:8,items:[m(1,'movie','2026-12-19'),m(2,'movie','2026-12-30'),m(3,'tv','2026-08-01')]},
  {source:119,items:[m(1,'movie','2026-12-19'),m(4,'tv','2026-12-21'),m(5,'movie','2026-12-20',{poster:null})]},
  {source:'cinema',items:[m(6,'movie','2026-12-10')]},
 ],today);
 assert.deepEqual(out.map(x=>x.id),[4,1,6]);
 assert.deepEqual(out.find(x=>x.id===1).sources,[8,119]);
 assert.equal(out[0].age,0);
 assert.deepEqual(filterNew(out,{type:'movie'}).map(x=>x.id),[1,6]);
 assert.deepEqual(filterNew(out,{source:'119'}).map(x=>x.id),[4,1]);
 assert.deepEqual(activeSources(out,['cinema',8,337,119]),['cinema',8,119]);
});
test('badges and live update text',()=>{
 assert.equal(badgeFor(0),'BUGÜN');assert.equal(badgeFor(5),'YENİ');assert.equal(badgeFor(20),'');
 const now=Date.UTC(2026,11,21,12);
 assert.equal(updatedText(now-20e3,now),'az önce güncellendi');assert.equal(updatedText(now-5*60e3,now),'5 dk önce güncellendi');assert.equal(updatedText(now-125*60e3,now),'2 sa önce güncellendi');
});
import {locativeTR} from '../film-new.mjs';
test('Turkish locative suffix for platform names',()=>{
 assert.equal(locativeTR('Netflix'),'Netflix’te');assert.equal(locativeTR('Amazon Prime Video'),'Amazon Prime Video’da');
 assert.equal(locativeTR('Disney Plus'),'Disney Plus’ta');assert.equal(locativeTR('HBO Max'),'HBO Max’ta');
 assert.equal(locativeTR('MUBI'),'MUBI’de');assert.equal(locativeTR('TV+'),'TV+');assert.equal(locativeTR('tabii'),'tabii’de');
 assert.equal(locativeTR('TOD'),'TOD’da');assert.equal(locativeTR('Exxen'),'Exxen’de');
});
import {topTen,byType} from '../film-new.mjs';
test('top 10 ranks by popularity, de-duplicates and filters type and age',()=>{
 const r=(id,pop,extra={})=>({id,popularity:pop,poster_path:'/p',release_date:'2026-01-01',...extra});
 const rows=[{type:'movie',results:[r(1,50),r(2,90),r(3,70,{release_date:'2010-01-01'}),r(4,99,{poster_path:null})]},{type:'movie',results:[r(1,60),r(5,10)]},{type:'tv',results:[r(9,500)]}];
 assert.deepEqual(topTen(rows,'movie',{minMovieYear:2024}).map(x=>x.id),[2,1,5]);
 assert.equal(topTen(rows,'movie',{minMovieYear:2024})[1].popularity,60);
 assert.deepEqual(topTen(rows,'tv').map(x=>x.id),[9]);
 assert.deepEqual(byType([{type:'tv'},{type:'movie'}],'tv'),[{type:'tv'}]);assert.equal(byType([1,2],'all').length,2);
});
