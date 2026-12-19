import {initUI,make,button,clamp,finish,record,pointerSurface} from './common.mjs?v=touch3';
import {BowlingRenderer,BowlingSoftwareRenderer} from './bowling3d-render.mjs?v=2';
import {bowlingScore,bowlingProgress,bowlingRack,bowlingPhysics,strokeStart,strokeMove,bowlStroke,BOWL} from './bowling3d-physics.mjs?v=1';
const W=530,H=650,TARGET=100;
export function frameCards(rolls){let i=0;return Array.from({length:10},(_,f)=>{const a=rolls[i];if(a===undefined)return '';if(f===9){const r=rolls.slice(i,i+3);return r.map((v,j)=>v===10?'X':j>0&&r[j-1]!==10&&r[j-1]+v===10&&!(j===2&&r[0]!==10)?'/':v===0?'–':String(v)).join(' ')}if(a===10){i++;return 'X'}const b=rolls[i+1];i+=2;return (a===0?'–':a)+' '+(b===undefined?'':a+b===10?'/':b===0?'–':b)})}
export const newBall=()=>({x:0,y:25,vx:0,vy:0,gutter:false,past:false,rotation:0,spin:0});
export function advanceRoll(ball,pins,dt,roll){const was=pins.filter(p=>p.alive).length;bowlingPhysics(ball,pins,dt);roll.time+=dt;roll.hits=roll.before-pins.filter(p=>p.alive).length;if(pins.filter(p=>p.alive).length<was)roll.lastImpact=roll.time;
 const resting=pins.every(p=>Math.hypot(p.vx,p.vy)<10&&(p.alive||p.tilt>.99));
 if((ball.past||ball.y>700||Math.hypot(ball.vx,ball.vy)<12)&&resting)roll.settle+=dt;else roll.settle=0;
 return (roll.time>1.6&&roll.settle>.35&&roll.time-roll.lastImpact>.65)||roll.time>6.5}
export function launchBall(ball,power,aim,spin=0){const speed=245+power*3.25;Object.assign(ball,{vx:aim*speed*.23,vy:speed,spin,gutter:false,past:false})}
function slider(labelText,min,max,value,callback){const root=make('label','b3-slider'),name=make('span','',labelText),valueEl=make('output','',String(value)),input=make('input');input.type='range';input.min=min;input.max=max;input.value=value;input.setAttribute('aria-label',labelText);root.append(name,valueEl,input);input.oninput=()=>{valueEl.textContent=input.value;callback(+input.value)};return {root,input,valueEl}}
function game(){
 const ui=initUI('bowling');let canvas=make('canvas','b3-canvas');const shell=make('div','b3-shell'),hud=make('div','b3-hud'),badge=make('div','b3-badge','3D BOWLING'),pinsHud=make('div','b3-pins'),result=make('div','b3-result'),hint=make('div','b3-hint'),powerHud=make('div','b3-power'),powerBar=make('div','b3-power-bar'),powerValue=make('strong','','65%');
 canvas.setAttribute('aria-label','3 boyutlu bowling kulvarı. Topu tut, geri çek, ileri it ve bırak.');canvas.tabIndex=0;
 hud.append(badge,pinsHud);powerHud.append(make('span','','Güç'),powerBar,powerValue);shell.append(canvas,hud,result,hint,powerHud);ui.stage.replaceChildren(shell);ui.stage.classList.add('b3-stage');
 let renderer;try{renderer=new BowlingRenderer(canvas)}catch(error){
  // Preserve the exact 3D scene with a software renderer when the browser has no GPU context.
  const fallback=make('canvas','b3-canvas');fallback.setAttribute('aria-label',canvas.getAttribute('aria-label'));fallback.tabIndex=0;canvas.replaceWith(fallback);canvas=fallback;
  try{renderer=new BowlingSoftwareRenderer(canvas)}catch{ui.info('3D görüntüleme açılamadı. Lütfen sayfayı yenile.');return}
 }
 let lastDraw=0;let ball,pins,rolls,aim,power,spin,rolling,ended,gesture,roll,follow=true,lastTime=0,frameId=0,lastResult='',resultUntil=0,lastHits=0,renderKey='',aimControl,powerControl,throwControl,cameraControl;
 const scoreSheet=make('div','b3-sheet');ui.stats.after(scoreSheet);
 const statusText='Topu tut, geri çek, ileri it ve bırak.';
 const state=()=>({ball,pins,rolling,aim,spin,power,follow});
 function pinHUD(){pinsHud.replaceChildren(...Array.from({length:10},(_,i)=>{const n=make('i','');const p=pins.find(p=>p.id===i);if(p?.alive)n.className='up';return n}));pinsHud.setAttribute('aria-label',pins.filter(p=>p.alive).length+' labut ayakta')}
 const rack=()=>bowlingRack().map((p,i)=>({...p,id:i}));
 function stats(){const p=bowlingProgress(rolls),confirmed=bowlingScore(rolls),minimum=bowlingScore([...rolls,0,0]);ui.setStats([['Tur',p.frame+'/10'],['Atış',p.ball||3],['Puan',minimum>confirmed?minimum+'+':confirmed],['Hedef',TARGET]]);
  scoreSheet.replaceChildren(...frameCards(rolls).map((v,i)=>{const c=make('div','b3-frame'+(i===p.frame-1&&!p.done?' current':''));c.append(make('span','',String(i+1)),make('strong','',v||'·'));return c}));pinHUD()
 }
 function controls(){aimControl=slider('Yön',-100,100,Math.round(-aim*100),v=>{aim=-v/100;spin=0});powerControl=slider('Güç',25,100,Math.round(power),v=>power=v);throwControl=button('Topu yuvarla',throwBall,'ng-primary');cameraControl=button(follow?'Kamera: Takip':'Kamera: Sabit',()=>{follow=!follow;cameraControl.textContent=follow?'Kamera: Takip':'Kamera: Sabit'},'b3-cam');
  for(const n of [aimControl.input,powerControl.input,throwControl])n.disabled=rolling||ended;ui.setControls(aimControl.root,powerControl.root,throwControl,cameraControl)
 }
 function syncControls(){if(!aimControl)return;aimControl.input.value=Math.round(-aim*100);aimControl.valueEl.textContent=aimControl.input.value;powerControl.input.value=Math.round(power);powerControl.valueEl.textContent=powerControl.input.value}
 function frame(t){const dt=lastTime?Math.min(.05,Math.max(0,(t-lastTime)/1000)):0;lastTime=t;
  if(rolling&&!ended){if(advanceRoll(ball,pins,dt,roll)){finishRoll()}else if(roll.hits>lastHits){lastHits=roll.hits;pinHUD();ui.play('hit');if(lastHits===10){lastResult='STRIKE!';resultUntil=performance.now()+2200;result.classList.add('success')}else{lastResult=lastHits+' LABUT';resultUntil=performance.now()+850}}}
  const r=canvas.getBoundingClientRect(),key=[r.width,r.height,ball.x,ball.y,ball.rotation,aim,spin,power,follow,rolling,pins.length,rolls.length].join('|');if((rolling||key!==renderKey)&&(!(renderer instanceof BowlingSoftwareRenderer)||t-lastDraw>=30||!lastDraw)){renderer.render(state(),lastDraw?Math.min(.1,(t-lastDraw)/1000):dt);renderKey=key;lastDraw=t}powerBar.style.setProperty('--power',Math.round(power)+'%');powerValue.textContent=Math.round(power)+'%';powerHud.hidden=rolling||ended;
  hint.textContent=rolling?'':gesture?.mode==='roll'?(bowlStroke(gesture.stroke).fire?'BIRAK → YUVARLA':gesture.stroke.direction<0?'Şimdi ileri it':'Topu ileri it'):ended?'':'Geri çek → ileri it → bırak';
  result.textContent=performance.now()<resultUntil?lastResult:'';result.classList.toggle('visible',!!result.textContent);frameId=requestAnimationFrame(frame)
 }
 function reset(){cancelAnimationFrame(frameId);ball=newBall();pins=rack();rolls=[];aim=spin=0;power=65;rolling=ended=false;gesture=null;roll=null;lastTime=0;lastDraw=0;lastResult='';resultUntil=0;renderKey='';renderer.resetCamera();ui.stage.replaceChildren(shell);stats();controls();ui.info(statusText);renderer.render(state());frameId=requestAnimationFrame(frame)}
 function throwBall(){if(rolling||ended)return;gesture=null;roll={time:0,before:pins.filter(p=>p.alive).length,hits:0,lastImpact:0,settle:0};lastHits=0;rolling=true;lastResult='';resultUntil=0;result.classList.remove('success');launchBall(ball,power,aim,spin);controls();ui.play('piece');ui.info('Top yuvarlanıyor…')}
 function finishRoll(){const hits=roll.hits,before=bowlingProgress(rolls);rolls.push(hits);const p=bowlingProgress(rolls);rolling=false;const strike=hits===10,spare=!strike&&before.ball>1&&hits===before.remaining;lastResult=strike?'STRIKE!':spare?'SPARE!':hits===0?'ISKA':hits+' LABUT';result.classList.toggle('success',strike||spare);resultUntil=performance.now()+1900;ui.play(strike||spare?'win':hits?'hit':'miss');
  if(p.done){ended=true;stats();controls();const score=bowlingScore(rolls);record('bowling',score);finish(ui,score>=TARGET?'win':'loss',score+' puan · Hedef '+TARGET,reset);return}
  pins=p.remaining===10?rack():pins.filter(p=>p.alive).map(p=>({...p,vx:0,vy:0}));ball=newBall();aim=spin=0;stats();controls();ui.info(strike?'STRIKE! 10 labut devirdin.':spare?'SPARE! Sonraki atış bonus getirir.':hits+' labut devirdin. '+(p.ball===2?'Kalan labutlara nişan al.':'Sıradaki tur.'))
 }
 function pt(e){const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height}}
 function projection(p){return renderer.project(p,W,H)}
 function aimAt(p){const center=projection([0,0,545]),right=projection([30,0,545]),scale=(right.x-center.x)/30||-1,worldX=clamp((p.x-center.x)/scale,-112,112);aim=clamp((worldX-ball.x)/Math.max(100,545-ball.y)/.23,-1,1);spin=0;syncControls()}
 function move(e){if(!gesture||rolling)return;const p=pt(e);if(gesture.mode==='aim'){aimAt(p);return}
  strokeMove(gesture.stroke,p,e.timeStamp??performance.now());const g=gesture,dx=p.x-g.start.x,dy=p.y-g.start.y;
  ball.x=clamp(g.saved.x+dx/g.xScale,-101,101);ball.y=clamp(g.saved.y-dy/g.yScale,-25,BOWL.foul-6);
  ball.rotation=g.saved.rotation+Math.hypot(ball.x-g.saved.x,ball.y-g.saved.y)/BOWL.ballR;
  const r=bowlStroke(g.stroke);if(g.stroke.direction===1&&r.travel>5){aim=-r.aim;power=r.power;spin=-r.spin}else if(g.stroke.direction<0){power=clamp(25+(g.stroke.maxY-g.stroke.start.y)*.85,25,100)}syncControls()
 }
 pointerSurface(canvas,{start(e){if(rolling||ended)return false;const p=pt(e),center=projection([ball.x,14,ball.y]),px=projection([ball.x+30,14,ball.y]),pz=projection([ball.x,14,ball.y+30]),near=Math.hypot(p.x-center.x,p.y-center.y)<65;
  const mode=near||p.y>H*.57?'roll':'aim';gesture={mode,start:p,stroke:strokeStart(p,e.timeStamp??performance.now()),saved:{...ball},savedAim:aim,savedPower:power,savedSpin:spin,xScale:(px.x-center.x)/30||-1.5,yScale:Math.max(.6,Math.abs(pz.y-center.y)/30)};
  if(!near&&mode==='roll'){const x=clamp(ball.x+(p.x-center.x)/gesture.xScale,-101,101);ball.x=x;gesture.saved.x=x}
  if(mode==='aim')aimAt(p);return true},move,end(e){if(!gesture)return;move(e);const g=gesture,r=bowlStroke(g.stroke);gesture=null;if(g.mode==='roll'&&r.fire){aim=-r.aim;power=r.power;spin=-r.spin;throwBall()}else syncControls()},cancel(){if(gesture){ball=gesture.saved;aim=gesture.savedAim;power=gesture.savedPower;spin=gesture.savedSpin}gesture=null;syncControls()}});
 canvas.addEventListener('keydown',e=>{if(rolling||ended)return;if(e.key==='ArrowLeft')ball.x=clamp(ball.x+8,-101,101);else if(e.key==='ArrowRight')ball.x=clamp(ball.x-8,-101,101);else if(e.key==='ArrowUp')power=clamp(power+5,25,100);else if(e.key==='ArrowDown')power=clamp(power-5,25,100);else if(e.key===' '||e.key==='Enter')throwBall();else return;e.preventDefault();syncControls()});
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(frameId);ui.info('3D görüntüleme durdu. Sayfayı yenile veya yeniden oyun başlat.')});canvas.addEventListener('webglcontextrestored',()=>{try{renderer=new BowlingRenderer(canvas);reset()}catch{ui.info('3D görüntüleme açılamadı.')}});
 ui.restart(reset);reset()
}
if(typeof document!=='undefined'&&document.body.dataset.game==='bowling3d')game();
