import { partition,wild } from './tiles.mjs';

export const classic = { id:'classic', handSize:14, initialScore:20 };

export function classicalWin(hand,tile,joker,prefer) {
    const remaining=hand.filter(id=>id!==tile);
    if(!hand.includes(tile)||remaining.length!==14) return null;
    const kinds=prefer==='pair'?['pair']:prefer==='meld'?['meld']:['pair','meld'];
    for(const kind of kinds) {
        const groups=partition(remaining,joker,kind,{highAce:true,exact:true});
        if(groups) return {groups,kind,multiplier:(kind==='pair'||wild(tile,joker))?2:1};
    }
    return null;
}

export function classicScore(winner,result){
    return Array.from({length:4},(_,seat)=>winner===null||winner===seat?0:-2*result.multiplier);
}
