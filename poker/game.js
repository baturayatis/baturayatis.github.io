(function(root){
"use strict";
const C=typeof module!=="undefined"&&module.exports?require("../assets/kart-oyunlari/core.js"):root.Cards;
const BB=10,SB=5,streetNames=["İlk tur","Flop","Turn","River"];
class Poker{
constructor(){this.reset()}
reset(){this.seats=["Sen","Defne","Deniz","Aras"].map(label=>({label,stack:1000,hole:[],round:0,total:0,folded:false,out:false,action:"",rank:null}));this.button=-1;this.turn=-1;this.street=0;this.board=[];this.phase="idle";this.pending=new Set();this.acted=new Map();this.current=0;this.lastRaise=BB;this.history=[];this.winners=[];this.paid=[0,0,0,0];this.lastPot=0;this.rounds=0;this.wins=0;this.showdown=false}
nextSeat(i,pred){for(let n=1;n<=this.seats.length;n++){let j=(i+n+this.seats.length)%this.seats.length;if(pred(j))return j}return -1}
live(i){let s=this.seats[i];return !s.out&&!s.folded}
actionable(i){return this.live(i)&&this.seats[i].stack>0}
get active(){return this.seats.map((_,i)=>i).filter(i=>this.live(i))}
get actors(){return this.seats.map((_,i)=>i).filter(i=>this.actionable(i))}
get pot(){return this.seats.reduce((a,s)=>a+s.total,0)}
log(i,msg){this.history.push({i,msg});this.history=this.history.slice(-12);this.seats[i].action=msg}
commit(i,n){const s=this.seats[i],a=Math.max(0,Math.min(n,s.stack));s.stack-=a;s.round+=a;s.total+=a;return a}
start(){
 if(!["idle","over"].includes(this.phase)||this.seats[0].stack<=0||this.seats.filter(s=>s.stack>0).length<2)return false;
 this.openingStack=this.seats[0].stack;this.shoe=C.deck();this.board=[];this.street=0;this.showdown=false;this.winners=[];this.paid=[0,0,0,0];this.lastPot=0;this.history=[];this.pending=new Set();this.acted=new Map();this.lastRaise=BB;
 for(const s of this.seats){s.out=s.stack<=0;s.folded=s.out;s.hole=[];s.round=0;s.total=0;s.action=s.out?"Elendi":"";s.rank=null}
 this.button=this.nextSeat(this.button,i=>!this.seats[i].out);
 const playing=this.active,small=playing.length===2?this.button:this.nextSeat(this.button,i=>this.live(i)),big=this.nextSeat(small,i=>this.live(i));
 for(let k=0;k<2;k++){let i=this.button;for(let j=0;j<playing.length;j++){i=this.nextSeat(i,q=>this.live(q));this.seats[i].hole.push(this.shoe.pop())}}
 this.commit(small,SB);this.log(small,"Küçük kör");this.commit(big,BB);this.log(big,"Büyük kör");this.current=BB;
 this.pending=new Set(this.actors);this.phase="playing";this.turn=this.nextSeat(big,i=>this.pending.has(i));this.prune();return true
}
prune(){
 for(const i of [...this.pending])if(!this.actionable(i))this.pending.delete(i);
 const actors=this.actors;
 if(actors.length===1){const i=actors[0],high=Math.max(0,...this.active.filter(j=>j!==i).map(j=>this.seats[j].round));if(this.seats[i].round>=high)this.pending.delete(i)}
 if(this.turn<0||!this.pending.has(this.turn))this.turn=this.nextSeat(this.turn,i=>this.pending.has(i))
}
legal(i){
 if(this.phase!=="playing"||i!==this.turn||!this.pending.has(i)||!this.actionable(i))return null;
 const s=this.seats[i],actors=this.actors,other=actors.some(j=>j!==i);const actual=other?this.current:Math.max(0,...this.active.filter(j=>j!==i).map(j=>this.seats[j].round));
 const call=Math.min(s.stack,Math.max(0,actual-s.round)),cap=s.stack+s.round,canRaise=other&&(!this.acted.has(i)||this.current-this.acted.get(i)>=this.lastRaise)&&cap>this.current,minTo=Math.min(cap,this.current+this.lastRaise);
 return {call,cap,canRaise,minTo,canAllIn:call===s.stack||canRaise,current:this.current}
}
act(i,kind,target){
 const L=this.legal(i);if(!L)return null;const s=this.seats[i],before=s.stack;
 if(kind==="fold"){s.folded=true;this.log(i,"Çekildi")}
 else if(kind==="call"){const a=this.commit(i,L.call);this.log(i,a?(s.stack===0?"All-in "+a:"Gördü "+a):"Pas geçti")}
 else if(kind==="raise"){
   if(!L.canRaise||!Number.isInteger(target)||target<L.minTo||target>L.cap||target<=this.current)return null;
   const inc=target-this.current;this.commit(i,target-s.round);this.current=target;
   if(inc>=this.lastRaise){this.lastRaise=inc;this.acted=new Map();this.pending=new Set(this.actors.filter(j=>j!==i))}
   else for(const j of this.actors)if(j!==i&&this.seats[j].round<this.current)this.pending.add(j);
   this.log(i,s.stack===0?"All-in "+target:"Artırdı "+target)
 }else return null;
 this.pending.delete(i);this.acted.set(i,this.current);this.turn=this.nextSeat(i,j=>this.pending.has(j));this.prune();return{amount:before-s.stack}
}
advance(){
 if(this.phase!=="playing")return "over";
 if(this.active.length===1){this.resolve(false);return "over"}
 this.prune();if(this.pending.size&&this.turn>=0)return "turn";
 if(this.street===3){this.resolve(true);return "over"}
 this.street++;this.shoe.pop();const take=this.street===1?3:1;for(let i=0;i<take;i++)this.board.push(this.shoe.pop());
 for(const s of this.seats){s.round=0;if(!s.folded&&s.stack>0)s.action=""}
 this.current=0;this.lastRaise=BB;this.acted=new Map();this.pending=new Set(this.actors);this.turn=this.nextSeat(this.button,i=>this.pending.has(i));this.prune();return "street"
}
resolve(showdown){
 if(this.phase!=="playing")return;const active=this.active,pot=this.pot,paid=[0,0,0,0],won=new Set();this.showdown=showdown;this.lastPot=pot;
 if(!showdown){const i=active[0];paid[i]=pot;won.add(i)}
 else{
   for(const i of active)this.seats[i].rank=C.evaluate(this.seats[i].hole.concat(this.board));
   const levels=[...new Set(this.seats.map(s=>s.total).filter(n=>n>0))].sort((a,b)=>a-b);let prev=0;
   for(const level of levels){const contributors=this.seats.map((s,i)=>s.total>=level?i:-1).filter(i=>i>=0),amt=(level-prev)*contributors.length;prev=level;const eligible=contributors.filter(i=>this.live(i));
     if(!eligible.length){for(const i of contributors)paid[i]+=amt/contributors.length;continue}
     let best=this.seats[eligible[0]].rank;for(const i of eligible)if(C.compare(this.seats[i].rank,best)>0)best=this.seats[i].rank;
     let w=eligible.filter(i=>C.compare(this.seats[i].rank,best)===0);w.sort((a,b)=>((a-this.button+3)%4)-((b-this.button+3)%4));const q=Math.floor(amt/w.length),r=amt%w.length;
     w.forEach((i,j)=>{paid[i]+=q+(j<r?1:0);if(contributors.length>1)won.add(i)})
   }
 }
 this.paid=paid;this.winners=[...won];for(let i=0;i<4;i++){this.seats[i].stack+=paid[i];if(paid[i])this.seats[i].action="+"+paid[i]+" jeton";this.seats[i].round=0;this.seats[i].total=0}
 this.pending.clear();this.turn=-1;this.phase="over";this.rounds++;if(this.winners.includes(0))this.wins++;
}
bot(i){const l=this.legal(i),s=this.seats[i];if(!l)return null;const [a,b]=s.hole;let strength;
 if(!this.board.length){strength=(a.r+b.r-4)/24*.65+(a.r===b.r?.29:0)+(a.s===b.s?.08:0)+(Math.abs(a.r-b.r)<=2?.06:0)}
 else {const rank=C.evaluate(s.hole.concat(this.board));strength=Math.min(1,rank[0]*.14+(rank[1]||2)/14*.17+.12)}
 const chance=C.randomInt(100)/100,pressure=l.call/Math.max(1,s.stack+l.call);
 if(l.call>0&&strength+chance*.19<.27+pressure*.55&&l.call>BB)return {kind:"fold"};
 if(l.canRaise&&strength+chance*.17>.67&&C.randomInt(100)<(strength>.85?64:32)){const aim=Math.min(l.cap,Math.max(l.minTo,l.current+Math.ceil(Math.max(BB,this.pot*.36)/5)*5));return{kind:"raise",target:aim}}
 return {kind:"call"}
}
}
if(typeof module!=="undefined"&&module.exports){module.exports=Poker;return}
const $=id=>document.getElementById(id),G=new Poker(),fmt=C.fmt;let busy=false,revealed=false,raiseTarget=20;
function status(a,b){AtisGameResult.clear($("status"));$("status").textContent=a;$("detail").textContent=b}
function potChips(n){const el=$("potChips");el.replaceChildren();let left=n;for(const v of [100,50,25,10,5])while(left>=v&&el.children.length<6){el.append(C.chipEl(v,true));left-=v}if(left&&el.children.length<6)el.append(C.chipEl(left,true))}
function render(opts={}){
 $("bank").textContent=fmt(G.seats[0].stack);$("potValue").textContent=fmt(G.phase==="over"?G.lastPot:G.pot);potChips(G.phase==="over"?G.lastPot:G.pot);$("stage").textContent=G.phase==="over"?(G.showdown?"Kartlar açıldı":"El tamamlandı"):streetNames[G.street]||"El başlıyor";
 $("rounds").textContent=G.rounds;$("wins").textContent=G.wins;
 G.seats.forEach((s,i)=>{const el=$("seat"+i);el.classList.toggle("active",G.phase==="playing"&&G.turn===i);el.classList.toggle("folded",s.folded||s.out);el.classList.toggle("winner",G.phase==="over"&&G.winners.includes(i));el.children[0].classList.toggle("hidden",i!==G.button);el.children[2].textContent=fmt(s.stack)+" jeton";const hole=opts.holeLimit===undefined?s.hole:s.hole.slice(0,opts.holeLimit);C.cardRow(el.children[3],hole,hole.map(()=>i!==0&&!(G.phase==="over"&&G.showdown&&!s.folded)),s.out?0:2);el.children[4].textContent=s.action;el.children[5].textContent=s.round?fmt(s.round)+" masada":"";el.children[6].textContent=G.phase==="over"&&s.rank?C.names[s.rank[0]]:(s.out?"Elendi":"")});
 C.cardRow($("community"),opts.boardLimit===undefined?G.board:G.board.slice(0,opts.boardLimit),[],5);
 const me=G.seats[0];$("rank").textContent=me.hole.length===2?(G.board.length>=3?C.names[C.evaluate(me.hole.concat(G.board))[0]]:(me.hole[0].r===me.hole[1].r?"Bir çift":"İki kapalı kart")):"—";
 const legal=!busy?G.legal(0):null,end=G.phase==="over";
 $("actions").classList.toggle("hidden",end);$("next").classList.toggle("hidden",!end);$("next").textContent=me.stack===0||G.seats.filter(s=>s.stack>0).length<2?"Yeni masa":"Yeni el";$("next").disabled=busy;$("reset").disabled=busy||G.phase==="playing";
 $("fold").disabled=!legal;$("call").disabled=!legal;$("raise").disabled=!legal?.canRaise;$("allin").disabled=!legal?.canAllIn;$("raiseRange").disabled=!legal?.canRaise;
 $("call").textContent=legal?(legal.call?"Gör · "+fmt(legal.call):"Pas geç"):"Gör";
 if(legal?.canRaise){raiseTarget=Math.max(legal.minTo,Math.min(legal.cap,raiseTarget));$("raiseRange").min=legal.minTo;$("raiseRange").max=legal.cap;$("raiseRange").value=raiseTarget;$("raiseValue").textContent=fmt(raiseTarget);$("raise").textContent="Artır · "+fmt(raiseTarget)}else{$("raiseValue").textContent="—";$("raise").textContent="Artır"}
 const list=$("history");list.replaceChildren();if(!G.history.length){const d=document.createElement("p");d.className="description";d.textContent="İlk hamle burada görünür.";list.append(d)}else G.history.slice(-5).reverse().forEach(x=>{const row=document.createElement("div");row.className="history-row";const a=document.createElement("span");a.textContent=G.seats[x.i].label;const b=document.createElement("b");b.textContent=x.msg;row.append(a,b);list.append(row)})
}
async function newHand(){if(busy)return;if(!G.start()){G.reset();G.start()}busy=true;revealed=false;raiseTarget=20;$("notice").classList.add("hidden");status("Kartlar dağıtılıyor","Her oyuncuya iki kapalı kart.");render({holeLimit:0});for(let n=1;n<=2;n++){await C.sleep(250);render({holeLimit:n});C.play("deal")}await C.sleep(160);await advance()}
async function advance(){
 busy=true;
 while(true){
   const r=G.advance();
   if(r==="over"){busy=false;const me=G.winners.includes(0),paid=G.paid[0];const names=G.winners.map(i=>G.seats[i].label).join(", ");status("El tamamlandı",names?names+(G.winners.length>1?" potu paylaştı.":" potu kazandı."):"Pot dağıtıldı.");$("notice").classList.remove("hidden");C.notify($("notice"),paid?("Sana "+fmt(paid)+" jeton döndü."):"Yeni el ile devam edebilirsin.",me?"win":"");const net=G.seats[0].stack-G.openingStack;AtisGameResult.show($("status"),G.seats[0].folded?"loss":net>0?"win":net<0||!me?"loss":"draw","El sonucu · "+(net>0?"+":"")+fmt(net)+" sanal jeton");if(me)C.play("win");render();return}
   if(r==="street"){let from=G.street===1?0:G.board.length-1;status(streetNames[G.street],"Ortak kartlar açılıyor.");render({boardLimit:from});for(let n=from+1;n<=G.board.length;n++){await C.sleep(250);render({boardLimit:n});C.play("deal")}await C.sleep(150);continue}
   if(G.turn===0){busy=false;raiseTarget=G.current+G.lastRaise;const l=G.legal(0);status("Sıra sende",l?.call?"Gör, artır veya çekil.":"Pas geçebilir veya artırabilirsin.");render();return}
   const i=G.turn;status(G.seats[i].label+" düşünüyor","Rakibin karar veriyor.");render();await C.sleep(530+C.randomInt(330));const a=G.bot(i)||{kind:"call"};const res=G.act(i,a.kind,a.target);if(!res){const fallback=G.act(i,"call");if(!fallback)throw Error("No valid bot action")}if(res?.amount>0){C.chipFly($("seat"+i),$("pot"),res.amount);C.play("chip")}render();await C.sleep(220)
 }
}
async function human(kind){if(busy)return;const legal=G.legal(0);if(!legal)return;let k=kind,t=raiseTarget;if(kind==="allin"){if(legal.call===G.seats[0].stack)k="call";else{k="raise";t=legal.cap}}const res=G.act(0,k,t);if(!res)return;busy=true;if(res.amount){C.chipFly($("seat0"),$("pot"),res.amount);C.play("chip")}render();await C.sleep(180);await advance()}
for(const k of ["fold","call","raise","allin"])$(k).onclick=()=>human(k);
$("raiseRange").oninput=e=>{raiseTarget=Number(e.target.value);$("raiseValue").textContent=fmt(raiseTarget);$("raise").textContent="Artır · "+fmt(raiseTarget)};
$("next").onclick=newHand;$("reset").onclick=()=>{if(busy||G.phase==="playing"||!confirm("Tüm sanal jetonları sıfırla ve yeni masaya otur?"))return;G.reset();newHand()};
render();setTimeout(newHand,C.reduced?50:450);
})(typeof globalThis!=="undefined"?globalThis:this);
