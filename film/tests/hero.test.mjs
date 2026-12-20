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

import {createSlideClock} from '../film-hero.mjs';
test('autoplay advances every 8 seconds, skips hidden/paused states, and cancels cleanly',async()=>{
 let id=0,allowed=true,count=0;const jobs=new Map();
 const schedule=(callback,delay)=>{assert.equal(delay,8000);jobs.set(++id,callback);return id};
 const clock=createSlideClock({advance:()=>{count++},canAdvance:()=>allowed,schedule,cancel:key=>jobs.delete(key)});
 const tick=async()=>{assert.equal(jobs.size,1);const [key,cb]=[...jobs][0];jobs.delete(key);await cb()};
 clock.restart();await tick();assert.equal(count,1);allowed=false;await tick();assert.equal(count,1);allowed=true;clock.restart();assert.equal(jobs.size,1);await tick();assert.equal(count,2);clock.stop();assert.equal(jobs.size,0);
});
test('stopping or restarting during an in-flight automatic transition never creates duplicate clocks',async()=>{
 const jobs=new Map();let id=0,release;
 const clock=createSlideClock({advance:()=>new Promise(resolve=>release=resolve),schedule:cb=>{jobs.set(++id,cb);return id},cancel:key=>jobs.delete(key)});
 clock.restart();const [key,callback]=[...jobs][0];jobs.delete(key);const transition=callback();
 clock.restart();assert.equal(jobs.size,1);release();await transition;assert.equal(jobs.size,1);clock.stop();assert.equal(jobs.size,0);
});
