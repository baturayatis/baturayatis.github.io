import assert from 'node:assert/strict';
import test from 'node:test';
import {parseMubiImport,combineImports,pickCandidate,searchQueries,mergeMubi,mubiProfileLinks,slugTitle,parseCSV} from '../film-mubi.mjs';

const card=(alt,slug,dir,year,extra='')=>`<li class="c"><div><img src="https://images.mubicdn.net/x.jpg" alt="${alt}"><div><div><h3 class="t">${alt.toUpperCase()}</h3><div><span>${dir}</span><span>${year}</span></div></div><a href="/tr/us/films/${slug}"></a><button>Puanla ve oyla</button></div></div>${extra}</li>`;
const rating=(n,date)=>`<div><div title="${n} Star${n>1?'s':''}"><svg></svg><svg></svg></div><span>${date}</span><svg></svg></div>`;
const ratingsPage='<html><head><title>Buket - Puanlamalar ve Yorumlar - MUBI</title><script>window.x="<li>"</script></head><body><ul>'
 +card('The Monkey','stephen-king-s-the-monkey','Oz Perkins','2025',rating(1,'15 Ekim 2025'))
 +card('Büyük Diktatör','the-great-dictator','Charlie Chaplin','1940',rating(5,'19 Mart 2025'))
 +card('Sevmek Zamanı','time-to-love','Metin Erksan','1965',rating(4,'1 Ağustos 2024'))
 +'</ul><footer><ul><li><a href="/tr/us/about">Hakkında</a></li></ul></footer></body></html>';
const watchPage='<html><head><title>Buket - İzleme Listesi - MUBI</title></head><body><ul>'
 +card('Vahşi Orman','wildwood','Travis Knight','2026')
 +card('Artakalan','what-remains-yesim-ustaoglu','Yeşim Ustaoğlu','2026')
 +card('Büyük Diktatör','the-great-dictator','Charlie Chaplin','1940')
 +card('Herkes Kendi Başına &amp; Tanrı','the-enigma-of-kaspar-hauser','Werner Herzog','1974')
 +'</ul></body></html>';

test('MUBI ratings page: title, year, director, stars and date',()=>{
 const r=parseMubiImport(ratingsPage);
 assert.equal(r.rows.length,3);assert.equal(r.source,'html');
 assert.deepEqual(r.rows.map(x=>[x.slug,x.title,x.year,x.rating,x.status]),[['stephen-king-s-the-monkey','The Monkey','2025',1,'watched'],['the-great-dictator','Büyük Diktatör','1940',5,'watched'],['time-to-love','Sevmek Zamanı','1965',4,'watched']]);
 assert.equal(r.rows[0].director,'Oz Perkins');
 assert.equal(new Date(r.rows[2].watchedAt).toISOString().slice(0,10),'2024-08-01');
});
test('MUBI watchlist page and duplicate prevention across files',()=>{
 const w=parseMubiImport(watchPage);
 assert.equal(w.rows.length,4);assert(w.rows.every(x=>x.status==='watchlist'&&!x.rating));
 assert.equal(w.rows[3].title,'Herkes Kendi Başına & Tanrı');
 const all=combineImports([parseMubiImport(ratingsPage),w]);
 assert.equal(all.rows.length,6);assert.equal(all.duplicates,1);
 const gd=all.rows.find(x=>x.slug==='the-great-dictator');assert.equal(gd.status,'watched');assert.equal(gd.rating,5);
 const again=combineImports([parseMubiImport(watchPage),parseMubiImport(watchPage)]);assert.equal(again.rows.length,4);
});
test('Safari web archive (XML plist) with a MUBI page',()=>{
 const b64=Buffer.from(ratingsPage).toString('base64');
 const xml=`<?xml version="1.0"?><plist><dict><key>WebMainResource</key><dict><key>WebResourceData</key><data>${b64}</data><key>WebResourceMIMEType</key><string>text/html</string><key>WebResourceTextEncodingName</key><string>UTF-8</string></dict></dict></plist>`;
 const r=parseMubiImport(new TextEncoder().encode(xml),{name:'mubi.webarchive'});
 assert.equal(r.rows.length,3);assert.equal(r.source,'archive');
});
test('MUBI JSON (API/embedded) and generic JSON/CSV',()=>{
 const api={ratings:[{overall:4,updated_at:'2024-05-21T10:00:00Z',film:{slug:'inflame',title:'Kaygı',original_title:'Kaygı',year:2017,directors:[{name:'Ceylan Özgün Özçelik'}]}}],meta:{next_page:null}};
 const j=parseMubiImport(JSON.stringify(api));assert.equal(j.rows[0].rating,4);assert.equal(j.rows[0].status,'watched');assert.equal(j.rows[0].director,'Ceylan Özgün Özçelik');
 const wish=parseMubiImport(JSON.stringify([{film:{slug:'xala',title:'Xala',year:1975}}]));assert.equal(wish.rows[0].status,'watchlist');
 const lb=parseMubiImport('Date,Name,Year,Letterboxd URI,Rating\n2024-01-02,"Naked, 1993",1993,https://boxd.it/x,4.5\n2024-01-03,Piper,2016,https://boxd.it/y,\n');
 assert.equal(lb.source,'csv');assert.equal(lb.rows[0].title,'Naked, 1993');assert.equal(lb.rows[0].rating,4.5);assert.equal(lb.rows[1].status,'watchlist');
 const ten=parseMubiImport('title;year;rating;imdb\nX;2000;8;tt1234567\n');assert.equal(ten.rows[0].rating,4);assert.equal(ten.rows[0].imdbId,'tt1234567');
 const generic=parseMubiImport(JSON.stringify([{title:'Xala',year:1975,status:'izledim'}]));assert.equal(generic.rows[0].status,'watched');
 assert.throws(()=>parseMubiImport('{broken'));
 assert.equal(parseCSV('a,"b ""c"""\n').at(0)[1],'b "c"');
});
test('TMDB matching requires year and title agreement',()=>{
 const row={slug:'the-great-dictator',title:'Büyük Diktatör',year:'1940'};
 const res=[{id:1,title:'The Great Dictator 2',release_date:'2020-01-01',popularity:99},{id:914,title:'Büyük Diktatör',original_title:'The Great Dictator',release_date:'1940-10-15'}];
 assert.equal(pickCandidate(row,res,'the great dictator').id,914);
 assert.equal(pickCandidate({slug:'x',title:'Unknown',year:'1999'},[{id:5,title:'Other',release_date:'1980-01-01'}],'Unknown'),null);
 assert.equal(pickCandidate({slug:'inflame',title:'Kaygı',year:'2017'},[{id:7,title:'Inflame',release_date:'2017-09-01'}],'inflame').id,7);
 assert.equal(pickCandidate({slug:'ceviri-film',title:'Çeviri',year:'2001'},[{id:8,title:'Another Name',release_date:'2001-05-01'}],'Çeviri').id,8);
 assert.equal(pickCandidate({slug:'ceviri-film',title:'Çeviri',year:'2001'},[{id:8,title:'A',release_date:'2001-05-01'},{id:9,title:'B',release_date:'2001-06-01'}],'Çeviri'),null);
 assert.deepEqual(searchQueries({slug:'what-remains-yesim-ustaoglu',title:'Artakalan'}),['Artakalan','what remains yesim ustaoglu','what remains']);
 assert.equal(slugTitle('a-hidden-life-2019'),'a hidden life');
});
test('merge keeps existing status, notes and ratings; fills only empty rating of watched films',()=>{
 const base={type:'movie',title:'A',poster:null};
 const lib={'movie:1':{...base,id:1,status:'watchlist',rating:0,notes:'not',eps:{}},'movie:2':{...base,id:2,status:'watched',rating:6,notes:'',eps:{}},'movie:3':{...base,id:3,status:'watched',rating:0,notes:'',eps:{}}};
 const m=mergeMubi(lib,[{...base,id:1,status:'watched',rating:10,eps:{}},{...base,id:2,status:'watched',rating:2,eps:{}},{...base,id:3,status:'watched',rating:8,eps:{}},{...base,id:4,status:'watchlist',eps:{}}]);
 assert.equal(m.added,1);assert.equal(m.kept,3);assert.equal(m.rated,1);
 assert.equal(m.library['movie:1'].status,'watchlist');assert.equal(m.library['movie:1'].rating,0);assert.equal(m.library['movie:1'].notes,'not');
 assert.equal(m.library['movie:2'].rating,6);assert.equal(m.library['movie:3'].rating,8);assert.equal(m.library['movie:4'].status,'watchlist');
});
test('profile link parsing',()=>{
 assert.deepEqual(mubiProfileLinks('https://mubi.com/tr/users/13650824'),{id:'13650824',ratings:'https://mubi.com/tr/users/13650824',watchlist:'https://mubi.com/tr/users/13650824/watchlist'});
 assert.equal(mubiProfileLinks('mubi.com/users/5/watchlist').ratings,'https://mubi.com/tr/users/5');
 assert.equal(mubiProfileLinks('https://evil.com/mubi.com/users/1'),null);
});
test('alternative markup: role=listitem cards and svg <title> stars',()=>{
 const html='<html><body><div role="list"><div role="listitem"><img alt="Piper"><span>Alan Barillaro</span><span>2016</span><a href="https://mubi.com/en/films/piper">x</a><svg><title>4 Stars</title></svg></div></div></body></html>';
 const r=parseMubiImport(html);assert.equal(r.rows.length,1);assert.equal(r.rows[0].rating,4);assert.equal(r.rows[0].year,'2016');
});
test('unmatched CSV round-trip keeps MUBI slug; wide exact-title year match',()=>{
 const r=parseMubiImport('title,year,status,rating,mubi\n"Aynanın İçinden","1961","watched","5","https://mubi.com/films/through-a-glass-darkly"\n"Strike","2006","watchlist","","https://mubi.com/films/strike-2006"\n');
 assert.equal(r.rows[0].slug,'through-a-glass-darkly');assert.equal(r.rows[0].rating,5);assert.equal(r.rows[0].status,'watched');assert.equal(r.rows[1].status,'watchlist');
 assert(searchQueries(r.rows[0]).includes('through a glass darkly'));
 assert.equal(pickCandidate({slug:'strike-2006',title:'Strike',year:'2006'},[{id:3,title:'Strike',release_date:'2004-01-01'},{id:4,title:'Other',release_date:'2006-01-01'},{id:5,title:'Other2',release_date:'2006-01-01'}],'Strike').id,3);
});
test('MUBI rating lookup picks the right film by title and year',async()=>{
 const {fetchMubiRating,pickMubiFilm}=await import('../film-mubi.mjs');
 const films=[{slug:'persona-2020',title:'Persona',year:2020,average_rating_out_of_ten:5},{slug:'persona',title:'Persona',year:1966,average_rating_out_of_ten:9,number_of_ratings:29286}];
 assert.equal(pickMubiFilm(films,'Persona','','1966').slug,'persona');
 const calls=[];const r=await fetchMubiRating({title:'Persona',year:'1966'},async(u,o)=>{calls.push(String(u));assert.equal(o.headers['Client-Country'],'TR');return Response.json({films})});
 assert.deepEqual(r,{rating:9,count:29286,slug:'persona',url:'https://mubi.com/tr/films/persona'});assert(calls[0].startsWith('https://api.mubi.com/v4/search/films?'));
 assert.equal(await fetchMubiRating({title:'Nope',year:'1999'},async()=>Response.json({films})),null);
});
