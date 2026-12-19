import {initUI,canvasFor,button,make,clamp,shuffle,pointerSurface} from './ui.mjs?v=touch3';
const PI=Math.PI,TAU=2*PI;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const mag=v=>Math.hypot(v.vx||0,v.vy||0);
const unit=(x,y)=>{const n=Math.hypot(x,y)||1;return {x:x/n,y:y/n}};
function circle(ctx,x,y,r,fill,stroke){ctx.beginPath();ctx.arc(x,y,r,0,TAU);if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.stroke()}}
function rounded(ctx,x,y,w,h,r,fill,stroke){ctx.beginPath();ctx.roundRect?ctx.roundRect(x,y,w,h,r):ctx.rect(x,y,w,h);if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.stroke()}}
function grad(ctx,x,y,r,a,b){const g=ctx.createRadialGradient(x-r*.36,y-r*.45,r*.04,x,y,r);g.addColorStop(0,a);g.addColorStop(1,b);return g}
function line(ctx,x1,y1,x2,y2,style,width=1){ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.strokeStyle=style;ctx.lineWidth=width;ctx.stroke()}
function frameLoop(draw,step){let then=performance.now();function frame(now){let dt=Math.min(.04,Math.max(0,(now-then)/1000));then=now;if(!document.hidden)step(dt);draw();requestAnimationFrame(frame)}requestAnimationFrame(frame)}
// Original eight-ball physics. Equal mass, impulse collisions, rolling friction.
export const POOL={w:900,h:480,l:53,r:847,t:54,b:426,rad:12.4,pockets:[{x:53,y:54},{x:450,y:50},{x:847,y:54},{x:53,y:426},{x:450,y:430},{x:847,y:426}]};
const ballColors=['#fcf1d9','#e8b82c','#2265a4','#bb373b','#643d94','#e3742c','#308556','#823d37','#202329','#e8b82c','#2265a4','#bb373b','#643d94','#e3742c','#308556','#823d37'];
const group=n=>n>0&&n<8?'solid':n>8?'stripe':null;
const nameGroup=g=>g==='solid'?'Düz':g==='stripe'?'Çizgili':'Açık';
export function poolRack(rng=Math.random){
 const rest=shuffle([1,2,3,4,5,6,7,9,10,11,12,13,14,15],rng);const ordered=rest.slice();ordered.splice(4,0,8);
 // Rear corners must have opposite groups.
 if(group(ordered[10])===group(ordered[14])){const j=ordered.findIndex((n,i)=>i!==10&&i!==14&&group(n)&&group(n)!==group(ordered[10]));[ordered[j],ordered[14]]=[ordered[14],ordered[j]]}
 const balls=[{n:0,x:240,y:240,vx:0,vy:0,on:true}];let k=0;
 for(let r=0;r<5;r++)for(let j=0;j<=r;j++)balls.push({n:ordered[k++],x:620+r*POOL.rad*Math.sqrt(3)+r*.5,y:240+(j-r/2)*(2*POOL.rad+.5),vx:0,vy:0,on:true});
 return balls;
}
export function poolStep(balls,dt,event=()=>{}){
 const {l,r,t,b,rad,pockets}=POOL;
 const steps=Math.max(1,Math.ceil(dt*190)),h=dt/steps;for(let s=0;s<steps;s++){
  for(const a of balls){if(!a.on)continue;a.x+=a.vx*h;a.y+=a.vy*h;const friction=Math.exp(-.76*h);a.vx*=friction;a.vy*=friction;if(mag(a)<6){a.vx=0;a.vy=0}
   const pocket=pockets.find(p=>dist(a,p)<rad*1.77);
   if(pocket){a.on=false;a.vx=a.vy=0;event('pocket',a);continue}
   let bounce=false;
   if(a.x<l+rad){a.x=l+rad;if(a.vx<0){a.vx*=-.78;bounce=true}}if(a.x>r-rad){a.x=r-rad;if(a.vx>0){a.vx*=-.78;bounce=true}}
   if(a.y<t+rad){a.y=t+rad;if(a.vy<0){a.vy*=-.78;bounce=true}}if(a.y>b-rad){a.y=b-rad;if(a.vy>0){a.vy*=-.78;bounce=true}}if(bounce)event('rail',a);
  }
  for(let i=0;i<balls.length;i++)for(let j=i+1;j<balls.length;j++){
   const a=balls[i],b2=balls[j];if(!a.on||!b2.on)continue;const dx=b2.x-a.x,dy=b2.y-a.y,len=Math.hypot(dx,dy);if(len>=2*rad)continue;
   const n=len?{x:dx/len,y:dy/len}:{x:1,y:0},overlap=(2*rad-len)/2+.005;a.x-=n.x*overlap;a.y-=n.y*overlap;b2.x+=n.x*overlap;b2.y+=n.y*overlap;
   const v=(a.vx-b2.vx)*n.x+(a.vy-b2.vy)*n.y;if(v>0){const impulse=v*.969;a.vx-=n.x*impulse;a.vy-=n.y*impulse;b2.vx+=n.x*impulse;b2.vy+=n.y*impulse;if(v>8)event('collision',a,b2,v)}
  }
 }
}
export function poolOutcome(track,groups,turn,balls){
 const {first,potted,rail,cleared}=track,assigned=groups[turn],scratch=potted.includes(0),firstValid=first!==null&&(assigned?(cleared?first===8:group(first)===assigned):first!==8&&first!==0);
 const foul=scratch||!firstValid||(!rail&&!potted.some(n=>n!==0)),nextGroups=[...groups];
 if(potted.includes(8)){const win=!!assigned&&cleared&&first===8&&!foul;return {winner:win?turn:1-turn,foul,groups:nextGroups,turn,keep:false}}
 let target=assigned;if(!target&&!foul){const firstGroup=potted.map(group).find(Boolean);if(firstGroup){target=firstGroup;nextGroups[turn]=target;nextGroups[1-turn]=target==='solid'?'stripe':'solid'}}
 const keep=!foul&&potted.some(n=>group(n)===target&&target!==null);
 return {winner:null,foul,groups:nextGroups,turn:keep?turn:1-turn,keep};
}
function pool(){
 const ui=initUI('bilardo'),{c,ctx,point:surfacePoint}=canvasFor(ui,POOL.w,POOL.h);const mq=window.matchMedia?.('(max-width: 760px) and (orientation: portrait)');let rotated=!!mq?.matches,manualRotate=false;const point=e=>{const p=surfacePoint(e);return rotated?{x:POOL.w-p.y,y:p.x}:p};function rotate(value){rotated=value;c.width=rotated?POOL.h:POOL.w;c.height=rotated?POOL.w:POOL.h;drag=null;}mq?.addEventListener?.('change',e=>{if(!manualRotate)rotate(e.matches)});let balls,turn,groups,track,moving,ballInHand,over,serial=0,aim={x:600,y:240},aimLocked=false,power=62,drag=null,botWait=0,lastSound=0,stopped=0,shootButton,slider;
 const cue=()=>balls.find(b=>b.n===0),allowed=(b,side)=>b.on&&b.n>0&&(groups[side]?(!balls.some(x=>x.on&&group(x.n)===groups[side])?b.n===8:group(b.n)===groups[side]):b.n!==8);
 function restart(){serial++;balls=poolRack();turn=0;groups=[null,null];track=null;moving=ballInHand=over=false;aim={x:620,y:240};aimLocked=false;power=62;botWait=0;drag=null;stopped=0;ui.stage.replaceChildren(c);controls();renderStats();ui.info('Hedefi seç, gücü ayarla veya beyaz topu geriye sürükleyip bırak.')}
 function controls(){const p=make('label','ng-select','Güç ');slider=make('input');slider.type='range';slider.min='15';slider.max='100';slider.value=power;slider.setAttribute('aria-label','Vuruş gücü');slider.oninput=()=>power=Number(slider.value);p.append(slider);shootButton=button('Vur',()=>shoot(aim,power),'ng-primary');ui.setControls(button('Masayı çevir',()=>{manualRotate=true;rotate(!rotated)}),p,shootButton);updateControls()}
 function updateControls(){if(!shootButton)return;shootButton.disabled=over||moving||turn!==0||ballInHand;slider.disabled=shootButton.disabled}
 function renderStats(){const remain=side=>groups[side]?balls.filter(b=>b.on&&group(b.n)===groups[side]).length:'—';ui.setStats([['Sen',nameGroup(groups[0])+' · '+remain(0)],['Sıra',turn===0?'Sen':'Rakip'],['Rakip',nameGroup(groups[1])+' · '+remain(1)]]);updateControls()}
 function legalPlace(p){return p.x>POOL.l+POOL.rad&&p.x<POOL.r-POOL.rad&&p.y>POOL.t+POOL.rad&&p.y<POOL.b-POOL.rad&&!balls.some(b=>b.n&&b.on&&dist(b,p)<2*POOL.rad+1)&&!POOL.pockets.some(x=>dist(x,p)<30)}
 function place(p){if(!legalPlace(p))return false;Object.assign(cue(),{x:p.x,y:p.y,vx:0,vy:0,on:true});ballInHand=false;aimLocked=false;
 const target=balls.find(b=>allowed(b,turn));if(target)aim={x:target.x,y:target.y};renderStats();ui.info(turn===0?'Beyaz top yerleşti. Vuruşunu yap.':'Rakip vuruşa hazırlanıyor…');return true}
 function shoot(to,p=power){if(over||moving||ballInHand||!cue().on||dist(cue(),to)<1)return false;const q=cue(),v=unit(to.x-q.x,to.y-q.y);track={first:null,potted:[],rail:false,cleared:!!groups[turn]&&!balls.some(b=>b.on&&group(b.n)===groups[turn])};q.vx=v.x*(180+p*9.5);q.vy=v.y*(180+p*9.5);moving=true;aimLocked=false;stopped=0;ui.play('piece');ui.info(turn===0?'Toplar hareket ediyor…':'Rakip vurdu.');updateControls();return true}
 function hit(kind,a,b,v){if(!track)return;if(kind==='pocket'){track.potted.push(a.n);ui.play('tileDrop')}else if(kind==='rail'){if(track.first!==null)track.rail=true;}else if(kind==='collision'){if(track.first===null&&(a.n===0||b.n===0))track.first=a.n===0?b.n:a.n;if(v>28&&performance.now()-lastSound>58){lastSound=performance.now();ui.play('hit')}}}
 function settle(){moving=false;const result=poolOutcome(track,groups,turn,balls);groups=result.groups;turn=result.turn;track=null;if(result.winner!==null){over=true;renderStats();ui.play(result.winner===0?'win':'loss');ui.result(result.winner===0?'win':'loss',result.foul?'Faullü son vuruş.':'8 numaralı top cebe girdi.',restart);return}
  if(result.foul){ballInHand=true;cue().on=false;ui.play('miss');ui.info(turn===0?'Faul. Beyaz topu masada boş bir yere koy.':'Faul. Rakip beyaz topu yerleştiriyor.')}
  else ui.info(turn===0?'Sıra sende. Vuruşunu hazırla.':'Rakip masayı inceliyor…');
  botWait=0;renderStats()
 }
 function botShot(){
  if(ballInHand){const candidates=[{x:240,y:240},{x:370,y:170},{x:210,y:330},{x:435,y:130}];for(let x=POOL.l+40;x<POOL.r-40;x+=45)for(let y=POOL.t+40;y<POOL.b-40;y+=45)candidates.push({x,y});const p=candidates.find(legalPlace);if(!p){over=true;ui.result('info','Yeni oyun başlat.',restart,'MASA KİLİTLENDİ');return}place(p)}
  const q=cue(),targets=balls.filter(b=>allowed(b,1));let best=null;for(const target of targets)for(const pocket of POOL.pockets){const d=unit(pocket.x-target.x,pocket.y-target.y),ghost={x:target.x-d.x*POOL.rad*2,y:target.y-d.y*POOL.rad*2};if(ghost.x<POOL.l+POOL.rad||ghost.x>POOL.r-POOL.rad||ghost.y<POOL.t+POOL.rad||ghost.y>POOL.b-POOL.rad)continue;
   const a=unit(ghost.x-q.x,ghost.y-q.y),align=a.x*d.x+a.y*d.y;if(align<.15)continue;
   const blocked=balls.some(b=>b.on&&b.n!==0&&b.n!==target.n&&segmentDistance(b,q,ghost)<POOL.rad*2.05);
   const blocked2=balls.some(b=>b.on&&b.n!==0&&b.n!==target.n&&segmentDistance(b,target,pocket)<POOL.rad*2);
   const rating=(blocked?800:0)+(blocked2?400:0)+(1-align)*400+dist(q,ghost)+dist(target,pocket)*.5;
   if(!best||rating<best.rating)best={ghost,rating,power:clamp(52+dist(q,ghost)/14+dist(target,pocket)/22,45,92)};
  }
  const fallback=targets.sort((a,b)=>dist(a,q)-dist(b,q))[0];if(!fallback){over=true;ui.result('info','Yeni bir masa aç.',restart);return}
  const target=best&&best.rating<1000?best.ghost:fallback;shoot({x:target.x+(Math.random()-.5)*6,y:target.y+(Math.random()-.5)*6},best?.power||60)
 }
 function step(dt){if(!balls||over)return;if(moving){poolStep(balls,dt,hit);if(balls.every(b=>!b.on||mag(b)<6)){stopped+=dt;if(stopped>.18)settle()}else stopped=0}
  else if(turn===1){botWait+=dt;if(botWait>.82){botWait=0;botShot()}}
 }
 function draw(){
  ctx.setTransform(...(rotated?[0,-1,1,0,0,POOL.w]:[1,0,0,1,0,0]));ctx.clearRect(0,0,POOL.w,POOL.h);const wood=ctx.createLinearGradient(0,0,0,480);wood.addColorStop(0,'#a27543');wood.addColorStop(.5,'#5b321d');wood.addColorStop(1,'#a27041');rounded(ctx,5,5,890,470,28,wood,'#d5aa70');
  for(let i=0;i<12;i++)rounded(ctx,12+i*2,12+i*2,876-i*4,456-i*4,22,null,'#2c1b1530');
  const felt=ctx.createRadialGradient(380,110,20,450,235,600);felt.addColorStop(0,'#4d9872');felt.addColorStop(1,'#246044');rounded(ctx,40,40,820,400,15,'#103f35');rounded(ctx,53,54,794,372,4,felt);
  ctx.setLineDash([4,9]);line(ctx,252,55,252,425,'#e5f6d330');ctx.setLineDash([]);circle(ctx,620,240,2,'#d6f4db7a');
  for(const p of POOL.pockets){circle(ctx,p.x,p.y,27,'#13241d','#deb27c');circle(ctx,p.x,p.y,20,'#081310')}
  for(const a of balls||[]){if(!a.on)continue;const r=POOL.rad;circle(ctx,a.x+2,a.y+3,r+1,'#10271e77');const base=ballColors[a.n];circle(ctx,a.x,a.y,r,grad(ctx,a.x,a.y,r,a.n>8?'#fff6e0':base,a.n===0?'#a5a095':a.n>8?'#b7b4a7':'#131a18'));if(a.n>8){ctx.save();ctx.beginPath();ctx.arc(a.x,a.y,r,0,TAU);ctx.clip();ctx.fillStyle=base;ctx.fillRect(a.x-r,a.y-r*.56,r*2,r*1.12);ctx.restore()}
   if(a.n){circle(ctx,a.x,a.y,6.2,'#f7eddd');ctx.fillStyle='#252626';ctx.font='bold 8px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(a.n,a.x,a.y+.4)}circle(ctx,a.x-r*.34,a.y-r*.35,2.4,'#ffffffa3');
  }
  if(balls&&!moving&&!over&&turn===0){const q=cue();if(ballInHand){circle(ctx,aim.x,aim.y,POOL.rad,legalPlace(aim)?'#eff6d4a6':'#f566666a','#fff8');return}
   const v=unit(aim.x-q.x,aim.y-q.y),r=POOL.rad;
   const tx=v.x>0?(POOL.r-r-q.x)/v.x:v.x<0?(POOL.l+r-q.x)/v.x:Infinity;
   const ty=v.y>0?(POOL.b-r-q.y)/v.y:v.y<0?(POOL.t+r-q.y)/v.y:Infinity;
   let length=Math.min(tx,ty),contact=false;
   for(const b of balls){if(!b.on||b.n===0)continue;const dx=b.x-q.x,dy=b.y-q.y,advance=dx*v.x+dy*v.y,perp=Math.abs(dx*v.y-dy*v.x);
    if(advance<=0||perp>=2*r)continue;const near=advance-Math.sqrt(4*r*r-perp*perp);if(near>0&&near<length){length=near;contact=true}}
   length=Math.max(16,length);
   ctx.setLineDash([6,7]);line(ctx,q.x+v.x*16,q.y+v.y*16,q.x+v.x*length,q.y+v.y*length,'#fff8',1.5);ctx.setLineDash([]);
   if(contact)circle(ctx,q.x+v.x*length,q.y+v.y*length,r,'#fff2','#fffa');const back=drag?.kind==='pull'?18+power*.5:25;
   line(ctx,q.x-v.x*back,q.y-v.y*back,q.x-v.x*(back+150),q.y-v.y*(back+150),'#e5c08b',7);line(ctx,q.x-v.x*(back+95),q.y-v.y*(back+95),q.x-v.x*(back+150),q.y-v.y*(back+150),'#583722',9)
  }
 }
 function segmentDistance(p,a,b){const dx=b.x-a.x,dy=b.y-a.y,d=dx*dx+dy*dy||1,t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/d,0,1);return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy)}
 function moveAim(e){if(!drag||turn!==0||moving||over)return;const p=point(e),q=cue();if(drag.kind==='place'){aim=p;return}if(drag.kind==='aim'){if(dist(q,p)>5)aim=p;aimLocked=true;return}
  const dx=p.x-drag.start.x,dy=p.y-drag.start.y,d=Math.hypot(dx,dy);if(d>5){aim={x:q.x-dx,y:q.y-dy};power=clamp(d*.9,15,100);slider.value=power}}
 pointerSurface(c,{start(e){if(turn!==0||moving||over)return false;const p=point(e),q=cue();if(ballInHand){drag={kind:'place',start:p};aim=p;return true}const v=unit(aim.x-q.x,aim.y-q.y),a={x:q.x-v.x*25,y:q.y-v.y*25},b={x:q.x-v.x*175,y:q.y-v.y*175};const scale=Math.min(c.getBoundingClientRect().width/c.width,c.getBoundingClientRect().height/c.height)||1,tolerance=Math.max(30,20/scale);drag={kind:dist(p,q)<tolerance||segmentDistance(p,a,b)<tolerance*.65?'pull':'aim',start:p};if(drag.kind==='aim')aim=p;return true},move:moveAim,end(e){if(!drag)return;moveAim(e);const g=drag;drag=null;if(g.kind==='place'){if(!place(aim))ui.info('Beyaz topu boş bir noktaya bırak.')}else if(g.kind==='pull'&&dist(point(e),g.start)>12)shoot(aim,power);else ui.info('Nişan hazır. Istakayı geri çekip bırak veya Vur.');},cancel(){drag=null},hover(e){if(!moving&&!over&&turn===0&&!aimLocked&&!ballInHand)aim=point(e)}});
 rotate(rotated);
 ui.restart(restart);restart();frameLoop(draw,step);
}
// Air hockey: two active paddles, continuous collision, goal detection.
export const AIR={w:480,h:680,rad:13,paddle:29,goal:172,wall:20};
export function airCollision(puck,mallet){const dx=puck.x-mallet.x,dy=puck.y-mallet.y,d=Math.hypot(dx,dy),required=AIR.rad+AIR.paddle;if(d>=required)return false;
 const n=d?{x:dx/d,y:dy/d}:{x:0,y:mallet.y>AIR.h/2?-1:1};puck.x=mallet.x+n.x*(required+.3);puck.y=mallet.y+n.y*(required+.3);
 const dot=(puck.vx-mallet.vx)*n.x+(puck.vy-mallet.vy)*n.y;if(dot<0){puck.vx-=1.83*dot*n.x;puck.vy-=1.83*dot*n.y}
 const v=mag(puck);if(v>1150){puck.vx*=1150/v;puck.vy*=1150/v}return true
}
// Reapply rink constraints after mallet contact, not only before.
export function airBoundary(p){const m=AIR.wall+AIR.rad;let goal=-1;
 if(p.x<m){p.x=m;if(p.vx<0)p.vx*=-.92}if(p.x>AIR.w-m){p.x=AIR.w-m;if(p.vx>0)p.vx*=-.92}
 const open=Math.abs(p.x-AIR.w/2)<AIR.goal/2-AIR.rad*.5;
 if(p.y<m){if(open){if(p.y<9)goal=0}else{p.y=m;if(p.vy<0)p.vy*=-.9}}
 if(p.y>AIR.h-m){if(open){if(p.y>AIR.h-9)goal=1}else{p.y=AIR.h-m;if(p.vy>0)p.vy*=-.9}}return goal
}
export function airUnstick(p,anchor,dt){const edge=p.x<65||p.x>AIR.w-65||p.y<65||p.y>AIR.h-65;anchor.age+=dt;if(!edge||dist(p,anchor)>22){Object.assign(anchor,{x:p.x,y:p.y,age:0});return false}if(anchor.age<.85)return false;const v=unit(AIR.w/2-p.x,AIR.h/2-p.y);p.x=clamp(p.x+v.x*54,90,AIR.w-90);p.y=clamp(p.y+v.y*54,90,AIR.h-90);p.vx=v.x*380;p.vy=v.y*380;Object.assign(anchor,{x:p.x,y:p.y,age:0});return true}
function hockey(){
 const ui=initUI('air-hockey'),{c,ctx,point}=canvasFor(ui,AIR.w,AIR.h);let p,player,bot,target,scores,waiting,over,difficulty='normal',keys=new Set(),last=0,serve=1,started=false,anchor;
 function resetPuck(){p={x:240,y:340,vx:(Math.random()-.5)*140,vy:serve*190};player={x:240,y:560,vx:0,vy:0};bot={x:240,y:120,vx:0,vy:0};target={x:240,y:560};waiting=.65;anchor={x:p.x,y:p.y,age:0}}
 function restart(){scores=[0,0];over=false;started=false;serve=Math.random()>.5?1:-1;keys.clear();resetPuck();ui.stage.replaceChildren(c);ui.setControls(ui.select('Rakip',[['normal','Normal'],['fast','Hızlı']],v=>difficulty=v,difficulty));stats();ui.info('Tokmağı fareyle veya parmağınla yönet. İlk 7 gol kazandırır.')}
 function stats(){ui.setStats([['Sen',scores[0]],['Hedef','7'],['Rakip',scores[1]]])}
 function goal(i){scores[i]++;stats();ui.play(i===0?'match':'miss');if(scores[i]>=7){over=true;ui.play(i===0?'win':'loss');ui.result(i===0?'win':'loss',scores[0]+' – '+scores[1],restart)}else{serve=i===0?-1:1;resetPuck();ui.info(i===0?'Gol!':'Rakip gol attı.')} }
 function moveMallet(m,t,limit,h,minY,maxY){const oldX=m.x,oldY=m.y,d=dist(m,t);if(d>0){const delta=Math.min(d,limit*h);m.x+=((t.x-m.x)/d)*delta;m.y+=((t.y-m.y)/d)*delta}m.x=clamp(m.x,AIR.wall+AIR.paddle,AIR.w-AIR.wall-AIR.paddle);m.y=clamp(m.y,minY,maxY);m.vx=(m.x-oldX)/h;m.vy=(m.y-oldY)/h}
 function step(dt){if(!p||over||!started)return;const h=dt/Math.max(1,Math.ceil(dt*200)),steps=Math.max(1,Math.ceil(dt*200));if(h<=0)return;
  for(let i=0;i<steps;i++){const kx=(keys.has('ArrowRight')||keys.has('d')?1:0)-(keys.has('ArrowLeft')||keys.has('a')?1:0),ky=(keys.has('ArrowDown')||keys.has('s')?1:0)-(keys.has('ArrowUp')||keys.has('w')?1:0);if(kx||ky){target.x=player.x+kx*75;target.y=player.y+ky*75}moveMallet(player,target,1450,h,370,631);
   const attacking=p.y<315,corner=p.y<82&&(p.x<85||p.x>395),bt=corner?{x:clamp(p.x,120,360),y:140}:{x:attacking?p.x+clamp(p.vx*.1,-32,32):clamp(p.x,155,325),y:attacking?clamp(p.y-21,49,306):105};
   moveMallet(bot,bt,difficulty==='fast'?520:370,h,49,310);
   if(waiting>0){waiting-=h;continue}
   p.x+=p.vx*h;p.y+=p.vy*h;p.vx*=Math.exp(-.13*h);p.vy*=Math.exp(-.13*h);if(mag(p)<25){p.vy=45*(p.y<340?1:-1)}
   let scored=airBoundary(p);if(scored>=0){goal(scored);return}
   const hit=airCollision(p,player)|airCollision(p,bot);scored=airBoundary(p);if(scored>=0){goal(scored);return}
   if(hit&&performance.now()-last>65){last=performance.now();ui.play('hit')}
   if(airUnstick(p,anchor,h)){ui.info('Disk serbest kaldı. Oyun devam ediyor.')}

  }
 }
 function draw(){ctx.clearRect(0,0,AIR.w,AIR.h);rounded(ctx,3,3,474,674,28,'#19343d','#78a0a7');const g=ctx.createLinearGradient(0,0,480,680);g.addColorStop(0,'#ebf5f5');g.addColorStop(1,'#c7e1eb');rounded(ctx,20,20,440,640,18,g);
  line(ctx,22,340,458,340,'#346c8a',3);circle(ctx,240,340,75,null,'#346c8a');circle(ctx,240,340,5,'#346c8a');
  for(let i=0;i<10;i++)for(let j=0;j<14;j++)circle(ctx,42+i*44,50+j*44,1,'#7fa1ae88');
  rounded(ctx,154,10,172,23,7,'#174c61');rounded(ctx,154,647,172,23,7,'#a75837');ctx.fillStyle='#224957';ctx.font='bold 15px system-ui';ctx.textAlign='center';ctx.fillText('RAKİP',240,59);ctx.fillText('SEN',240,626);
  for(const [m,cr,dk] of [[bot,'#4999bd','#194e73'],[player,'#f49f62','#a8442b']]){if(!m)continue;circle(ctx,m.x+2,m.y+5,31,'#132d4050');circle(ctx,m.x,m.y,29,grad(ctx,m.x,m.y,29,cr,dk),'#fff9');circle(ctx,m.x,m.y,17,grad(ctx,m.x,m.y,17,cr,dk));circle(ctx,m.x-5,m.y-7,4,'#fff8')}
  if(p){circle(ctx,p.x+2,p.y+4,14,'#132d405a');circle(ctx,p.x,p.y,13,grad(ctx,p.x,p.y,13,'#4c5a62','#101e28'),'#d8e0e4');circle(ctx,p.x-3,p.y-3,2,'#fff6')}
 }
 const direct=e=>{if(over)return;const pt=point(e);target={x:pt.x,y:clamp(pt.y,370,631)};if(!started){started=true;ui.info('İlk 7 gol kazanır.')}};
 pointerSurface(c,{start:direct,move:direct,hover:direct});
 c.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d'].includes(e.key)){started=true;keys.add(e.key);e.preventDefault()}}); window.addEventListener('keyup',e=>keys.delete(e.key));window.addEventListener('blur',()=>keys.clear());
 ui.restart(restart);restart();frameLoop(draw,step);
}
// Hexagonal bubble field.
export const BUBBLE={w:460,h:620,cols:11,rows:14,r:18,dx:38.4,dy:33.8,top:32,origin:38};
export const bubbleColumns=(r,phase=0)=>BUBBLE.cols-((r+phase)%2);
export const bubbleXY=(r,c,phase=0)=>({x:BUBBLE.origin+c*BUBBLE.dx+((r+phase)%2?BUBBLE.dx/2:0),y:BUBBLE.top+r*BUBBLE.dy});
export function bubbleNeighbors(r,c,phase=0){const d=(r+phase)%2?1:-1;return [[r,c-1],[r,c+1],[r-1,c],[r-1,c+d],[r+1,c],[r+1,c+d]].filter(([a,b])=>a>=0&&a<BUBBLE.rows&&b>=0&&b<bubbleColumns(a,phase))}
const bubbleKey=(r,c)=>r+':'+c;
export function bubbleGroup(board,r,c,filter=true,seen=new Set()){const key=bubbleKey(r,c),value=board.get(key);if(value===undefined)return seen;const queue=[[r,c]];seen.add(key);for(let i=0;i<queue.length;i++){const [a,b]=queue[i];for(const [x,y] of bubbleNeighbors(a,b,board.phase||0)){const k=bubbleKey(x,y);if(!seen.has(k)&&board.has(k)&&(!filter||board.get(k)===value)){seen.add(k);queue.push([x,y])}}}return seen}
export function bubblePop(board,r,c){const group=bubbleGroup(board,r,c);if(group.size<3)return {matched:0,dropped:0};for(const k of group)board.delete(k);const connected=new Set();for(let c=0;c<bubbleColumns(0,board.phase||0);c++)if(board.has(bubbleKey(0,c)))bubbleGroup(board,0,c,false,connected);let dropped=0;for(const k of board.keys())if(!connected.has(k)){board.delete(k);dropped++}return {matched:group.size,dropped}}
export function bubbleSnap(board,p){const phase=board.phase||0,occupied=[...board.keys()].map(k=>k.split(':').map(Number));let best=null;
 const candidates=new Set();if(p.y<=BUBBLE.top+5)for(let c=0;c<bubbleColumns(0,phase);c++)candidates.add(bubbleKey(0,c));
 for(const [r,c] of occupied)if(dist(p,bubbleXY(r,c,phase))<BUBBLE.r*2+8)for(const [a,b] of bubbleNeighbors(r,c,phase))candidates.add(bubbleKey(a,b));
 for(const k of candidates){if(board.has(k))continue;const [r,c]=k.split(':').map(Number),d=dist(p,bubbleXY(r,c,phase));if(!best||d<best.d)best={r,c,d}}
 if(best)return best;
 // A shot contacting a group can land at its nearest exposed neighboring cell.
 for(const [r,c] of occupied)for(const [a,b] of bubbleNeighbors(r,c,phase)){if(board.has(bubbleKey(a,b)))continue;const d=dist(p,bubbleXY(a,b,phase));if(d<BUBBLE.dx*1.8&&(!best||d<best.d))best={r:a,c:b,d}}return best
}
export function bubbleAdvance(board,p,dt){p.x+=p.vx*dt;p.y+=p.vy*dt;const left=BUBBLE.origin,right=BUBBLE.w-left;if(p.x<left){p.x=left+(left-p.x);p.vx=Math.abs(p.vx)}if(p.x>right){p.x=right-(p.x-right);p.vx=-Math.abs(p.vx)}
 return p.y<=BUBBLE.top||[...board.keys()].some(k=>{const [r,c]=k.split(':').map(Number);return dist(p,bubbleXY(r,c,board.phase||0))<=2*BUBBLE.r+.8})
}
export function bubbleGuide(board,cannon,angle){const p={...cannon,vx:Math.cos(angle)*720,vy:Math.sin(angle)*720},points=[];for(let i=0;i<1600;i++){if(bubbleAdvance(board,p,1/240))return {points,landing:bubbleSnap(board,p)};if(i%7===0)points.push({x:p.x,y:p.y})}return {points,landing:null}}
const bubbleColors=[['#ff96a0','#d93f58'],['#bfe7ff','#328ad0'],['#c5f9ba','#40a964'],['#ffe9a2','#dba735'],['#e2c6ff','#8c55d2'],['#ffcb8b','#e27d37']];
function bubbles(){
 const ui=initUI('balon-patlatma'),{c,ctx,point}=canvasFor(ui,BUBBLE.w,BUBBLE.h);const cannon={x:230,y:563};let board,shot,angle,next,current,score,misses,shots,over,particles=[],version=0,guideCache=null,flightClock=0;
 const pick=()=>{const avail=[...new Set([...board.entries()].filter(([k])=>{const [r,c]=k.split(':').map(Number);return bubbleNeighbors(r,c,board.phase).some(([a,b])=>!board.has(bubbleKey(a,b)))}).map(([,v])=>v))];return avail.length?avail[Math.floor(Math.random()*avail.length)]:0};
 function restart(){version++;guideCache=null;flightClock=0;board=new Map();board.phase=0;for(let r=0;r<4;r++)for(let c=0;c<bubbleColumns(r);c++)board.set(bubbleKey(r,c),Math.random()<.65&&c>0?board.get(bubbleKey(r,c-1)):Math.floor(Math.random()*4));shot=null;angle=-PI/2;current=pick();next=pick();score=misses=shots=0;over=false;particles=[];ui.stage.replaceChildren(c);ui.setControls(button('Fırlat',fire,'ng-primary'),button('Rengi değiştir',()=>{if(!shot&&!over){[current,next]=[next,current];ui.play('key')}}));stats();ui.info('Nişan al ve dokun. Üç veya daha fazla aynı balonu birleştir.')}
 function stats(){ui.setStats([['Puan',score],['Atış',shots],['Yeni sıra',6-misses]])}
 function setAngle(p){angle=clamp(Math.atan2(Math.min(-25,p.y-cannon.y),p.x-cannon.x),-PI+.23,-.23)}
 function fire(){if(over||shot)return;flightClock=0;guideCache=null;shot={x:cannon.x,y:cannon.y,vx:Math.cos(angle)*720,vy:Math.sin(angle)*720,color:current};shots++;ui.play('cardDraw');stats()}
 function finish(win){over=true;shot=null;ui.play(win?'win':'loss');ui.result(win?'win':'loss',(win?'Tahta temizlendi · ':'Balonlar aşağı indi · ')+score+' puan · '+shots+' atış',restart)}
 function addRow(){
  const shifted=new Map();shifted.phase=1-(board.phase||0);for(const [k,v] of board){const [r,c]=k.split(':').map(Number);if(r+1>=BUBBLE.rows)return false;shifted.set(bubbleKey(r+1,c),v)}
  board=shifted;for(let c=0;c<bubbleColumns(0,board.phase);c++)board.set(bubbleKey(0,c),pick());return true
 }
 function stick(){
  const best=bubbleSnap(board,shot);
  if(!best){finish(false);return}
  const old=new Map(board);board.set(bubbleKey(best.r,best.c),shot.color);old.set(bubbleKey(best.r,best.c),shot.color);shot=null;const pop=bubblePop(board,best.r,best.c);
  if(pop.matched){misses=0;score+=pop.matched*20+pop.dropped*40;ui.play('match');for(const [k,v] of old)if(!board.has(k)){const [r,c]=k.split(':').map(Number),p=bubbleXY(r,c,board.phase);particles.push({...p,vx:(Math.random()-.5)*120,vy:-80-Math.random()*90,life:1,color:v})}ui.info(pop.matched+' eşleşti'+(pop.dropped?' · '+pop.dropped+' balon düştü':''));}
  else {misses++;ui.play('tileDraw');ui.info('Aynı renkten üç balon birleştir.');if(misses>=6){misses=0;if(!addRow()){finish(false);return}ui.info('Yeni balon sırası geldi.');ui.play('tileGroup')}}
  stats();if(!board.size){finish(true);return}if([...board.keys()].some(k=>Number(k.split(':')[0])>=13)){finish(false);return}
  const avail=new Set(board.values());current=avail.has(next)?next:pick();next=pick();guideCache=null;
 }
 function step(dt){if(!board)return;for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=320*dt;p.life-=dt*1.8}particles=particles.filter(p=>p.life>0);if(over||!shot)return;
  flightClock+=dt;while(flightClock>=1/240&&shot){flightClock-=1/240;if(bubbleAdvance(board,shot,1/240)){stick();return}}
 }
 function drawBubble(x,y,color,r=BUBBLE.r,alpha=1){const [bright,dark]=bubbleColors[color];ctx.save();ctx.globalAlpha=alpha;circle(ctx,x+1,y+2,r,'#04182877');circle(ctx,x,y,r,grad(ctx,x,y,r,bright,dark),'#ffffff35');circle(ctx,x-r*.36,y-r*.39,r*.22,'#ffffffa1');ctx.restore()}
 function draw(){ctx.clearRect(0,0,BUBBLE.w,BUBBLE.h);const g=ctx.createLinearGradient(0,0,460,620);g.addColorStop(0,'#1b3356');g.addColorStop(1,'#0e1733');rounded(ctx,2,2,456,616,18,g,'#5776ab');for(let i=0;i<16;i++)circle(ctx,25+(i*71)%410,55+(i*113)%480,1.2,'#c6e5ff3c');
  line(ctx,12,485,448,485,'#edb26a55',2);if(board)for(const [k,color] of board){const [r,c]=k.split(':').map(Number),p=bubbleXY(r,c,board.phase);drawBubble(p.x,p.y,color)}
  for(const p of particles)drawBubble(p.x,p.y,p.color,Math.max(3,18*p.life),p.life);
  if(!shot&&!over){if(!guideCache||guideCache.angle!==angle)guideCache={angle,...bubbleGuide(board,cannon,angle)};const guide=guideCache;for(const p of guide.points)circle(ctx,p.x,p.y,2.5,'#edf2ddac');if(guide.landing){const p=bubbleXY(guide.landing.r,guide.landing.c,board.phase);drawBubble(p.x,p.y,current,18,.38)}line(ctx,cannon.x,cannon.y,cannon.x+Math.cos(angle)*42,cannon.y+Math.sin(angle)*42,'#adc2d6',11);drawBubble(cannon.x,cannon.y,current)}
  if(shot)drawBubble(shot.x,shot.y,shot.color);if(next!==undefined){drawBubble(83,563,next,13);ctx.fillStyle='#c7deef';ctx.font='12px system-ui';ctx.textAlign='center';ctx.fillText('SONRAKİ',83,591)}
 }
 pointerSurface(c,{start(e){if(shot||over)return false;setAngle(point(e));return true},move(e){if(!shot&&!over)setAngle(point(e))},end(e){if(!shot&&!over){setAngle(point(e));fire()}},hover(e){if(!shot&&!over)setAngle(point(e))}});c.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'){angle=clamp(angle-.08,-PI+.23,-.23);e.preventDefault()}if(e.key==='ArrowRight'){angle=clamp(angle+.08,-PI+.23,-.23);e.preventDefault()}if(e.key===' '||e.key==='Enter'){fire();e.preventDefault()}});
 ui.restart(restart);restart();frameLoop(draw,step);
}
if(typeof document!=='undefined'){const id=document.body.dataset.game;if(id==='bilardo')pool();else if(id==='air-hockey')hockey();else if(id==='balon-patlatma')bubbles()}
