import assert from 'node:assert/strict';
import {makeCode,cleanCode,CODE_RX,poolItem,buildPool,mergePool,nextCard,progressOf,matchesOf,waitingOn,shuffle,MatchRooms,MAX_POOL} from '../film-match.mjs';

for(let i=0;i<200;i++)assert.ok(CODE_RX.test(makeCode()));
assert.equal(cleanCode(' 48 21 '),'4821');assert.equal(cleanCode('482'),null);for(let i=0;i<50;i++)assert.match(makeCode(),/^[1-9]\d{3}$/);
assert.equal(cleanCode(' k7m-2qx '),'K7M2QX');assert.equal(cleanCode('abc'),null);assert.equal(cleanCode('IOIOIO'),null);
assert.equal(poolItem({id:5,title:'A',release_date:'2020-01-02',poster_path:'/x.jpg',vote_average:7.345},'movie').vote,7.3);
assert.equal(poolItem({id:5,poster_path:'javascript:x'},'movie').poster,'');assert.equal(poolItem({id:-1},'movie'),null);
assert.deepEqual(shuffle([1,2,3,4,5],'s'),shuffle([1,2,3,4,5],'s'));
const mine=[1,2,3].map(id=>({id,type:'movie',title:'W'+id})),pop=Array.from({length:40},(_,i)=>({id:i+2,title:'P'+i,media_type:'movie'})).concat([{id:999,name:'TV',media_type:'tv'}]);
const pool=buildPool(mine,pop,'seed','movie');
assert.equal(new Set(pool.map(x=>x.k)).size,pool.length,'no dupes');assert.ok(pool.every(x=>x.t==='movie'));
assert.ok(pool.slice(0,5).filter(x=>x.title.startsWith('W')).length>=2,'watchlist early');
assert.ok(buildPool([],Array.from({length:300},(_,i)=>({id:i+1,title:'x'})),'s','movie').length<=MAX_POOL);
// Matching
const room={members:['a','b'],pool};
const k=pool.map(x=>x.k);
const votes={a:{yes:[k[0],k[1],k[2]],no:[k[3]]},b:{yes:[k[1],k[2]],no:[k[0]]}};
assert.deepEqual(matchesOf(room,votes).map(x=>x.k),[k[1],k[2]]);
assert.deepEqual(matchesOf({members:['a'],pool},votes),[]);
assert.equal(nextCard(pool,votes.a).k,k[4]);assert.deepEqual(progressOf(pool,votes.b),{done:3,total:pool.length});
assert.deepEqual(waitingOn(room,votes,k[3]),['b']);
// Joiner's watchlist lands after the voted part
const extra=[{id:500,type:'movie',title:'Mine'},{id:501,type:'movie',title:'Mine2'},{id:k[0].split(':')[1]*1,type:'movie',title:'dup'}];
const merged=mergePool(pool,extra,'j','movie',votes);
assert.equal(merged.length,Math.min(MAX_POOL,pool.length+2));assert.deepEqual(merged.slice(0,4).map(x=>x.k),k.slice(0,4));
assert.ok(merged.findIndex(x=>x.k==='movie:500')>=4&&merged.findIndex(x=>x.k==='movie:500')<8);
console.log('match pure ok');

// Room class against a fake Firestore
const store=new Map();const snap=(id,v)=>({id,exists:()=>v!==undefined,data:()=>v&&structuredClone(v)});
const U=(v)=>({__u:v}),R=(v)=>({__r:v});
const apply=(old={},patch)=>{const o={...old};for(const [key,v] of Object.entries(patch)){if(v?.__u!==undefined)o[key]=[...new Set([...(o[key]||[]),v.__u])];else if(v?.__r!==undefined)o[key]=(o[key]||[]).filter(x=>x!==v.__r);else o[key]=v}return o};
const listeners=[];const fire=()=>listeners.forEach(l=>l());
const f={doc:(db,...p)=>p.join('/'),collection:(db,...p)=>p.join('/'),serverTimestamp:()=>'TS',arrayUnion:U,arrayRemove:R,
 setDoc:async(key,v,o)=>{store.set(key,o?.merge?apply(store.get(key),v):apply({},v));fire()},updateDoc:async(key,v)=>{if(!store.has(key))throw Error('nodoc');store.set(key,apply(store.get(key),v));fire()},deleteDoc:async key=>{store.delete(key);fire()},
 runTransaction:async(db,fn)=>{const r=await fn({get:async key=>snap(key,store.get(key)),set:(key,v)=>store.set(key,v),update:(key,v)=>store.set(key,apply(store.get(key),v))});fire();return r},
 onSnapshot:(target,cb)=>{const l=()=>{if(target.split('/').length%2===0)cb(snap(target,store.get(target)));else{const docs=[...store.keys()].filter(x=>x.startsWith(target+'/')&&x.split('/').length===target.split('/').length+1).map(x=>snap(x.split('/').pop(),store.get(x)));cb({forEach:fn=>docs.forEach(fn)})}};listeners.push(l);l();return()=>listeners.splice(listeners.indexOf(l),1)}};
const mk=uid=>new MatchRooms({sdk:{db:f},db:{},user:{uid}});
const A=mk('A'),B=mk('B');
let n=0;const code=await A.create('movie','Baturay',pool,()=>(n++%7)/7);
assert.ok(CODE_RX.test(code));assert.deepEqual(store.get('rooms/'+code).members,['A']);
await assert.rejects(()=>B.join('ZZZZZZ','Eş'),/notfound/);
const joined=await B.join(code,'Eşim');assert.deepEqual(joined.members,['A','B']);assert.equal(store.get('rooms/'+code).names.B,'Eşim');
await B.join(code,'Eşim');assert.deepEqual(store.get('rooms/'+code).members,['A','B'],'idempotent');
let seen=null;A.watch(code,s=>{seen=s});
await A.vote(code,k[1],true);await B.vote(code,k[1],true);await B.vote(code,k[2],true);await A.vote(code,k[2],false);
assert.deepEqual(matchesOf(seen.room,seen.votes).map(x=>x.k),[k[1]]);
await A.vote(code,k[2],true);assert.deepEqual(seen.votes.A.no,[]);assert.deepEqual(matchesOf(seen.room,seen.votes).map(x=>x.k),[k[1],k[2]]);
await A.undo(code,k[2]);assert.deepEqual(matchesOf(seen.room,seen.votes).map(x=>x.k),[k[1]]);
await B.leave(code,store.get('rooms/'+code));assert.deepEqual(store.get('rooms/'+code).members,['A']);assert.equal(store.has('rooms/'+code+'/votes/B'),false);
assert.deepEqual(matchesOf(seen.room,seen.votes),[]);
A.stop();await A.leave(code,store.get('rooms/'+code));assert.equal(store.has('rooms/'+code),false);
console.log('match rooms ok');
