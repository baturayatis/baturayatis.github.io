export const colors = ['Kırmızı', 'Sarı', 'Mavi', 'Siyah'];
export const number = face => face % 13 + 1;
export const color = face => Math.floor(face / 13);
export const okeyFace = indicator => color(indicator >> 1) * 13 + number(indicator >> 1) % 13;
export const wild = (tile, joker) => tile < 104 && (tile >> 1) === joker;
export const faceOf = (tile, joker) => tile >= 104 ? joker : tile >> 1;

export function tileName(tile, joker) {
    const face = faceOf(tile, joker);
    return (tile >= 104 ? 'Sahte okey, ' : wild(tile, joker) ? 'Okey, ' : '') +
        colors[color(face)] + ' ' + number(face);
}

function patterns(highAce, pairs) {
    if (pairs) return Array.from({length:52}, (_,i)=>[i,i]);
    const result = [];
    for (let c=0;c<4;c++) {
        const row = Array.from({length:13},(_,i)=>13*c+i);
        if (highAce) row.push(13*c);
        for (let i=0;i<13;i++) for(let j=i+3;j<=row.length;j++) {
            if (j-i<=13) result.push(row.slice(i,j));
        }
    }
    for (let n=0;n<13;n++) {
        const faces = Array.from({length:4},(_,c)=>13*c+n);
        result.push(faces);
        for (let omit=0;omit<4;omit++) result.push(faces.filter((_,i)=>i!==omit));
    }
    return result;
}

const pairs = patterns(false, true);
const straight = patterns(false, false);
const classic = patterns(true, false);
const templatesFor = (kind, highAce) => kind === 'pair' ? pairs : highAce ? classic : straight;

export function forms(tiles, joker, kind, highAce = false) {
    return templatesFor(kind,highAce).filter(template=>template.length===tiles.length).flatMap(template=>{
        const remaining=tiles.slice();
        const ordered=template.map(face=>{
            const at=remaining.findIndex(tile=>!wild(tile,joker)&&faceOf(tile,joker)===face);
            return at<0 ? null : remaining.splice(at,1)[0];
        });
        if (remaining.some(tile=>!wild(tile,joker))) return [];
        return [{kind,faces:template,tiles:ordered.map(tile=>tile??remaining.shift()),value:template.reduce((sum,face)=>sum+number(face),0)}];
    });
}

export function form(tiles, joker, kind, highAce=false) {
    return forms(tiles,joker,kind,highAce).sort((a,b)=>b.value-a.value)[0];
}

export function groupOptions(tiles, joker, kind, highAce=false) {
    const byFace=Array.from({length:52},()=>[]);
    const jokers=[];
    tiles.forEach((tile,i)=>(wild(tile,joker)?jokers:byFace[faceOf(tile,joker)]).push(i));
    const seen=new Map();
    for (const template of templatesFor(kind,highAce)) {
        if (template.length>tiles.length || template.filter(face=>!byFace[face].length).length>jokers.length) continue;
        const choices=template.map(face=>[...byFace[face],...jokers]);
        const value=template.reduce((sum,face)=>sum+number(face),0);
        const build=(i,mask,ordered)=>{
            if(i===choices.length){
                if (!seen.has(mask)||seen.get(mask).value<value) seen.set(mask,{kind,mask,faces:template,tiles:ordered,value});
                return;
            }
            for(const index of choices[i]) if (!(mask&(1<<index))) build(i+1,mask|(1<<index),[...ordered,tiles[index]]);
        };
        build(0,0,[]);
    }
    return [...seen.values()];
}

// Bit masks describe physical tiles. A group can consume each physical tile only once.
export function partition(tiles,joker,kind,{highAce=false,exact=false,reserve=0,metric='tiles',required,limit=Infinity}={}) {
    if(required!==undefined&&!tiles.includes(required)) return null;
    const options=groupOptions(tiles,joker,kind,highAce);
    const byIndex=tiles.map((_,i)=>options.filter(group=>group.mask&(1<<i)));
    const all=(1<<tiles.length)-1, needed=required===undefined?0:1<<tiles.indexOf(required);
    const memo=new Map();
    let visits=0;
    const score=group=>metric==='points'?group.value:group.tiles.length*100+group.value;
    function walk(mask,left,needs) {
        if(!mask) return left===0&&needs===0 ? {score:0,groups:[]} : null;
        if(++visits>limit) return null;
        const key=mask*8+left*2+Number(Boolean(needs));
        if(memo.has(key)) return memo.get(key);
        const bit=mask&-mask,index=31-Math.clz32(bit);
        let best=null;
        if(!exact||left>0) {
            if(!(needs&bit)) best=walk(mask^bit,Math.max(0,left-1),needs);
        }
        for(const group of byIndex[index]) if((group.mask&mask)===group.mask){
            const rest=walk(mask^group.mask,left,needs&~group.mask);
            if(rest&&(!best||rest.score+score(group)>best.score)) {
                best={score:rest.score+score(group),groups:[group,...rest.groups]};
                if(exact&&metric==='tiles') break;
            }
        }
        memo.set(key,best);
        return best;
    }
    return walk(all,reserve,needed)?.groups ?? null;
}

export function extend(group,tile,joker) {
    if(group.kind==='pair') return;
    const existing=new Map(group.faces.map((face,index)=>[face,group.tiles[index]]));
    const target=straight.find(template=>{
        if(template.length!==group.tiles.length+1||!group.faces.every(face=>template.includes(face))) return false;
        const missing=template.find(face=>!existing.has(face));
        return wild(tile,joker)||missing===faceOf(tile,joker);
    });
    if(target) return {kind:group.kind,faces:target,tiles:target.map(face=>existing.get(face)??tile),
        value:target.reduce((sum,face)=>sum+number(face),0)};
}
