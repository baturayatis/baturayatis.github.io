import {initUI,make,boardInput} from './ui.mjs';
const row=i=>Math.floor(i/8), col=i=>i%8, idx=(r,c)=>r*8+c, inside=(r,c)=>r>=0&&r<8&&c>=0&&c<8;
const color=p=>p?(p===p.toUpperCase()?'w':'b'):null, other=c=>c==='w'?'b':'w';
const xy=i=>'abcdefgh'[col(i)]+(8-row(i));
const rookDirs=[[1,0],[-1,0],[0,1],[0,-1]], bishopDirs=[[1,1],[1,-1],[-1,1],[-1,-1]], kingDirs=[...rookDirs,...bishopDirs], knightDirs=[[2,1],[2,-1],[-2,1],[-2,-1],[1,2],[-1,2],[1,-2],[-1,-2]];
export function chessStart(){return {b:[...'rnbqkbnrpppppppp',...Array(32).fill(''),...'PPPPPPPPRNBQKBNR'],turn:'w',rights:'KQkq',ep:-1,half:0,full:1}}
export function attacked(b,s,by){
 if(s<0)return true;
 const r=row(s),c=col(s),pawn=by==='w'?'P':'p',knight=by==='w'?'N':'n',king=by==='w'?'K':'k',pr=r+(by==='w'?1:-1);
 for(const dc of [-1,1])if(inside(pr,c+dc)&&b[idx(pr,c+dc)]===pawn)return true;
 for(const [dr,dc] of knightDirs)if(inside(r+dr,c+dc)&&b[idx(r+dr,c+dc)]===knight)return true;
 for(const [dr,dc] of kingDirs){let distance=1;while(inside(r+dr*distance,c+dc*distance)){
  const p=b[idx(r+dr*distance,c+dc*distance)];if(p){
   if(color(p)===by){const type=p.toLowerCase();if(distance===1&&p===king)return true;if(type==='q'||(type==='r'&&(dr===0||dc===0))||(type==='b'&&dr!==0&&dc!==0))return true}
   break;
  }distance++;
 }}return false;
}
export const chessCheck=(s,side=s.turn)=>attacked(s.b,s.b.indexOf(side==='w'?'K':'k'),other(side));
function pseudo(s){
 const b=s.b,side=s.turn,out=[];
 for(let from=0;from<64;from++){const p=b[from];if(color(p)!==side)continue;const type=p.toLowerCase(),r=row(from),c=col(from);
  const push=(to,extra={})=>{if(color(b[to])===side||b[to]?.toLowerCase()==='k')return false;out.push({from,to,...extra});return !b[to]};
  if(type==='p'){
   const d=side==='w'?-1:1, last=side==='w'?0:7,home=side==='w'?6:1,rr=r+d;
   const pawnMove=(to,extra={})=>{if(row(to)===last)for(const promotion of ['q','r','b','n'])push(to,{...extra,promotion});else push(to,extra)};
   if(inside(rr,c)&&!b[idx(rr,c)]){pawnMove(idx(rr,c));if(r===home&&!b[idx(r+2*d,c)])push(idx(r+2*d,c),{double:true})}
   for(const dc of [-1,1])if(inside(rr,c+dc)){const to=idx(rr,c+dc);if(color(b[to])===other(side))pawnMove(to);else if(to===s.ep&&!b[to]&&b[idx(r,c+dc)]===(side==='w'?'p':'P'))pawnMove(to,{enpassant:idx(r,c+dc)})}
  }else if(type==='n'||type==='k'){
   for(const [dr,dc] of (type==='n'?knightDirs:kingDirs))if(inside(r+dr,c+dc))push(idx(r+dr,c+dc));
   if(type==='k'&&from===(side==='w'?60:4)&&!chessCheck(s)){
    const rights=side==='w'?['K','Q']:['k','q'], rook=side==='w'?'R':'r';
    if(s.rights.includes(rights[0])&&b[from+3]===rook&&!b[from+1]&&!b[from+2]&&!attacked(b,from+1,other(side))&&!attacked(b,from+2,other(side)))push(from+2,{rookFrom:from+3,rookTo:from+1});
    if(s.rights.includes(rights[1])&&b[from-4]===rook&&!b[from-1]&&!b[from-2]&&!b[from-3]&&!attacked(b,from-1,other(side))&&!attacked(b,from-2,other(side)))push(from-2,{rookFrom:from-4,rookTo:from-1});
   }
  }else for(const [dr,dc] of (type==='b'?bishopDirs:type==='r'?rookDirs:kingDirs)){for(let j=1;inside(r+dr*j,c+dc*j);j++)if(!push(idx(r+dr*j,c+dc*j)))break}
 }return out;
}
export function chessApply(s,m){
 const b=[...s.b],p=b[m.from],take=b[m.to]||m.enpassant!==undefined;let rights=s.rights;
 if(p==='K')rights=rights.replace(/[KQ]/g,'');if(p==='k')rights=rights.replace(/[kq]/g,'');
 for(const [square,right,piece] of [[0,'q','r'],[7,'k','r'],[56,'Q','R'],[63,'K','R']])if((m.from===square&&p===piece)||(m.to===square&&b[m.to]===piece))rights=rights.replace(right,'');
 b[m.from]='';b[m.to]=m.promotion?(s.turn==='w'?m.promotion.toUpperCase():m.promotion):p;
 if(m.enpassant!==undefined)b[m.enpassant]='';
 if(m.rookFrom!==undefined){b[m.rookTo]=b[m.rookFrom];b[m.rookFrom]=''}
 return {b,turn:other(s.turn),rights,ep:m.double?(m.from+m.to)/2:-1,half:p.toLowerCase()==='p'||take?0:s.half+1,full:s.full+(s.turn==='b'?1:0)}
}
export function chessLegal(s){return pseudo(s).filter(m=>!chessCheck(chessApply(s,m),s.turn))}
export function chessKey(s){const ep=s.ep>=0&&chessLegal(s).some(m=>m.enpassant!==undefined)?s.ep:-1;return s.b.map(x=>x||'.').join('')+'|'+s.turn+'|'+s.rights+'|'+ep}
export function chessResult(s,moves=chessLegal(s)){
 if(!moves.length)return chessCheck(s)?(s.turn==='w'?'loss':'win'):'draw';
 if(s.half>=100)return 'draw';
 const nonKing=s.b.map((p,i)=>({p,i})).filter(x=>x.p&&x.p.toLowerCase()!=='k');
 if(!nonKing.length||(nonKing.length===1&&/[bn]/i.test(nonKing[0].p)))return 'draw';
 if(nonKing.every(x=>x.p.toLowerCase()==='b')&&new Set(nonKing.map(x=>(row(x.i)+col(x.i))%2)).size===1)return 'draw';
 return null;
}
const weights={p:100,n:320,b:330,r:500,q:900,k:0};
function chessEval(s){
 let score=0;for(let i=0;i<64;i++){let p=s.b[i];if(!p)continue;const t=p.toLowerCase(),sign=color(p)==='b'?1:-1,central=7-(Math.abs(row(i)-3.5)+Math.abs(col(i)-3.5));score+=sign*(weights[t]+(t==='n'||t==='b'?central*5:t==='p'?((sign===1?row(i):7-row(i))*7+central*2):central));}return score;
}
export function chessBot(s,level='normal',rng=Math.random){
 const ms=chessLegal(s);if(!ms.length)return null;if(level==='easy'&&rng()<.32)return ms[Math.floor(rng()*ms.length)];
 let best=-Infinity,pick=ms[0];for(const m of ms){const next=chessApply(s,m),reply=chessLegal(next);let value;
 if(!reply.length)value=chessCheck(next)?99999:0;
 else if(level==='easy')value=chessEval(next);
 else{value=Infinity;for(const r of reply){const child=chessApply(next,r);const v=chessEval(child);if(v<value)value=v}}
 value+=rng()*.9;if(value>best){best=value;pick=m}}
 return pick;
}
// Turkish draughts: orthogonal moves, mandatory maximum capture, king flies.
export function damaStart(){return {b:Array.from({length:64},(_,i)=>[1,2].includes(row(i))?'b':[5,6].includes(row(i))?'w':''),turn:'w',half:0}}
const team=p=>p?p.toLowerCase():null, damaDirs=side=>[[side==='w'?-1:1,0],[0,-1],[0,1]];
function damaJumps(b,at,side,prev=null){
 const p=b[at],king=p===p.toUpperCase(),out=[];
 for(const [dr,dc] of (king?rookDirs:damaDirs(side))){
  if(prev&&prev[0]===-dr&&prev[1]===-dc)continue;
  let r=row(at)+dr,c=col(at)+dc,captured=-1;
  while(inside(r,c)){const i=idx(r,c),there=b[i];
   if(there){if(team(there)===side||captured>=0)break;captured=i}
   else if(captured>=0){out.push({to:i,captured,dir:[dr,dc]});if(!king)break}
   else if(!king)break;
   r+=dr;c+=dc;
  }
 }
 return out;
}
function collectDama(b,at,side,path,captures,prev,out){
 const jumps=damaJumps(b,at,side,prev);
 if(!jumps.length){if(captures.length)out.push({from:path[0],path,captures});return}
 for(const jump of jumps){const next=[...b];next[jump.to]=next[at];next[at]='';next[jump.captured]='';collectDama(next,jump.to,side,[...path,jump.to],[...captures,jump.captured],jump.dir,out)}
}
export function damaMoves(s){
 const b=s.b,out=[];for(let i=0;i<64;i++)if(team(b[i])===s.turn)collectDama(b,i,s.turn,[i],[],null,out);
 if(out.length){const max=Math.max(...out.map(x=>x.captures.length));return out.filter(x=>x.captures.length===max)}
 for(let from=0;from<64;from++){const p=b[from];if(team(p)!==s.turn)continue;const king=p===p.toUpperCase();
 for(const [dr,dc] of (king?rookDirs:damaDirs(s.turn))){for(let d=1;inside(row(from)+dr*d,col(from)+dc*d);d++){const to=idx(row(from)+dr*d,col(from)+dc*d);if(b[to])break;out.push({from,path:[from,to],captures:[]});if(!king)break}}}
 return out;
}
export function damaApply(s,m){const b=[...s.b],from=m.from,to=m.path.at(-1),p=b[from];b[from]='';for(const x of m.captures)b[x]='';const crown=p===p.toLowerCase()&&row(to)===(s.turn==='w'?0:7);b[to]=crown?p.toUpperCase():p;return {b,turn:other(s.turn),half:m.captures.length||crown?0:s.half+1}}
export function damaBot(s,rng=Math.random){const ms=damaMoves(s);let best=-1e9,pick=ms[0];for(const m of ms){const n=damaApply(s,m),opp=damaMoves(n),score=m.captures.length*22+(n.b[m.path.at(-1)]==='B'&&s.b[m.from]!=='B'?30:0)+row(m.path.at(-1))*1.5-(opp[0]?.captures.length||0)*15+rng()*2;if(score>best){best=score;pick=m}}return pick}
const glyphs={k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'},names={k:'Şah',q:'Vezir',r:'Kale',b:'Fil',n:'At',p:'Piyon'};
function boardGame(kind){
 const chess=kind==='satranc',ui=initUI(kind),frame=make('div','ng-board-frame'),board=make('div','ng-board');
 board.setAttribute('aria-label',chess?'Satranç tahtası':'Türk daması tahtası');frame.append(board);
 let s,selected=-1,last=[],version=0,busy=false,over=false,level='normal',promotion='q',chain=null,repetitions=new Map(),moves=[],count=0;
 const newBoard=()=>{ui.stage.replaceChildren(frame);version++;s=chess?chessStart():damaStart();selected=-1;last=[];busy=over=false;chain=null;count=0;repetitions=new Map();remember();render();};
 function remember(){const k=chess?chessKey(s):s.b.map(x=>x||'.').join('')+'|'+s.turn;repetitions.set(k,(repetitions.get(k)||0)+1);return repetitions.get(k)}
 function finish(result,detail){over=true;busy=false;ui.info(detail);ui.play(result==='win'?'win':result==='loss'?'loss':'guess');ui.result(result==='win'?'Kazandın!':result==='loss'?'Rakip kazandı':'Berabere',detail,newBoard)}
 function afterMove(m){
  const old=s;const capture=chess?!!(s.b[m.to]||m.enpassant!==undefined):m.captures.length>0;s=chess?chessApply(s,m):damaApply(s,m);
  last=chess?[m.from,m.to]:[m.from,m.path.at(-1)];selected=-1;chain=null;count++;ui.play(capture?'hit':'piece');
  const rep=remember();render();
  const result=chess?chessResult(s,moves):!moves.length?(s.turn==='w'?'loss':'win'):s.half>=60?'draw':null;
  if(result||rep>=3){finish(result||'draw',result==='draw'||rep>=3?'Oyun berabere sona erdi.':chess?'Şah mat.':'Rakibin geçerli hamlesi kalmadı.');return}
  if(s.turn==='b'){
   busy=true;ui.info('Rakip düşünüyor…');const v=version;
   setTimeout(()=>{if(v!==version||over)return;const ai=chess?chessBot(s,level):damaBot(s);busy=false;if(ai)afterMove(ai)},350);
  }
 }
 function displayState(){if(!chain)return s.b;const b=[...s.b],m=chain.options[0];let at=m.from;for(let k=0;k<chain.step;k++){b[m.path[k+1]]=b[at];b[at]='';if(m.captures[k]!==undefined)b[m.captures[k]]='';at=m.path[k+1]}return b}
 function choose(i){
  if(busy||over||s.turn!=='w')return;
  if(chess){
   const legal=moves.filter(m=>m.from===selected&&m.to===i);
   if(legal.length){afterMove(legal.find(x=>x.promotion===promotion)||legal[0]);return}
   if(color(s.b[i])==='w'&&moves.some(m=>m.from===i)){selected=i;render();return}
  }else if(chain){
   const opts=chain.options.filter(m=>m.path[chain.step+1]===i);if(!opts.length)return;
   chain={options:opts,step:chain.step+1};selected=i;ui.play('hit');
   if(chain.step===opts[0].path.length-1){afterMove(opts[0]);return}render();return;
  }else{
   const legal=moves.filter(m=>m.from===selected&&m.path[1]===i);
   if(legal.length){if(legal[0].path.length===2){afterMove(legal[0]);return}
    chain={options:legal,step:1};selected=i;ui.play('hit');render();return}
   if(team(s.b[i])==='w'&&moves.some(m=>m.from===i)){selected=i;render();return}
  }
  if(chess||!chain){selected=-1;render()}
 }
 function render(){
  moves=chess?chessLegal(s):damaMoves(s);
  const b=displayState(),target=new Set(chess?moves.filter(m=>m.from===selected).map(m=>m.to):chain?chain.options.map(m=>m.path[chain.step+1]):moves.filter(m=>m.from===selected).map(m=>m.path[1]));
  const focus=document.activeElement?.dataset?.square;
  const frag=document.createDocumentFragment();b.forEach((p,i)=>{const el=make('button','ng-square'+((row(i)+col(i))%2?' dark':'')+(i===selected?' selected':'')+(last.includes(i)?' last':'')+(target.has(i)?(p?' capture':' target'):''));
   el.type='button';el.dataset.square=i;el.setAttribute('aria-label',xy(i)+(p?' '+(chess?(color(p)==='w'?'Beyaz ':'Siyah ')+names[p.toLowerCase()]:(team(p)==='w'?'Beyaz ':'Siyah ')+(p===p.toUpperCase()?'dama':'taş')):' boş'));
   if(p){const white=chess?color(p)==='w':team(p)==='w';el.append(make('span',(chess?'ng-chessman':'ng-draught')+(white?' white':' black'),chess?glyphs[p.toLowerCase()]:(p===p.toUpperCase()?'♛':'')))}
   if(row(i)===7||col(i)===0)el.append(make('span','ng-coordinate',row(i)===7?'abcdefgh'[col(i)]:String(8-row(i))));
   frag.append(el)});board.replaceChildren(frag);if(focus!==undefined)board.querySelector('[data-square="'+focus+'"]')?.focus({preventScroll:true});
  ui.setStats([['Sen',chess?'Beyaz':String(b.filter(x=>team(x)==='w').length)+' taş'],['Hamle',String(count)],['Rakip',chess?'Siyah':String(b.filter(x=>team(x)==='b').length)+' taş']]);
  ui.info(s.turn==='b'?'Rakibin sırası…':chain?'Taş almaya devam et.':chess?(chessCheck(s)?'Şah altındasın! Geçerli bir hamle seç.':'Sıra sende. Taşını seç veya sürükle.'):(moves[0]?.captures.length?'En çok taşı alman gerekiyor.':'Sıra sende. Taşını seç veya sürükle.'));
 }
 boardInput(board,choose,i=>!busy&&!over&&s.turn==='w'&&(chess?color(s.b[i])==='w':chain?i===selected:team(s.b[i])==='w'));
 if(chess)ui.setControls(ui.select('Rakip',[['easy','Kolay'],['normal','Normal']],v=>level=v,level),ui.select('Terfi',[['q','Vezir'],['r','Kale'],['b','Fil'],['n','At']],v=>promotion=v,promotion));
 ui.restart(newBoard);newBoard();
}
if(typeof document!=='undefined'){const kind=document.body.dataset.game;if(['satranc','turk-damasi'].includes(kind))boardGame(kind)}
