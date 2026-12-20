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

// Single cancellable clock; manual navigation restarts the full interval.
export function createSlideClock({advance,canAdvance=()=>true,delay=8000,schedule=setTimeout,cancel=clearTimeout}){
 let timer=null,generation=0;
 function stop(){generation++;if(timer!==null)cancel(timer);timer=null}
 function restart(){
  stop();const current=generation;
  timer=schedule(async()=>{
   timer=null;if(current!==generation)return;
   try{if(canAdvance())await advance()}finally{if(current===generation)restart()}
  },delay);
 }
 return {restart,stop};
}
