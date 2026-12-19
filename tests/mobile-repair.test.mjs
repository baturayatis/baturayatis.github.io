import assert from 'node:assert/strict';
import {mapCanvasPoint,pointerSurface} from '../assets/arcade/ui.mjs';
import {gemSwipeTarget} from '../assets/arcade/puzzles.mjs';
import {airBoundary,airCollision,airUnstick,bubbleGuide,bubbleXY,bubbleColumns,bubbleNeighbors} from '../assets/arcade/physics.mjs';
import {bowlingRack,bowlingPhysics,basketCross} from '../assets/expansion/sports.mjs';
// An object-fit:contain canvas may have horizontal or vertical letterboxing.
assert.deepEqual(mapCanvasPoint({left:10,top:20,width:300,height:300},600,300,160,170),{x:300,y:150});
assert.deepEqual(mapCanvasPoint({left:0,top:0,width:300,height:300},300,600,150,150),{x:150,y:300});
const listeners={},events=[],surface={addEventListener:(k,h)=>listeners[k]=h,setPointerCapture(){},hasPointerCapture(){return false}};
pointerSurface(surface,{start:()=>events.push('start'),move:()=>events.push('move'),end:()=>events.push('end'),cancel:()=>events.push('cancel')});
const emit=(k,id=1)=>listeners[k]({button:0,buttons:0,pointerId:id,pointerType:'touch',preventDefault(){}});
emit('pointerdown');emit('pointermove',2);emit('pointermove');emit('pointerup');emit('pointerdown');emit('pointercancel');emit('pointerup');
assert.deepEqual(events,['start','move','end','start','cancel']);
assert.equal(gemSwipeTarget(7,60,0),-1);assert.equal(gemSwipeTarget(7,0,60),15);assert.equal(gemSwipeTarget(32,-60,0),-1);
for(const [x,y] of [[33,33],[447,33],[33,647],[447,647]]){let p={x,y,vx:0,vy:0},bot={x:x<240?49:431,y:y<340?49:631,vx:0,vy:0},anchor={x,y,age:0};for(let i=0;i<220;i++){airCollision(p,bot);airBoundary(p);airUnstick(p,anchor,.005)}assert(p.x>65&&p.x<415&&p.y>65&&p.y<615)}
assert.equal(airBoundary({x:240,y:5,vx:0,vy:-200}),0);assert.equal(airBoundary({x:240,y:675,vx:0,vy:200}),1);
for(let phase=0;phase<2;phase++){let board=new Map();board.phase=phase;for(let r=0;r<5;r++)for(let c=0;c<bubbleColumns(r,phase);c++){board.set(r+':'+c,c%4);for(const [a,b] of bubbleNeighbors(r,c,phase))assert(bubbleNeighbors(a,b,phase).some(([x,y])=>x===r&&y===c))}for(let angle=-Math.PI+.23;angle<-.23;angle+=.031){const {landing}=bubbleGuide(board,{x:230,y:563},angle);assert(landing);assert(!board.has(landing.r+':'+landing.c));assert(landing.c<bubbleColumns(landing.r,phase));assert(bubbleXY(landing.r,landing.c,phase).x<460)}}
const count=x=>{let ball={x,y:25,vx:0,vy:1070},pins=bowlingRack();assert.equal(pins.length,10);assert.equal(pins[0].y,Math.min(...pins.map(p=>p.y)));for(let i=0;i<120;i++)bowlingPhysics(ball,pins,1/60);return pins.filter(p=>!p.alive).length};
assert.equal(count(0),10);assert.equal(count(102),0);assert(count(25)>0);
assert(basketCross({x:548,y:178},{x:554,y:191,vy:100},{x:552,y:184,width:70}));
console.log('PASS mobile pointer identity/cancel, letterboxing, gem swipes, all four hockey corners, 174 bubble trajectories, bowling rack/strike/miss and basket rim.');
