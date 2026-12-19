import {initUI,make,button,canvasFor,pointerSurface,clamp,rr,gradient,circle,sphere,line,loop,record} from './common.mjs?v=touch3';

// An original turn-based ricochet game. All boards are procedurally generated.
export const FIELD={w:490,h:690,left:17,right:473,top:44,floor:634,r:5.5,cols:7,pitch:65,row:55,block:59,height:46,speed:765,waves:12};
const PI=Math.PI,STEP=1/240;
function text(ctx,s,x,y,size=18,color="#fff",align="center",weight=700){ctx.font=weight+" "+size+'px "DejaVu Sans", Arial, sans-serif';ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline="middle";ctx.fillText(String(s),x,y)}
export const seeded=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
const hypot=Math.hypot;
export function newRow(wave,level=1,rng=Math.random,mode='stage'){
 const f=FIELD,cols=Array.from({length:f.cols},(_,i)=>i);
 for(let i=cols.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[cols[i],cols[j]]=[cols[j],cols[i]]}
 const number=Math.min(5,3+(wave>3?1:0)+(wave>8&&rng()>.55?1:0)),row=[];
 for(let i=0;i<number;i++){const col=cols[i],hp=Math.max(5,Math.round(5+wave*1.5+Math.min(22,level-1)*2.5+rng()*6+(mode==='endless'?wave*.45:0)));row.push({id:wave+':'+col,type:'block',col,row:0,hp,max:hp,flash:0})}
 const col=cols[number];if(col!==undefined)row.push({id:wave+':'+col,type:wave%5===0?'pulse':'extra',col,row:0,flash:0});
 return row
}
export function blockRect(o){const f=FIELD;return{x:f.left+3+o.col*f.pitch,y:f.top+3+o.row*f.row,w:f.block,h:f.height}}
function pos(o){const r=blockRect(o);return{x:r.x+r.w/2,y:r.y+r.h/2}}
export function aimAngle(origin,p){return clamp(Math.atan2(Math.min(-9,p.y-FIELD.floor),p.x-origin),-PI+.23,-.23)}
export function makeBall(x,angle){return{x,y:FIELD.floor-FIELD.r-.4,vx:Math.cos(angle)*FIELD.speed,vy:Math.sin(angle)*FIELD.speed,age:0,done:false,trail:[]}}
function redirect(b,nx,ny){const dot=b.vx*nx+b.vy*ny;if(dot>=0)return false;b.vx-=2*dot*nx;b.vy-=2*dot*ny;
 // Keep near-horizontal rebounds moving vertically so a row cannot trap a volley.
 if(Math.abs(b.vy)<62){const sign=Math.sign(b.vy)||Math.sign(ny)||-1;b.vy=sign*62;b.vx=Math.sign(b.vx||1)*Math.sqrt(FIELD.speed**2-62**2)}
 return true
}
export function contact(b,r){const x=clamp(b.x,r.x,r.x+r.w),y=clamp(b.y,r.y,r.y+r.h),dx=b.x-x,dy=b.y-y,d=hypot(dx,dy);if(d>=FIELD.r)return null;
 if(d>.00001)return {nx:dx/d,ny:dy/d,depth:FIELD.r-d};
 const sides=[[b.x-r.x,-1,0],[r.x+r.w-b.x,1,0],[b.y-r.y,0,-1],[r.y+r.h-b.y,0,1]].sort((a,b)=>a[0]-b[0]);return{nx:sides[0][1],ny:sides[0][2],depth:FIELD.r+sides[0][0]}
}
// Fixed small physics step. Wall reflection, circle/rectangle contact, one hit per approach.
export function advanceBall(b,objects,dt,onEvent=()=>{},preview=false){
 if(b.done)return;const f=FIELD;b.x+=b.vx*dt;b.y+=b.vy*dt;b.age+=dt;
 if(b.x<f.left+f.r){b.x=f.left+f.r+(f.left+f.r-b.x);b.vx=Math.abs(b.vx)}else if(b.x>f.right-f.r){b.x=f.right-f.r-(b.x-(f.right-f.r));b.vx=-Math.abs(b.vx)}
 if(b.y<f.top+f.r){b.y=f.top+f.r+(f.top+f.r-b.y);b.vy=Math.abs(b.vy)}
 if(b.y>=f.floor-f.r&&b.vy>0||b.age>17){b.y=f.floor-f.r;b.done=true;onEvent('land',b);return}
 for(const o of objects){if(o.dead)continue;
  if(o.type!=='block'){if(preview)continue;const p=pos(o);if(hypot(b.x-p.x,b.y-p.y)<f.r+13){o.dead=true;onEvent(o.type,o,b)}continue}
  if(o.hp<=0)continue;const r=blockRect(o),hit=contact(b,r);if(!hit)continue;b.x+=hit.nx*(hit.depth+.03);b.y+=hit.ny*(hit.depth+.03);
  if(redirect(b,hit.nx,hit.ny)){if(!preview){o.hp=Math.max(0,o.hp-1);o.flash=.13;if(!o.hp)o.dead=true}onEvent('hit',o,b);if(preview)return}
 }
 b.x=clamp(b.x,f.left+f.r,f.right-f.r);b.y=Math.max(b.y,f.top+f.r);
}
export function guidePath(origin,angle,objects){const ball=makeBall(origin,angle),points=[{x:ball.x,y:ball.y}],f=FIELD;let impact=null;
 for(let i=0;i<1400;i++){advanceBall(ball,objects,STEP,(event,o)=>{if(event==='hit')impact=o},true);if(i%7===0)points.push({x:ball.x,y:ball.y});if(impact||ball.done){points.push({x:ball.x,y:ball.y});break}if(ball.age>4)break}
 return {points,impact}
}
export function createGame({level=1,mode='stage',seed=Date.now()}={}){
 const rng=seeded(seed+level*7919),first=newRow(1,level,rng,mode),second=newRow(2,level,rng,mode);for(const o of first)o.row=1;
 return{level,mode,rng,objects:[...first,...second],wave:2,turn:1,balls:20,score:0,origin:FIELD.w/2,angle:-PI/2,state:'aim',active:[],pending:0,emission:0,landing:null,elapsed:0,combo:0,peak:0,gained:0,roundScore:0}
}
export function launch(g,angle=g.angle){if(g.state!=='aim')return false;g.angle=angle;g.state='shoot';g.active=[];g.pending=g.balls;g.emission=0;g.landing=null;g.elapsed=0;g.combo=0;g.roundScore=0;g.gained=0;return true}
export function stepVolley(g,dt,event=()=>{}){
 if(g.state!=='shoot')return;g.elapsed+=dt;g.emission-=dt;
 while(g.pending&&g.emission<=0){g.active.push(makeBall(g.origin,g.angle));g.pending--;g.emission+=.038;event('launch',g)}
 for(const b of g.active){advanceBall(b,g.objects,dt,(kind,o)=>{
  if(kind==='land'){if(g.landing===null)g.landing=clamp(o.x,FIELD.left+14,FIELD.right-14);event('land',o);return}
  if(kind==='extra'){g.gained+=2;event('extra',o);return}
  if(kind==='pulse'){for(const x of g.objects){if(x.type==='block'&&!x.dead&&Math.abs(x.row-o.row)<=1){const damage=Math.min(3,x.hp);x.hp-=damage;x.flash=.2;g.roundScore+=damage*3;if(!x.hp){x.dead=true;g.combo++;g.roundScore+=30;event('break',x)}}}event('pulse',o);return}
  g.roundScore+=3;event('hit',o);if(o.dead){g.combo++;g.peak=Math.max(g.peak,g.combo);g.roundScore+=30+Math.max(0,g.combo-1)*4;event('break',o)}
 })}
 g.active=g.active.filter(b=>!b.done);
 g.objects=g.objects.filter(o=>!o.dead);
 if(!g.pending&&!g.active.length)g.state='settle'
}
export function recall(g){if(g.state!=='shoot'||g.elapsed<2.4)return false;g.pending=0;g.active=[];if(g.landing===null)g.landing=g.origin;g.state='settle';return true}
export function endVolley(g){
 if(g.state!=='settle')return g.state;g.origin=g.landing??g.origin;g.balls=Math.min(72,g.balls+g.gained);g.score+=g.roundScore;g.roundScore=0;
 if(g.mode==='stage'&&g.wave>=FIELD.waves&&!g.objects.some(o=>o.type==='block')){g.state='win';return 'win'}
 // Clean up uncollected orbs as they reach the return line; blocks cause defeat.
 g.objects=g.objects.filter(o=>o.type==='block'||blockRect(o).y+FIELD.height+FIELD.row<FIELD.floor-40);
 for(const o of g.objects)o.row++;
 if(g.objects.some(o=>o.type==='block'&&blockRect(o).y+FIELD.height>=FIELD.floor-35)){g.state='loss';return 'loss'}
 if(g.mode==='endless'||g.wave<FIELD.waves){g.wave++;g.objects.push(...newRow(g.wave,g.level,g.rng,g.mode))}
 g.turn++;g.angle=-PI/2;g.state='aim';return 'aim'
}
const palette=[['#65ded0','#207d87'],['#8fabff','#4659ac'],['#f2c878','#b66c39'],['#ef9bba','#b44977'],['#dbadfa','#754eb1']];
function blockColor(o){const value=o.hp||o.max||0;const i=value<=9?0:value<=16?1:value<=24?2:value<=38?3:4;return palette[i]}
export function drawBoard(ctx,g,visual={}){
 const f=FIELD,W=f.w,H=f.h,offset=visual.offset||0,time=visual.time||0,balls=g.active||[];
 const bg=ctx.createLinearGradient(0,0,0,H);bg.addColorStop(0,'#132744');bg.addColorStop(.65,'#0b172d');bg.addColorStop(1,'#111e34');ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
 rr(ctx,6,6,W-12,H-12,20,null,'#6984a340');
 // Fine lane structure and a restrained luminous border.
 ctx.fillStyle='#091528';ctx.fillRect(f.left,f.top,f.right-f.left,f.floor-f.top);
 for(let i=0;i<=f.cols;i++){const x=f.left+i*f.pitch;line(ctx,x,f.top,x,f.floor,'#a9c8ed0b',1)}
 for(let y=f.top;y<f.floor;y+=f.row)line(ctx,f.left,y,f.right,y,'#a9c8ed0b');
 line(ctx,f.left,f.top,f.right,f.top,'#76c9d881',2);line(ctx,f.left,f.top,f.left,f.floor,'#72a1d754',2);line(ctx,f.right,f.top,f.right,f.floor,'#72a1d754',2);
 const progress=g.mode==='stage'?Math.min(1,g.wave/f.waves):1;rr(ctx,18,18,W-36,8,4,'#b2c8ec25');rr(ctx,18,18,(W-36)*progress,8,4,gradient(ctx,18,18,W-36,0,'#62e5cd','#a0b8ff'));
 ctx.save();ctx.beginPath();ctx.rect(f.left,f.top,f.right-f.left,f.floor-f.top);ctx.clip();
 for(const o of g.objects){const r=blockRect(o),y=r.y+offset,x=r.x;if(o.type==='block'){
  const [light,dark]=blockColor(o),flash=o.flash>0;rr(ctx,x+1,y+4,r.w-2,r.h,10,'#0007');rr(ctx,x,y,r.w,r.h,9,gradient(ctx,x,y,r.w,r.h,flash?'#fff6da':light,dark),flash?'#fffdf0':'#e5f3ff54');
  rr(ctx,x+5,y+4,r.w-10,6,3,'#ffffff27');text(ctx,o.hp,x+r.w/2,y+r.h/2+1,o.hp>=100?16:23,'#071829','center',900);
  if(o.max>0){rr(ctx,x+8,y+r.h-6,r.w-16,3,1.5,'#08224155');rr(ctx,x+8,y+r.h-6,Math.max(1,(r.w-16)*o.hp/o.max),3,1.5,'#f6f9ffd0')}
 }else{const px=x+r.w/2,py=y+r.h/2;const color=o.type==='extra'?'#5ff1d9':'#ffc96f';const halo=ctx.createRadialGradient(px,py,3,px,py,25);halo.addColorStop(0,color+'66');halo.addColorStop(1,color+'00');circle(ctx,px,py,25,halo);circle(ctx,px,py,15,'#112b3f',color,2);text(ctx,o.type==='extra'?'+2':'✦',px,py+1,o.type==='extra'?16:23,color,'center',900)}}
 ctx.restore();
 const danger=f.floor-35;ctx.setLineDash([5,7]);line(ctx,f.left,danger,f.right,danger,'#ff8a9c7c',2);ctx.setLineDash([]);
 line(ctx,f.left,f.floor,f.right,f.floor,'#7fc8d6a6',2);ctx.fillStyle='#101f35';ctx.fillRect(f.left,f.floor+1,f.right-f.left,H-f.floor-9);
 if(g.state==='aim'){
  const guide=visual.guide||guidePath(g.origin,g.angle,g.objects);for(let i=1;i<guide.points.length;i++){const p=guide.points[i];circle(ctx,p.x,p.y,i%3===0?3.4:2.2,i%3===0?'#e7fffa':'#8fe5daaf')}
  if(guide.impact){const r=blockRect(guide.impact);rr(ctx,r.x-2,r.y-2,r.w+4,r.h+4,11,null,'#f9ffe7cc')}
 }
 for(const b of balls){for(let j=0;j<(b.trail||[]).length;j++){const p=b.trail[j];circle(ctx,p.x,p.y,1.8+j*.4,'#8fdbfb'+['12','2a','55','88'][j])}sphere(ctx,b.x,b.y,f.r,'#ffffff','#9ee1ff');}
 for(const p of visual.particles||[]){ctx.save();ctx.globalAlpha=clamp(p.life,0,1);if(p.kind==='ring'){circle(ctx,p.x,p.y,8+(1-p.life)*34,null,p.color,2)}else rr(ctx,p.x-p.size/2,p.y-p.size/2,p.size,p.size,2,p.color);ctx.restore()}
 const launchX=g.state==='shoot'?g.origin:g.origin;const pulse=1+Math.sin(time/250)*.07;circle(ctx,launchX,f.floor,16*pulse,null,'#75f5da6c',2);sphere(ctx,launchX,f.floor-4,10,'#f5fffa','#65d3ca');circle(ctx,launchX-2,f.floor-7,2,'#fff');
 if(g.state==='shoot'&&g.landing!==null){circle(ctx,g.landing,f.floor,8,null,'#ffdb93',2);line(ctx,g.landing-6,f.floor+6,g.landing+6,f.floor+6,'#ffdb93',2)}
 text(ctx,g.state==='shoot'?(g.pending+balls.length)+' top hareket ediyor':'× '+g.balls,launchX<f.w*.23?f.w*.25:launchX>f.w*.77?f.w*.75:launchX,f.floor+29,18,'#d6f8f6');
 if(g.state==='shoot'&&g.combo>1){rr(ctx,175,7,140,28,8,'#0f2b42ef','#7fead77a');text(ctx,'SERİ ×'+g.combo,245,21,15,'#f4ffeb','center',900)}
}
function game(){
 const ui=initUI('top-yagmuru'),{c,ctx,point}=canvasFor(ui,FIELD.w,FIELD.h);c.setAttribute('aria-label','Top Yağmuru oyun alanı. Kaydırarak nişan al, bırakınca ateş et.');
 let g,stop,mode='stage',level=1,fast=false,particles=[],guide=null,revision=0,gesture=null,clock=0,acc=0,settleDelay=0,rowSlide=0,soundAt=0,statsAt=0,trailAt=0,fireButton,speedButton,returnButton;
 try{level=Math.max(1,Math.min(999,Number(localStorage.getItem('atis-top-yagmuru-level'))||1))}catch{}
 const levelKey=()=>mode==='stage'?'top-yagmuru-stage':'top-yagmuru-endless';
 function updateStats(){const score=g.score+g.roundScore,round=g.mode==='stage'?Math.min(g.wave,FIELD.waves)+'/'+FIELD.waves:g.turn;ui.setStats([['Top',g.balls+(g.gained?' +'+g.gained:'')],['Dalga',round],['Puan',score],['Rekor',record(levelKey(),score)]])}
 function controls(){const modes=ui.select('Mod',[['stage','Bölümler'],['endless','Sonsuz']],v=>{mode=v;restart()},mode);fireButton=button('Fırlat',fire,'ng-primary');speedButton=button('Hız ×1',()=>{fast=!fast;speedButton.textContent=fast?'Hız ×3':'Hız ×1';speedButton.setAttribute('aria-pressed',String(fast))});returnButton=button('Topları topla',()=>{if(recall(g)){ui.info('Toplar toplandı. Yeni sıra geliyor.');settleDelay=.25}});ui.setControls(modes,fireButton,speedButton,returnButton);refresh()}
 function refresh(){if(!fireButton)return;fireButton.disabled=g.state!=='aim'||rowSlide>0;returnButton.disabled=g.state!=='shoot'||g.elapsed<2.4;speedButton.textContent=fast?'Hız ×3':'Hız ×1';speedButton.setAttribute('aria-pressed',String(fast))}
 function restart(){stop?.();g=createGame({level,mode,seed:mode==='stage'?20261220:Date.now()});particles=[];fast=false;guide=null;gesture=null;revision++;acc=0;settleDelay=0;rowSlide=0;ui.stage.replaceChildren(c);controls();updateStats();ui.info((mode==='stage'?'Bölüm '+level+' · ':'Sonsuz mod · ')+'Parmağınla nişan al ve bırak.');draw(0);stop=loop(update,draw)}
 function burst(o,type){const p=pos(o),color=type==='extra'?'#58f5dd':type==='pulse'?'#ffd589':blockColor(o)[0];particles.push({kind:'ring',...p,color,life:1,vx:0,vy:0});for(let i=0;i<9;i++){const a=Math.random()*PI*2,v=25+Math.random()*100;particles.push({...p,color,size:2+Math.random()*5,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:.7+Math.random()*.3})}}
 function sound(event){if(clock-soundAt>65){soundAt=clock;ui.play(event)}}
 function event(kind,o){if(kind==='hit'){sound('hit')}else if(kind==='break'){burst(o,kind);sound('match')}else if(kind==='extra'){burst(o,kind);ui.play('correct');ui.info('+2 top! Sonraki turda eklenecek.')}else if(kind==='pulse'){burst(o,kind);ui.play('match');ui.info('Enerji darbesi! Yakındaki bloklar zayıfladı.')} }
 function fire(){if(rowSlide>0||!launch(g))return;gesture=null;acc=0;settleDelay=0;guide=null;ui.info('Toplar yolda! İlk dönen top yeni atış noktasını belirler.');ui.play('piece');refresh()}
 function finish(outcome){updateStats();refresh();const won=outcome==='win';ui.play(won?'win':'loss');ui.info(won?'Bölüm tamamlandı!':'Bloklar sınır çizgisine ulaştı.');ui.result(won?'win':'loss',g.score+' puan · '+(won?'Bölüm '+level+' tamamlandı':'Dalga '+g.wave),()=>{if(won){level++;try{localStorage.setItem('atis-top-yagmuru-level',String(level))}catch{}}restart()},won?'BÖLÜM TAMAMLANDI':'KAYBETTİN');
  if(won){const b=ui.stage.querySelector?.('.ng-result button');if(b)b.textContent='Sonraki bölüm';try{localStorage.setItem('atis-top-yagmuru-level',String(level+1))}catch{}}
 }
 function update(dt,t){clock=t;for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=90*dt;p.life-=dt*2}particles=particles.filter(p=>p.life>0).slice(-340);for(const o of g.objects)o.flash=Math.max(0,o.flash-dt);if(rowSlide>0){rowSlide=Math.max(0,rowSlide-dt*4);if(!rowSlide)refresh()}
  if(g.state==='shoot'){acc+=dt*(fast?3:1);let limit=0;while(acc>=STEP&&g.state==='shoot'&&limit++<60){acc-=STEP;stepVolley(g,STEP,event)}trailAt+=dt;if(trailAt>.024){trailAt=0;for(const b of g.active){b.trail.push({x:b.x,y:b.y});if(b.trail.length>4)b.trail.shift()}}if(t-statsAt>130){updateStats();refresh();statsAt=t}}
  if(g.state==='settle'){settleDelay+=dt*(fast?2:1);if(settleDelay>.35){const combo=g.combo,gain=g.gained,score=g.roundScore,outcome=endVolley(g);revision++;guide=null;updateStats();if(outcome==='aim'){rowSlide=1;ui.info((combo?combo+' blok kırıldı · ':score+' puan · ')+(gain?'+'+gain+' top · ':'')+'Yeni atışa hazır.');ui.play('tileGroup');refresh()}else finish(outcome)}}
 }
 function draw(t){if(g.state==='aim'&&!rowSlide){if(!guide||guide.angle!==g.angle||guide.rev!==revision)guide={...guidePath(g.origin,g.angle,g.objects),angle:g.angle,rev:revision}}drawBoard(ctx,g,{guide:rowSlide?{points:[],impact:null}:guide,particles,time:t,offset:-rowSlide*FIELD.row})}
 function aim(e){if(g.state!=='aim'||rowSlide>0)return false;const p=point(e);if(p.y<FIELD.floor-15)g.angle=aimAngle(g.origin,p);return true}
 pointerSurface(c,{start(e){if(g.state!=='aim'||rowSlide>0)return false;const p=point(e);gesture={x:p.x,y:p.y,old:g.angle};aim(e);return true},move:aim,end(e){if(!gesture)return;const p=point(e),s=gesture;gesture=null;if(p.y<FIELD.floor-15){aim(e);fire()}else if(s.y>FIELD.floor-50&&hypot(p.x-s.x,p.y-s.y)>20){g.angle=clamp(Math.atan2(-Math.max(20,p.y-s.y),s.x-p.x),-PI+.23,-.23);fire()}},cancel(){if(gesture)g.angle=gesture.old;gesture=null},hover:aim});
 c.addEventListener('keydown',e=>{if(g.state!=='aim')return;if(e.key==='ArrowLeft'||e.key==='ArrowRight'){g.angle=clamp(g.angle+(e.key==='ArrowLeft'?-.05:.05),-PI+.23,-.23);e.preventDefault()}else if(e.key==='Enter'||e.key===' '){fire();e.preventDefault()}});
 ui.restart(restart);restart();
}
if(typeof document!=='undefined'&&document.body.dataset.game==='top-yagmuru')game();
