import assert from 'node:assert/strict';
import {normalizeRequest,handler,pickMubiFilm,mubiRatingFromHTML,rtSearchRows,rtPickRow,rtScores} from '../../.github/izlerim-api/worker.mjs';
const origin='https://baturayatis.github.io',endpoint='https://worker.example/';
const url=(path,params={})=>endpoint+'?'+new URLSearchParams({path,...params});
const request=(path,params={})=>new Request(url(path,params),{headers:{Origin:origin}});
assert.equal(normalizeRequest(new URL(url('/search/movie',{query:'Whale',language:'en-US',page:'2'}))).params.get('include_adult'),'false');
for(const path of ['/account','/authentication/token/new','/movie/1/rating','https://evil.example','/movie/1/../../account'])assert.throws(()=>normalizeRequest(new URL(url(path))));
assert.throws(()=>normalizeRequest(new URL(url('/search/movie',{query:'abc',api_key:'secret'}))));
assert.throws(()=>normalizeRequest(new URL(url('/search/movie',{query:'abc',include_adult:'true'}))));
assert.throws(()=>normalizeRequest(new URL(url('/search/movie',{query:'abc',page:'501'}))));
let calls=0;
const fetcher=async(u,opts)=>{calls++;u=new URL(u);assert.equal(u.hostname,'api.themoviedb.org');assert.equal(opts.headers.Authorization,'Bearer '+'x'.repeat(90));assert.equal(u.searchParams.has('api_key'),false);return Response.json({results:[{title:'Whalefall'}]})};
const env={TMDB_TOKEN:'x'.repeat(90)};
const good=await handler(request('/search/movie',{query:'Whale'}),env,null,fetcher,null);
assert.equal(good.status,200);assert.equal((await good.json()).results[0].title,'Whalefall');assert.equal(good.headers.get('Access-Control-Allow-Origin'),origin);
assert.equal((await handler(new Request(url('/search/movie',{query:'Whale'}),{headers:{Origin:'https://evil.example'}}),env,null,fetcher,null)).status,403);
assert.equal((await handler(request('/account'),env,null,fetcher,null)).status,400);
assert.equal((await handler(request('/movie/1'),{},null,fetcher,null)).status,503);
assert.equal((await handler(request('/movie/1'),{...env,RATE_LIMITER:{limit:async()=>({success:false})}},null,fetcher,null)).status,429);
assert.equal(calls,1);
const h=await handler(new Request(endpoint+'?service=health'),env,null,fetcher,null);
assert.deepEqual(await h.json(),{ok:true,tmdb:true,omdb:false,mubi:true,rt:true,seriesgraph:false,push:false});
// MUBI average rating route
assert.throws(()=>normalizeRequest(new URL(endpoint+'?service=mubi&title=X&url=https://evil')));
assert.throws(()=>normalizeRequest(new URL(endpoint+'?service=mubi&title=X&slug=../x')));
assert.equal(pickMubiFilm([{slug:'the-great-dictator',title:'The Great Dictator',year:1940},{slug:'x',title:'The Great Dictator',year:1990}],'The Great Dictator','1940').slug,'the-great-dictator');
assert.equal(mubiRatingFromHTML('<div aria-label="Average rating: 9.0/10 out of 15,502 ratings">').rating,9);
assert.equal(mubiRatingFromHTML('{"average_rating_out_of_ten":8.4,"number_of_ratings":120}').count,120);
const seen=[];
const mubiFetch=async(u,o)=>{u=new URL(u);seen.push(u.hostname);assert(['api.mubi.com','mubi.com'].includes(u.hostname));if(u.pathname==='/v4/search/films'){assert.equal(o.headers['Client-Country'],'TR');return Response.json({films:[{id:1,slug:'the-great-dictator',title:'The Great Dictator',year:1940,average_rating_out_of_ten:9,number_of_ratings:15502}]})}return new Response('nf',{status:404})};
const m=await handler(new Request(endpoint+'?service=mubi&title=The+Great+Dictator&year=1940',{headers:{Origin:origin}}),{},null,mubiFetch,null);
assert.equal(m.status,200);assert.deepEqual(await m.json(),{ok:true,slug:'the-great-dictator',url:'https://mubi.com/tr/films/the-great-dictator',rating:9,count:15502});
const fb=await handler(new Request(endpoint+'?service=mubi&title=Nope&year=1999',{headers:{Origin:origin}}),{},null,async()=>new Response('x',{status:500}),null);
assert.deepEqual(await fb.json(),{ok:false});
// Rotten Tomatoes route
const rtSearch='<search-page-media-row release-year="2024" tomatometer-score=""><a href="https://www.rottentomatoes.com/m/persona_2024" slot="title">Persona</a></search-page-media-row><search-page-media-row release-year="1966" tomatometer-score="91"><a href="https://www.rottentomatoes.com/m/persona" data-qa="info-name" slot="title"> Persona </a></search-page-media-row>';
assert.equal(rtPickRow(rtSearchRows(rtSearch),'Persona','1966').slug,'persona');
const rtPage='<script type="application/json" id="media-scorecard-json">{"audienceScore":{"scorePercent":"93%","bandedRatingCount":"25,000+ Ratings"},"criticsScore":{"scorePercent":"91%"}}</script>';
assert.deepEqual(rtScores(rtPage),{audience:93,critics:91,audienceCount:'25,000+ Ratings'});
const rtRes=await handler(new Request(endpoint+'?service=rt&title=Persona&year=1966',{headers:{Origin:origin}}),{},null,async u=>{u=new URL(u);assert.equal(u.hostname,'www.rottentomatoes.com');return new Response(u.pathname==='/search'?rtSearch:rtPage)},null);
assert.deepEqual(await rtRes.json(),{ok:true,url:'https://www.rottentomatoes.com/m/persona',audience:93,critics:91,audienceCount:'25,000+ Ratings'});
assert.throws(()=>normalizeRequest(new URL(endpoint+'?service=rt&title=X&slug=y')));
console.log('PASS — backend route validation, origin allowlist, read-only requests, server-side secret and rate limit.');
// Series Graph episode ratings route
{
 const sgReq=(params)=>new Request(endpoint+'?'+new URLSearchParams({service:'seriesgraph',...params}),{headers:{Origin:origin}});
 assert.throws(()=>normalizeRequest(new URL(endpoint+'?service=seriesgraph&id=abc')));
 assert.throws(()=>normalizeRequest(new URL(endpoint+'?service=seriesgraph&id=1&path=/x')));
 assert.equal((await handler(sgReq({id:'1396'}),{},null,async()=>{throw Error('no')},null)).status,503);
 let seen;const sgFetch=async(u,opts)=>{seen=new URL(u);assert.equal(opts.headers['X-API-Key'],'sg_live_x');return Response.json({episodes:[{season:1,episode:1,rating:9,votes:5},{season:0,episode:1,rating:8,votes:1}],attribution:{url:'https://seriesgraph.com/show/1396'}})};
 const res=await handler(sgReq({id:'1396'}),{SERIESGRAPH_KEY:'sg_live_x'},null,sgFetch,null);
 assert.equal(res.status,200);assert.equal(seen.hostname,'api.seriesgraph.com');assert.equal(seen.pathname,'/v1/shows/1396/episodes');
 assert.deepEqual(await res.json(),{ok:true,url:'https://seriesgraph.com/show/1396',episodes:[{season:1,episode:1,rating:9,votes:5}]});
 const miss=await handler(sgReq({id:'5'}),{SERIESGRAPH_KEY:'k'},null,async()=>new Response('{}',{status:404}),null);
 assert.deepEqual(await miss.json(),{ok:false,episodes:[]});
}
