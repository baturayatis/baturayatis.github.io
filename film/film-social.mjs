// Sinevu · friends: public profile (opt-in), follow by handle, activity feed, weekly leaderboard.
// Firestore layout: profiles/{uid}, handles/{handle} -> {uid}, users/{uid}/friends/{friendUid}.

export const HANDLE_RX=/^[a-z0-9_]{3,20}$/;
export function suggestHandle(name){
 const map={ç:'c',ğ:'g',ı:'i',İ:'i',ö:'o',ş:'s',ü:'u'};
 const h=String(name||'').toLocaleLowerCase('tr').replace(/[çğıiöşü]/g,c=>map[c]||c).normalize('NFKD').replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'').slice(0,16);
 return h.length>=3?h:'sinevu_'+Math.random().toString(36).slice(2,7);
}
// Monday-start week in Türkiye time: "2026-W52".
export function weekKey(t=Date.now()){
 const d=new Date(t+3*3600e3);d.setUTCHours(0,0,0,0);const day=(d.getUTCDay()+6)%7;d.setUTCDate(d.getUTCDate()-day+3);
 const y=d.getUTCFullYear(),jan4=new Date(Date.UTC(y,0,4)),w=1+Math.round(((d-jan4)/864e5-3+((jan4.getUTCDay()+6)%7))/7);
 return y+'-W'+String(w).padStart(2,'0');
}
const str=(v,n)=>String(v||'').slice(0,n);
// Public snapshot of the library: weekly stats + last 20 activity groups (episodes of a show on one day are grouped).
const okAt=(t,now)=>Number.isFinite(t)&&t>946684800000&&t<now+864e5;
const mins=v=>{v=+v;return Number.isFinite(v)&&v>0&&v<1000?v:0};
export function socialSnapshot(lib,now=Date.now()){
 const wk=weekKey(now),events=[];let weekMinutes=0,weekEpisodes=0,weekMovies=0,movies=0,episodes=0;
 for(const e of Object.values(lib||{})){
  if(e.type==='movie'&&e.status==='watched'){movies++;const at=+(e.watchedAt||e.at||0);if(okAt(at,now)){events.push({kind:'movie',type:'movie',id:e.id,title:e.title,poster:e.poster,rating:e.rating||0,at});if(weekKey(at)===wk){weekMovies++;weekMinutes+=mins(e.runtime)||110}}}
  if(e.type==='tv'){const byDay={};for(const [k,at]of Object.entries(e.eps||{})){const [s,n]=k.split('x').map(Number);if(!(s>0))continue;episodes++;if(!okAt(+at,now))continue;
    if(weekKey(at)===wk){weekEpisodes++;weekMinutes+=mins(e.durations?.[k])||mins(e.runtime)||40}
    const day=new Date(at+3*3600e3).toISOString().slice(0,10),g=byDay[day]||(byDay[day]={count:0,at:0,s:0,e:0});g.count++;if(at>=g.at){g.at=at;g.s=s;g.e=n}}
   for(const g of Object.values(byDay))events.push({kind:'eps',type:'tv',id:e.id,title:e.title,poster:e.poster,rating:0,at:g.at,count:g.count,s:g.s,e:g.e})}
 }
 const recent=events.sort((a,b)=>b.at-a.at).slice(0,20).map(x=>({kind:x.kind,type:x.type,id:Number.isInteger(+x.id)?+x.id:0,title:str(x.title,120),poster:str(x.poster,80),rating:Number.isFinite(+x.rating)?+x.rating:0,at:Math.round(x.at),count:x.count|0||1,s:x.s|0,e:x.e|0}));
 return {week:wk,weekMinutes:Math.round(weekMinutes)|0,weekEpisodes,weekMovies,movies,episodes,recent};
}
export function feedFrom(profiles,limit=40){
 return profiles.flatMap(p=>(p.recent||[]).map(r=>({...r,who:p.name||p.handle,handle:p.handle,uid:p.uid}))).sort((a,b)=>b.at-a.at).slice(0,limit);
}
export function leaderboard(profiles,now=Date.now()){
 const wk=weekKey(now);
 return profiles.map(p=>({uid:p.uid,name:p.name||p.handle,handle:p.handle,me:!!p.me,minutes:p.week===wk?+p.weekMinutes||0:0,episodes:p.week===wk?+p.weekEpisodes||0:0,movies:p.week===wk?+p.weekMovies||0:0})).sort((a,b)=>b.minutes-a.minutes||a.name.localeCompare(b.name,'tr'));
}

export class Social{
 constructor(cloud){this.cloud=cloud;this.profile=undefined;this.lastSig=''}
 get ready(){return !!(this.cloud?.sdk&&this.cloud?.user&&this.cloud?.db)}
 get uid(){return this.cloud?.user?.uid||null}
 f(){return this.cloud.sdk.db}
 ref(...p){return this.f().doc(this.cloud.db,...p)}
 async loadMine(){if(!this.ready)return null;const s=await this.f().getDoc(this.ref('profiles',this.uid));this.profile=s.exists()?{uid:this.uid,...s.data(),me:true}:null;return this.profile}
 async claim(handle,name,snapshot){
  if(!this.ready)throw Error('signin');handle=String(handle||'').toLowerCase();if(!HANDLE_RX.test(handle))throw Error('handle');
  const f=this.f(),db=this.cloud.db,uid=this.uid;name=str(name,40).trim()||handle;
  await f.runTransaction(db,async tx=>{
   const hRef=this.ref('handles',handle),hs=await tx.get(hRef);if(hs.exists()&&hs.data().uid!==uid)throw Error('taken');
   const pRef=this.ref('profiles',uid),ps=await tx.get(pRef),old=ps.exists()?ps.data().handle:null;
   if(!hs.exists())tx.set(hRef,{uid});
   if(old&&old!==handle)tx.delete(this.ref('handles',old));
   tx.set(pRef,{handle,name,...snapshot,updatedAt:f.serverTimestamp()});
  });
  this.lastSig='';return this.loadMine();
 }
 async publish(snapshot){
  if(!this.ready||!this.profile)return false;const sig=JSON.stringify(snapshot);if(sig===this.lastSig)return true;
  await this.f().setDoc(this.ref('profiles',this.uid),{handle:this.profile.handle,name:this.profile.name,...snapshot,updatedAt:this.f().serverTimestamp()});this.lastSig=sig;return true;
 }
 async disable(){
  if(!this.ready)return;const f=this.f(),db=this.cloud.db,uid=this.uid;
  await f.runTransaction(db,async tx=>{const pRef=this.ref('profiles',uid),ps=await tx.get(pRef);if(ps.exists()){const h=ps.data().handle;if(h)tx.delete(this.ref('handles',h));tx.delete(pRef)}});
  this.profile=null;
 }
 async follow(handle){
  if(!this.ready)throw Error('signin');handle=String(handle||'').toLowerCase().replace(/^@/,'').trim();if(!HANDLE_RX.test(handle))throw Error('handle');
  const h=await this.f().getDoc(this.ref('handles',handle));if(!h.exists())throw Error('notfound');const uid=h.data().uid;if(uid===this.uid)throw Error('self');
  await this.f().setDoc(this.ref('users',this.uid,'friends',uid),{addedAt:this.f().serverTimestamp()});return uid;
 }
 async unfollow(uid){if(!this.ready)return;await this.f().deleteDoc(this.ref('users',this.uid,'friends',uid))}
 async friends(){
  if(!this.ready)return [];const f=this.f(),snap=await f.getDocs(f.collection(this.cloud.db,'users',this.uid,'friends'));
  const ids=snap.docs.map(d=>d.id).slice(0,60);
  const docs=await Promise.all(ids.map(id=>f.getDoc(this.ref('profiles',id)).catch(()=>null)));
  return docs.map((d,i)=>d?.exists()?{uid:ids[i],...d.data()}:{uid:ids[i],gone:true});
 }
}
