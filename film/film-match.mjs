// "Birlikte ne izlesek?" — live swipe-matching rooms on Firestore.
// rooms/{CODE}: {host, type, members[], names{uid:name}, pool[{k,id,t,title,year,poster,vote}], createdAt, updatedAt}
// rooms/{CODE}/votes/{uid}: {yes[k], no[k], updatedAt}
export const CODE_ALPHABET='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CODE_RX=/^(\d{4}|[A-HJ-NP-Z2-9]{6})$/; // 4-digit codes; old 6-char codes still open
export const MAX_MEMBERS=8,MAX_POOL=120,MAX_VOTES=300;
export function makeCode(rand=Math.random){return String(1000+Math.floor(rand()*9000)%9000)}
export function cleanCode(v){const raw=String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,'');if(/^\d{4}$/.test(raw))return raw;const c=raw.replace(/[O0]/g,'').slice(0,6);return CODE_RX.test(c)?c:null}
const s=(v,n)=>String(v??'').slice(0,n);
export function poolItem(x,type){
 const t=x?.type||x?.media_type||type;const id=+x?.id;if(!(t==='movie'||t==='tv')||!Number.isInteger(id)||id<=0)return null;
 const poster=x.poster??x.poster_path;
 return {k:t+':'+id,id,t,title:s(x.title||x.name,120)||'İsimsiz',year:s(x.year||x.release_date||x.first_air_date,4),poster:typeof poster==='string'&&/^\/[\w.-]+\.(jpg|jpeg|png|webp)$/i.test(poster)?poster:'',vote:Math.round((+(x.vote??x.vote_average)||0)*10)/10};
}
// Seeded PRNG so every member sees the same order for the same room.
export function seeded(seed){let h=2166136261;for(const c of String(seed)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return()=>{h+=0x6D2B79F5;let t=h;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
export function shuffle(list,seed){const a=list.slice(),r=seeded(seed);for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
// Interleave: personal watchlist picks first-ish, popular fill the gaps.
export function buildPool(personal,popular,seed,type){
 const seen=new Set(),out=[];const P=shuffle(personal.map(x=>poolItem(x,type)).filter(x=>x&&x.t===type),seed+'p'),Q=shuffle(popular.map(x=>poolItem(x,type)).filter(x=>x&&x.t===type),seed+'q');
 let i=0,j=0;while((i<P.length||j<Q.length)&&out.length<MAX_POOL){const take=i<P.length&&(j>=Q.length||out.length%3!==2)?P[i++]:Q[j++];if(!seen.has(take.k)){seen.add(take.k);out.push(take)}}
 return out;
}
// A joining member's watchlist goes into the part of the deck nobody has reached yet.
export function mergePool(pool,mine,seed,type,votes={}){
 const have=new Set(pool.map(x=>x.k));const add=shuffle(mine.map(x=>poolItem(x,type)).filter(x=>x&&x.t===type&&!have.has(x.k)),seed);if(!add.length)return pool;
 const voted=new Set(Object.values(votes).flatMap(v=>[...(v?.yes||[]),...(v?.no||[])]));
 let start=0;pool.forEach((x,i)=>{if(voted.has(x.k))start=i+1});
 const head=pool.slice(0,start),tail=pool.slice(start),out=[...head];let a=0;
 for(let i=0;i<tail.length||a<add.length;i++){if(a<add.length&&(i%2===0||i>=tail.length))out.push(add[a++]);if(i<tail.length)out.push(tail[i])}
 return out.slice(0,MAX_POOL);
}
export function nextCard(pool,mine){const done=new Set([...(mine?.yes||[]),...(mine?.no||[])]);return pool.find(x=>!done.has(x.k))||null}
export function progressOf(pool,mine){const done=new Set([...(mine?.yes||[]),...(mine?.no||[])]);return {done:pool.filter(x=>done.has(x.k)).length,total:pool.length}}
export function matchesOf(room,votes){
 const m=room?.members||[];if(m.length<2)return [];
 return (room.pool||[]).filter(x=>m.every(u=>votes?.[u]?.yes?.includes(x.k)));
}
export function waitingOn(room,votes,key){return (room?.members||[]).filter(u=>!votes?.[u]?.yes?.includes(key)&&!votes?.[u]?.no?.includes(key))}

export class MatchRooms{
 constructor(cloud){this.cloud=cloud;this.unsubs=[]}
 get ready(){return !!(this.cloud?.sdk&&this.cloud?.user&&this.cloud?.db)}
 get uid(){return this.cloud?.user?.uid||null}
 f(){return this.cloud.sdk.db}
 ref(...p){return this.f().doc(this.cloud.db,...p)}
 async create(type,name,pool,rand=Math.random){
  if(!this.ready)throw Error('signin');const f=this.f(),uid=this.uid;
  for(let n=0;n<12;n++){const code=makeCode(rand);
   const ok=await f.runTransaction(this.cloud.db,async tx=>{const r=this.ref('rooms',code),snap=await tx.get(r);if(snap.exists())return false;
    tx.set(r,{host:uid,type,members:[uid],names:{[uid]:s(name,40)||'Ben'},pool:pool.slice(0,MAX_POOL),createdAt:f.serverTimestamp(),updatedAt:f.serverTimestamp()});return true});
   if(ok)return code}
  throw Error('busy');
 }
 async join(code,name){
  if(!this.ready)throw Error('signin');const f=this.f(),uid=this.uid;
  return f.runTransaction(this.cloud.db,async tx=>{const r=this.ref('rooms',code),snap=await tx.get(r);if(!snap.exists())throw Error('notfound');const d=snap.data();
   if(d.members.includes(uid))return d;if(d.members.length>=MAX_MEMBERS)throw Error('full');
   tx.update(r,{members:[...d.members,uid],names:{...d.names,[uid]:s(name,40)||'Arkadaş'},updatedAt:f.serverTimestamp()});return {...d,members:[...d.members,uid]}});
 }
 async addPool(code,pool){await this.f().updateDoc(this.ref('rooms',code),{pool:pool.slice(0,MAX_POOL),updatedAt:this.f().serverTimestamp()})}
 async vote(code,key,yes){const f=this.f();await f.setDoc(this.ref('rooms',code,'votes',this.uid),{[yes?'yes':'no']:f.arrayUnion(key),[yes?'no':'yes']:f.arrayRemove(key),updatedAt:f.serverTimestamp()},{merge:true})}
 async undo(code,key){const f=this.f();await f.setDoc(this.ref('rooms',code,'votes',this.uid),{yes:f.arrayRemove(key),no:f.arrayRemove(key),updatedAt:f.serverTimestamp()},{merge:true})}
 watch(code,cb,onErr){
  this.stop();const f=this.f();const state={room:null,votes:{}};const emit=()=>state.room&&cb({room:state.room,votes:state.votes});
  this.unsubs.push(f.onSnapshot(this.ref('rooms',code),snap=>{state.room=snap.exists()?snap.data():null;if(!state.room){cb({room:null,votes:{}});return}emit()},onErr));
  this.unsubs.push(f.onSnapshot(f.collection(this.cloud.db,'rooms',code,'votes'),qs=>{const v={};qs.forEach(d=>{v[d.id]=d.data()});state.votes=v;emit()},onErr));
 }
 stop(){this.unsubs.forEach(u=>{try{u()}catch{}});this.unsubs=[]}
 async leave(code,room){
  const f=this.f(),uid=this.uid;this.stop();
  try{await f.deleteDoc(this.ref('rooms',code,'votes',uid))}catch{}
  if(room?.host===uid&&(room.members||[]).length<=1){try{await f.deleteDoc(this.ref('rooms',code))}catch{}return}
  if(room?.members?.includes(uid)){const names={...room.names};delete names[uid];try{await f.updateDoc(this.ref('rooms',code),{members:room.members.filter(u=>u!==uid),names,updatedAt:f.serverTimestamp()})}catch{}}
 }
}
