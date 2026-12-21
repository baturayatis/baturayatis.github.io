import assert from 'node:assert/strict';
import {handler,runPushCron,episodeToday,validEndpoint,vapidJWT} from '../../.github/izlerim-api/worker.mjs';
class KV{constructor(){this.m=new Map}async get(k,o){const v=this.m.get(k);return v==null?null:o?.type==='json'?JSON.parse(v):v}async put(k,v){this.m.set(k,v)}async delete(k){this.m.delete(k)}async list({prefix}){return{keys:[...this.m.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name})),list_complete:true}}}
const origin='https://baturayatis.github.io',base='https://izlerim-api.x.workers.dev/';
const env={PUSH:new KV,TMDB_TOKEN:'k'.repeat(32)};
const req=(svc,body,method='POST')=>new Request(base+'?service='+svc,{method,headers:{Origin:origin,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
assert.ok(validEndpoint('https://web.push.apple.com/abc'));assert.ok(!validEndpoint('https://evil.com/x'));assert.ok(!validEndpoint('http://fcm.googleapis.com/x'));
// key endpoint generates and persists VAPID keys
const k1=await (await handler(req('push-key',null,'GET'),env)).json();const k2=await (await handler(req('push-key',null,'GET'),env)).json();assert.equal(k1.key,k2.key);assert.equal(k1.key.length,87);
// subscribe
const ep='https://fcm.googleapis.com/fcm/send/abc';
const sub=await (await handler(req('push-sub',{endpoint:ep,shows:[1,2,'x',2,-5]}),env)).json();assert.equal(sub.ok,true);assert.equal(sub.shows,2);assert.match(sub.id,/^[0-9a-f]{32}$/);
assert.equal((await handler(req('push-sub',{endpoint:'https://evil.com/a',shows:[1]}),env)).status,400);
// JWT shape
const v=JSON.parse(env.PUSH.m.get('vapid'));const jwt=await vapidJWT(v,ep,Date.UTC(2026,0,1));const [h,c,sig]=jwt.split('.');assert.equal(JSON.parse(Buffer.from(c,'base64url')).aud,'https://fcm.googleapis.com');assert.equal(Buffer.from(sig,'base64url').length,64);
// cron: show 1 airs today in Türkiye, show 2 does not
const now=Date.UTC(2026,11,21,7,0);const today='2026-12-21';const sent=[];
const up=async(u,o)=>{if(String(u).includes('themoviedb')){const id=+String(u).match(/tv\/(\d+)/)[1];return Response.json(id===1?{name:'Silo',last_episode_to_air:{air_date:today,season_number:2,episode_number:5,name:'Bölüm 5'}}:{name:'Other',next_episode_to_air:{air_date:'2027-01-01',season_number:1,episode_number:1}})}sent.push([u,o.headers.Authorization]);return new Response(null,{status:201})};
const r1=await runPushCron(env,now,up);assert.deepEqual([r1.checked,r1.hits,r1.pushes],[2,1,1]);assert.equal(sent.length,1);assert.match(sent[0][1],/^vapid t=.+, k=/);
const r2=await runPushCron(env,now,up);assert.deepEqual([r2.checked,r2.pushes],[0,0]); // already checked & sent today
// inbox delivers and clears
const inbox=await (await handler(new Request(base+'?service=push-inbox&id='+sub.id,{headers:{Origin:origin}}),env)).json();assert.equal(inbox.items.length,1);assert.equal(inbox.items[0].title,'Silo');assert.equal(inbox.items[0].body,'S2 · B5 bugün yayında');assert.equal(inbox.items[0].url,'./#open/tv:1');
assert.equal((await (await handler(new Request(base+'?service=push-inbox&id='+sub.id,{headers:{Origin:origin}}),env)).json()).items.length,0);
// gone subscription is removed
const env2={PUSH:new KV,TMDB_TOKEN:'k'};await handler(req('push-sub',{endpoint:ep,shows:[1]}),env2);await runPushCron(env2,now,async(u)=>String(u).includes('themoviedb')?Response.json({name:'Silo',last_episode_to_air:{air_date:today,season_number:1,episode_number:1}}):new Response(null,{status:410}));assert.equal([...env2.PUSH.m.keys()].filter(k=>k.startsWith('sub:')).length,0);
assert.equal(episodeToday({next_episode_to_air:{air_date:today,season_number:1,episode_number:2}},today).episode_number,2);
// without KV the push API is off
assert.equal((await handler(req('push-key',null,'GET'),{})).status,503);
console.log('push ok');
