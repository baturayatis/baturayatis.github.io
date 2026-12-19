export {initUI,make,button,shuffle,clamp,delay,canvasFor,pointerSurface} from '../arcade/ui.mjs?v=touch3';
export const rand=(n,rng=Math.random)=>Math.floor(rng()*n);
export const pick=(a,rng=Math.random)=>a[rand(a.length,rng)];
export function label(el,text){el.setAttribute('aria-label',text);return el}
export function finish(ui,kind,detail,restart,title){ui.play(kind==='win'?'win':kind==='loss'?'loss':'guess');ui.result(kind,detail,restart,title)}
export function rr(ctx,x,y,w,h,r=8,fill,stroke){ctx.beginPath();ctx.roundRect(x,y,w,h,r);if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.stroke()}}
export function text(ctx,s,x,y,size=18,color='#fff',align='center',weight=700){ctx.font=weight+' '+size+'px system-ui,sans-serif';ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(s,x,y)}
export function gradient(ctx,x,y,w,h,a,b){const g=ctx.createLinearGradient(x,y,x+w,y+h);g.addColorStop(0,a);g.addColorStop(1,b);return g}
export function circle(ctx,x,y,r,fill,stroke,w=1){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.lineWidth=w;ctx.strokeStyle=stroke;ctx.stroke();ctx.lineWidth=1}}
export function sphere(ctx,x,y,r,light,dark){const g=ctx.createRadialGradient(x-r*.35,y-r*.4,r*.12,x,y,r);g.addColorStop(0,light);g.addColorStop(1,dark);circle(ctx,x,y,r,g)}
export function line(ctx,x,y,a,b,color,width=2){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();ctx.lineWidth=1}
export function loop(update,draw){let last=0,id=0,on=true;const frame=t=>{if(!on)return;const dt=last?Math.min(.05,Math.max(0,(t-last)/1000)):0;last=t;update(dt,t);draw(t);if(on)id=requestAnimationFrame(frame)};id=requestAnimationFrame(frame);return()=>{on=false;cancelAnimationFrame(id)}}
export function keyHandler(canvas,fn){canvas.addEventListener('keydown',e=>{if(fn(e.key)){e.preventDefault()}})}
export function record(key,value){try{const k='atis-game-best:'+key;const best=Math.max(value,Number(localStorage.getItem(k))||0);localStorage.setItem(k,best);return best}catch{return value}}
export function swipe(el,fn){let start=null;el.addEventListener('pointerdown',e=>{start={x:e.clientX,y:e.clientY,id:e.pointerId};try{el.setPointerCapture(e.pointerId)}catch{}});el.addEventListener('pointerup',e=>{if(!start||e.pointerId!==start.id)return;const dx=e.clientX-start.x,dy=e.clientY-start.y;start=null;if(Math.hypot(dx,dy)>16)fn(Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up')});el.addEventListener('pointercancel',()=>start=null)}
