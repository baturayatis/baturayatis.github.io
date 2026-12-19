const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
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
export const BOWL={width:530,height:640,half:116,ballR:14,pinR:10.4,foul:105,deck:735};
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
