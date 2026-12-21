import assert from 'node:assert/strict';
import {pickColor,watchedCountThisYear,celebrateText} from '../film-motion.mjs';
const fill=(n,rgb)=>{const a=[];for(let i=0;i<n;i++)a.push(...rgb,255);return a};
{ // orange-dominant poster → warm accent, dark warm bg
 const c=pickColor([...fill(600,[230,130,40]),...fill(264,[20,20,20])]);assert.ok(c);const [r,g,b]=c.accent;assert.ok(r>g&&g>b,'warm');assert.ok(c.bg.every(v=>v<45),'dark bg');
}
{ // grey poster → null
 assert.equal(pickColor(fill(864,[120,120,120])),null);
}
{ // green wins over small red
 const c=pickColor([...fill(700,[40,200,90]),...fill(100,[220,30,30]),...fill(64,[0,0,0])]);assert.ok(c.accent[1]>c.accent[0]);
}
const y=new Date().getFullYear(),t=new Date(y,5,1).getTime();
assert.equal(watchedCountThisYear([{type:'movie',status:'watched',watchedAt:t},{type:'movie',status:'watched',watchedAt:new Date(y-1,5,1).getTime()},{type:'tv',status:'watched',watchedAt:t}],'movie'),1);
assert.equal(celebrateText('movie',3),'Bu yıl 3. filmin!');assert.equal(celebrateText('tv',2),'Bu yıl bitirdiğin 2. dizi!');
