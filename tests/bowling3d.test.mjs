import assert from 'node:assert/strict';
import {bowlingScore,bowlingProgress,bowlingRack,strokeStart,strokeMove,bowlStroke} from '../assets/expansion/bowling3d-physics.mjs';
import {frameCards,newBall,advanceRoll,launchBall} from '../assets/expansion/bowling3d.mjs';
import {mul,view,perspective,transform,lathe,bowlingGuide} from '../assets/expansion/bowling3d-render.mjs';
assert.equal(bowlingScore(Array(12).fill(10)),300);
assert(bowlingProgress(Array(12).fill(10)).done);
assert.equal(bowlingScore(Array(20).fill(0)),0);
assert.equal(bowlingScore([...Array(20).fill(5),5]),150);
assert.equal(frameCards([...Array(9).fill(10),10,5,5])[9],'X 5 /');
assert.equal(frameCards([10,5,5])[0],'X');assert.equal(frameCards([10,5,5])[1],'5 /');
let g=strokeStart({x:265,y:525},0);strokeMove(g,{x:265,y:610},160);assert(!bowlStroke(g).fire);strokeMove(g,{x:265,y:525},330);let result=bowlStroke(g);assert(result.fire&&result.power>70&&result.aim===0);
g=strokeStart({x:265,y:525},0);strokeMove(g,{x:350,y:525},160);assert(!bowlStroke(g).fire);
function roll(x,aim,power){const ball=newBall(),pins=bowlingRack();ball.x=x;launchBall(ball,power,aim);const r={time:0,before:10,hits:0,settle:0,lastImpact:0};let finished=false;for(let i=0;i<450&&!finished;i++)finished=advanceRoll(ball,pins,1/60,r);assert(finished);assert(ball.rotation>0);assert(pins.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.tilt)));return{ball,pins,hits:r.hits}}
assert.equal(roll(0,0,100).hits,10);const partial=roll(-62,0,75);assert(partial.hits>0&&partial.hits<10);const gutter=roll(101,.8,95);assert(gutter.ball.gutter);assert.equal(gutter.hits,0);
const vp=mul(perspective(48,530/650),view([0,143,-151],[0,8,202]));const q=transform(vp,[0,14,25]);const px=(q[0]/q[3]+1)*265,py=(1-q[1]/q[3])*325;assert(Math.abs(px-265)<1&&py>450&&py<590);const pin=transform(vp,[0,25,545]);assert(pin[3]>q[3]);assert((1-pin[1]/pin[3])*325<py);
const geo=lathe([[0,0],[1,1],[2,0]],12);assert(geo.p.length===geo.norm.length);assert(geo.idx.every(i=>i<geo.p.length/3));assert(bowlingGuide(newBall(),0,0,65).every(([x])=>Math.abs(x)<.00001));
console.log('PASS: 3D projection / geometry, touch pull-forward, lateral placement, strike, partial, gutter, score / tenth frame and trajectory guide.');
