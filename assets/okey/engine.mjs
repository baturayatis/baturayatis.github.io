import { classic, classicalWin, classicScore } from './classic.mjs';
import { hundred, hundredScore, playable, validateLay } from './hundred.mjs';
import { extend, faceOf, okeyFace, wild } from './tiles.mjs';

export const variants={classic,'101':hundred};
export const previous = seat => (seat+3)%4;
export const last = array=>array.at(-1);
export const tileSet=()=>Array.from({length:106},(_,i)=>i);

export function newRound(variant, {starter=0, scores, round=1, matchLimit=null, random=Math.random}={}) {
    const rules=variants[variant];
    const stock=tileSet();
    for (let i=stock.length-1;i>0;i--){
        const at=Math.floor(random()*(i+1));
        [stock[i],stock[at]]=[stock[at],stock[i]];
    }
    const indicator=stock.splice(stock.findIndex(tile=>tile<104),1)[0];
    const hands=Array.from({length:4},(_,i)=>stock.splice(0,rules.handSize+Number(i===starter)));
    return {
        variant,starter,round,matchLimit,turn:starter,phase:'discard',indicator,joker:okeyFace(indicator),
        hands,stock,discards:[[],[],[],[]],opened:[null,null,null,null],table:[],
        penalties:[0,0,0,0],handFinish:[false,false,false,false],shown:[false,false,false,false],
        first:[true,true,true,true],scores:scores?.slice()||Array(4).fill(rules.initialScore),
        result:null,revision:0,event:{type:'deal',seat:starter}
    };
}

export function viewFor(state,seat){
    const {variant,starter,round,turn,phase,indicator,joker,discards,opened,table,penalties,first,shown,scores,result,revision,event}=state;
    return structuredClone({variant,starter,round,turn,phase,indicator,joker,opened,table,penalties,first,shown,scores,result,revision,event,
        hand:state.hands[seat], counts:state.hands.map(h=>h.length), stockCount:state.stock.length,
        discarded:discards.map(last), discardCounts:discards.map(stack=>stack.length),seat});
}

const fail=error=>({ok:false,error});
const discardTile=(state,seat,tile)=>{
    state.hands[seat]=state.hands[seat].filter(id=>id!==tile);
    state.discards[seat].push(tile);
};
function finish(state,winner,tile,kind,proof){
    const delta=state.variant==='classic'?classicScore(winner,proof):hundredScore(state,winner,tile);
    state.scores=state.scores.map((score,i)=>score+delta[i]);
    state.result={winner,kind,delta,groups:proof?.groups??null,
        matchOver:state.variant==='classic'
            ? state.scores.some(score=>score<=0)||(state.matchLimit!=null&&state.round>=state.matchLimit)
            : state.round>=(state.matchLimit??3)};
    state.phase='ended';
}
function putGroups(state,laid,ids,kind,handFinish){
    const seat=state.turn;
    state.hands[seat]=state.hands[seat].filter(tile=>!ids.includes(tile));
    if(!state.opened[seat]){
        state.opened[seat]=kind;
        state.handFinish[seat]=handFinish;
    }
    state.table.push(...laid.map(group=>({...group,owner:seat})));
}

export function transition(state,seat,action){
    if (!action||!Number.isInteger(seat)||seat!==state.turn||state.phase==='ended') return fail('Sıra bu oyuncuda değil.');
    if (action.revision!==undefined&&action.revision!==state.revision) return fail('Masa değişti. Hamleyi yeniden seç.');
    const next=structuredClone(state), hand=next.hands[seat];
    const is101=next.variant==='101', from=previous(seat), thrown=last(next.discards[from]);
    const type=action.type,tile=action.tile;
    // Only public action labels and already-public tile IDs appear in events.
    next.event={type,seat};
    switch(type){
    case 'show':
        if(is101||!next.first[seat]||next.shown[seat]||!hand.some(id=>(id>>1)===(next.indicator>>1))) return fail('Gösterge ilk hamle öncesinde gösterilebilir.');
        next.shown[seat]=true;
        next.scores=next.scores.map((v,i)=>i===seat?v:v-1);
        break;
    case 'draw':
        if(next.phase!=='draw') return fail('Bu tur zaten taş aldın.');
        next.first[seat]=false;
        if(!next.stock.length) finish(next,null,null,'stock');
        else {hand.push(next.stock.pop());next.phase='discard';}
        break;
    case 'take':
        if(is101||next.phase!=='draw'||thrown===undefined) return fail('Yandaki taş alınamıyor.');
        next.first[seat]=false;
        hand.push(next.discards[from].pop()); next.phase='discard';
        next.event.tile=thrown;
        break;
    case 'takeLay':
    case 'lay': {
        const take=type==='takeLay';
        if(!is101||next.phase!==(take?'draw':'discard')||(take&&thrown===undefined)) return fail('Bu aşamada per açılamaz.');
        const candidate=take?[...hand,thrown]:hand;
        const result=validateLay(next,action.groups,action.kind,candidate,take?thrown:undefined);
        if(!result) return fail('Perleri, açma sınırını ve son atış için kalacak taşı kontrol et.');
        if(take){hand.push(next.discards[from].pop());next.phase='discard';next.event.tile=thrown;next.first[seat]=false;}
        putGroups(next,result.laid,result.ids,action.kind,result.handFinish);
        break;
    }
    case 'takeAdd':
    case 'add': {
        const take=type==='takeAdd', group=Number.isInteger(action.group)?next.table[action.group]:null, id=take?thrown:tile;
        if(!is101||!next.opened[seat]||next.phase!==(take?'draw':'discard')||!group||
            (take?id===undefined:!hand.includes(id))||hand.length+(take?1:0)<2) return fail('Taş şu anda işlenemez.');
        const added=extend(group,id,next.joker);
        if(!added) return fail('Bu taş seçilen pere uymaz.');
        if(take){hand.push(next.discards[from].pop());next.phase='discard';next.first[seat]=false;}
        next.hands[seat]=hand.filter(value=>value!==id);
        next.table[action.group]={...added,owner:group.owner};
        next.event.tile=id;
        break;
    }
    case 'exchange': {
        const group=Number.isInteger(action.group)?next.table[action.group]:null, at=group?.tiles.indexOf(action.joker)??-1;
        if(!is101||!next.opened[seat]||next.phase!=='discard'||!group||at<0||!hand.includes(tile)||
            !wild(action.joker,next.joker)||wild(tile,next.joker)||faceOf(tile,next.joker)!==group.faces[at]) return fail('Yerdeki okey ancak temsil ettiği taşla değiştirilebilir.');
        group.tiles[at]=tile;
        next.hands[seat]=hand.map(id=>id===tile?action.joker:id);
        next.event.tile=tile;
        break;
    }
    case 'win': {
        if(is101||next.phase!=='discard') return fail('Bitiş için önce taş çekmelisin.');
        const proof=classicalWin(hand,tile,next.joker,action.kind);
        if(!proof) return fail('Kalan 14 taş geçerli perlerden veya yedi çiftten oluşmalı.');
        discardTile(next,seat,tile);
        finish(next,seat,tile,proof.kind,proof);
        next.event.tile=tile;
        break;
    }
    case 'discard':
        if(next.phase!=='discard'||!hand.includes(tile)) return fail('Atmak için ıstakandan bir taş seç.');
        if(is101&&hand.length===1&&next.opened[seat]){
            discardTile(next,seat,tile);
            finish(next,seat,tile,next.opened[seat]);
        }else{
            if(is101&&(wild(tile,next.joker)||playable(next,tile))) next.penalties[seat]+=101;
            discardTile(next,seat,tile);
            next.first[seat]=false;
            next.handFinish[seat]=false;
            next.turn=(seat+1)%4; next.phase='draw';
        }
        next.event.tile=tile;
        break;
    default:return fail('Bilinmeyen hamle.');
    }
    next.revision++;
    return {ok:true,state:next};
}

export function intact(state){
    if(!state||!variants[state.variant]||!Array.isArray(state.hands)||state.hands.length!==4||
       !Array.isArray(state.stock)||!Array.isArray(state.discards)||state.discards.length!==4||
       !Array.isArray(state.table)||!Array.isArray(state.scores)||state.scores.length!==4||
       !Array.isArray(state.opened)||!Array.isArray(state.first)||!Array.isArray(state.shown)||
       !Array.isArray(state.handFinish)||!Array.isArray(state.penalties)||
       !Number.isInteger(state.turn)||state.turn<0||state.turn>3||!Number.isSafeInteger(state.revision)||
       !['draw','discard','ended'].includes(state.phase)||state.indicator<0||state.indicator>=104||state.joker!==okeyFace(state.indicator)) return false;
    try{
        const tiles=[state.indicator,...state.stock,...state.hands.flat(),...state.discards.flat(),...state.table.flatMap(g=>g.tiles)];
        return tiles.length===106&&new Set(tiles).size===106&&tiles.every(id=>Number.isInteger(id)&&id>=0&&id<106);
    }catch{return false;}
}
