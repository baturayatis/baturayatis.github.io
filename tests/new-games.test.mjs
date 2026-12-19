import assert from 'node:assert/strict';
import {chessStart,chessLegal,chessApply,chessCheck,chessResult,chessBot,damaStart,damaMoves,damaApply,damaBot} from '../assets/arcade/boards.mjs';
import {deck,dealBatak,batakLegal,batakScore,trickWinner,pistiCreate,pistiPlay,pistiScores,batakBot} from '../assets/arcade/cards.mjs';
import {mineCreate,mineSeed,mineFlag,mineReveal,neighbors,gemCreate,gemMatches,gemHasMove,gemRefill,gemSwap,adjacent} from '../assets/arcade/puzzles.mjs';
import {poolRack,poolStep,poolOutcome,POOL,airCollision,bubbleGroup,bubblePop,bubbleNeighbors,bubbleColumns} from '../assets/arcade/physics.mjs';
function perft(s,n){if(!n)return 1;return chessLegal(s).reduce((a,m)=>a+perft(chessApply(s,m),n-1),0)}
function cs(pieces,turn='w',rights='',ep=-1){const b=Array(64).fill('');for(const [i,p] of pieces)b[i]=p;return {b,turn,rights,ep,half:0,full:1}}
assert.equal(perft(chessStart(),1),20);
assert.equal(perft(chessStart(),2),400);
assert.equal(perft(chessStart(),3),8902);
// Castling and restrictions, en passant, promotion, checkmate.
let s=cs([[4,'k'],[60,'K'],[56,'R'],[63,'R']],'w','KQ');
let m=chessLegal(s).find(m=>m.to===62&&m.rookFrom!==undefined);assert(m);let next=chessApply(s,m);assert.equal(next.b[62],'K');assert.equal(next.b[61],'R');assert.equal(next.rights,'');
s=cs([[4,'k'],[60,'K'],[63,'R'],[5,'r']],'w','K');assert(!chessLegal(s).some(m=>m.rookFrom!==undefined),'castle through check');
s=cs([[4,'k'],[60,'K'],[28,'P'],[27,'p']],'w','',19);m=chessLegal(s).find(x=>x.enpassant===27);assert(m);next=chessApply(s,m);assert.equal(next.b[27],'');assert.equal(next.b[19],'P');
s=cs([[7,'k'],[60,'K'],[8,'P']]);assert.equal(chessLegal(s).filter(m=>m.from===8&&m.to===0).length,4);
s=cs([[0,'k'],[9,'Q'],[18,'K']],'b');assert.equal(chessResult(s),'win');
s=cs([[0,'k'],[10,'Q'],[18,'K']],'b');assert.equal(chessResult(s),'draw');
s=chessStart();for(let i=0;i<60;i++){const legal=chessLegal(s);if(!legal.length)break;const m=s.turn==='b'?chessBot(s,'normal'):legal[Math.floor(Math.random()*legal.length)];assert(legal.some(x=>JSON.stringify(x)===JSON.stringify(m)));const side=s.turn;s=chessApply(s,m);assert(!chessCheck(s,side));}
console.log('PASS chess perft 20/400/8902, castling, en passant, promotion, mate, stalemate, legal AI.');
let d=damaStart();assert.equal(damaMoves(d).length,8);
d={b:Array(64).fill(''),turn:'w',half:0};d.b[49]='w';d.b[41]='b';d.b[33]='';d.b[25]='b';d.b[54]='w';d.b[46]='b';assert(damaMoves(d).every(x=>x.from===49&&x.captures.length===2));
m=damaMoves(d)[0];next=damaApply(d,m);assert.equal(next.b[41],'');assert.equal(next.b[25],'');assert.equal(next.b[m.path.at(-1)],'w');
d={b:Array(64).fill(''),turn:'w',half:0};d.b[8]='w';d.b[63]='b';m=damaMoves(d).find(m=>m.path.at(-1)===0);assert.equal(damaApply(d,m).b[0],'W');
for(let game=0;game<20;game++){d=damaStart();for(let i=0;i<100;i++){let ms=damaMoves(d);if(!ms.length)break;let move=damaBot(d);assert(ms.includes(move)===false||ms.length>0);assert(ms.some(x=>x.path.join()===move.path.join()&&x.captures.join()===move.captures.join()));d=damaApply(d,move);assert.equal(d.b.length,64)}}
console.log('PASS Turkish draughts, max capture, chain, promotion, 20 bot matches.');
const c=(s,r)=>deck().find(x=>x.s===s&&x.r===r);
assert.equal(trickWinner([{seat:0,card:c('H',14)},{seat:1,card:c('S',2)},{seat:2,card:c('H',13)},{seat:3,card:c('S',11)}],'S'),3);
let hand=[c('H',2),c('H',10),c('S',14),c('D',7)];let trick=[{seat:2,card:c('H',7)}];assert.deepEqual(batakLegal(hand,trick,'S',false).map(c=>c.id),['TH']);assert.deepEqual(batakLegal(hand,[],'S',false).map(c=>c.id),['2H','TH','7D']);
assert.deepEqual(batakLegal([c('S',2),c('S',14),c('D',7)],[{seat:1,card:c('H',8)},{seat:2,card:c('S',3)}],'S',true).map(c=>c.id),['AS']);
for(let run=0;run<50;run++){let h=dealBatak(),taken=new Set(),leader=0,broken=false,scores=[0,0,0,0];for(let k=0;k<13;k++){let tr=[];for(let j=0;j<4;j++){const i=(leader+j)%4,allowed=batakLegal(h[i],tr,'S',broken),c=batakBot(h[i],tr,'S',broken);assert(allowed.some(x=>x.id===c.id));assert(!taken.has(c.id));taken.add(c.id);h[i]=h[i].filter(x=>x.id!==c.id);tr.push({seat:i,card:c});if(c.s==='S')broken=true;}leader=trickWinner(tr,'S');scores[leader]++}assert.equal(taken.size,52);assert.equal(scores.reduce((a,b)=>a+b),13);assert.equal(batakScore(scores,0,5).length,4)}
console.log('PASS Batak 50 complete rounds, forced follow/overtake/trump, distinct cards and scoring.');
let p={stock:[],pile:[c('H',11)],hands:[[c('S',11)],[c('C',3)]],captured:[[],[]],bonus:[0,0],turn:0,last:-1,ended:false};let r=pistiPlay(p,0,'JS');assert(r.pisti);assert.equal(p.bonus[0],20);
for(let i=0;i<100;i++){p=pistiCreate();while(!p.ended){const h=p.hands[p.turn];assert(h.length);pistiPlay(p,p.turn,h[Math.floor(Math.random()*h.length)].id)}assert.equal(p.captured.flat().length,52);assert.equal(new Set(p.captured.flat().map(c=>c.id)).size,52);let score=pistiScores(p);assert.equal(score.length,2);assert(score.every(x=>x>=0))}
console.log('PASS Pişti 100 rounds, 52-card conservation and jack pişti.');
for(let j=0;j<50;j++){const mine=mineCreate(8,8,10);const first=Math.floor(Math.random()*64);assert.notEqual(mineReveal(mine,first),'loss');assert(!mine.cells[first].mine);assert(neighbors(first,8,8).every(i=>!mine.cells[i].mine));assert.equal(mine.cells.filter(x=>x.mine).length,10);for(let i=0;i<64;i++)if(!mine.cells[i].mine)mineReveal(mine,i);assert(mine.won)}
let mine=mineCreate(8,8,10);mineFlag(mine,4);assert.equal(mineReveal(mine,4),'none');mineFlag(mine,4);assert(!mine.cells[4].flag);
console.log('PASS mines 50 boards, safe first area, flag, clear victory.');
for(let j=0;j<100;j++){let a=gemCreate();assert.equal(gemMatches(a).size,0);assert(gemHasMove(a));let found=false;for(let i=0;i<64&&!found;i++)for(const dest of [i+1,i+8])if(dest<64&&adjacent(i,dest)){const b=gemSwap(a,i,dest);const matches=gemMatches(b);if(matches.size){const refill=gemRefill(b,matches);assert.equal(refill.length,64);assert(refill.every(n=>n>=0&&n<6));found=true;break}}assert(found)}
console.log('PASS gems 100 initial boards, valid moves and refill.');
for(let j=0;j<30;j++){const balls=poolRack();assert.equal(new Set(balls.map(x=>x.n)).size,16);assert.equal(balls[5].n,8);assert.notEqual(balls[11].n<8,balls[15].n<8);balls[0].vx=900;let collisions=0;for(let i=0;i<600;i++)poolStep(balls,1/120,(type)=>{if(type==='collision')collisions++});assert(collisions>0);assert(balls.every(b=>Number.isFinite(b.x)&&Number.isFinite(b.vx)))}
const outcome=poolOutcome({first:1,potted:[1],rail:true,cleared:false},[null,null],0,[]);assert.deepEqual(outcome.groups,['solid','stripe']);assert.equal(outcome.turn,0);assert.equal(poolOutcome({first:8,potted:[8],rail:true,cleared:true},['solid','stripe'],0,[]).winner,0);assert.equal(poolOutcome({first:8,potted:[8,0],rail:true,cleared:true},['solid','stripe'],0,[]).winner,1);
console.log('PASS billiards rack, collision simulation, group assignment, legal/fouled 8 ball.');
let puck={x:230,y:300,vx:0,vy:200},mallet={x:230,y:330,vx:0,vy:-200};assert(airCollision(puck,mallet));assert(puck.vy<0);assert(Math.hypot(puck.vx,puck.vy)<=1150);assert(!airCollision({x:10,y:10,vx:0,vy:0},mallet));
console.log('PASS air hockey paddle impulse, speed cap, no phantom hit.');
for(let r=0;r<14;r++)for(let c=0;c<bubbleColumns(r);c++)for(const [a,b] of bubbleNeighbors(r,c))assert(bubbleNeighbors(a,b).some(([x,y])=>x===r&&y===c),'hex adjacency symmetric');
let b=new Map([['0:0',0],['0:1',0],['1:0',0],['2:0',1]]);assert.equal(bubbleGroup(b,0,0).size,3);assert.deepEqual(bubblePop(b,0,0),{matched:3,dropped:1});assert.equal(b.size,0);
console.log('PASS bubble adjacency, matching, detached clusters.');
