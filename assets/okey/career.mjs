export const levels=[
    [0,'Çaylak'],[500,'Başlangıç'],[1500,'Amatör'],[3000,'Tecrübeli'],
    [6000,'Profesyonel'],[10000,'Usta'],[25000,'Okey Efsanesi']
];
export const matchLengths=[1,3,5,7,10];
export const difficulties=['easy','medium','hard'];
export const finishKinds={okey:'Okeyle bitiş',pair:'Çiftle bitiş',hand:'Elden bitiş'};
export const profileKey='atis-oyun:okey:local-profile:v1';
const historyPrefix='atis-oyun:okey:local-match:v1:';

export function profileFrom(value){
    const name=typeof value?.name==='string'?Array.from(value.name.trim()).slice(0,20).join(''):'';
    return {
        name:name||'Sen',avatar:Number.isInteger(value?.avatar)&&value.avatar>=0&&value.avatar<16?value.avatar:0,
        level:difficulties.includes(value?.level)?value.level:'medium',
        hands:matchLengths.includes(value?.hands)?value.hands:null,
        felt:['green','burgundy','navy'].includes(value?.felt)?value.felt:null,
        sound:typeof value?.sound==='boolean'?value.sound:null
    };
}
export function levelFor(xp){
    const index=levels.findLastIndex(([threshold])=>xp>=threshold);
    const [threshold,name]=levels[Math.max(0,index)];
    return {name,threshold,next:levels[index+1]};
}

export function completedMatch(match,variant,result,scores,finishedAt){
    if(!result?.matchOver)return null;
    const best=(variant==='classic'?Math.max:Math.min)(...scores);
    return {id:match.id,variant,level:match.level,finishedAt,scores:[...scores],
        won:scores[0]===best&&scores.filter(score=>score===best).length===1,
        tied:scores[0]===best&&scores.filter(score=>score===best).length>1,
        finishes:[...new Set(match.finishes)]};
}

export function storeMatch(storage,entry){
    const key=historyPrefix+entry.id;
    const existing=storage.getItem(key);
    if(existing)return JSON.parse(existing);
    storage.setItem(key,JSON.stringify(entry));
    return entry;
}
export function readMatches(storage){
    const matches=[];
    for(let i=0;i<storage.length;i++){
        const key=storage.key(i);
        if(!key?.startsWith(historyPrefix))continue;
        try{
            const entry=JSON.parse(storage.getItem(key));
            if(entry?.id===key.slice(historyPrefix.length)&&['classic','101'].includes(entry.variant)&&
                difficulties.includes(entry.level)&&Array.isArray(entry.finishes)&&Array.isArray(entry.scores))matches.push(entry);
        }catch{}
    }
    return matches;
}

export function achievementList(variant){
    return [
        ['win1','İlk galibiyet',35,s=>s.wins>=1],
        ['win10','10 galibiyet',75,s=>s.wins>=10],
        ['win50','50 galibiyet',175,s=>s.wins>=50],
        ['win100','100 galibiyet',300,s=>s.wins>=100],
        ['streak3','Üst üste 3 galibiyet',60,s=>s.streak>=3],
        ['streak5','Üst üste 5 galibiyet',100,s=>s.streak>=5],
        ['hard','Zor rakiplere karşı galibiyet',65,(s,m)=>m.won&&m.level==='hard'],
        ...Object.entries(finishKinds).filter(([key])=>key!=='hand'||variant==='101')
            .map(([key,label])=>[key,label,40,(s,m)=>m.finishes.includes(key)])
    ];
}

export function careerFrom(matches){
    const empty=()=>({matches:0,wins:0,losses:0,ties:0,streak:0,bestStreak:0,best:null,badges:new Set()});
    const games={classic:empty(),'101':empty()}, awards=new Map();
    let xp=0;
    const ordered=[...matches].sort((a,b)=>a.finishedAt-b.finishedAt||a.id.localeCompare(b.id));
    for(const match of ordered){
        if(awards.has(match.id))continue;
        const game=games[match.variant],difficulty=difficulties.indexOf(match.level);
        game.matches++;
        if(match.won)game.wins++;
        else if(match.tied)game.ties++;
        else game.losses++;
        game.streak=match.won?game.streak+1:0;
        game.bestStreak=Math.max(game.bestStreak,game.streak);
        const points=match.scores[0];
        game.best=game.best===null?points:(match.variant==='classic'?Math.max:Math.min)(game.best,points);
        const before=xp;
        xp+=25+10*difficulty+(match.won?25+10*difficulty:0);
        const badges=[];
        for(const [key,label,bonus,qualifies] of achievementList(match.variant)){
            if(game.badges.has(key)||!qualifies(game,match))continue;
            game.badges.add(key);badges.push(label);xp+=bonus;
        }
        awards.set(match.id,{xp:xp-before,badges,levelUp:levelFor(before).name!==levelFor(xp).name});
    }
    return {xp,games,awards,level:levelFor(xp)};
}
