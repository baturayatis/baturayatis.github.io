import {initUI,make,button,boardInput,shuffle,delay,pointerSurface} from './ui.mjs?v=touch2';
const levels={easy:{w:8,h:8,n:10},normal:{w:12,h:12,n:24},hard:{w:15,h:15,n:45}};
export function neighbors(i,w,h){const r=Math.floor(i/w),c=i%w,out=[];for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)if((a||b)&&r+a>=0&&r+a<h&&c+b>=0&&c+b<w)out.push((r+a)*w+c+b);return out}
export function mineCreate(w,h,n){return {w,h,n,cells:Array.from({length:w*h},()=>({mine:false,clue:0,revealed:false,flag:false})),started:false,ended:false,won:false,revealed:0,flags:0}}
export function mineSeed(s,first,rng=Math.random){const safe=new Set([first,...neighbors(first,s.w,s.h)]);const candidates=shuffle(s.cells.map((_,i)=>i).filter(i=>!safe.has(i)),rng);
 for(const i of candidates.slice(0,s.n))s.cells[i].mine=true;
 for(let i=0;i<s.cells.length;i++)s.cells[i].clue=neighbors(i,s.w,s.h).filter(j=>s.cells[j].mine).length;
 s.started=true;
}
export function mineFlag(s,i){const c=s.cells[i];if(!c||c.revealed||s.ended)return false;if(!c.flag&&s.flags>=s.n)return false;c.flag=!c.flag;s.flags+=c.flag?1:-1;return true}
export function mineReveal(s,i,rng=Math.random){
 const start=s.cells[i];if(!start||s.ended||start.flag)return 'none';
 if(!s.started)mineSeed(s,i,rng);
 const queue=start.revealed?neighbors(i,s.w,s.h).filter(j=>!s.cells[j].flag):[i];
 if(start.revealed&&(!start.clue||neighbors(i,s.w,s.h).filter(j=>s.cells[j].flag).length!==start.clue))return 'none';
 const before=s.revealed;
 for(let k=0;k<queue.length;k++){const j=queue[k],c=s.cells[j];if(c.flag||c.revealed)continue;c.revealed=true;if(c.mine){s.ended=true;s.exploded=j;return 'loss'}s.revealed++;if(c.clue===0)for(const near of neighbors(j,s.w,s.h))if(!s.cells[near].revealed&&!s.cells[near].flag)queue.push(near)}
 if(s.revealed===s.cells.length-s.n){s.ended=true;s.won=true;return 'win'}
 return s.revealed>before?'open':'none';
}
function mines(){
 const ui=initUI('mayin-tarlasi');let level='easy',s,grid,flagMode=false,start=0,seconds=0,timer,controls,levelSelect,flagButton;
 function newGame(){clearInterval(timer);const {w,h,n}=levels[level];s=mineCreate(w,h,n);flagMode=false;start=0;seconds=0;grid=make('div','ng-mine-grid');grid.style.gridTemplateColumns='repeat('+w+',minmax(0,1fr))';grid.setAttribute('aria-label','Mayın tarlası');ui.stage.replaceChildren(grid);
  grid.addEventListener('click',e=>{const node=e.target.closest('[data-cell]');if(node)action(Number(node.dataset.cell),flagMode)});
  grid.addEventListener('contextmenu',e=>{const node=e.target.closest('[data-cell]');if(node){e.preventDefault();action(Number(node.dataset.cell),true)}});
  levelSelect=ui.select('Zorluk',[['easy','Kolay'],['normal','Orta'],['hard','Zor']],v=>{level=v;newGame()},level);
  flagButton=button('⚑ Bayrak',()=>{flagMode=!flagMode;flagButton.setAttribute('aria-pressed',String(flagMode));ui.info(flagMode?'Bayrak koymak için kareye dokun.':'Güvenli kareleri aç. Sağ tıkla bayrak koy.');ui.play('key')});flagButton.setAttribute('aria-pressed','false');
  ui.setControls(levelSelect,flagButton);render();ui.info('İlk kare güvenli. Mayınları bul, diğer kareleri aç.');
 }
 function status(){ui.setStats([['Mayın',s.n-s.flags],['Süre',String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0')],['Açık',s.revealed+'/'+(s.cells.length-s.n)]])}
 function render(){
  const frag=document.createDocumentFragment(),focus=document.activeElement?.dataset?.cell;
  s.cells.forEach((c,i)=>{const shown=c.revealed||s.ended&&c.mine,el=make('button','ng-mine-cell'+(shown?' revealed':'')+(c.flag?' flagged':'')+(i===s.exploded?' exploded':''));
   el.type='button';el.dataset.cell=i;el.dataset.n=shown&&!c.mine?c.clue:'';el.textContent=shown?(c.mine?'✹':c.clue||''):c.flag?'⚑':'';el.setAttribute('aria-label',(Math.floor(i/s.w)+1)+'. satır '+(i%s.w+1)+'. sütun '+(shown?(c.mine?'Mayın':c.clue?c.clue+' komşu mayın':'Boş'):c.flag?'Bayraklı':'Kapalı'));frag.append(el)});
  grid.replaceChildren(frag);if(focus!==undefined)grid.querySelector('[data-cell="'+focus+'"]')?.focus({preventScroll:true});status()
 }
 function action(i,flag){if(s.ended)return;if(flag){if(mineFlag(s,i)){ui.play('key');render()}return}const result=mineReveal(s,i);if(result==='none')return;
  if(!start){start=Date.now();timer=setInterval(()=>{seconds=Math.floor((Date.now()-start)/1000);status()},250)}
  if(result==='win'||result==='loss'){clearInterval(timer);seconds=Math.floor((Date.now()-start)/1000);ui.play(result);render();const msg=result==='win'?'Bütün güvenli kareleri açtın!':'Mayına bastın. Yeniden deneyebilirsin.';ui.info(msg);const endedGame=s;setTimeout(()=>{if(s===endedGame&&s.ended)ui.result(result,msg,newGame)},650);return}
  ui.play('correct');render()
 }
 ui.restart(newGame);newGame();
}
export const GEM_SIZE=8,GEM_TYPES=6;
export function gemMatches(a,w=8,h=8){
 const hit=new Set();for(let r=0;r<h;r++){for(let c=0;c<w;){let end=c+1;while(end<w&&a[r*w+end]===a[r*w+c])end++;if(a[r*w+c]>=0&&end-c>=3)for(let j=c;j<end;j++)hit.add(r*w+j);c=end}}
 for(let c=0;c<w;c++){for(let r=0;r<h;){let end=r+1;while(end<h&&a[end*w+c]===a[r*w+c])end++;if(a[r*w+c]>=0&&end-r>=3)for(let j=r;j<end;j++)hit.add(j*w+c);r=end}}
 return hit;
}
export const adjacent=(a,b,w=8)=>Math.abs(Math.floor(a/w)-Math.floor(b/w))+Math.abs(a%w-b%w)===1;
export function gemSwap(a,i,j){const b=[...a];[b[i],b[j]]=[b[j],b[i]];return b}
export function gemHasMove(a){for(let i=0;i<a.length;i++)for(const j of [i+1,i+8])if(j<a.length&&adjacent(i,j)&&gemMatches(gemSwap(a,i,j)).size)return true;return false}
export function gemCreate(rng=Math.random){
 for(let tries=0;tries<100;tries++){
  const a=[];for(let i=0;i<64;i++){const banned=new Set();if(i%8>=2&&a[i-1]===a[i-2])banned.add(a[i-1]);if(i>=16&&a[i-8]===a[i-16])banned.add(a[i-8]);const options=Array.from({length:6},(_,n)=>n).filter(n=>!banned.has(n));a.push(options[Math.floor(rng()*options.length)])}
  if(gemHasMove(a))return a;
 }
 // Deterministic valid fallback even for degenerate test RNGs.
 const a=Array.from({length:64},(_,i)=>(i%8+2*Math.floor(i/8))%6);a[0]=1;a[1]=0;a[8]=1;return a;
}
export function gemRefill(a,matched,rng=Math.random){const b=[...a];for(const i of matched)b[i]=-1;for(let c=0;c<8;c++){const remaining=[];for(let r=7;r>=0;r--)if(b[r*8+c]>=0)remaining.push(b[r*8+c]);for(let r=7;r>=0;r--)b[r*8+c]=remaining.length?remaining.shift():Math.floor(rng()*6)}return b}
export function gemSwipeTarget(i,dx,dy){const j=i+(Math.abs(dx)>Math.abs(dy)?(dx>0?1:-1):(dy>0?8:-8));return j>=0&&j<64&&adjacent(i,j)?j:-1}
function gems(){
 const ui=initUI('mucevher');let a,grid,selected=-1,moves,score,locked,serial=0,ended,goal=2200;
 const colors=['Kırmızı','Mavi','Yeşil','Sarı','Mor','Turuncu'];
 function restart(){serial++;a=gemCreate();selected=-1;moves=25;score=0;locked=ended=false;grid=make('div','ng-gems');grid.setAttribute('aria-label','Mücevher tahtası');ui.stage.replaceChildren(grid);bindGems();ui.setControls(button('İpucu',hint));render();ui.info('Yan yana iki mücevheri değiştir, en az üç aynı rengi eşleştir.')}
 function hint(){if(locked||ended)return;for(let i=0;i<64;i++)for(const j of [i+1,i+8])if(j<64&&adjacent(i,j)&&gemMatches(gemSwap(a,i,j)).size){selected=i;render();grid.querySelector('[data-square="'+j+'"]').style.outline='2px dashed #ffe3a1';ui.info('İşaretli iki mücevheri değiştir.');ui.play('key');return}}
 function render(pop=new Set(),fall=false){const frag=document.createDocumentFragment();a.forEach((n,i)=>{const b=make('button','ng-gem-cell'+(i===selected?' selected':'')+(pop.has(i)?' pop':'')+(fall?' fall':''));b.type='button';b.dataset.square=i;b.dataset.color=n;b.setAttribute('aria-label',colors[n]+' '+(Math.floor(i/8)+1)+'. satır '+(i%8+1)+'. sütun');b.append(make('span','ng-gem'));frag.append(b)});grid.replaceChildren(frag);ui.setStats([['Puan',score],['Hedef',goal],['Hamle',moves]])}
 function bindGems(){let gesture=null;
  function move(e){if(!gesture||gesture.done)return;const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;if(Math.max(Math.abs(dx),Math.abs(dy))<gesture.threshold)return;gesture.done=true;const j=gemSwipeTarget(gesture.i,dx,dy);if(j>=0)swapFrom(gesture.i,j);else{selected=-1;render()}}
  pointerSurface(grid,{start(e){if(locked||ended)return false;const cell=e.target.closest('[data-square]');if(!cell)return false;gesture={i:Number(cell.dataset.square),x:e.clientX,y:e.clientY,threshold:Math.max(7,cell.getBoundingClientRect().width*.23),done:false};return true},move,end(e){move(e);if(gesture&&!gesture.done)choose(gesture.i);gesture=null},cancel(){gesture=null}});
  grid.addEventListener('click',e=>{if(e.detail===0){const cell=e.target.closest('[data-square]');if(cell)choose(Number(cell.dataset.square))}});
 }
 async function choose(i){
  if(locked||ended)return;if(selected<0||selected===i||!adjacent(selected,i)){selected=i;render();return}
  return swapFrom(selected,i)
 }
 async function swapFrom(from,i){
  if(locked||ended||!adjacent(from,i))return;const original=a,swap=gemSwap(a,from,i);selected=-1;locked=true;const v=serial;a=swap;render();ui.play('key');await delay(150);if(v!==serial)return;
  let matched=gemMatches(a);
  if(!matched.size){a=original;ui.play('miss');render();ui.info('Eşleşme oluşmadı. Başka iki mücevher seç.');locked=false;return}
  moves--;let chain=0;
  while(matched.size){
   chain++;score+=matched.size*30*chain;render(matched);ui.play(chain>1?'match':'correct');ui.info(matched.size+' mücevher · '+chain+'× zincir');await delay(220);if(v!==serial)return;
   a=gemRefill(a,matched);render(new Set(),true);await delay(235);if(v!==serial)return;matched=gemMatches(a);
   if(chain>24){a=gemCreate();break}
  }
  if(!gemHasMove(a)){a=gemCreate();ui.info('Yeni hamleler için tahta karıştırıldı.')}
  locked=false;render();
  if(score>=goal||moves===0){ended=true;const win=score>=goal;ui.play(win?'win':'loss');ui.result(win?'win':'loss',(win?'Hedef tamam · ':'Hamleler bitti · ')+score+' puan · hedef '+goal,restart)}
 }
 ui.restart(restart);restart()
}
if(typeof document!=='undefined'){const id=document.body.dataset.game;if(id==='mayin-tarlasi')mines();if(id==='mucevher')gems()}
