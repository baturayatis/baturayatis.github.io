import { extend, faceOf, form, number, partition, wild } from './tiles.mjs';

export const hundred={id:'101',handSize:21,initialScore:0};
export const tilePoints=(tile,joker)=>wild(tile,joker)?101:number(faceOf(tile,joker));

export function groupPlan(hand,joker,kind,{required,opening=false,limit=12000}={}) {
    if(opening&&kind==='meld'){
        const all=partition(hand,joker,kind,{exact:true,reserve:1,required,limit});
        if(all) return all;
    }
    return partition(hand,joker,kind,{reserve:1,metric:opening&&kind==='meld'?'points':'tiles',required,limit})||[];
}

export function validateLay(current,groups,kind,hand,required) {
    if(!Array.isArray(groups)||!groups.length||groups.length>11||!['pair','meld'].includes(kind)||groups.some(group=>!Array.isArray(group)||group.length>13)) return null;
    const ids=groups.flat();
    if(new Set(ids).size!==ids.length||ids.length>=hand.length||ids.some(id=>!hand.includes(id))||
        (required!==undefined&&!ids.includes(required))) return null;
    const own=current.opened[current.turn];
    if((own==='pair'&&kind==='meld')||(own==='meld'&&kind==='pair'&&!current.opened.includes('pair'))) return null;
    const laid=groups.map(group=>form(group,current.joker,kind));
    if(laid.some(group=>!group)) return null;
    const handFinish=!own&&kind==='meld'&&ids.length===hand.length-1;
    if(!own&&!handFinish&&(kind==='pair'?laid.length<5:laid.reduce((s,g)=>s+g.value,0)<101)) return null;
    return {laid,ids,handFinish:handFinish&&!current.opened.some(Boolean)};
}

export function hundredScore(state,winner,last){
    const type=winner===null?null:state.opened[winner];
    const multiplier=(type==='pair'||(winner!==null&&state.handFinish[winner])?2:1)*
        (winner!==null&&wild(last,state.joker)?2:1);
    return state.hands.map((hand,seat)=>{
        if(seat===winner) return state.penalties[seat]-101*multiplier;
        const base=state.opened[seat]?hand.reduce((s,t)=>s+tilePoints(t,state.joker),0)*(state.opened[seat]==='pair'?2:1):202;
        return state.penalties[seat]+base*multiplier;
    });
}

export function playable(state,tile){
    return state.table.some(group=>extend(group,tile,state.joker));
}
