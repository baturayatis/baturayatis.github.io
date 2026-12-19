import {initUI,make,button,shuffle,clamp,rand,pick,label,finish,rr,text,gradient,circle,sphere,line,loop,canvasFor,pointerSurface,keyHandler,record} from './common.mjs?v=touch3';
function slider(name,min,max,value,cb){const w=make('label','ng-select',name),i=make('input','');i.type='range';i.min=min;i.max=max;i.value=value;i.addEventListener('input',()=>cb(+i.value));w.append(i);return w}
function field(ctx,w,h,a,b){ctx.fillStyle=gradient(ctx,0,0,w,h,a,b);ctx.fillRect(0,0,w,h)}
function ellipse(ctx,x,y,rx,ry,fill){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill()}
// Bowling score follows 10-pin frames, including strike/spare bonuses and tenth-frame fill balls.
export function bowlingScore(rolls){let total=0,i=0;for(let f=0;f<10;f++){const a=rolls[i];if(a===undefined)break;if(a===10){if(rolls[i+1]===undefined||rolls[i+2]===undefined)break;total+=10+rolls[i+1]+rolls[i+2];i++}else{const b=rolls[i+1];if(b===undefined)break;if(a+b===10){if(rolls[i+2]===undefined)break;total+=10+rolls[i+2]}else total+=a+b;i+=2}}return total}
export function bowlingProgress(rolls){let i=0;for(let f=1;f<=10;f++){const a=rolls[i];if(a===undefined)return {frame:f,ball:1,remaining:10,done:false};if(f===10){const b=rolls[i+1],c=rolls[i+2];if(b===undefined)return {frame:f,ball:2,remaining:a===10?10:10-a,done:false};if(a===10||a+b===10){if(c===undefined)return {frame:f,ball:3,remaining:a===10&&b!==10?10-b:10,done:false}}return {frame:10,ball:a===10||a+b===10?3:2,remaining:0,done:true}}if(a===10){i++;continue}const b=rolls[i+1];if(b===undefined)return {frame:f,ball:2,remaining:10-a,done:false};i+=2}return {frame:10,done:true,remaining:0}}
// A stroke remembers the last backward turning point, not only the initial touch.
// This allows a pull back, forward swing and release even at the initial position.
export function strokeStart(p,time=0){return {start:{...p},pivot:{...p},last:{...p},maxY:p.y,forward:0,dx:0,direction:0,velocity:0,time}}
export function strokeMove(s,p,time=s.time){const delta=s.last.y-p.y,dx=p.x-s.last.x,seconds=Math.max(.012,(time-s.time)/1000);
 if(delta<-1.5){s.direction=-1;s.pivot={...p};s.forward=0;s.dx=0;s.velocity=0}
 else if(delta>1.5){if(s.direction!==1)s.pivot={...s.last};s.direction=1;const v=delta/seconds;s.velocity=s.velocity*.55+v*.45}
 if(s.direction===1){s.forward=Math.max(0,s.pivot.y-p.y);s.dx=p.x-s.pivot.x}
 s.maxY=Math.max(s.maxY,p.y);s.last={...p};s.time=time;return s
}
export function bowlStroke(s){const travel=s.forward,pull=Math.max(0,s.maxY-s.start.y),power=clamp(24+travel*.72+pull*.24+clamp(s.velocity,0,850)*.018,25,100),aim=clamp(s.dx/Math.max(30,travel)*.7,-1,1);
 return{fire:s.direction===1&&travel>=19,aim,power,spin:clamp(s.dx/Math.max(32,travel)*.85,-1,1),travel}
}
const BOWL={width:530,height:640,half:116,ballR:14,pinR:10.4,foul:105,deck:735};
export function bowlProject(x,y){const scale=1/(1+y/500);return{x:265+x*1.88*scale,y:565-1.72*y*scale,s:scale}}
export function bowlUnproject(p){const delta=565-p.y,y=clamp(delta/(1.72-delta/500),-25,110);return{x:(p.x-265)/(1.88/(1+y/500)),y}}
export function bowlingRack(){return Array.from({length:4},(_,r)=>Array.from({length:r+1},(_,i)=>({x:(i-r/2)*26,y:545+r*24,alive:true,vx:0,vy:0,tilt:0,fall:0,dir:0}))).flat()}
function pinFall(p,v,x,y){if(p.alive&&v>36){p.alive=false;p.dir=Math.atan2(x,y);p.fall=clamp(v/48,2.1,7.8)}else if(!p.alive&&v>25){p.fall=Math.max(p.fall||0,clamp(v/70,1.5,5))}}
function bowlContact(a,b,ra,rb,ma,mb,e){const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),required=ra+rb;if(d>=required)return null;const nx=d?dx/d:0,ny=d?dy/d:1;
 const ia=1/ma,ib=1/mb,correction=(required-d+.015)/(ia+ib);a.x-=nx*correction*ia;a.y-=ny*correction*ia;b.x+=nx*correction*ib;b.y+=ny*correction*ib;
 const speed=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;if(speed<=0)return null;const impulse=(1+e)*speed/(ia+ib);a.vx-=nx*impulse*ia;a.vy-=ny*impulse*ia;b.vx+=nx*impulse*ib;b.vy+=ny*impulse*ib;
 return {nx,ny,a:impulse*ia,b:impulse*ib}
}
export function bowlingPhysics(ball,pins,dt){const steps=Math.max(1,Math.ceil(dt*240)),h=dt/steps;
 for(let i=0;i<steps;i++){
  if(!ball.past){const spin=ball.spin||0;if(!ball.gutter){ball.vx+=spin*28*h*clamp((ball.y-180)/370,0,1);const drag=Math.exp(-.115*h);ball.vx*=drag;ball.vy*=drag}
   else{ball.x+=(Math.sign(ball.x)*129-ball.x)*Math.min(1,14*h);ball.vx=0;ball.vy*=Math.exp(-.055*h)}
   ball.x+=ball.vx*h;ball.y+=ball.vy*h;ball.rotation=(ball.rotation||0)+Math.hypot(ball.vx,ball.vy)*h/BOWL.ballR;
   if(Math.abs(ball.x)>BOWL.half-3){ball.gutter=true;ball.vx=0}
   if(ball.y>760)ball.past=true
  }
  for(const p of pins){p.x+=p.vx*h;p.y+=p.vy*h;const f=Math.exp(-(p.alive?5.2:2.1)*h);p.vx*=f;p.vy*=f;if(!p.alive){p.tilt=Math.min(1,(p.tilt||0)+(p.fall||3)*h);p.fall=Math.max(2,(p.fall||3)*Math.exp(-1.4*h))}}
  if(!ball.gutter&&!ball.past)for(const p of pins){if(p.y>765||Math.abs(p.x)>153)continue;const hit=bowlContact(ball,p,BOWL.ballR,BOWL.pinR,6.8,1.5,p.alive?.38:.24);if(hit)pinFall(p,hit.b,hit.nx,hit.ny)}
  for(let a=0;a<pins.length;a++)for(let b=a+1;b<pins.length;b++){const p=pins[a],q=pins[b];if(p.y>765||q.y>765)continue;const hit=bowlContact(p,q,BOWL.pinR,BOWL.pinR,1.5,1.5,.43);if(hit){pinFall(p,hit.a,-hit.nx,-hit.ny);pinFall(q,hit.b,hit.nx,hit.ny)}}
 }
}
function bowling(){const ui=initUI('bowling'),{c,ctx,point}=canvasFor(ui,BOWL.width,BOWL.height);let pins,rolls,aim,power,rolling,ended,anim,stop,hitCount,ball,gesture,before,lastImpact=0,spin=0,settled=0;
 const target=100,project=bowlProject;
 function resetBall(){ball={x:0,y:28,vx:0,vy:0,gutter:false,past:false,rotation:0,spin:0};aim=0;spin=0;gesture=null}
 function start(){stop?.();pins=bowlingRack();rolls=[];power=65;rolling=ended=false;anim=hitCount=settled=0;resetBall();ui.stage.replaceChildren(c);stats();controls();ui.info('Topu tut. Geri çek, ileri doğru it ve bırak. Sağ/sol hareketle konumunu değiştir.');draw();stop=loop(update,draw)}
 function stats(){const p=bowlingProgress(rolls),confirmed=bowlingScore(rolls),minimum=bowlingScore([...rolls,0,0]);ui.setStats([['Tur',p.frame+'/10'],['Atış',p.ball||3],['Puan',minimum>confirmed?minimum+'+':confirmed],['Hedef',target]])}
 function controls(){const b=button('Topu yuvarla',throwBall,'ng-primary');b.disabled=rolling||ended;ui.setControls(slider('Yön',-100,100,Math.round(aim*100),v=>{aim=v/100;spin=0}),slider('Güç',25,100,power,v=>power=v),b)}
 function quad(x1,x2,y1,y2,fill){const a=project(x1,y1),b=project(x2,y1),d=project(x1,y2),e=project(x2,y2);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.lineTo(e.x,e.y);ctx.lineTo(d.x,d.y);ctx.closePath();ctx.fillStyle=fill;ctx.fill()}
 function pin(p){if(p.y>750||Math.abs(p.x)>159)return;const q=project(p.x,p.y),s=q.s*1.22,tilt=p.tilt||0,angle=(Math.sin(p.dir||0)*1.28+(Math.cos(p.dir||0)>=0?.24:-.24))*tilt;ellipse(ctx,q.x,q.y,12*s*(1+tilt*.5),4.5*s,'#0006');ctx.save();ctx.translate(q.x,q.y);ctx.rotate(angle);ctx.scale(s,s*(1-tilt*.55));
  const g=ctx.createLinearGradient(-11,0,11,0);g.addColorStop(0,'#b1b7bb');g.addColorStop(.35,'#fffdf3');g.addColorStop(.72,'#f4ead6');g.addColorStop(1,'#9d9794');ctx.beginPath();ctx.moveTo(-7,0);ctx.bezierCurveTo(-12,-4,-13,-16,-8,-26);ctx.bezierCurveTo(-3,-35,-4,-42,-6,-46);ctx.bezierCurveTo(-9,-56,-2,-59,0,-59);ctx.bezierCurveTo(6,-59,9,-53,6,-46);ctx.bezierCurveTo(4,-41,3,-34,8,-26);ctx.bezierCurveTo(13,-16,12,-4,7,0);ctx.closePath();ctx.fillStyle=g;ctx.fill();ctx.strokeStyle='#bfb9aa';ctx.lineWidth=.8;ctx.stroke();rr(ctx,-5,-42,10,3,1,'#bd3439');rr(ctx,-5,-36,10,3,1,'#cf4547');ctx.restore()
 }
 function renderBall(){if(ball.past)return;const q=project(ball.x,ball.y),s=q.s,r=20*s,y=q.y-r*(ball.gutter?.63:.92);ellipse(ctx,q.x,q.y+2,20*s,6*s,'#0006');sphere(ctx,q.x,y,r,'#b4e4ff','#17305d');ctx.save();ctx.beginPath();ctx.arc(q.x,y,r*.98,0,Math.PI*2);ctx.clip();
  const a=ball.rotation||0;ctx.strokeStyle='#72b9e79a';ctx.lineWidth=3*s;for(let i=0;i<3;i++){ctx.beginPath();const ang=a*.45+i*2.1;ctx.ellipse(q.x+Math.sin(ang)*r*.35,y+Math.cos(ang)*r*.35,r*.87,r*.42,ang,0,Math.PI*2);ctx.stroke()}
  const phase=a-.3,visible=Math.cos(phase);if(visible>-.1){const oy=Math.sin(phase)*r*.65,scale=Math.max(.22,visible);for(const [hx,hy] of [[-.25,-.15],[.25,-.15],[0,.25]])ellipse(ctx,q.x+hx*r,y+oy+hy*r*scale,r*.13,r*.13*scale,'#091326')}
  ctx.restore();circle(ctx,q.x-r*.35,y-r*.4,r*.15,'#ffffff75')
 }
 function draw(){field(ctx,530,640,'#1d2841','#111b2b');
  rr(ctx,28,15,474,111,12,gradient(ctx,0,0,530,120,'#253c54','#141e30'),'#60708565');for(let i=0;i<5;i++)rr(ctx,41+i*92,29,78,9,5,'#d4e6f43b');rr(ctx,160,57,210,43,8,'#0a1421','#53677a');text(ctx,rolling?(hitCount===10?'STRIKE!':hitCount?hitCount+' LOBUT':'ATIŞ'):'BOWLING',265,78,20,hitCount===10?'#ffe3a1':'#d6e5f6');
  quad(-116,116,-28,735,gradient(ctx,50,80,430,620,'#ebc694','#ab7144'));
  for(const side of [-1,1]){quad(side*116,side*132,-28,735,gradient(ctx,0,0,530,0,'#29313d','#111d30'));const a=project(side*116,-28),b=project(side*116,735);line(ctx,a.x,a.y,b.x,b.y,'#f7dbb07c',2)}
  for(let i=-9;i<=9;i++){const x=i*12.8,a=project(x,-28),b=project(x,735);line(ctx,a.x,a.y,b.x,b.y,i%3?'#875c394c':'#fff1d245',1)}
  for(let y=0;y<720;y+=57){const x=-95+(y*13)%185,a=project(x,y),b=project(x+13,y);line(ctx,a.x,a.y,b.x,b.y,'#6a472b40',1)}
  for(let i=-3;i<=3;i++){const q=project(i*27,260+Math.abs(i)*8);text(ctx,'▲',q.x,q.y,11*q.s+.5,'#70452e')}for(let i=-3;i<=3;i++){const q=project(i*24,16);circle(ctx,q.x,q.y,2.4*q.s,'#4c3528')}
  const foulA=project(-116,BOWL.foul),foulB=project(116,BOWL.foul);line(ctx,foulA.x,foulA.y,foulB.x,foulB.y,'#f6ead3',3);
  if(!rolling){let px=ball.x,py=ball.y;const slope=aim*.23;ctx.setLineDash([5,7]);for(let n=0;n<40;n++){const y=ball.y+n*16;if(y>545)break;const x=ball.x+slope*(y-ball.y)+spin*Math.pow(Math.max(0,y-180),2)/12500;if(Math.abs(x)>114)break;const a=project(px,py),b=project(x,y);line(ctx,a.x,a.y,b.x,b.y,'#fff7dfb0',2);px=x;py=y}ctx.setLineDash([]);const t=project(px,py);circle(ctx,t.x,t.y,5,null,'#fff3b0',2)}
  const items=[...pins.filter(p=>p.alive||rolling).map(p=>({p,y:p.y})),{p:null,y:ball.y}].sort((a,b)=>b.y-a.y);for(const item of items){if(item.p)pin(item.p);else renderBall()}
  if(!rolling){rr(ctx,13,612,130,16,8,'#172438d9','#879ab35e');rr(ctx,16,615,124*power/100,10,5,gradient(ctx,16,615,124,0,'#89debd','#f0c274'));text(ctx,'GÜÇ '+Math.round(power)+'%',78,602,12,'#eef5fa');if(gesture?.mode==='roll'){const g=bowlStroke(gesture.stroke);text(ctx,g.fire?'BIRAK • YUVARLA':gesture.stroke.direction<0?'GERİ ÇEKİLİYOR':'İLERİ İT',265,625,14,'#fef0c9')}}
 }
 function throwBall(){if(rolling||ended)return;before=pins.filter(p=>p.alive).length;rolling=true;anim=hitCount=settled=0;lastImpact=0;const speed=245+power*3.25;Object.assign(ball,{vx:aim*speed*.23,vy:speed,spin,gutter:false,past:false});controls();ui.play('piece');ui.info('Top yuvarlanıyor…')}
 function update(dt){if(!rolling||ended)return;anim+=dt;const prior=hitCount;bowlingPhysics(ball,pins,dt);hitCount=before-pins.filter(p=>p.alive).length;if(hitCount>prior){lastImpact=anim;ui.play('hit')}
  const resting=pins.every(p=>Math.hypot(p.vx,p.vy)<10&& (p.alive||p.tilt>.99));if((ball.past||ball.y>700||Math.hypot(ball.vx,ball.vy)<12)&&resting)settled+=dt;else settled=0;
  if((anim>1.6&&settled>.23&&anim-lastImpact>.35)||anim>6.5){const beforeProgress=bowlingProgress(rolls);rolls.push(hitCount);const progress=bowlingProgress(rolls);rolling=false;const spare=beforeProgress.ball===2&&beforeProgress.remaining===hitCount&&hitCount<10;if(progress.remaining===10)pins=bowlingRack();else pins=pins.filter(p=>p.alive).map(p=>({...p,vx:0,vy:0}));resetBall();stats();controls();if(progress.done){ended=true;stop?.();draw();const score=bowlingScore(rolls);record('bowling',score);finish(ui,score>=target?'win':'loss',score+' puan · hedef '+target,start);return}ui.info(hitCount===10?'STRIKE! Bonus puan sonraki iki atışla kesinleşir.':spare?'SPARE! Sonraki atış bonus puanı belirler.':hitCount+' lobut devirdin. Topu yeniden yuvarla.')}
 }
 function move(e){if(!gesture||rolling)return;const p=point(e);if(gesture.mode==='aim'){const y=545,worldX=(p.x-265)/(1.88/(1+y/500));aim=clamp((worldX-ball.x)/Math.max(100,y-ball.y)/.23,-1,1);spin=0;return}
  strokeMove(gesture.stroke,p,e.timeStamp??performance.now());const q=bowlUnproject({x:p.x,y:p.y+gesture.grip});ball.x=clamp(q.x+gesture.offsetX,-101,101);ball.y=clamp(q.y+gesture.offsetY,-25,BOWL.foul-6);ball.rotation=(ball.rotation||0)+Math.hypot(ball.x-gesture.lastBall.x,ball.y-gesture.lastBall.y)/BOWL.ballR;gesture.lastBall={x:ball.x,y:ball.y};
  const result=bowlStroke(gesture.stroke);if(gesture.stroke.direction===1&&result.travel>5){aim=result.aim;power=result.power;spin=result.spin}else if(gesture.stroke.direction<0){power=clamp(25+(gesture.stroke.maxY-gesture.stroke.start.y)*.85,25,100)}
 }
 pointerSurface(c,{start(e){if(rolling||ended)return false;const p=point(e),q=project(ball.x,ball.y),grip=20*q.s*.92;const mode=p.y>397?'roll':'aim';const q2=bowlUnproject({x:p.x,y:p.y+grip});const onBall=Math.hypot(p.x-q.x,p.y-(q.y-grip))<58;
  gesture={mode,stroke:strokeStart(p,e.timeStamp??performance.now()),saved:{...ball},savedAim:aim,savedPower:power,savedSpin:spin,grip,offsetX:onBall?ball.x-q2.x:0,offsetY:onBall?ball.y-q2.y:0,lastBall:{x:ball.x,y:ball.y}};move(e);return true},move,end(e){if(!gesture)return;move(e);const g=gesture,r=bowlStroke(g.stroke);gesture=null;if(g.mode==='roll'&&r.fire){aim=r.aim;power=r.power;spin=r.spin;throwBall()}else controls()},cancel(){if(gesture){ball=gesture.saved;aim=gesture.savedAim;power=gesture.savedPower;spin=gesture.savedSpin}gesture=null;controls()}});
 ui.restart(start);start()
}
// DART · 301, triple/double rings, straight out.
export const dartOrder=[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
export function dartScore(x,y,r=185){const d=Math.hypot(x,y)/r;if(d>1)return 0;if(d<.038)return 50;if(d<.09)return 25;const a=(Math.atan2(x,-y)+Math.PI*2+Math.PI/20)%(Math.PI*2),base=dartOrder[Math.floor(a/(Math.PI/10))];return d>.92?base*2:d>.52&&d<.61?base*3:base}
export function dartApply(rem,hit){return hit>rem?{score:rem,bust:true}: {score:rem-hit,bust:false}}
function darts(){const ui=initUI('dart'),{c,ctx,point}=canvasFor(ui,600,470);let remaining,turn,throws,turnStart,aim,markers,ended,busy,serial=0,clock=0,stop;const cx=300,cy=235,r=188;
 function start(){stop?.();serial++;remaining=[301,301];turn=0;throws=0;turnStart=301;aim={x:300,y:235};markers=[];ended=busy=false;ui.stage.replaceChildren(c);stats();controls();ui.info('Hedefe dokun, nişanı ayarla ve at. Sıfıra ilk ulaşan kazanır.');draw();stop=loop((dt,t)=>{clock=t},draw)}
 function stats(){ui.setStats([['Sen',remaining[0]],['Rakip',remaining[1]],['Ok',throws+'/3']])}
 function controls(){const b=button('Dart at',()=>fire(0,aim.x+Math.sin(clock/220)*9,aim.y+Math.cos(clock/170)*9),'ng-primary');b.disabled=turn!==0||busy||ended;ui.setControls(b)}
 function sector(a,b,ri,ro,col){ctx.beginPath();ctx.arc(cx,cy,ro,a,b);ctx.arc(cx,cy,ri,b,a,true);ctx.closePath();ctx.fillStyle=col;ctx.fill();ctx.strokeStyle='#cabda6';ctx.lineWidth=.6;ctx.stroke();ctx.lineWidth=1}
 function draw(){field(ctx,600,470,'#3b252b','#15202a');circle(ctx,cx,cy,218,'#121b22','#a18a70',4);circle(ctx,cx,cy,202,'#2b2c29');for(let i=0;i<20;i++){const a=i*Math.PI/10-Math.PI/2-Math.PI/20,b=a+Math.PI/10,base=i%2?'#efe4cb':'#202d2d',other=i%2?'#c95054':'#31866a';sector(a,b,r*.09,r*.52,base);sector(a,b,r*.52,r*.61,other);sector(a,b,r*.61,r*.92,base);sector(a,b,r*.92,r,other);const m=(a+b)/2;text(ctx,dartOrder[i],cx+Math.cos(m)*201,cy+Math.sin(m)*201,16,'#f5ebd6')}circle(ctx,cx,cy,r*.09,'#31866a','#c6b7a2');circle(ctx,cx,cy,r*.038,'#c95054','#c6b7a2');for(const m of markers){const color=m.p===0?'#a6dcef':'#f2b38b';line(ctx,m.x,m.y,m.x-16,m.y-19,color,3);circle(ctx,m.x,m.y,3,'#111b25');ctx.beginPath();ctx.moveTo(m.x-16,m.y-19);ctx.lineTo(m.x-36,m.y-27);ctx.lineTo(m.x-23,m.y-6);ctx.closePath();ctx.fillStyle=color;ctx.fill()}if(turn===0&&!busy&&!ended){const x=aim.x+Math.sin(clock/220)*9,y=aim.y+Math.cos(clock/170)*9;circle(ctx,x,y,12,null,'#ffde91',2);line(ctx,x-17,y,x+17,y,'#ffde91');line(ctx,x,y-17,x,y+17,'#ffde91')}}
 function fire(p,x,y){if(ended||busy||turn!==p)return;busy=true;controls();const token=serial;ui.play('piece');setTimeout(()=>{if(token!==serial)return;busy=false;markers.push({p,x,y});const value=dartScore(x-cx,y-cy,r),res=dartApply(remaining[p],value);throws++;if(res.bust){remaining[p]=turnStart;ui.play('miss');ui.info('Fazla puan! Tur başındaki puana dönüldü.');nextTurn();return}remaining[p]=res.score;ui.play(value?'hit':'miss');stats();if(res.score===0){ended=true;stop?.();draw();finish(ui,p===0?'win':'loss','301 puanlık maçı '+(p===0?'sen':'rakip')+' bitirdi.',start);return}ui.info((p===0?'Sen':'Rakip')+' · '+value+' puan');if(throws===3){const t=serial;setTimeout(()=>{if(t===serial)nextTurn()},600)}else if(turn===1){setTimeout(()=>{if(token===serial)bot()},550)}else controls()},280)}
 function nextTurn(){turn=1-turn;throws=0;turnStart=remaining[turn];markers=[];stats();controls();ui.info(turn?'Rakip nişan alıyor…':'Sıra sende.');if(turn){const token=serial;setTimeout(()=>{if(token===serial)bot()},550)}}
 function bot(){if(ended||turn!==1||busy)return;const rem=remaining[1];let target=rem<=20?rem:rem<=60&&rem%3===0?rem/3:rem<=40&&rem%2===0?rem/2:20,m=dartOrder.indexOf(target)*Math.PI/10-Math.PI/2;const radial=rem<=20?r*.36:rem<=40&&rem%2===0&&rem%3!==0?r*.96:rem<=60&&rem%3!==0?r*.36:r*.565,spread=rem<=20?9:20;fire(1,cx+Math.cos(m)*radial+(Math.random()-.5)*spread,cy+Math.sin(m)*radial+(Math.random()-.5)*spread)}
 c.addEventListener('pointerdown',e=>{if(turn===0&&!busy){const p=point(e);aim=p}});c.addEventListener('pointermove',e=>{if(e.buttons&&turn===0&&!busy)aim=point(e)});ui.restart(start);start()
}
// PENALTI · alternating shoot and save, five rounds followed by sudden death.
function penalty(){const ui=initUI('penalti'),{c,ctx,point}=canvasFor(ui,700,460);let scores,attempts,turn,target,busy,ended,power,shot,anim,stop,gesture;const goal={l:132,r:568,t:74,b:260};
 function start(){stop?.();scores=[0,0];attempts=[0,0];turn=0;target={x:350,y:165};power=80;busy=ended=false;shot=null;anim=0;ui.stage.replaceChildren(c);stats();controls();ui.info('Topu kaleye doğru sürükleyip bırak. Kalede hedefi de sürükleyebilirsin.');draw();stop=loop(update,draw)}
 function stats(){ui.setStats([['Sen',scores[0]],['Rakip',scores[1]],['Tur',Math.min(5,Math.max(attempts[0],attempts[1])+1)],['Atış',attempts[0]+' / '+attempts[1]]])}
 function controls(){const shoot=button(turn===0?'Şut çek':'Kurtar',kick,'ng-primary');shoot.disabled=busy||ended;ui.setControls(...(turn===0?[slider('Şut gücü',35,100,power,v=>power=v)]:[]),...[-1,0,1].map((v,i)=>button(['Sol','Orta','Sağ'][i],()=>{if(!busy){target={x:350+v*150,y:155}}})),shoot)}
 function keeper(x,y){ellipse(ctx,x,y+44,32,8,'#0005');rr(ctx,x-16,y-12,32,45,9,'#d7a84f','#f6d39a');circle(ctx,x,y-24,13,'#d6a77d');line(ctx,x-14,y-4,x-35,y+11,'#eec46e',9);line(ctx,x+14,y-4,x+35,y+11,'#eec46e',9);circle(ctx,x-36,y+11,7,'#f8edd8');circle(ctx,x+36,y+11,7,'#f8edd8');line(ctx,x-7,y+28,x-18,y+43,'#263b4c',9);line(ctx,x+7,y+28,x+18,y+43,'#263b4c',9)}
 function draw(){field(ctx,700,460,'#213951','#193832');ctx.fillStyle='#354756';ctx.fillRect(0,0,700,78);for(let i=0;i<90;i++){const x=(i*79)%700,y=12+(i*37)%58;circle(ctx,x,y,2.5,['#c4d6d8','#b58b65','#8397a4'][i%3])}ctx.fillStyle='#2f7950';ctx.fillRect(0,78,700,382);for(let i=0;i<6;i++){ctx.fillStyle=i%2?'#ffffff08':'#00000005';ctx.fillRect(i*117,78,117,382)}ctx.fillStyle='#1c3a3d';ctx.fillRect(goal.l,goal.t,goal.r-goal.l,goal.b-goal.t);for(let x=goal.l;x<=goal.r;x+=24)line(ctx,x,goal.t,x,goal.b,'#d5e7d54d');for(let y=goal.t;y<=goal.b;y+=22)line(ctx,goal.l,y,goal.r,y,'#d5e7d54d');line(ctx,goal.l,goal.b,goal.l,goal.t,'#eee8d5',8);line(ctx,goal.l,goal.t,goal.r,goal.t,'#eee8d5',8);line(ctx,goal.r,goal.t,goal.r,goal.b,'#eee8d5',8);line(ctx,80,290,620,290,'#d9e8cb88',3);line(ctx,80,290,80,405,'#d9e8cb88',3);line(ctx,620,290,620,405,'#d9e8cb88',3);line(ctx,80,405,620,405,'#d9e8cb88',3);const f=shot?clamp(anim/.9,0,1):0;const kx=shot?350+(shot.keep-350)*Math.min(1,f*1.8):turn===1?target.x:350;keeper(kx,205);let bx=350,by=407,rad=16;if(shot){bx=350+(shot.x-350)*f;by=407+(shot.y-407)*f-Math.sin(f*Math.PI)*42;rad=16-7*f}ellipse(ctx,bx,by+11,rad,5,'#0005');sphere(ctx,bx,by,rad,'#fffbeb','#9fabb6');circle(ctx,bx,by,rad*.34,'#263440');if(!busy){if(turn===0){ctx.setLineDash([6,7]);line(ctx,350,407,target.x,target.y,'#fff3b8b0',2);ctx.setLineDash([])}circle(ctx,target.x,target.y,20,null,turn===0?'#fff0a8':'#a8e5ff',3);text(ctx,turn===0?'✚':'✦',target.x,target.y,23,'#fff')}if(shot&&anim>.9)text(ctx,shot.goal?'GOL!':shot.saved?'KURTARIŞ!':'AUT!',350,38,28,shot.goal?'#d9f5b5':'#ffe5b4')}
 function kick(){if(busy||ended)return;busy=true;anim=0;if(turn===0){const spread=(100-power)*.12+Math.max(0,power-84)*2;const x=target.x+(Math.random()-.5)*spread,y=target.y+(Math.random()-.5)*spread;const keep=pick([200,350,500]);const saved=Math.abs(x-keep)<64&&Math.abs(y-178)<68;shot={x,y,keep,saved,goal:x>goal.l+10&&x<goal.r-10&&y>goal.t+9&&y<goal.b-9&&!saved}}else{const x=pick([190,350,510])+(Math.random()-.5)*60,y=115+Math.random()*104,keep=target.x,saved=Math.abs(x-keep)<83;shot={x,y,keep,saved,goal:!saved}}ui.play('piece');controls()}
 function update(dt){if(!busy||ended)return;const before=anim;anim+=dt;if(before<.9&&anim>=.9)ui.play(shot.goal?'match':shot.saved?'hit':'miss');if(anim>1.55){attempts[turn]++;if(shot.goal)scores[turn]++;busy=false;shot=null;const remaining0=Math.max(0,5-attempts[0]),remaining1=Math.max(0,5-attempts[1]);if((attempts[0]<=5&&attempts[1]<=5&&(scores[0]>scores[1]+remaining1||scores[1]>scores[0]+remaining0))||(attempts[0]>=5&&attempts[0]===attempts[1]&&scores[0]!==scores[1])){ended=true;stop?.();stats();finish(ui,scores[0]>scores[1]?'win':'loss',scores[0]+' – '+scores[1]+' penaltı sonucu',start);return}turn=1-turn;target={x:350,y:165};stats();controls();ui.info(turn===0?'Şut sırası sende.':'Kaleci sensin. Bir köşe seç ve kurtar.')}} 
 function aimAt(e){if(busy||ended)return;const p=point(e);target={x:clamp(p.x,goal.l+18,goal.r-18),y:clamp(p.y,goal.t+15,goal.b-15)}}
 pointerSurface(c,{start(e){if(busy||ended)return false;const p=point(e);gesture={ball:turn===0&&p.y>320,x:p.x,y:p.y};if(!gesture.ball)aimAt(e);return true},move:aimAt,end(e){if(!gesture)return;const q=point(e),g=gesture;gesture=null;if(!g.ball||g.y-q.y>20)aimAt(e);if(g.ball&&g.y-q.y>45){power=clamp(55+(g.y-q.y)*.12,55,95);kick()}},cancel(){gesture=null}});ui.restart(start);start()
}
// MASA TENİSİ · top-down table rally with paddle velocity, computer and 7 points.
function pingpong(){const ui=initUI('masa-tenisi'),{c,ctx,point}=canvasFor(ui,620,480);let ball,human,desired,bot,score,active,waiting,paused,ended,stop,dir,difficulty='normal';const W=620,H=480;
 function serve(){ball={x:310,y:240,vx:(Math.random()-.5)*180,vy:dir*240,r:7};waiting=true}
 function start(){stop?.();human=desired=bot=310;score=[0,0];active=paused=ended=false;dir=1;serve();ui.stage.replaceChildren(c);stats();controls();ui.info('Başlat ve raketi sağa sola sürükle. İlk 7 sayı kazanır.');draw();stop=loop(update,draw)}
 function stats(){ui.setStats([['Sen',score[0]],['Rakip',score[1]],['Hedef',7]])}
 function controls(){const b=button(waiting?'Servis':paused?'Devam':'Duraklat',()=>{if(waiting){waiting=false;active=true;paused=false;ui.play('piece')}else paused=!paused;c.focus({preventScroll:true});controls()},'ng-primary');ui.setControls(b,button('←',()=>desired-=65),button('→',()=>desired+=65),ui.select('Rakip',[['easy','Kolay'],['normal','Normal'],['hard','Zor']],v=>{difficulty=v},difficulty))}
 function paddle(x,y,color){ellipse(ctx,x,y+6,51,11,'#0006');rr(ctx,x-49,y-6,98,13,6,color,'#e9caa6');rr(ctx,x-33,y-4,66,3,2,'#ffffff44')}
 function draw(){field(ctx,620,480,'#1e3349','#12242e');rr(ctx,15,10,590,460,16,'#172c3a','#486a79');rr(ctx,37,23,546,434,11,gradient(ctx,37,23,546,434,'#3c91a7','#286b8b'),'#d7e9e8');line(ctx,310,23,310,457,'#eaf2ed70');line(ctx,37,240,583,240,'#e9f1e7',3);for(let x=37;x<583;x+=11)line(ctx,x,232,x,248,'#e9f1e75a');line(ctx,37,233,583,233,'#203c4c',3);line(ctx,37,247,583,247,'#203c4c',3);paddle(bot,40,'#d46970');paddle(human,440,'#e7b36f');ellipse(ctx,ball.x,ball.y+7,9,4,'#0004');sphere(ctx,ball.x,ball.y,ball.r,'#ffffff','#e8bf70');if(waiting||paused){rr(ctx,170,174,280,54,11,'#17384aeb');text(ctx,paused?'DURAKLATILDI':'SERVİS BEKLENİYOR',310,201,22,'#fff')}}
 function update(dt){if(ended||paused)return;desired=clamp(desired,90,530);const old=human;human+=(desired-human)*Math.min(1,dt*22);if(waiting)return;const botSpeed=difficulty==='easy'?160:difficulty==='hard'?355:246;const target=ball.vy<0?ball.x:310;bot=clamp(bot+clamp(target-bot,-botSpeed*dt,botSpeed*dt),90,530);for(let sub=0;sub<2;sub++){const d=dt/2,oldY=ball.y;ball.x+=ball.vx*d;ball.y+=ball.vy*d;if(ball.x<43||ball.x>577){ball.x=clamp(ball.x,43,577);ball.vx*=-1;ui.play('tile')}if(ball.vy>0&&oldY<431&&ball.y>=431&&Math.abs(ball.x-human)<55){const a=clamp((ball.x-human)/50,-1,1);ball.y=431;ball.vy=-Math.min(490,Math.abs(ball.vy)+18);ball.vx=clamp(a*255+(human-old)*18,-360,360);ui.play('hit')}else if(ball.vy<0&&oldY>49&&ball.y<=49&&Math.abs(ball.x-bot)<55){ball.vy=Math.min(490,Math.abs(ball.vy)+16);ball.y=49;ball.vx=clamp((ball.x-bot)*5+(Math.random()-.5)*90,-340,340);ui.play('hit')}if(ball.y<18){pointWon(0);return}if(ball.y>465){pointWon(1);return}}}
 function pointWon(i){score[i]++;stats();ui.play(i===0?'match':'miss');if(score[i]===7){ended=true;stop?.();finish(ui,i===0?'win':'loss',score.join(' – ')+' maç sonucu',start);return}dir=i===0?-1:1;serve();controls();ui.info((i===0?'Sayı senin.':'Rakip sayı aldı.')+' Yeni servis.')}
 c.addEventListener('pointermove',e=>{desired=point(e).x});c.addEventListener('pointerdown',e=>{desired=point(e).x});keyHandler(c,k=>{if(k==='ArrowLeft'||k==='ArrowRight'){desired+=(k==='ArrowLeft'?-1:1)*60;return true}});ui.restart(start);start()
}
// BASKET · genuine ballistic flight, solid rim/board contact and rolling bounce.
export const BASKET={w:530,h:650,r:16,gravity:790,floor:602,rim:{x:400,y:245,width:83},rimR:4.5,board:{x:458,t:145,b:251}};
export function basketCross(old,next,rim={x:555,y:200,width:72},clearance=12){if(next.vy<=0||old.y>rim.y||next.y<rim.y)return false;const t=(rim.y-old.y)/(next.y-old.y||1),x=old.x+(next.x-old.x)*t;return Math.abs(x-rim.x)<rim.width/2-clearance}
function basketBounce(ball,x,y,r,restitution,event,kind){const dx=ball.x-x,dy=ball.y-y,d=Math.hypot(dx,dy),min=BASKET.r+r;if(d>=min)return false;const nx=d?dx/d:-1,ny=d?dy/d:0;
 ball.x=x+nx*(min+.06);ball.y=y+ny*(min+.06);const normal=ball.vx*nx+ball.vy*ny;if(normal>=0)return false;const tx=-ny,ty=nx,tangent=ball.vx*tx+ball.vy*ty;ball.vx-=normal*(1+restitution)*nx+tangent*.075*tx;ball.vy-=normal*(1+restitution)*ny+tangent*.075*ty;ball.omega=(ball.omega||0)*.8+tangent*.035;event(kind,Math.abs(normal));return true
}
export function basketPhysics(ball,dt,event=()=>{}){const f=BASKET,N=Math.max(1,Math.ceil(dt*240)),h=dt/N;for(let i=0;i<N;i++){const old={x:ball.x,y:ball.y};ball.age=(ball.age||0)+h;ball.rotation=(ball.rotation||0)+(ball.omega||0)*h;
 if(!ball.grounded){ball.vy+=f.gravity*h;ball.x+=ball.vx*h;ball.y+=ball.vy*h}else{ball.vx*=Math.exp(-2.9*h);ball.x+=ball.vx*h;ball.rotation+=ball.vx*h/f.r}
 if(ball.x<f.r){ball.x=f.r;if(ball.vx<0){ball.vx*=-.58;event('wall',Math.abs(ball.vx))}}else if(ball.x>f.w-f.r){ball.x=f.w-f.r;if(ball.vx>0){ball.vx*=-.58;event('wall',Math.abs(ball.vx))}}
 for(const x of [f.rim.x-f.rim.width/2,f.rim.x+f.rim.width/2])basketBounce(ball,x,f.rim.y,f.rimR,.73,event,'rim');
 basketBounce(ball,f.board.x,clamp(ball.y,f.board.t,f.board.b),3.5,.74,event,'board');
 if(!ball.made&&basketCross(old,ball,f.rim,f.r+f.rimR)){ball.made=true;event('score');}
 if(ball.y>f.floor-f.r){ball.y=f.floor-f.r;if(ball.vy>0){const v=ball.vy;ball.floorHits=(ball.floorHits||0)+1;ball.floorAge=0;ball.vy=v>75?-v*.58:0;ball.vx*=.83;ball.omega=ball.vx/f.r;if(v>65)event('floor',v);if(!ball.vy)ball.grounded=true}}
 if(ball.floorHits)ball.floorAge=(ball.floorAge||0)+h;
 }}
export function basketRelease(s){const travel=s.forward,dx=s.dx,angle=clamp(Math.atan2(travel,Math.max(7,dx))*180/Math.PI,26,86),distance=Math.hypot(dx,travel),speed=clamp(315+distance*2.04+clamp(s.velocity,0,900)*.037,380,1060);
 return{fire:s.direction===1&&travel>=24&&dx>=-12,angle,power:clamp((speed-300)/7.6,12,100),speed,travel}
}
export function basketVelocity(angle,power){const a=angle*Math.PI/180,speed=300+power*7.6;return{vx:Math.cos(a)*speed,vy:-Math.sin(a)*speed,omega:-speed/BASKET.r*.12}}
export function basketballPreview(ball,velocity){const b={x:ball.x,y:ball.y,...velocity,age:0,made:false,grounded:false,floorHits:0},points=[];let contact=false;for(let i=0;i<900;i++){basketPhysics(b,1/240,k=>{if(k==='rim'||k==='board')contact=true});if(i%13===0)points.push({x:b.x,y:b.y,contact});if(b.made||b.floorHits||b.age>3)break}return{points,made:b.made,contact}}
function basket(){const ui=initUI('basket-atisi'),{c,ctx,point}=canvasFor(ui,BASKET.w,BASKET.h),f=BASKET,goal=5;let ball,score,shots,angle,power,busy,ended,stop,result,trail,gesture,guide,net=0,boardShake=0,clock=0,lastHit=0,scoredAge=0,trailAge=0;
 function resetBall(){const positions=[112,162,88,202,130,180,102,214,140,173];ball={x:positions[shots%positions.length],y:542,vx:0,vy:0,rotation:0,omega:0,made:false,age:0,floorHits:0};angle=69;power=63;gesture=null;guide=null}
 function start(){stop?.();score=shots=0;busy=ended=false;result='';trail=[];net=boardShake=0;resetBall();ui.stage.replaceChildren(c);stats();controls();ui.info('Topu tutup hareket ettir. Yukarı ve potaya doğru iterek bırak.');draw();stop=loop(update,draw)}
 function stats(){ui.setStats([['Basket',score+'/'+goal],['Atış',shots+'/10'],['Rekor',record('basket',score)]])}
 function controls(){const b=button('Atış yap',shoot,'ng-primary');b.disabled=busy||ended;const a=slider('Açı',26,86,Math.round(angle),v=>{angle=v;guide=null}),p=slider('Güç',12,100,Math.round(power),v=>{power=v;guide=null});ui.setControls(a,p,b)}
 function drawHoop(front=false){const {x,y,width}=f.rim,rx=width/2,shake=Math.sin(clock*.045)*boardShake*2;
  if(!front){rr(ctx,f.board.x-5+shake,f.board.t-6,15,116,4,gradient(ctx,450,145,16,110,'#bddeef','#52748b'),'#e3eff5');rr(ctx,f.board.x+6,f.board.t+14,49,10,4,'#7294a7');rr(ctx,f.board.x+7,222,52,9,4,'#536d83');
   ctx.fillStyle='#d6f2fa26';ctx.fillRect(f.board.x-14+shake,f.board.t+5,9,97);line(ctx,f.board.x-17+shake,f.board.t+5,f.board.x-17+shake,f.board.b+4,'#d8f5ff9a',2);line(ctx,f.board.x-17+shake,198,f.board.x-4+shake,198,'#e6f3f7',2);
   const sway=Math.sin(clock*.025)*net*9;for(let i=0;i<10;i++){const k=i/9,a=x-rx+k*width,b=x-23+k*46+sway;line(ctx,a,y+2,b,y+59,'#e8f1ec9f',1.3);if(i<9)line(ctx,a,y+2,x-23+(k+1/9)*46+sway,y+59,'#e8f1ec75',1)}
   for(let i=1;i<5;i++){const k=i/5;ctx.beginPath();ctx.ellipse(x+sway*k,y+k*59,rx*(1-k)+23*k,5,0,0,Math.PI);ctx.strokeStyle='#dbe8eeb0';ctx.lineWidth=1.1;ctx.stroke()}
   ctx.beginPath();ctx.ellipse(x,y,rx,7,0,Math.PI,Math.PI*2);ctx.lineWidth=5;ctx.strokeStyle='#be552f';ctx.stroke();ctx.lineWidth=1;
  }else{ctx.beginPath();ctx.ellipse(x,y,rx,7,0,0,Math.PI);ctx.lineWidth=5.5;ctx.strokeStyle='#f58a45';ctx.stroke();ctx.lineWidth=1;for(const side of [-1,1])circle(ctx,x+rx*side,y,f.rimR,'#d86839','#ffb575')}
 }
 function renderBall(){const r=f.r,x=ball.x,y=ball.y,h=Math.max(0,f.floor-y-r),shadowAlpha=clamp(1-h/650,.18,.9);ellipse(ctx,x,f.floor+4,20+Math.min(18,h/15),5+Math.min(4,h/100),'#091320'+Math.round(shadowAlpha*110).toString(16).padStart(2,'0'));
  sphere(ctx,x,y,r,'#ffcb7e','#a54324');ctx.save();ctx.translate(x,y);ctx.rotate(ball.rotation||0);ctx.beginPath();ctx.arc(0,0,r-.6,0,Math.PI*2);ctx.clip();for(let i=0;i<100;i++){const a=i*2.399,b=Math.sqrt((i+.5)/100)*r*.95;circle(ctx,Math.cos(a)*b,Math.sin(a)*b,.43,'#6e321e56')}
  ctx.strokeStyle='#5a2b1e';ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(-r,0);ctx.lineTo(r,0);ctx.stroke();ctx.beginPath();ctx.moveTo(0,-r);ctx.bezierCurveTo(-10,-r*.5,-10,r*.5,0,r);ctx.stroke();ctx.beginPath();ctx.moveTo(0,-r);ctx.bezierCurveTo(10,-r*.5,10,r*.5,0,r);ctx.stroke();ctx.restore();circle(ctx,x-r*.33,y-r*.4,r*.14,'#ffffff61')
 }
 function draw(t=clock){clock=t||clock;field(ctx,f.w,f.h,'#203653','#0c172a');const wall=gradient(ctx,0,0,0,440,'#304965','#1a2b40');ctx.fillStyle=wall;ctx.fillRect(0,62,f.w,354);for(let i=0;i<6;i++){const x=16+i*85;rr(ctx,x,78,69,47,5,'#12243b','#6a8ba1');rr(ctx,x+4,82,61,15,3,'#c7e7fc38');line(ctx,x+34,83,x+34,121,'#9bc4db6e',1)}
  for(let i=0;i<3;i++){ctx.fillStyle=i%2?'#25394c':'#30495c';ctx.fillRect(0,354+i*20,f.w,18);for(let x=7;x<f.w;x+=39)rr(ctx,x,357+i*20,30,9,2,'#8da5b526')}
  ctx.fillStyle=gradient(ctx,0,420,0,230,'#ccac82','#95633d');ctx.fillRect(0,420,f.w,230);
  for(let i=0;i<15;i++){line(ctx,265+(i-7)*25,420,265+(i-7)*51,650,'#785a3e69',1.4)}
  for(let y=441;y<650;y+=26)line(ctx,0,y,f.w,y,'#b78d6080',1);
  line(ctx,0,422,f.w,422,'#eee4ce',3);line(ctx,300,602,530,602,'#f5e7cf',3);line(ctx,300,602,300,465,'#f5e7cf',3);line(ctx,300,465,530,465,'#f5e7cf',3);
  ctx.beginPath();ctx.ellipse(397,602,165,68,0,Math.PI,Math.PI*2);ctx.strokeStyle='#fff0d1bf';ctx.lineWidth=3;ctx.stroke();ctx.lineWidth=1;
  drawHoop(false);
  if(!busy&&!ended){const key=[ball.x,ball.y,angle,power].join(':');if(!guide||guide.key!==key)guide={...basketballPreview(ball,basketVelocity(angle,power)),key};
   const col=guide.made?'#a7f0bb':'#ffe4b5';for(let i=0;i<guide.points.length;i++){const p=guide.points[i];circle(ctx,p.x,p.y,2.5+i%3*.35,col+(p.contact?'75':'b8'))}
   if(guide.made){circle(ctx,f.rim.x,f.rim.y,50,null,'#95f0af80',2);text(ctx,'HEDEFTE',f.rim.x,f.rim.y-25,12,'#c8fdd7')}
  }
  for(let i=0;i<trail.length;i++){const p=trail[i];circle(ctx,p.x,p.y,3+i*.28,'#f3b57d'+Math.round(48*(i+1)/trail.length).toString(16).padStart(2,'0'))}
  renderBall();drawHoop(true);
  if(!busy&&!ended){rr(ctx,18,615,155,12,6,'#182b40c9');rr(ctx,20,617,151*power/100,8,4,gradient(ctx,20,617,151,0,'#e7a55e','#ffe7ae'));text(ctx,'GÜÇ '+Math.round(power)+'%',95,604,12,'#f8e8d1');if(gesture?.mode==='throw'){const r=basketRelease(gesture.stroke);text(ctx,r.fire?'BIRAK • ATIŞ':'TOPU TAŞI',325,625,16,'#fff3d0')}}
  if(result){rr(ctx,155,18,220,37,11,'#132638df',result==='BASKET!'?'#a4edaa':'#d4a171');text(ctx,result,265,36,23,result==='BASKET!'?'#b0ffc0':'#ffe2ba')}
 }
 function shoot(){if(busy||ended)return;busy=true;result='';trail=[];guide=null;scoredAge=0;trailAge=0;Object.assign(ball,basketVelocity(angle,power),{age:0,made:false,floorHits:0,floorAge:0,grounded:false});ui.play('piece');ui.info('Top havada…');controls()}
 function endShot(){shots++;busy=false;const made=ball.made;if(!made){result='KAÇTI';ui.play('miss');ui.info('Atış kaçtı. Açıyı ve atış gücünü yeniden ayarla.')}else ui.info('Basket! Sonraki topa geç.');stats();if(shots>=10||score>=goal||score+10-shots<goal){ended=true;stop?.();draw();finish(ui,score>=goal?'win':'loss',score+' basket · '+shots+' atış',start);return}resetBall();trail=[];controls();if(made)result='BASKET!'}
 function update(dt,t){clock=t;net=Math.max(0,net-dt*1.75);boardShake=Math.max(0,boardShake-dt*4);if(!busy||ended)return;
  basketPhysics(ball,dt,(kind,speed)=>{if(kind==='score'){score++;result='BASKET!';net=1;ui.play('match');ui.info('BASKET!');stats()}else if(kind==='rim'||kind==='board'||kind==='floor'){if(kind==='rim')net=Math.max(net,.35);if(kind==='board')boardShake=1;if(speed>35&&t-lastHit>85){lastHit=t;ui.play('hit')}}});
  if(ball.made)scoredAge+=dt;trailAge+=dt;if(trailAge>.047){trailAge=0;trail.push({x:ball.x,y:ball.y});if(trail.length>7)trail.shift()}
  if(ball.age>6.5||(ball.floorHits>=2&&ball.floorAge>.18)||(ball.grounded&&ball.floorAge>.20)||(ball.made&&scoredAge>.95&&ball.floorHits))endShot()
 }
 const velocityTo=p=>{const dx=p.x-ball.x,dy=ball.y-p.y;angle=clamp(Math.atan2(Math.max(12,dy),Math.max(7,dx))*180/Math.PI,26,86);power=clamp((Math.hypot(dx,dy)*2.1+170-300)/7.6,12,100);guide=null};
 function move(e){if(!gesture||busy||ended)return;const p=point(e);if(gesture.mode==='aim'){velocityTo(p);return}
  strokeMove(gesture.stroke,p,e.timeStamp??performance.now());const nx=clamp(p.x+gesture.ox,29,321),ny=clamp(p.y+gesture.oy,310,f.floor-f.r-7);ball.rotation+=(nx-ball.x+ball.y-ny)*.025;ball.x=nx;ball.y=ny;const r=basketRelease(gesture.stroke);if(gesture.stroke.direction===1&&r.travel>6){angle=r.angle;power=r.power}guide=null
 }
 pointerSurface(c,{start(e){if(busy||ended)return false;const p=point(e),near=Math.hypot(p.x-ball.x,p.y-ball.y)<62,mode=near||p.y>335&&p.x<350?'throw':'aim';gesture={mode,stroke:strokeStart(p,e.timeStamp??performance.now()),ox:near?ball.x-p.x:0,oy:near?ball.y-p.y:0,saved:{...ball},savedAngle:angle,savedPower:power};if(mode==='throw'){move(e);result=''}else velocityTo(p);return true},move,end(e){if(!gesture)return;move(e);const g=gesture,r=basketRelease(g.stroke);gesture=null;if(g.mode==='throw'&&r.fire){angle=r.angle;power=r.power;shoot()}else controls()},cancel(){if(gesture){ball=gesture.saved;angle=gesture.savedAngle;power=gesture.savedPower;guide=null}gesture=null;controls()}});
 ui.restart(start);start()
}
if(typeof document!=='undefined'){const games={'bowling':bowling,'dart':darts,'penalti':penalty,'masa-tenisi':pingpong,'basket-atisi':basket};games[document.body.dataset.game]?.()}
