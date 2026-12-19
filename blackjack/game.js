(function(root){
"use strict";
const C=typeof module!=="undefined"&&module.exports?require("../assets/kart-oyunlari/core.js"):root.Cards;
class Blackjack{
constructor(){this.reset()}
reset(){this.bank=1000;this.shoe=C.deck(4);this.hands=[];this.dealer=[];this.active=0;this.phase="bet";this.wins=0;this.rounds=0;this.last=0;this.stake=0}
draw(){if(!this.shoe.length)this.shoe=C.deck(4);return this.shoe.pop()}
begin(w){if(this.phase!=="bet"||w<=0||w>this.bank)return false;if(this.shoe.length<40)this.shoe=C.deck(4);this.bank-=w;const a=this.draw(),b=this.draw(),c=this.draw(),d=this.draw();this.hands=[{cards:[a,c],wager:w,split:false,done:false,result:""}];this.dealer=[b,d];this.active=0;this.phase="play";this.stake=w;return true}
get hand(){return this.hands[this.active]}
get value(){return C.handValue(this.hand?.cards||[])}
canDouble(){return this.phase==="play"&&this.hand.cards.length===2&&!this.hand.done&&this.bank>=this.hand.wager}
canSplit(){return this.phase==="play"&&this.hands.length===1&&this.hand.cards.length===2&&this.hand.cards[0].r===this.hand.cards[1].r&&this.bank>=this.hand.wager}
hit(){if(this.phase!=="play"||this.hand.done)return false;this.hand.cards.push(this.draw());if(this.value.total>=21)this.stand();return true}
stand(){if(this.phase!=="play")return false;this.hand.done=true;let i=this.hands.findIndex(h=>!h.done);if(i<0)this.phase="dealer";else this.active=i;return true}
double(){if(!this.canDouble())return false;this.bank-=this.hand.wager;this.stake+=this.hand.wager;this.hand.wager*=2;this.hand.cards.push(this.draw());return this.stand()}
split(){if(!this.canSplit())return false;const h=this.hand,r=h.cards[0].r,w=h.wager;this.bank-=w;this.stake+=w;this.hands=[{cards:[h.cards[0],this.draw()],wager:w,split:true,done:r===14,result:""},{cards:[h.cards[1],this.draw()],wager:w,split:true,done:r===14,result:""}];this.active=0;for(const h of this.hands)if(C.handValue(h.cards).total===21)h.done=true;const next=this.hands.findIndex(h=>!h.done);if(next<0)this.phase="dealer";else this.active=next;return true}
dealerDraw(){if(this.phase!=="dealer")return false;const dv=C.handValue(this.dealer);if(this.hands.every(h=>C.handValue(h.cards).bust)||dv.total>=17)return false;this.dealer.push(this.draw());return true}
settle(){
 if(!["play","dealer"].includes(this.phase))return null;const dv=C.handValue(this.dealer);let ret=0;
 for(let h of this.hands){const v=C.handValue(h.cards),nat=v.natural&&!h.split;let pay=0,res="";
 if(v.bust)res="21 aşıldı";else if(nat&&dv.natural){pay=h.wager;res="Berabere"}else if(dv.natural)res="Dağıtıcı blackjack";else if(nat){pay=h.wager*2.5;res="Blackjack!"}else if(dv.bust||v.total>dv.total){pay=h.wager*2;res="Kazandın"}else if(v.total===dv.total){pay=h.wager;res="Berabere"}else res="Kaybettin";ret+=pay;h.result=res;h.done=true;if(pay>h.wager)this.wins++;this.rounds++}
 this.bank+=ret;this.last=ret-this.stake;this.phase="over";return{net:this.last,returned:ret}
}
next(){if(this.phase!=="over")return false;this.hands=[];this.dealer=[];this.active=0;this.phase="bet";this.stake=0;return true}
}
if(typeof module!=="undefined"&&module.exports){module.exports=Blackjack;return}
const $=x=>document.getElementById(x),G=new Blackjack(),fmt=C.fmt;let selected=0,wager=0,busy=false,showDealer=false;
function chips(el,n){el.replaceChildren();let rem=n;for(const v of [100,50,25,10,5])if(rem>=v&&el.children.length<4){el.append(C.chipEl(v,true));rem-=v}if(rem>0&&el.children.length<4)el.append(C.chipEl(rem,true))}
function render(limits=null){
 $("bank").textContent=fmt(G.bank);$("wins").textContent=G.wins;$("rounds").textContent=G.rounds;$("bet").textContent=fmt(wager);$("tableBet").textContent=fmt(G.phase==="bet"?wager:G.stake);chips($("tableChips"),G.phase==="bet"?wager:G.stake);
 const dealer=limits?G.dealer.slice(0,limits.dealer):G.dealer;C.cardRow($("dealerCards"),dealer,dealer.map((_,i)=>i===1&&!showDealer),2);
 $("dealerScore").textContent=dealer.length?(showDealer?C.handValue(dealer).total:C.handValue([dealer[0]]).total+" + ?"):"—";
 let hands=G.hands.length?G.hands:[{cards:[],wager:0,result:""}];
 while($("hands").children.length>hands.length)$("hands").lastElementChild.remove();
 hands.forEach((h,i)=>{let el=$("hands").children[i];if(!el){el=document.createElement("div");el.className="hand";el.innerHTML='<div class="cards-row"></div><span class="dealer-score"></span><div class="result-word"></div>';$("hands").append(el)}el.classList.toggle("active",G.phase==="play"&&G.active===i);el.classList.toggle("split",hands.length>1);const cards=limits?h.cards.slice(0,limits.player):h.cards;C.cardRow(el.children[0],cards,[],2);el.children[1].textContent=cards.length?C.handValue(cards).total+(C.handValue(cards).soft?" (yumuşak)":""):"—";el.children[2].dataset.outcome=h.result?(h.result==="Berabere"?"draw":h.result==="Kazandın"||h.result==="Blackjack!"?"win":"loss"):"";el.children[2].textContent=h.result||((hands.length>1?"El "+(i+1)+" · ":"")+(h.wager?fmt(h.wager)+" jeton":""))});
 $("wagerControls").classList.toggle("hidden",G.phase!=="bet");$("playControls").classList.toggle("hidden",G.phase!=="play");$("next").classList.toggle("hidden",G.phase!=="over");
 $("deal").disabled=busy||wager<=0||wager>G.bank;$("clear").disabled=busy||wager===0;$("hit").disabled=busy||G.phase!=="play";$("stand").disabled=busy||G.phase!=="play";$("double").disabled=busy||!G.canDouble();$("split").disabled=busy||!G.canSplit();$("next").disabled=busy;$("reset").disabled=busy||["play","dealer"].includes(G.phase)
}
function status(a,b){AtisGameResult.clear($("status"));$("status").textContent=a;$("detail").textContent=b}
function choose(v,from){if(busy||G.phase!=="bet"||wager+v>G.bank)return;wager+=v;selected=v;C.chipFly(from,$("wagerCircle"),v);C.play("chip");C.pulse($("wagerCircle"));rack();render()}
function rack(){C.chipRack($("rack"),[5,10,25,50,100],selected,choose);for(const b of $("rack").children){const n=Number(b.textContent.replace(".",""));b.disabled=busy||wager+n>G.bank}}
async function start(){if(busy||!G.begin(wager))return;busy=true;showDealer=false;$("notice").classList.add("hidden");status("Kartlar dağıtılıyor","İlk iki kartını alıyorsun.");for(const [player,dealer] of [[1,0],[1,1],[2,1],[2,2]]){render({player,dealer});C.play("deal");await C.sleep(220)}
 if(C.handValue(G.dealer).natural||C.handValue(G.hand.cards).natural){await finish(true);return}
 busy=false;status("Sıra sende","21'i aşmadan kart çek veya dur.");render()
}
async function finish(peek=false){busy=true;G.phase="dealer";showDealer=true;status("Dağıtıcı oynuyor","Kapalı kart açılıyor.");render();C.play("deal");await C.sleep(360);if(!peek)while(G.dealerDraw()){render();C.play("deal");await C.sleep(290)}
 const result=G.settle();busy=false;status(result.net>0?"El senin!":result.net<0?"El bitti":"Berabere",result.net>0?"Kazandığın sanal jetonlar hesabına eklendi.":result.net<0?"Dilersen yeni bir elle devam et.":"Jetonların sana geri döndü.");$("notice").classList.remove("hidden");C.notify($("notice"),(result.net>0?"+":"")+fmt(result.net)+" jeton",result.net>0?"win":result.net<0?"loss":"");AtisGameResult.show($("status"),result.net>0?"win":result.net<0?"loss":"draw","El sonucu · "+(result.net>0?"+":"")+fmt(result.net)+" sanal jeton");if(result.net>0)C.play("win");render()
}
async function act(action){if(busy||G.phase!=="play")return;const valid=action==="hit"?G.hit():action==="stand"?G.stand():action==="double"?G.double():G.split();if(!valid)return;busy=true;C.play(action==="stand"?"chip":"deal");render();await C.sleep(action==="stand"?150:290);if(G.phase==="dealer"){await finish();return}busy=false;status("Sıra sende",G.hands.length>1?"El "+(G.active+1)+" için karar ver.":"Kart çek, dur veya uygun işlemi seç.");render()}
function next(){if(busy||!G.next())return;wager=0;selected=0;showDealer=false;$("notice").classList.add("hidden");status(G.bank<5?"Jetonun kalmadı":"Yeni el",G.bank<5?"Oyunu sıfırlayarak ücretsiz yeniden başla.":"Sanal jetonunu seç ve kartları dağıt.");rack();render()}
$("deal").onclick=start;$("clear").onclick=()=>{wager=0;selected=0;rack();render()};for(const k of ["hit","stand","double","split"])$(k).onclick=()=>act(k);$("next").onclick=next;$("reset").onclick=()=>{if(busy)return;if(!confirm("Sanal jetonları ve sonuçları sıfırla?"))return;G.reset();wager=0;selected=0;showDealer=false;$("notice").classList.add("hidden");status("Jetonunu seç","Oyun için sanal jeton koy ve kartları dağıt.");rack();render()};rack();render();
})(typeof globalThis!=="undefined"?globalThis:this);
