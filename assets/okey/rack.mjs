export const columns=14;
export const capacity=columns*2;

export function restoreSlots(slots,hand){
    const remaining=new Set(hand);
    const result=Array.from({length:capacity},(_,i)=>remaining.delete(slots[i])?slots[i]:null);
    for(const tile of remaining) result[result.indexOf(null)]=tile;
    return result;
}

export function placeTile(slots,tile,target,side=0){
    const from=slots.indexOf(tile);
    if(from<0||target<0||target>=slots.length||from===target)return slots;
    const result=slots.slice();
    if(result[target]===null||!side){
        [result[from],result[target]]=[result[target],result[from]];
        return result;
    }

    result[from]=null;
    const start=Math.floor(target/columns)*columns;
    const end=start+columns;
    const boundary=target+(side>0?1:0);
    let left=boundary-1,right=boundary;
    while(left>=start&&result[left]!==null)left--;
    while(right<end&&result[right]!==null)right++;
    if(left<start&&right===end)return slots;

    if(right<end&&(left<start||right-boundary<=boundary-1-left)){
        for(let i=right;i>boundary;i--)result[i]=result[i-1];
        result[boundary]=tile;
    }else{
        for(let i=left;i<boundary-1;i++)result[i]=result[i+1];
        result[boundary-1]=tile;
    }
    return result;
}

export function slotTarget(x, centers, layout, dragged, pointerType){
    const nearest=centers.reduce((best,center,i)=>
        Math.abs(x-center)<Math.abs(x-centers[best])?i:best,0);
    const pitch=centers[1]-centers[0];
    const offset=x-centers[nearest];
    const side=Math.abs(offset)>pitch*(pointerType==='touch'?.21:.28)?Math.sign(offset):0;
    const neighbor=nearest+side;
    // Only occupied neighbors define a seam. Empty cells remain direct drop targets.
    const occupied=tile=>tile!==null&&tile!==dragged;
    return {column:nearest,side:side&&neighbor>=0&&neighbor<centers.length&&
        occupied(layout[nearest])&&occupied(layout[neighbor])?side:0};
}
