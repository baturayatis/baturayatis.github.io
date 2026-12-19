import assert from 'node:assert/strict';
import {FIELD,seeded,newRow,blockRect,contact,createGame,makeBall,aimAngle,advanceBall,guidePath,launch,stepVolley,endVolley,recall} from '../assets/expansion/top-yagmuru.mjs';
const dt=1/240;
for(let wave=1;wave<=200;wave++){const row=newRow(wave,1,seeded(wave),'endless');assert(row.length>=4);assert(new Set(row.map(x=>x.col)).size===row.length);assert(row.every(x=>x.col>=0&&x.col<FIELD.cols));assert(row.filter(x=>x.type==='block').every(x=>Number.isInteger(x.hp)&&x.hp>0))}
let g=createGame({seed:20261220});assert.equal(g.balls,20);assert.equal(g.wave,2);
for(let a=-Math.PI+.23;a<-.23;a+=.027){const before=g.objects.map(o=>o.hp),guide=guidePath(g.origin,a,g.objects);assert(guide.points.length>2);assert.deepEqual(g.objects.map(o=>o.hp),before);const b=makeBall(g.origin,a);let first=null;const copy=g.objects.map(o=>({...o}));for(let i=0;i<1400&&!first&&!b.done;i++)advanceBall(b,copy,dt,(k,o)=>{if(k==='hit')first=o});assert.equal(guide.impact?.id,first?.id)}
const o={type:'block',row:4,col:3,hp:3,max:3},r=blockRect(o),b={x:r.x+r.w/2,y:r.y+r.h+FIELD.r+1,vx:0,vy:-FIELD.speed,age:0,done:false};
let hits=0;for(let i=0;i<20;i++)advanceBall(b,[o],dt,k=>{if(k==='hit')hits++});assert.equal(hits,1);assert.equal(o.hp,2);assert(b.vy>0);
const wall={x:FIELD.left+FIELD.r+1,y:300,vx:-700,vy:-300,age:0,done:false};advanceBall(wall,[],dt);assert(wall.vx>0&&wall.x>=FIELD.left+FIELD.r);
// Each shot returns; every shot uses all launched balls, without duplicating pickups.
for(let i=0;i<36;i++){const g=createGame({seed:i});launch(g,-Math.PI+.24+i*.075);assert(!launch(g));for(let n=0;n<4800&&g.state==='shoot';n++)stepVolley(g,dt);assert.equal(g.state,'settle');assert.equal(g.pending,0);assert(g.active.length===0);const score=g.roundScore;endVolley(g);assert.equal(g.score,score);assert(g.balls>=20&&g.balls<=72)}
g=createGame({seed:4});launch(g);assert(!recall(g));for(let n=0;n<625&&g.state==='shoot';n++)stepVolley(g,dt);if(g.state==='shoot'){assert(recall(g));assert.equal(g.state,'settle');assert.equal(g.pending,0)}
// A deterministic play-through chooses among several angles and completes the first stage.
g=createGame({seed:20261220});
for(let turn=0;turn<24&&g.state==='aim';turn++){let best;
 for(let a=-Math.PI+.28;a<-.28;a+=.135){const candidate={...g,objects:g.objects.map(o=>({...o})),active:[]};launch(candidate,a);for(let i=0;i<4800&&candidate.state==='shoot';i++)stepVolley(candidate,dt);assert.equal(candidate.state,'settle');const danger=candidate.objects.filter(o=>o.type==='block').reduce((n,o)=>n+o.hp*(o.row+1),0),rating=candidate.roundScore+candidate.gained*30-danger*1.1;if(!best||rating>best.rating)best={a,rating}}
 launch(g,best.a);for(let i=0;i<4800&&g.state==='shoot';i++)stepVolley(g,dt);endVolley(g)
}
assert.equal(g.state,'win');assert.equal(g.wave,FIELD.waves);assert(g.score>0);assert(!g.objects.some(o=>o.type==='block'));console.log('PASS full first stage',g.score,'points',g.turn,'turns');
g=createGame({seed:7});g.objects=[{id:'floor',type:'block',row:9,col:0,hp:99,max:99}];g.state='settle';assert.equal(endVolley(g),'loss');
console.log('PASS 200 procedural rows, 100+ aim previews, ricochet contact, 36 volleys, collect/return and loss threshold.');
