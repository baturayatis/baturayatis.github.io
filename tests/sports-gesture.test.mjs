import assert from 'node:assert/strict';
import {strokeStart,strokeMove,bowlStroke,bowlProject,bowlUnproject,bowlingRack,bowlingPhysics,basketRelease,basketVelocity,basketPhysics,basketballPreview,BASKET} from '../assets/expansion/sports.mjs';
import {snakeTapDirection} from '../assets/expansion/arcade.mjs';
let s=strokeStart({x:265,y:510},0);strokeMove(s,{x:265,y:590},200);assert(!bowlStroke(s).fire);strokeMove(s,{x:265,y:550},300);strokeMove(s,{x:265,y:510},400);const pull=bowlStroke(s);assert(pull.fire);assert(pull.power>70);assert.equal(pull.aim,0);
s=strokeStart({x:265,y:510},0);strokeMove(s,{x:120,y:510},300);assert(!bowlStroke(s).fire);strokeMove(s,{x:120,y:560},400);assert(!bowlStroke(s).fire);
for(const x of [-95,0,95])for(const y of [-25,0,28,95]){const p=bowlUnproject(bowlProject(x,y));assert(Math.abs(x-p.x)<.001&&Math.abs(y-p.y)<.001)}
function roll(x,speed,aim=0){const ball={x,y:28,vx:aim*speed,vy:speed,rotation:0,spin:0},pins=bowlingRack();for(let i=0;i<300;i++)bowlingPhysics(ball,pins,1/60);assert(ball.rotation>0);assert(pins.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.tilt)));return{hits:pins.filter(p=>!p.alive).length,pins,ball}}
assert.equal(roll(0,530).hits,10);assert.equal(roll(-12,470).hits,10);assert(roll(-60,500).hits>0&&roll(-60,500).hits<10);assert.equal(roll(104,510,.18).hits,0);assert(roll(104,510,.18).ball.gutter);
s=strokeStart({x:112,y:542},0);strokeMove(s,{x:142,y:467},180);strokeMove(s,{x:172,y:392},360);const shot=basketRelease(s);assert(shot.fire);const velocity=basketVelocity(shot.angle,shot.power),ball={x:172,y:392,...velocity,age:0,made:false,rotation:0};assert(basketballPreview(ball,velocity).made);
let scored=0,floor=0;for(let i=0;i<1200;i++)basketPhysics(ball,1/240,k=>{if(k==='score')scored++;if(k==='floor')floor++});assert.equal(scored,1);assert(floor>0);assert(ball.rotation!==0);
const rimBall={x:BASKET.rim.x-BASKET.rim.width/2-50,y:BASKET.rim.y,vx:400,vy:0};let rimHit=0;for(let i=0;i<30;i++)basketPhysics(rimBall,1/240,k=>{if(k==='rim')rimHit++});assert(rimHit>0);assert(rimBall.vx<0);assert(!rimBall.made);
const boardBall={x:BASKET.board.x-50,y:180,vx:400,vy:-10};let boardHit=0;for(let i=0;i<35;i++)basketPhysics(boardBall,1/240,k=>{if(k==='board')boardHit++});assert(boardHit>0);assert(boardBall.vx<0);
s=strokeStart({x:112,y:542},0);strokeMove(s,{x:230,y:550},300);assert(!basketRelease(s).fire);
const h={x:280,y:280};assert.equal(snakeTapDirection(h,{x:280,y:80},[1,0]),'up');assert.equal(snakeTapDirection(h,{x:280,y:480},[1,0]),'down');assert.equal(snakeTapDirection(h,{x:80,y:280},[0,1]),'left');assert.equal(snakeTapDirection(h,{x:480,y:280},[0,1]),'right');assert.equal(snakeTapDirection(h,{x:80,y:280},[1,0]),null);assert.equal(snakeTapDirection(h,{x:80,y:200},[1,0]),'up');
console.log('PASS pull-back then forward at the original start, lateral placement, perspective roundtrip, pin impacts/gutter, basketball gesture/preview/score/rim/board/floor, four snake tap directions and safe reversal');
