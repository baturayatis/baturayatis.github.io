// Desktop: arrow buttons on horizontal rails (mouse users can't swipe and often miss the thin scrollbar).
const SEL='.rail,.wrap-rail,.cd-rail,.feed-rail';
const ICON=d=>`<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="${d<0?'m15 18-6-6 6-6':'m9 18 6-6-6-6'}"/></svg>`;
function update(w){const r=w.firstElementChild;if(!r)return;const max=r.scrollWidth-r.clientWidth;
 w.classList.toggle('can-prev',r.scrollLeft>4);w.classList.toggle('can-next',r.scrollLeft<max-4);}
function wrap(r){if(r.parentElement?.classList.contains('rail-nav'))return;
 const w=document.createElement('div');w.className='rail-nav';r.replaceWith(w);w.append(r);
 for(const d of [-1,1]){const b=document.createElement('button');b.type='button';b.className='rail-arrow '+(d<0?'prev':'next');
  b.setAttribute('aria-label',d<0?'Geri kaydır':'İleri kaydır');b.innerHTML=ICON(d);
  b.addEventListener('click',e=>{e.stopPropagation();r.scrollBy({left:d*Math.max(200,r.clientWidth*.85),behavior:'smooth'});});w.append(b);}
 r.addEventListener('scroll',()=>update(w),{passive:true});ro.observe(r);requestAnimationFrame(()=>update(w));
 r.querySelectorAll('img').forEach(i=>i.complete||i.addEventListener('load',()=>update(w),{once:true}));}
let ro;
export function installRailArrows(root=document.body){
 if(!matchMedia('(hover:hover) and (pointer:fine)').matches)return;
 ro=new ResizeObserver(es=>es.forEach(e=>e.target.parentElement?.classList.contains('rail-nav')&&update(e.target.parentElement)));
 const scan=n=>{if(n.nodeType!==1)return;if(n.matches(SEL))wrap(n);n.querySelectorAll?.(SEL).forEach(wrap);};
 scan(root);new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(scan))).observe(root,{childList:true,subtree:true});
}
