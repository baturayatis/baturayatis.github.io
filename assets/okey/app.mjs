import {achievementList,careerFrom,completedMatch,difficulties,matchLengths,profileFrom,profileKey,readMatches,storeMatch} from './career.mjs';
import {capacity,columns,placeTile,restoreSlots,slotTarget} from './rack.mjs';
import {botAction} from './bots.mjs';
import {intact,newRound,previous,transition,viewFor} from './engine.mjs';
import {groupPlan} from './hundred.mjs';
import {color,extend,faceOf,form,number,partition,tileName,wild} from './tiles.mjs';

const $=id=>document.getElementById(id);
const variant=document.body.dataset.okey, is101=variant==='101';
const key='atis-oyun:okey:v1:'+variant;
const names=['Sen','Deniz','Ece','Mert'];
const rack=$('rack'),table=$('okey-table');
const seats=[...table.querySelectorAll('[data-seat]')];
const sprite='';
const profileSprite='';
const avatarNames=['Alp','Ada','Baran','Lale','Mavi','Defne','Atlas','İpek','Aras','Nil','Ege','Sera','Can','Duru','Kuzey','Mina'];
const avatarMarkup=index=>'<svg viewBox="0 0 80 80" aria-hidden="true"><use href="'+profileSprite+'#avatar-'+index+'"/></svg>';
const avatarSprite='';
const portraits=[null,'deniz','ece','mert'];
let saved;
try {saved=JSON.parse(localStorage.getItem(key));}catch{}
let state=intact(saved?.state)&&saved.state.variant===variant?saved.state:newRound(variant);
function loadProfile(){
    try{return profileFrom(JSON.parse(localStorage.getItem(profileKey)));}catch{return profileFrom();}
}
let profile=loadProfile();
names[0]=profile.name;
function persistProfile(){
    try{localStorage.setItem(profileKey,JSON.stringify(profile));}catch{}
}
function createMatch(level){
    const id=globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
    return {id,level,finishes:[],pending:null};
}
let match=typeof saved?.match?.id==='string'&&difficulties.includes(saved.match.level)&&Array.isArray(saved.match.finishes)
    ?saved.match:createMatch(difficulties.includes(saved?.preferences?.level)?saved.preferences.level:profile.level);
let career=careerFrom([]);
function refreshCareer(){
    try{career=careerFrom(readMatches(localStorage));}catch{}
}
function settleMatch(){
    if(!match.pending)return;
    try{storeMatch(localStorage,match.pending);refreshCareer();}catch{}
}
settleMatch();
refreshCareer();
const preferences={
    felt:profile.felt||(['green','burgundy','navy'].includes(saved?.preferences?.felt)?saved.preferences.felt:'green'),
    sound:profile.sound??(saved?.preferences?.sound!==false)
};
const stats=saved?.stats||{rounds:0,wins:0,streak:0,bestStreak:0,best:null};
let slots=Array.isArray(saved?.slots)?saved.slots:Array.isArray(saved?.order)?saved.order:[];
rack.style.setProperty('--rack-columns',columns);
const cells=Array.from({length:capacity},()=>{
    const cell=document.createElement('span');
    cell.className='rack-cell';rack.append(cell);
    return cell;
});
const rackNodes=new Map(),motions=new WeakMap(),transfers=new Map();
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
let selected=new Set(),draft=[],grouping=false,source='rack',notice='',drag,skipClick,timer;

function save(){
    try{localStorage.setItem(key,JSON.stringify({state,preferences,stats,slots,match}));}catch{}
}
const localView=()=>viewFor(state,0);
const thrown=v=>v.discarded[previous(0)];
function resetChoice(){selected.clear();draft=[];grouping=false;source='rack';notice='';}
function withPrevious(v,tiles){
    return source==='left'&&v.phase==='draw'&&thrown(v)!==undefined?[...tiles,thrown(v)]:tiles;
}
function zone(node){return node.closest('#rack,#table-melds,[data-seat],.draw-pile,#indicator');}
function positions(){
    return new Map([...table.querySelectorAll('[data-piece]')].map(node=>{
        const tile=Number(node.dataset.piece),flight=transfers.get(tile);
        const rect=(flight?.node||node).getBoundingClientRect();
        return [tile,{left:rect.left,top:rect.top,width:rect.width,zone:flight?.zone||zone(node)}];
    }));
}
function animateTiles(before){
    for(const flight of transfers.values()){flight.cleanup();flight.animation.cancel();}
    transfers.clear();
    if(reducedMotion.matches)return;
    const flights=[...table.querySelectorAll('[data-piece]')].flatMap(node=>{
        const tile=Number(node.dataset.piece),first=before.get(tile);
        if(!first||node.hasAttribute('data-held'))return [];
        motions.get(node)?.cancel();
        const last=node.getBoundingClientRect();
        const x=first.left-last.left,y=first.top-last.top,scale=first.width/last.width;
        return last.width&&(Math.abs(x)+Math.abs(y)>0.75||Math.abs(scale-1)>.03)?[{tile,node,first,last,x,y,scale}]:[];
    });
    const options={duration:220,easing:'cubic-bezier(.19,.72,.28,1)'};
    for(const {tile,node,first,last,x,y,scale} of flights){
        const frames=[
            {transform:`translate(${x}px,${y}px) scale(${scale})`,transformOrigin:'top left',zIndex:4},
            {transform:'none',transformOrigin:'top left',zIndex:4}
        ];
        if(first.zone===zone(node)){
            motions.set(node,node.animate(frames,options));
            continue;
        }
        const flight=node.cloneNode(true);
        for(const attr of ['data-piece','data-tile','data-picked','data-draft'])flight.removeAttribute(attr);
        flight.classList.add('okey-flight');
        flight.setAttribute('aria-hidden','true');flight.inert=true;
        flight.style.cssText=`left:${last.left}px;top:${last.top}px;--tile:${last.width}px`;
        document.body.append(flight);
        node.setAttribute('data-in-transit','');
        const animation=flight.animate(frames.map(({transform})=>({transform})),options);
        const active={node:flight,animation,zone:first.zone,cleanup:()=>{}};
        transfers.set(tile,active);
        const cleanup=()=>{
            flight.remove();
            if(transfers.get(tile)===active)transfers.delete(tile);
            if(!transfers.has(tile)||!node.isConnected)node.removeAttribute('data-in-transit');
        };
        active.cleanup=cleanup;animation.onfinish=cleanup;
    }
}
function paintRack(layout,v=localView()){
    for(const [tile,node] of rackNodes){
        if(!layout.includes(tile)){node.remove();rackNodes.delete(tile);}
    }
    layout.forEach((tile,i)=>{
        if(tile===null)return;
        if(!rackNodes.has(tile))rackNodes.set(tile,createTile(tile,v,{interactive:true}));
        const node=rackNodes.get(tile);
        node.toggleAttribute('data-held',Boolean(drag?.ghost&&drag.tile===tile));
        if(node.parentNode!==cells[i])cells[i].append(node);
    });
}
function createTile(tile,v,{interactive=false,hidden=false,assigned}={}){
    const el=document.createElement(interactive?'button':'span');
    el.className='okey-tile';
    if(!hidden)el.dataset.piece=tile;
    const face=hidden?0:faceOf(tile,v.joker);
    el.dataset.color=color(face);
    if(interactive){
        el.type='button';el.dataset.tile=tile;el.setAttribute('aria-label',tileName(tile,v.joker));
    }else if(!hidden) el.title=tileName(tile,v.joker);
    const label=tile>=104?'✦':number(assigned??face);
    const mark=tile>=104?number(face):wild(tile,v.joker)?'★':'•';
    const svg='<svg viewBox="0 0 50 68" aria-hidden="true"><use href="'+sprite+'#'+(hidden?'hidden':'face')+'"/>';
    const text=(y,size,value)=>'<text x="25" y="'+y+'" fill="currentColor" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" font-size="'+size+'">'+value+'</text>';
    el.innerHTML=svg+(hidden?'':text(39,tile>=104?30:34,label)+text(54,12,mark))+'</svg>';
    return el;
}
function show(id,visible){$(id).hidden=!visible;}
function enabled(id,active){$(id).disabled=!active;}
function status(v){
    if(notice)return notice;
    if(v.result)return outcome(v);
    if(v.turn!==0)return names[v.turn]+(v.phase==='draw'?' taş çekecek.':' hamlesini yapıyor.');
    if(source==='left')return 'Yandaki taşı kullanarak per aç veya masaya işle.';
    if(grouping)return 'Bir perin taşlarını seçip “Peri hazırla” düğmesine bas.';
    return v.phase==='draw'?'Sıra sende. Desteden veya yandaki taştan çek.':'Sıra sende. Bir taş seç ve at.';
}
function outcome(v){
    const winner=v.result.winner;
    if(winner===null)return is101?'Deste bitti.':'Deste bitti. Bu el puansız kapandı.';
    return winner===0?'Eli kazandın!':names[winner]+' eli kazandı.';
}
function resultDisplay(v){
    if(!v.result)return null;
    if(v.result.matchOver){
        const best=(is101?Math.min:Math.max)(...v.scores),leaders=v.scores.filter(s=>s===best).length;
        return {kind:v.scores[0]!==best?'loss':leaders>1?'draw':'win',scope:'MAÇ'};
    }
    return {kind:v.result.winner===null?'draw':v.result.winner===0?'win':'loss',scope:'EL'};
}
function signed(points){return points>0?'+'+points:String(points);}
function showResult(v=localView()){
    if(!v.result)return;
    const best=(is101?Math.min:Math.max)(...v.scores);
    const leaders=names.filter((_,i)=>v.scores[i]===best).join(', ');
    const display=resultDisplay(v);
    AtisGameResult.show($('result-title'),display.kind,display.scope==='MAÇ'?'Maç sonucu':v.round+'. el sonucu',{flash:false});
    $('result-note').textContent=outcome(v)+(v.result.matchOver?' Maç lideri: '+leaders+'.':'');
    const award=career.awards.get(match.id);
    show('result-xp',Boolean(award));
    $('result-xp').textContent=award?awardText(award):'';
    $('result-xp').toggleAttribute('data-level-up',Boolean(award?.levelUp));
    const rankings=v.scores.slice().sort((a,b)=>is101?a-b:b-a);
    $('result-rows').replaceChildren(...names.map((name,i)=>{
        const row=document.createElement('tr');
        const winner=v.result.matchOver?rankings[0]===v.scores[i]&&rankings[0]!==rankings[1]:v.result.winner===i;
        row.toggleAttribute('data-winner',winner);
        const nameCell=document.createElement('th');
        nameCell.scope='row';
        nameCell.textContent=name+(winner?' · Kazanan':'');
        const hand=document.createElement('td'),total=document.createElement('td');
        hand.textContent=signed(v.result.delta[i]);total.textContent=v.scores[i];
        const rank=document.createElement('td');rank.textContent=rankings.indexOf(v.scores[i])+1;
        row.append(rank,nameCell,hand,total);
        return row;
    }));
    const dialog=$('round-result');
    if(dialog.open)return;
    if(document.querySelector('dialog[open]')) return;
    dialog.showModal();
}
function markers(){
    const reserved=new Set(draft.flat());
    for(const button of rack.querySelectorAll('[data-tile]')){
        const tile=Number(button.dataset.tile);
        button.toggleAttribute('data-picked',selected.has(tile));
        button.toggleAttribute('data-draft',reserved.has(tile));
        button.setAttribute('aria-pressed',String(selected.has(tile)));
    }
    updateSelectionScore();
}
function renderSeats(v){
    for(const el of seats){
        const i=Number(el.dataset.seat),active=v.turn===i&&!v.result;
        el.toggleAttribute('data-active',active);
        const card=document.createElement('div');
        card.className='seat-card';
        const identity=document.createElement('div');
        identity.className='seat-identity';
        {
            const avatar=document.createElement('span');
            avatar.className='seat-avatar';
            avatar.innerHTML=i?'<svg viewBox="0 0 64 64" aria-hidden="true"><use href="'+avatarSprite+'#'+portraits[i]+'"/></svg>':avatarMarkup(profile.avatar);
            identity.append(avatar);
        }
        const name=document.createElement('div');
        name.className='seat-name';
        name.textContent=names[i]+(i===0?' · '+v.round+(state.matchLimit?'/'+state.matchLimit:'')+'. el':'');
        identity.append(name);
        if(active){
            const turn=document.createElement('span');
            turn.className='seat-turn';turn.textContent='Sıra';
            identity.append(turn);
        }
        const metrics=document.createElement('div');
        metrics.className='seat-metrics';
        const count=document.createElement('span');
        count.textContent=v.counts[i]+' taş';
        const score=document.createElement('strong');
        score.textContent=v.scores[i]+' puan';
        metrics.append(count,score);
        card.append(identity,metrics);
        if(is101&&!v.result&&v.penalties[i]){
            const penalty=document.createElement('small');
            penalty.className='seat-penalty';penalty.textContent='+'+v.penalties[i]+' ceza';
            card.append(penalty);
        }
        el.replaceChildren(card);
        if(i){
            const wood=document.createElement('div');
            wood.className='seat-rack';wood.setAttribute('aria-hidden','true');
            for(let j=0;j<Math.min(14,v.counts[i]);j++)wood.append(document.createElement('i'));
            el.append(wood);
        }
        if((i===1||i===2)&&v.discarded[i]!==undefined){
            const shown=createTile(v.discarded[i],v);
            shown.classList.add('seat-discard');
            el.append(shown);
        }
    }
}
function renderMelds(v,my){
    const container=$('table-melds'),groups=v.result?.groups||v.table;
    show('meld-surface',is101||groups.length);
    container.replaceChildren(...groups.map((group,i)=>{
        const el=document.createElement('button');
        el.type='button';el.className='open-group';el.dataset.group=i;
        el.disabled=!my||!v.opened[0];
        el.title=(names[group.owner]||'Kazanan')+' · '+(group.kind==='pair'?'Çift':'Per');
        el.setAttribute('aria-label',el.title+' · '+group.tiles.map(tile=>tileName(tile,v.joker)).join(', '));
        group.tiles.forEach((tile,j)=>el.append(createTile(tile,v,{assigned:group.faces[j]})));
        return el;
    }));
    if(is101&&!groups.length){
        const empty=document.createElement('span');empty.className='meld-empty';empty.textContent='Henüz açılan per yok.';container.append(empty);
    }
}
function render(before=positions()){
    const v=localView(),my=v.turn===0&&!v.result,canPlay=my&&v.phase==='discard';
    table.dataset.felt=preferences.felt;
    $('felt').value=preferences.felt;
    $('sound').setAttribute('aria-pressed',String(preferences.sound));
    $('sound').textContent=preferences.sound?'♪ Ses açık':'♪ Ses kapalı';
    renderSeats(v);
    $('indicator').replaceChildren(createTile(v.indicator,v));
    $('indicator').setAttribute('aria-label','Gösterge: '+tileName(v.indicator,v.joker));
    $('stock-tile').replaceChildren(createTile(0,v,{hidden:true}));
    $('stock-count').textContent=v.stockCount;
    const last=thrown(v);
    $('previous-tile').replaceChildren(...(last===undefined?[]:[createTile(last,v)]));
    $('previous').setAttribute('aria-label',last===undefined?'Yandaki taş yok':'Yandaki taş: '+tileName(last,v.joker));
    const ownDiscard=v.discarded[0];
    $('discard-tile').replaceChildren(...(ownDiscard===undefined?[]:[createTile(ownDiscard,v)]));
    enabled('stock',my&&v.phase==='draw');enabled('previous',my&&v.phase==='draw'&&last!==undefined);
    slots=restoreSlots(slots,v.hand);
    const layout=restoreSlots(drag?.layout||slots,withPrevious(v,v.hand));
    if(source==='left')$('previous-tile').replaceChildren();
    paintRack(layout,v);
    renderMelds(v,my);
    show('show-indicator',!is101&&my&&v.first[0]&&!v.shown[0]&&v.hand.some(t=>(t>>1)===(v.indicator>>1)));
    show('win',!is101&&!v.result);
    show('result',Boolean(v.result));
    enabled('win',canPlay&&selected.size===1);enabled('discard',canPlay&&selected.size===1&&!grouping);
    show('prepare',is101&&my&&(canPlay||source==='left')&&!grouping);
    show('add-draft',is101&&grouping);enabled('add-draft',selected.size>=2);
    show('submit-meld',is101&&my&&(canPlay||source==='left')&&v.opened[0]!=='pair');
    show('submit-pair',is101&&my&&(canPlay||source==='left')&&(!v.opened[0]||v.opened.includes('pair')));
    show('cancel-draft',is101&&(grouping||draft.length||source==='left'));
    show('next-round',Boolean(v.result)&&!v.result?.matchOver);
    const summary=$('draft-summary');
    summary.hidden=!draft.length;
    summary.textContent=draft.length?'Hazırlanan gruplar: '+draft.map(group=>group.map(tile=>tileName(tile,v.joker)).join(' + ')).join(' · '):'';
    if(v.result){const d=resultDisplay(v);AtisGameResult.show($('okey-status'),d.kind,d.scope==='MAÇ'?'Maç sonucu':outcome(v),{flash:false})}
    else {AtisGameResult.clear($('okey-status'));$('okey-status').textContent=status(v);}
    markers();
    animateTiles(before);
}

const effects = window.AtisGameAudio.create(() => preferences.sound);
function playSound(type){
    const kind={draw:'tileDraw',take:'tileDraw',discard:'tileDrop',lay:'tileGroup',takeLay:'tileGroup',
        add:'tileDrop',takeAdd:'tileDrop',exchange:'tileGroup',move:'tile',win:'win',loss:'loss',drawEnd:'guess',error:'miss'}[type]||'tile';
    effects.play(kind);
}
function record(){
    stats.rounds++;
    if(state.result.winner===0){stats.wins++;stats.streak++;}else stats.streak=0;
    stats.bestStreak=Math.max(stats.bestStreak,stats.streak);
    const value=state.result.delta[0];
    stats.best=stats.best===null?value:is101?Math.min(stats.best,value):Math.max(stats.best,value);
}
function move(action,seat=0,before=positions()){
    const prior=state,result=transition(state,seat,{...action,revision:state.revision});
    if(!result.ok){notice=result.error;render(before);if(seat===0)playSound('error');return false;}
    state=result.state;
    if(seat===0){
        if(action.type==='draw'){
            const tile=state.hands[0].find(id=>!prior.hands[0].includes(id));
            if(tile!==undefined)before.set(tile,$('stock-tile').getBoundingClientRect());
        }
        resetChoice();
    }else{
        const origin=seats.find(node=>Number(node.dataset.seat)===seat).querySelector('.seat-rack');
        if(origin){
            const rect=origin.getBoundingClientRect();
            const start={left:rect.left+rect.width/2-12,top:rect.top,width:24};
            if(action.type==='discard')before.set(action.tile,start);
            for(const tile of (action.groups||[]).flat())if(!before.has(tile))before.set(tile,start);
            if(action.tile!==undefined&&!before.has(action.tile))before.set(action.tile,start);
        }
        notice='';
    }
    if(state.result&&!prior.result){
        record();
        if(state.result.winner===0){
            if(wild(state.event.tile,state.joker))match.finishes.push('okey');
            if(state.result.kind==='pair')match.finishes.push('pair');
            if(is101&&state.handFinish[0])match.finishes.push('hand');
            match.finishes=[...new Set(match.finishes)];
        }
        match.pending=completedMatch(match,variant,state.result,state.scores,Date.now());
        if(match.pending){
            save();settleMatch();
            const award=career.awards.get(match.id);
            if(award)notifyAward(award);
        }
    }
    if(state.result&&!prior.result)playSound(state.result.winner===0?'win':state.result.winner===null?'drawEnd':'loss');
    else if(action.type!=='show')playSound(action.type);
    render(before);save();schedule();
    if(state.result&&!prior.result)showResult();
    return true;
}
function schedule(){
    clearTimeout(timer);
    if(document.hidden||state.result||state.turn===0)return;
    const current=state.revision,seat=state.turn;
    timer=setTimeout(()=>{
        if(current!==state.revision||state.result||seat!==state.turn)return;
        const view=viewFor(state,seat);
        if(!move(botAction(view,match.level),seat))
            move(view.phase==='draw'?{type:'draw'}:{type:'discard',tile:view.hand[0]},seat);
    },matchMedia('(prefers-reduced-motion: reduce)').matches?100:440);
}
function arrange(kind){
    const v=localView(),hand=withPrevious(v,v.hand);
    const groups=is101?groupPlan(hand,v.joker,kind):
        partition(hand,v.joker,kind,{highAce:true,limit:14000})||[];
    const used=groups.flatMap(group=>group.tiles);
    const remaining=v.hand.filter(tile=>!used.includes(tile)).sort((a,b)=>faceOf(a,v.joker)-faceOf(b,v.joker));
    slots=restoreSlots([...used.filter(tile=>v.hand.includes(tile)),...remaining],v.hand);
    notice=groups.length?(kind==='pair'?'Çiftler':'Perler')+' ıstakada birlikte dizildi.':'Uygun grup bulunamadı. Taşlar renge ve sayıya göre dizildi.';
    render();save();effects.play('tileGroup');
}
function collect(){
    const v=localView(),group=[...selected];
    if(draft.some(ids=>ids.some(tile=>selected.has(tile))))return;
    if(!form(group,v.joker,group.length===2?'pair':'meld')){
        notice='Seçilen taşlar geçerli bir per veya çift oluşturmuyor.';render();return;
    }
    draft.push(group);selected.clear();grouping=false;notice='Per hazır. Yeni per seçebilir veya açabilirsin.';render();
}
function submit(kind){
    const v=localView(),hand=withPrevious(v,v.hand),fromLeft=source==='left',required=fromLeft?thrown(v):undefined;
    const groups=draft.length?draft:groupPlan(hand,v.joker,kind,{opening:!v.opened[0],required}).map(g=>g.tiles);
    move({type:fromLeft?'takeLay':'lay',kind,groups});
}
function choosePrevious(){
    if(!is101){move({type:'take'});return;}
    if(state.turn!==0||state.phase!=='draw'||thrown(localView())===undefined)return;
    const before=positions();resetChoice();source='left';render(before);
}
function onGroup(group,before){
    if(state.turn!==0||!state.opened[0])return;
    const v=localView();
    if(source==='left'){move({type:'takeAdd',group},0,before);return;}
    const tile=[...selected][0];
    if(tile===undefined)return;
    const target=v.table[group];
    const at=target?.tiles.findIndex((id,i)=>wild(id,v.joker)&&target.faces[i]===faceOf(tile,v.joker))??-1;
    if(target&&!extend(target,tile,v.joker)&&!wild(tile,v.joker)&&at>=0){
        move({type:'exchange',group,tile,joker:target.tiles[at]},0,before);return;
    }
    move({type:'add',group,tile},0,before);
}
function newMatch(next,limit,level){
    clearTimeout(timer);cancelDrag();resetChoice();slots=[];
    rackNodes.clear();cells.forEach(cell=>cell.replaceChildren());
    if(!next){match=createMatch(level);show('xp-notice',false);}
    state=newRound(variant,next?{starter:(state.starter+1)%4,scores:state.scores,round:state.round+1,matchLimit:state.matchLimit}
        :{matchLimit:limit});
    render(new Map());save();schedule();
}

rack.addEventListener('click',event=>{
    if(skipClick&&event.detail){skipClick=false;return;}
    const button=event.target.closest('[data-tile]');
    if(!button)return;
    const tile=Number(button.dataset.tile);
    if(grouping){
        if(selected.has(tile))selected.delete(tile);
        else if(!draft.flat().includes(tile))selected.add(tile);
    }else{
        selected.clear();selected.add(tile);
    }
    markers();enabled('add-draft',selected.size>=2);
    enabled('win',!is101&&state.turn===0&&state.phase==='discard'&&selected.size===1);
    enabled('discard',state.turn===0&&state.phase==='discard'&&selected.size===1&&!grouping);
});
rack.addEventListener('pointerdown',event=>{
    skipClick=false;
    const node=event.target.closest('[data-tile]');
    if(drag||!node||!event.isPrimary||event.button!==0)return;
    if(node.hasAttribute('data-in-transit'))return;
    const rect=node.getBoundingClientRect();
    drag={id:event.pointerId,tile:Number(node.dataset.tile),node,x:event.clientX,y:event.clientY,rect};
});
function cancelDrag(restore=true){
    if(!drag)return;
    const {ghost,id,node}=drag;
    rack.removeAttribute('data-insert');
    drag=null;
    if(!ghost)return;
    const before=positions();
    const {left,top,width}=ghost.getBoundingClientRect();
    before.set(Number(node.dataset.tile),{left,top,width,zone:rack});
    ghost.remove();
    if(rack.hasPointerCapture(id))rack.releasePointerCapture(id);
    if(restore){
        paintRack(restoreSlots(slots,withPrevious(localView(),state.hands[0])));
        animateTiles(before);
    }
    return before;
}
function rackTarget(x,y,pointerType){
    const rect=rack.getBoundingClientRect();
    if(x<rect.left||x>rect.right||y<rect.top||y>rect.bottom)return {};
    const first=cells[0].getBoundingClientRect(), second=cells[columns].getBoundingClientRect();
    const row=y<(first.bottom+second.top)/2?0:1;
    const start=row*columns;
    const boxes=cells.slice(start,start+columns).map(cell=>cell.getBoundingClientRect());
    const centers=boxes.map(box=>box.left+box.width/2);
    const {column,side}=slotTarget(x,centers,drag.base.slice(start,start+columns),drag.tile,pointerType);
    const seam=side?(centers[column]+centers[column+side])/2:0;
    return {i:start+column+Math.min(0,side),side:side?1:0,x:seam-rect.left-rack.clientLeft,
        y:boxes[column].top-rect.top-rack.clientTop,height:boxes[column].height};
}
function track(event){
    const {clientX:x,clientY:y}=event;
    const {rect}=drag;
    drag.ghost.style.transform=`translate3d(${x+rect.left-drag.x}px,${y+rect.top-drag.y-5}px,0) scale(1.06)`;
    const target=rackTarget(x,y,event.pointerType);
    const {i,side}=target;
    if(drag.target===i&&drag.side===side)return;
    const before=positions();
    drag.target=i;drag.side=side;
    drag.layout=i===undefined?drag.base:placeTile(drag.base,drag.tile,i,side);
    rack.toggleAttribute('data-insert',Boolean(side&&drag.layout!==drag.base));
    if(side){
        rack.style.setProperty('--insert-x',target.x+'px');
        rack.style.setProperty('--insert-y',target.y+'px');
        rack.style.setProperty('--insert-height',target.height+'px');
    }
    paintRack(drag.layout);
    animateTiles(before);
}
window.addEventListener('pointermove',event=>{
    if(!drag||drag.id!==event.pointerId)return;
    if(!drag.ghost){
        if(Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<5)return;
        rack.setPointerCapture(drag.id);
        drag.base=restoreSlots(slots,withPrevious(localView(),state.hands[0]));
        drag.ghost=drag.node.cloneNode(true);
        drag.ghost.removeAttribute('data-tile');drag.ghost.removeAttribute('data-piece');
        drag.ghost.setAttribute('aria-hidden','true');drag.ghost.tabIndex=-1;
        drag.ghost.classList.add('okey-ghost');
        drag.ghost.style.setProperty('--tile',drag.rect.width+'px');
        document.body.append(drag.ghost);
        drag.node.setAttribute('data-held','');
    }
    track(event);
});
window.addEventListener('pointerup',event=>{
    if(!drag||drag.id!==event.pointerId)return;
    if(!drag.ghost){cancelDrag();return;}
    track(event);
    const {tile,target:slot,layout}=drag;
    const target=document.elementFromPoint(event.clientX,event.clientY);
    const before=cancelDrag(false);
    skipClick=true;
    if(slot!==undefined){
        slots=layout.map(tile=>state.hands[0].includes(tile)?tile:null);
        render(before);save();playSound('move');return;
    }
    if(target?.closest('#discard')&&!grouping){move({type:'discard',tile},0,before);return;}
    if(target?.closest('#win')){move({type:'win',tile},0,before);return;}
    const group=target?.closest('[data-group]:not(:disabled)');
    if(group){selected=new Set([tile]);onGroup(Number(group.dataset.group),before);return;}
    render(before);
});
for(const type of ['pointercancel','lostpointercapture'])rack.addEventListener(type,()=>{
    if(drag?.ghost){skipClick=true;cancelDrag();}
});
window.addEventListener('pointercancel',()=>cancelDrag());
window.addEventListener('blur',()=>cancelDrag());
$('table-melds').addEventListener('click',event=>{
    const group=event.target.closest('[data-group]');
    if(group)onGroup(Number(group.dataset.group));
});
$('stock').addEventListener('click',()=>move({type:'draw'}));
$('previous').addEventListener('click',choosePrevious);
$('discard').addEventListener('click',()=>{if(selected.size===1)move({type:'discard',tile:[...selected][0]});});
$('win').addEventListener('click',()=>move({type:'win',tile:[...selected][0]}));
$('show-indicator').addEventListener('click',()=>move({type:'show'}));
$('sort-meld').addEventListener('click',()=>arrange('meld'));
$('sort-pair').addEventListener('click',()=>arrange('pair'));
$('prepare').addEventListener('click',()=>{grouping=true;selected.clear();notice='';render();});
$('add-draft').addEventListener('click',collect);
$('cancel-draft').addEventListener('click',()=>{resetChoice();render();});
$('submit-meld').addEventListener('click',()=>submit('meld'));
$('submit-pair').addEventListener('click',()=>submit('pair'));
$('result').addEventListener('click',()=>showResult());
$('next-round').addEventListener('click',()=>{if(state.result&&!state.result.matchOver)newMatch(true);});
$('new-match').addEventListener('click',()=>{
    $('match-hands').value=profile.hands??(is101?3:5);
    $('difficulty').value=profile.level;
    $('match-warning').textContent=state.result?.matchOver?'':'Mevcut maçı bırakırsan bu maçtan XP kazanmazsın.';
    $('match-dialog').showModal();
});
$('match-form').addEventListener('submit',event=>{
    event.preventDefault();
    const limit=Number($('match-hands').value),level=$('difficulty').value;
    if(!matchLengths.includes(limit)||!difficulties.includes(level))return;
    profile.hands=limit;profile.level=level;persistProfile();
    $('match-dialog').close();newMatch(false,limit,level);
});
$('prefs').addEventListener('click',()=>$('preferences').showModal());
$('stats').addEventListener('click',()=>{
    $('stat-rounds').textContent=stats.rounds;$('stat-wins').textContent=stats.wins;
    $('stat-streak').textContent=stats.bestStreak;$('stat-score').textContent=stats.best??'—';
    renderStats();$('statistics').showModal();
});
$('felt').addEventListener('change',e=>{preferences.felt=profile.felt=e.target.value;persistProfile();render();save();});
$('sound').addEventListener('click',()=>{preferences.sound=profile.sound=!preferences.sound;persistProfile();render();save();if(preferences.sound){effects.unlock();playSound('move');}else effects.stop();});

function updateSelectionScore(){
    if(!is101)return;
    const output=$('selection-score'),v=localView();
    const groups=draft.map(ids=>form(ids,v.joker,ids.length===2?'pair':'meld')).filter(Boolean);
    if(grouping&&selected.size){
        const ids=[...selected],kind=ids.length===2?'pair':'meld';
        const group=form(ids,v.joker,kind);
        if(group)groups.push(group);
        else if(ids.length>=6)groups.push(...(partition(ids,v.joker,'meld',{exact:true,limit:2500})||[]));
    }
    const points=groups.filter(g=>g.kind!=='pair').reduce((sum,g)=>sum+g.value,0);
    const pairs=groups.filter(g=>g.kind==='pair').length;
    output.hidden=!(grouping||draft.length);
    output.textContent='Seçilen perler: '+points+' puan'+(pairs?' · '+pairs+' çift':'');
}
function awardText(award){
    return '+'+award.xp+' XP'+(award.levelUp?' · Yeni seviye: '+career.level.name:'')+
        (award.badges.length?' · '+award.badges.join(' · '):'');
}
function notifyAward(award){
    const notice=$('xp-notice');
    notice.textContent=awardText(award);
    notice.toggleAttribute('data-level-up',award.levelUp);
    notice.hidden=false;
}
function renderCareer(){
    refreshCareer();
    const {xp,level}=career,progress=$('career-progress');
    $('career-level').textContent=level.name;
    $('career-xp').textContent=xp.toLocaleString('tr-TR')+' XP';
    progress.max=level.next?level.next[0]-level.threshold:1;
    progress.value=level.next?xp-level.threshold:1;
    $('career-next').textContent=level.next
        ?level.next[1]+' seviyesine '+(level.next[0]-xp).toLocaleString('tr-TR')+' XP'
        :'En yüksek seviyedesin.';
}
function renderStats(){
    refreshCareer();
    const game=career.games[variant];
    const fields=[
        ['Tamamlanan maç',game.matches],['Galibiyet',game.wins],['Mağlubiyet',game.losses],['Beraberlik',game.ties],
        ['Galibiyet oranı',game.matches?'%'+(100*game.wins/game.matches).toLocaleString('tr-TR',{maximumFractionDigits:1}):'—'],
        ['En uzun galibiyet serisi',game.bestStreak],['En iyi maç puanı',game.best??'—']
    ];
    $('match-stats').replaceChildren(...fields.map(([label,value])=>{
        const item=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');
        dt.textContent=label;dd.textContent=value;item.append(dt,dd);return item;
    }));
    $('achievements').replaceChildren(...achievementList(variant).map(([id,label])=>{
        const item=document.createElement('li'),earned=game.badges.has(id);
        item.toggleAttribute('data-earned',earned);
        item.textContent=(earned?'✓ ':'○ ')+label;
        return item;
    }));
}
for(const length of matchLengths)$('match-hands').add(new Option(length+' el',length));
$('avatar-options').replaceChildren(...avatarNames.map((name,index)=>{
    const label=document.createElement('label'),radio=document.createElement('input'),image=document.createElement('span');
    radio.type='radio';radio.name='avatar';radio.value=index;radio.setAttribute('aria-label',name);
    image.title=name;image.innerHTML=avatarMarkup(index);
    label.append(radio,image);return label;
}));
$('profile-open').addEventListener('click',()=>{
    renderCareer();
    $('nickname').value=profile.name;
    $('avatar-options').querySelector('[value="'+profile.avatar+'"]').checked=true;
    $('profile-dialog').showModal();
});
$('profile-form').addEventListener('submit',event=>{
    event.preventDefault();
    const fields=new FormData(event.currentTarget);
    profile=profileFrom({...profile,name:fields.get('nickname'),avatar:Number(fields.get('avatar'))});
    names[0]=profile.name;persistProfile();
    $('profile-dialog').close();render();
});
addEventListener('storage',event=>{
    if(event.key===profileKey){
        profile=loadProfile();names[0]=profile.name;
        preferences.felt=profile.felt??preferences.felt;
        preferences.sound=profile.sound??preferences.sound;
        if(!preferences.sound)effects.stop();
        render();
    }
    if($('profile-dialog').open)renderCareer();
    if($('statistics').open)renderStats();
});

const fullscreen=document.documentElement.requestFullscreen?.bind(document.documentElement)||
    document.documentElement.webkitRequestFullscreen?.bind(document.documentElement);
show('fullscreen',Boolean(fullscreen));
$('fullscreen').addEventListener('click',async()=>{
    try{
        if(document.fullscreenElement||document.webkitFullscreenElement){
            if(document.exitFullscreen) await document.exitFullscreen();
            else document.webkitExitFullscreen?.();
        }
        else await fullscreen?.();
    }catch{}
});
document.addEventListener('visibilitychange',schedule);
render();save();schedule();
