// Sinevu motion helpers: poster → detail view transitions, watch celebrations, card tilt.
const reduced=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
// View transitions were measured at 150–300 ms frames on desktop (the browser snapshots and rasterises both states), so they are off; the dialog uses its own light CSS animation.
const VT_ENABLED=false;
const canVT=()=>VT_ENABLED&&typeof document!=='undefined'&&typeof document.startViewTransition==='function'&&!reduced();
const waitFor=(sel,ms)=>new Promise(res=>{const t0=performance.now();const tick=()=>{const el=document.querySelector(sel);if(el||performance.now()-t0>ms)return res(el);setTimeout(tick,16)};tick()});
const VT='vt-poster';

// Open the detail dialog with the clicked poster flying into place.
export function morphOpen(fromEl,open){
 const img=fromEl?.querySelector('.poster img, img');
 if(!canVT()||!img||!img.complete){open();return}
 img.style.viewTransitionName=VT;
 const t=document.startViewTransition(async()=>{img.style.viewTransitionName='';open();const target=await waitFor('#detail .detail-poster',650);if(target)target.style.viewTransitionName=VT});
 t.finished.finally(()=>{const d=document.querySelector('#detail .detail-poster');if(d)d.style.viewTransitionName=''}).catch(()=>{});
}
// Close the detail dialog with the poster flying back to its card, if that card is on screen.
export function morphClose(key,close){
 const src=document.querySelector('#detail .detail-poster');
 if(!canVT()||!src||!key){close();return}
 src.style.viewTransitionName=VT;
 const t=document.startViewTransition(async()=>{src.style.viewTransitionName='';close();await new Promise(r=>setTimeout(r,0));
  const btn=[...document.querySelectorAll('[data-open="'+CSS.escape(key)+'"]')].find(b=>{const r=b.getBoundingClientRect();return r.width&&r.bottom>0&&r.top<innerHeight});
  const img=btn?.querySelector('img');if(img)img.style.viewTransitionName=VT});
 t.finished.finally(()=>{for(const el of document.querySelectorAll('img'))if(el.style.viewTransitionName===VT)el.style.viewTransitionName=''}).catch(()=>{});
}

// Confetti burst from a point. Big = milestone.
export function confetti(x,y,big=false){
 if(reduced())return;
 const c=document.createElement('canvas'),dpr=Math.min(2,devicePixelRatio||1);c.className='confetti';c.width=innerWidth*dpr;c.height=innerHeight*dpr;document.body.appendChild(c);
 const g=c.getContext('2d');g.scale(dpr,dpr);const colors=['#fa594d','#ff7a59','#5cd6a8','#6aa8ff','#f06bb3','#ffffff'];
 const n=big?140:46,parts=Array.from({length:n},()=>{const a=-Math.PI/2+(Math.random()-.5)*(big?2.6:1.7),v=(big?9:6.5)*(.55+Math.random());return{x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,s:4+Math.random()*5,r:Math.random()*6,vr:(Math.random()-.5)*.35,c:colors[Math.random()*colors.length|0],round:Math.random()<.3}});
 const t0=performance.now(),dur=big?1900:1250;
 const step=now=>{const k=(now-t0)/dur;g.clearRect(0,0,innerWidth,innerHeight);
  for(const p of parts){p.vy+=.28;p.vx*=.985;p.x+=p.vx;p.y+=p.vy;p.r+=p.vr;g.save();g.globalAlpha=Math.max(0,1-k*k);g.translate(p.x,p.y);g.rotate(p.r);g.fillStyle=p.c;if(p.round){g.beginPath();g.arc(0,0,p.s/2,0,7);g.fill()}else g.fillRect(-p.s/2,-p.s/4,p.s,p.s/2);g.restore()}
  if(k<1)requestAnimationFrame(step);else c.remove()};
 requestAnimationFrame(step);
}
export const MILESTONES=[10,25,50,75,100,150,200,250,300,400,500,750,1000];
export function watchedCountThisYear(entries,type,now=Date.now()){const y=new Date(now).getFullYear();return (entries||[]).filter(e=>e.type===type&&e.status==='watched'&&e.watchedAt&&new Date(e.watchedAt).getFullYear()===y).length}
export function celebrateText(type,n){if(!n)return '';return type==='movie'?'Bu yıl '+n+'. filmin!':'Bu yıl bitirdiğin '+n+'. dizi!'}

// Hover tilt + sheen on cards (mouse only).
export function installTilt(root=document){
 if(reduced()||typeof matchMedia!=='function'||!matchMedia('(hover:hover) and (pointer:fine)').matches)return;
 let cur=null,raf=0;
 root.addEventListener('pointermove',e=>{const p=e.target.closest?.('.card .poster');if(p!==cur){if(cur)reset(cur);cur=p}if(!p)return;cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{const r=p.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;p.style.setProperty('--rx',((.5-y)*9).toFixed(2)+'deg');p.style.setProperty('--ry',((x-.5)*11).toFixed(2)+'deg');p.style.setProperty('--mx',(x*100).toFixed(1)+'%');p.style.setProperty('--my',(y*100).toFixed(1)+'%');p.classList.add('tilting')})},{passive:true});
 root.addEventListener('pointerleave',()=>{if(cur)reset(cur);cur=null},true);
 function reset(p){p.classList.remove('tilting');p.style.removeProperty('--rx');p.style.removeProperty('--ry')}
}

// ---- Film colour: pick a vivid, readable accent from a poster ----
const toHsl=(r,g,b)=>{r/=255;g/=255;b/=255;const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2;if(mx===mn)return[0,0,l];const d=mx-mn,s=l>.5?d/(2-mx-mn):d/(mx+mn);let h=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4;return[h*60,s,l]};
const fromHsl=(h,s,l)=>{const k=n=>(n+h/30)%12,a=s*Math.min(l,1-l),f=n=>l-a*Math.max(-1,Math.min(k(n)-3,9-k(n),1));return[Math.round(f(0)*255),Math.round(f(8)*255),Math.round(f(4)*255)]};
// pixels: flat RGBA array. Returns {accent:[r,g,b], bg:[r,g,b]} or null for grey posters.
export function pickColor(px){
 const bins=new Map();
 for(let i=0;i<px.length;i+=4){if(px[i+3]<200)continue;const[h,s,l]=toHsl(px[i],px[i+1],px[i+2]);if(s<.28||l<.14||l>.9)continue;const key=Math.round(h/20)%18;const b=bins.get(key)||{n:0,h:0,s:0,w:0};const w=s*(1-Math.abs(l-.5));b.n++;b.w+=w;b.h+=h*w;b.s+=s*w;bins.set(key,b)}
 let best=null;for(const b of bins.values())if(!best||b.w>best.w)best=b;
 const total=px.length/4;if(!best||best.n<total*.04)return null;
 const h=best.h/best.w,s=Math.min(.85,Math.max(.5,best.s/best.w));
 return {accent:fromHsl(h,s,.68),bg:fromHsl(h,Math.min(.45,s),.085)};
}
const colorCache=new Map();
export function filmColor(url){
 if(!url)return Promise.resolve(null);if(colorCache.has(url))return colorCache.get(url);
 const p=new Promise(res=>{const img=new Image();img.crossOrigin='anonymous';img.decoding='async';
  img.onload=()=>{try{const c=document.createElement('canvas');c.width=24;c.height=36;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0,24,36);res(pickColor(g.getImageData(0,0,24,36).data))}catch{res(null)}};
  img.onerror=()=>res(null);img.src=url;setTimeout(()=>res(null),4000)});
 colorCache.set(url,p);return p;
}
