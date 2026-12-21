// Sinevu · new-episode push notifications (client side).
import {PUBLIC_API_URL} from './film-api.mjs?v=19';
const api=(svc,extra='')=>PUBLIC_API_URL+'?service='+svc+extra;
const u8=b64=>{const s=atob(b64.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((b64.length+3)%4));return Uint8Array.from(s,c=>c.charCodeAt(0))};
export const pushSupported=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
export async function currentSubscription(){if(!pushSupported())return null;const reg=await navigator.serviceWorker.ready;return reg.pushManager.getSubscription()}
async function post(svc,body){const r=await fetch(api(svc),{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});if(!r.ok&&r.status!==410)throw Object.assign(Error('push '+svc+' '+r.status),{status:r.status});return r.json()}
// Shows worth watching for new episodes: in the library, not finished/cancelled for good.
export function pushShows(entries){return [...new Set((entries||[]).filter(e=>e.type==='tv'&&!/ended|canceled|cancelled/i.test(e.showStatus||'')).map(e=>+e.id).filter(n=>n>0))].slice(0,500)}
export async function enablePush(entries){
 if(!pushSupported())throw Object.assign(Error('unsupported'),{code:'unsupported'});
 const perm=await Notification.requestPermission();if(perm!=='granted')throw Object.assign(Error('denied'),{code:'denied'});
 const reg=await navigator.serviceWorker.ready;let sub=await reg.pushManager.getSubscription();
 if(!sub){const {key}=await fetch(api('push-key'),{credentials:'omit'}).then(r=>{if(!r.ok)throw Error('key');return r.json()});sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:u8(key)})}
 await syncPush(entries,true,sub);
 try{await post('push-test',{endpoint:sub.endpoint})}catch{}
 return true;
}
export async function disablePush(){const sub=await currentSubscription();if(!sub)return;try{await post('push-unsub',{endpoint:sub.endpoint})}catch{}try{await sub.unsubscribe()}catch{}try{localStorage.removeItem('sinevu-push-sync')}catch{}}
// Keep the server's show list in step with the library (at most daily unless it changed).
export async function syncPush(entries,force=false,sub=null){
 try{sub=sub||await currentSubscription();if(!sub)return false;const shows=pushShows(entries),sig=shows.join(',');
  let last={};try{last=JSON.parse(localStorage.getItem('sinevu-push-sync')||'{}')}catch{}
  if(!force&&last.sig===sig&&Date.now()-(last.at||0)<864e5)return true;
  await post('push-sub',{endpoint:sub.endpoint,shows});localStorage.setItem('sinevu-push-sync',JSON.stringify({sig,at:Date.now()}));return true}catch{return false}
}
