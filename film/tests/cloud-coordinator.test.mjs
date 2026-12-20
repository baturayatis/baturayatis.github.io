import assert from 'node:assert/strict';
import {CloudLibrary} from '../film-cloud.mjs';
const storage=new Map();
globalThis.localStorage={get length(){return storage.size},key:i=>[...storage.keys()][i],getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
globalThis.window={addEventListener(){}};
Object.defineProperty(globalThis,'navigator',{value:{onLine:true,locks:{request:async(key,options,fn)=>fn({})}},configurable:true});
const records=new Map(),listeners=new Map();
const snap=uid=>({metadata:{fromCache:false},docs:[...records].filter(([k])=>k.startsWith(uid+'/')).map(([k,data])=>({id:k.slice(uid.length+1),data:()=>data}))});
const db={
 collection:(db,_users,uid)=>uid,
 doc:(db,_users,uid,_library,key)=>uid+'/'+key,
 serverTimestamp:()=>Date.now(),
 onSnapshot:(uid,options,callback)=>{listeners.set(uid,callback);queueMicrotask(()=>callback(snap(uid)));return()=>listeners.delete(uid)},
 runTransaction:async(db,fn)=>{const changed=[];const result=await fn({get:async key=>({exists:()=>records.has(key),data:()=>records.get(key)}),set:(key,value)=>{records.set(key,value);changed.push(key.split('/')[0])}});for(const uid of changed)queueMicrotask(()=>listeners.get(uid)?.(snap(uid)));return result}
};
let shown,visibleUID,state;
const cloud=new CloudLibrary({onLibrary:(value,uid)=>{shown=value;visibleUID=uid},onState:v=>{state=v}});
cloud.sdk={db};cloud.db={};
const wait=async(predicate)=>{for(let i=0;i<150;i++){if(predicate())return;await new Promise(resolve=>setTimeout(resolve,5))}assert.fail('sync did not settle')};
cloud.switchUser({uid:'a',displayName:'A'});await wait(()=>state.status==='synced');
const movie={id:1,type:'movie',title:'Test',status:'watched',at:10};
assert.equal(cloud.save({}, {'movie:1':movie}),true);
await wait(()=>state.status==='synced'&&shown['movie:1']?.title==='Test');
assert.equal(records.size,1);
cloud.switchUser({uid:'b',displayName:'B'});await wait(()=>state.status==='synced');assert.equal(visibleUID,'b');assert.deepEqual(shown,{});
cloud.switchUser({uid:'a',displayName:'A'});await wait(()=>state.status==='synced');assert.equal(shown['movie:1'].title,'Test');
navigator.onLine=false;
assert.equal(cloud.save(shown,{'movie:1':{...shown['movie:1'],notes:'Offline edit'}}),true);assert.equal(state.status,'offline');assert.equal(state.pending,1);
navigator.onLine=true;await cloud.flush();await wait(()=>state.status==='synced'&&shown['movie:1'].notes==='Offline edit');
cloud.save(shown,{});await wait(()=>state.status==='synced'&&!shown['movie:1']);assert.equal(records.get('a/movie:1').deleted,true);
cloud.switchUser(null);assert.equal(visibleUID,null);assert.equal(shown,null);
console.log('PASS — acknowledged writes, account separation, persistent offline queue, reconnect, deletion tombstone and sign-out with fake Firestore SDK.');
