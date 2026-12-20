import assert from 'node:assert/strict';
import {summarizeReportedSources,fetchReportedSources,sourceRequestKey,sourceErrorMessage} from '../film-sources.mjs';

const input={streams:[
 {name:'Provider 4K',title:'48.2 GB Dolby Atmos HEVC English',url:'https://example.invalid/private-secret',infoHash:'private-secret',behaviorHints:{filename:'private-secret.mkv'}},
 {name:'2160p',description:'24.2 GB HEVC Spanish',url:'https://example.invalid/secret'},
 {name:'1080p',description:'AAC H.264 Turkish',behaviorHints:{videoSize:8500000000,filename:'secret-file'}},
 {name:'720p',description:'650 MB French'},
 {name:'Unknown',description:'no size',url:'https://example.invalid/secret'},
 {name:'Provider 1080p',description:'Too many requests'}
]};
const result=summarizeReportedSources(input);
assert.equal(result.count,5);
assert.equal(result.groups[0].quality,'2160p');
assert.equal(result.groups[0].count,2);
assert.equal(result.groups[0].minBytes,24200000000);
assert.equal(result.groups[0].maxBytes,48200000000);
assert.deepEqual(result.groups[0].codecs,['HEVC']);
assert.deepEqual(result.groups[0].audio,['Atmos']);
assert.deepEqual(result.groups[0].languages,['İngilizce','İspanyolca']);
assert.equal(result.groups[1].minBytes,8500000000);
assert.equal(result.groups.at(-1).quality,'Belirtilmemiş');
assert(!JSON.stringify(result).includes('secret'));assert(!JSON.stringify(result).includes('http'));assert(!JSON.stringify(result).includes('Provider'));
assert.deepEqual(summarizeReportedSources({streams:[]}),{count:0,partial:false,groups:[]});
assert.throws(()=>summarizeReportedSources({streams:[{name:'Too many requests'}]}),/source-format/);
assert.throws(()=>summarizeReportedSources({data:[]}),/source-format/);
assert.equal(summarizeReportedSources({streams:Array.from({length:1001},()=>({name:'720p',title:'2 GB'}))}).partial,true);
assert.equal(sourceRequestKey('movie','tt1254207'),'movie/tt1254207');
assert.equal(sourceRequestKey('tv','tt1234567',2,3),'series/tt1234567:2:3');
assert.throws(()=>sourceRequestKey('tv','tt1234567',0,3),/source-episode/);
assert.throws(()=>sourceRequestKey('movie','https://example.invalid/'),/source-id/);
let calls=0;
const mock=async(url,opts)=>{
 calls++;
 assert(new URL(url).hostname==='torrentio.strem.fun');
 assert.equal(opts.method,'GET');
 assert.equal(opts.credentials,'omit');
 assert.equal(opts.redirect,'error');
 assert.equal(opts.referrerPolicy,'no-referrer');
 assert.deepEqual(opts.headers,{Accept:'application/json'});
 return new Response(JSON.stringify(input));
};
assert.deepEqual(await fetchReportedSources('movie','tt1254207',null,null,mock),result);assert.equal(calls,1);
await assert.rejects(fetchReportedSources('movie','tt1254207',null,null,async()=>new Response('',{status:429})),e=>e.message==='source-http-429'&&sourceErrorMessage(e).includes('sınır'));
await assert.rejects(fetchReportedSources('movie','tt1254207',null,null,async()=>{throw new TypeError('network')}),/source-network/);
await assert.rejects(fetchReportedSources('movie','tt1254207',null,null,async()=>new Response('not JSON')),/source-format/);
console.log('PASS — metadata-only report, resolution groups, missing fields, limits, credential isolation and episode request validation.');
