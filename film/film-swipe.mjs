// Edge-swipe "back" for the home-screen app on iPhone (iOS disables its own swipe-back in standalone web apps).
// Drag from the left edge to the right: the page (or the open dialog) follows the finger; past the threshold it goes back.
export function isStandalone(){try{return !!(navigator.standalone||matchMedia('(display-mode: standalone)').matches)}catch{return false}}
export function shouldGoBack(dx,dt){return dx>90||(dx>40&&dx/Math.max(1,dt)>0.5)}
export function installEdgeSwipe({onBack,target,edge=24,enabled=isStandalone}={}){
 if(typeof window==='undefined'||!('ontouchstart' in window)||!enabled())return false;
 let s=null;
 const reset=(el,animate)=>{if(!el)return;el.style.transition=animate?'transform .2s ease':'';el.style.transform='';if(animate)setTimeout(()=>{el.style.transition='';el.style.willChange=''},220);else el.style.willChange=''};
 addEventListener('touchstart',e=>{if(e.touches.length!==1)return;const t=e.touches[0];if(t.clientX>edge){s=null;return}s={x:t.clientX,y:t.clientY,t:performance.now(),el:target(),dx:0,locked:false,dead:false}},{passive:true});
 addEventListener('touchmove',e=>{if(!s||s.dead)return;const t=e.touches[0],dx=t.clientX-s.x,dy=t.clientY-s.y;
  if(!s.locked){if(Math.abs(dy)>12&&Math.abs(dy)>Math.abs(dx)){s.dead=true;return}if(dx<8)return;s.locked=true;if(s.el){s.el.style.willChange='transform';s.el.style.transition=''}}
  s.dx=Math.max(0,dx);if(s.el)s.el.style.transform='translateX('+Math.round(s.dx*0.92)+'px)';if(e.cancelable)e.preventDefault()},{passive:false});
 const end=()=>{if(!s)return;const st=s;s=null;if(!st.locked||st.dead){reset(st.el,false);return}
  if(shouldGoBack(st.dx,performance.now()-st.t)){if(st.el){st.el.style.transition='transform .18s ease-out';st.el.style.transform='translateX(100vw)'}setTimeout(()=>{onBack();requestAnimationFrame(()=>reset(st.el,false))},170)}
  else reset(st.el,true)};
 addEventListener('touchend',end,{passive:true});addEventListener('touchcancel',end,{passive:true});
 return true;
}
