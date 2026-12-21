import assert from 'node:assert/strict';
import {CloudLibrary} from '../film-cloud.mjs';
const storage=new Map();
globalThis.localStorage={get length(){return storage.size},key:i=>[...storage.keys()][i],getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
globalThis.window={addEventListener(){}};
Object.defineProperty(globalThis,'navigator',{value:{onLine:true,locks:{request:async(key,options,fn)=>fn({})}},configurable:true});
let clock=1_000_000;const ts=ms=>({toMillis:()=>ms});
const records=new Map(),listeners=new Set();let reads=0;
const run=t=>{const docs=[...records].filter(([k,d])=>k.startsWith(t.uid+'/')&&(!t.after||d.updatedAt.toMillis()>t.after)).map(([k,data])=>({id:k.slice(t.uid.length+1),data:()=>data}));reads+=docs.length;return {metadata:{fromCache:false},docs}};
const db={
 collection:(db,_u,uid)=>({uid}),query:(c,w)=>({...c,after:w}),where:(f,op,v)=>v.toMillis(),Timestamp:{fromMillis:ts},
 doc:(db,_u,uid,_l,key)=>uid+'/'+key,serverTimestamp:()=>ts(++clock),
 onSnapshot:(t,o,cb)=>{const l={t,cb};listeners.add(l);queueMicrotask(()=>cb(run(t)));return()=>listeners.delete(l)},
 runTransaction:async(d,fn)=>{const r=await fn({get:async k=>({exists:()=>records.has(k),data:()=>records.get(k)}),set:(k,v)=>records.set(k,v)});queueMicrotask(()=>listeners.forEach(l=>l.cb(run(l.t))));return r}
};
const mk=()=>{const st={};const c=new CloudLibrary({onLibrary:v=>{st.shown=v},onState:v=>{st.state=v}});c.sdk={db};c.db={};return [c,st]};
const wait=async p=>{for(let i=0;i<200;i++){if(p())return;await new Promise(r=>setTimeout(r,5))}assert.fail('timeout')};
for(let i=1;i<=50;i++)records.set('a/movie:'+i,{payload:JSON.stringify({id:i,type:'movie',title:'M'+i,status:'watched',at:10}),deleted:false,updatedAt:ts(clock+=60e3)});
let [c,st]=mk();c.switchUser({uid:'a'});await wait(()=>st.state.status==='synced');
assert.equal(Object.keys(st.shown).length,50);assert.equal(reads,50,'first start reads everything');
c.switchUser(null);reads=0;
// Another device changes one record and deletes one.
records.set('a/movie:3',{payload:JSON.stringify({id:3,type:'movie',title:'Changed',status:'watched',at:10}),deleted:false,updatedAt:ts(clock+=10*60e3)});
records.set('a/movie:4',{payload:'',deleted:true,updatedAt:ts(++clock)});
[c,st]=mk();c.switchUser({uid:'a'});await wait(()=>st.state.status==='synced');
assert.ok(reads<=8,'second start reads only recent changes, got '+reads);
assert.equal(st.shown['movie:3'].title,'Changed');assert.equal(st.shown['movie:4'],undefined);assert.equal(Object.keys(st.shown).length,49);
// Local write still syncs and stays.
c.save(st.shown,{...st.shown,'movie:99':{id:99,type:'movie',title:'New',status:'watchlist',at:1}});
await wait(()=>st.state.status==='synced'&&st.shown['movie:99']?.title==='New');assert.equal(Object.keys(st.shown).length,50);
console.log('PASS — incremental library sync');
