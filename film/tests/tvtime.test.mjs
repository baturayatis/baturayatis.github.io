import assert from 'node:assert/strict';
import {parseCSV,readTVTime,ttDate,unzip} from '../film-tvtime.mjs';
import {readFileSync} from 'node:fs';
const ex=f=>{try{return readFileSync('/tmp/tt/a/'+f+'.example','utf8')}catch{return ''}};
assert.deepEqual(parseCSV('a,b\n1,"x, ""y"""\n'),[{a:'1',b:'x, "y"'}]);
assert.equal(ttDate('51727513-11-13 21:26:40'),0);assert.ok(ttDate('2020-05-23 10:26:29')>0);assert.ok(ttDate('1.518385944e+15')>0);assert.ok(ttDate('1.615156952e+09')>0);
const v2=`key,s_id,series_name,season_number,s_no,episode_number,ep_no,created_at,is_followed,movie_name,release_date
watch-episode-1,82066,Fringe,1,,2,,2021-01-02 10:00:00,,,
rewatch-episode-2,82066,Fringe,,1,,3,bad,,,
user-series-3,82066,Fringe,,,,,,true,,
user-series-4,362250,Y: The Last Man,,,,,,false,,
`;
const v1=`type,series_name,series_id,episode_number,season_number,watch_date,movie_name,release_date,updated_at
watch,,,,,1.615156952e+09,Inception,2010-07-16 00:00:00,2021-01-01 00:00:00
watchlist,,,,,,Dune,2021-10-22 00:00:00,
watch,MasterChef (IT),264909,24,10,1.615156952e+09,,,
`;
const seen=`updated_at,tv_show_name,episode_season_number,episode_number,user_id,episode_id,source,created_at
2020-05-23 10:26:29,Fringe,1,1,1,1,x,2020-05-23 10:26:29
`;
const r=readTVTime({'tracking-prod-records-v2.csv':v2,'tracking-prod-records.csv':v1,'seen_episode_source.csv':seen});
const fr=r.shows.find(s=>s.name==='Fringe');assert.equal(fr.tvdb,82066);assert.deepEqual(Object.keys(fr.eps).sort(),['1x1','1x2','1x3']);assert.equal(fr.followed,true);
assert.ok(r.shows.find(s=>s.tvdb===264909).eps['10x24']);
assert.equal(r.shows.find(s=>s.tvdb===362250).followed,false);
assert.deepEqual(r.movies.map(m=>[m.name,m.year,m.status]).sort(),[['Dune',2021,'watchlist'],['Inception',2010,'watched']]);
// real example files from the community importer, if present
const real=readTVTime({'tracking-prod-records-v2.csv':ex('tracking-prod-records-v2.csv'),'tracking-prod-records.csv':ex('tracking-prod-records.csv'),'seen_episode_source.csv':ex('seen_episode_source.csv')});
if(ex('seen_episode_source.csv'))assert.ok(real.shows.length>0);
// zip round trip (stored + deflate) using python-made zip
const zbuf=Buffer.from('UEsDBBQAAAAAAEKplV0ifB1ePQAAAD0AAAAeAAAAZXhwb3J0L3NlZW5fZXBpc29kZV9zb3VyY2UuY3N2dHZfc2hvd19uYW1lLGVwaXNvZGVfc2Vhc29uX251bWJlcixlcGlzb2RlX251bWJlcgpGcmluZ2UsMSwxClBLAwQUAAAACABCqZVdbtM5lSAAAABEHwAADgAAAGV4cG9ydC9iaWcuY3N27cNBEQAABACwvyxKkYL2gtjuVtkxuaqqqqqqqqr6/gFQSwMEFAAAAAAAQqmVXawqk9gCAAAAAgAAABEAAABleHBvcnQvcmVhZG1lLnR4dGhpUEsBAhQDFAAAAAAAQqmVXSJ8HV49AAAAPQAAAB4AAAAAAAAAAAAAAIABAAAAAGV4cG9ydC9zZWVuX2VwaXNvZGVfc291cmNlLmNzdlBLAQIUAxQAAAAIAEKplV1u0zmVIAAAAEQfAAAOAAAAAAAAAAAAAACAAXkAAABleHBvcnQvYmlnLmNzdlBLAQIUAxQAAAAAAEKplV2sKpPYAgAAAAIAAAARAAAAAAAAAAAAAACAAcUAAABleHBvcnQvcmVhZG1lLnR4dFBLBQYAAAAAAwADAMcAAAD2AAAAAAA=','base64');const files=await unzip(zbuf);assert.ok(files['seen_episode_source.csv'].includes('Fringe'));assert.ok(files['big.csv'].length>1000);
console.log('tvtime ok',real.shows.length,real.movies.length);
