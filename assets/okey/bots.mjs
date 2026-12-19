import { classicalWin } from './classic.mjs';
import { groupPlan, validateLay, playable } from './hundred.mjs';
import { color, extend, faceOf, number, wild } from './tiles.mjs';
import { previous } from './engine.mjs';

function value(tile,hand,joker,level,preferPairs,allowHighAce) {
    if(wild(tile,joker)) return 80;
    const face=faceOf(tile,joker);
    let result=0;
    for(const other of hand){
        if(other===tile||wild(other,joker)) continue;
        const otherFace=faceOf(other,joker), distance=Math.abs(number(face)-number(otherFace));
        if(face===otherFace) result+=preferPairs?10:2;
        else if(distance===0) result+=3;
        else if(color(face)===color(otherFace)&&(distance===1||distance===2||(allowHighAce&&distance===12))) result+=distance===2?2:4;
    }
    if(level==='hard') result+=number(face)/24;
    return result;
}
const bestDiscard=(hand,view,level,random)=>{
    const pairs=hand.filter(tile=>hand.some(other=>other!==tile&&faceOf(other,view.joker)===faceOf(tile,view.joker))).length;
    return hand.map(tile=>[tile,value(tile,hand,view.joker,level,pairs>=8,view.variant==='classic')+
        (level==='easy'?random()*6:0)+(view.variant==='101'&&playable(view,tile)?24:0)])
        .sort((a,b)=>a[1]-b[1])[0][0];
};

function plans(view,hand,required,level){
    for(const kind of view.opened[view.seat]==='pair'?['pair']:['meld','pair']){
        const groups=groupPlan(hand,view.joker,kind,{required,opening:!view.opened[view.seat],limit:level==='hard'?15000:5000}).map(group=>group.tiles);
        if(validateLay(view,groups,kind,hand,required)) return {kind,groups};
    }
}
function additions(view,tile){
    const group=view.table.findIndex(g=>extend(g,tile,view.joker));
    return group===-1?null:{group,tile};
}

// Input is a seat's projection. This function never receives the deck or other racks.
export function botAction(view,level,random=Math.random){
    const {hand,joker,seat}=view, other=view.discarded[previous(seat)];
    const is101=view.variant==='101';
    if(!is101&&view.first[seat]&&!view.shown[seat]&&hand.some(tile=>(tile>>1)===(view.indicator>>1))) return {type:'show'};
    if(view.phase==='draw'){
        if(other!==undefined){
            if(is101&&view.opened[seat]&&hand.length&&level!=='easy'){
                const add=additions(view,other);
                if(add)return {type:'takeAdd',...add};
            }
            if(is101&&level!=='easy'&&(!view.opened[seat]||level==='hard')){
                const plan=plans(view,[...hand,other],other,level);
                if(plan)return {type:'takeLay',...plan};
            }
            if(!is101){
                const candidate=[...hand,other];
                if(wild(other,joker)||value(other,candidate,joker,level,false,true)>=(level==='easy'?11:7)||
                    candidate.some(tile=>classicalWin(candidate,tile,joker)))return {type:'take'};
            }
        }
        return {type:'draw'};
    }
    if(!is101){
        const ordered=[...hand].sort((a,b)=>Number(wild(b,joker))-Number(wild(a,joker)));
        for(const tile of ordered) if(classicalWin(hand,tile,joker)) return {type:'win',tile};
    }else if(hand.length>1){
        if(view.opened[seat]){
            for(const tile of hand) if(!wild(tile,joker)){
                const add=additions(view,tile);
                if(add)return {type:'add',...add};
            }
        }
        const plan=plans(view,hand,undefined,level);
        if(plan)return {type:'lay',...plan};
        if(view.opened[seat]&&level==='hard') for(const tile of hand){
            const add=additions(view,tile); if(add)return {type:'add',...add};
        }
    }
    return {type:'discard',tile:bestDiscard(hand,view,level,random)};
}
