import assert from 'node:assert/strict';
import {parseStremio,parseStremioLinks,parseStremioWebArchive,mergeImported,providerState,trackChanges,pairExport,parsePair,pairMatches,personalMediaMatches,rankedPersonal,parseTorboxLibrary,fetchTorboxLibrary,torboxErrorMessage,trackingPage} from '../film-v4.mjs';
import {splitSearch,rankSearchRows,createSearchSession,runSearchPage} from '../film-search.mjs';
import {cleanEntry} from '../film-model.mjs';
const wrap=(id,type,name,state={},rest={})=>({user_id:'must-not-import',d:{_id:id,type,name,state,...rest,poster:'https://example.com/secret-token'}});
const x=parseStremio({library:[wrap('tt1234567','movie','Ocean',{timesWatched:1}),wrap('tt1234567','movie','Ocean'),wrap('tt2345678','series','Series',{watched:['tt2345678:1:2','tt9999999:1:1']}),wrap('tt3456789','series','Other',{watched:'tt3456789:1:1:10:abcdef='}),wrap('tt4567890','movie','Removed',{}, {removed:true}),{some:'secret'}]});
assert.equal(x.rows.length,3);assert.equal(x.duplicates,1);assert.equal(x.ambiguous,1);assert.equal(x.rows[0].status,'watched');assert.deepEqual(Object.keys(x.rows[1].eps),['1x2']);assert.equal(Object.keys(x.rows[2].eps).length,0);assert(!JSON.stringify(x).includes('secret'));
// Reported Stremio export shapes: outer __id, missing type, duplicate nested metadata, serialized rows.
const incomplete=parseStremio({library:[{__id:'tt0816692',_id:'65ff4a49e0c49f2b420de049',user_id:'private',_mtime:'2026-12-20T00:00:00Z'},{__id:'tt9859436',_id:'another-opaque-id'},{__id:'tt9859436'}],addons:[{__id:'tt9999999'}],user:{email:'private@example.com'}});
assert.deepEqual(incomplete.rows.map(r=>r.imdbId),['tt0816692','tt9859436']);assert.equal(incomplete.rows[0].type,null);assert.equal(incomplete.rows[0].status,'watchlist');assert.equal(incomplete.duplicates,1);assert.equal(incomplete.missingMetadata,3);assert(!JSON.stringify(incomplete).includes('private'));
const broken=parseStremio({library:[{__id:'tt1234567',d:{_id:'tt1234567',type:'movie',name:'Correct',state:{timesWatched:1}}},{__id:'tt2345678',d:{_id:'tt1234567',type:'movie',name:'Wrong duplicate metadata',state:{timesWatched:1}}}]});
assert.equal(broken.rows.length,2);assert.equal(broken.mismatched,1);assert.equal(broken.rows[1].title,'');assert.equal(broken.rows[1].status,'watchlist');assert.equal(broken.rows[1].type,null);
const wrapped=parseStremio({data:{libraryItems:{items:[{__id:'tt3456789',d:JSON.stringify({_id:'tt3456789',type:'series',name:'Serialized'})}]}}});assert.equal(wrapped.rows[0].type,'tv');
const keyed=parseStremio({library:{tt4567890:{name:'Keyed',type:'movie'}}});assert.equal(keyed.rows[0].imdbId,'tt4567890');
const links=parseStremioLinks('<a href="#/detail/movie/tt0816692">Interstellar</a><a href="https://web.stremio.com/#/detail/series/tt9859436">Show</a><img src="https://images.example.com/tt7777777"><a href="#/detail/movie/tt0816692">Duplicate</a>');assert.deepEqual(links.rows.map(r=>[r.imdbId,r.type]),[['tt0816692','movie'],['tt9859436','tv']]);assert.equal(links.duplicates,1);
assert.equal(parseStremio({addons:{tt9999999:{type:'movie'}},user:{__id:'tt1234567'}}).rows.length,0);
// Safari binary and XML webarchive fixtures contain two library links and an unrelated subresource.
for(const data of ['YnBsaXN0MDDSAQIDDF8QD1dlYk1haW5SZXNvdXJjZV8QD1dlYlN1YnJlc291cmNlc9QEBQYHCAkKC18QD1dlYlJlc291cmNlRGF0YV8QE1dlYlJlc291cmNlTUlNRVR5cGVfEBtXZWJSZXNvdXJjZVRleHRFbmNvZGluZ05hbWVeV2ViUmVzb3VyY2VVUkxPEGw8aHRtbD48YSBocmVmPSIjL2RldGFpbC9tb3ZpZS90dDA4MTY2OTIiPkludGVyc3RlbGxhcjwvYT48YSBocmVmPSIjL2RldGFpbC9zZXJpZXMvdHQ5ODU5NDM2Ij5TaG93PC9hPjwvaHRtbD5ZdGV4dC9odG1sVVVURi04XxAhaHR0cHM6Ly93ZWIuc3RyZW1pby5jb20vIy9saWJyYXJ5oQ3SBAUOD08QGCMvZGV0YWlsL21vdmllL3R0OTk5OTk5OVp0ZXh0L3BsYWluAAgADQAfADEAOgBMAGIAgACPAP4BCAEOATIBNAE5AVQAAAAAAAACAQAAAAAAAAAQAAAAAAAAAAAAAAAAAAABXw==','PD94bWwgdmVyc2lvbj0iMS4wIiBlbmNvZGluZz0iVVRGLTgiPz4KPCFET0NUWVBFIHBsaXN0IFBVQkxJQyAiLS8vQXBwbGUvL0RURCBQTElTVCAxLjAvL0VOIiAiaHR0cDovL3d3dy5hcHBsZS5jb20vRFREcy9Qcm9wZXJ0eUxpc3QtMS4wLmR0ZCI+CjxwbGlzdCB2ZXJzaW9uPSIxLjAiPgo8ZGljdD4KCTxrZXk+V2ViTWFpblJlc291cmNlPC9rZXk+Cgk8ZGljdD4KCQk8a2V5PldlYlJlc291cmNlRGF0YTwva2V5PgoJCTxkYXRhPgoJCVBHaDBiV3crUEdFZ2FISmxaajBpSXk5a1pYUmhhV3d2Ylc5MmFXVXZkSFF3T0RFMk5qa3lJajVKYm5SbAoJCWNuTjBaV3hzWVhJOEwyRStQR0VnYUhKbFpqMGlJeTlrWlhSaGFXd3ZjMlZ5YVdWekwzUjBPVGcxT1RRegoJCU5pSStVMmh2ZHp3dllUNDhMMmgwYld3KwoJCTwvZGF0YT4KCQk8a2V5PldlYlJlc291cmNlTUlNRVR5cGU8L2tleT4KCQk8c3RyaW5nPnRleHQvaHRtbDwvc3RyaW5nPgoJCTxrZXk+V2ViUmVzb3VyY2VUZXh0RW5jb2RpbmdOYW1lPC9rZXk+CgkJPHN0cmluZz5VVEYtODwvc3RyaW5nPgoJCTxrZXk+V2ViUmVzb3VyY2VVUkw8L2tleT4KCQk8c3RyaW5nPmh0dHBzOi8vd2ViLnN0cmVtaW8uY29tLyMvbGlicmFyeTwvc3RyaW5nPgoJPC9kaWN0PgoJPGtleT5XZWJTdWJyZXNvdXJjZXM8L2tleT4KCTxhcnJheT4KCQk8ZGljdD4KCQkJPGtleT5XZWJSZXNvdXJjZURhdGE8L2tleT4KCQkJPGRhdGE+CgkJCUl5OWtaWFJoYVd3dmJXOTJhV1V2ZEhRNU9UazVPVGs1CgkJCTwvZGF0YT4KCQkJPGtleT5XZWJSZXNvdXJjZU1JTUVUeXBlPC9rZXk+CgkJCTxzdHJpbmc+dGV4dC9wbGFpbjwvc3RyaW5nPgoJCTwvZGljdD4KCTwvYXJyYXk+CjwvZGljdD4KPC9wbGlzdD4K']){
 const archive=Uint8Array.from(atob(data),c=>c.charCodeAt(0));const result=parseStremioWebArchive(archive);
 assert.deepEqual(result.rows.map(r=>[r.imdbId,r.type]),[['tt0816692','movie'],['tt9859436','tv']]);
 assert(!result.rows.some(r=>r.imdbId==='tt9999999'));
}
assert.throws(()=>parseStremioWebArchive(new TextEncoder().encode('bplist00invalid')));
const old=cleanEntry({type:'movie',id:1,title:'Ocean',status:'watchlist',rating:9,notes:'Keep',at:1,year:'2024',imdbId:'tt1234567'});const existing={'movie:1':old};
const out=mergeImported(existing,[{...old,status:'watched',rating:0,notes:'Different'}, {type:'tv',id:2,title:'Series',status:'watching',eps:{'1x2':123}}]);
assert.equal(out.added,1);assert.equal(out.merged,1);assert.equal(out.library['movie:1'].notes,'Keep');assert.equal(out.library['movie:1'].rating,9);assert.equal(out.library['movie:1'].status,'watchlist');assert.equal(out.library['tv:2'].eps['1x2'],123);
const st=providerState({release_date:'2027-12-11','watch/providers':{results:{TR:{flatrate:[{provider_name:'Test Platform'}]}}}},'2026-12-20');
assert.equal(st.state,'available');assert.equal(trackChanges(null,st,old).length,1);assert.equal(trackChanges(st,st,old).length,0);assert.equal(providerState({},'2026-12-20').state,'unknown');
const upcoming=providerState({release_date:'2027-12-11','watch/providers':{results:{}}},'2026-12-20');assert.equal(upcoming.state,'upcoming');
const pair=pairExport(existing);assert(!JSON.stringify(pair).includes('Keep'));assert.equal(pairMatches(existing,parsePair(pair)).length,1);
assert.equal(personalMediaMatches([{name:'Ocean 2024 1080p',download_finished:true}],existing)['movie:1'],true);assert.equal(personalMediaMatches([{name:'Ocean 2024 1080p',download_finished:false}],existing)['movie:1'],false);
assert.deepEqual(splitSearch('Dune (2021)'),{title:'Dune',year:'2021'});assert.equal(rankSearchRows('Dune 2021',[{id:1,title:'Dune',release_date:'1984-01-01',popularity:100},{id:2,title:'Dune',release_date:'2021-01-01'}])[0].id,2);
const s=createSearchSession('interstelar');
await runSearchPage(s,async(path,p)=>({total_pages:1,results:path==='/search/movie'?(p.query==='interstelar'?[{id:3,title:'Interstelar',vote_count:1}]:[{id:4,title:'Interstellar',vote_count:45000,popularity:90}]):[]}),{catalogue:false});
assert(s.rows.some(r=>r.id===4));
assert.equal(rankedPersonal([{...old,id:3,genreIds:[1]},{...old,id:4,genreIds:[2]}],{'movie:1':{...old,genreIds:[2]}})[0].id,4);
console.log('PASS — safe Stremio parsing and merge, partial episode protection, notifications, private pair list, media matching, title/year and typo search.');

// TorBox account-only read, realistic envelope, paging, fallback, and error separation.
const torboxItem={name:'Ocean.2024.1080p',download_finished:true,auth_id:'never-retain',magnet:'never-retain'};
assert.deepEqual(parseTorboxLibrary({success:true,data:[torboxItem]}),[{name:torboxItem.name,download_finished:true}]);
assert.throws(()=>parseTorboxLibrary({success:false,data:[]}),/torbox-format/);
assert.throws(()=>parseTorboxLibrary({success:true,data:[{name:'Unknown'}]}),/torbox-format/);
const calls=[];
const scan=await fetchTorboxLibrary(' Bearer FAKE_KEY ',async(url,opts)=>{
 calls.push(url);assert.equal(opts.headers.Authorization,'Bearer FAKE_KEY');assert.equal(opts.method,'GET');assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');assert(!url.includes('FAKE_KEY'));
 return new Response(JSON.stringify({success:true,data:calls.length===1?Array.from({length:1000},()=>torboxItem):[]}));
});
assert.equal(scan.rows.length,1000);assert.equal(scan.partial,false);assert(!JSON.stringify(scan).includes('never-retain'));assert.equal(calls.length,2);assert(calls[0].includes('/downloads/mylist?'));assert(calls[1].endsWith('offset=1000'));
const fallback=await fetchTorboxLibrary('FAKE_KEY',async url=>url.includes('/downloads/')?new Response('',{status:404}):new Response(JSON.stringify({success:true,data:[torboxItem]})));
assert.equal(fallback.rows.length,1);
for(const status of [401,403,422,429,500])await assert.rejects(fetchTorboxLibrary('FAKE_KEY',async()=>new Response('',{status})),e=>e.message==='torbox-http-'+status&&torboxErrorMessage(e).includes(String(status)));
await assert.rejects(fetchTorboxLibrary('FAKE_KEY',async()=>{throw TypeError('network')}),e=>e.message==='torbox-network'&&torboxErrorMessage(e).includes('CORS'));
await assert.rejects(fetchTorboxLibrary('FAKE_KEY',async()=>{throw new DOMException('abort','AbortError')}),/torbox-timeout/);
await assert.rejects(fetchTorboxLibrary('FAKE_KEY',async()=>new Response(JSON.stringify({success:false,data:[]}))),/torbox-api/);
await assert.rejects(fetchTorboxLibrary('invalid key',async()=>{throw Error('should not call')}),/torbox-key/);
console.log('PASS — TorBox private read, sanitized personal library, pagination, fallback, errors and credential isolation.');

// Tracking center: large libraries remain searchable, and all entries are reachable via paging.
const trackedEntries=Array.from({length:1218},(_,i)=>({id:i+1,type:i%2?'tv':'movie',title:'Yapım '+(i+1),at:i,status:'watchlist'}));
trackedEntries[0]={...trackedEntries[0],title:'Yıldızlararası',originalTitle:'Interstellar',year:'2014'};
trackedEntries.push({id:2000,type:'movie',title:'İzlenmiş',status:'watched'},{id:2001,type:'tv',title:'İzlenen dizi',status:'watched'});
const states={'movie:1':{state:'available',time:10},'tv:2':{state:'upcoming',time:3}};
const first=trackingPage(trackedEntries,states,{});
assert.equal(first.total,1219);assert.equal(first.rows.length,12);assert.equal(first.pages,102);
assert.equal(first.rows[0].id,1);
const seen=new Set();for(let page=1;page<=first.pages;page++){const result=trackingPage(trackedEntries,states,{page});for(const entry of result.rows)seen.add(entry.type+':'+entry.id)}
assert.equal(seen.size,1219);assert(!seen.has('movie:2000'));assert(seen.has('tv:2001'));
assert.equal(trackingPage(trackedEntries,states,{page:999}).page,102);
assert.equal(trackingPage(trackedEntries,states,{query:'yildizlararasi 2014',page:90}).rows[0].id,1);
assert.equal(trackingPage(trackedEntries,states,{query:'interstellar'}).count,1);
assert.equal(trackingPage(trackedEntries,states,{state:'available'}).count,1);
assert.equal(trackingPage(trackedEntries,states,{state:'upcoming',type:'movie'}).count,0);
assert.equal(trackingPage(trackedEntries,states,{state:'personal'},{'movie:1':true}).count,1);
assert.equal(trackingPage(trackedEntries,states,{size:48}).rows.length,48);
assert.equal(trackingPage(trackedEntries,states,{sort:'recent'}).rows[0].id,1218);
assert.equal(trackedEntries.length,1220);
console.log('PASS — tracking search, paging large libraries, status/type filters, sorting and immutable input.');
