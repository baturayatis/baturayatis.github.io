import {initUI,make,button,shuffle} from './ui.mjs?v=result1';
export const suits=['C','D','H','S'];
const suitNames={C:'Sinek',D:'Karo',H:'Kupa',S:'Maça'}, symbols={C:'♣',D:'♦',H:'♥',S:'♠'};
const rankName=r=>({14:'A',13:'K',12:'Q',11:'J',10:'T'}[r]||String(r));
export const deck=()=>suits.flatMap(s=>Array.from({length:13},(_,i)=>({s,r:i+2,id:rankName(i+2)+s})));
export const sortHand=hand=>hand.sort((a,b)=>suits.indexOf(a.s)-suits.indexOf(b.s)||b.r-a.r);
const cardLabel=c=>suitNames[c.s]+' '+({14:'As',13:'Papaz',12:'Kız',11:'Vale'}[c.r]||c.r);
function card(c,action,disabled=false,animated=false){
 const el=action?button('',action,'ng-card'):make('div','ng-card');if(animated)el.classList.add('dealt');
 if(action){el.disabled=disabled;el.setAttribute('aria-label',cardLabel(c));el.title=cardLabel(c)}
 if(!c){el.classList.add('back');el.textContent='✧';return el}
 const img=make('img');img.src='/solitaire/cards/'+c.id+'.svg';img.alt=action?'':cardLabel(c);img.draggable=false;el.append(img);return el;
}
const players=['Sen','Deniz','Ece','Mert'];
function seat(i,subtitle,active){const el=make('div','ng-seat'+(active?' active':''));el.append(make('span','ng-avatar',players[i][0]),make('strong','',players[i]),make('span','',subtitle));return el}
function buildTable(ui){const table=make('div','ng-card-table'),opponents=make('div','ng-opponents'),center=make('div','ng-center-cards'),info=make('div','ng-trick-info'),hand=make('div','ng-hand');table.append(opponents,center,info,hand);ui.stage.replaceChildren(table);return {table,opponents,center,info,hand}}
export function dealBatak(rng=Math.random){const d=shuffle(deck(),rng);return Array.from({length:4},(_,i)=>sortHand(d.slice(i*13,i*13+13)))}
export function trickWinner(trick,trump){if(!trick.length)return -1;const led=trick[0].card.s;let best=trick[0];for(const p of trick.slice(1)){const a=p.card,b=best.card;if(a.s===b.s?a.r>b.r:a.s===trump&&b.s!==trump||(b.s!==trump&&a.s===led&&b.s!==led))best=p}return best.seat}
export function batakLegal(hand,trick,trump,broken){
 if(!trick.length){const normal=hand.filter(c=>c.s!==trump);return !broken&&normal.length?normal:hand}
 const led=trick[0].card.s,w=trick.find(x=>x.seat===trickWinner(trick,trump)).card,follow=hand.filter(c=>c.s===led);
 if(follow.length){const high=w.s===led?follow.filter(c=>c.r>w.r):[];return high.length?high:follow}
 const trumps=hand.filter(c=>c.s===trump);if(trumps.length){const high=w.s===trump?trumps.filter(c=>c.r>w.r):[];return high.length?high:trumps}
 return hand;
}
export function batakScore(tricks,bidder,bid){return tricks.map((n,i)=>i===bidder?(n>=bid?10*bid+n-bid:-10*bid):(n===0?-10*bid:n))}
function estimate(hand){let best={s:'S',bid:0};for(const s of suits){const tr=hand.filter(c=>c.s===s);let strength=tr.length*.52+tr.filter(c=>c.r>=11).length*.5+hand.filter(c=>c.s!==s&&c.r>=13).reduce((a,c)=>a+(c.r===14?.88:.34),0);const bid=Math.min(13,Math.floor(strength));if(bid>best.bid)best={s,bid}}return best}
export function batakBot(hand,trick,trump,broken){const legal=batakLegal(hand,trick,trump,broken);const sorted=[...legal].sort((a,b)=>a.r-b.r);if(!trick.length)return [...legal].sort((a,b)=>(b.r+(b.s===trump?2:0))-(a.r+(a.s===trump?2:0)))[0];const win=sorted.find(c=>trickWinner([...trick,{seat:4,card:c}],trump)===4);return win||sorted[0]}
function batak(){
 const ui=initUI('batak');let t,hand,score,dealer,round,auction,bidder,bid,trump,broken,trick,tricks,turn,phase,serial=0,lastWinner=-1,roundEnd=false;
 function restart(){serial++;score=[0,0,0,0];dealer=3;round=0;t=buildTable(ui);newRound()}
 function newRound(){serial++;round++;dealer=(dealer+1)%4;hand=dealBatak();auction={active:[true,true,true,true],highest:4,bidder:-1,turn:(dealer+1)%4};bidder=-1;bid=0;trump=null;broken=false;trick=[];tricks=[0,0,0,0];turn=auction.turn;phase='bid';roundEnd=false;lastWinner=-1;render();scheduleBid()}
 function render(){const playerTurn=phase==='play'&&turn===0&&!roundEnd;
  t.opponents.replaceChildren(...[1,2,3].map(i=>seat(i,phase==='bid'?score[i]+' p · '+(auction.active[i]?'İhale':'Pas'):score[i]+' p · '+tricks[i]+' el · '+hand[i].length+' kart',(phase==='bid'?auction.turn:turn)===i&&!roundEnd)));
  const played=trick.map(x=>{const p=make('div','ng-played');p.append(card(x.card,null,false,true),make('span','',players[x.seat]));return p});
  if(!played.length){const msg=make('div','ng-trump',trump?'Koz '+symbols[trump]:'İhale');played.push(msg)}
  t.center.replaceChildren(...played);
  t.info.textContent=phase==='bid'?(auction.bidder<0?'En düşük teklif 5':players[auction.bidder]+' · '+auction.highest):trump?'Koz '+suitNames[trump]+' · '+(13-tricks.reduce((a,b)=>a+b,0))+' el kaldı':'Koz seçimi';
  const eligible=playerTurn?new Set(batakLegal(hand[0],trick,trump,broken).map(c=>c.id)):new Set();
  t.hand.replaceChildren(...hand[0].map(c=>card(c,()=>playCard(0,c),!eligible.has(c.id))));
  ui.setStats([['Tur',round+'/5'],['Sen',score[0]+' puan'],['Aldığın',tricks[0]+' el'],['İhale',bidder<0?'—':players[bidder]+' '+bid]]);
  if(roundEnd)return;
  if(phase==='bid'){
   ui.info(auction.turn===0?'İhaleye katıl veya pas geç.':players[auction.turn]+' teklifini düşünüyor…');
   if(auction.turn===0){
    const vals=Array.from({length:Math.max(0,13-auction.highest)},(_,i)=>[String(auction.highest+i+1),String(auction.highest+i+1)]);
    let selected=vals[0]?.[0];
    if(vals.length){const sel=ui.select('Teklif',vals,v=>selected=v,selected);ui.setControls(sel,button('Teklif ver',()=>bidAction(0,Number(selected)),'ng-primary'),button('Pas',()=>bidAction(0,0)))}
    else ui.setControls(button('Pas',()=>bidAction(0,0)));
   }else ui.setControls();
  }else if(phase==='trump'){
   ui.info(bidder===0?'İhaleyi aldın. Kozunu seç.':players[bidder]+' koz seçiyor…');
   ui.setControls(...(bidder===0?suits.map(s=>button(symbols[s]+' '+suitNames[s],()=>startPlay(s),'ng-primary')):[]));
  }else{ui.setControls();ui.info(turn===0?'Sıra sende. Açık kartlardan birini oyna.':players[turn]+' kart oynuyor…')}
 }
 function scheduleBid(){if(phase!=='bid'||auction.turn===0)return;const v=serial;setTimeout(()=>{if(v!==serial||phase!=='bid')return;const seat=auction.turn,want=estimate(hand[seat]).bid,next=auction.highest+1;bidAction(seat,want>=next?next:0)},450)}
 function bidAction(seat,amount){
  if(phase!=='bid'||auction.turn!==seat||!auction.active[seat])return;
  if(amount){if(amount<=auction.highest||amount>13)return;auction.highest=amount;auction.bidder=seat;ui.play('card')}else{auction.active[seat]=false;ui.play('key')}
  const active=auction.active.filter(Boolean).length;
  if(active===0||(active===1&&auction.bidder>=0)){
   bidder=auction.bidder<0?dealer:auction.bidder;bid=auction.bidder<0?4:auction.highest;phase='trump';render();if(bidder!==0){const v=serial;setTimeout(()=>{if(v===serial&&phase==='trump')startPlay(estimate(hand[bidder]).s)},450)}return
  }
  let next=seat;do{next=(next+1)%4}while(!auction.active[next]||next===auction.bidder&&active>1);
  auction.turn=next;render();scheduleBid()
 }
 function startPlay(s){if(phase!=='trump'||!suits.includes(s))return;trump=s;turn=bidder;phase='play';ui.play('cardDraw');render();scheduleCard()}
 function scheduleCard(){if(phase!=='play'||roundEnd||turn===0)return;const v=serial;setTimeout(()=>{if(serial!==v||roundEnd||phase!=='play')return;const c=batakBot(hand[turn],trick,trump,broken);if(c)playCard(turn,c)},450)}
 function playCard(i,c){
  if(phase!=='play'||roundEnd||turn!==i||!batakLegal(hand[i],trick,trump,broken).some(x=>x.id===c.id))return;
  hand[i]=hand[i].filter(x=>x.id!==c.id);if(c.s===trump)broken=true;trick.push({seat:i,card:c});ui.play('card');
  if(trick.length===4){lastWinner=trickWinner(trick,trump);turn=-1;render();ui.info(players[lastWinner]+' eli aldı.');const v=serial;setTimeout(()=>{if(v!==serial)return;tricks[lastWinner]++;trick=[];turn=lastWinner;ui.play('tileDraw');if(!hand.some(h=>h.length)){endRound();return}render();scheduleCard()},850);return}
  turn=(i+1)%4;render();scheduleCard();
 }
 function endRound(){roundEnd=true;const delta=batakScore(tricks,bidder,bid);score=score.map((n,i)=>n+delta[i]);render();ui.info('Tur bitti · '+players.map((p,i)=>p+': '+(delta[i]>=0?'+':'')+delta[i]).join(' / '));ui.setControls();
  if(round>=5){const best=Math.max(...score),wins=score[0]===best,tie=score.filter(x=>x===best).length>1;ui.play(wins&&!tie?'win':wins?'guess':'loss');ui.result(wins&&!tie?'win':wins?'draw':'loss',players.map((p,i)=>p+' '+score[i]).join(' · '),restart)}
  else{ui.roundResult(bidder===0?(tricks[0]>=bid?'win':'loss'):'info',bidder===0?(tricks[0]>=bid?'İHALEYİ KAZANDIN!':'İHALEYİ KAYBETTİN'):'TUR BİTTİ','Sen: '+tricks[0]+' el · '+(delta[0]>=0?'+':'')+delta[0]+' puan');ui.play(delta[0]>0?'correct':'loss');ui.setControls(button('Sonraki tur',newRound,'ng-primary'))}
 }
 ui.restart(restart);restart();
}
// Traditional two-player Pişti, rounds until 101.
export function pistiCreate(rng=Math.random){const stock=shuffle(deck(),rng),pile=stock.splice(0,4);if(pile[3].r===11){const i=stock.findIndex(c=>c.r!==11);[pile[3],stock[i]]=[stock[i],pile[3]]}
 const hands=[sortHand(stock.splice(0,4)),sortHand(stock.splice(0,4))];return {stock,pile,hands,captured:[[],[]],bonus:[0,0],last:-1,turn:0,ended:false}}
export function pistiPlay(s,seat,id){
 if(s.ended||s.turn!==seat)return null;const c=s.hands[seat].find(c=>c.id===id);if(!c)return null;
 const top=s.pile.at(-1),matched=top&&top.r===c.r, capture=!!top&&(matched||c.r===11),pisti=!!matched&&s.pile.length===1;
 s.hands[seat]=s.hands[seat].filter(x=>x.id!==id);s.pile.push(c);
 if(capture){s.captured[seat].push(...s.pile);s.pile=[];s.last=seat;if(pisti)s.bonus[seat]+=c.r===11?20:10}
 s.turn=1-seat;
 if(!s.hands[0].length&&!s.hands[1].length){if(s.stock.length){s.hands=[sortHand(s.stock.splice(0,4)),sortHand(s.stock.splice(0,4))]}else{if(s.pile.length)s.captured[s.last>=0?s.last:seat].push(...s.pile);s.pile=[];s.ended=true}}
 return {capture,pisti,card:c}
}
export const pistiValue=c=>c.r===14||c.r===11?1:c.s==='C'&&c.r===2?2:c.s==='D'&&c.r===10?3:0;
export function pistiScores(s){return s.captured.map((cards,i)=>cards.reduce((a,c)=>a+pistiValue(c),s.bonus[i])+(cards.length>s.captured[1-i].length?3:0))}
function pistiBot(s){const hand=s.hands[1],top=s.pile.at(-1);const match=top&&hand.find(c=>c.r===top.r);if(match)return match;if(s.pile.length>=3){const jack=hand.find(c=>c.r===11);if(jack)return jack}return [...hand].sort((a,b)=>pistiValue(a)-pistiValue(b)||a.r-b.r)[0]}
function pisti(){
 const ui=initUI('pisti');let t,s,score,round,serial=0,blocked,last,initial=true;
 function restart(){score=[0,0];round=0;t=buildTable(ui);newRound()}
 function newRound(){serial++;round++;s=pistiCreate();s.turn=round%2===1?0:1;blocked=false;last=null;initial=true;render();schedule()}
 function render(){
  t.opponents.replaceChildren(seat(1,s.hands[1].length+' kart',s.turn===1&&!s.ended));
  t.center.replaceChildren();
  if(s.pile.length){const group=make('div','ng-played');group.append(card(s.pile.at(-1)),make('span','',s.pile.length+' kart yerde'));t.center.append(group)}else t.center.append(make('span','ng-trump','Yer boş'));
  if(last){const g=make('div','ng-played');g.append(card(last.card,null,false,true),make('span','',players[last.seat]+' oynadı'));t.center.append(g)}
  t.info.textContent='Deste '+s.stock.length+' kart · Sen '+s.captured[0].length+' kart · Rakip '+s.captured[1].length+' kart';
  t.hand.replaceChildren(...s.hands[0].map(c=>card(c,()=>play(0,c),s.turn!==0||blocked||s.ended)));
  ui.setStats([['El',round],['Sen',score[0]+' / 101'],['Rakip',score[1]+' / 101'],['Pişti puanı',s.bonus[0]]]);
  if(!s.ended)ui.info(s.turn===0?'Sıra sende. Aynı değerde kartla veya vale ile yeri al.':'Rakip kart seçiyor…');
 }
 function schedule(){if(s.turn!==1||s.ended)return;const v=serial;setTimeout(()=>{if(v!==serial||s.ended)return;const c=pistiBot(s);if(c)play(1,c)},550)}
 function play(seat,c){if(blocked||s.ended)return;const r=pistiPlay(s,seat,c.id);if(!r)return;last={card:r.card,seat};initial=false;ui.play(r.pisti?'match':r.capture?'cardDraw':'card');render();if(r.pisti)ui.info(players[seat]+' pişti yaptı!');else if(r.capture)ui.info(players[seat]+' yerdeki kartları aldı.');
  if(s.ended){blocked=true;const delta=pistiScores(s);score=score.map((n,i)=>n+delta[i]);render();ui.info('El bitti · Sen +'+delta[0]+' · Rakip +'+delta[1]);if(Math.max(...score)>=101&&score[0]!==score[1]){const won=score[0]>score[1];ui.play(won?'win':'loss');ui.result(won?'win':'loss',score[0]+' – '+score[1]+' puan',restart)}else{ui.roundResult(delta[0]>delta[1]?'win':delta[0]<delta[1]?'loss':'draw',delta[0]>delta[1]?'ELİ KAZANDIN!':delta[0]<delta[1]?'ELİ KAYBETTİN':'EL BERABERE','Sen +'+delta[0]+' · Rakip +'+delta[1]);ui.setControls(button('Sonraki el',()=>{ui.setControls();newRound()},'ng-primary'))}return}schedule()
 }
 ui.restart(()=>{ui.setControls();restart()});restart()
}
if(typeof document!=='undefined'){const id=document.body.dataset.game;if(id==='batak')batak();if(id==='pisti')pisti()}
