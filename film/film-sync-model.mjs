// Changes are stored by title, not as one overwritable account snapshot.
// Concurrent edits to different fields/episodes merge; explicit deletions stay deleted.
import {cleanEntry,loadLibrary,recalculate} from './film-model.mjs?v=12';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o||{},k);
const validKey=k=>/^(movie|tv):[1-9]\d{0,14}$/.test(k);
const maps=['eps','durations'];
export function changesBetween(before,after){
 const a=loadLibrary(before),b=loadLibrary(after),ops=[];
 for(const k of new Set([...Object.keys(a),...Object.keys(b)])){
  if(!validKey(k))continue;
  if(!b[k]){ops.push({key:k,kind:'delete'});continue}
  if(!a[k]){ops.push({key:k,kind:'create',entry:b[k]});continue}
  const fields={},mapChanges={};
  for(const name of Object.keys(b[k])){
   if(maps.includes(name)){
    const diff={};
    for(const key of new Set([...Object.keys(a[k][name]||{}),...Object.keys(b[k][name]||{})])){
     if(!own(b[k][name],key))diff[key]=null;
     else if(!same(a[k][name]?.[key],b[k][name][key]))diff[key]=b[k][name][key];
    }
    if(Object.keys(diff).length)mapChanges[name]=diff;
   }else if(!same(a[k][name],b[k][name]))fields[name]=b[k][name];
  }
  if(Object.keys(fields).length||Object.keys(mapChanges).length)ops.push({key:k,kind:'patch',fields,mapChanges});
 }
 return ops;
}
export function applyChange(current,op){
 if(!op||!validKey(op.key))return current||null;
 const [type,id]=op.key.split(':');
 if(op.kind==='delete')return null;
 if(op.kind==='create'){
  const incoming=cleanEntry(op.entry,type,+id);
  if(!incoming)return current||null;
  if(!current)return incoming;
  // Existing records survive an explicit import or simultaneous first addition.
  const newer=incoming.at>current.at?incoming:current,older=newer===incoming?current:incoming;
  const eps={...older.eps,...newer.eps};
  for(const [k,t] of Object.entries(older.eps||{}))eps[k]=Math.max(t,eps[k]||0);
  return recalculate(cleanEntry({...older,...newer,eps,durations:{...older.durations,...newer.durations},notes:newer.notes||older.notes,rating:newer.rating||older.rating},type,+id));
 }
 if(op.kind!=='patch'||!current)return current||null;
 const next={...current};
 for(const [k,v] of Object.entries(op.fields||{}))if(own(current,k)&&!maps.includes(k)&&k!=='id'&&k!=='type')next[k]=v;
 for(const name of maps){
  if(!op.mapChanges?.[name])continue;
  const m={...current[name]};
  for(const [k,v] of Object.entries(op.mapChanges[name]))if(/^\d+x\d+$/.test(k)){if(v===null)delete m[k];else m[k]=v}
  next[name]=m;
 }
 const clean=cleanEntry(next,type,+id);
 if(clean?.type==='tv'&&op.mapChanges?.eps)recalculate(clean);
 return clean;
}
export function overlayChanges(remote,ops){
 const result=loadLibrary(remote);
 for(const op of ops||[]){
  if(!validKey(op?.key))continue;
  const entry=applyChange(result[op.key],op);
  if(entry)result[op.key]=entry;else delete result[op.key];
 }
 return result;
}
export function remoteEntry(key,data){
 if(!validKey(key)||!data||data.deleted===true||typeof data.payload!=='string')return null;
 try{const [type,id]=key.split(':');return cleanEntry(JSON.parse(data.payload),type,+id)}catch{return null}
}
