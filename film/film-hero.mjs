// Small, isolated carousel helpers. No library or account state.
export function wrapSlide(index,count){
 return Number.isInteger(index)&&Number.isInteger(count)&&count>0?((index%count)+count)%count:0;
}
export function swipeSlide(dx,dy){
 return Number.isFinite(dx)&&Number.isFinite(dy)&&Math.abs(dx)>=52&&Math.abs(dx)>Math.abs(dy)*1.35?(dx<0?1:-1):0;
}
// Load the next artwork before changing the visible slide. Fall back to a poster.
export function loadSlideArt(backdrop,poster,{makeImage=()=>new Image(),timeout=2500}={}){
 return new Promise(resolve=>{
  const img=makeImage();let settled=false,timer,usedPoster=!backdrop;
  const finish=ok=>{if(settled)return;settled=true;clearTimeout(timer);img.onload=img.onerror=null;resolve(ok?{src:img.src,poster:usedPoster}:null)};
  const tryPoster=()=>{if(!usedPoster&&poster&&poster!==backdrop){usedPoster=true;img.src=poster}else finish(false)};
  img.onload=()=>finish(true);img.onerror=tryPoster;
  img.decoding='async';
  if(!backdrop&&!poster){finish(false);return}
  timer=setTimeout(()=>finish(false),timeout);
  img.src=backdrop||poster;
 });
}
