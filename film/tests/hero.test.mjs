import test from 'node:test';
import assert from 'node:assert/strict';
import {wrapSlide,swipeSlide,loadSlideArt} from '../film-hero.mjs';
test('carousel loops in both directions, including rapid clicks',()=>{
 assert.equal(wrapSlide(-1,5),4);assert.equal(wrapSlide(5,5),0);assert.equal(wrapSlide(-17,5),3);assert.equal(wrapSlide(12,5),2);assert.equal(wrapSlide(0,0),0);
});
test('touch gestures distinguish swipes from vertical scrolling and small movement',()=>{
 assert.equal(swipeSlide(-84,18),1);assert.equal(swipeSlide(72,-16),-1);assert.equal(swipeSlide(60,80),0);assert.equal(swipeSlide(15,0),0);
});
const mockImage=(valid)=>()=>({set src(url){this.url=url;queueMicrotask(()=>{if(valid.includes(url))this.onload?.();else this.onerror?.()})},get src(){return this.url}});
test('preload returns landscape artwork, falls back to poster, and safely handles both missing',async()=>{
 assert.deepEqual(await loadSlideArt('bg','poster',{makeImage:mockImage(['bg'])}),{src:'bg',poster:false});
 assert.deepEqual(await loadSlideArt('bg','poster',{makeImage:mockImage(['poster'])}),{src:'poster',poster:true});
 assert.equal(await loadSlideArt('bg','poster',{makeImage:mockImage([])}),null);
 assert.deepEqual(await loadSlideArt('','poster',{makeImage:mockImage(['poster'])}),{src:'poster',poster:true});
 assert.equal(await loadSlideArt('','',{makeImage:mockImage([])}),null);
});
