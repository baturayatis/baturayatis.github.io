import {FIREBASE_CONFIG,FIREBASE_SDK} from './film-cloud-config.mjs?v=15';
import {changesBetween,applyChange,overlayChanges,remoteEntry} from './film-sync-model.mjs?v=15';
import {loadLibrary} from './film-model.mjs?v=15';
const prefix='izlerim-cloud-v1:';
const safeError=e=>String(e?.code||'').split('/').at(-1);
export class CloudLibrary {
 constructor({onLibrary,onState}){
  this.onLibrary=onLibrary;this.onState=onState;
  this.user=null;this.status='starting';this.remote={};this.volatile=new Map();this.running=false;this.epoch=0;this.ready=false;this.retry=null;this.unsubscribe=null;
  this.network=()=>{if(navigator.onLine){if(this.status==='error'&&!this.sdk)this.start();else this.flush()}else if(this.user)this.setStatus('offline')};
  window.addEventListener('online',this.network);window.addEventListener('offline',this.network);
  window.addEventListener('storage',e=>{if(this.user&&e.key?.startsWith(this.opPrefix())){this.publish();this.flush()}});
 }
 info(){return {user:this.user?{uid:this.user.uid,name:this.user.displayName||'',email:this.user.email||''}:null,status:this.status,ready:this.ready,pending:this.user?this.queue().length:0,error:this.error||'',available:!!this.sdk}}
 emit(){this.onState?.(this.info())}
 setStatus(s,error=''){this.status=s;this.error=error;this.emit()}
 key(uid=this.user?.uid){return prefix+'cache:'+uid}
 opPrefix(uid=this.user?.uid){return prefix+'op:'+uid+':'}
 read(k,fallback){try{return JSON.parse(localStorage.getItem(k)||'null')??fallback}catch{return fallback}}
 write(k,v){const text=JSON.stringify(v);try{localStorage.setItem(k,text);return true}catch{try{if(globalThis.izlerimFreeCacheSpace?.()){localStorage.setItem(k,text);return true}}catch{}return false}}
 queue(uid=this.user?.uid){
  if(!uid)return[];
  const p=this.opPrefix(uid),all=new Map();
  try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k?.startsWith(p)){const op=this.read(k,null);if(op?.id&&op.key)all.set(op.id,op)}}}catch{}
  for(const [k,op] of this.volatile)if(k.startsWith(p))all.set(op.id,op);
  return [...all.values()].sort((a,b)=>a.created-b.created||a.id.localeCompare(b.id));
 }
 publish(){
  if(!this.user)return;
  this.onLibrary?.(overlayChanges(this.remote,this.queue()),this.user.uid);
  this.emit();
 }
 async start(){
  if(this.sdk||this.starting)return;
  this.starting=true;this.setStatus('starting');
  try{
   const base='https://www.gstatic.com/firebasejs/'+FIREBASE_SDK+'/firebase-';
   const [app,auth,db]=await Promise.all([import(base+'app.js'),import(base+'auth.js'),import(base+'firestore.js')]);
   const instance=app.getApps().length?app.getApp():app.initializeApp(FIREBASE_CONFIG);
   this.sdk={auth,db,instance};this.auth=auth.getAuth(instance);this.db=db.getFirestore(instance);
   auth.onAuthStateChanged(this.auth,user=>this.switchUser(user),()=>this.setStatus('error','auth'));
  }catch(e){this.setStatus('error',safeError(e)||'connection')}
  finally{this.starting=false}
 }
 async signIn(){
  if(!this.sdk){this.start();return;}
  try{const provider=new this.sdk.auth.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});this.setStatus('signing');await this.sdk.auth.signInWithPopup(this.auth,provider)}
  catch(e){const code=safeError(e);this.setStatus('guest',code==='popup-closed-by-user'?'':code||'signin')}
 }
 async signOut(){
  if(!this.sdk||!this.user)return;
  try{await this.sdk.auth.signOut(this.auth)}catch(e){this.setStatus('error',safeError(e)||'signout')}
 }
 switchUser(user){
  this.epoch++;const epoch=this.epoch;
  this.unsubscribe?.();this.unsubscribe=null;clearTimeout(this.retry);this.retry=null;this.running=false;this.ready=false;this.user=user;this.remote={};
  if(!user){this.onLibrary?.(null,null);this.setStatus('guest');return;}
  const uid=user.uid;this.remote=loadLibrary(this.read(this.key(uid),{}));this.setStatus('connecting');this.publish();
  const {db}=this.sdk;
  const collection=db.collection(this.db,'users',uid,'library');
  // Incremental sync: after one full read, listen only to records changed since the last sync.
  // A full read of a big library on every app start used up the free daily read quota.
  const metaKey=prefix+'meta:'+uid,meta=this.read(metaKey,{}),haveCache=Object.keys(this.remote).length>0;
  const incremental=haveCache&&meta.since>0&&Date.now()-(meta.full||0)<7*864e5&&typeof db.query==='function';
  const target=incremental?db.query(collection,db.where('updatedAt','>',db.Timestamp.fromMillis(meta.since-5*60e3))):collection;
  const millis=d=>{const t=d?.updatedAt;return typeof t?.toMillis==='function'?t.toMillis():0};
  this.unsubscribe=db.onSnapshot(target,{includeMetadataChanges:true},snap=>{
   if(epoch!==this.epoch)return;
   if(snap.metadata.fromCache){if(!navigator.onLine)this.setStatus('offline');return}
   let since=meta.since||0;
   if(incremental){for(const doc of snap.docs){const data=doc.data(),value=remoteEntry(doc.id,data);if(value)this.remote[doc.id]=value;else delete this.remote[doc.id];since=Math.max(since,millis(data))}}
   else{const remote={};for(const doc of snap.docs){const data=doc.data(),value=remoteEntry(doc.id,data);if(value)remote[doc.id]=value;since=Math.max(since,millis(data))}this.remote=remote;meta.full=Date.now()}
   this.ready=true;
   if(this.write(this.key(uid),this.remote)){meta.since=since||Date.now();this.write(metaKey,meta)}else{try{localStorage.removeItem(metaKey)}catch{}}
   this.publish();this.setStatus(this.queue().length?'syncing':'synced');this.flush();
  },e=>{if(epoch===this.epoch)this.setStatus('error',safeError(e)||'read')});
  if(!navigator.onLine)this.setStatus('offline');
 }
 save(before,after){
  if(!this.user)return false;
  const ops=changesBetween(before,after);
  if(!ops.length)return true;
  const uid=this.user.uid;
  let durable=true;
  for(let i=0;i<ops.length;i++){
   const op={...ops[i],id:crypto.randomUUID(),created:Date.now()+i/1000},k=this.opPrefix(uid)+op.id;
   if(!this.write(k,op)){this.volatile.set(k,op);durable=false}
  }
  this.setStatus(navigator.onLine?'syncing':'offline',durable?'':'storage');this.flush();
  return durable;
 }
 async flush(){
  if(!this.user||!this.sdk||!this.ready||this.running||!navigator.onLine)return;
  if(!this.queue().length)return;
  this.running=true;const epoch=this.epoch,uid=this.user.uid;
  const run=async()=>{
   const {db}=this.sdk;
   for(const op of this.queue(uid)){
    if(epoch!==this.epoch||!navigator.onLine)return;
    const k=this.opPrefix(uid)+op.id;
    // Another tab may have flushed the same operation while this tab waited.
    if(!this.read(k,null)&&!this.volatile.has(k))continue;
    const ref=db.doc(this.db,'users',uid,'library',op.key);
    const result=await db.runTransaction(this.db,async tx=>{
     const prior=await tx.get(ref),current=prior.exists()?remoteEntry(op.key,prior.data()):null;
     const next=applyChange(current,op);
     if(op.kind==='patch'&&!current)return null;
     const payload=next?JSON.stringify(next):'';
     if(payload.length>280000)throw Object.assign(new Error('record too large'),{code:'record-too-large'});
     tx.set(ref,{payload,deleted:!next,updatedAt:db.serverTimestamp()});return next;
    });
    // Remove only the acknowledged operation, never any newer local changes.
    if(epoch===this.epoch){if(result)this.remote[op.key]=result;else delete this.remote[op.key];this.write(this.key(uid),this.remote)}
    try{localStorage.removeItem(k)}catch{}this.volatile.delete(k);
    if(epoch!==this.epoch)return;
    this.publish();
   }
  };
  try{
   if(navigator.locks?.request){await navigator.locks.request(prefix+'flush:'+uid,{ifAvailable:true},async lock=>{if(lock)await run()})}else await run();
   if(epoch===this.epoch)this.setStatus(this.queue().length?'syncing':'synced');
  }catch(e){if(epoch===this.epoch)this.setStatus(navigator.onLine?'error':'offline',safeError(e)||'write')}
  finally{
   if(epoch===this.epoch){this.running=false;clearTimeout(this.retry);if(this.queue().length&&navigator.onLine)this.retry=setTimeout(()=>this.flush(),this.status==='error'?20000:1500)}
  }
 }
}
