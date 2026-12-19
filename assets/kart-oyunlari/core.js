/* Atış Ajans — shared virtual game utilities. No transactions or real prizes. */
(function(root){
"use strict";
function randomInt(n){if(!Number.isInteger(n)||n<1)throw Error("invalid random range");if(root.crypto?.getRandomValues){const a=new Uint32Array(1),limit=4294967296-(4294967296%n);do{root.crypto.getRandomValues(a)}while(a[0]>=limit);return a[0]%n}return Math.floor(Math.random()*n)}
const suits=["♠","♥","♣","♦"],ranks={11:"J",12:"Q",13:"K",14:"A"};
function deck(count=1,rng=randomInt){let a=[];for(let k=0;k<count;k++)for(let s=0;s<4;s++)for(let r=2;r<=14;r++)a.push({r,s,id:k+"-"+s+"-"+r});for(let i=a.length-1;i>0;i--){const j=rng(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
const val=c=>Math.min(c.r,10);
function handValue(cards){let n=0,aces=0;for(let c of cards){if(c.r===14){n+=11;aces++}else n+=val(c)}while(n>21&&aces){n-=10;aces--}return {total:n,soft:aces>0,bust:n>21,natural:cards.length===2&&n===21}}
function compare(a,b){for(let i=0;i<Math.max(a.length,b.length);i++){const d=(a[i]||0)-(b[i]||0);if(d)return Math.sign(d)}return 0}
function five(cs){const rs=cs.map(c=>c.r).sort((a,b)=>b-a),freq=new Map();for(const r of rs)freq.set(r,(freq.get(r)||0)+1);const counts=[...freq].sort((a,b)=>b[1]-a[1]||b[0]-a[0]);const flush=cs.every(c=>c.s===cs[0].s),unique=[...freq.keys()].sort((a,b)=>b-a);let straight=0;if(unique.length===5){if(unique[0]-unique[4]===4)straight=unique[0];else if(unique.join(",")==="14,5,4,3,2")straight=5}
if(flush&&straight)return [8,straight];if(counts[0][1]===4)return [7,counts[0][0],counts[1][0]];if(counts[0][1]===3&&counts[1][1]===2)return [6,counts[0][0],counts[1][0]];if(flush)return [5,...rs];if(straight)return [4,straight];if(counts[0][1]===3)return [3,counts[0][0],...counts.slice(1).map(x=>x[0]).sort((a,b)=>b-a)];if(counts[0][1]===2&&counts[1][1]===2)return [2,Math.max(counts[0][0],counts[1][0]),Math.min(counts[0][0],counts[1][0]),counts[2][0]];if(counts[0][1]===2)return [1,counts[0][0],...counts.slice(1).map(x=>x[0]).sort((a,b)=>b-a)];return [0,...rs]}
function evaluate(cs){if(cs.length<5)throw Error("need 5 cards");let best=null;for(let a=0;a<cs.length-4;a++)for(let b=a+1;b<cs.length-3;b++)for(let c=b+1;c<cs.length-2;c++)for(let d=c+1;d<cs.length-1;d++)for(let e=d+1;e<cs.length;e++){let h=five([cs[a],cs[b],cs[c],cs[d],cs[e]]);if(!best||compare(h,best)>0)best=h}return best}
const names=["Yüksek kart","Bir çift","İki çift","Üçlü","Kent","Renk","Full","Kare","Sıralı renk"];
const order=[0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26],reds=new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);
function color(n){return n===0?"green":reds.has(n)?"red":"black"}
function betWins(k,n){if(k.startsWith("n:"))return Number(k.slice(2))===n;if(n===0)return false;switch(k){case"red":case"black":return color(n)===k;case"even":return n%2===0;case"odd":return n%2===1;case"low":return n<=18;case"high":return n>=19;case"d1":return n<=12;case"d2":return n>=13&&n<=24;case"d3":return n>=25;case"c1":return n%3===1;case"c2":return n%3===2;case"c3":return n%3===0;default:return false}}
function multiplier(k){return k.startsWith("n:")?36:/^[dc][123]$/.test(k)?3:2}
function rouletteReturn(bets,n){let back=0;for(const [k,v] of Object.entries(bets))if(betWins(k,n))back+=v*multiplier(k);return back}
const normalize=n=>((n%360)+360)%360;
const wheelStop=(rotation,n)=>rotation+360*4+normalize(-order.indexOf(n)*360/37-rotation);
const fmt=n=>new Intl.NumberFormat("tr-TR",{maximumFractionDigits:1}).format(n);
const api={randomInt,deck,handValue,compare,five,evaluate,names,order,reds,color,betWins,multiplier,rouletteReturn,normalize,wheelStop,fmt,suits,ranks};
if(typeof module!=="undefined"&&module.exports)module.exports=api;root.Cards=api;
if(typeof document==="undefined")return;
let sound=true,ctx;
try{sound=localStorage.getItem("atis_card_sound")!=="off"}catch{}
const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
function audio(){if(!sound)return;try{const AC=root.AudioContext||root.webkitAudioContext;if(!AC)return;ctx=ctx||new AC();if(ctx.state==="suspended")ctx.resume().catch(()=>{});return ctx}catch{}}
document.addEventListener("pointerdown",audio,{once:true});
function play(type){const c=audio();if(!c)return;const tones=type==="win"?[392,494,587]:type==="chip"?[820,1170]:type==="spin"?[185,260,330]:[460];tones.forEach((f,i)=>{const t=c.currentTime+i*.065,o=c.createOscillator(),g=c.createGain();o.type=type==="chip"?"triangle":"sine";o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*.78,t+.075);g.gain.setValueAtTime(.055,t);g.gain.exponentialRampToValueAtTime(.001,t+.11);o.connect(g).connect(c.destination);o.start(t);o.stop(t+.12)})}
function soundToggle(){const b=document.getElementById("sound");if(!b)return;const update=()=>{b.textContent=sound?"♪ Ses açık":"♪ Ses kapalı";b.setAttribute("aria-pressed",String(sound))};update();b.onclick=()=>{sound=!sound;try{localStorage.setItem("atis_card_sound",sound?"on":"off")}catch{}update();if(sound)play("chip")}}
function sleep(ms){return new Promise(r=>setTimeout(r,reduced?Math.min(ms,35):ms))}
function cardEl(c,back=false,animate=true){const e=document.createElement("div");e.className="playing-card"+(back?" back":"")+(animate?" deal-in":"");if(back){e.setAttribute("aria-label","Kapalı kart");e.innerHTML='<span class="back-design">♠</span>';return e}
const r=ranks[c.r]||c.r,s=suits[c.s];e.classList.toggle("red",c.s===1||c.s===3);e.setAttribute("aria-label",r+s);e.innerHTML='<span class="corner">'+r+'<small>'+s+'</small></span><span class="card-mark">'+(c.r>=11&&c.r<=13?'<span class="face">'+r+'</span>':s)+'</span><span class="corner opposite">'+r+'<small>'+s+'</small></span>';return e}
function cardRow(el,cs,hidden=[],slots=0){const keys=cs.map((c,i)=>hidden[i]?"back-"+i:c.id);while(el.children.length>Math.max(cs.length,slots))el.lastElementChild.remove();for(let i=0;i<Math.max(cs.length,slots);i++){const k=keys[i]??"placeholder";if(el.children[i]?.dataset.key===k)continue;const node=cs[i]?cardEl(cs[i],!!hidden[i]):document.createElement("div");if(!cs[i])node.className="playing-card placeholder";node.dataset.key=k;if(el.children[i]){if(el.children[i].dataset.key?.startsWith("back")&&cs[i]&&!hidden[i])node.classList.add("flip-in");el.children[i].replaceWith(node)}else el.append(node)}}
function chipEl(n,small=false){const e=document.createElement("span");e.className="chip"+(small?" small":"");e.dataset.color=n===5?"white":n===10?"red":n===25?"green":n===50?"blue":"black";e.textContent=fmt(n);return e}
function chipRack(el,values,selected,select){el.replaceChildren();for(let v of values){const b=document.createElement("button");b.type="button";b.className="chip-choice";b.setAttribute("aria-label",fmt(v)+" sanal jeton");b.setAttribute("aria-pressed",String(v===selected));b.append(chipEl(v));b.onclick=()=>select(v,b);el.append(b)}}
function chipFly(from,to,n){if(!from||!to||reduced)return;const a=from.getBoundingClientRect(),b=to.getBoundingClientRect(),e=chipEl(n,true);e.classList.add("flying-chip");document.body.append(e);e.style.left=(a.left+a.width/2)+"px";e.style.top=(a.top+a.height/2)+"px";const x=b.left+b.width/2-a.left-a.width/2,y=b.top+b.height/2-a.top-a.height/2;if(typeof e.animate!=="function"){e.remove();return}e.animate([{transform:"translate(-50%,-50%) scale(.86)",opacity:1},{transform:"translate(calc(-50% + "+x+"px),calc(-50% + "+(y-16)+"px)) scale(1.15)",offset:.8,opacity:1},{transform:"translate(calc(-50% + "+x+"px),calc(-50% + "+y+"px)) scale(.7)",opacity:0.2}],{duration:440,easing:"cubic-bezier(.2,.68,.28,1)"}).onfinish=()=>e.remove()}
function pulse(el){el.classList.remove("pulse");void el.offsetWidth;el.classList.add("pulse")}
function notify(el,msg,kind=""){el.textContent=msg;el.dataset.kind=kind;el.classList.remove("pop");void el.offsetWidth;el.classList.add("pop")}
function bindFullScreen(){const el=document.getElementById("fullscreen");if(!el)return;el.addEventListener("click",async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else el.textContent="Desteklenmiyor"}catch{el.textContent="Desteklenmiyor"}});document.addEventListener("fullscreenchange",()=>{el.textContent=document.fullscreenElement?"⛶ Çık":"⛶ Tam ekran"})}
Object.assign(api,{reduced,sleep,play,cardEl,cardRow,chipEl,chipRack,chipFly,pulse,notify});soundToggle();bindFullScreen();
})(typeof globalThis!=="undefined"?globalThis:this);
