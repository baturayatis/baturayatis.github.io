// Sinevu · TV Time GDPR export import (zip or CSV files). Pure parsing; matching happens in the app.

// ---- Minimal ZIP reader (stored + deflate) using DecompressionStream ----
export async function unzip(buf,want=/\.csv$/i){
 const u8=new Uint8Array(buf),dv=new DataView(u8.buffer,u8.byteOffset,u8.byteLength);let eocd=-1;
 for(let i=u8.length-22;i>=Math.max(0,u8.length-66000);i--)if(dv.getUint32(i,true)===0x06054b50){eocd=i;break}
 if(eocd<0)throw Error('not a zip');
 const count=dv.getUint16(eocd+10,true);let p=dv.getUint32(eocd+16,true);const out={};
 for(let n=0;n<count;n++){
  if(dv.getUint32(p,true)!==0x02014b50)break;
  const method=dv.getUint16(p+10,true),csize=dv.getUint32(p+20,true),nameLen=dv.getUint16(p+28,true),extra=dv.getUint16(p+30,true),comment=dv.getUint16(p+32,true),local=dv.getUint32(p+42,true);
  const name=new TextDecoder().decode(u8.subarray(p+46,p+46+nameLen));p+=46+nameLen+extra+comment;
  const base=name.split('/').pop();if(!want.test(base)||base.startsWith('._'))continue;
  const lnl=dv.getUint16(local+26,true),lel=dv.getUint16(local+28,true),start=local+30+lnl+lel,data=u8.subarray(start,start+csize);
  let bytes;if(method===0)bytes=data;else if(method===8){const ds=new DecompressionStream('deflate-raw');bytes=new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(ds)).arrayBuffer())}else continue;
  out[base]=new TextDecoder('utf-8').decode(bytes);
 }
 return out;
}

// ---- CSV (RFC 4180-ish) ----
export function parseCSV(text){
 const rows=[];let row=[],cell='',q=false;text=String(text||'').replace(/^\uFEFF/,'');
 for(let i=0;i<text.length;i++){const c=text[i];
  if(q){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++}else q=false}else cell+=c}
  else if(c==='"')q=true;else if(c===','){row.push(cell);cell=''}else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell=''}else cell+=c}
 if(cell!==''||row.length){row.push(cell);rows.push(row)}
 const head=(rows.shift()||[]).map(h=>h.trim());
 return rows.filter(r=>r.length>1||r[0]).map(r=>Object.fromEntries(head.map((h,i)=>[h,(r[i]??'').trim()])));
}

const int=v=>{const n=Math.round(Number(v));return Number.isFinite(n)&&n>0&&n<1e10?n:0};
// TV Time dates are sometimes nonsense (year 51727513); also unix seconds or micro-seconds.
export function ttDate(v){
 const s=String(v||'').trim();if(!s)return 0;
 if(/^\d+(\.\d+)?(e\+?\d+)?$/i.test(s)){let n=Number(s);if(n>1e14)n/=1000;else if(n<1e11)n*=1000;return n>946684800000&&n<Date.now()+864e5?Math.round(n):0}
 const m=/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(s);if(!m)return 0;
 const t=Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5],+m[6]);return t>946684800000&&t<Date.now()+864e5?t:0;
}

// Build {shows:[{tvdb,name,eps:{'SxE':t},followed,lastAt}], movies:[{name,year,status,at}]} from any TV Time CSVs.
export function readTVTime(files){
 const shows=new Map(),movies=new Map();
 const show=(tvdb,name)=>{name=String(name||'').trim();const key=tvdb?'id:'+tvdb:'n:'+name.toLowerCase();if(!tvdb&&!name)return null;
  let s=shows.get(key);if(!s&&name){for(const [k,v]of shows)if(v.name.toLowerCase()===name.toLowerCase()&&(!tvdb||!v.tvdb)){s=v;if(tvdb){v.tvdb=tvdb;shows.delete(k);shows.set(key,v)}break}}
  if(!s){s={tvdb:tvdb||0,name,eps:{},followed:false,lastAt:0};shows.set(key,s)}if(!s.name&&name)s.name=name;return s};
 const ep=(s,season,number,at)=>{if(!s||!season||!number)return;const k=season+'x'+number;s.eps[k]=Math.max(s.eps[k]||0,at||1);s.lastAt=Math.max(s.lastAt,at||0)};
 const movie=(name,year,status,at)=>{name=String(name||'').trim();if(!name)return;const k=name.toLowerCase()+'|'+(year||'');const old=movies.get(k);
  if(!old)movies.set(k,{name,year:year||0,status,at:at||0});else if(status==='watched'){old.status='watched';old.at=Math.max(old.at,at||0)}};
 for(const [fname,text]of Object.entries(files||{})){
  const name=fname.toLowerCase();let rows;try{rows=parseCSV(text)}catch{continue}
  if(name.includes('tracking-prod-records-v2')){
   for(const r of rows){const key=r.key||'';
    if(/^(re)?watch-episode-/.test(key))ep(show(int(r.s_id),r.series_name),int(r.season_number||r.s_no),int(r.episode_number||r.ep_no),ttDate(r.created_at)||ttDate(r.updated_at));
    else if(/^user-series-/.test(key)){const s=show(int(r.s_id),r.series_name);if(s&&String(r.is_followed).toLowerCase()==='true')s.followed=true}
    else if(/^(re)?watch-movie-/.test(key)||(/movie/.test(key)&&r.movie_name))movie(r.movie_name||r.series_name,int(String(r.release_date||'').slice(0,4)),'watched',ttDate(r.created_at));}
  }else if(name.includes('tracking-prod-records')){
   for(const r of rows){const type=(r.type||'').toLowerCase();
    if(r.movie_name){const y=int(String(r.release_date||'').slice(0,4));if(type==='watch'||type==='rewatch')movie(r.movie_name,y,'watched',ttDate(r.watch_date)||ttDate(r.updated_at));else if(type==='watchlist'||type==='follow')movie(r.movie_name,y,'watchlist',0);continue}
    if(r.series_name){const s=show(int(r.series_id),r.series_name);if(!s)continue;
     if(r.episode_number&&(type==='watch'||type==='rewatch'||type.includes('episode')))ep(s,int(r.season_number),int(r.episode_number),ttDate(r.watch_date)||ttDate(r.created_at));
     if(type==='follow')s.followed=true}}
  }else if(name.includes('seen_episode')){
   for(const r of rows)ep(show(0,r.tv_show_name),int(r.episode_season_number),int(r.episode_number),ttDate(r.created_at)||ttDate(r.updated_at));
  }else if(name.includes('followed_tv_show')||name.includes('user_tv_show_data')){
   for(const r of rows){const s=show(int(r.tv_show_id||r.show_id||r.series_id),r.tv_show_name||r.show_name||r.series_name);if(s)s.followed=true}
  }
 }
 return {shows:[...shows.values()].filter(s=>s.name||s.tvdb),movies:[...movies.values()]};
}
