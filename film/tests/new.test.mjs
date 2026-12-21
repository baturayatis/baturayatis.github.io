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
import {heatClass,heatGrid,yearWrap} from '../film-new.mjs';
test('heat map classes and grid',()=>{
 assert.equal(heatClass(9.2,20),'h9');assert.equal(heatClass(7.4,5),'h7');assert.equal(heatClass(4,10),'h4');assert.equal(heatClass(8,1),'na');assert.equal(heatClass(0,50),'na');
 const g=heatGrid([{season:0,episodes:[{episode_number:1,vote_average:9,vote_count:9}]},{season:2,episodes:[{episode_number:2,vote_average:6,vote_count:9},{episode_number:1,vote_average:8.5,vote_count:9}]},{season:1,episodes:[{episode_number:1,vote_average:9.4,vote_count:9},{episode_number:2,vote_average:7,vote_count:9,air_date:'2099-01-01'}]}],{today:'2026-12-21'});
 assert.deepEqual(g.cols.map(c=>c.season),[1,2]);assert.equal(g.rows,2);assert.equal(g.cols[0].eps.length,1);assert.equal(g.best.vote,9.4);assert.equal(g.worst.vote,6);assert.equal(g.cols[1].avg,7.3);
});
test('year in review',()=>{
 const t=s=>Date.parse(s);
 const w=yearWrap([
  {type:'movie',status:'watched',title:'A',watchedAt:t('2026-03-02'),runtime:120,genres:['Dram'],rating:9},
  {type:'movie',status:'watched',title:'Old',watchedAt:t('2025-03-02'),runtime:100,genres:['Korku']},
  {type:'movie',status:'watchlist',title:'W',at:t('2026-05-01')},
  {type:'tv',title:'S',runtime:50,genres:['Suç'],rating:7,eps:{'1x1':t('2026-03-05'),'1x2':t('2026-03-06'),'0x1':t('2026-03-07'),'1x3':t('2025-12-30')},durations:{'1x1':40}},
 ],2026);
 assert.equal(w.movies,1);assert.equal(w.episodes,2);assert.equal(w.minutes,120+40+50);assert.equal(w.titles,2);assert.equal(w.topGenre,'Suç');assert.equal(w.topShow.title,'S');assert.equal(w.topRated.title,'A');assert.equal(w.busiest,2);assert.equal(w.first,'A');assert.equal(w.last,'S');
});
import {countdown,collectionQuery} from '../film-new.mjs';
test('countdown to Turkish air day',()=>{
 const now=Date.UTC(2026,11,21,12,0)-3*3600e3; // 21 Dec 12:00 TR
 assert.equal(countdown('2026-12-21',now).label,'Bugün yeni bölüm');
 assert.equal(countdown('2026-12-22',now).label,'12 sa 0 dk');
 assert.equal(countdown('2026-12-24',now).label,'2 gün 12 sa');
 assert.equal(countdown('2026-12-20',now).past,true);assert.equal(countdown('x',now).past,true);
 assert.equal(collectionQuery('Dune Serisi'),'Dune');assert.equal(collectionQuery('The Avengers Collection'),'The Avengers');assert.equal(collectionQuery('Örümcek-Adam Koleksiyonu'),'Örümcek-Adam');
});
import {awardsTR} from '../film-new.mjs';
{
 const a=awardsTR('Won 3 Oscars. 102 wins & 120 nominations total');assert.equal(a.text,'3 Oscar kazandı · toplam 102 ödül, 120 aday');assert.equal(a.big,true);
 assert.equal(awardsTR('Nominated for 2 Oscars. 10 wins & 30 nominations total').text,'2 Oscar adaylığı · toplam 10 ödül, 30 aday');
 assert.equal(awardsTR('Won 2 Primetime Emmys. 50 wins & 80 nominations total').text,'2 Emmy kazandı · toplam 50 ödül, 80 aday');
 assert.equal(awardsTR('Won 1 Golden Globe. 5 wins & 9 nominations total').text,'1 Altın Küre kazandı · toplam 5 ödül, 9 aday');
 assert.equal(awardsTR('Nominated for 1 BAFTA Award. 3 wins & 7 nominations total').big,false);
 assert.equal(awardsTR('4 wins & 6 nominations').text,'Toplam 4 ödül, 6 aday');
 assert.equal(awardsTR('1 nomination').text,'Toplam 1 aday');
 assert.equal(awardsTR('N/A'),null);assert.equal(awardsTR(''),null);
}
import {favoriteGenres,missedPicks} from '../film-new.mjs';
{
 const lib=[{type:'movie',rating:9,genreIds:[18,878]},{type:'movie',status:'watched',genreIds:[35]},{type:'movie',status:'watchlist',genreIds:[27]},{type:'tv',rating:8,genreIds:[80]},{type:'movie',rating:7,genreIds:[878]}];
 assert.deepEqual(favoriteGenres(lib,'movie'),[878,18]);assert.deepEqual(favoriteGenres(lib,'tv'),[80]);assert.deepEqual(favoriteGenres([],'movie'),[]);
 const a=[{type:'movie',id:1},{type:'movie',id:2},{type:'movie',id:3}],b=[{type:'tv',id:1},{type:'movie',id:2},{type:'tv',id:5}];
 assert.deepEqual(missedPicks([a,b],new Set(['movie:3'])).map(x=>x.type+x.id),['movie1','tv1','movie2','tv5']);
 assert.equal(missedPicks([a,b],{},2).length,2);
}
import {genreDNA,radarPoints} from '../film-new.mjs';
{
 const lib=[{rating:9,genres:['Gerilim','Suç']},{status:'watched',genres:['Dram','Gerilim']},{rating:7,genres:['Aksiyon & Macera']},{status:'watchlist',genres:['Korku']}];
 const d=genreDNA(lib);assert.equal(d.top,'Gerilim');assert.equal(d.title,'Gerilim avcısı');assert.equal(d.axes[0].value,1);assert.ok(d.axes.some(a=>a.name==='Aksiyon'));assert.ok(!d.axes.some(a=>a.name==='Korku'));assert.equal(d.total,3);
 assert.deepEqual(genreDNA([{rating:9,genres:['Dram']}]).axes,[]);
 assert.deepEqual(radarPoints([1,1,1,1],50,50,10),[[50,40],[60,50],[50,60],[40,50]]);
}
