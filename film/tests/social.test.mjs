import assert from 'node:assert/strict';
import {weekKey,socialSnapshot,feedFrom,leaderboard,suggestHandle,HANDLE_RX} from '../film-social.mjs';
assert.equal(weekKey(Date.UTC(2026,11,21,9)),'2026-W52');assert.equal(weekKey(Date.UTC(2027,0,1,9)),'2026-W53');assert.equal(weekKey(Date.UTC(2026,0,1,9)),'2026-W01');
assert.equal(weekKey(Date.UTC(2026,11,20,22)),'2026-W52'); // Sunday 22:00 UTC = Monday 01:00 TR
assert.equal(suggestHandle('Baturay Atış'),'baturay_atis');assert.ok(HANDLE_RX.test(suggestHandle('Çağrı Şükrü Öz')));assert.ok(HANDLE_RX.test(suggestHandle('李')));
const now=Date.UTC(2026,11,23,12),d=h=>now-h*3600e3;
const lib={'movie:1':{type:'movie',id:1,title:'Dune',status:'watched',watchedAt:d(5),runtime:155,rating:9,poster:'/p.jpg'},
 'movie:2':{type:'movie',id:2,title:'Old',status:'watched',watchedAt:Date.UTC(2026,5,1),runtime:100},
 'movie:3':{type:'movie',id:3,title:'Later',status:'watchlist'},
 'tv:9':{type:'tv',id:9,title:'Silo',runtime:50,eps:{'2x1':d(30),'2x2':d(29),'2x3':d(2),'0x1':d(1)},durations:{'2x3':60}}};
const s=socialSnapshot(lib,now);
assert.equal(s.week,'2026-W52');assert.equal(s.movies,2);assert.equal(s.episodes,3);assert.equal(s.weekMovies,1);assert.equal(s.weekEpisodes,3);assert.equal(s.weekMinutes,155+50+50+60);
assert.deepEqual(s.recent.map(r=>[r.kind,r.title,r.count]),[['eps','Silo',1],['movie','Dune',1],['eps','Silo',2],['movie','Old',1]]);
assert.equal(s.recent[2].e,2);assert.equal(s.recent[1].rating,9);
const profiles=[{uid:'a',name:'Ali',handle:'ali',week:'2026-W52',weekMinutes:300,recent:[{title:'X',at:5}]},{uid:'b',name:'Ece',handle:'ece',week:'2026-W51',weekMinutes:900,recent:[{title:'Y',at:9}]},{uid:'me',name:'Ben',handle:'ben',me:true,...s}];
assert.deepEqual(feedFrom(profiles).slice(-2).map(x=>x.who),['Ece','Ali']);
assert.deepEqual(leaderboard(profiles,now).map(x=>[x.name,x.minutes]),[['Ben',315],['Ali',300],['Ece',0]]);
console.log('social ok');
// Social class against a tiny fake Firestore
import {Social} from '../film-social.mjs';
const store=new Map();const snap=(id,v)=>({id,exists:()=>v!==undefined,data:()=>v});
const f={doc:(db,...p)=>p.join('/'),serverTimestamp:()=>'TS',
 getDoc:async k=>snap(k.split('/').pop(),store.get(k)),setDoc:async(k,v)=>{store.set(k,v)},deleteDoc:async k=>{store.delete(k)},
 collection:(db,...p)=>p.join('/'),getDocs:async c=>({docs:[...store.keys()].filter(k=>k.startsWith(c+'/')&&k.split('/').length===c.split('/').length+1).map(k=>snap(k.split('/').pop(),store.get(k)))}),
 runTransaction:async(db,fn)=>fn({get:async k=>snap(k,store.get(k)),set:(k,v)=>store.set(k,v),delete:k=>store.delete(k)})};
const mk=uid=>new Social({sdk:{db:f},db:{},user:{uid}});
const a=mk('A'),b=mk('B');
await a.claim('ali',' Ali ',{week:'2026-W52',weekMinutes:10,weekEpisodes:1,weekMovies:0,movies:0,episodes:1,recent:[]});
assert.equal(store.get('handles/ali').uid,'A');assert.equal(a.profile.name,'Ali');
await assert.rejects(()=>b.claim('ali','B',{}),/taken/);
await b.claim('bea','Bea',{recent:[]});
assert.equal(await b.follow('@Ali'),'A');await assert.rejects(()=>b.follow('nope'),/notfound/);await assert.rejects(()=>a.follow('ali'),/self/);
const fr=await b.friends();assert.deepEqual(fr.map(x=>x.handle),['ali']);
await a.claim('ali2','Ali',{recent:[]});assert.equal(store.has('handles/ali'),false);assert.equal(store.get('handles/ali2').uid,'A');
assert.equal(await a.publish({week:'x',recent:[1]}),true);assert.equal(store.get('profiles/A').handle,'ali2');
await a.disable();assert.equal(store.has('profiles/A'),false);assert.equal(store.has('handles/ali2'),false);
assert.equal((await b.friends())[0].gone,true);
console.log('social class ok');
