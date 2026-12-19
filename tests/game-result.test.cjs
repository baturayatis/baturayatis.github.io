const assert=require('node:assert/strict');
class Element{
 constructor(){this.dataset={};this.children=[];this.classes=new Set();this.classList={add:x=>this.classes.add(x),contains:x=>this.classes.has(x),remove:x=>this.classes.delete(x)};this.attributes={};this.textContent='';}
 setAttribute(k,v){this.attributes[k]=v}
 append(...children){this.children.push(...children)}
 replaceChildren(...children){this.children=children;this.textContent=''}
 getBoundingClientRect(){return {top:20,bottom:100}}
}
global.document={createElement:()=>new Element()};
global.window={innerHeight:900};
require('../assets/game-result.js');
for(const [kind,label] of [['win','KAZANDIN!'],['loss','KAYBETTİN'],['draw','BERABERE'],['info','OYUN BİTTİ']]){
 const node=new Element();AtisGameResult.show(node,kind,'Sonuç ayrıntısı');
 assert.equal(node.dataset.outcome,kind);
 assert.equal(node.children[1].children[0].textContent,label);
 assert.equal(node.children[1].children[1].textContent,'Sonuç ayrıntısı');
 assert.equal(node.children[0].attributes['aria-hidden'],'true');
 const original=node.children;
 AtisGameResult.show(node,kind,'Sonuç ayrıntısı');
 assert.equal(original,node.children,'identical result must not be rebuilt');
 AtisGameResult.clear(node);
 assert.equal(node.dataset.outcome,undefined);
 assert.equal(node.children.length,0);
}
const node=new Element();AtisGameResult.show(node,'win','Tur',{title:'ELİ KAZANDIN!',flash:false});assert.equal(node.children[1].children[0].textContent,'ELİ KAZANDIN!');
console.log('PASS game-result: win, loss, draw, info, custom title, idempotent rendering, clearing.');
