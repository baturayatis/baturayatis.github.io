export const $ = id => document.getElementById(id);
export const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
export const shuffle=(a,rng=Math.random)=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
export const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export function make(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el}
export function button(text,action,cls=''){const b=make('button',cls,text);b.type='button';b.addEventListener('click',action);return b}
export function initUI(id){
 const stage=$('ng-stage'),controls=$('ng-controls'),stats=$('ng-stats'),status=$('ng-status');
 const audio=window.AtisGameAudio?.bind($('ng-sound'),'atis-oyun:'+id+':sound')||{play(){}};
 const ui={stage,controls,stats,status,play:(event)=>audio.play(event),
    info(t){window.AtisGameResult.clear(status);status.textContent=t},
    roundResult(kind,title,detail){window.AtisGameResult.show(status,kind,detail,{title})},
    setStats(entries){stats.replaceChildren(...entries.map(([label,value])=>{const el=make('div','ng-stat');el.append(make('span','',label),make('strong','',value));return el}))},
    setControls(...nodes){controls.replaceChildren(...nodes)},
    restart(handler){$('ng-new').onclick=handler},
    select(label,items,onChange,selected){const root=make('label','ng-select',label);const sel=make('select');for(const [v,l] of items){const o=make('option','',l);o.value=v;o.selected=v===selected;sel.append(o)}sel.onchange=()=>onChange(sel.value);root.append(sel);return root},
    result(kind,desc,again,title){const mask=make('div','ng-overlay'),box=make('div','ng-result'),heading=make('h2','');heading.setAttribute('role','status');heading.setAttribute('aria-live','polite');window.AtisGameResult.show(heading,kind,desc,{title,flash:false});box.append(heading,button('Yeniden oyna',again,'ng-primary'));mask.append(box);stage.append(mask)}
 };
 $('ng-full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await stage.parentElement.requestFullscreen()}catch{ui.info('Tam ekran bu tarayıcıda desteklenmiyor.')}};
 return ui;
}
export function canvasFor(ui,w,h){
 const c=make('canvas','ng-canvas');c.width=w;c.height=h;c.setAttribute('aria-label','Oyun alanı');
 c.tabIndex=0;ui.stage.replaceChildren(c);return {
  c,ctx:c.getContext('2d'),point:e=>{const r=c.getBoundingClientRect();return {x:(e.clientX-r.left)*w/r.width,y:(e.clientY-r.top)*h/r.height}}
 };
}
// Snap selection and optional drag; pointer click and keyboard activation remain available.
export function boardInput(board,choose,canPick){
 let start=null,ignore=false;
 board.addEventListener('pointerdown',e=>{const cell=e.target.closest('[data-square]');if(cell&&canPick(Number(cell.dataset.square)))start={cell:Number(cell.dataset.square),x:e.clientX,y:e.clientY,id:e.pointerId}});
 board.addEventListener('pointerup',e=>{if(!start||e.pointerId!==start.id)return;const s=start;start=null;const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-square]');if(target&&Math.hypot(e.clientX-s.x,e.clientY-s.y)>9){const to=Number(target.dataset.square);if(to!==s.cell){ignore=true;choose(s.cell);choose(to);setTimeout(()=>{ignore=false},70)}}});
 board.addEventListener('pointercancel',()=>{start=null});
 board.addEventListener('click',e=>{const cell=e.target.closest('[data-square]');if(cell&&!ignore)choose(Number(cell.dataset.square))});
}
