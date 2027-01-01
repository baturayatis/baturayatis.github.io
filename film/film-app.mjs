import {Social,socialSnapshot,feedFrom,leaderboard,suggestHandle,HANDLE_RX} from './film-social.mjs?v=2';
import {pushSupported,enablePush,disablePush,syncPush,currentSubscription} from './film-push.mjs?v=1';
import {unzip,readTVTime} from './film-tvtime.mjs?v=1';
import {initInstallBanner,install as installApp,isStandalone,canInstall} from './film-install.mjs?v=3';
import {installRailArrows} from './film-rails.mjs?v=1';
import {installEdgeSwipe} from './film-swipe.mjs?v=1';
import {MatchRooms,cleanCode,buildPool,mergePool,nextCard,progressOf,matchesOf,MAX_POOL} from './film-match.mjs?v=2';
import {morphOpen,morphClose,confetti,MILESTONES,watchedCountThisYear,celebrateText,installTilt,filmColor} from './film-motion.mjs?v=4';
import {MEDIA,STATUS,keyOf,validId,validDate,todayISO,normalizeMedia,cleanEntry,loadLibrary,mergeLibrary,epKey,airedKeys,progress,nextUnwatched,recalculate,enrich,markStatus,markEpisodes,libraryStats,calendarEvents,icsEvent} from './film-model.mjs?v=19';
import {createSearchSession,runSearchPage,rankSearchRows,searchHasMore,splitSearch,titleScore,foldTitle} from './film-search.mjs?v=16';
import {PUBLIC_API_URL,shared,publicHealth,sharedFetch} from './film-api.mjs?v=19';
import {CloudLibrary} from './film-cloud.mjs?v=17';
import {parseStremio,parseStremioLinks,parseStremioWebArchive,mergeImported,providerState,trackChanges,rankedPersonal,pairExport,parsePair,pairMatches,personalMediaMatches,parseTorboxLibrary,fetchTorboxLibrary,torboxErrorMessage,trackingPage} from './film-v4.mjs?v=16';
import {parseMubiImport,combineImports,pickCandidate,searchQueries,mergeMubi,mubiProfileLinks,fetchMubiRating} from './film-mubi.mjs?v=3';
import {fetchReportedSources,sourceRequestKey,sourceErrorMessage} from './film-sources.mjs?v=15';
import {libraryPage,mubiSearchUrl} from './film-view.mjs?v=20';
import {wrapSlide,swipeSlide,loadSlideArt,createSlideClock} from './film-hero.mjs?v=18';
import {relativeDay,releaseYears,mergeNew,filterNew,activeSources,badgeFor,updatedText,locativeTR,topTen,byType,heatClass,heatGrid,yearWrap,MONTHS_TR,countdown,collectionQuery,awardsTR,favoriteGenres,missedPicks,genreDNA,radarPoints} from './film-new.mjs?v=9';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const imgPath=(p,size='w342')=>typeof p==='string'&&/^\/[\w.-]+\.(?:jpg|jpeg|png|webp)$/i.test(p)?'https://image.tmdb.org/t/p/'+size+p:'';
// Disposable caches are dropped first when the browser storage quota is full; library data is never removed here.
const CACHE_KEYS=['izlerim-meta-v3','omdb','izlerim-mubi-scores-v2','izlerim-rt-scores','izlerim-mubi-scores'];
function freeCacheSpace(keep){let freed=false;for(const c of CACHE_KEYS)if(c!==keep){try{if(localStorage.getItem(c)!==null){localStorage.removeItem(c);freed=true}}catch{}}return freed}
globalThis.izlerimFreeCacheSpace=freeCacheSpace;
const store={get(k,d){try{const s=localStorage.getItem(k);return s?JSON.parse(s):d}catch{return d}},set(k,v){const text=JSON.stringify(v);try{localStorage.setItem(k,text);return true}catch{if(CACHE_KEYS.includes(k))return false;if(freeCacheSpace(k)){try{localStorage.setItem(k,text);return true}catch{}}return false}}};
let lib=loadLibrary(store.get('lib',{})),keys=store.get('keys',{tmdb:'',omdb:''})||{tmdb:'',omdb:''};
keys={tmdb:String(keys.tmdb||''),omdb:String(keys.omdb||''),sg:String(keys.sg||'')};
const hasTMDB=()=>!!(keys.tmdb||shared.tmdb),hasOMDB=()=>!!(keys.omdb||shared.omdb);
let prefs={spoilers:true,...store.get('izlerim-prefs',{})},homeType=['movie','tv'].includes(prefs.homeType)?prefs.homeType:'all',apiCache=store.get('izlerim-meta-v3',{})||{},omdbCache=store.get('omdb',{})||{};
let tab='home',libFilter='all',libType='all',libSort='recent',searchQuery='',queryTimer=0,renderToken=0,detailToken=0,detailState=null,toastTimer=0,calendarRefresh=false;
let searchFilter='all',libQuery='',libRating='',suggestSeq=0,suggestTimer=0,suggestRows=[],trackRunning=false,trackingTimer=0,importDraft=null,mubiDraft=null,importCancel=0,findSupported=true,personalRows=null,personalStatus="",personalBusy=false,personalGeneration=0,personalPartial=false; 
const sourceCache=new Map(),sourcePending=new Map();let sourceAuto=false;
const defaultTrackView=()=>({query:'',type:'all',state:'all',sort:'checked',size:12,page:1});
let trackView=defaultTrackView(),trackAlertsPage=1,trackData=null,trackSection='list';
let libPage=1,libSize=24,libLayout=prefs.libraryLayout==='list'?'list':'poster',libYear='',homeFeatured=[],heroIndex=0,heroRequest=0;
const heroArtCache=new Map();
let heroAutoEnabled=!window.matchMedia('(prefers-reduced-motion: reduce)').matches,heroHovered=false,heroKeyFocus=false;
const heroClock=createSlideClock({advance:()=>showHero(heroIndex+1),canAdvance:canHeroAdvance});
const scopedKey=name=>'izlerim-v4:'+name+':'+(activeCloudUID||'guest');
const scopedGet=(name,d)=>store.get(scopedKey(name),d);
const scopedSet=(name,v)=>store.set(scopedKey(name),v);
let searchSession=null,activeCloudUID=null,cloudBaseline={},appStarted=false;
let cloudState={user:null,status:'starting',ready:false,pending:0,available:false,error:''};
let discover={type:'movie',genre:'',provider:'',min:'',year:'',sort:'popularity.desc',maxRuntime:'',page:1},discoverResults=[],discoverPages=0,discoverSignature='',discoverError='';
const catalog=new Map(),MEM=new Map(),inFlight=new Map();
const navs=[['home','home','Ana sayfa'],['discover','search','Keşfet'],['library','library','Listelerim'],['calendar','calendar','Takvim'],['stats','chart','İstatistik'],['friends','users','Arkadaşlar'],['match','heart','Birlikte seç'],['settings','settings','Ayarlar'],['tracking','bell','Takip merkezi']];
const icons={home:'<path d="M3 10l9-7 9 7v10h-6v-6H9v6H3z"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',library:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M15 4v16M3 9h18M3 15h18"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-12 4h2m3 0h2m-7 4h2"/>',chart:'<path d="M3 3v18h18M7 17v-5m5 5V8m5 9V4"/>',heart:'<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/>',users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.8"/><path d="M16.5 14.6c2.7.1 4.5 1.8 5 4.9"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1M18.4 5.6l-2.1 2.1m-8.6 8.6-2.1 2.1"/>',bell:'<path d="M5 10a7 7 0 0 1 14 0c0 5 2 6 2 7H3c0-1 2-2 2-7m9 10a2 2 0 0 1-4 0"/>'};
const ico=n=>'<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(icons[n]||'')+'</svg>';
const moods=[['','Tüm türler'],['28','Aksiyon'],['35','Komedi'],['18','Dram'],['27','Korku'],['878','Bilim kurgu'],['53','Gerilim'],['10749','Romantik']];
const fmtDate=d=>validDate(d)?new Intl.DateTimeFormat('tr-TR',{day:'numeric',month:'long',weekday:'short',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z')):'Tarih belli değil';
const fmtTime=t=>t?new Intl.DateTimeFormat('tr-TR',{day:'numeric',month:'short',year:'numeric',timeZone:'Europe/Istanbul'}).format(new Date(t)):'';
const statusIcon=s=>s==='watched'?'✓':s==='watching'?'<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M7 4.5v15l12-7.5z"/></svg>':'<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4.5L5 21V4a1 1 0 0 1 1-1z"/></svg>';
// Original title first when it is in Latin script (English, Spanish...); Turkish title shown small underneath.
const latinTitle=t=>!!t&&/^[\p{Script=Latin}\p{N}\p{P}\p{S}\s]+$/u.test(t);
const foldT=t=>String(t||'').toLocaleLowerCase('tr').replace(/[^\p{L}\p{N}]/gu,'');
function titles2(x){const tr=x?.title||'',o=x?.originalTitle||'';const same=!o||foldT(o)===foldT(tr);if(same)return{main:tr,sub:''};if(prefs.originalTitles!==false&&latinTitle(o))return{main:o,sub:tr};return{main:tr,sub:latinTitle(o)?o:''}}
const mainTitle=x=>titles2(x).main||x?.title||'';
const stateText=s=>({watchlist:'İzleyeceğim',watching:'İzliyorum',watched:'İzledim'})[s]||'';
const save=()=>{libRev++;
 if(activeCloudUID){const durable=cloud.save(cloudBaseline,lib);cloudBaseline=loadLibrary(lib);if(!durable)toast('Cihazdaki kayıt alanı dolu. Bulut aktarımı için bağlantını açık tut ve yedek al.');}
 else if(!store.set('lib',lib))toast('Kayıt alanı dolu. Önce yedeğini indir.');
 schedulePushSync();
};
let socialTimer=0;function scheduleSocial(){clearTimeout(socialTimer);socialTimer=setTimeout(async()=>{try{if(social.profile===undefined)await social.loadMine();if(social.profile)await social.publish(socialSnapshot(lib))}catch{}},15000)}
let pushSyncTimer=0;function schedulePushSync(){scheduleSocial();clearTimeout(pushSyncTimer);pushSyncTimer=setTimeout(()=>{if(typeof Notification!=='undefined'&&Notification.permission==='granted')syncPush(snapshot())},8000)}
const cloudStatusText=()=>({starting:'Hesap bağlantısı hazırlanıyor',guest:'Misafir · kayıtlar bu cihazda',signing:'Google girişi bekleniyor',connecting:'Bulut kütüphanesi yükleniyor',syncing:'Değişiklikler buluta aktarılıyor',synced:'Bulutla güncel',offline:'Çevrimdışı · değişiklikler cihazda bekliyor',error:'Bulut bağlantısında sorun var'})[cloudState.status]||'Bağlantı hazırlanıyor';
function accountMarkup(){
 const state=cloudState,guestCount=Object.keys(loadLibrary(store.get('lib',{}))).length;
 const err=state.error?'<p class="cloud-error">'+esc(state.error==='popup-blocked'?'Tarayıcı giriş penceresini engelledi. Açılır pencerelere izin verip tekrar dene.':state.error==='unauthorized-domain'?'Bu adres giriş için henüz yetkilendirilmemiş.':state.error==='storage'?'Cihaz depolama alanı dolu; yedek indirmen önerilir.':'Bağlantı tamamlanamadı. Tekrar deneyebilirsin.')+'</p>':'';
 if(!state.user)return '<div class="cloud-head"><div><h2>Hesabım</h2><p>Filmlerini, dizilerini ve izleme ilerlemeni tüm cihazlarında sakla.</p></div><span class="cloud-pill">Misafir</span></div><p class="cloud-state" role="status">'+esc(cloudStatusText())+'</p>'+err+'<div class="actions"><button class="btn primary google-signin" data-action="cloud-signin" '+(state.status==='signing'||state.status==='starting'?'disabled':'')+'><span class="google-mark" aria-hidden="true">G</span> Google ile giriş yap</button>'+(state.status==='error'&&!state.available?'<button class="btn" data-action="cloud-retry">Tekrar bağlan</button>':'')+'</div>'+(guestCount?'<p>'+guestCount+' kayıt bu cihazda korunuyor. Giriş yaptıktan sonra istersen hesabına aktarabilirsin.</p>':'<p>Giriş yapmadan da Sinevu’yu kullanabilirsin; misafir kayıtları yalnızca bu tarayıcıda kalır.</p>');
 const imported=store.get('izlerim-guest-import:'+state.user.uid,false);
 return '<div class="cloud-head"><div><h2>Hesabım</h2><p class="cloud-user">'+esc(state.user.name||'Google hesabı')+'</p><p>'+esc(state.user.email)+'</p></div><span class="cloud-pill '+(state.status==='synced'?'connected':'')+'">'+(state.status==='synced'?'✓ Eşitlendi':'Bulut')+'</span></div><p class="cloud-state" role="status">'+esc(cloudStatusText())+(state.pending?' · '+state.pending+' bekleyen değişiklik':'')+'</p>'+err+'<div class="actions">'+(state.status==='error'?'<button class="btn" data-action="cloud-retry">Tekrar bağlan</button>':'')+'<button class="btn" data-action="cloud-signout">Çıkış yap</button></div>'+(guestCount&&!imported&&state.ready?'<div class="cloud-migrate"><h3>Bu cihazdaki eski kayıtlar</h3><p>Misafir kütüphanende '+guestCount+' kayıt var. Yalnızca sana aitse mevcut bulut listenle birleştir.</p><button class="btn primary" data-action="cloud-import">Kayıtlarımı hesabıma aktar</button></div>':'')+'<p>Bulut listen yalnızca bu Google hesabıyla erişilebilir. İnternet yokken yeni değişiklikler cihazda bekler.</p>';
}
function refreshCloudUI(){
 const b=$('#account-shortcut');if(b){b.textContent=cloudState.user?'Hesabım':'Giriş yap';b.classList.toggle('connected',!!cloudState.user)}
 const panel=$('#account-panel');if(panel)panel.innerHTML=accountMarkup();
}
function acceptCloudLibrary(next,uid){libRev++;
 const changedAccount=activeCloudUID!==uid;
 if(changedAccount){importCancel++;importDraft=null;mubiDraft=null;personalRows=null;personalStatus="";personalBusy=false;personalGeneration++;personalPartial=false;trackView=defaultTrackView();trackAlertsPage=1;trackData=null;trackSection='list';libPage=1;libQuery='';libYear='';libFilter='all';libType='all';libRating='';sourceAuto=false;sourceCache.clear();sourcePending.clear();hideSuggestions();if($('#v4-dialog')?.open)$('#v4-dialog').close();} if(changedAccount&&$('#detail').open){$('#detail').close();detailToken++;detailState=null}
 const selected=uid?loadLibrary(next):loadLibrary(store.get('lib',{}));
 const changed=changedAccount||JSON.stringify(lib)!==JSON.stringify(selected);
 activeCloudUID=uid;lib=selected;cloudBaseline=uid?loadLibrary(selected):{};if(changedAccount&&appStarted)setTimeout(()=>{if(activeCloudUID===uid)checkTracking(false)},800);
 if(!appStarted||!changed)return;
 if($('#detail').open){drawDetailActions();drawRating();drawProgress();syncEpisodes();const field=$('#personal-note');if(field&&document.activeElement!==field)field.value=lib[detailState?.k]?.notes||'';}
 else if(changedAccount||['library','calendar','stats','tracking'].includes(tab))render();
 else if(tab==='home')renderLocalHomeBits();
 else if(tab==='discover'){for(const el of $$('[data-quick]'))refreshQuick(el.dataset.quick)}
 refreshCloudUI();
}
let social=null;
const cloud=new CloudLibrary({onLibrary:acceptCloudLibrary,onState:s=>{cloudState=s;refreshCloudUI();if(social&&social.uid!==social._uid){social._uid=social.uid;social.profile=undefined;if(social.ready)scheduleSocial()}if(typeof M!=='undefined'&&tab==='match'&&(cloudState.user?.uid||null)!==(M.uid||null)&&(cloudState.ready||!cloudState.user)){M.uid=cloudState.user?.uid||null;M.code=null;render()}}});
social=new Social(cloud);

const savePrefs=()=>store.set('izlerim-prefs',prefs);
function toast(msg){const t=$('#toast');t.textContent=msg;t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{t.hidden=true},2600)}
const loader=()=>'<div class="loading"><span class="spinner"></span>Yükleniyor…</div>';
const skeletonRail=(n=8)=>'<section class="section sk-section" aria-busy="true" aria-label="Yükleniyor"><div class="section-head"><span class="sk sk-title"></span></div><div class="rail">'+'<div class="sk-card"><span class="sk sk-poster"></span><span class="sk sk-line"></span><span class="sk sk-line short"></span></div>'.repeat(n)+'</div></section>';
const empty=(title,desc='',actions='')=>'<div class="empty"><h3>'+esc(title)+'</h3>'+(desc?'<p>'+esc(desc)+'</p>':'')+(actions?'<div class="actions">'+actions+'</div>':'')+'</div>';
const errorBox=(msg,action='retry')=>'<div class="empty error"><h3>'+esc(msg)+'</h3><div class="actions"><button class="btn small" data-action="'+action+'">Tekrar dene</button></div></div>';
const setupButton=PUBLIC_API_URL?'<button class="btn primary" data-action="shared-retry">Bağlantıyı tekrar dene</button>':'<button class="btn primary" data-nav="settings">API anahtarını ayarla</button>';
function msgFor(e){return e?.message==='nokey'?(PUBLIC_API_URL?'Film veri servisine bağlanılamadı.':'TMDB anahtarı gerekli.'):e?.status===401||e?.status===403?'TMDB anahtarı geçersiz veya yetkisiz. Ayarlardan kontrol et.':e?.status===429?'API isteği sınırına ulaşıldı. Biraz sonra tekrar dene.':'Veriler şu anda yüklenemedi.'}
function cacheWrite(k,data){apiCache[k]={t:Date.now(),data};let pairs=Object.entries(apiCache).sort((a,b)=>b[1].t-a[1].t).slice(0,100);let size=0;apiCache={};for(const [id,v] of pairs){const bytes=JSON.stringify(v).length;if(size+bytes>700_000)continue;size+=bytes;apiCache[id]=v}store.set('izlerim-meta-v3',apiCache)}
async function tmdb(path,params={},options={}){
 const ttl=options.ttl??4*3600e3,k=path+'?'+new URLSearchParams(Object.entries({language:'tr-TR',...params}).sort()).toString(),cached=MEM.get(k)||apiCache[k];
 if(!options.force&&cached&&Date.now()-cached.t<ttl)return cached.data;
 if(!hasTMDB()){if(cached)return cached.data;throw Error('nokey')}
 if(inFlight.has(k))return inFlight.get(k);
 const promise=(async()=>{try{
  let r;if(shared.tmdb&&!options.personal){try{for(let a=0;;a++){r=await sharedFetch('tmdb',{path,language:'tr-TR',...params});if(r.status!==429||a>=2)break;await new Promise(z=>setTimeout(z,1500*(a+1)+Math.random()*1000))}if(!r.ok&&keys.tmdb)r=null}catch(e){if(!keys.tmdb)throw e}}
  if(!r){if(!keys.tmdb)throw Error('nokey');const url=new URL('https://api.themoviedb.org/3'+path);url.searchParams.set('language','tr-TR');for(const [a,b]of Object.entries(params))if(b!==undefined&&b!=='')url.searchParams.set(a,String(b));
  const opt={headers:{Accept:'application/json'}};const token=keys.tmdb.replace(/^Bearer\s+/i,'');if(token.length>60)opt.headers.Authorization='Bearer '+token;else url.searchParams.set('api_key',token);r=await fetch(url,opt)}if(!r.ok){const e=Error('tmdb '+r.status);e.status=r.status;throw e}const data=await r.json();const entry={t:Date.now(),data};MEM.set(k,entry);if(MEM.size>140)MEM.delete(MEM.keys().next().value);
  // Store only data, never the API token or an authenticated request URL.
  if(!path.startsWith('/search/'))cacheWrite(k,data);return data
 }catch(e){if(cached&&!options.requireFresh)return cached.data;throw e}finally{inFlight.delete(k)}})();
 inFlight.set(k,promise);return promise
}
async function omdb(imdbId){if(!hasOMDB()||!/^tt\d+$/.test(imdbId||''))return null;const c=omdbCache[imdbId];if(c&&Date.now()-c.t<7*864e5)return c.d;try{let r;if(shared.omdb){try{r=await sharedFetch('omdb',{imdb:imdbId});if(!r.ok&&keys.omdb)r=null}catch(e){if(!keys.omdb)throw e}}if(!r){if(!keys.omdb)return null;const url=new URL('https://www.omdbapi.com/');url.searchParams.set('apikey',keys.omdb);url.searchParams.set('i',imdbId);r=await fetch(url)}if(!r.ok)return null;const d=await r.json();if(d.Response==='False')return null;omdbCache[imdbId]={t:Date.now(),d};omdbCache=Object.fromEntries(Object.entries(omdbCache).sort((a,b)=>b[1].t-a[1].t).slice(0,100));store.set('omdb',omdbCache);return d}catch{return c?.d||null}}
function remember(items){for(const item of items)if(item){catalog.set(keyOf(item.type,item.id),item);if(catalog.size>2500)catalog.delete(catalog.keys().next().value)}return items.filter(Boolean)}
function fromResults(d,type){return remember((d?.results||[]).filter(r=>!r.adult&&(!r.media_type||MEDIA.includes(r.media_type))).map(r=>normalizeMedia(r,type||r.media_type||(r.first_air_date!==undefined?'tv':'movie'))).filter(Boolean))}
function ensureEntry(item){const k=keyOf(item.type,item.id);if(!lib[k])lib[k]=cleanEntry({...item,at:Date.now(),status:'watchlist'});return lib[k]}
function setSaved(item){const k=keyOf(item.type,item.id),old=lib[k];if(old){toast('Zaten listenizde: '+stateText(old.status));openDetail(item.type,item.id);return}ensureEntry(item);save();toast('İzleyeceklerine eklendi');refreshQuick(k);if(tab==='home')renderLocalHomeBits()}
function refreshQuick(k){for(const b of $$('[data-quick="'+k+'"]')){const e=lib[k];b.classList.toggle('saved',!!e);b.textContent=b.classList.contains('quick-add')?(e?'✓':'+'):(e?'✓ Listemde':'+ İzleyeceğim');b.setAttribute('aria-label',e?stateText(e.status):'İzleme listesine ekle')}}
function image(p,size='w342',className='',alt=''){const url=imgPath(p,size);return url?'<img class="'+className+'" src="'+url+'" loading="lazy" decoding="async" alt="'+esc(alt)+'">':''}
function backdropImage(item,className){const poster=imgPath(item.poster,'w342'),url=imgPath(item.backdrop,'w1280')||poster;return url?'<img class="'+className+(item.backdrop?'':' backdrop-poster')+'" src="'+url+'" data-backdrop-fallback="'+esc(poster)+'" loading="eager" decoding="async" alt="">':''}
function card(item){if(!item)return'';const k=keyOf(item.type,item.id),e=lib[k],p=e?.type==='tv'?progress(e):null,poster=image(item.poster,'w342');return '<article class="card"><button class="poster-button" data-open="'+k+'" aria-label="'+esc(mainTitle(item))+' detayları"><div class="poster">'+(poster||'<div class="poster-fallback">'+esc(mainTitle(item))+'</div>')+'<span class="card-type">'+(item.type==='tv'?'DİZİ':'FİLM')+'</span>'+(item.vote>0?'<span class="card-score">★ '+Number(item.vote).toFixed(1)+'</span>':'')+'</div><div class="card-title">'+esc(mainTitle(item))+'</div>'+(titles2(item).sub?'<span class="card-original">'+esc(titles2(item).sub)+'</span>':'')+'<div class="card-meta"><span>'+esc(item.year||'')+'</span>'+(e?'<span class="watch-tag">'+esc(stateText(e.status))+'</span>':'')+'</div>'+(p?.known&&p.total?'<div class="progress" aria-label="'+p.watched+'/'+p.total+' bölüm"><span style="width:'+p.percent+'%"></span></div>':'')+'</button><button class="quick-add '+(e?'saved':'')+'" data-quick="'+k+'" aria-label="'+(e?esc(stateText(e.status)):'İzleme listesine ekle')+'">'+(e?statusIcon(e.status):'+')+'</button>'+(item.type==='movie'&&e?.status!=='watched'?'<button class="quick-watch" data-quick-watch="'+k+'" aria-label="'+esc(mainTitle(item))+' izlendi olarak işaretle" title="İzledim olarak işaretle"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg></button>':'')+'</article>'}
const rail=(title,items,extra='')=>items.length?'<section class="section"><div class="section-head"><h2>'+esc(title)+'</h2>'+extra+'</div><div class="rail">'+items.map(card).join('')+'</div></section>':'';
const grid=items=>'<div class="grid">'+items.map(card).join('')+'</div>';
const heading=(t,desc='',right='')=>'<div class="page-heading"><div><h1>'+esc(t)+'</h1>'+(desc?'<p>'+esc(desc)+'</p>':'')+'</div>'+right+'</div>';
function navButton([id,icon,label]){return '<button data-nav="'+id+'" class="'+(tab===id?'active':'')+'" '+(tab===id?'aria-current="page"':'')+'><span class="ico" aria-hidden="true">'+ico(icon)+'</span><span>'+label+'</span></button>'}
function syncNav(){$('#navigation').innerHTML=navs.map(navButton).join('');$('#mobile-nav').innerHTML=navs.filter(n=>n[0]!=='settings'&&n[0]!=='tracking'&&n[0]!=='match').map(navButton).join('')}
function go(to,changeHash=true){hideSuggestions();if(!navs.some(n=>n[0]===to))to='home';tab=to;if(to!=='discover'){$('#q').value='';searchQuery='';clearTimeout(queryTimer)}if(changeHash&&location.hash!=='#'+to)history.pushState(null,'','#'+to);render();window.scrollTo({top:0,behavior:'instant'})}
const snapshot=()=>Object.values(lib);
function render(){heroClock.stop();hidePreview();if(tab!=='home')setAmbient(null);heroHovered=heroKeyFocus=false;const token=++renderToken;syncNav();document.title=({home:'Sinevu',discover:'Keşfet',library:'Listelerim',calendar:'Takvim',stats:'İstatistik',friends:'Arkadaşlar',match:'Birlikte seç',settings:'Ayarlar',tracking:'Takip merkezi'})[tab]+' — Film ve dizi takibi';const main=$('#main');main.classList.remove('in-room');if(tab!=='match'&&typeof M!=='undefined'&&M.code){matcher.stop();M.code=null;M.room=null}if(tab==='home')renderHome(main,token);else if(tab==='discover')renderDiscover(main,token);else if(tab==='library')renderLibrary(main);else if(tab==='calendar')renderCalendar(main,token);else if(tab==='stats')renderStats(main);else if(tab==='tracking')renderTracking(main);else if(tab==='friends')renderFriends(main,token);else if(tab==='match')renderMatch(main,token);else renderSettings(main)}
function heroCopy(item){const k=keyOf(item.type,item.id);return '<div class="hero-content"><div class="hero-kicker">Haftanın öne çıkanları</div><h2>'+esc(mainTitle(item))+'</h2>'+(titles2(item).sub?'<p class="hero-sub">'+esc(titles2(item).sub)+'</p>':'')+'<div class="hero-meta">'+(item.vote?'★ '+item.vote.toFixed(1)+' · ':'')+esc(item.year||'')+' · '+(item.type==='tv'?'Dizi':'Film')+'<span class="hero-where" data-hero-where hidden></span></div><p class="hero-desc">'+esc(item.overview||'Detaylara göz at.')+'</p><div class="actions"><button class="btn primary" data-open="'+k+'">Detayları gör</button><button class="btn ghost" data-quick="'+k+'">'+(lib[k]?'✓ Listemde':'+ İzleyeceğim')+'</button><button class="btn ghost hero-trailer" data-trailer="" aria-label="Fragmanı izle" title="Fragmanı izle" hidden>▶<span class="trailer-text"> Fragman</span></button></div></div>'}
function hero(item){if(!item)return '<div class="hero no-key"><img class="hero-icon" src="sinevu-icon-192.png" alt=""><div class="hero-content"><h2>İzleyeceklerini keşfet.</h2><p class="hero-desc">Film ve dizilerini düzenle, kaldığın bölümü bul.</p><div class="actions">'+setupButton+'</div></div></div>';
 return '<div class="hero hero-featured" aria-label="Haftanın öne çıkanları" role="region" aria-roledescription="Slayt gösterisi" data-slide-index="'+heroIndex+'">'+backdropImage(item,'hero-bg hero-layer')+heroCopy(item)+(homeFeatured.length>1?'<div class="hero-controls"><div class="hero-pagination" aria-label="Öne çıkan yapımlar">'+homeFeatured.map((x,i)=>'<button class="hero-dot '+(i===heroIndex?'active':'')+'" data-hero-page="'+i+'" title="'+esc(mainTitle(x))+'" aria-label="'+esc(mainTitle(x))+'" aria-current="'+(i===heroIndex?'true':'false')+'"><span></span></button>').join('')+'</div><div class="hero-nav" aria-label="Film geçişleri"><button class="hero-arrow hero-toggle '+(heroAutoEnabled?'':'is-paused')+'" data-hero-toggle="1" aria-label="'+(heroAutoEnabled?'Otomatik geçişi durdur':'Otomatik geçişi başlat')+'" title="'+(heroAutoEnabled?'Otomatik geçişi durdur':'Otomatik geçişi başlat')+'"><span aria-hidden="true"></span></button><button class="hero-arrow hero-prev" data-hero-page="prev" aria-label="Önceki film" title="Önceki film"><span aria-hidden="true"></span></button><button class="hero-arrow hero-next" data-hero-page="next" aria-label="Sonraki film" title="Sonraki film"><span aria-hidden="true"></span></button></div></div>':'')+'</div>';
}
function heroArt(item){const key=keyOf(item.type,item.id);if(!heroArtCache.has(key)){if(heroArtCache.size>=15)heroArtCache.delete(heroArtCache.keys().next().value);heroArtCache.set(key,loadSlideArt(imgPath(item.backdrop,'w1280'),imgPath(item.poster,'w342')))}return heroArtCache.get(key)}
const heroExtraCache=new Map();
function heroExtras(item){const key=keyOf(item.type,item.id);if(!heroExtraCache.has(key))heroExtraCache.set(key,(async()=>{const path='/'+item.type+'/'+item.id;let d=null;try{d=await tmdb(path,{append_to_response:'videos,watch/providers'},{ttl:12*3600e3})}catch{}
 const tr=d?.['watch/providers']?.results?.TR,flat=tr?.flatrate?.[0]?.provider_name||tr?.free?.[0]?.provider_name||tr?.ads?.[0]?.provider_name||'';
 const age=item.releaseDate?(Date.now()-Date.parse(item.releaseDate))/864e5:999,where=flat?locativeTR(flat):item.type==='movie'&&age>=-1&&age<=75?'Sinemada':age<0?'Yakında':'';
 const pickVideo=list=>{const v=(list||[]).filter(v=>v.site==='YouTube'&&/^[\w-]{6,20}$/.test(v.key||''));return v.find(x=>x.type==='Trailer'&&x.official)||v.find(x=>x.type==='Trailer')||v.find(x=>x.type==='Teaser')||null};
 let video=pickVideo(d?.videos?.results);if(!video){try{const en=await tmdb(path,{language:'en-US',append_to_response:'videos'},{ttl:12*3600e3});video=pickVideo(en?.videos?.results)}catch{}}
 return {where,trailer:video?video.key:''}})());return heroExtraCache.get(key)}
async function fillHeroExtras(){const item=homeFeatured[heroIndex];if(!item)return;const index=heroIndex,x=await heroExtras(item);if(index!==heroIndex)return;const shell=$('#home-hero .hero-featured');if(!shell)return;
 const where=shell.querySelector('[data-hero-where]');if(where&&x.where){where.textContent=x.where;where.hidden=false}
 const t=shell.querySelector('[data-trailer]');if(t&&x.trailer){t.dataset.trailer=x.trailer;t.hidden=false}}
function openTrailer(key){if(!/^[\w-]{6,20}$/.test(key))return;let d=$('#trailer');if(!d){d=document.createElement('dialog');d.id='trailer';d.className='dialog trailer-dialog';d.setAttribute('aria-label','Fragman');document.body.appendChild(d);d.addEventListener('click',e=>{if(e.target===d)d.close()});d.addEventListener('close',()=>{d.innerHTML='';restartHeroClock()})}
 heroClock.stop();heroProgress(false);d.innerHTML='<button class="close-button" aria-label="Kapat" data-trailer-close>×</button><div class="trailer-frame"><iframe src="https://www.youtube-nocookie.com/embed/'+key+'?autoplay=1&rel=0&playsinline=1" title="Fragman" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div><a class="trailer-out" href="https://www.youtube.com/watch?v='+key+'" target="_blank" rel="noopener noreferrer">Oynatılamazsa YouTube’da aç ↗</a>';d.showModal()}
function primeHero(){if(homeFeatured.length<2)return;for(const offset of [-1,1])heroArt(homeFeatured[wrapSlide(heroIndex+offset,homeFeatured.length)])}
function canHeroAdvance(){
 const shell=$('#home-hero .hero-featured');
 if(!heroAutoEnabled||!shell?.isConnected||tab!=='home'||homeFeatured.length<2||document.hidden||heroHovered||heroKeyFocus||document.querySelector('dialog[open]')||shell.hasAttribute('aria-busy'))return false;
 const rect=shell.getBoundingClientRect();return rect.bottom>0&&rect.top<window.innerHeight;
}
function heroProgress(on){const shell=$('#home-hero .hero-featured');if(!shell)return;shell.classList.remove('auto-running');if(on){void shell.offsetWidth;shell.classList.add('auto-running')}}
function restartHeroClock(){heroClock.stop();const run=heroAutoEnabled&&tab==='home'&&homeFeatured.length>1&&!document.hidden&&!heroHovered&&!heroKeyFocus&&!!$('#home-hero .hero-featured');if(run)heroClock.restart();heroProgress(run)}
function toggleHeroAuto(){
 heroAutoEnabled=!heroAutoEnabled;
 const button=$('[data-hero-toggle]'),label=heroAutoEnabled?'Otomatik geçişi durdur':'Otomatik geçişi başlat';
 if(button){button.classList.toggle('is-paused',!heroAutoEnabled);button.setAttribute('aria-label',label);button.title=label}
 restartHeroClock();
}
async function selectHero(index){heroClock.stop();await showHero(index);restartHeroClock()}
document.addEventListener('visibilitychange',()=>restartHeroClock());
function wireHero(shell){
 let start=null;
 shell.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){heroHovered=true;heroClock.stop();heroProgress(false)}});
 shell.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){heroHovered=false;restartHeroClock()}});
 shell.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible')){heroKeyFocus=true;heroClock.stop()}});
 shell.addEventListener('focusout',e=>{if(!shell.contains(e.relatedTarget)){heroKeyFocus=false;restartHeroClock()}});
 shell.addEventListener('pointerdown',e=>{heroKeyFocus=false;if((e.pointerType==='touch'||e.pointerType==='pen')&&!e.target.closest('button,a')){start={id:e.pointerId,x:e.clientX,y:e.clientY};heroClock.stop()}});
 shell.addEventListener('pointercancel',()=>{start=null;restartHeroClock()});
 shell.addEventListener('pointerup',e=>{if(!start||start.id!==e.pointerId)return;const direction=swipeSlide(e.clientX-start.x,e.clientY-start.y);start=null;if(direction)selectHero(heroIndex+direction);else restartHeroClock()});
 shell.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key)||!e.target.closest('.hero-controls'))return;e.preventDefault();selectHero(heroIndex+(e.key==='ArrowRight'?1:-1))});
}
async function showHero(index){
 const host=$('#home-hero');if(!homeFeatured.length||!host)return;
 heroIndex=wrapSlide(index,homeFeatured.length);const token=++heroRequest,item=homeFeatured[heroIndex],shell=host.querySelector('.hero-featured');setAmbient(imgPath(item.backdrop,'w300')||imgPath(item.poster,'w185'));
 if(!shell){host.innerHTML=hero(item);wireHero(host.querySelector('.hero-featured'));primeHero();restartHeroClock();fillHeroExtras();return}
 if(Number(shell.dataset.slideIndex)===heroIndex){shell.removeAttribute('aria-busy');return}
 shell.setAttribute('aria-busy','true');
 const art=await heroArt(item);
 if(token!==heroRequest||!shell.isConnected||$('#home-hero')!==host)return;
 const previous=Number(shell.dataset.slideIndex),direction=wrapSlide(heroIndex-previous,homeFeatured.length)<=homeFeatured.length/2?1:-1;
 const oldLayers=[...shell.querySelectorAll('.hero-layer')];for(const node of oldLayers.slice(0,-1))node.remove();
 const old=oldLayers.at(-1);if(old){old.classList.remove('hero-arriving');old.classList.add('hero-departing');setTimeout(()=>old.remove(),650)}
 if(art){const img=document.createElement('img');img.className='hero-bg hero-layer hero-arriving'+(art.poster?' backdrop-poster':'');img.alt='';img.decoding='async';img.src=art.src;shell.insertBefore(img,shell.querySelector('.hero-content'));setTimeout(()=>img.classList.remove('hero-arriving'),650)}
 const copy=document.createElement('template');copy.innerHTML=heroCopy(item);const next=copy.content.firstElementChild;next.classList.add('hero-copy-enter');next.style.setProperty('--slide-offset',direction*12+'px');shell.querySelector('.hero-content').replaceWith(next);
 shell.dataset.slideIndex=String(heroIndex);shell.removeAttribute('aria-busy');for(const dot of shell.querySelectorAll('.hero-dot')){const active=Number(dot.dataset.heroPage)===heroIndex;dot.classList.toggle('active',active);dot.setAttribute('aria-current',String(active))}
 primeHero();fillHeroExtras();
}
function continuation(){const rows=snapshot().filter(e=>e.type==='tv'&&(e.status==='watching'||(progress(e).watched>0&&nextUnwatched(e)))).sort((a,b)=>b.at-a.at);if(!rows.length)return'';return '<section class="section"><div class="section-head"><h2>Kaldığın yerden devam et</h2><button class="link" data-action="library-watching">Tümünü gör</button></div><div class="rail continue-rail">'+rows.slice(0,15).map(continueCard).join('')+'</div></section>'}
function continueCard(e){const p=progress(e),n=nextUnwatched(e),k=keyOf(e.type,e.id),canMark=!!(n&&!n.estimated);return '<div class="continue-card" data-key="'+k+'"><button class="continue-open" data-open="'+k+'" data-continue="1" aria-label="'+esc(mainTitle(e))+' detayları">'+(image(e.poster,'w185')||'<div class="mini-poster"></div>')+'<span class="continue-copy"><h3>'+esc(mainTitle(e))+'</h3><span class="strong">'+(n?'Sırada: S'+n.season+' · B'+n.number+(n.estimated?' (tahmini)':''):'Takibe devam et')+'</span><span class="muted">'+p.watched+(p.known?' / '+p.total:'')+' bölüm izlendi</span><span class="progress"><span style="width:'+p.percent+'%"></span></span></span></button>'+(canMark?'<button class="continue-done" data-ep-done="'+k+'|'+n.season+'|'+n.number+'" aria-label="S'+n.season+' B'+n.number+' izlendi olarak işaretle" title="İzledim">✓</button>':'')+'</div>'}
let epUndo=null;
function markNextDone(spec){const [k,season,number]=spec.split('|'),e=lib[k];if(!e)return;const s=+season,n=+number,before=JSON.parse(JSON.stringify(e));
 markEpisodes(e,[{season:s,number:n,on:true,runtime:+(e.epRuntime||e.runtime)||0}]);epUndo={k,before};save();
 const card=document.querySelector('.continue-card[data-key="'+k+'"]');card?.classList.add('just-done');
 const finished=e.status==='watched';setTimeout(()=>{renderLocalHomeBits();paintContinue()},finished?700:380);
 if(finished){try{celebrate(e,'watching',card)}catch{}}
 toastUndo((finished?'🎉 '+e.title+' bitti!':'S'+s+' · B'+n+' izlendi'),()=>{if(!epUndo||epUndo.k!==k)return;lib[k]=epUndo.before;epUndo=null;save();renderLocalHomeBits();paintContinue();toast('Geri alındı')})}
function toastUndo(msg,undo){const t=$('#toast');t.innerHTML='';t.append(document.createTextNode(msg+' '));const b=document.createElement('button');b.className='toast-undo';b.textContent='Geri al';b.onclick=()=>{t.hidden=true;undo()};t.append(b);t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{t.hidden=true},5000)}
function paintContinue(){const el=$('#home-continue');if(el)el.innerHTML=homeType==='movie'?'':continuation()}
function localHome(){const entries=byType(snapshot(),homeType),watch=entries.filter(e=>e.status==='watchlist').sort((a,b)=>b.at-a.at);return (entries.length?'<div class="home-summary">'+[['watchlist','İzleyeceğim','library-watchlist'],['watching','İzliyorum','library-watching'],['watched','İzledim','library-watched']].map(([status,label,action])=>'<button data-action="'+action+'"><span>'+label+'</span><strong>'+entries.filter(e=>e.status===status).length+'</strong><i aria-hidden="true">›</i></button>').join('')+'</div>':'')+rail('İzleyeceklerim',watch.slice(0,14),'<button class="link" data-action="library-watchlist">Tümünü gör</button>')}
function homeUpcoming(){return homeType==='movie'?'':upcomingMarkup()}
function renderLocalHomeBits(){const el=$('#home-local');if(el)el.innerHTML=localHome();paintContinue();const up=$('#home-episodes');if(up)up.innerHTML=homeUpcoming()}
// Turkey: upcoming cinema releases and what is popular on streaming platforms (TMDB/JustWatch provider ids, region TR).
// Netflix, Prime Video, Disney+, HBO Max (formerly BluTV), MUBI, Exxen, TV+, tabii, Tivibu, TOD, puhutv.
const HOME_PROVIDERS=[8,119,337,1899,11,1791,1904,2235,1833,1826,342];
async function homeExtras(){const today=todayISO();
 const [up,np,...plat]=await Promise.allSettled([tmdb('/movie/upcoming',{region:'TR'}),tmdb('/movie/now_playing',{region:'TR'}),...HOME_PROVIDERS.flatMap(p=>['movie','tv'].map(t=>tmdb('/discover/'+t,{watch_region:'TR',with_watch_providers:p,sort_by:'popularity.desc'}).then(r=>({t,r}))))]);
 const upcoming=up.status==='fulfilled'?fromResults(up.value,'movie').filter(x=>!x.releaseDate||x.releaseDate>=today).sort((a,b)=>String(a.releaseDate||'9').localeCompare(String(b.releaseDate||'9'))).slice(0,20):[];
 // Round-robin across platforms so one service or long-running catalogue shows don't dominate; prefer the last three years.
 const minYear=String(new Date().getFullYear()-3),lists=plat.filter(x=>x.status==='fulfilled').map(x=>fromResults(x.value.r,x.value.t));
 const pick=fresh=>{const seen=new Set(),out=[];for(let i=0;i<20&&out.length<20;i++)for(const l of lists){const m=l.filter(m=>!fresh||String(m.releaseDate||m.year||'')>=minYear)[i];if(!m)continue;const k=keyOf(m.type,m.id);if(!seen.has(k)){seen.add(k);out.push(m)}if(out.length>=20)break}return out};
 const fresh=pick(true);
 const raw=[...plat.filter(x=>x.status==='fulfilled').map(x=>({type:x.value.t,results:x.value.r?.results})),...(np.status==='fulfilled'?[{type:'movie',results:np.value?.results}]:[])],minMovieYear=new Date().getFullYear()-1;
 const top10={movie:fromResults({results:topTen(raw,'movie',{minMovieYear})},'movie'),tv:fromResults({results:topTen(raw,'tv',{minMovieYear:new Date().getFullYear()-3})},'tv')};
 return {upcoming,platforms:fresh.length>=8?fresh:pick(false),top10};
}
// Live "Yeni çıkanlar": newest releases on Turkish platforms and in cinemas, refreshed while the home page is open.
const NEW_REFRESH=30*60e3;let newState={items:[],at:0,type:'all',source:'all',sources:[],names:{},logos:{},busy:false},newTimer=0,newTicker=0;
function newSourceName(s){return s==='cinema'?'Sinemada':newState.names[s]||'Platform'}
function newCard(item){const html=card(item),badge=badgeFor(item.age),src=newSourceName(item.sources[0])+(item.sources.length>1?' +'+(item.sources.length-1):'');
 return html.replace('<span class="card-type">',(badge?'<span class="new-badge'+(item.age===0?' today':'')+'">'+badge+'</span>':'')+'<span class="card-type">').replace('<div class="card-meta"><span>'+esc(item.year||'')+'</span>','<div class="card-meta"><span class="new-when" title="'+esc(src)+'">'+esc(relativeDay(item.releaseDate,todayISO()))+' · '+esc(src)+'</span>')}
function newRailMarkup(){const rows=filterNew(newState.items,newState);return rows.length?'<div class="rail new-rail">'+rows.map(newCard).join('')+'</div>':'<div class="empty new-empty"><h3>Bu seçimde yeni yapım yok</h3><p>Başka bir platform ya da tür seç.</p></div>'}
function newChips(){const chip=(v,label,logo)=>'<button data-new-source="'+esc(v)+'" class="new-chip'+(String(newState.source)===String(v)?' active':'')+'" aria-pressed="'+(String(newState.source)===String(v))+'">'+(logo?image(logo,'w92','new-logo'):'')+esc(label)+'</button>';
 return chip('all','Tümü')+newState.sources.map(s=>chip(s,newSourceName(s),s==='cinema'?null:newState.logos[s])).join('')}
function newSectionMarkup(){if(!newState.items.length)return newState.busy?skeletonRail():'';
 const counts={all:newState.items.length,movie:newState.items.filter(x=>x.type==='movie').length,tv:newState.items.filter(x=>x.type==='tv').length};
 return '<section class="section new-section" aria-labelledby="new-title"><div class="section-head"><h2 id="new-title">Yeni çıkanlar</h2><span class="live-pill" title="Açıkken her 30 dakikada bir yenilenir"><i aria-hidden="true"></i>Canlı · <span id="new-updated">'+esc(updatedText(newState.at,Date.now()))+'</span></span></div>'
 +'<div class="tabs new-tabs" role="group" aria-label="Tür">'+[['all','Tümü'],['movie','Filmler'],['tv','Diziler']].map(([v,l])=>'<button data-new-type="'+v+'" class="'+(newState.type===v?'active':'')+'" aria-pressed="'+(newState.type===v)+'">'+l+' <small>'+counts[v]+'</small></button>').join('')+'<button class="new-refresh" data-action="new-refresh" aria-label="Yeni çıkanları yenile" title="Yenile">↻</button></div>'
 +'<div class="new-chips" role="group" aria-label="Platform">'+newChips()+'</div><div id="new-rail">'+newRailMarkup()+'</div></section>'}
function paintNew(){const el=$('#home-new');if(el)el.innerHTML=newSectionMarkup()}
function paintNewRail(){const el=$('#new-rail');if(!el)return;el.innerHTML=newRailMarkup();el.firstElementChild?.classList.add('new-swap');for(const b of $$('[data-new-type]')){const on=b.dataset.newType===newState.type;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on))}for(const b of $$('[data-new-source]')){const on=b.dataset.newSource===String(newState.source);b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on))}}
async function loadNewReleases(force=false){if(newState.busy||!hasTMDB())return;newState.busy=true;if(!newState.items.length)paintNew();const today=todayISO(),opt={ttl:3*3600e3,force};
 try{const years=releaseYears(today);
  const [names,cinema,...plat]=await Promise.allSettled([tmdb('/watch/providers/movie',{watch_region:'TR'},{ttl:864e5}),tmdb('/movie/now_playing',{region:'TR'},opt),...HOME_PROVIDERS.flatMap(p=>['movie','tv'].flatMap(t=>years.map(y=>tmdb('/discover/'+t,{watch_region:'TR',with_watch_providers:p,sort_by:t==='movie'?'primary_release_date.desc':'first_air_date.desc',[t==='movie'?'primary_release_year':'first_air_date_year']:y},opt).then(r=>({p,t,r})))))]);
  if(names.status==='fulfilled')for(const x of names.value.results||[])if(HOME_PROVIDERS.includes(x.provider_id)){newState.names[x.provider_id]=x.provider_name;newState.logos[x.provider_id]=x.logo_path}
  const lists=[...(cinema.status==='fulfilled'?[{source:'cinema',items:fromResults(cinema.value,'movie')}]:[]),...plat.filter(x=>x.status==='fulfilled').map(x=>({source:x.value.p,items:fromResults(x.value.r,x.value.t)}))];
  if(!lists.length)throw Error('unavailable');
  const before=new Set(newState.items.map(x=>x.type+':'+x.id)),items=mergeNew(lists,today,{days:90,limit:60});
  const added=newState.at?items.filter(x=>!before.has(x.type+':'+x.id)).length:0;
  newState.items=items;newState.at=Date.now();newState.sources=activeSources(items,['cinema',...HOME_PROVIDERS]).filter(x=>x==='cinema'||newState.names[x]);if(!newState.sources.map(String).includes(String(newState.source)))newState.source='all';
  if(tab==='home'){if($('#new-rail')&&newState.items.length){$('.new-chips').innerHTML=newChips();$('#new-updated').textContent=updatedText(newState.at,Date.now());paintNewRail()}else paintNew();if(added)toast(added+' yeni yapım eklendi')}
 }catch{if(tab==='home'&&!newState.items.length&&$('#home-new'))$('#home-new').innerHTML=''}finally{newState.busy=false}}
function startNewLive(){clearInterval(newTimer);clearInterval(newTicker);
 newTicker=setInterval(()=>{const el=$('#new-updated');if(el)el.textContent=updatedText(newState.at,Date.now())},60e3);
 newTimer=setInterval(()=>{if(tab==='home'&&!document.hidden&&Date.now()-newState.at>=NEW_REFRESH)loadNewReleases(true)},60e3)}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&tab==='home'&&newState.at&&Date.now()-newState.at>=NEW_REFRESH)loadNewReleases(true)});
const HOME_TYPES=[['all','Tümü'],['movie','Filmler'],['tv','Diziler']];
function homeSwitch(){return '<div class="home-switch" role="group" aria-label="Gösterilecek tür">'+HOME_TYPES.map(([v,l])=>'<button data-home-type="'+v+'" class="'+(homeType===v?'active':'')+'" aria-pressed="'+(homeType===v)+'">'+l+'</button>').join('')+'</div>'}
function top10Rail(title,items){return items.length?'<section class="section top10"><div class="section-head"><h2>'+esc(title)+'</h2><small class="muted">Türk platformları ve sinemalar</small></div><div class="rail top10-rail">'+items.map((x,i)=>'<div class="top10-item"><span class="top10-num" aria-hidden="true">'+(i+1)+'</span>'+card(x)+'</div>').join('')+'</div></section>':''}
function top10Markup(t){return (homeType!=='tv'?top10Rail('Türkiye’de Top 10 · Filmler',t.movie):'')+(homeType!=='movie'?top10Rail('Türkiye’de Top 10 · Diziler',t.tv):'')}
async function renderHome(main,token){const hasKey=hasTMDB();newState.type=homeType;main.innerHTML='<div id="poster-wall" aria-hidden="true"></div>'+'<div class="home-top">'+homeSwitch()+'<button class="btn primary" data-action="pick">✦ <span class="pick-long">Bu akşam ne izlesem?</span><span class="pick-short">Ne izlesem?</span></button></div>'+'<div id="home-hero">'+(hasKey?loader():hero(null))+'</div><div id="home-continue">'+(homeType==='movie'?'':continuation())+'</div><div id="home-episodes">'+homeUpcoming()+'</div><div id="home-friends"></div>'+(hasKey?'<div id="home-new">'+newSectionMarkup()+'</div><div id="home-top10">'+skeletonRail()+'</div>':'')+'<div id="home-local">'+localHome()+'</div><div id="home-remote">'+(hasKey?skeletonRail()+skeletonRail():'<section class="section">'+empty('Kütüphanen her zaman yanında','Kaydettiğin listelere bağlantı olmasa da erişebilirsin.','<button class="btn" data-nav="library">Listelerim</button>')+'</section>')+'</div>';
 if(!hasKey)return;loadNewReleases(newState.at&&Date.now()-newState.at>=NEW_REFRESH);startNewLive();try{
 const trending=await tmdb('/trending/all/week');if(token!==renderToken)return;const all=fromResults(trending);let items=byType(all,homeType);if(homeType!=='all'&&items.filter(x=>x.backdrop).length<10){try{const extra=fromResults(await tmdb(homeType==='tv'?'/tv/on_the_air':'/movie/now_playing',homeType==='movie'?{region:'TR'}:{}),homeType);const seen=new Set(items.map(x=>x.id));items=[...items,...extra.filter(x=>!seen.has(x.id))]}catch{}if(token!==renderToken)return}homeFeatured=items.filter(x=>x.backdrop).slice(0,10);posterWall(all);if(!homeFeatured.length)homeFeatured=items.slice(0,10);if(homeFeatured.length)showHero(0);else $('#home-hero').innerHTML=empty('Bu hafta popüler içerik bulunamadı');$('#home-remote').innerHTML='<div id="home-recommendations"></div><div id="home-missed"></div>'+rail('Bu hafta popüler',items)+'<div id="home-extra"></div>';
 const favorites=snapshot().filter(e=>e.rating>=7||e.status==='watched'||e.status==='watching').sort((a,b)=>(b.rating||0)-(a.rating||0)||b.at-a.at).slice(0,3);
 const results=await Promise.allSettled([tmdb('/movie/now_playing',{region:'TR'}),tmdb('/tv/on_the_air'),...favorites.map(favorite=>tmdb('/'+favorite.type+'/'+favorite.id+'/recommendations'))]);
 const extraHome=homeExtras();loadMissed(token);loadHomeFriends(token);
 if(token!==renderToken)return;const movie=results[0].status==='fulfilled'?fromResults(results[0].value,'movie'):[],tv=results[1].status==='fulfilled'?fromResults(results[1].value,'tv'):[],rec=byType(rankedPersonal(results.slice(2).flatMap((r,i)=>r.status==='fulfilled'?fromResults(r.value,favorites[i].type):[]),lib),homeType);
 $('#home-recommendations').innerHTML=rail('Sana özel',rec.slice(0,20));$('#home-extra').innerHTML=(homeType!=='tv'?rail('Sinemalarda',movie):'')+'<div id="home-upcoming"></div><div id="home-platforms"></div>'+(homeType!=='movie'?rail('Yayındaki diziler',tv):'');extraHome.then(x=>{if(token!==renderToken)return;if($('#home-top10'))$('#home-top10').innerHTML=top10Markup(x.top10);if($('#home-upcoming'))$('#home-upcoming').innerHTML=x.upcoming.length&&homeType!=='tv'?rail('Yakında vizyonda',x.upcoming):'';const pl=byType(x.platforms,homeType);if($('#home-platforms'))$('#home-platforms').innerHTML=pl.length?rail('Platformlarda popüler',pl):''}).catch(()=>{if(token===renderToken&&$('#home-top10'))$('#home-top10').innerHTML=''})
 }catch(e){if(token===renderToken){$('#home-hero').innerHTML=errorBox(msgFor(e));$('#home-remote').innerHTML='';if($('#home-top10'))$('#home-top10').innerHTML=''}}
 // Refresh tracked metadata in the background at most once per six hours.
 refreshTracked({force:false,max:24}).then(()=>{if(token===renderToken)renderLocalHomeBits()}).catch(()=>{})
}
function filterOptions(list,selected){return list.map(([v,l])=>'<option value="'+esc(v)+'" '+(String(v)===String(selected)?'selected':'')+'>'+esc(l)+'</option>').join('')}
// Discover filters as chips that apply instantly (no "Filtrele" button).
let discoverMeta={movie:null,tv:null};
const DSORT=()=>[['popularity.desc','Popüler'],['vote_average.desc','En yüksek puan'],[discover.type==='movie'?'primary_release_date.desc':'first_air_date.desc','En yeni']];
const dchip=(field,v,label,extra='')=>'<button class="dchip'+(String(discover[field]||'')===String(v)?' active':'')+'" data-df="'+field+'" data-dv="'+esc(v)+'"'+extra+'>'+label+'</button>';
function discoverActiveCount(){const d=discover;return [d.genre,d.provider,d.min,d.year,d.type==='movie'?d.maxRuntime:''].filter(Boolean).length}
function discoverFilters(){const y=new Date().getFullYear(),meta=discoverMeta[discover.type];
 return '<div class="dpanel"><div class="drow drow-top"><div class="dseg" role="group" aria-label="Sıralama">'+DSORT().map(([v,l])=>dchip('sort',v,l)).join('')+'</div><button class="link dclear" data-action="discover-reset"'+(discoverActiveCount()?'':' hidden')+'>Filtreleri temizle ('+discoverActiveCount()+')</button></div>'
 +'<div class="drow"><span class="dlabel">Tür</span><div class="dchips" id="dchips-genre">'+discoverGenreChips(meta)+'</div></div>'
 +'<div class="drow"><span class="dlabel">Platform</span><div class="dchips" id="dchips-provider">'+discoverProviderChips(meta)+'</div></div>'
 +'<div class="drow"><span class="dlabel">Puan</span><div class="dchips">'+[['','Hepsi'],['6','6+'],['7','7+'],['8','8+']].map(([v,l])=>dchip('min',v,l)).join('')+'</div></div>'
 +'<div class="drow"><span class="dlabel">Yıl</span><div class="dchips">'+dchip('year','','Tümü')+dchip('year',String(y),String(y))+dchip('year',String(y-1),String(y-1))+'<label class="dchip dselect'+(discover.year&&+discover.year<y-1?' active':'')+'"><select id="dyear" aria-label="Daha eski yıl"><option value="">Daha eski…</option>'+Array.from({length:60},(_,i)=>y-2-i).map(v=>'<option value="'+v+'"'+(String(v)===String(discover.year)?' selected':'')+'>'+v+'</option>').join('')+'</select></label></div></div>'
 +(discover.type==='movie'?'<div class="drow"><span class="dlabel">Süre</span><div class="dchips">'+[['','Hepsi'],['90','≤ 90 dk'],['120','≤ 2 sa'],['150','≤ 2,5 sa']].map(([v,l])=>dchip('maxRuntime',v,l)).join('')+'</div></div>':'')+'</div>'}
// Keep the selected chip visible in horizontally scrolling rows (mobile).
function revealActiveChips(){for(const row of $$('.dchips')){const a=row.querySelector('.dchip.active');if(!a||row.scrollWidth<=row.clientWidth)continue;const l=a.offsetLeft-row.offsetLeft;if(l<row.scrollLeft||l+a.offsetWidth>row.scrollLeft+row.clientWidth)row.scrollLeft=Math.max(0,l-row.clientWidth/2+a.offsetWidth/2)}}
function discoverGenreChips(meta){if(!meta)return '<span class="dchip skeleton-chip"></span>'.repeat(6);return dchip('genre','','Hepsi')+meta.genres.map(g=>dchip('genre',g.id,esc(g.name))).join('')}
function discoverProviderChips(meta){if(!meta)return '<span class="dchip skeleton-chip"></span>'.repeat(5);const order=HOME_PROVIDERS;const list=meta.providers.filter(p=>order.includes(p.provider_id)).sort((a,b)=>order.indexOf(a.provider_id)-order.indexOf(b.provider_id));return dchip('provider','','Hepsi')+list.map(p=>dchip('provider',p.provider_id,(imgPath(p.logo_path,'w92')?'<img src="'+imgPath(p.logo_path,'w92')+'" alt="" loading="lazy">':'')+esc(p.provider_name))).join('')}
function applyDiscoverChip(field,v){if(['genre','provider','min','year','maxRuntime'].includes(field)&&String(discover[field]||'')===String(v)&&v!=='')v='';discover[field]=v;discover.page=1;
 for(const el of $$('[data-df="'+field+'"]'))el.classList.toggle('active',String(el.dataset.dv)===String(v));
 if(field==='year'){const sel=$('#dyear');if(sel){const y=new Date().getFullYear();sel.closest('.dselect')?.classList.toggle('active',!!v&&+v<y-1);if(!(+v<y-1))sel.value=''}}
 const c=$('.dclear');if(c){const n=discoverActiveCount();c.hidden=!n;c.textContent='Filtreleri temizle ('+n+')'}
 fetchDiscovery(renderToken,false)}
async function renderDiscover(main,token){const q=searchQuery;main.innerHTML=heading(q?'Arama sonuçları':'Keşfet',q?'“'+q+'”':'Film ve dizileri tür, platform ve puana göre keşfet.')+(q?'<div class="tabs search-tabs">'+[['all','Tümü'],['movie','Filmler'],['tv','Diziler'],['person','Oyuncular']].map(([v,l])=>'<button data-search-filter="'+v+'" class="'+(v===searchFilter?'active':'')+'">'+l+'</button>').join('')+'<button data-action="search-clear">Keşfet</button></div>':'<div class="tabs"><button data-discover-type="movie" class="'+(discover.type==='movie'?'active':'')+'">Filmler</button><button data-discover-type="tv" class="'+(discover.type==='tv'?'active':'')+'">Diziler</button></div>'+discoverFilters())+'<div id="discover-output">'+loader()+'</div>';
 if(!hasTMDB()){$('#discover-output').innerHTML=empty(PUBLIC_API_URL?'Veri servisine ulaşılamıyor':'TMDB anahtarı gerekli',PUBLIC_API_URL?'Bağlantıyı tekrar dene.':'Arama ve keşfet için anahtarını ayarla.',setupButton);return}
 if(q){await searchMedia(q,token);return}
 const currentType=discover.type;Promise.allSettled([tmdb('/genre/'+currentType+'/list',{}, {ttl:864e5}),tmdb('/watch/providers/'+currentType,{watch_region:'TR'},{ttl:864e5})]).then(results=>{
  const genres=results[0].status==='fulfilled'?(results[0].value.genres||[]):[],providers=results[1].status==='fulfilled'?(results[1].value.results||[]):[];discoverMeta[currentType]={genres,providers};
  if(token!==renderToken||discover.type!==currentType)return;const g=$('#dchips-genre'),p=$('#dchips-provider');if(g)g.innerHTML=discoverGenreChips(discoverMeta[currentType]);if(p)p.innerHTML=discoverProviderChips(discoverMeta[currentType]);requestAnimationFrame(revealActiveChips);const sel=$('#dyear');if(sel)sel.onchange=()=>applyDiscoverChip('year',sel.value)
 });await fetchDiscovery(token,false)
}
function discoveryParams(){const d=discover,p={sort_by:d.sort,include_adult:'false',page:d.page};if(d.genre)p.with_genres=d.genre;if(d.provider){p.watch_region='TR';p.with_watch_providers=d.provider}if(d.min){p['vote_average.gte']=d.min;p['vote_count.gte']=30}else if(d.sort==='vote_average.desc')p['vote_count.gte']=100;if(d.year)p[d.type==='movie'?'primary_release_year':'first_air_date_year']=d.year;if(d.type==='movie'&&d.maxRuntime)p['with_runtime.lte']=d.maxRuntime;return p}
function readFilters(){discover.genre=$('#flt-genre')?.value||'';discover.provider=$('#flt-provider')?.value||'';discover.min=$('#flt-min')?.value||'';discover.year=$('#flt-year')?.value||'';discover.sort=$('#flt-sort')?.value||'popularity.desc';discover.maxRuntime=$('#flt-runtime')?.value||'';discover.page=1}
async function fetchDiscovery(token,append){const output=$('#discover-output');if(!output)return;if(!append)output.innerHTML=loader();const signature=JSON.stringify({...discover,page:1});
 try{const r=await tmdb('/discover/'+discover.type,discoveryParams());if(token!==renderToken||signature!==JSON.stringify({...discover,page:1}))return;const items=fromResults(r,discover.type);discoverResults=append&&discoverSignature===signature?[...discoverResults,...items.filter(x=>!discoverResults.some(y=>y.id===x.id))]:items;discoverSignature=signature;discoverPages=Math.min(r.total_pages||1,500);output.innerHTML=discoverResults.length?grid(discoverResults)+(discover.page<discoverPages?'<div class="more"><button class="btn" data-action="discover-more">Daha fazla</button></div>':''):empty('Sonuç bulunamadı','Filtreleri değiştirerek tekrar dene.')
 }catch(e){if(token===renderToken)output.innerHTML=errorBox(msgFor(e))}
}
function paintSearch(session,q,output,working=false){
 const query=splitSearch(q), ranked=rankSearchRows(q,session.rows);
 const filtered=ranked.filter(r=>(searchFilter==='all'||r.media_type===searchFilter)&&(!query.year||r.media_type==='person'||String(r.release_date||r.first_air_date||'').startsWith(query.year)));
 const results=fromResults({results:filtered}),people=filtered.filter(x=>x.media_type==='person'&&validId(x.id));
 if(!results.length&&!people.length&&!working&&!session.success&&session.failed){output.innerHTML=errorBox(msgFor(session.error));return}
 const correction=ranked.find(r=>r.media_type!=='person'&&r.searchAliases?.some(t=>titleScore(query.title,t)===480)&&(+r.vote_count>=100||+r.popularity>=10));
 const correctionTitle=correction?.original_title||correction?.original_name||correction?.title||correction?.name;
 const star=!results.some(r=>titleScore(query.title,r.title||'')>=880||titleScore(query.title,r.originalTitle||'')>=880)&&people.find(x=>titleScore(query.title,x.name||'')>=880&&(+x.popularity||0)>=3),starBlock=star?'<section class="section person-hit"><div class="section-head"><h2>Oyuncu</h2><button class="link" data-person="'+(+star.id)+'">Tüm filmleri ›</button></div><div class="person-hit-row">'+personCard(star)+'<div class="person-hit-known"><small class="muted">En bilinen işleri</small>'+grid(fromResults({results:(star.known_for||[]).filter(x=>!x.adult)}).slice(0,6))+'</div></div></section>':'';
 output.innerHTML=starBlock+(correctionTitle&&titleScore(query.title,correctionTitle)===480?'<div class="notice correction">Bunu mu demek istedin? <button class="link" data-suggest-query="'+esc(correctionTitle)+'">'+esc(correctionTitle)+'</button></div>':'')+(results.length?'<section><div class="section-head"><h2>Film ve diziler</h2><small class="muted">'+results.length+' sonuç</small></div>'+grid(results)+'</section>':'')+(people.filter(x=>x!==star).length?'<section class="section"><div class="section-head"><h2>Oyuncular</h2></div><div class="rail cast-rail">'+people.filter(x=>x!==star).slice(0,40).map(personCard).join('')+'</div></section>':'')+(!results.length&&!people.length&&!working?empty('Sonuç bulunamadı','Farklı bir yazım, yıl veya tür seçebilirsin.'):'')+(working?'<p class="notice" role="status">Diğer kaynaklar da kontrol ediliyor…</p>':session.partial?'<p class="notice">Bazı arama kaynakları yanıt vermedi; mevcut sonuçlar gösteriliyor.</p>':'')+(!working&&searchHasMore(session)?'<div class="more"><button class="btn" data-action="search-more">Daha fazla sonuç</button></div>':'');
}
async function searchMedia(q,token,append=false){
 const output=$('#discover-output');if(!output)return;
 if(q.length<2){output.innerHTML=empty('Aramak için en az iki karakter yaz.');return}
 if(!append||searchSession?.query!==q)searchSession=createSearchSession(q);
 const session=searchSession,active=()=>token===renderToken&&searchQuery===q&&searchSession===session;
 if(!append)output.innerHTML=loader();
 await runSearchPage(session,tmdb,{active,onProgress:()=>{if(active())paintSearch(session,q,output,true)}});
 if(active())paintSearch(session,q,output);
}
function libraryListRow(item){const k=keyOf(item.type,item.id),p=item.type==='tv'?progress(item):null;return '<article class="library-row"><button class="library-row-cover" data-open="'+k+'" aria-label="'+esc(mainTitle(item))+' detayları">'+(image(item.poster,'w185')||'<span class="poster-fallback">'+esc(mainTitle(item))+'</span>')+'</button><button class="library-row-copy" data-open="'+k+'"><strong>'+esc(mainTitle(item))+'</strong><span>'+esc([item.year,item.type==='tv'?'Dizi':'Film',item.vote?'★ '+Number(item.vote).toFixed(1):''].filter(Boolean).join(' · '))+'</span><span class="watch-tag">'+esc(stateText(item.status))+'</span>'+(p?.known&&p.total?'<span class="progress"><span style="width:'+p.percent+'%"></span></span>':'')+'</button>'+(item.rating?'<span class="list-personal-score" title="Kişisel puan">'+item.rating+'/10</span>':'')+'<button class="btn ghost small" data-open="'+k+'" aria-label="'+esc(mainTitle(item))+' detayları">›</button></article>'}
const LIB_CHUNK=36;let libObserver=null;
function libraryView(limit){return libraryPage(snapshot(),{status:libFilter,type:libType,query:libQuery,rating:libRating,year:libYear,sort:libSort,limit})}
function libraryRowsMarkup(rows){return libLayout==='list'?'<div class="library-rows">'+rows.map(libraryListRow).join('')+'</div>':grid(rows)}
// Infinite scroll: render the first chunk, then append the next one when the sentinel nears the viewport.
function renderLibraryResults(){const el=$('#library-output');if(!el)return;libObserver?.disconnect();libObserver=null;libPage=Math.max(1,libPage);const p=libraryView(libPage*LIB_CHUNK);remember(p.rows);
 const filtered=libType!=='all'||libQuery||libRating||libYear||libSort!=='recent';const clr=$('.lib-clear');if(clr)clr.hidden=!filtered;
 el.innerHTML=p.count?(filtered&&(libType!=='all'||libQuery||libRating||libYear)?'<p class="library-count muted">'+p.count+' sonuç</p>':'')+'<div id="library-list">'+libraryRowsMarkup(p.rows)+'</div><div id="library-more" class="library-more" aria-live="polite">'+(p.more?'Daha fazla yükleniyor…':'')+'</div>':empty(snapshot().length?'Filtrelere uyan yapım yok':'Listen boş',snapshot().length?'Aramayı veya filtreleri değiştir.':'Keşfet bölümünden film veya dizi ekleyebilirsin.',snapshot().length?'<button class="btn" data-action="library-reset">Filtreleri temizle</button>':'<button class="btn primary" data-nav="discover">Keşfet</button>');
 if(p.more)watchLibraryMore()}
function loadMoreLibrary(){const list=$('#library-list'),more=$('#library-more');if(!list||!more)return;const shown=libPage*LIB_CHUNK,p=libraryView(shown+LIB_CHUNK),next=p.rows.slice(shown);if(!next.length){more.textContent='';libObserver?.disconnect();return}
 libPage++;remember(next);const tmp=document.createElement('div');tmp.innerHTML=libraryRowsMarkup(next);const target=list.firstElementChild,fresh=tmp.firstElementChild;if(target&&fresh)target.append(...fresh.children);else list.insertAdjacentHTML('beforeend',tmp.innerHTML);
 if(!p.more){more.textContent='';libObserver?.disconnect();libObserver=null}}
function watchLibraryMore(){const more=$('#library-more');if(!more)return;if(!('IntersectionObserver' in window)){more.innerHTML='<button class="btn" data-action="library-more">Daha fazla göster</button>';return}
 libObserver=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting))loadMoreLibrary()},{rootMargin:'800px 0px'});libObserver.observe(more)}
function renderLibrary(main){const entries=snapshot(),years=[...new Set(entries.map(e=>e.year).filter(Boolean))].sort((a,b)=>String(b).localeCompare(String(a)));
 const counts={all:entries.length};for(const e of entries)counts[e.status]=(counts[e.status]||0)+1;
 const sel=(id,label,opts,val)=>'<label class="lib-pill'+(val&&val!=='recent'?' on':'')+'"><span>'+label+'</span><select id="'+id+'" aria-label="'+label+'">'+filterOptions(opts,val)+'</select></label>';
 main.innerHTML=heading('Listelerim','','<button class="btn" data-nav="match">♥ Birlikte seç</button>')+'<div class="lib-status" role="tablist">'+[['all','Hepsi'],['watchlist','İzleyeceğim'],['watching','İzliyorum'],['watched','İzledim']].map(([v,n])=>'<button role="tab" data-lib-filter="'+v+'" class="'+(v===libFilter?'active':'')+'" aria-selected="'+(v===libFilter)+'"><span>'+n+'</span><b>'+(counts[v]||0)+'</b></button>').join('')+'</div>'
 +'<div class="lib-bar"><label class="lib-search"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="lib-query" type="search" placeholder="Listemde ara" aria-label="Listemde ara" value="'+esc(libQuery)+'"></label>'
 +'<div class="dseg lib-type">'+[['all','Hepsi'],['movie','Film'],['tv','Dizi']].map(([v,l])=>'<button class="dchip'+(v===libType?' active':'')+'" data-lib-type="'+v+'">'+l+'</button>').join('')+'</div>'
 +sel('lib-sort','Sırala',[['recent','Son eklenen'],['rating','Puanım'],['title','A–Z'],['year','Yıl']],libSort)+sel('lib-rating','Puan',[['','Hepsi'],['6','6+'],['7','7+'],['8','8+'],['9','9+']],libRating)+sel('lib-year','Yıl',[['','Hepsi'],...years.map(y=>[y,y])],libYear)
 +'<button class="link lib-clear" data-action="library-reset" hidden>Temizle</button><div class="lib-view" role="group" aria-label="Görünüm"><button data-lib-layout="poster" aria-label="Afiş görünümü" title="Afiş" class="'+(libLayout==='poster'?'active':'')+'"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/></svg></button><button data-lib-layout="list" aria-label="Liste görünümü" title="Liste" class="'+(libLayout==='list'?'active':'')+'"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button></div></div><div id="library-output"></div>';
 $('#lib-sort').onchange=e=>{libSort=e.target.value;e.target.closest('.lib-pill').classList.toggle('on',libSort!=='recent');libPage=1;renderLibraryResults()};$('#lib-rating').onchange=e=>{libRating=e.target.value;e.target.closest('.lib-pill').classList.toggle('on',!!libRating);libPage=1;renderLibraryResults()};$('#lib-year').onchange=e=>{libYear=e.target.value;e.target.closest('.lib-pill').classList.toggle('on',!!libYear);libPage=1;renderLibraryResults()};$('#lib-query').oninput=e=>{libQuery=e.target.value;libPage=1;renderLibraryResults()};renderLibraryResults();
}
const tvRank=e=>/ended|canceled/i.test(e.showStatus||'')?2:e.status==='watching'?0:1;
async function refreshTracked({force=false,max=1000}={}){if(calendarRefresh||!hasTMDB())return{updated:0,failed:0};calendarRefresh=true;let updated=0,failed=0;const owner=activeCloudUID;const show=snapshot().filter(e=>e.type==='tv'&&(force||!e.metadataAt||Date.now()-e.metadataAt>6*3600e3)).sort((a,b)=>tvRank(a)-tvRank(b)||(a.metadataAt||0)-(b.metadataAt||0)).slice(0,max);try{for(let i=0;i<show.length;i+=4){await Promise.all(show.slice(i,i+4).map(async entry=>{try{const k=keyOf(entry.type,entry.id),d=await tmdb('/tv/'+entry.id,{}, {force,requireFresh:true,ttl:6*3600e3});if(owner===activeCloudUID&&lib[k]){enrich(lib[k],d);updated++}}catch{failed++}}));if(updated&&owner===activeCloudUID)save()}return{updated,failed}}finally{calendarRefresh=false}}
// Calendar: week strip + grouped day rows (Bu hafta / Gelecek hafta / Daha sonra).
const calDays=d=>Math.round((Date.parse(d+'T12:00:00Z')-Date.parse(todayISO()+'T12:00:00Z'))/864e5);
const calFmt=(d,o)=>new Intl.DateTimeFormat('tr-TR',{...o,timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
const calRel=n=>n===0?'Bugün':n===1?'Yarın':n+' gün sonra';
const isoPlus=n=>{const t=new Date(todayISO()+'T12:00:00Z');t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10)};
// Finale info: TMDB marks episodes as finale / mid_season; show status tells ended vs returning.
const endedShow=st=>/ended|canceled/i.test(st||'');
const epBadgeText=(t,st)=>t==='finale'?(endedShow(st)?'Dizi finali':'Sezon finali'):t==='mid_season'?'Sezon arası':'';
const epBadge=(t,st)=>{const x=epBadgeText(t,st);return x?'<span class="fin-badge'+(x==='Dizi finali'?' end':'')+'">'+x+'</span>':''};
// Next season after the last aired one: date if announced, otherwise "tarih açıklanmadı".
function upcomingSeason(d){const l=d?.last_episode_to_air,ls=l?.season_number||0,t=todayISO();const s=(d?.seasons||[]).filter(x=>x.season_number>ls&&x.season_number>0).sort((a,b)=>a.season_number-b.season_number)[0];if(!s)return null;const date=validDate(s.air_date)?s.air_date:null;return{season:s.season_number,date:date&&date>=t?date:null,past:date&&date<t}}
const fmtLong=d=>new Intl.DateTimeFormat('tr-TR',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
const daysTo=d=>Math.round((Date.parse(d+'T12:00:00Z')-Date.parse(todayISO()+'T12:00:00Z'))/864e5);
const seasonWhen=u=>u.date?'**Sezon '+u.season+': '+fmtLong(u.date)+'**'+(daysTo(u.date)>0?' ('+daysTo(u.date)+' gün sonra)':' (bugün)'):'**Sezon '+u.season+' onaylandı**, çıkış tarihi henüz açıklanmadı';
// Movies: upcoming release date, or "just released".
function movieStatus(d){if(!d)return '';const r=validDate(d.release_date)?d.release_date:null,st=d.status||'';let cls='wait',txt;
 if(r&&daysTo(r)>0)txt='Çıkış: **'+fmtLong(r)+'** ('+daysTo(r)+' gün sonra)';
 else if(!r&&/production|planned|rumored/i.test(st))txt='Yapım aşamasında · çıkış tarihi açıklanmadı';
 else if(r&&daysTo(r)>=-30){cls='go';txt='Yeni çıktı · '+fmtLong(r)}
 else return '';
 return '<p class="air-status '+cls+'"><i></i><span>'+esc(txt).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>')+'</span></p>'}
function airStatus(d){if(!d)return '';const st=d.status||'',n=d.next_episode_to_air,l=d.last_episode_to_air,se=ep=>'S'+ep.season_number+' B'+ep.episode_number;
 let cls='go',txt;
 if(n&&validDate(n.air_date)){const cnt=(d.seasons||[]).find(x=>x.season_number===n.season_number)?.episode_count||0,left=cnt>n.episode_number?cnt-n.episode_number:0;
  txt='Sonraki: '+se(n)+', '+fmtDate(n.air_date)+(n.episode_type==='finale'?(endedShow(st)?' · **Dizi finali**, dizi bitiyor':' · **Sezon finali**'+(/returning/i.test(st)?', dizi devam edecek':'')):n.episode_type==='mid_season'?' · **Sezon arası finali**, ara verilecek':left?' · bu sezon '+left+' bölüm daha var':'')}
 else if(/canceled/i.test(st)){cls='end';txt='İptal edildi'+(l?' · son bölüm '+se(l):'')}
 else if(/ended/i.test(st)){cls='end';txt='Dizi bitti'+(l?' · son bölüm '+se(l)+' (final)':'')}
 else if(/planned|production/i.test(st)){txt='Yapım aşamasında · tarih açıklanmadı'}
 else if(upcomingSeason(d)&&!/ended|canceled/i.test(st)){cls='wait';txt=(l?'Sezon '+l.season_number+' bitti · ':'')+seasonWhen(upcomingSeason(d))}
 else if(l?.episode_type==='finale'){cls='wait';txt='Sezon '+l.season_number+' bitti · yeni sezon bekleniyor'}
 else if(l?.episode_type==='mid_season'){cls='wait';txt='Sezon arasında · devamı gelecek, tarih açıklanmadı'}
 else if(/returning/i.test(st)){cls='wait';txt='Devam ediyor · yeni bölüm tarihi açıklanmadı'}
 else return '';
 return '<p class="air-status '+cls+'"><i></i><span>'+esc(txt).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>')+'</span></p>'}
const calRealName=e=>e.name&&!e.premiere&&!/^(episode|bölüm)\s*\d+$|^\d+\.\s*bölüm$/i.test(e.name.trim());
function calEventRow(e){const k=calKey(e);const real=calRealName(e);
 return '<div class="cal-ev"><button class="cal-ev-main" data-open="'+k+'">'+(image(e.poster,'w185','cal-ev-poster')||'<div class="cal-ev-poster"></div>')+'<span class="cal-ev-copy"><b>'+esc(mainTitle(lib[k]||e))+'</b><small><span class="cal-ep">S'+e.season+' · B'+e.number+'</span>'+(e.premiere||e.number===1?'<span class="cal-badge">Yeni sezon</span>':'')+epBadge(e.epType,e.showStatus)+(real?'<span class="cal-ep-name">'+esc(e.name)+'</span>':'')+'</small></span></button><button class="cal-ics cal-x" data-cal-hide="'+k+'" aria-label="'+esc(mainTitle(e))+' takvimden gizle" title="Takvimden gizle">×</button><button class="cal-ics" data-ics="'+k+'" aria-label="'+esc(mainTitle(e))+' bölümünü takvime ekle" title="Takvime ekle"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17M12 13.2v4.6M9.7 15.5h4.6"/></svg></button></div>'}
const calTag=e=>epBadge(e.epType,e.showStatus)||(e.premiere||e.number===1?'<em>Yeni sezon</em>':e.seasonCount>e.number?'<i>'+(e.seasonCount-e.number)+' bölüm daha</i>':'');
function calBoardItem(e){const k=calKey(e);return '<div class="cb-wrap"><button class="cb-hide" data-cal-hide="'+k+'" aria-label="'+esc(mainTitle(e))+' takvimden gizle" title="Takvimden gizle">×</button><button class="cb-item" data-open="'+k+'">'+(image(e.poster,'w185','cb-poster')||'<span class="cb-poster"></span>')+'<span class="cb-copy"><b>'+esc(mainTitle(lib[k]||e))+'</b><small>'+(e.movie?'Film':'S'+e.season+' · B'+e.number)+'</small>'+(e.movie?'<em>Vizyon</em>':calTag(e))+'</span></button></div>'}
const calHidden=()=>new Set(prefs.calHidden||[]);
const calKey=e=>(e.movie?'movie:':'tv:')+e.id;
function dateList(){const hid=calHidden(),events=calendarEvents(lib).filter(e=>!hid.has(calKey(e))&&!(!e.movie&&hid.has(e.id)));if(!events.length)return empty('Yaklaşan bölüm yok','Listendeki dizilerin yeni bölüm tarihleri burada görünür.')+(hid.size?'<p class="cal-note"><button class="link" data-action="cal-unhide">Gizlediğin '+hid.size+' diziyi tekrar göster</button></p>':'');
 const groups=new Map();for(const e of events){if(!groups.has(e.date))groups.set(e.date,[]);groups.get(e.date).push(e)}
 const week=Array.from({length:7},(_,i)=>isoPlus(i)),wk=events.filter(e=>calDays(e.date)<7),inWeek=wk.length;
 const board='<div class="cal-board-head"><h2>Bu hafta</h2><span>'+(inWeek?[wk.filter(e=>!e.movie).length?wk.filter(e=>!e.movie).length+' bölüm':'',wk.filter(e=>e.movie).length?wk.filter(e=>e.movie).length+' film':''].filter(Boolean).join(' · '):'Bu hafta çıkış yok')+'</span></div><div class="cal-board">'+week.map((d,i)=>{const es=groups.get(d)||[];return '<section class="cb-day'+(i===0?' today':'')+(es.length?'':' cb-off')+'"><header><span>'+(i===0?'Bugün':i===1?'Yarın':calFmt(d,{weekday:'long'}))+'</span><b>'+calFmt(d,{day:'numeric',month:'short'})+'</b></header><div class="cb-items">'+(es.length?es.map(calBoardItem).join(''):'<p class="cb-none">—</p>')+'</div></section>'}).join('')+'</div>';
 const later=[...groups].filter(([d])=>calDays(d)>=7);let last='',out='';
 for(const [d,es] of later){const bk=calDays(d)<14?'Gelecek hafta':'Daha sonra';if(bk!==last){out+=(last?'</div>':'')+'<h2 class="cal-bucket">'+bk+'</h2><div class="cal-list">';last=bk}const n=calDays(d);
  out+='<section class="cal-day"><div class="cal-date"><b>'+calFmt(d,{day:'numeric'})+'</b><span>'+calFmt(d,{month:'short'})+' · '+calFmt(d,{weekday:'short'})+'</span><em>'+calRel(n)+'</em></div><div class="cal-evs">'+es.map(calEventRow).join('')+'</div></section>'}
 return board+out+(last?'</div>':'')}
async function renderCalendar(main,token){main.innerHTML=heading('Takvim','Listendeki dizilerin yeni bölümleri ve çıkacak filmler.', '<button class="btn" data-action="calendar-refresh">↻ Güncelle</button>')+'<div id="calendar-state"></div><div id="calendar-events">'+dateList()+'</div><p class="cal-note">Tarihler TMDB’den gelir, değişebilir. Takvim simgesiyle bölümü telefonunun takvimine ekleyebilirsin.</p>';if(!hasTMDB()){$('#calendar-state').innerHTML='<p class="notice">Veri servisine şu anda ulaşılamıyor. Kayıtlı tarihleri göstermeye devam ediyoruz.</p>';return}if(calendarRefresh){$('#calendar-state').innerHTML='<p class="notice">Takip edilen diziler güncelleniyor. Biraz sonra Güncelle düğmesini kullanabilirsin.</p>';return}const n=snapshot().filter(e=>e.type==='tv'&&(!e.metadataAt||Date.now()-e.metadataAt>6*3600e3)).length;if(!n)return;$('#calendar-state').innerHTML=loader();const r=await refreshTracked();if(token===renderToken){$('#calendar-state').innerHTML=r.failed?'<p class="notice">Bazı diziler güncellenemedi; önceki kayıtlar korundu.</p>':'';$('#calendar-events').innerHTML=dateList()}}
function renderStats(main){const s=libraryStats(lib),hrs=Math.floor(s.minutes/60),days=Math.floor(hrs/24),largest=Math.max(1,...s.months.map(m=>m.count)),gmax=Math.max(1,...s.genres.map(x=>x[1])),total=s.months.reduce((n,m)=>n+m.count,0);
 const metric=(n,l,sub='',c='')=>'<div class="st-metric '+c+'"><strong>'+esc(n)+'</strong><span>'+esc(l)+'</span>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</div>';
 const rel=d=>{const n=Math.floor((Date.now()-d)/864e5);return n<=0?'Bugün':n===1?'Dün':n<7?n+' gün önce':fmtTime(d)};
 main.innerHTML=heading('İstatistik','Ne kadar, ne izlediğine bir bakış.','<button class="btn" data-action="stats-refresh">↻ Süreleri güncelle</button>')
 +'<section class="st-hero">'+metric(days>=1?days+' gün '+(hrs%24)+' sa':hrs+' saat','Toplam izleme',s.minutes?hrs.toLocaleString('tr-TR')+' saat':'','big')+metric(s.movies,'Film','izlendi')+metric(s.episodes.toLocaleString('tr-TR'),'Bölüm','izlendi')+metric(s.completedTV,'Dizi','tamamlandı')+metric(s.watching,'Şu an','izleniyor')+'</section>'
 +'<div class="st-grid"><section class="st-card"><header><h2>Son 6 ay</h2><span>'+total+' kayıt</span></header><div class="st-chart" aria-label="Son 6 ay izlenen film ve bölüm sayısı">'+s.months.map((m,i)=>'<div class="st-col'+(i===s.months.length-1?' now':'')+'"><b>'+(m.count||'')+'</b><div class="st-track"><div class="st-bar" style="height:'+(m.count?Math.max(4,m.count/largest*100):0)+'%"></div></div><span>'+esc(m.label)+'</span></div>').join('')+'</div></section>'
 +'<section class="st-card"><header><h2>En çok izlediğin türler</h2></header>'+(s.genres.length?'<div class="st-genres">'+s.genres.map(([n,c],i)=>'<div class="st-genre"><span class="st-rank">'+(i+1)+'</span><span class="st-gname" title="'+esc(n)+'">'+esc(n)+'</span><div class="st-gbar"><i style="width:'+(c/gmax*100)+'%"></i></div><b>'+c+'</b></div>').join('')+'</div>':empty('Henüz veri yok','İzledikçe türlerin burada görünecek.'))+'</section></div>'
 +dnaMarkup()+wrapMarkup()
 +'<section class="st-card"><header><h2>Son izlemeler</h2></header>'+(s.history.length?'<div class="st-history">'+s.history.slice(0,12).map(e=>'<div class="st-hrow"><span class="st-kind '+e.kind+'">'+(e.kind==='movie'?'Film':'Bölüm')+'</span><b>'+esc(mainTitle(e))+'</b><time>'+esc(rel(e.date))+'</time></div>').join('')+'</div>':empty('Henüz izleme kaydı yok'))+'</section>'
 +'<p class="cal-note">Süre, bilinen film ve bölüm sürelerinden hesaplanır.'+(s.estimated?' '+s.estimated+' bölüm için dizinin ortalama süresi kullanıldı.':'')+(s.missing?' '+s.missing+' kaydın süre bilgisi yok.':'')+'</p>'
}
function renderSettings(main){setTimeout(renderPushBox,0);main.innerHTML=heading('Ayarlar','Kütüphanen, veri kaynakları ve tercihlerin.')+'<div class="settings-grid"><section class="settings-card cloud-account" id="account-panel">'+accountMarkup()+'</section>'+(isStandalone()?'':'<section class="settings-card" id="push-card"><h2>Yeni bölüm bildirimleri</h2><p>Takip ettiğin dizilerin yeni bölümü çıktığı gün, uygulama kapalıyken bile bildirim gelir.</p><div id="push-box" class="actions"></div></section>'+'<section class="settings-card"><h2>Ana ekrana ekle</h2><p>Sinevu’yu telefonuna uygulama gibi kur: simgesi ana ekranda durur, tam ekran açılır.</p><button class="btn primary" data-action="install-app">Ana ekrana ekle</button></section>')+'<section class="settings-card"><h2>Veri kaynakları</h2>'+(PUBLIC_API_URL?'<p class="notice">'+(shared.tmdb?'Ortak film veri servisi etkin. Anahtar girmen gerekmiyor.':'Ortak veri servisi şu anda ulaşılamıyor. Daha sonra tekrar dene.')+'</p>':'')+'<details class="api-advanced" '+(!shared.tmdb?'open':'')+'><summary>Gelişmiş · İsteğe bağlı kişisel API anahtarları</summary><label class="field">TMDB API anahtarı veya okuma tokenı<input type="password" id="kt" autocomplete="off" spellcheck="false" value="'+esc(keys.tmdb)+'" placeholder="TMDB anahtarı (isteğe bağlı: ortak servis etkinken)"></label><label class="field">OMDb API anahtarı (isteğe bağlı)<input type="password" id="ko" autocomplete="off" spellcheck="false" value="'+esc(keys.omdb)+'" placeholder="OMDb anahtarı"></label><label class="field">Series Graph API anahtarı (bölüm puanları için)<input type="password" id="ks" autocomplete="off" spellcheck="false" value="'+esc(keys.sg)+'" placeholder="sg_live_…"></label><label class="setting-row"><span>Anahtarları göster</span><input type="checkbox" id="show-keys"></label><div class="actions"><button class="btn primary" data-action="save-keys">Kaydet</button><button class="btn" data-action="test-keys">Bağlantıyı kontrol et</button></div><div id="key-result" role="status"></div><p>Anahtarlar sadece bu tarayıcıda saklanır; yedeğe dahil edilmez. <a href="https://www.themoviedb.org/settings/api" target="_blank" rel="noopener noreferrer">TMDB anahtarı al</a> · <a href="https://www.omdbapi.com/apikey.aspx" target="_blank" rel="noopener noreferrer">OMDb anahtarı al</a></p></details></section><section class="settings-card"><h2>Kütüphane ve aktarım</h2><p>Stremio JSON dosyanı, Safari Web Arşivini veya kütüphane HTML dosyanı kullanarak film ve dizilerini topluca ekle. <b>TV Time</b> kullandıysan, TV Time’ın e-postayla gönderdiği veri ZIP’ini (ya da içindeki CSV dosyalarını) seç: izlediğin bölümler ve filmler aktarılır. Dosyalar tarayıcında okunur; şifre gerekmez.</p><div class="actions"><button class="btn primary" data-action="stremio-import">Stremio’dan aktar</button><button class="btn primary" data-action="tvtime-import">TV Time’dan aktar</button><a class="btn ghost" href="https://www.stremio.com/acc-settings" target="_blank" rel="noopener noreferrer">Stremio verisini indir ↗</a></div><input hidden type="file" id="tvtime-file" multiple accept=".zip,.csv,application/zip,text/csv"><input hidden type="file" id="stremio-file" accept=".json,.html,.htm,.txt,.webarchive,application/x-webarchive,application/json,text/html,text/plain"><details class="api-advanced"><summary>Stremio JSON eksikse veya aynı filmi tekrarlıyorsa</summary><p><a href="https://web.stremio.com/#/library" target="_blank" rel="noopener noreferrer">Stremio kütüphaneni aç</a>, tüm filmleri ve dizileri göster, listenin sonuna kadar kaydır. Safari’de ⌘S → Web Arşivi (.webarchive), Chrome’da ⌘S / Ctrl+S → Web sayfası, tamamı (.html). Kaydettiğin dosyayı yukarıdaki Stremio’dan aktar düğmesinden seç. Bu yöntemle yeni kayıtlar İzleyeceğim listesine eklenir; izleme ilerlemesi tahmin edilmez.</p></details><div class="settings-separator"></div><h2>MUBI’den aktar</h2><p>MUBI puanlarını (izlediklerim) ve izleme listeni Sinevu’ya ekle. Puanlar 5 yıldızdan 10 puana çevrilir. Mevcut kayıtların, puanların ve notların değişmez; aynı film iki kez eklenmez.</p><label class="field">MUBI profil bağlantın<input id="mubi-link" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://mubi.com/tr/users/…"></label><div class="actions"><button class="btn" data-action="mubi-links">Sayfaları hazırla</button><button class="btn primary" data-action="mubi-import">Dosyaları seç ve aktar</button></div><div id="mubi-steps"></div><input hidden type="file" id="mubi-file" multiple accept=".webarchive,.html,.htm,.csv,.json,.txt,application/x-webarchive,text/html,text/csv,application/json,text/plain"><details class="api-advanced"><summary>Nasıl çalışır? · CSV / JSON alternatifi</summary><p>MUBI tam listeyi tek seferde vermediği için iki sayfayı kaydetmen gerekir: <b>Puanlamalar</b> ve <b>İzleme Listesi</b>. Her sayfayı aç, listenin sonuna kadar kaydır (tüm filmler yüklensin), sonra kaydet: iPhone Safari’de Paylaş → Seçenekler → Web Arşivi → Dosyalar’a kaydet; Mac Safari’de ⌘S → Web Arşivi; Chrome’da ⌘S / Ctrl+S → Web sayfası, tamamı. İki dosyayı birlikte seç.</p><p>Letterboxd CSV dışa aktarımı veya Başlık/Yıl/Puan/Durum sütunlu herhangi bir CSV ya da JSON dosyası da aynı düğmeyle aktarılabilir. Dosyalar yalnızca tarayıcında okunur; şifre gerekmez.</p></details><div class="settings-separator"></div><h2>Kütüphane yedeği</h2><p>'+snapshot().length+' film/dizi kaydın var. Google hesabıyla eşitleyebilir veya bağımsız bir yedek indirerek listeni saklayabilirsin.</p><div class="actions"><button class="btn primary" data-action="export">Yedeği indir</button><button class="btn" data-action="import">Yedek yükle</button></div><input hidden type="file" id="import-file" accept=".json,application/json"><p>Yüklenen yedek mevcut listeyle birleştirilir; kayıtların otomatik olarak silinmez.</p><h2 style="margin-top:20px">Tercihler</h2><div class="actions"><button class="btn" data-action="install-app">Ana ekrana ekle</button><button class="btn" data-nav="stats">İzleme istatistikleri</button></div><label class="setting-row"><span>Orijinal adları göster (Türkçe adı altında küçük)</span><input type="checkbox" id="orig-toggle" '+(prefs.originalTitles!==false?'checked':'')+'></label><label class="setting-row"><span>İzlemediğim bölümün adını gizle</span><input type="checkbox" id="spoiler-toggle" '+(prefs.spoilers?'checked':'')+'></label><p>Bu uygulama web uygulaması olarak ana ekrana eklenebilir. iPhone’da Safari’nin Paylaş menüsünden Ana Ekrana Ekle’yi seç. Android’de tarayıcı menüsünden Uygulamayı yükle seçeneğini kullan.</p></section><section class="settings-card"><h2>Veri kaynakları ve hakkında</h2><p><a href="https://www.themoviedb.org/" target="_blank" rel="noopener noreferrer"><img src="https://www.themoviedb.org/assets/v4/logos/v2/blue_short-8e7b30f73a4020692ccca9c88bafe5dcb6f8a62a4c6bc55cd9ba82bb2cd95f6c.svg" width="112" alt="TMDB"></a> Film, dizi, afiş ve yayın verileri.</p><p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p><p>IMDb, Rotten Tomatoes ve Metacritic puanları: OMDb API. Türkiye yayın platformu bilgileri: JustWatch / TMDB.</p><p>Sinevu · Atış Ajans. Ücretsiz, reklamsız ve kişisel kullanım odaklıdır. Film yayını veya abonelik satışı yapmaz.</p></section></div>';
 $('#stremio-file').onchange=async e=>{const file=e.target.files?.[0];if(file)await prepareStremio(file);e.target.value=''};
 if($('#tvtime-file'))$('#tvtime-file').onchange=async e=>{const files=[...(e.target.files||[])];if(files.length)await prepareTVTime(files);e.target.value=''};
 $('#mubi-file').onchange=async e=>{const files=[...(e.target.files||[])];if(files.length)await prepareMubi(files);e.target.value=''};
 $('#show-keys').onchange=e=>{for(const id of ['#kt','#ko','#ks'])$(id).type=e.target.checked?'text':'password'};$('#orig-toggle').onchange=e=>{prefs.originalTitles=e.target.checked;savePrefs();toast(e.target.checked?'Orijinal adlar gösterilecek':'Türkçe adlar gösterilecek')};$('#spoiler-toggle').onchange=e=>{prefs.spoilers=e.target.checked;savePrefs();toast('Tercih kaydedildi')};$('#import-file').onchange=async e=>{const file=e.target.files?.[0];if(!file)return;const uid=activeCloudUID;try{if(file.size>10*1024*1024)throw Error();const j=JSON.parse(await file.text()),source=j?.library&&typeof j.library==='object'?j.library:j;if(!source||typeof source!=='object'||Array.isArray(source))throw Error();const backup=loadLibrary(source);if(Object.keys(source).length&&!Object.keys(backup).length)throw Error();if(uid!==activeCloudUID)return;const before=Object.keys(lib).length;lib=mergeLibrary(lib,backup);save();renderSettings(main);toast('Yedek birleştirildi · '+(Object.keys(lib).length-before)+' yeni kayıt')}catch{toast('Geçerli bir Sinevu yedek dosyası seç.')}};
}
function download(name,content,mime){const a=document.createElement('a');const url=URL.createObjectURL(new Blob([content],{type:mime}));a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function personCard(p){return '<button class="person" data-person="'+(+p.id)+'">'+(image(p.profile_path,'w185')||'<div class="person-ph"></div>')+'<b>'+esc(p.name)+'</b>'+(p.character?'<small>'+esc(p.character)+'</small>':'')+'</button>'}
function providerMarkup(d){const tr=d?.['watch/providers']?.results?.TR;if(!tr)return '<p class="muted">Türkiye için platform bilgisi bulunamadı.</p>';const groups=[['flatrate','Abonelik'],['free','Ücretsiz'],['ads','Reklamlı'],['rent','Kirala'],['buy','Satın al']];const list=groups.map(([k,t])=>{const a=tr[k]||[];return a.length?'<p class="provider-note">'+t+'</p><div class="provider-list">'+a.map(p=>'<span class="provider">'+image(p.logo_path,'w92')+esc(p.provider_name)+'</span>').join('')+'</div>':''}).join('');let link='';try{const u=new URL(tr.link);if(u.protocol==='https:'&&u.hostname.endsWith('themoviedb.org'))link='<a class="link" href="'+esc(u.href)+'" target="_blank" rel="noopener noreferrer">Yayın seçeneklerini aç ↗</a>'}catch{}return list?list+'<div class="provider-note">Veri: JustWatch · '+link+'</div>':'<p class="muted">Türkiye için platform bilgisi bulunamadı.</p>'}
let mubiScores=store.get('izlerim-mubi-scores-v2',{})||{};
async function mubiScore(item){if(!item)return null;const k=keyOf(item.type,item.id),c=mubiScores[k];if(c&&Date.now()-c.t<(c.d?.ok?7:1)*864e5)return c.d;
 const year=String(item.year||'').slice(0,4);if(!item.title&&!item.originalTitle)return null;
 try{const m=await fetchMubiRating({title:item.originalTitle||item.title,altTitle:item.title,year:/^\d{4}$/.test(year)?year:''});const d=m&&m.rating?{ok:true,rating:m.rating,count:m.count,url:m.url}:{ok:false};
  mubiScores[k]={t:Date.now(),d};const ks=Object.keys(mubiScores);if(ks.length>800)delete mubiScores[ks[0]];store.set('izlerim-mubi-scores-v2',mubiScores);return d}catch{return null}}
let rtCache=store.get('izlerim-rt-scores',{})||{};
async function rtScore(item){if(!shared.rt||!item)return null;const k=keyOf(item.type,item.id),c=rtCache[k];if(c&&Date.now()-c.t<(c.d?.ok?3:1)*864e5)return c.d;
 const title=item.originalTitle||item.title,year=String(item.year||'').slice(0,4);if(!title)return null;
 try{const r=await sharedFetch('rt',{title:title.slice(0,120),year:/^\d{4}$/.test(year)?year:undefined});if(!r.ok)return null;const j=await r.json();const pct=v=>Number.isInteger(v)&&v>=0&&v<=100?v:null;
  const d=j?.ok?{ok:true,audience:pct(j.audience),critics:pct(j.critics),url:/^https:\/\/www\.rottentomatoes\.com\/m\//.test(j.url||'')?j.url:''}:{ok:false};
  rtCache[k]={t:Date.now(),d};const ks=Object.keys(rtCache);if(ks.length>800)delete rtCache[ks[0]];store.set('izlerim-rt-scores',rtCache);return d}catch{return null}}
function scoreHTML(d,o){let rtd;const imdbId=d.external_ids?.imdb_id||d.imdb_id,imdb=o?.imdbRating&&o.imdbRating!=='N/A'?o.imdbRating:null,rt=o?.Ratings?.find(r=>r.Source==='Rotten Tomatoes')?.Value,meta=o?.Metascore&&o.Metascore!=='N/A'?o.Metascore:null;
 const lvl=v=>{const n=parseFloat(String(v).replace(',','.'));if(!isFinite(n))return '';const x=/%/.test(v)?n/10:n>10?n/10:n;return x>=7.5?' hi':x>=6?' mid':' lo'};
 const tile=(name,value,href='')=>!value?'':href?'<a class="score'+lvl(value)+'" href="'+esc(href)+'" target="_blank" rel="noopener noreferrer"><b>'+esc(value)+'</b><span>'+esc(name)+' ↗</span></a>':'<div class="score'+lvl(value)+'"><b>'+esc(value)+'</b><span>'+esc(name)+'</span></div>';
 return tile('TMDB',d.vote_average?Number(d.vote_average).toFixed(1):null)+tile('IMDb',imdb,/^tt\d+$/.test(imdbId||'')?'https://www.imdb.com/title/'+imdbId+'/':'')+((rtd=detailState&&rtCache[detailState.k]?.d)?.ok&&rtd.critics!=null?tile('RT · Eleştirmen',rtd.critics+'%',rtd.url):rt?tile('RT · Eleştirmen',rt):'')+(rtd?.ok&&rtd.audience!=null?tile('RT · İzleyici',rtd.audience+'%',rtd.url):'')+(meta?tile('Metacritic',meta):'')+(detailState&&mubiScores[detailState.k]?.d?.ok?tile('MUBI',Number(mubiScores[detailState.k].d.rating).toFixed(1),mubiScores[detailState.k].d.url):'')+(detailState&&lib[detailState.k]?.rating?tile('Puanım',lib[detailState.k].rating+'/10'):'')||'<span class="score-none">Henüz puan yok</span>';
}
function posterWall(items){const box=$('#poster-wall');if(!box)return;const urls=[...new Set(items.map(x=>imgPath(x.poster,'w185')).filter(Boolean))];if(urls.length<6)return;const cols=7,per=7;let html='<div class="pw-tilt">';for(let c=0;c<cols;c++){const list=Array.from({length:per},(_,i)=>urls[(c*3+i*5)%urls.length]);const col=list.concat(list).map(u=>'<img src="'+esc(u)+'" alt="" loading="lazy" decoding="async">').join('');html+='<div class="pw-col'+(c%2?' rev':'')+'" style="--d:'+(80+c*9)+'s">'+col+'</div>'}box.innerHTML=html+'</div>';requestAnimationFrame(()=>box.classList.add('on'))}
function untintDetail(){const d=$('#detail');if(!d)return;d.classList.remove('tinted');d.style.removeProperty('--film');d.style.removeProperty('--film-bg')}
function tintDetail(item,token){filmColor(imgPath(item?.poster,'w92')).then(c=>{if(token!==detailToken||!c)return;const d=$('#detail');if(!d?.open)return;d.style.setProperty('--film','rgb('+c.accent.join(',')+')');d.style.setProperty('--film-bg','rgb('+c.bg.join(',')+')');d.classList.add('tinted')})}
function setScores(d,o){const el=$('#detail-scores');if(el)el.innerHTML=scoreHTML(d,o);const a=$('#detail-awards');if(a&&o)a.innerHTML=awardsMarkup(o)}
function awardsMarkup(o){const a=awardsTR(o?.Awards);return a?'<p class="awards'+(a.big?' big':'')+'"><span aria-hidden="true">🏆</span> '+esc(a.text)+'</p>':''}
// Re-render the page behind the detail only if the library changed while it was open, and only after the close animation:
// a full render on every close caused a ~200 ms freeze on desktop.
let detailSig=-1,libRev=0;const libSig=()=>libRev;
function afterDetailClose(key){const changed=libSig()!==detailSig;detailToken++;detailState=null;if(changed)setTimeout(()=>{if(!document.querySelector('dialog[open]'))render()},420)}
function closeDialog(id,fromHistory=false){const el=$(id);if(id==='#detail'&&!fromHistory)popModalSilently();if(id==='#detail'&&el.open){const key=detailState?.k;morphClose(key,()=>{el.close();afterDetailClose(key)});return}if(el.open)el.close();if(id==='#detail'){afterDetailClose(detailState?.k)}}
function celebrate(entry,prev,btn){if(!entry||entry.status!=='watched'||prev==='watched')return '';const n=watchedCountThisYear(snapshot(),entry.type),r=btn?.getBoundingClientRect?.();confetti(r?r.left+r.width/2:innerWidth/2,r?r.top+r.height/2:innerHeight/2,MILESTONES.includes(n));requestAnimationFrame(()=>{for(const el of document.querySelectorAll('[data-open="'+CSS.escape(entry.type+':'+entry.id)+'"] .poster')){el.classList.remove('celebrate');void el.offsetWidth;el.classList.add('celebrate')}});return celebrateText(entry.type,n)}
// Back button / back gesture closes the detail first: opening it adds a history step, closing it removes that step.
let suppressPop=0;
function pushModal(){try{if(history.state?.sinevuModal)return;history.pushState({...(history.state||{}),sinevuModal:1},'',location.href)}catch{}}
function popModalSilently(){try{if(history.state?.sinevuModal){suppressPop++;history.back()}}catch{}}
function openDialog(id){const el=$(id);if(!el.open){el.showModal();if(id==='#detail')pushModal()}}
const closeMarkup='<button class="close-button" data-action="close-detail" aria-label="Kapat">×</button>';
async function openDetail(type,id,cont=false){if(!$('#detail').open)detailSig=libSig();
 if(!MEDIA.includes(type)||!validId(id))return;const k=keyOf(type,id),token=++detailToken,body=$('#detail-body'),local=lib[k]||catalog.get(k);detailState={type,id:+id,k,token,data:null,item:local,cont};untintDetail();openDialog('#detail');$('#detail').scrollTop=0;
 body.innerHTML=closeMarkup+'<div class="detail-loading">'+loader()+'</div>';
 let d=null;try{d=await tmdb('/'+type+'/'+id,{append_to_response:'external_ids,watch/providers,credits,videos,recommendations'},{ttl:8*3600e3})}catch(e){if(!local){if(token===detailToken)body.innerHTML=closeMarkup+'<div class="detail-loading">'+empty(msgFor(e),'','<button class="btn" data-action="detail-retry">Tekrar dene</button>')+'</div>';return}}
 if(token!==detailToken||!$('#detail').open)return;
 const item=d?normalizeMedia(d,type):local;if(!item)return;remember([item]);detailState={type,id:+id,k,token,data:d,item,cont};if(d&&lib[k]){enrich(lib[k],d);save()}
 drawDetail(detailState);tintDetail(item,token);if(cont&&type==='tv'){switchDetailTab('episodes');const ep=nextUnwatched(lib[k]);const dt=ep?$('#season-'+ep.season):null;if(dt){dt.open=true;setTimeout(()=>dt.scrollIntoView({block:'nearest',behavior:'smooth'}),150)}}
 if(d&&hasOMDB()){const imdbId=d.external_ids?.imdb_id||d.imdb_id;omdb(imdbId).then(o=>{if(token===detailToken&&$('#detail-scores'))setScores(d,o)})}
 if(d&&type==='movie'&&shared.rt){rtScore({...item,type,id:item.id}).then(x=>{if(x?.ok&&token===detailToken&&$('#detail-scores')){const imdbId=d.external_ids?.imdb_id||d.imdb_id;setScores(d,omdbCache[imdbId]?.d||null)}})}
 if(d&&type==='movie'){mubiScore({...item,type,id:item.id}).then(m=>{if(m?.ok&&token===detailToken&&$('#detail-scores')){const imdbId=d.external_ids?.imdb_id||d.imdb_id;setScores(d,omdbCache[imdbId]?.d||null)}})}
}
function drawDetail(st){
 const {item,data:d,k,type}=st,e=lib[k],poster=image(item.poster,'w342','detail-poster'),back=backdropImage(item,'detail-backdrop'),meta=[item.year,type==='movie'?(d?.runtime||e?.runtime?((d?.runtime||e.runtime)+' dk'):''):(d?.number_of_seasons?d.number_of_seasons+' sezon':e?.seasonInfo?.length?e.seasonInfo.length+' sezon':''),...(item.genres||[]).slice(0,3)].filter(Boolean).join(' · '),video=(d?.videos?.results||[]).find(v=>v.site==='YouTube'&&v.type==='Trailer'&&/^[\w-]{11}$/.test(v.key)),casts=(d?.credits?.cast||[]).filter(p=>validId(p.id)).slice(0,18),rec=fromResults(d?.recommendations,type).slice(0,15);
 const tabs=[['overview','Özet'],...(type==='tv'?[['episodes','Bölümler']]:[]),['cast','Oyuncular'],['notes','Puanım & notlar'],['sources','Kaynaklar']];
 const pane=(id,content)=>'<section class="detail-pane" data-detail-pane="'+id+'" id="detail-pane-'+id+'" role="tabpanel" aria-labelledby="detail-tab-'+id+'" '+(id==='overview'?'':'hidden')+'>'+content+'</section>';
 $('#detail-body').innerHTML=closeMarkup+'<div class="detail-hero '+(!back?'image-missing':'')+'">'+back+'</div><div class="detail-content"><div class="detail-top">'+(poster||'<div class="detail-poster poster-fallback">'+esc(mainTitle(item))+'</div>')+'<div><h2 id="detail-title">'+esc(mainTitle(item))+'</h2>'+(titles2(item).sub?'<p class="detail-original">'+esc(titles2(item).sub)+'</p>':'')+'<div class="meta-chips">'+meta.split(' · ').filter(Boolean).map(x=>'<span>'+esc(x)+'</span>').join('')+'</div>'+(type==='tv'?airStatus(d):movieStatus(d))+'<div class="scores" id="detail-scores">'+scoreHTML(d||{vote_average:item.vote,imdb_id:e?.imdbId},null)+'</div></div></div><div id="detail-awards"></div><div id="detail-actions"></div><div id="detail-progress"></div><div class="detail-tabs" role="tablist" aria-label="Yapım ayrıntıları">'+tabs.map(([id,label])=>'<button id="detail-tab-'+id+'" role="tab" aria-controls="detail-pane-'+id+'" aria-selected="'+(id==='overview')+'" data-detail-tab="'+id+'" class="'+(id==='overview'?'active':'')+'">'+label+'</button>').join('')+'</div>'+pane('overview','<div class="section"><p class="overview"'+(item.overview?'':' data-need-en="1"')+'>'+esc(item.overview||'Özet yükleniyor…')+'</p></div>'+starsMarkup(d)+crewMarkup(d,type)+(video?'<div class="section"><a class="btn primary" href="https://www.youtube.com/watch?v='+video.key+'" target="_blank" rel="noopener noreferrer">▶ Fragmanı izle</a></div>':'')+'<div class="section"><h3>Türkiye’de nerede izlenir?</h3>'+providerMarkup(d)+'</div>'+(type==='movie'&&d?.belongs_to_collection?'<div id="collection-box"></div>':'')+'<div class="actions section"><a class="btn ghost" target="_blank" rel="noopener noreferrer" href="'+esc(mubiSearchUrl(item.originalTitle||item.title))+'">MUBI arşivinde ara ↗</a><a class="btn ghost" target="_blank" rel="noopener noreferrer" href="https://www.rottentomatoes.com/search?search='+encodeURIComponent(item.originalTitle||item.title)+'">Rotten Tomatoes ↗</a><a class="btn ghost" target="_blank" rel="noopener noreferrer" href="https://trakt.tv/search?query='+encodeURIComponent(item.originalTitle||item.title)+'">Trakt ↗</a></div>'+(!d?'<p class="notice">Çevrimdışı kayıt gösteriliyor. Yeni detaylar için internet bağlantısı gerekli.</p>':''))+pane('sources',sourcePanel(st)+torboxDetail(item,k))+(type==='tv'?pane('episodes',(type==='tv'?'<div class="section" id="seasons-section"><div class="section-head"><h3>Sezonlar</h3></div><div id="ep-heat" class="ep-heat-line"></div><div id="seasons"></div></div>':'')):'')+pane('cast',(casts.length?'<section class="section"><div class="section-head"><h2>Oyuncular</h2></div><div class="rail cast-rail">'+casts.map(personCard).join('')+'</div></section>':'')+rail('Benzer yapımlar',rec)+(!casts.length&&!rec.length?empty('Oyuncu bilgisi bulunamadı'):'') )+pane('notes','<div class="personal"><div class="rating-title"><h3>Puanım</h3><button class="link" data-action="rating-clear">Temizle</button></div><div id="rating-buttons"></div><label class="field" style="margin-top:10px">Kişisel not<textarea id="personal-note" maxlength="3000" placeholder="Düşüncelerini kaydet…">'+esc(e?.notes||'')+'</textarea></label><div class="actions" style="margin-top:9px"><button class="btn small" data-action="save-note">Notu kaydet</button></div></div>')+'</div>';
 fillEnglishOverview(type,item.id);
 drawDetailActions();drawRating();drawProgress();initSourcePanel(st);
 if(type==='movie')loadCollection(st);
 if(type==='tv'){buildSeasons(st);heatSt=st;if($('#detail-pane-episodes')&&!$('#detail-pane-episodes').hidden)loadHeat(st)}
}
function switchDetailTab(id){if(!$('#detail-pane-'+id))return;for(const btn of $$('[data-detail-tab]')){const on=btn.dataset.detailTab===id;btn.classList.toggle('active',on);btn.setAttribute('aria-selected',String(on));if(on)btn.scrollIntoView({block:'nearest',inline:'nearest'})}for(const pane of $$('[data-detail-pane]'))pane.hidden=pane.dataset.detailPane!==id;if(id==='episodes'&&heatSt)loadHeat(heatSt)}
function sourceIMDb(st){const id=st.data?.external_ids?.imdb_id||st.data?.imdb_id||lib[st.k]?.imdbId;return /^tt\d{7,12}$/.test(id||'')?id:''}
function sourcePanel(st){
 const id=sourceIMDb(st),next=lib[st.k]?nextUnwatched(lib[st.k]):null,seasons=st.data?.seasons||[],first=seasons.find(s=>s.season_number>0),season=next?.season||first?.season_number||1,episode=next?.number||1;
 return '<section class="section source-panel" id="source-panel"><div class="section-head"><h3>Kaynak kalite raporu</h3><span class="source-provider">Torrentio</span></div>'+(id?'<p class="muted">Yalnızca kullanma hakkın olan içerikler için. Harici dizinde bildirilen kalite ve boyut bilgileri; oynatma veya indirme bağlantısı içermez.</p>'+(st.type==='tv'?'<div class="source-episodes"><label class="field">Sezon<input id="source-season" type="number" min="1" max="1000" inputmode="numeric" value="'+season+'"></label><label class="field">Bölüm<input id="source-episode" type="number" min="1" max="10000" inputmode="numeric" value="'+episode+'"></label></div>':'')+'<div class="source-actions"><button class="btn primary" id="source-check" data-action="source-check">Kaynak bilgilerini kontrol et</button><label class="source-auto"><input type="checkbox" id="source-auto" '+(sourceAuto?'checked':'')+'> Bu oturumda otomatik kontrol et</label></div><p class="source-privacy">Kontrolde IMDb kimliği ve bağlantı IP adresin harici servise iletilir. Sonuçlar bu oturumda tutulur.</p><div id="source-result" role="status" aria-live="polite"></div>':'<p class="muted">Kaynak kontrolü için IMDb kimliği bulunamadı.</p>')+'</section>';
}
function sourceSize(bytes){
 if(!(bytes>0))return '';const unit=bytes>=1e9?'GB':'MB',value=bytes/(bytes>=1e9?1e9:1e6);
 return new Intl.NumberFormat('tr-TR',{maximumFractionDigits:1}).format(value)+' '+unit;
}
function sourceReport(result){
 if(!result.count)return '<div class="source-empty">Harici dizinde kayıt bildirilmedi. Bu, filmin yayınlanmadığını veya kişisel hesabında bulunmadığını kanıtlamaz.</div>';
 return '<div class="source-report"><div class="source-summary"><span class="source-indicator">●</span><div><strong>'+result.count+' kayıt bildirildi'+(result.partial?' (kısmi)':'')+'</strong><small>TorBox önbelleği ve oynatılabilirlik doğrulanmadı.</small></div></div><div class="source-grid">'+result.groups.map(g=>{
  const resolution=g.quality==='2160p'?'4K UHD':g.quality==='4320p'?'8K UHD':g.quality;
  const size=g.sized?sourceSize(g.minBytes)+(g.minBytes!==g.maxBytes?' – '+sourceSize(g.maxBytes):''):'Boyut bilgisi yok';
  const label=g.quality==='2160p'||g.quality==='4320p'?'high':'';
  const tags=[...g.codecs,...g.audio,...g.languages];
  return '<div class="source-card"><div class="source-card-head"><span class="source-resolution '+label+'">'+esc(resolution)+'</span><span class="source-count">'+g.count+' kayıt</span></div><strong>'+esc(size)+'</strong>'+(g.sized<g.count&&g.sized?'<small>'+g.sized+' kayıtta boyut bilgisi</small>':'')+(tags.length?'<div class="source-tags">'+tags.map(t=>'<span>'+esc(t)+'</span>').join('')+'</div>':'')+'</div>';
 }).join('')+'</div><p class="source-privacy">Kalite, boyut ve diğer etiketler sağlayıcının bildirdiği verilerden çıkarılır. Kaynakların lisans veya oynatma durumunu doğrulamaz.</p></div>';
}
function initSourcePanel(st){
 const auto=$('#source-auto');if(!auto)return;
 auto.onchange=()=>{sourceAuto=auto.checked;if(sourceAuto)checkSources(st)};
 for(const field of [$('#source-season'),$('#source-episode')])if(field)field.onchange=()=>{
  if(field.id==='source-season')$('#source-episode').value='1';
  st.sourceRun=(st.sourceRun||0)+1;$('#source-result').innerHTML='';$('#source-check').disabled=false;$('#source-check').textContent='Kaynak bilgilerini kontrol et';
  if(sourceAuto)checkSources(st);
 };
 if(sourceAuto)checkSources(st);
}
async function checkSources(st,manual=false){
 if(st!==detailState||!$('#source-result')||!$('#detail').open)return;
 const output=$('#source-result'),button=$('#source-check'),id=sourceIMDb(st),season=Number($('#source-season')?.value),episode=Number($('#source-episode')?.value),run=st.sourceRun=(st.sourceRun||0)+1;
 const current=()=>detailState===st&&st.sourceRun===run&&output.isConnected&&$('#detail').open;
 let key;
 try{key=sourceRequestKey(st.type,id,season,episode)}catch(e){output.innerHTML='<p class="source-empty">'+esc(sourceErrorMessage(e))+'</p>';return}
 button.disabled=true;button.textContent='Kontrol ediliyor…';output.innerHTML='<p class="source-empty">Kaynak bilgileri alınıyor…</p>';
 try{
  let result=sourceCache.get(key);if(!result||Date.now()-result.at>10*60e3||(manual&&st.sourceLastKey===key)){
   let promise=sourcePending.get(key);
   if(!promise){
    if(sourcePending.size>=2)throw Error('source-http-429');
    const started=sourcePending;
    promise=fetchReportedSources(st.type,id,season,episode).then(data=>({data,at:Date.now()}));
    started.set(key,promise);promise.finally(()=>{if(started.get(key)===promise)started.delete(key)}).catch(()=>{});
   }
   result=await promise;
  }
  if(!current())return;
  if(sourceCache.size>=80)sourceCache.delete(sourceCache.keys().next().value);
  sourceCache.set(key,result);
  st.sourceLastKey=key;output.innerHTML=sourceReport(result.data);
 }catch(e){if(current())output.innerHTML='<p class="source-empty">'+esc(sourceErrorMessage(e))+'</p>'}
 finally{if(current()){button.disabled=false;button.textContent='Tekrar kontrol et'}}
}
function drawDetailActions(){if(!detailState||!$('#detail-actions'))return;const e=lib[detailState.k];$('#detail-actions').innerHTML='<div class="status-row"><div class="detail-actions status-seg '+(detailState.type==='movie'?'movie-actions':'')+'">'+(detailState.type==='tv'?[['watchlist','＋ İzleyeceğim'],['watching','▷ İzliyorum'],['watched','✓ İzledim']]:[['watchlist','＋ İzleyeceğim'],['watched','✓ İzledim']]).map(([v,n])=>'<button class="btn '+(e?.status===v?'active':'')+'" data-status="'+v+'">'+n+'</button>').join('')+'</div>'+(e?'<button class="remove-mini" data-action="delete-entry" title="Listemden kaldır" aria-label="Listemden kaldır"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg><span>Kaldır</span></button>':'')+'</div>'}
function drawRating(){if(!detailState||!$('#rating-buttons'))return;const rating=lib[detailState.k]?.rating||0;$('#rating-buttons').innerHTML='<div class="rating-buttons">'+Array.from({length:10},(_,i)=>'<button data-rating="'+(i+1)+'" class="'+(rating===i+1?'on':'')+'" aria-pressed="'+(rating===i+1)+'">'+(i+1)+'</button>').join('')+'</div><small>'+(rating?'Puanın: '+rating+'/10':'Henüz puan vermedin')+'</small>'}
function drawProgress(){if(!detailState||!$('#detail-progress'))return;const e=lib[detailState.k];if(detailState.type!=='tv'||!e){$('#detail-progress').innerHTML='';return}const p=progress(e),n=nextUnwatched(e);$('#detail-progress').innerHTML='<div class="watch-progress"><p>'+p.watched+(p.known?' / '+p.total:'')+' bölüm izlendi'+(p.known?' · %'+p.percent:'')+'</p>'+(p.known?'<div class="progress"><span style="width:'+p.percent+'%"></span></div>':'')+(n?'<button class="btn small success" data-action="next-episode">Sıradaki: S'+n.season+' B'+n.number+'</button>':p.known&&p.total&&p.watched>=p.total?'<span class="muted">'+(e.next?.date?'Yeni bölüm '+fmtDate(e.next.date):'Yayınlanan tüm bölümler izlendi')+'</span>':'')+'</div>'}
function currentEntry(){if(!detailState)return null;const e=ensureEntry(detailState.item);if(detailState.data&&(!e.metadataAt||Date.now()-e.metadataAt>6*3600e3))enrich(e,detailState.data);return e}
function buildSeasons(st){const {data:d,k}=st,e=lib[k],seasons=d?(d.seasons||[]).filter(s=>validId(s.season_number)).map(s=>({season:s.season_number,name:s.name,count:s.episode_count,airDate:s.air_date})):e?.seasonInfo||[];const nx=e?nextUnwatched(e):null;$('#seasons').innerHTML=seasons.length?seasons.map(s=>{const w=seasonCount(e,s.season),done=s.count&&w>=s.count,pct=s.count?Math.min(100,Math.round(w*100/s.count)):0;return '<details class="season'+(done?' done':'')+'" id="season-'+s.season+'" data-season="'+s.season+'"'+(nx&&nx.season===s.season?' open':'')+'><summary><span class="season-name">'+esc(s.name||'Sezon '+s.season)+''+'<small class="season-meta">'+(s.count?s.count+' bölüm':'')+(validDate(s.airDate)?(s.count?' · ':'')+s.airDate.slice(0,4):'')+'</small></span>'+(s.count?'<span class="season-bar"><i style="width:'+pct+'%"></i></span>':'')+(s.count?'':'<em class="season-soon">'+(validDate(s.airDate)&&s.airDate>=todayISO()?fmtLong(s.airDate)+' başlıyor':'Tarih açıklanmadı')+'</em>')+'<span class="ep-score season-avg" data-season-avg="'+s.season+'" hidden></span><span class="season-count" data-season-count="'+s.season+'">'+(s.count?(done?'✓ ':'')+w+'/'+s.count:'')+'</span><span class="season-caret" aria-hidden="true"></span></summary><div class="season-body"></div></details>'}).join(''):empty('Sezon bilgisi yok','Bağlantı kurulduğunda bölümler yüklenebilir.');for(const dt of $$('#seasons details')){dt.addEventListener('toggle',()=>{if(dt.open&&!dt.dataset.loaded)loadSeason(st,dt)});if(dt.open)loadSeason(st,dt)}}
const seasonCount=(e,s)=>Object.keys(e?.eps||{}).filter(k=>k.startsWith(s+'x')).length;
async function loadSeason(st,dt){const sn=+dt.dataset.season,box=dt.querySelector('.season-body');if(dt.dataset.loading)return;dt.dataset.loading='1';box.innerHTML=loader();let sd;try{sd=await tmdb('/tv/'+st.id+'/season/'+sn,{}, {ttl:8*3600e3})}catch(e){if(st.token===detailToken){box.innerHTML='<div class="ep-action"><button class="btn small" data-season-retry="'+sn+'">Bölümler yüklenemedi · Tekrar dene</button></div>';delete dt.dataset.loading}return}if(st.token!==detailToken||!dt.isConnected)return;delete dt.dataset.loading;dt.dataset.loaded='1';st.seasons||={};st.seasons[sn]=sd;renderSeason(st,dt,sd)}
function renderSeason(st,dt,sd){const sn=+dt.dataset.season,e=lib[st.k],today=todayISO(),episodes=(sd.episodes||[]).filter(ep=>validId(ep.episode_number)),last=st.data?.last_episode_to_air||e?.last,ts=+((last?.season_number??last?.season)||0),tn=+((last?.episode_number??last?.number)||0);
 const nx=e?nextUnwatched(e):null;
 const isAired=ep=>validDate(ep.air_date)?ep.air_date<=today:ts>sn||(ts===sn&&tn>=ep.episode_number);
 const aired=episodes.filter(isAired),all=aired.length&&aired.every(ep=>e?.eps?.[epKey(sn,ep.episode_number)]);dt.querySelector('.season-body').innerHTML=(aired.length?'<div class="ep-action"><button class="btn small" data-season-all="'+sn+'">'+(all?'İşaretleri kaldır':'Yayınlananların hepsini işaretle')+'</button></div>':'<p class="muted season-wait">Bu sezonun bölümleri henüz yayınlanmadı'+(validDate(sd?.air_date)&&sd.air_date>=todayISO()?' · '+fmtLong(sd.air_date)+' başlıyor':'')+'.</p>')+episodes.map(ep=>{const k=epKey(sn,ep.episode_number),checked=!!e?.eps?.[k],available=isAired(ep),isNext=nx&&nx.key===k,name=!checked&&prefs.spoilers?'':(ep.name&&!/^(episode|bölüm)\s*\d+$|^\d+\.\s*bölüm$/i.test(ep.name.trim())?ep.name:'');
  return '<label class="episode'+(checked?' watched':'')+(available?'':' upcoming')+(isNext?' next':'')+'"><input type="checkbox" data-episode="'+k+'" data-runtime="'+(Number(ep.runtime)||0)+'" '+(checked?'checked':'')+' '+(!available&&!checked?'disabled':'')+' aria-label="'+ep.episode_number+'. bölüm izlendi"><span class="ep-check" aria-hidden="true"></span><span class="ep-copy"><b><span class="ep-num">'+ep.episode_number+'.</span> '+esc(name||'Bölüm')+'</b><small>'+(isNext?'<em class="ep-next">Sıradaki</em>':'')+esc(validDate(ep.air_date)?fmtLong(ep.air_date):'Tarih belli değil')+(ep.runtime?' · '+Number(ep.runtime)+' dk':'')+'</small></span>'+(()=>{if(!st.epScore||!available)return '';const x=st.epScore.get(sn+'x'+ep.episode_number);return x&&x.cls!=='na'?'<span class="ep-score '+x.cls+'" title="Bölüm puanı">'+x.vote.toFixed(1)+'</span>':'<span class="ep-score na" title="Yeterli oy yok">–</span>'})()+epBadge(ep.episode_type,detailState?.data?.status)+(!available?'<span class="future">'+(validDate(ep.air_date)&&daysTo(ep.air_date)>0?daysTo(ep.air_date)+' gün sonra':'Yayınlanmadı')+'</span>':'')+'</label>'}).join('');
 {const w=seasonCount(e,sn),n=episodes.length,done=n&&w>=n;dt.querySelector('[data-season-count]').textContent=(done?'✓ ':'')+w+'/'+n;dt.classList.toggle('done',!!done);const bar=dt.querySelector('.season-bar i');if(bar)bar.style.width=(n?Math.min(100,w*100/n):0)+'%'}
}
function syncEpisodes(){if(!detailState)return;for(const dt of $$('#seasons details')){const sd=detailState.seasons?.[dt.dataset.season];if(sd&&dt.dataset.loaded)renderSeason(detailState,dt,sd);else{const target=dt.querySelector('[data-season-count]');if(target)target.textContent=seasonCount(lib[detailState.k],+dt.dataset.season)+'/'+target.textContent.split('/').at(-1)}}drawDetailActions();drawProgress()}
async function showPerson(id){if(!validId(id))return;const token=++detailToken;detailState=null;untintDetail();openDialog('#detail');$('#detail').scrollTop=0;$('#detail-body').innerHTML=closeMarkup+'<div class="detail-loading">'+loader()+'</div>';try{const p=await tmdb('/person/'+id,{append_to_response:'combined_credits'});if(token!==detailToken)return;
 const toItems=list=>remember(list.filter(x=>MEDIA.includes(x.media_type)&&!x.adult&&validId(x.id)).sort((a,b)=>(b.vote_count||0)-(a.vote_count||0)).map(x=>normalizeMedia(x,x.media_type)).filter(Boolean)).filter((x,i,a)=>a.findIndex(y=>y.id===x.id&&y.type===x.type)===i).slice(0,35);
 const cast=toItems(p.combined_credits?.cast||[]),crewRaw=(p.combined_credits?.crew||[]).filter(x=>['Directing','Writing','Creator'].includes(x.department)||['Director','Screenplay','Writer','Creator','Novel'].includes(x.job)),crew=toItems(crewRaw);
 const dept=p.known_for_department,role=dept==='Directing'?'Yönetmen':dept==='Writing'?'Senarist':dept==='Acting'?'Oyuncu':dept?'Kamera arkası':'',crewFirst=dept==='Directing'||dept==='Writing'||(!cast.length&&crew.length);
 const crewTitle=crewRaw.some(x=>x.job==='Director')?'Yönettiği ve yazdığı yapımlar':'Yazdığı yapımlar';
 const sec=(t,items)=>items.length?'<div class="section-head section"><h2>'+t+'</h2></div>'+grid(items):'';
 $('#detail-body').innerHTML=closeMarkup+'<div class="detail-content" style="margin-top:25px"><div class="detail-top">'+(image(p.profile_path,'w342','detail-poster')||'<div class="detail-poster"></div>')+'<div><h2 id="detail-title">'+esc(p.name)+'</h2><p>'+esc([role,p.birthday&&validDate(p.birthday)?new Intl.DateTimeFormat('tr-TR',{day:'numeric',month:'long',year:'numeric'}).format(new Date(p.birthday+'T12:00:00'))+(p.deathday?' – '+new Intl.DateTimeFormat('tr-TR',{day:'numeric',month:'long',year:'numeric'}).format(new Date(p.deathday+'T12:00:00')):''):''].filter(Boolean).join(' · '))+'</p></div></div><div class="bio-wrap"><p class="overview bio-clamp" id="person-bio" style="margin-top:17px">'+esc(p.biography||'Biyografi yükleniyor…')+'</p><button class="link bio-more" data-bio-toggle hidden>Devamını oku</button></div>'+(crewFirst?sec(crewTitle,crew)+sec('Oynadığı yapımlar',cast):sec('Yer aldığı yapımlar',cast)+sec(crewTitle,crew))+'</div>';
 requestAnimationFrame(bioCheck);if(!p.biography){try{const en=await tmdb('/person/'+id,{language:'en-US'},{ttl:7*864e5});if(token!==detailToken)return;const el=$('#person-bio');if(el)el.textContent=en?.biography||'Biyografi bulunamadı.';requestAnimationFrame(bioCheck)}catch{const el=$('#person-bio');if(el)el.textContent='Biyografi bulunamadı.'}}
 }catch(e){if(token===detailToken)$('#detail-body').innerHTML=closeMarkup+'<div class="detail-loading">'+empty(msgFor(e))+'</div>'}}
function openPicker(){openDialog('#pick');$('#pick-body').innerHTML='<div class="picker-wrap"><button class="close-button" data-action="close-pick" aria-label="Kapat">×</button><h2 id="pick-title">Bu akşam ne izlesem?</h2><p class="muted" style="margin:6px 0 15px">Bir film seçelim. İstersen kendi listenden, istersen yeni önerilerden.</p><label class="field">Kaynak<select id="pick-source"><option value="library">İzleyeceklerim</option><option value="new">Yeni öneri</option></select></label><label class="field" style="margin-top:10px">Tür<select id="pick-genre">'+filterOptions(moods,'')+'</select></label><label class="field" style="margin-top:10px">En fazla süre<select id="pick-time">'+filterOptions([['','Farketmez'],['90','90 dk'],['120','120 dk'],['150','150 dk']],'')+'</select></label><div class="actions" style="margin-top:14px"><button class="btn primary" data-action="pick-film">Film seç ✦</button></div><div id="pick-result"></div></div>'}
async function pickMovie(){const source=$('#pick-source').value,genre=$('#pick-genre').value,time=$('#pick-time').value,out=$('#pick-result');out.innerHTML=loader();try{let list;if(source==='library'){const candidates=snapshot().filter(e=>e.type==='movie'&&e.status==='watchlist');if(hasTMDB()&&(genre||time)){const unknown=candidates.filter(e=>(genre&&!e.genreIds.length)||(time&&!e.runtime)).slice(0,30);for(let i=0;i<unknown.length;i+=4){await Promise.allSettled(unknown.slice(i,i+4).map(async e=>{const d=await tmdb('/movie/'+e.id);const k=keyOf(e.type,e.id);if(lib[k])enrich(lib[k],d)}))}if(unknown.length)save()}list=candidates.filter(e=>(!genre||e.genreIds.includes(+genre))&&(!time||(e.runtime>0&&e.runtime<=+time)))}else{if(!hasTMDB())throw Error('nokey');const params={sort_by:'popularity.desc',include_adult:'false','vote_average.gte':6.5,'vote_count.gte':80,page:1+Math.floor(Math.random()*3)};if(genre)params.with_genres=genre;if(time)params['with_runtime.lte']=time;list=fromResults(await tmdb('/discover/movie',params),'movie').filter(x=>!lib[keyOf(x.type,x.id)])}if(!$('#pick').open||out!==$('#pick-result'))return;if(!list.length){out.innerHTML=empty('Bu filtrelerde film yok','Filtreyi veya kaynağı değiştir. Süresi bilinmeyen kayıtlar süre filtresine dahil edilmez.');return}const x=list[Math.floor(Math.random()*list.length)];remember([x]);out.innerHTML='<div class="pick-result">'+(image(x.poster,'w342','pick-poster')||'<div class="pick-poster"></div>')+'<div><h3>'+esc(mainTitle(x))+'</h3><p class="muted">'+esc(x.year||'')+(x.vote?' · ★ '+x.vote.toFixed(1):'')+'</p><p style="margin-top:7px;font-size:13px">'+esc((x.overview||'').slice(0,160))+'</p></div></div><div class="actions"><button class="btn primary" data-pick-open="'+keyOf(x.type,x.id)+'">Detayları gör</button><button class="btn" data-action="pick-film">Başka öner</button></div>'}catch(e){if(out===$('#pick-result'))out.innerHTML=empty(msgFor(e))}}
const parseKey=k=>{const m=/^(movie|tv):(\d+)$/.exec(k||'');return m&&validId(m[2])?[m[1],+m[2]]:null};
function runSearch(q){hideSuggestions();rememberSearch(q);searchFilter='all';searchQuery=q.trim().slice(0,120);clearTimeout(queryTimer);tab='discover';if(location.hash!=='#discover')history.pushState(null,'','#discover');render()}
$('#search-form').addEventListener('submit',e=>{e.preventDefault();runSearch($('#q').value)});
$('#q').addEventListener('input',e=>{clearTimeout(suggestTimer);const q=e.target.value.trim();const seq=++suggestSeq;if(q.length<2){if(!q)showSearchStart();else hideSuggestions();return}suggestTimer=setTimeout(()=>suggestSearch(q,seq),320)});
$('#q').addEventListener('keydown',e=>{if(e.key==='Escape')hideSuggestions()});$('#q').addEventListener('focus',()=>{if($('#q').value.trim().length<2)showSearchStart()});
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#search-form,#search-suggestions'))hideSuggestions()});
window.addEventListener('popstate',()=>{if(suppressPop){suppressPop--;return}if($('#detail').open){closeDialog('#detail',true);return}if(history.state?.sinevuModal){history.back();return}go(location.hash.slice(1),false)});window.addEventListener('hashchange',()=>{if(openFromHash())return;const id=location.hash.slice(1);if(id!==tab)go(id,false)});
function addFromHash(){const m=/^#add\/([a-z0-9_]{3,20})$/.exec(location.hash);if(!m)return false;try{sessionStorage.setItem('sinevu-invite',m[1])}catch{}history.replaceState(null,'',location.pathname+location.search+'#friends');go('friends',false);return true}
function openFromHash(){if(addFromHash()||matchFromHash())return true;const m=/^#open\/(movie|tv):(\d{1,10})$/.exec(location.hash);if(!m)return false;history.replaceState(null,'',location.pathname+location.search+'#'+(tab||'home'));openDetail(m[1],+m[2]);return true}
for(const id of ['#detail','#pick'])$(id).addEventListener('cancel',e=>{e.preventDefault();closeDialog(id)});
$('#detail').addEventListener('click',e=>{if(e.target===$('#detail'))closeDialog('#detail')});$('#pick').addEventListener('click',e=>{if(e.target===$('#pick'))closeDialog('#pick')});
function updateNetwork(){$('#offline').hidden=navigator.onLine}window.addEventListener('online',updateNetwork);window.addEventListener('offline',updateNetwork);updateNetwork();
document.addEventListener('error',e=>{if(e.target instanceof HTMLImageElement&&e.target.src.startsWith('https://image.tmdb.org/')){const im=e.target,par=im.parentElement;if(im.hasAttribute('data-backdrop-fallback')){const fallback=im.dataset.backdropFallback;im.dataset.backdropFallback='';if(fallback&&im.src!==fallback){im.classList.add('backdrop-poster');im.src=fallback;return}par?.classList.add('image-missing');im.style.visibility='hidden';return}if(par?.classList.contains('poster')){const ph=document.createElement('div');ph.className='poster-fallback';ph.textContent=par.parentElement.querySelector('.card-title')?.textContent||'Afiş bulunamadı';im.replaceWith(ph)}else {im.style.visibility='hidden';if(par?.classList.contains('hero'))par.classList.add('image-missing')}}},true);
document.addEventListener('change',e=>{const t=e.target;if(t.matches('[data-episode]')&&detailState){const [season,number]=t.dataset.episode.split('x').map(Number),entry=currentEntry();if(!entry)return;markEpisodes(entry,[{season,number,on:t.checked,runtime:+t.dataset.runtime}]);save();syncEpisodes();if(entry.status==='watched')toast('Yayınlanan bölümler tamamlandı ✓')}});
document.addEventListener('click',async e=>{
 const b=e.target.closest('button,a[data-nav]');if(!b)return;
 if(b.dataset.bioToggle!==undefined){const p=$('#person-bio'),open=p.classList.toggle('open');b.textContent=open?'Daha az göster':'Devamını oku';if(!open)p.scrollIntoView({block:'nearest'});return}
 if(b.dataset.jumpSeasons!==undefined){$('#seasons')?.scrollIntoView({behavior:'smooth',block:'start'});return}
 if(b.dataset.detailTab){switchDetailTab(b.dataset.detailTab);return}
 if(b.dataset.gotoTab){switchDetailTab(b.dataset.gotoTab);$('#detail .detail-tabs')?.scrollIntoView({behavior:'smooth',block:'start'});return}
 if(b.dataset.quick||b.dataset.quickWatch){b.classList.remove('pop');void b.offsetWidth;b.classList.add('pop')}
 if(b.closest('#pv-sheet')&&(b.dataset.open||b.dataset.quickWatch))$('#pv-sheet').close();
 if(b.closest('#pv')&&(b.dataset.open||b.dataset.quickWatch))hidePreview();
 if(b.dataset.heroToggle){toggleHeroAuto();return}
 if(b.dataset.heat){const dt=$('#season-'+b.dataset.heat);if(dt){dt.open=true;dt.scrollIntoView({behavior:'smooth',block:'start'})}return}
 if(b.dataset.homeType){if(b.dataset.homeType!==homeType){homeType=b.dataset.homeType;prefs.homeType=homeType;store.set('izlerim-prefs',prefs);heroIndex=0;render()}return}
 if(b.dataset.epDone){markNextDone(b.dataset.epDone);return}if(b.dataset.trailer){openTrailer(b.dataset.trailer);return}
 if(b.dataset.trailerClose!==undefined){$('#trailer')?.close();return}
 if(b.dataset.newType){newState.type=b.dataset.newType;paintNewRail();return}
 if(b.dataset.newSource){newState.source=b.dataset.newSource==='all'||b.dataset.newSource==='cinema'?b.dataset.newSource:+b.dataset.newSource;paintNewRail();return}
 if(b.dataset.heroPage!==undefined){const v=b.dataset.heroPage;selectHero(v==='prev'?heroIndex-1:v==='next'?heroIndex+1:+v);return}
 if(b.dataset.libLayout){libLayout=b.dataset.libLayout;prefs.libraryLayout=libLayout;store.set('izlerim-prefs',prefs);renderLibrary($('#main'));return}
 if(b.dataset.trackJump){jumpTracking(b.dataset.trackJump);return}
 if(b.dataset.trackPage){changeTrackingPage(+b.dataset.trackPage);return}
 if(b.dataset.trackAlertPage){trackAlertsPage=+b.dataset.trackAlertPage;renderTrackingAlerts();return}
 if(b.dataset.recentDel!==undefined){forgetSearch(b.dataset.recentDel);$('#q').focus();showSearchStart();return}
 if(b.dataset.quickGenre){hideSuggestions();$('#q').value='';searchQuery='';discover={...discover,type:'movie',genre:b.dataset.quickGenre};go('discover');return}
 if(b.dataset.suggestQuery){runSearch(b.dataset.suggestQuery);$('#q').value=b.dataset.suggestQuery;return}
 if(b.dataset.searchFilter){searchFilter=b.dataset.searchFilter;for(const el of $$('[data-search-filter]'))el.classList.toggle('active',el.dataset.searchFilter===searchFilter);if(searchSession)paintSearch(searchSession,searchQuery,$('#discover-output'),searchSession.loading);return}
 if(b.dataset.quickWatch){const item=lib[b.dataset.quickWatch]||catalog.get(b.dataset.quickWatch);if(item){const en=ensureEntry(item),prev=en.status;markStatus(en,'watched');save();const msg=celebrate(en,prev,b);toast(msg?'🎉 '+msg:'İzlendi olarak kaydedildi');render()}return}
 if(b.dataset.nav){e.preventDefault();if($('#v4-dialog').open)$('#v4-dialog').close();if($('#detail').open)closeDialog('#detail');if($('#pick').open)closeDialog('#pick');go(b.dataset.nav);return}
 if(b.dataset.open){hideSuggestions();if($('#v4-dialog')?.open)$('#v4-dialog').close();const p=parseKey(b.dataset.open);if(p){const go=()=>openDetail(...p,!!b.dataset.continue);if(b.closest('.card')&&!$('#detail').open)morphOpen(b,go);else go()}return}
 if(b.dataset.pickOpen){const p=parseKey(b.dataset.pickOpen);closeDialog('#pick');if(p)openDetail(...p);return}
 if(b.dataset.quick){const p=parseKey(b.dataset.quick),item=lib[b.dataset.quick]||catalog.get(b.dataset.quick);if(p&&item)setSaved(item);return}
 if(b.dataset.person){hideSuggestions();showPerson(+b.dataset.person);return}
 if(b.dataset.heatGo){const [sn,n]=b.dataset.heatGo.split('x'),dt=document.getElementById('season-'+sn);if(dt){const go=()=>{const el=dt.querySelector('[data-episode="'+sn+'x'+n+'"]')?.closest('.episode');if(el){el.scrollIntoView({behavior:'smooth',block:'center'});el.classList.add('flash');setTimeout(()=>el.classList.remove('flash'),1600)}else setTimeout(go,300)};if(!dt.open)dt.open=true;go()}return}
 if(b.dataset.calHide){const id=b.dataset.calHide,t=lib[id]?.title||'Yapım';prefs.calHidden=[...new Set([...(prefs.calHidden||[]),id])];store.set('izlerim-prefs',prefs);const ev=$('#calendar-events');if(ev)ev.innerHTML=dateList();toastUndo(t+' takvimden gizlendi',()=>{prefs.calHidden=(prefs.calHidden||[]).filter(x=>x!==id);store.set('izlerim-prefs',prefs);const ev2=$('#calendar-events');if(ev2)ev2.innerHTML=dateList()});return}
 if(b.dataset.calJump){document.getElementById('cal-'+b.dataset.calJump)?.scrollIntoView({behavior:'smooth',block:'start'});return}
 if(b.dataset.df){applyDiscoverChip(b.dataset.df,b.dataset.dv);return}
 if(b.dataset.discoverType){discover={type:b.dataset.discoverType,genre:'',provider:'',min:discover.min,year:discover.year,sort:'popularity.desc',maxRuntime:'',page:1};searchQuery='';render();return}
 if(b.dataset.libFilter){libFilter=b.dataset.libFilter;libPage=1;renderLibrary($('#main'));return}
 if(b.dataset.libType){libType=b.dataset.libType;libPage=1;renderLibrary($('#main'));return}
 if(b.dataset.status&&detailState){const entry=currentEntry();if(entry){const prev=entry.status;markStatus(entry,b.dataset.status);save();drawDetailActions();drawProgress();syncEpisodes();const msg=celebrate(entry,prev,b);toast(msg?'🎉 '+msg:stateText(entry.status)+' olarak kaydedildi');}return}
 if(b.dataset.rating&&detailState){const entry=currentEntry();if(entry){entry.rating=+b.dataset.rating;entry.at=Date.now();save();drawRating();drawDetailActions();toast('Puanın kaydedildi')}return}
 if(b.dataset.seasonRetry&&detailState){const dt=$('#season-'+b.dataset.seasonRetry);if(dt)loadSeason(detailState,dt);return}
 if(b.dataset.seasonAll&&detailState){const sn=+b.dataset.seasonAll,sd=detailState.seasons?.[sn],entry=currentEntry();if(!entry||!sd)return;const checkboxes=[...$('#season-'+sn).querySelectorAll('[data-episode]')].filter(x=>!x.disabled);const all=checkboxes.every(x=>x.checked);const changes=checkboxes.map(x=>({season:sn,number:+x.dataset.episode.split('x')[1],on:!all,runtime:+x.dataset.runtime}));markEpisodes(entry,changes);save();syncEpisodes();toast(all?'Sezon işaretleri kaldırıldı':'Yayınlanan bölümler işaretlendi');return}
 if(b.dataset.ics){const ev=calendarEvents(lib).find(e=>calKey(e)===b.dataset.ics||(!e.movie&&e.id===+b.dataset.ics));if(ev){download('sinevu-'+ev.id+(ev.movie?'-vizyon':'-S'+ev.season+'B'+ev.number)+'.ics',icsEvent(ev),'text/calendar');toast('Takvim dosyası hazır')}return}
 switch(b.dataset.action){
  case 'install-app-legacy':if(installPrompt){await installPrompt.prompt();installPrompt=null;render()}else toast('Tarayıcı menüsünden Ana Ekrana Ekle seçeneğini kullan.');break;
  case 'stremio-import':$('#stremio-file')?.click();break;
  case 'tvtime-import':$('#tvtime-file')?.click();break;
  case 'mubi-import':$('#mubi-file')?.click();break;
  case 'mubi-links':showMubiLinks();break;
  case 'mubi-apply':applyMubi();break;
  case 'mubi-unmatched':if(mubiDraft)download('izlerim-mubi-eslesmeyen.csv','title,year,status,rating,mubi\n'+mubiDraft.unmatched.map(r=>[r.title,r.year,r.status,r.rating||'',r.slug?'https://mubi.com/films/'+r.slug:''].map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\n'),'text/csv');break;
  case 'stremio-apply':applyStremio();break;
  case 'stremio-unmatched':if(importDraft)download('sinevu-eslesmeyen.json',JSON.stringify(importDraft.unmatched.map(r=>({_id:r.imdbId,type:r.type==='tv'?'series':r.type==='movie'?'movie':null,name:r.title,year:r.year,state:{timesWatched:r.status==='watched'?1:0,watched:Object.keys(r.eps).map(k=>r.imdbId+':'+k.replace('x',':'))}}))), 'application/json');break;
  case 'close-v4':importCancel++;importDraft=null;mubiDraft=null;$('#v4-dialog').close();break;
  case 'pair-open':showPair();break;
  case 'pair-export':download('izlerim-ortak-liste.json',JSON.stringify(pairExport(lib),null,2),'application/json');toast('Yalnızca izleyeceğin yapımlar paylaşıldı');break;
  case 'pair-import':$('#partner-file').click();break;
  case 'pair-clear':scopedSet('partner',[]);showPair();break;
  case 'track-refresh':await checkTracking(true);break;
  case 'track-reset':trackView=defaultTrackView();renderTracking($('#main'));jumpTracking('list');break;
  case 'track-read':scopedSet('read',scopedGet('alerts',[]).map(n=>n.id));render();break;
  case 'track-permission':await enableNotifications();break;
  case 'torbox-check':await checkTorbox(b);break;
  case 'torbox-import':$('#torbox-file')?.click();break;
  case 'torbox-clear':personalRows=null;personalStatus='Oturumdaki TorBox sonuçları temizlendi.';personalPartial=false;personalGeneration++;personalBusy=false;renderTracking($('#main'));break;
  case 'torbox-open':closeDialog('#detail');go('tracking');jumpTracking('torbox');break;
  case 'cloud-signin':await cloud.signIn();break;
  case 'cloud-signout':if(!cloudState.pending||confirm('Henüz buluta ulaşmamış değişiklikler bu cihazda bekliyor. Çıkış yapılsın mı?'))await cloud.signOut();break;
  case 'cloud-retry':if(cloud.user){if(!cloud.ready)cloud.switchUser(cloud.user);else cloud.flush()}else cloud.start();break;
  case 'cloud-import':{if(!activeCloudUID||!cloud.ready)break;const guest=loadLibrary(store.get('lib',{}));const count=Object.keys(guest).length;if(!count||!confirm(count+' cihaz kaydı bu Google hesabındaki listeyle birleştirilecek. Devam edilsin mi?'))break;lib=mergeLibrary(lib,guest);save();store.set('izlerim-guest-import:'+activeCloudUID,true);render();toast('Kayıtlar birleştirildi; bulut aktarımı takip ediliyor.');break}
  case 'retry':render();break;
  case 'social-claim':socialClaim();break;
  case 'match-create':matchCreate(b.dataset.type);break;
  case 'match-join':matchJoin($('#match-code')?.value);break;
  case 'match-vote':matchVote(b.dataset.yes==='1');break;
  case 'match-undo':matchUndo();break;
  case 'match-more':matchMore();break;
  case 'match-invite':matchInvite();break;
  case 'match-leave':matchLeave();break;
  case 'social-follow':socialFollow();break;
  case 'social-accept':socialFollow(b.dataset.handle);break;
  case 'social-unfollow':if(b.dataset.uid){await social.unfollow(b.dataset.uid).catch(()=>{});toast('Arkadaş listenden çıkarıldı');render()}break;
  case 'social-invite':socialInvite();break;
  case 'social-disable':if(confirmDisableSocial()){await social.disable().catch(()=>{});toast('Profilin kapatıldı');render()}break;
  case 'social-rename':socialRename();break;
  case 'push-enable':pushEnable();break;
  case 'push-disable':disablePush().then(()=>{toast('Bildirimler kapatıldı');renderPushBox()});break;
  case 'install-app':if(canInstall())installApp();else toast('Tarayıcı menüsünden “Uygulamayı yükle” ya da “Ana ekrana ekle”yi seç');break;
  case 'dna-share':shareDNA();break;
  case 'wrap-share':b.disabled=true;try{await shareWrap()}finally{b.disabled=false}break;
  case 'new-refresh':b.classList.add('spinning');await loadNewReleases(true);b.classList.remove('spinning');toast('Yeni çıkanlar güncellendi');break;
  case 'search-clear':$('#q').value='';searchQuery='';render();break;
  case 'discover-apply':readFilters();fetchDiscovery(renderToken,false);break;
  case 'discover-reset':discover={type:discover.type,genre:'',provider:'',min:'',year:'',sort:'popularity.desc',maxRuntime:'',page:1};render();break;
  case 'shared-retry':{b.disabled=true;b.textContent='Bağlanıyor…';Object.assign(shared,await publicHealth());render();break}
  case 'search-more':if(searchSession&&!searchSession.loading&&!b.disabled){b.disabled=true;b.textContent='Aranıyor…';await searchMedia(searchQuery,renderToken,true)}break;
  case 'discover-more':if(discover.page<discoverPages&&!b.disabled){b.disabled=true;discover.page++;await fetchDiscovery(renderToken,true)}break;
  case 'library-watchlist':libFilter='watchlist';libPage=1;go('library');break;
  case 'library-watched':libFilter='watched';libPage=1;go('library');break;
  case 'library-more':loadMoreLibrary();break;
  case 'library-reset':libFilter=libType='all';libQuery=libRating=libYear='';libSort='recent';libPage=1;renderLibrary($('#main'));break;
  case 'library-watching':libFilter='watching';libPage=1;go('library');break;
  case 'source-check':if(detailState)await checkSources(detailState,true);break;
  case 'close-detail':closeDialog('#detail');break;
  case 'detail-retry':if(detailState)openDetail(detailState.type,detailState.id);break;
  case 'next-episode':switchDetailTab('episodes');if(detailState){const n=nextUnwatched(lib[detailState.k]),dt=n?$('#season-'+n.season):null;if(dt){dt.open=true;setTimeout(()=>{const ep=dt.querySelector('[data-episode="'+n.key+'"]');(ep||dt).scrollIntoView({block:'center',behavior:'smooth'})},120)}else toast('Bu sezonun bilgisi henüz yok.')}break;
  case 'rating-clear':if(detailState&&lib[detailState.k]){lib[detailState.k].rating=0;save();drawRating();toast('Puan kaldırıldı')}break;
  case 'save-note':if(detailState){const entry=currentEntry();if(entry){entry.notes=$('#personal-note').value.trim();entry.at=Date.now();save();drawDetailActions();toast('Notun kaydedildi')}}break;
  case 'delete-entry':if(detailState&&lib[detailState.k]&&confirm('Bu yapımı listenden kaldırmak istediğine emin misin? Bölüm işaretlerin ve notun da kaldırılır.')){delete lib[detailState.k];save();closeDialog('#detail');toast('Listeden kaldırıldı')}break;
  case 'calendar-refresh':if(calendarRefresh){toast('Takvim güncelleniyor');break}if(!hasTMDB()){go('settings');break}b.disabled=true;$('#calendar-state').innerHTML=loader();{const token=renderToken,r=await refreshTracked({force:true});if(tab==='calendar'&&token===renderToken){$('#calendar-state').innerHTML='<p class="notice">'+r.updated+' dizi güncellendi'+(r.failed?' · '+r.failed+' dizi güncellenemedi':'')+'</p>';$('#calendar-events').innerHTML=dateList();b.disabled=false}}break;
  case 'save-keys':{keys={tmdb:$('#kt').value.trim().replace(/^Bearer\s+/i,''),omdb:$('#ko').value.trim(),sg:($('#ks')?.value||'').trim()};if(store.set('keys',keys)){toast('Anahtarlar kaydedildi');$('#key-result').innerHTML='<p class="notice">Kaydedildi. Keşfet veya bağlantıyı kontrol et.</p>'}else toast('Anahtarlar kaydedilemedi.');break}
  case 'test-keys':{const saved={...keys};keys={tmdb:$('#kt').value.trim().replace(/^Bearer\s+/i,''),omdb:$('#ko').value.trim(),sg:($('#ks')?.value||'').trim()};b.disabled=true;const result=$('#key-result');result.innerHTML=loader();try{await tmdb('/configuration',{}, {force:true,requireFresh:true,personal:!!keys.tmdb});let om='';if(keys.omdb){const u=new URL('https://www.omdbapi.com/');u.searchParams.set('apikey',keys.omdb);u.searchParams.set('i','tt0111161');const d=await fetch(u).then(r=>r.json());om=d.Response==='True'?' · OMDb bağlantısı başarılı.':' · OMDb bağlantısı doğrulanamadı.'}result.innerHTML='<p class="notice">TMDB bağlantısı başarılı'+esc(om)+'</p>'}catch(err){result.innerHTML='<p class="notice">'+esc(msgFor(err))+'</p>'}finally{keys=saved;b.disabled=false}break}
  case 'cal-unhide':prefs.calHidden=[];store.set('izlerim-prefs',prefs);render();break;
  case 'stats-refresh':{if(!hasTMDB()){go('settings');break}b.disabled=true;b.textContent='Güncelleniyor…';const initial=renderToken,entries=snapshot().filter(x=>(x.type==='movie'&&x.status==='watched'&&!x.runtime)||(x.type==='tv'&&Object.keys(x.eps).length&&!x.runtime));let done=0;for(let i=0;i<entries.length;i+=4){await Promise.allSettled(entries.slice(i,i+4).map(async en=>{const d=await tmdb('/'+en.type+'/'+en.id);const k=keyOf(en.type,en.id);if(lib[k]){enrich(lib[k],d);done++}}))}save();if(tab==='stats'&&initial===renderToken)renderStats($('#main'));toast(done+' kayıt güncellendi');break}
  case 'export':download('izlerim-yedek-'+todayISO()+'.json',JSON.stringify({format:'izlerim',version:3,createdAt:new Date().toISOString(),library:lib},null,2),'application/json');toast('Yedek hazır; API anahtarları dahil değil');break;
  case 'import':$('#import-file').click();break;
  case 'pick':openPicker();break;
  case 'close-pick':closeDialog('#pick');break;
  case 'pick-film':pickMovie();break;
 }
});
window.addEventListener('storage',e=>{if(e.key==='lib'&&!activeCloudUID&&!$('#detail').open){lib=loadLibrary(store.get('lib',{}));render()}});
// ---- Ambient glow: the current hero artwork, blurred behind the home page ----
function setAmbient(src){let a=$('#ambient');if(!a){a=document.createElement('div');a.id='ambient';a.setAttribute('aria-hidden','true');document.body.prepend(a)}
 if(!src||tab!=='home'){a.classList.remove('on');return}
 const img=new Image();img.alt='';img.decoding='async';img.onload=()=>{if(tab!=='home')return;a.appendChild(img);a.classList.add('on');requestAnimationFrame(()=>requestAnimationFrame(()=>img.classList.add('show')));for(const o of [...a.querySelectorAll('img')].slice(0,-1)){o.classList.remove('show');setTimeout(()=>o.remove(),1300)}};img.src=src}
// ---- Netflix-style preview: hover a card (mouse) or long-press it (touch) ----
let pvTimer=0,pvVideoTimer=0,pvCard=null,pressTimer=0,pressFired=false,pressStart=null;
const pvKeyOf=card=>card?.querySelector('[data-open]')?.dataset.open||'';
function previewMarkup(item,k,sheet){const e=lib[k],art=imgPath(item.backdrop,'w780')||imgPath(item.poster,'w342'),meta=[item.vote?'★ '+Number(item.vote).toFixed(1):'',item.year,item.type==='tv'?'Dizi':'Film'].filter(Boolean).join(' · ');
 return '<div class="pv-media">'+(art?'<img src="'+art+'" alt="">':'')+'<div class="pv-video"></div></div><div class="pv-body"><h3>'+esc(mainTitle(item))+'</h3>'+(titles2(item).sub?'<p class="pv-sub">'+esc(titles2(item).sub)+'</p>':'')+'<div class="pv-meta">'+esc(meta)+'<span class="hero-where pv-where" hidden></span></div>'+(sheet&&item.overview?'<p class="pv-desc">'+esc(item.overview)+'</p>':'')+'<div class="pv-actions"><button class="btn primary small" data-open="'+k+'">Detaylar</button><button class="btn small'+(e?' saved':'')+'" data-quick="'+k+'">'+(e?'✓ Listemde':'+ İzleyeceğim')+'</button>'+(item.type==='movie'&&e?.status!=='watched'?'<button class="btn small" data-quick-watch="'+k+'">✓ İzledim</button>':'')+'</div></div>'}
async function previewExtras(host,item,k,video){const x=await heroExtras(item);if(!host.isConnected||host.dataset.key!==k)return;const w=host.querySelector('.pv-where');if(w&&x.where){w.textContent=x.where;w.hidden=false}
 if(video&&x.trailer&&!matchMedia('(prefers-reduced-motion: reduce)').matches){clearTimeout(pvVideoTimer);pvVideoTimer=setTimeout(()=>{if(!host.isConnected||host.dataset.key!==k)return;const v=host.querySelector('.pv-video');if(v){v.innerHTML='<iframe src="https://www.youtube-nocookie.com/embed/'+x.trailer+'?autoplay=1&mute=1&controls=0&loop=1&playlist='+x.trailer+'&modestbranding=1&playsinline=1&rel=0&enablejsapi=1&origin='+encodeURIComponent(location.origin)+'" title="Fragman önizlemesi" allow="autoplay; encrypted-media" tabindex="-1"></iframe>';const f=v.querySelector('iframe');f.addEventListener('load',()=>{try{f.contentWindow.postMessage(JSON.stringify({event:'listening',id:'pv',channel:'widget'}),'*')}catch{}})}},900)}}
function showPreview(card){const k=pvKeyOf(card),item=lib[k]||catalog.get(k);if(!item||!card.isConnected||document.querySelector('dialog[open]'))return;hidePreview();
 const r=card.getBoundingClientRect(),w=Math.min(Math.max(r.width*1.75,300),360),left=Math.min(Math.max(8,r.left+r.width/2-w/2),innerWidth-w-8),top=Math.max(8,Math.min(r.top-10,innerHeight-360));
 const pv=document.createElement('div');pv.id='pv';pv.className='pv';pv.dataset.key=k;pv.style.cssText='left:'+left+'px;top:'+top+'px;width:'+w+'px';pv.innerHTML=previewMarkup(item,k,false);document.body.appendChild(pv);
 pv.addEventListener('pointerleave',()=>hidePreview());requestAnimationFrame(()=>pv.classList.add('show'));heroClock.stop();previewExtras(pv,item,k,true)}
function hidePreview(){clearTimeout(pvTimer);clearTimeout(pvVideoTimer);pvCard=null;const pv=$('#pv');if(pv){pv.id='';pv.classList.remove('show');setTimeout(()=>pv.remove(),180);if(tab==='home')restartHeroClock()}}
function showSheet(card){const k=pvKeyOf(card),item=lib[k]||catalog.get(k);if(!item)return;let d=$('#pv-sheet');if(!d){d=document.createElement('dialog');d.id='pv-sheet';d.className='dialog pv-sheet';d.setAttribute('aria-label','Hızlı önizleme');document.body.appendChild(d);d.addEventListener('click',e=>{if(e.target===d)d.close()});d.addEventListener('close',()=>{d.innerHTML='';d.dataset.key='';restartHeroClock()})}
 d.dataset.key=k;d.innerHTML='<button class="close-button" aria-label="Kapat" data-sheet-close>×</button>'+previewMarkup(item,k,true);d.showModal();heroClock.stop();try{navigator.vibrate?.(12)}catch{}previewExtras(d,item,k,true)}
const HOVER_PREVIEW=false; // desktop hover popup disabled: it got in the way of clicking
if(HOVER_PREVIEW&&matchMedia('(hover: hover) and (pointer: fine)').matches){
 document.addEventListener('pointerover',e=>{if(e.pointerType!=='mouse')return;const card=e.target.closest('.card');if(!card||card===pvCard||card.closest('.pv'))return;clearTimeout(pvTimer);pvCard=card;pvTimer=setTimeout(()=>{if(pvCard===card&&card.matches(':hover'))showPreview(card)},650)});
 document.addEventListener('pointerout',e=>{if(e.pointerType!=='mouse')return;const card=e.target.closest('.card');if(!card||card.contains(e.relatedTarget))return;if(card===pvCard){clearTimeout(pvTimer);pvCard=null;setTimeout(()=>{const pv=$('#pv');if(pv&&!pv.matches(':hover'))hidePreview()},140)}});
 addEventListener('scroll',()=>{if($('#pv'))hidePreview()},{passive:true,capture:true});
}
document.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')return;const card=e.target.closest('.card');if(!card||e.target.closest('.quick-add,.quick-watch'))return;pressFired=false;pressStart={x:e.clientX,y:e.clientY};clearTimeout(pressTimer);pressTimer=setTimeout(()=>{pressFired=true;pressStart=null;showSheet(card)},480)},{passive:true});
document.addEventListener('pointermove',e=>{if(pressStart&&Math.hypot(e.clientX-pressStart.x,e.clientY-pressStart.y)>10){clearTimeout(pressTimer);pressStart=null}},{passive:true});
for(const t of ['pointerup','pointercancel'])document.addEventListener(t,()=>{clearTimeout(pressTimer);pressStart=null},{passive:true});
document.addEventListener('click',e=>{if(pressFired){pressFired=false;if(e.target.closest('.card')){e.preventDefault();e.stopImmediatePropagation()}}},true);
document.addEventListener('contextmenu',e=>{if(e.target.closest('.card'))e.preventDefault()});
document.addEventListener('click',e=>{if(e.target.closest('[data-sheet-close]'))$('#pv-sheet')?.close()});
addEventListener('message',e=>{if(!/^https:\/\/www\.youtube(-nocookie)?\.com$/.test(e.origin))return;let d;try{d=typeof e.data==='string'?JSON.parse(e.data):e.data}catch{return}const st=d?.info?.playerState;if(st===1){for(const f of document.querySelectorAll('.pv-video iframe'))if(f.contentWindow===e.source)f.parentElement.classList.add('on')}});
// ---- Episode rating heat map (TV detail → Bölümler) ----
let heatSt=null;
function heatFacts(g){if(!g.cols.length)return '';const pick=(x,l)=>x?'<button class="hf" data-heat-go="'+x.season+'x'+x.n+'"><b>'+l+'</b> <span class="ep-score '+x.cls+'">'+x.vote.toFixed(1)+'</span> S'+x.season+' B'+x.n+(x.name&&!/^(episode|bölüm)\s*\d+$|^\d+\.\s*bölüm$/i.test(x.name.trim())?' · '+esc(x.name):'')+'</button>':'';return '<div class="heat-facts">'+pick(g.best,'En iyi')+pick(g.worst,'En zayıf')+'<small>'+(g.src?'Puanlar: <a href="'+esc(g.src)+'" target="_blank" rel="noopener noreferrer">Series Graph</a>':'Puanlar: TMDB izleyicileri')+'</small></div>'}
// Put each episode's score next to it and the season average in the season header.
function paintScores(st){for(const el of $$('[data-season-avg]')){const v=st.seasonAvg?.get(+el.dataset.seasonAvg);el.className='ep-score season-avg '+(v?heatClass(v,99):'na');el.textContent=v?'Ort. '+v.toFixed(1):'';el.hidden=!v}for(const dt of $$('#seasons details')){const sd=st.seasons?.[dt.dataset.season];if(sd&&dt.dataset.loaded)renderSeason(st,dt,sd)}}
function heatMarkup(g){if(!g.cols.length)return empty('Bölüm puanı yok','Bu dizi için henüz yeterli oy bulunmuyor.');
 const cell=(c,e)=>e?'<button class="heat-cell '+e.cls+'" data-heat="'+c.season+'" title="'+esc('S'+c.season+' B'+e.n+(e.name?' · '+e.name:'')+(e.cls==='na'?' · yeterli oy yok':' · '+e.vote.toFixed(1)))+'" aria-label="'+esc('Sezon '+c.season+' bölüm '+e.n+', '+(e.cls==='na'?'puan yok':e.vote.toFixed(1)))+'">'+(e.cls==='na'?'–':e.vote.toFixed(1))+'</button>':'<span class="heat-cell empty" aria-hidden="true"></span>';
 const byN=g.cols.map(c=>new Map(c.eps.map(e=>[e.n,e])));
 let rows='<div class="heat-row heat-head"><span class="heat-label"></span>'+g.cols.map(c=>'<span class="heat-label">S'+c.season+'</span>').join('')+'</div>';
 for(let n=1;n<=g.rows;n++)rows+='<div class="heat-row"><span class="heat-label">B'+n+'</span>'+g.cols.map((c,i)=>cell(c,byN[i].get(n))).join('')+'</div>';
 rows+='<div class="heat-row heat-avg"><span class="heat-label">Ort.</span>'+g.cols.map(c=>'<span class="heat-cell '+(c.avg?heatClass(c.avg,99):'na')+'">'+(c.avg?c.avg.toFixed(1):'–')+'</span>').join('')+'</div>';
 const pick=(x,l)=>x?'<span><b>'+l+'</b> S'+x.season+'B'+x.n+' · '+x.vote.toFixed(1)+(x.name?' · '+esc(x.name):'')+'</span>':'';
 return '<div class="heat-facts">'+pick(g.best,'En iyi:')+pick(g.worst,'En zayıf:')+(g.rows>15?'<button class="link heat-jump" data-jump-seasons>↑ Sezonlara dön</button>':'')+'</div><div class="heat-scroll'+(g.rows>15?' heat-tall':'')+'"><div class="heat-grid" style="--cols:'+g.cols.length+'">'+rows+'</div></div><div class="heat-legend" aria-hidden="true"><span class="heat-cell h4"></span>&lt;5<span class="heat-cell h5"></span>5<span class="heat-cell h6"></span>6<span class="heat-cell h7"></span>7<span class="heat-cell h8"></span>8<span class="heat-cell h9"></span>9+ <small>'+(g.src?'Puanlar: <a href="'+esc(g.src)+'" target="_blank" rel="noopener noreferrer"><img src="https://seriesgraph.com/assets/logo.svg" alt="" width="14" height="14" style="vertical-align:-2px"> Series Graph</a>':'TMDB izleyici puanı')+'</small></div>'}
async function loadHeat(st){const box=$('#ep-heat');if(!box||box.dataset.loaded||box.dataset.loading||!st?.data)return;box.dataset.loading='1';box.innerHTML=skeletonHeat();
 const list=(st.data.seasons||[]).filter(s=>+s.season_number>0&&+s.episode_count>0).slice(0,30).map(s=>+s.season_number),out=[];
 for(let i=0;i<list.length;i+=4){const part=await Promise.allSettled(list.slice(i,i+4).map(n=>st.seasons?.[n]?Promise.resolve(st.seasons[n]):tmdb('/tv/'+st.id+'/season/'+n,{},{ttl:8*3600e3})));if(st.token!==detailToken||!box.isConnected)return;part.forEach((r,j)=>{if(r.status==='fulfilled'){const n=list[i+j];st.seasons||={};st.seasons[n]=r.value;out.push({season:n,episodes:r.value.episodes||[]})}})}
 delete box.dataset.loading;box.dataset.loaded='1';const sg=await seriesGraph(st.id);if(st.token!==detailToken||!box.isConnected)return;let g;if(sg){const m=new Map(sg.episodes.map(e=>[e.season+'x'+e.episode,e]));const mapped=out.map(c=>({season:c.season,episodes:c.episodes.map(e=>{const r=m.get(c.season+'x'+e.episode_number);return r?{...e,vote_average:+r.rating,vote_count:+r.votes}:{...e,vote_average:0,vote_count:0}})}));g=heatGrid(mapped,{today:todayISO()});if(g.cols.length)g.src=sg.url}if(!g||!g.cols.length)g=heatGrid(out,{today:todayISO()});
 st.epScore=new Map();st.seasonAvg=new Map();for(const c of g.cols){if(c.avg)st.seasonAvg.set(c.season,c.avg);for(const e of c.eps)st.epScore.set(c.season+'x'+e.n,e)}paintScores(st);
 box.innerHTML=out.length?heatFacts(g)+(!keys.sg&&!shared.seriesgraph&&!g.cols.length?'<p class="notice">TMDB’de bu dizi için bölüm oyu yok. Ayarlar’a Series Graph anahtarı eklersen puanlar oradan gelir.</p>':''):'<p class="notice">Bölüm puanları yüklenemedi.</p>'}
async function seriesGraph(id){if(!keys.sg&&!shared.seriesgraph)return null;const ck='sg:'+id,c=store.get(ck,null);if(c&&Date.now()-c.t<12*3600e3)return c.d;try{let r=null;if(shared.seriesgraph){try{r=await sharedFetch('seriesgraph',{id})}catch{r=null}}if((!r||!r.ok)&&keys.sg)r=await fetch('https://api.seriesgraph.com/v1/shows/'+encodeURIComponent(id)+'/episodes',{headers:{'X-API-Key':keys.sg,Accept:'application/json'}});if(!r||!r.ok)return null;const j=await r.json();const d={url:String(j.attribution?.url||'https://seriesgraph.com/show/'+id),episodes:(Array.isArray(j.episodes)?j.episodes:[]).filter(e=>+e.season>0&&+e.episode>0&&+e.rating>0).map(e=>({season:+e.season,episode:+e.episode,rating:+e.rating,votes:+e.votes||0}))};if(!d.episodes.length)return null;store.set(ck,{t:Date.now(),d});return d}catch{return null}}
async function loadMissed(token){const box=$('#home-missed');if(!box)return;const entries=snapshot(),types=homeType==='all'?['movie','tv']:[homeType];
 const jobs=types.flatMap(t=>favoriteGenres(entries,t,2).map(g=>({t,g})));if(!jobs.length)return;
 const names={};const res=await Promise.allSettled(jobs.map(j=>tmdb('/discover/'+j.t,{with_genres:String(j.g),sort_by:'vote_average.desc','vote_count.gte':j.t==='movie'?'3000':'800',page:'1'},{ttl:864e5})));
 try{for(const t of types){const gl=await tmdb('/genre/'+t+'/list',{}, {ttl:864e5});for(const g of gl?.genres||[])names[g.id]=g.name}}catch{}
 if(token!==renderToken||!box.isConnected)return;
 const lists=res.map((r,i)=>r.status==='fulfilled'?fromResults(r.value,jobs[i].t):[]),picks=missedPicks(lists,lib,20);if(!picks.length)return;
 const label=[...new Set(jobs.map(j=>names[j.g]).filter(Boolean))].slice(0,3).join(', ');
 box.innerHTML=rail('Kaçırdığın en iyiler',picks,label?'<span class="muted">'+esc(label)+' sevdiğin için</span>':'')}
const skeletonHeat=()=>'<div class="heat-skeleton">'+'<span class="sk"></span>'.repeat(24)+'</div>';
// ---- Year in review: "Senin 2026'n" ----
function wrapYear(){const d=new Date();return d.getMonth()===0&&d.getDate()<20?d.getFullYear()-1:d.getFullYear()}
function wrapMarkup(){const w=yearWrap(Object.values(lib),wrapYear());if(!w.titles)return '<section class="wrap section"><div class="wrap-card w-intro"><small>'+w.year+' özetin</small><strong>Henüz kayıt yok</strong><p>İzlediğin filmleri ve bölümleri işaretledikçe yıl özetin burada oluşacak.</p></div></section>';
 const poster=p=>p?image(p,'w342','wrap-poster'):'',max=Math.max(1,...w.months);
 const cards=[
  '<div class="wrap-card w-intro"><small>'+w.year+' özetin</small><strong class="wrap-big">'+w.hours+' <em>saat</em></strong><p>'+w.movies+' film · '+w.episodes+' bölüm · '+w.titles+' yapım</p></div>',
  w.topGenre?'<div class="wrap-card w-genre"><small>En çok izlediğin tür</small><strong class="wrap-big">'+esc(w.topGenre)+'</strong><p>Bu yıl ekranda en çok bu türle buluştun.</p></div>':'',
  w.topShow?'<div class="wrap-card w-show">'+poster(w.topShow.poster)+'<div><small>Yılın dizisi</small><strong>'+esc(w.topShow.title)+'</strong><p>'+w.topShow.count+' bölüm izledin.</p></div></div>':'',
  w.topRated?'<div class="wrap-card w-rated">'+poster(w.topRated.poster)+'<div><small>En yüksek puanın</small><strong>'+esc(w.topRated.title)+'</strong><p>'+w.topRated.rating+'/10</p></div></div>':'',
  w.busiest>=0?'<div class="wrap-card w-month"><small>En yoğun ayın</small><strong class="wrap-big">'+MONTHS_TR[w.busiest]+'</strong><div class="wrap-bars" aria-hidden="true">'+w.months.map((m,i)=>'<span class="'+(i===w.busiest?'on':'')+'" style="height:'+Math.max(4,m/max*100)+'%"></span>').join('')+'</div></div>':'',
  w.first?'<div class="wrap-card w-arc"><small>Yolculuğun</small><p class="wrap-arc">Yıla <b>'+esc(w.first)+'</b> ile başladın, şimdilik <b>'+esc(w.last)+'</b> ile devam ediyorsun.</p></div>':''
 ].filter(Boolean);
 return '<section class="wrap section" aria-label="Yıl özeti"><div class="section-head"><h2>'+w.year+' özetin</h2><button class="btn small primary" data-action="wrap-share">Paylaş</button></div><div class="wrap-rail">'+cards.join('')+'</div></section>'}
function loadImg(src){return new Promise(r=>{if(!src)return r(null);const i=new Image();i.crossOrigin='anonymous';i.onload=()=>r(i);i.onerror=()=>r(null);i.src=src})}
function dnaSvg(d,size=300){const c=size/2,r=size*.34,n=d.axes.length,ring=k=>radarPoints(Array(n).fill(k),c,c,r).map(p=>p.join(',')).join(' ');
 const pts=radarPoints(d.axes.map(a=>Math.max(.08,a.value)),c,c,r),labels=radarPoints(Array(n).fill(1.22),c,c,r);
 return '<svg class="dna-svg" viewBox="0 0 '+size+' '+size+'" role="img" aria-label="Tür haritası: '+esc(d.axes.map(a=>a.name).join(', '))+'">'+[.33,.66,1].map(k=>'<polygon class="dna-ring" points="'+ring(k)+'"/>').join('')+radarPoints(Array(n).fill(1),c,c,r).map(p=>'<line class="dna-axis" x1="'+c+'" y1="'+c+'" x2="'+p[0]+'" y2="'+p[1]+'"/>').join('')+'<polygon class="dna-shape" points="'+pts.map(p=>p.join(',')).join(' ')+'"/>'+pts.map((p,i)=>'<circle class="dna-dot" style="--i:'+i+'" cx="'+p[0]+'" cy="'+p[1]+'" r="4"/>').join('')+labels.map((p,i)=>'<text class="dna-label" x="'+p[0]+'" y="'+p[1]+'" text-anchor="'+(Math.abs(p[0]-c)<8?'middle':p[0]<c?'end':'start')+'" dominant-baseline="middle">'+esc(d.axes[i].name)+'</text>').join('')+'</svg>'}
function dnaMarkup(){const d=genreDNA(Object.values(lib));if(!d.axes.length)return '';return '<section class="dna"><div class="dna-text"><span class="dna-kicker">Sinema DNA’n</span><h2>'+esc(d.title)+'</h2><p>'+esc(d.line)+'</p><small>'+d.total+' yapımdaki izleme ve puanlarına göre</small><button class="btn" data-action="dna-share">Paylaş</button></div><div class="dna-chart">'+dnaSvg(d)+'</div></section>'}
async function shareDNA(){const d=genreDNA(Object.values(lib));if(!d.axes.length)return;const c=document.createElement('canvas');c.width=1080;c.height=1350;const x=c.getContext('2d');
 const g=x.createLinearGradient(0,0,1080,1350);g.addColorStop(0,'#1b1530');g.addColorStop(1,'#0d1118');x.fillStyle=g;x.fillRect(0,0,1080,1350);
 const T=(t,y,size,col,weight=700)=>{x.font=weight+' '+size+'px Inter, system-ui, sans-serif';x.textAlign='center';x.fillStyle=col;x.fillText(t,540,y)};
 T('SİNEMA DNA’N',150,36,'#fa594d',800);T(d.title,250,84,'#ffffff',800);T(d.line,320,36,'#c9d1dc',500);
 const cx=540,cy=760,r=300,n=d.axes.length,P=v=>radarPoints(v,cx,cy,r);x.lineWidth=2;
 for(const k of [.33,.66,1]){x.strokeStyle='#ffffff26';x.beginPath();P(Array(n).fill(k)).forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p));x.closePath();x.stroke()}
 const pts=P(d.axes.map(a=>Math.max(.08,a.value)));x.fillStyle='#fa594d55';x.strokeStyle='#fa594d';x.lineWidth=6;x.beginPath();pts.forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p));x.closePath();x.fill();x.stroke();
 x.font='600 34px Inter, system-ui, sans-serif';x.fillStyle='#e8edf4';x.textBaseline='middle';P(Array(n).fill(1.2)).forEach((p,i)=>{x.textAlign=Math.abs(p[0]-cx)<10?'center':p[0]<cx?'right':'left';x.fillText(d.axes[i].name,p[0],p[1])});x.textBaseline='alphabetic';
 T('baturayatis.github.io/film',1290,30,'#ffffff88',600);
 let blob=null;try{blob=await new Promise(r=>c.toBlob(r,'image/png'))}catch{}if(!blob){toast('Görsel oluşturulamadı');return}
 const file=new File([blob],'sinevu-dna.png',{type:'image/png'});
 try{if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:'Sinema DNA’m · Sinevu'});return}}catch(e){if(e?.name==='AbortError')return}
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);toast('Görsel indirildi')}
async function shareWrap(){const w=yearWrap(Object.values(lib),wrapYear()),c=document.createElement('canvas');c.width=1080;c.height=1920;const x=c.getContext('2d');
 const g=x.createLinearGradient(0,0,1080,1920);g.addColorStop(0,'#2a1d4d');g.addColorStop(.55,'#141a26');g.addColorStop(1,'#3b2a10');x.fillStyle=g;x.fillRect(0,0,1080,1920);
 const show=await loadImg(imgPath(w.topShow?.poster||w.topRated?.poster,'w500'));if(show){x.save();x.globalAlpha=.9;x.shadowColor='#000a';x.shadowBlur=60;const pw=520,ph=780;x.drawImage(show,(1080-pw)/2,560,pw,ph);x.restore()}
 const T=(t,y,size,color='#fff',weight=800)=>{x.fillStyle=color;x.font=weight+' '+size+'px Inter, system-ui, sans-serif';x.textAlign='center';let s=String(t);while(x.measureText(s).width>960&&s.length>3)s=s.slice(0,-2)+'…';x.fillText(s,540,y)};
 T('Sinevu',130,44,'#fa594d',800);T(''+w.year+' özetin',220,72);T(w.hours+' saat',400,150,'#fa594d',900);T(w.movies+' film · '+w.episodes+' bölüm',490,48,'#dfe6f0',600);
 if(w.topShow)T('Yılın dizisi: '+w.topShow.title,1440,48);if(w.topGenre)T('En sevdiğin tür: '+w.topGenre,1530,44,'#dfe6f0',600);if(w.busiest>=0)T('En yoğun ay: '+MONTHS_TR[w.busiest],1610,44,'#dfe6f0',600);if(w.topRated)T('En yüksek puan: '+w.topRated.title+' · '+w.topRated.rating+'/10',1690,40,'#dfe6f0',600);
 T('baturayatis.github.io/film',1850,34,'#ffffff99',600);
 let blob=null;try{blob=await new Promise(r=>c.toBlob(r,'image/png'))}catch{}
 if(!blob){toast('Görsel oluşturulamadı');return}
 const file=new File([blob],'sinevu-'+w.year+'.png',{type:'image/png'});
 try{if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:''+w.year+' özetin · Sinevu'});return}}catch(e){if(e?.name==='AbortError')return}
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);toast('Görsel indirildi')}
// ---- Upcoming episodes with a live countdown (home) ----
function upcomingEpisodes(){const today=todayISO(),limit=new Date(Date.now()+30*864e5).toISOString().slice(0,10);return calendarEvents(lib).filter(e=>!e.movie&&e.date>=today&&e.date<=limit).slice(0,12)}
function upcomingMarkup(){const ev=upcomingEpisodes();if(!ev.length)return '';
 return '<section class="section cd-section"><div class="section-head"><h2>Yaklaşan bölümler</h2><button class="link" data-nav="calendar">Takvim</button></div><div class="cd-rail">'+ev.map(e=>{const c=countdown(e.date);return '<button class="cd-card'+(c.today?' today':'')+'" data-open="tv:'+e.id+'">'+(e.poster?image(e.poster,'w185','cd-poster'):'<span class="cd-poster"></span>')+'<span class="cd-body"><b>'+esc(mainTitle(e))+'</b><span class="cd-ep">S'+e.season+' · B'+e.number+(e.name&&!e.premiere?' · '+esc(e.name):e.premiere?' · Sezon başlangıcı':'')+'</span><span class="cd-time" data-countdown="'+esc(e.date)+'">'+(c.today?'':'<i>⏱</i> ')+esc(c.label)+'</span></span></button>'}).join('')+'</div></section>'}
setInterval(()=>{for(const el of document.querySelectorAll('[data-countdown]')){const c=countdown(el.dataset.countdown);el.innerHTML=(c.today||c.past?'':'<i>⏱</i> ')+esc(c.past?'Yayınlandı':c.label);el.closest('.cd-card')?.classList.toggle('today',c.today)}},30e3);
// ---- Film series (collection) in movie detail ----
async function loadCollection(st){const c=st.data?.belongs_to_collection,box=$('#collection-box');if(!c||!box)return;box.innerHTML=skeletonRail(5);
 try{const q=collectionQuery(c.name)||st.data.title||'',r=await tmdb('/search/movie',{query:q,include_adult:'false'},{ttl:7*864e5});if(st.token!==detailToken)return;
  const cands=(r.results||[]).filter(x=>x.poster_path&&x.id!==st.id).slice(0,12),parts=[st.data];
  for(let i=0;i<cands.length;i+=4){const got=await Promise.allSettled(cands.slice(i,i+4).map(x=>tmdb('/movie/'+x.id,{},{ttl:7*864e5})));if(st.token!==detailToken)return;for(const g of got)if(g.status==='fulfilled'&&g.value?.belongs_to_collection?.id===c.id)parts.push(g.value)}
  if(parts.length<2||!box.isConnected){box.innerHTML='';return}
  parts.sort((a,b)=>String(a.release_date||'9999').localeCompare(String(b.release_date||'9999')));
  const items=fromResults({results:parts},'movie'),seen=items.filter(x=>lib[keyOf('movie',x.id)]?.status==='watched').length;
  box.innerHTML='<section class="section collection"><div class="section-head"><h3>'+esc(c.name||'Seri')+'</h3><span class="muted">'+seen+'/'+items.length+' izledin</span></div><div class="progress collection-bar"><span style="width:'+(seen/items.length*100)+'%"></span></div><div class="rail collection-rail">'+items.map((x,i)=>'<div class="coll-item'+(x.id===st.id?' current':'')+'"><span class="coll-no">'+(i+1)+'</span>'+card(x)+'</div>').join('')+'</div></section>'
 }catch{if(box.isConnected)box.innerHTML=''}}
// ---- Scroll reveal: sections glide in as they enter the screen ----
const revealObs='IntersectionObserver' in window?new IntersectionObserver(es=>{for(const x of es)if(x.isIntersecting){x.target.classList.add('in');revealObs.unobserve(x.target)}},{rootMargin:'0px 0px -6% 0px'}):null;
new MutationObserver(()=>{for(const sec of document.querySelectorAll('#main .section:not(.rv):not(.sk-section)')){sec.classList.add('rv');if(revealObs)revealObs.observe(sec);else sec.classList.add('in')}}).observe($('#main'),{childList:true,subtree:true});
async function start(){installRailArrows();installEdgeSwipe({target:()=>[...document.querySelectorAll('dialog[open]')].at(-1)||$('#main'),onBack:()=>{const z=document.querySelector('dialog.poster-zoom[open]');if(z){z.close();return}if($('#detail').open){closeDialog('#detail');return}const other=document.querySelector('dialog[open]');if(other){other.close();return}history.back()}});if(PUBLIC_API_URL){$('#main').innerHTML=loader();Object.assign(shared,await publicHealth())}appStarted=true;const deep=/^#(open|add|match)\//.test(location.hash)?location.hash:'';go(deep?'home':(location.hash.slice(1)||'home'),false);if(deep){history.replaceState(null,'',location.pathname+location.search+deep);setTimeout(openFromHash,400)}setTimeout(()=>{if(typeof Notification!=='undefined'&&Notification.permission==='granted')syncPush(snapshot())},6000);cloud.start();setTimeout(()=>checkTracking(false),2500);trackingTimer=setInterval(()=>{if(!document.hidden)checkTracking(false)},20*60e3)}
let installPrompt=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e});
$('#track-shortcut').innerHTML=ico('bell');
$('#settings-shortcut').innerHTML=ico('settings');
function hideSuggestions(){suggestSeq++;clearTimeout(suggestTimer);const box=$('#search-suggestions');if(box){box.hidden=true;box.innerHTML=''}}
async function suggestSearch(q,seq){
 const box=$('#search-suggestions');if(!box||seq!==suggestSeq)return;
 const term=splitSearch(q).title;
 let rows=snapshot().filter(x=>titleScore(term,x.title)>=480||titleScore(term,x.originalTitle)>=480).slice(0,5),people=[];
 function show(){if(seq!==suggestSeq||$('#q').value.trim()!==q)return;
  const personRow=x=>'<button class="suggest-row suggest-person" data-person="'+(+x.id)+'">'+(image(x.profile_path,'w185')||'<span class="suggest-placeholder">👤</span>')+'<span><b>'+esc(x.name)+'</b><small>'+(x.known_for_department==='Directing'?'Yönetmen':'Oyuncu')+((x.known_for||[]).length?' · '+esc((x.known_for||[]).slice(0,2).map(k=>k.title||k.name).filter(Boolean).join(', ')):'')+'</small></span></button>';
  // Titles first; a person goes on top only when the whole name is typed and no title matches that well.
  const bestTitle=Math.max(0,...rows.map(x=>Math.max(titleScore(term,x.title||''),titleScore(term,x.originalTitle||'')))),starFirst=people.length&&titleScore(term,people[0].name)>=880&&bestTitle<880;
  box.hidden=false;box.innerHTML='<div class="suggest-title">Arama önerileri</div>'+(starFirst?people.slice(0,3).map(personRow).join(''):'')+rows.slice(0,starFirst?5:8).map(x=>'<button class="suggest-row" data-open="'+keyOf(x.type,x.id)+'">'+(image(x.poster,'w185')||'<span class="suggest-placeholder">▶</span>')+'<span><b>'+esc(mainTitle(x))+'</b><small>'+(titles2(x).sub?esc(titles2(x).sub)+' · ':'')+esc(x.year||'')+' · '+(x.type==='tv'?'Dizi':'Film')+'</small></span></button>').join('')+(!starFirst?people.slice(0,2).map(personRow).join(''):'')+'<button class="suggest-all" data-suggest-query="'+esc(q)+'">“'+esc(q)+'” için tüm sonuçları gör →</button>';
 }
 show();if(!hasTMDB())return;
 try{const [res,pr]=await Promise.all([Promise.allSettled([tmdb('/search/movie',{query:term,include_adult:'false'},{ttl:300000}),tmdb('/search/tv',{query:term,include_adult:'false'},{ttl:300000})]),term.length>=3?tmdb('/search/person',{query:term,include_adult:'false'},{ttl:300000}).catch(()=>null):null]);people=(pr?.results||[]).filter(x=>!x.adult&&validId(x.id)&&titleScore(term,x.name||'')>=480).sort((a,b)=>(b.popularity||0)-(a.popularity||0));
 if(seq!==suggestSeq)return;const candidates=rankSearchRows(q,res.flatMap((x,i)=>x.status==='fulfilled'?(x.value.results||[]).filter(r=>!r.adult).map(r=>({...r,media_type:i?'tv':'movie'})):[]));rows=[...new Map([...rows,...fromResults({results:candidates})].map(x=>[keyOf(x.type,x.id),x])).values()];const band=x=>Math.floor(Math.max(titleScore(term,x.title||''),titleScore(term,x.originalTitle||''))/100);rows=rows.map((x,i)=>[x,i]).sort((a,b)=>band(b[0])-band(a[0])||a[1]-b[1]).map(a=>a[0]);show()}catch{}
}
function v4Dialog(title,body){$('#v4-body').innerHTML='<div class="v4-panel"><button class="close-button" data-action="close-v4" aria-label="Kapat">×</button><h2 id="v4-title">'+esc(title)+'</h2>'+body+'</div>';openDialog('#v4-dialog')}
$('#v4-dialog').addEventListener('close',()=>{importCancel++;importDraft=null;mubiDraft=null});
async function resolveStremio(row){
 const existing=snapshot().find(e=>e.imdbId===row.imdbId&&(!row.type||e.type===row.type));if(existing)return cleanEntry({...existing,...row,type:existing.type,id:existing.id,title:existing.title,poster:existing.poster,originalTitle:existing.originalTitle,eps:row.eps});
 let item=null,resolvedType=row.type;
 if(findSupported){try{const found=await tmdb('/find/'+row.imdbId,{external_source:'imdb_id'},{ttl:864e5});
  const movie=found.movie_results?.find(x=>!x.adult&&validId(x.id)),tv=found.tv_results?.find(x=>!x.adult&&validId(x.id));
  if(row.type==='movie'){item=movie;resolvedType='movie'}else if(row.type==='tv'){item=tv;resolvedType='tv'}else if(movie&&!tv){item=movie;resolvedType='movie'}else if(tv&&!movie){item=tv;resolvedType='tv'}
 }catch(e){if(e.status===400||e.status===404)findSupported=false;else throw e}}
 // Older proxy deployments: title search with explicit IMDb verification, never speculative matches.
 let title=row.title;
 if(!item&&!title&&row.type){try{const r=await fetch('https://v3-cinemeta.strem.io/meta/'+(row.type==='tv'?'series':'movie')+'/'+row.imdbId+'.json',{credentials:'omit',signal:AbortSignal.timeout(8000)});if(r.ok)title=(await r.json()).meta?.name||''}catch{}}
 if(!item&&title.length>=2){
  for(const type of row.type?[row.type]:['movie','tv']){
   const res=await tmdb('/search/'+type,{query:title.slice(0,120),language:'en-US',include_adult:'false'},{ttl:864e5});
   const candidates=rankSearchRows(title+(row.year?' '+row.year:''),(res.results||[]).filter(x=>!x.adult&&validId(x.id))).slice(0,4);
   for(const c of candidates){const d=await tmdb('/'+type+'/'+c.id,{append_to_response:'external_ids'},{ttl:864e5});if(d.external_ids?.imdb_id===row.imdbId||d.imdb_id===row.imdbId){item=d;resolvedType=type;break}}
   if(item)break;
  }
 }
 if(!item||!resolvedType)return null;
 const m=normalizeMedia(item,resolvedType);if(!m)return null;const e=cleanEntry({...m,status:row.status,eps:row.eps,at:row.at,watchedAt:row.watchedAt,imdbId:row.imdbId});
 return e;
}
async function resolveTVTimeShow(s){
 if(s.tvdb){try{const f=await tmdb('/find/'+s.tvdb,{external_source:'tvdb_id'},{ttl:864e5});const tv=f.tv_results?.find(x=>validId(x.id));if(tv)return tv}catch(e){if(e.status===429)throw e}}
 if((s.name||'').length<2)return null;
 const q=s.name.replace(/\s*\((US|UK|IT|TR|\d{4})\)\s*$/i,'').trim();
 const res=await tmdb('/search/tv',{query:q.slice(0,120),language:'en-US',include_adult:'false'},{ttl:864e5});
 const rows=(res.results||[]).filter(x=>validId(x.id));const fold=t=>String(t||'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
 return rows.find(x=>fold(x.name)===fold(q)||fold(x.original_name)===fold(q))||rows[0]||null;
}
async function resolveTVTimeMovie(m){
 const params={query:m.name.slice(0,120),language:'en-US',include_adult:'false'};if(m.year)params.primary_release_year=String(m.year);
 let res=await tmdb('/search/movie',params,{ttl:864e5});if(!res.results?.length&&m.year){delete params.primary_release_year;res=await tmdb('/search/movie',params,{ttl:864e5})}
 const fold=t=>String(t||'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');const rows=(res.results||[]).filter(x=>validId(x.id));
 return rows.find(x=>fold(x.title)===fold(m.name)||fold(x.original_title)===fold(m.name))||rows[0]||null;
}
async function prepareTVTime(fileList){
 const uid=activeCloudUID,gen=++importCancel;importDraft=null;let files={};
 try{for(const f of fileList){if(f.size>200*1024*1024)throw Error('big');if(/\.zip$/i.test(f.name)||f.type.includes('zip'))Object.assign(files,await unzip(await f.arrayBuffer()));else files[f.name]=await f.text()}}catch{toast('TV Time dosyası okunamadı. TV Time’ın e-postayla gönderdiği ZIP dosyasını ya da içindeki CSV’leri seç.');return}
 const data=readTVTime(files),items=[...data.shows.map(x=>({kind:'tv',x})),...data.movies.map(x=>({kind:'movie',x}))];
 if(gen!==importCancel||uid!==activeCloudUID)return;
 if(!items.length){v4Dialog('TV Time dosyası boş','<p class="notice">Dosyada dizi veya film kaydı bulunamadı. Mevcut Sinevu listene dokunulmadı.</p><p>TV Time verisinin tamamını içeren ZIP dosyasını (veya içindeki <b>tracking-prod-records</b> ve <b>seen_episode</b> CSV dosyalarını) seç.</p><div class="actions"><button class="btn" data-action="close-v4">Kapat</button></div>');return}
 v4Dialog('TV Time aktarımı','<p class="notice">'+data.shows.length+' dizi ve '+data.movies.length+' film bulundu. Önce eşleştirilecek, sonra önizleme gösterilecek.</p><div class="progress import-progress"><span id="import-bar" style="width:0%"></span></div><p id="import-status" role="status">Eşleştiriliyor…</p><p class="muted">Büyük listeler birkaç dakika sürebilir. Pencereyi kapatırsan aktarım yapılmaz.</p><button class="btn" data-action="close-v4">İptal</button>');
 const entries=[],unmatched=[];let done=0,i=0;
 const worker=async()=>{while(i<items.length){const it=items[i++];if(gen!==importCancel||!$('#v4-dialog').open)return;
  try{if(it.kind==='tv'){const tv=await resolveTVTimeShow(it.x);if(tv){const eps=it.x.eps,has=Object.keys(eps).length;entries.push({...normalizeMedia(tv,'tv'),type:'tv',id:tv.id,status:has?'watching':'watchlist',eps,at:it.x.lastAt||Date.now()})}else unmatched.push(it.x.name)}
   else{const mv=await resolveTVTimeMovie(it.x);if(mv)entries.push({...normalizeMedia(mv,'movie'),type:'movie',id:mv.id,status:it.x.status,watchedAt:it.x.status==='watched'?(it.x.at||Date.now()):0,at:it.x.at||Date.now()});else unmatched.push(it.x.name)}}
  catch(e){unmatched.push(it.x.name);if(e?.status===429)await new Promise(r=>setTimeout(r,4000))}
  done++;if($('#import-bar')){$('#import-bar').style.width=Math.round(done/items.length*100)+'%';$('#import-status').textContent=done+' / '+items.length+' · '+entries.length+' eşleşti'}
  await new Promise(r=>setTimeout(r,250))}};
 await Promise.all([worker(),worker(),worker()]);
 if(gen!==importCancel||uid!==activeCloudUID||!$('#v4-dialog').open)return;
 importDraft={uid,entries,unmatched:[],parsed:null};const merge=mergeImported(lib,entries);
 v4Dialog('TV Time aktarımını kontrol et','<div class="tiles"><div class="tile accent"><strong>'+merge.added+'</strong><span>Yeni kayıt</span></div><div class="tile"><strong>'+merge.merged+'</strong><span>Mevcut kayıt korunacak</span></div><div class="tile"><strong>'+unmatched.length+'</strong><span>Eşleştirilemedi</span></div></div><p class="muted">İzlediğin bölümler ve filmler aktarılır. Mevcut durumların, puanların ve notların değişmez.</p>'+(unmatched.length?'<details><summary>Eşleştirilemeyenler</summary><p class="muted">'+unmatched.slice(0,200).map(esc).join(', ')+'</p></details>':'')+'<div class="actions"><button class="btn primary" data-action="stremio-apply">Sinevu’ya ekle</button><button class="btn" data-action="close-v4">Vazgeç</button></div>');
}
async function prepareStremio(file){
 const isArchive=/\.webarchive$/i.test(file.name)||file.type==='application/x-webarchive';const limit=isArchive?150:20;
 if(file.size>limit*1024*1024){toast('Dosya çok büyük (en fazla '+limit+' MB).');return}
 const uid=activeCloudUID,gen=++importCancel;importDraft=null;
 let parsed;try{if(isArchive)parsed=parseStremioWebArchive(await file.arrayBuffer());else{const text=await file.text();if(/\.(html?|txt)$/i.test(file.name))parsed=parseStremioLinks(text);else parsed=parseStremio(JSON.parse(text.replace(/^\uFEFF/,'')))}}catch{toast('Geçerli Stremio JSON, Safari Web Arşivi veya kütüphane HTML dosyası seç.');return}
 if(gen!==importCancel||uid!==activeCloudUID)return;
 if(!parsed.rows.length){v4Dialog('Stremio dosyası eksik','<p class="notice">Dosyadan film veya dizi kimliği okunamadı. Stremio dışa aktarımı eksik olabilir. Mevcut Sinevu listene dokunulmadı.</p><p>Stremio kütüphanesini aç ve tüm listeyi yüklemek için sonuna kadar kaydır. Safari’de ⌘S → Web Arşivi, Chrome’da ⌘S / Ctrl+S → Web sayfası, tamamı olarak kaydet. Oluşan dosyayı Stremio’dan aktar düğmesinden aç.</p><div class="actions"><a class="btn primary" href="https://web.stremio.com/#/library" target="_blank" rel="noopener noreferrer">Stremio kütüphanesini aç ↗</a><button class="btn" data-action="close-v4">Kapat</button></div>');return}
 const entries=[],unmatched=[];v4Dialog('Stremio aktarımı','<p class="notice">'+parsed.rows.length+' farklı yapım bulundu. '+parsed.duplicates+' tekrar birleştirildi. Mevcut kayıtlar değişmeden önce önizleme gösterilecek.</p>'+(parsed.missingMetadata?'<p class="muted">'+parsed.missingMetadata+' kaydın türü/izleme bilgisi eksik; IMDb kimliğiyle eşleştirilecek, bilinmeyen ilerleme tahmin edilmeyecek.</p>':'')+(parsed.duplicates>0&&parsed.rawCount>=3&&parsed.rows.length<=Math.max(1,Math.floor(parsed.rawCount/3))?'<p class="notice">Dikkat: Dosya aynı yapımları tekrar tekrar içeriyor. Stremio dışa aktarım hatası olabilir. Gerçek kütüphanen eksikse HTML yöntemiyle tekrar aktar.</p>':'')+'<div class="progress import-progress"><span id="import-bar" style="width:0%"></span></div><p id="import-status" role="status">IMDb kimlikleri eşleştiriliyor…</p><p class="muted">Çok büyük listeler birkaç dakika sürebilir. Bu pencereyi kapatırsan aktarım yapılmaz.</p><button class="btn" data-action="close-v4">İptal</button>');
 for(let i=0;i<parsed.rows.length;i++){
  if(gen!==importCancel||uid!==activeCloudUID||!$('#v4-dialog').open)return;
  const row=parsed.rows[i];try{const entry=await resolveStremio(row);if(entry)entries.push(entry);else unmatched.push(row)}catch(e){unmatched.push(row);if(e.status===429){unmatched.push(...parsed.rows.slice(i+1));break}}
  if(gen!==importCancel||!$('#import-bar'))return;
  $('#import-bar').style.width=Math.round((i+1)/parsed.rows.length*100)+'%';$('#import-status').textContent=(i+1)+' / '+parsed.rows.length+' · '+entries.length+' eşleşti';
  if(i<parsed.rows.length-1)await new Promise(r=>setTimeout(r,900));
 }
 if(gen!==importCancel||uid!==activeCloudUID||!$('#v4-dialog').open)return;
 importDraft={uid,entries,unmatched,parsed};const merge=mergeImported(lib,entries);
 v4Dialog('Aktarımı kontrol et','<div class="tiles"><div class="tile accent"><strong>'+merge.added+'</strong><span>Yeni kayıt</span></div><div class="tile"><strong>'+merge.merged+'</strong><span>Mevcut kayıt korunacak</span></div><div class="tile"><strong>'+unmatched.length+'</strong><span>Eşleştirilemedi</span></div></div>'+(parsed.duplicates>0&&parsed.rawCount>=3&&parsed.rows.length<=Math.max(1,Math.floor(parsed.rawCount/3))?'<p class="notice">Stremio dosyasında çok sayıda tekrar var. Dosyada bulunmayan yapımlar aktarılamaz; tüm kütüphane için HTML yöntemini kullan.</p>':'')+(parsed.missingMetadata?'<p class="muted">Bazı kayıtlarda izleme bilgisi bulunmadığından yeni kayıtların durumu İzleyeceğim olabilir.</p>':'')+(parsed.ambiguous?'<p class="notice">Bazı Stremio dizi bölümleri sıkıştırılmış sıra bilgisi içeriyor ('+parsed.ambiguous+'). Kesin bölüm listesi doğrulanamadığından bu diziler “İzliyorum” olarak aktarılacak; yanlış bölümler işaretlenmeyecek.</p>':'')+'<p>Sinevu puanların, notların ve mevcut durumların değişmez. Aktarımdan önce yedek indirmeni öneririz.</p><div class="actions"><button class="btn" data-action="export">Yedeği indir</button><button class="btn primary" data-action="stremio-apply" '+(!entries.length?'disabled':'')+'>'+entries.length+' kaydı birleştir</button></div>'+(unmatched.length?'<details class="section"><summary>Eşleşmeyen kayıtlar</summary><button class="btn small" data-action="stremio-unmatched">Daha sonra denemek için indir</button><ul>'+unmatched.slice(0,200).map(x=>'<li>'+esc(x.title||x.imdbId)+'</li>').join('')+'</ul><p class="muted">Bu yapımlar aktarılmadı. Daha sonra tekrar deneyebilirsin.</p></details>':''));
}
function showMubiLinks(){const l=mubiProfileLinks($('#mubi-link')?.value);const box=$('#mubi-steps');if(!box)return;
 if(!l){box.innerHTML='<p class="notice">Geçerli bir MUBI profil bağlantısı gir (ör. https://mubi.com/tr/users/123456).</p>';return}
 box.innerHTML='<ol class="mubi-steps"><li><a href="'+esc(l.ratings)+'" target="_blank" rel="noopener noreferrer">Puanlamalar sayfasını aç ↗</a>, en alta kadar kaydır, Web Arşivi olarak kaydet.</li><li><a href="'+esc(l.watchlist)+'" target="_blank" rel="noopener noreferrer">İzleme Listesi sayfasını aç ↗</a>, en alta kadar kaydır, Web Arşivi olarak kaydet.</li><li>İki dosyayı birlikte <button class="link" data-action="mubi-import">seç ve aktar</button>.</li></ol>'}
async function resolveMubi(row){
 if(row.tmdbId){try{const d=await tmdb('/movie/'+row.tmdbId,{},{ttl:864e5});const m=normalizeMedia(d,'movie');if(m)return m}catch(e){if(e.status===429)throw e}}
 if(row.imdbId&&findSupported){try{const found=await tmdb('/find/'+row.imdbId,{external_source:'imdb_id'},{ttl:864e5});const x=found.movie_results?.find(x=>!x.adult&&validId(x.id))||found.tv_results?.find(x=>!x.adult&&validId(x.id));if(x)return normalizeMedia(x,found.movie_results?.includes(x)?'movie':'tv')}catch(e){if(e.status===400||e.status===404)findSupported=false;else throw e}}
 // Turkish title is searched in Turkish; slug/original titles in English so returned titles are comparable.
 const qs=searchQueries(row);let failures=0,tries=0;
 const search=async(type,q,language)=>{tries++;for(let a=0;a<2;a++){try{return (await tmdb('/search/'+type,{query:q,include_adult:'false',language},{ttl:864e5})).results||[]}catch(e){if(e.status===429)throw e;if(a)failures++;else await new Promise(r=>setTimeout(r,1200))}}return []};
 for(const type of ['movie','tv'])for(const q of qs){
  const lang=q===row.title?'tr-TR':'en-US';
  const c=pickCandidate(row,await search(type,q,lang),q);if(c)return normalizeMedia(c,type);
  if(type==='movie'&&lang==='tr-TR'){const c2=pickCandidate(row,await search(type,q,'en-US'),q);if(c2)return normalizeMedia(c2,type)}
 }
 if(failures&&failures===tries){const e=Error('tmdb unavailable');e.status=503;throw e}
 return null;
}
async function prepareMubi(files){
 if(files.some(f=>f.size>150*1024*1024)){toast('Dosya çok büyük (en fazla 150 MB).');return}
 const uid=activeCloudUID,gen=++importCancel;mubiDraft=null;importDraft=null;
 const parsed=[];for(const f of files.slice(0,6)){try{const archive=/\.webarchive$/i.test(f.name)||f.type==='application/x-webarchive';parsed.push(parseMubiImport(archive?new Uint8Array(await f.arrayBuffer()):await f.text(),{name:f.name}))}catch{toast(f.name+' okunamadı. MUBI Web Arşivi, HTML, CSV veya JSON dosyası seç.')}}
 if(gen!==importCancel||uid!==activeCloudUID)return;
 const all=combineImports(parsed);
 if(!all.rows.length){v4Dialog('MUBI dosyasında film bulunamadı','<p class="notice">Seçilen dosyalarda film kartı okunamadı. Mevcut Sinevu listene dokunulmadı.</p><p>MUBI Puanlamalar ve İzleme Listesi sayfalarını sonuna kadar kaydırdıktan sonra Web Arşivi (Safari) veya Web sayfası, tamamı (Chrome) olarak kaydet. “Yalnızca HTML” kaydı sadece ilk filmleri içerir.</p><button class="btn" data-action="close-v4">Kapat</button>');return}
 v4Dialog('MUBI aktarımı','<p class="notice">'+all.rows.length+' farklı film bulundu: '+all.watched+' izlenmiş ('+all.rated+' puanlı), '+all.watchlist+' izleme listesinde.'+(all.duplicates?' '+all.duplicates+' tekrar birleştirildi.':'')+'</p><p class="muted">MUBI profilindeki sayılarla karşılaştır. Eksikse sayfayı en alta kadar kaydırmadan kaydetmiş olabilirsin.</p><div class="progress import-progress"><span id="import-bar" style="width:0%"></span></div><p id="import-status" role="status">Filmler TMDB ile eşleştiriliyor…</p><p class="muted">Bu pencereyi kapatırsan aktarım yapılmaz.</p><button class="btn" data-action="close-v4">İptal</button>');
 const entries=[],unmatched=[],seen=new Set();let dup=0;
 for(let i=0;i<all.rows.length;i++){
  if(gen!==importCancel||uid!==activeCloudUID||!$('#v4-dialog').open)return;
  const row=all.rows[i];
  try{const m=await resolveMubi(row);if(!m){unmatched.push(row)}else{const k=keyOf(m.type,m.id);if(seen.has(k))dup++;else{seen.add(k);const e=cleanEntry({...m,status:row.status,rating:row.rating*2,at:row.watchedAt||Date.now(),watchedAt:row.status==='watched'?row.watchedAt||Date.now():0,eps:{}});if(e)entries.push({e,row});else unmatched.push(row)}}}
  catch(e){unmatched.push(row);if(e.status===429){unmatched.push(...all.rows.slice(i+1));break}}
  if(gen!==importCancel||!$('#import-bar'))return;
  $('#import-bar').style.width=Math.round((i+1)/all.rows.length*100)+'%';$('#import-status').textContent=(i+1)+' / '+all.rows.length+' · '+entries.length+' eşleşti';
  if(i<all.rows.length-1)await new Promise(r=>setTimeout(r,350));
 }
 if(gen!==importCancel||uid!==activeCloudUID||!$('#v4-dialog').open)return;
 mubiDraft={uid,entries:entries.map(x=>x.e),unmatched};const merge=mergeMubi(lib,mubiDraft.entries);
 const newW=entries.filter(x=>!lib[keyOf(x.e.type,x.e.id)]&&x.e.status==='watched').length,newL=entries.filter(x=>!lib[keyOf(x.e.type,x.e.id)]&&x.e.status==='watchlist').length;
 const line=x=>'<li>'+esc(x.row.title)+(x.row.year?' ('+x.row.year+')':'')+' → <b>'+esc(x.e.title)+'</b>'+(x.e.year?' '+esc(String(x.e.year)):'')+(x.row.rating?' · '+'★'.repeat(Math.round(x.row.rating)):'')+(lib[keyOf(x.e.type,x.e.id)]?' <span class="muted">· zaten listende</span>':'')+'</li>';
 v4Dialog('MUBI aktarımını kontrol et','<div class="tiles"><div class="tile accent"><strong>'+newW+'</strong><span>Yeni izlenmiş</span></div><div class="tile accent"><strong>'+newL+'</strong><span>Yeni izleyeceğim</span></div><div class="tile"><strong>'+merge.kept+'</strong><span>Zaten listende (korunur)</span></div><div class="tile"><strong>'+unmatched.length+'</strong><span>Eşleştirilemedi</span></div></div>'+(merge.rated?'<p class="muted">'+merge.rated+' izlenmiş filmine, puanı boş olduğu için MUBI puanı eklenecek.</p>':'')+(dup?'<p class="muted">'+dup+' kayıt aynı filme denk geldiği için tek kayıt yapıldı.</p>':'')+'<p>Sinevu’daki durumların, puanların ve notların değişmez. Aktarımdan önce yedek indirmeni öneririz.</p><div class="actions"><button class="btn" data-action="export">Yedeği indir</button><button class="btn primary" data-action="mubi-apply" '+(!merge.added&&!merge.rated?'disabled':'')+'>'+merge.added+' filmi ekle</button></div><details class="section"><summary>Eşleşmeleri gözden geçir ('+entries.length+')</summary><ul class="mubi-preview">'+entries.slice(0,400).map(line).join('')+'</ul></details>'+(unmatched.length?'<details class="section"><summary>Eşleşmeyen filmler ('+unmatched.length+')</summary><button class="btn small" data-action="mubi-unmatched">CSV olarak indir</button><ul>'+unmatched.slice(0,300).map(x=>'<li>'+esc(x.title||x.slug)+(x.year?' ('+x.year+')':'')+'</li>').join('')+'</ul><p class="muted">Bu filmler eklenmedi; arama ile elle ekleyebilirsin.</p></details>':''));
}
function applyMubi(){const draft=mubiDraft;if(!draft||draft.uid!==activeCloudUID)return;if(activeCloudUID&&!cloud.ready){toast('Önce bulut eşitlemesinin tamamlanmasını bekle.');return}
 const {library,added,kept,rated}=mergeMubi(lib,draft.entries);lib=library;save();mubiDraft=null;$('#v4-dialog').close();go('library');toast(added+' film eklendi · '+kept+' mevcut kayıt korundu'+(rated?' · '+rated+' puan eklendi':''))}
function applyStremio(){const draft=importDraft;if(!draft||draft.uid!==activeCloudUID)return;if(activeCloudUID&&!cloud.ready){toast('Önce bulut eşitlemesinin tamamlanmasını bekle.');return}
 const {library,added,merged}=mergeImported(lib,draft.entries);lib=library;save();importDraft=null;$('#v4-dialog').close();go('library');toast(added+' yeni · '+merged+' mevcut kayıt korundu')}
function showPair(){
 const other=scopedGet('partner',[]),matches=pairMatches(lib,other),mine=Object.values(lib).filter(x=>x.status==='watchlist');
 v4Dialog('Birlikte izleyelim','<p class="muted">İki ayrı listenin kesişimini bul. Dosya paylaşımı yalnızca izleyeceğin yapımların adını ve kimliğini içerir; kişisel notlar ve hesap bilgileri paylaşılmaz. Karşılıklı güncelleme için yeni dosya aktar.</p><div class="actions"><button class="btn primary" data-action="pair-export">Listemi paylaşmak için indir</button><button class="btn" data-action="pair-import">Eşimin listesini aç</button>'+(other.length?'<button class="link" data-action="pair-clear">Eşleşmeyi temizle</button>':'')+'</div><input type="file" id="partner-file" hidden accept=".json,application/json"><div class="section"><h3>Ortak izleyecekleriniz · '+matches.length+'</h3>'+(matches.length?grid(remember(matches)):empty('Henüz ortak film yok',other.length?'İkinizin listesinde de bulunan yapımlar burada görünecek.':'Eşinin Sinevu ortak liste dosyasını yükle.'))+'</div><div class="section"><h3>Senin izleyeceklerin · '+mine.length+'</h3>'+grid(remember(mine.slice(0,30)))+'</div>');
 $('#partner-file').onchange=async e=>{const f=e.target.files?.[0];if(!f)return;const uid=activeCloudUID;try{if(f.size>3e6)throw Error();const items=parsePair(JSON.parse(await f.text()));if(uid!==activeCloudUID)return;scopedSet('partner',items);showPair()}catch{toast('Geçerli bir ortak liste dosyası seç.')}};
}
function trackingLabel(st){return ({available:'Yayın seçeneği mevcut',upcoming:'Yayın tarihi bekleniyor','not-listed':'Türkiye’de platform listelenmemiş',unknown:'Durum bilinmiyor'})[st?.state]||'Henüz kontrol edilmedi'}
function showTrackingSection(section){trackSection=['list','alerts','torbox'].includes(section)?section:'list';for(const [key,id] of [['list','tracking-list'],['alerts','tracking-alerts'],['torbox','torbox-panel']]){const node=$('#'+id);if(node)node.hidden=key!==trackSection}const bottom=$('#tracking-bottom');if(bottom)bottom.hidden=trackSection!=='list';for(const btn of $$('[data-track-jump]'))if(['list','alerts','torbox'].includes(btn.dataset.trackJump)){const on=btn.dataset.trackJump===trackSection;btn.classList.toggle('active',on);btn.setAttribute('aria-selected',String(on))}}
function jumpTracking(target){
 const behavior=window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth';
 if(target==='top'){window.scrollTo({top:0,behavior});return}if(['list','alerts','torbox'].includes(target)){const changed=target!==trackSection;showTrackingSection(target);if(changed){window.scrollTo({top:0,behavior:'instant'});return}}
 const element=$(({alerts:'#tracking-alerts',torbox:'#torbox-panel',list:'#tracking-list',bottom:'#tracking-bottom'})[target]||'#tracking-list');
 if(element){const top=element.getBoundingClientRect().top+window.scrollY-($('.header')?.offsetHeight||0)-14;window.scrollTo({top:Math.max(0,top),behavior})}
}
function updateTrackingTop(){const button=$('#tracking-top');if(button)button.hidden=window.scrollY<350}
window.addEventListener('scroll',updateTrackingTop,{passive:true});
function trackingPager(page,where){
 const button=(n,label,aria,disabled)=>'<button class="btn ghost small" data-track-page="'+n+'" aria-label="'+aria+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
 return '<div class="tracking-pager" aria-label="'+where+' sayfa gezinme"><div class="tracking-page-info">'+(page.count?(page.start+1)+'–'+(page.start+page.rows.length)+' / '+page.count+' kayıt':'0 kayıt')+'</div><div class="tracking-page-buttons">'+button(1,'«','İlk sayfa',page.page===1)+button(page.page-1,'‹','Önceki sayfa',page.page===1)+'<select class="tracking-page-select" aria-label="Sayfaya git">'+filterOptions(Array.from({length:page.pages},(_,i)=>[i+1,(i+1)+' / '+page.pages]),page.page)+'</select>'+button(page.page+1,'›','Sonraki sayfa',page.page===page.pages)+button(page.pages,'»','Son sayfa',page.page===page.pages)+'</div></div>';
}
function changeTrackingPage(page){
 if(tab!=='tracking'||!trackData)return;trackView.page=page;renderTrackingResults();jumpTracking('list');
}
function renderTrackingResults(){
 const output=$('#tracking-results');if(!output||!trackData)return;
 const {entries,tracked,personalMatches}=trackData,p=trackingPage(entries,tracked,trackView,personalMatches);trackView.page=p.page;
 const count=$('#tracking-count');if(count)count.textContent=p.count===p.total?p.total+' yapım':p.count+' / '+p.total+' yapım';
 const rows=p.rows.map(e=>{const k=keyOf(e.type,e.id),st=tracked[k];return '<button class="track-row" data-open="'+k+'">'+(image(e.poster,'w185')||'<span class="track-placeholder">▶</span>')+'<span><b>'+esc(mainTitle(e))+'</b><small>'+esc([e.type==='tv'?'Dizi':'Film',e.year].filter(Boolean).join(' · '))+'</small><span class="track-status '+(st?.state==='available'?'available':'')+'">'+esc(trackingLabel(st))+'</span><small>'+esc(st?.providers?.join(', ')|| (st?.date?'Yayın: '+fmtDate(st.date):''))+(st?.next?.date?' · S'+st.next.season+' B'+st.next.number+' · '+fmtDate(st.next.date):'')+'</small>'+(personalMatches[k]?'<small class="track-status available">Kişisel TorBox kütüphanende olası ad eşleşmesi</small>':'')+'</span><span aria-hidden="true">›</span></button>'}).join('');
 output.innerHTML=(p.pages>1?trackingPager(p,'Üst'):'')+(rows?'<div class="tracking-rows">'+rows+'</div>':empty(p.total?'Bu filtreye uyan yapım yok':'Takip listesi boş',p.total?'Başka bir arama veya filtre dene.':'Film veya diziyi İzleyeceğim listene ekle.'))+(p.pages>1?trackingPager(p,'Alt'):'');
 for(const select of $$('.tracking-page-select'))select.onchange=()=>changeTrackingPage(+select.value);
}
function renderTrackingAlerts(){
 const output=$('#tracking-alert-results');if(!output||!trackData)return;
 const {notes,read}=trackData,size=3,pages=Math.max(1,Math.ceil(notes.length/size));trackAlertsPage=Math.max(1,Math.min(pages,trackAlertsPage));
 const start=(trackAlertsPage-1)*size,items=notes.slice(start,start+size);
 output.innerHTML=items.length?items.map(n=>'<button class="alert-row '+(!read.has(n.id)?'new-alert':'')+'" data-open="'+esc(n.key)+'"><span><b>'+esc(n.title)+'</b><small>'+esc(n.description)+'</small></span><small>'+esc(fmtTime(n.time))+'</small></button>').join('')+(pages>1?'<div class="tracking-pager"><span class="tracking-page-info">'+(start+1)+'–'+(start+items.length)+' / '+notes.length+' bildirim</span><div class="tracking-page-buttons"><button class="btn ghost small" data-track-alert-page="'+(trackAlertsPage-1)+'" '+(trackAlertsPage===1?'disabled':'')+' aria-label="Önceki bildirimler">‹</button><button class="btn ghost small" data-track-alert-page="'+(trackAlertsPage+1)+'" '+(trackAlertsPage===pages?'disabled':'')+' aria-label="Sonraki bildirimler">›</button></div></div>':''):empty('Yeni bildirim yok','Takip ettiğin bir yapım için yayın seçeneği veya yeni bölüm belirlendiğinde burada görünür.');
}
function renderTracking(main){
 const oldPanel=$('#torbox-panel'),draft=oldPanel?.dataset.generation===String(personalGeneration)?$('#torbox-token')?.value||'':'',activeId=document.activeElement?.id,searchPos=activeId==='tracking-query'?document.activeElement.selectionStart:null,personalMatches=personalRows?personalMediaMatches(personalRows,lib):{},tracked=scopedGet('tracking',{}),notes=scopedGet('alerts',[]),read=new Set(scopedGet('read',[])),entries=snapshot();
 trackData={entries,tracked,notes,read,personalMatches};
 const total=entries.filter(x=>x.status!=='watched'||x.type==='tv').length,unread=notes.filter(n=>!read.has(n.id)).length;
 main.innerHTML=heading('Takip merkezi','Film yayınları, yeni bölümler ve Türkiye’deki platformlar.','<button class="btn primary" data-action="track-refresh" '+(trackRunning?'disabled':'')+'>'+(trackRunning?'Kontrol ediliyor…':'↻ Kontrol et')+'</button>')+
 '<nav class="tracking-shortcuts" role="tablist" aria-label="Takip merkezi bölümleri"><button class="btn" role="tab" data-track-jump="list">Takip listesi <span>'+total+'</span></button><button class="btn" role="tab" data-track-jump="alerts">Bildirimler <span>'+unread+'</span></button><button class="btn" role="tab" data-track-jump="torbox">Bağlantılar</button></nav>'+
 '<section class="settings-card" id="tracking-alerts"><div class="section-head"><h2>Bildirimler '+(unread?'<span class="unread">'+unread+'</span>':'')+'</h2><button class="link" data-action="track-read">Okundu işaretle</button></div><div id="tracking-alert-results"></div><details class="api-advanced"><summary>Bildirim ayarları</summary><div class="actions"><button class="btn" data-action="track-permission">Cihaz bildirimlerini etkinleştir</button></div><p class="muted">Uygulama açıldığında ve açıkken belirli aralıklarla kontrol eder. Uygulama kapalıyken yeni bölüm bildirimi için Ayarlar → Yeni bölüm bildirimleri.</p></details></section>'+
 torboxPanel(personalMatches)+'<section class="section" id="tracking-list"><div class="section-head"><h2>Takip ettiğin yapımlar</h2><span class="muted" id="tracking-count" role="status"></span></div>'+
 '<div class="tracking-filters"><input id="tracking-query" type="search" placeholder="Takip listende ara…" aria-label="Takip listesinde ara" value="'+esc(trackView.query)+'"><select id="tracking-type" aria-label="Yapım türü">'+filterOptions([['all','Film ve dizi'],['movie','Film'],['tv','Dizi']],trackView.type)+'</select><select id="tracking-state" aria-label="Yayın durumu">'+filterOptions([['all','Tüm durumlar'],['available','Yayın seçeneği mevcut'],['upcoming','Yayın tarihi bekleniyor'],['not-listed','Platform listelenmemiş'],['unknown','Durum bilinmiyor'],['unchecked','Henüz kontrol edilmedi'],['personal','TorBox eşleşmesi']],trackView.state)+'</select><select id="tracking-sort" aria-label="Sıralama">'+filterOptions([['checked','Son kontrol'],['recent','Son eklenen'],['title','A–Z']],trackView.sort)+'</select><select id="tracking-size" aria-label="Sayfadaki kayıt sayısı">'+filterOptions([[12,'12 / sayfa'],[24,'24 / sayfa'],[48,'48 / sayfa']],trackView.size)+'</select><button class="btn ghost" data-action="track-reset">Temizle</button></div><div id="tracking-results"></div></section>'+
 '<div id="tracking-bottom" class="tracking-bottom"><p class="notice">Yayın bilgileri TMDB / JustWatch kaynaklıdır. Platform listelenmemesi içerik bulunmadığı anlamına gelmez.</p><button class="btn ghost" data-track-jump="top">↑ Yukarı dön</button></div><button id="tracking-top" class="tracking-float-top" data-track-jump="top" aria-label="Sayfanın başına dön" hidden>↑</button>';
 $('#tracking-query').oninput=e=>{trackView.query=e.target.value;trackView.page=1;renderTrackingResults()};
 for(const prop of ['type','state','sort','size'])$('#tracking-'+prop).onchange=e=>{trackView[prop]=prop==='size'?+e.target.value:e.target.value;trackView.page=1;renderTrackingResults()};
 const field=$('#torbox-token');if(field&&draft&&!personalBusy)field.value=draft;const file=$('#torbox-file');if(file)file.onchange=importTorbox;
 if(activeId&&['torbox-token','tracking-query','tracking-type','tracking-state','tracking-sort','tracking-size'].includes(activeId)){const active=$('#'+activeId);active?.focus({preventScroll:true});if(searchPos!==null)try{active?.setSelectionRange(searchPos,searchPos)}catch{}}
 renderTrackingAlerts();renderTrackingResults();showTrackingSection(trackSection);updateTrackingTop();
}
// ---- Friends ----
const agoText=t=>{const m=Math.max(0,Math.round((Date.now()-t)/60000));return m<1?'az önce':m<60?m+' dk önce':m<1440?Math.round(m/60)+' sa önce':m<2880?'dün':Math.round(m/1440)+' gün önce'};
const hrs=m=>m>=60?Math.floor(m/60)+' sa'+(m%60?' '+(m%60)+' dk':''):m+' dk';
function feedCard(x){const k=x.type+':'+x.id,poster=image(x.poster,'w185');return '<button class="feed-item" data-open="'+esc(k)+'"><span class="feed-poster">'+(poster||'')+'</span><span class="feed-text"><b>'+esc(x.who)+'</b> '+(x.kind==='movie'?'<em>'+esc(mainTitle(x))+'</em> izledi'+(x.rating?' · ★ '+x.rating:''):'<em>'+esc(mainTitle(x))+'</em> · '+(x.count>1?x.count+' bölüm izledi':'S'+x.s+' B'+x.e+' izledi'))+'<small>'+agoText(x.at)+'</small></span></button>'}
function confirmDisableSocial(){return window.confirm('Profilin ve kullanıcı adın silinsin mi? Arkadaşların seni artık göremez. Listelerin silinmez.')}
async function loadHomeFriends(token){const box=$('#home-friends');if(!box||!social?.ready)return;try{if(social.profile===undefined)await social.loadMine();if(!social.profile)return;const fr=(await social.friends()).filter(f=>!f.gone);if(token!==renderToken||!box.isConnected||!fr.length)return;const feed=feedFrom(fr,12);if(!feed.length)return;box.innerHTML='<section class="section"><div class="section-head"><h2>Arkadaşların izliyor</h2><button class="link" data-nav="friends">Tümü</button></div><div class="feed-rail">'+feed.map(feedCard).join('')+'</div></section>'}catch{}}
async function renderFriends(main,token){
 main.innerHTML=heading('Arkadaşlar','Arkadaşlarının ne izlediğini gör, haftalık sıralamada yarış.')+'<button class="settings-card friends-match" data-nav="match"><span class="match-hero-ico" aria-hidden="true">🍿</span><span><h2>Birlikte ne izlesek?</h2><p>Eşinle ya da arkadaşınla aynı filmleri kaydırın, ikinizin de beğendiği çıksın.</p></span></button><div id="friends-body">'+loader()+'</div>';
 const body=()=>$('#friends-body');let invite='';try{invite=sessionStorage.getItem('sinevu-invite')||''}catch{}
 if(!cloudState.user){body().innerHTML='<section class="settings-card friends-intro"><h2>Önce giriş yap</h2><p>Arkadaş eklemek ve onların izlediklerini görmek için Google hesabınla giriş yapman gerekiyor.'+(invite?' <b>@'+esc(invite)+'</b> seni Sinevu’ya davet etti.':'')+'</p><button class="btn primary" data-action="cloud-signin">Google ile giriş yap</button></section>';return}
 if(!social.ready){setTimeout(()=>{if(tab==='friends'&&token===renderToken)render()},1200);return}
 try{await social.loadMine()}catch{body().innerHTML=errorBox('Arkadaş bilgileri yüklenemedi. Bağlantını kontrol et.');return}
 if(token!==renderToken)return;
 if(!social.profile){const sug=suggestHandle(cloudState.user.name||'');body().innerHTML='<section class="settings-card friends-intro"><h2>Profilini aç</h2><p>Bir kullanıcı adı seç. Arkadaşların seni bu adla ekler; izlediğin yapımları ve haftalık izleme süreni görür. Notların, e-postan ve izleme listen paylaşılmaz.</p>'+(invite?'<p class="notice"><b>@'+esc(invite)+'</b> seni davet etti. Profilini açınca otomatik eklenecek.</p>':'')+'<label class="field">Kullanıcı adı<input id="social-handle" maxlength="20" autocomplete="off" autocapitalize="none" spellcheck="false" value="'+esc(sug)+'" placeholder="ornek_ad"></label><label class="field">Görünen ad<input id="social-name" maxlength="40" value="'+esc((cloudState.user.name||'').split(' ')[0])+'"></label><div class="actions"><button class="btn primary" data-action="social-claim">Profilimi aç</button></div></section>';return}
 let friends=[];try{friends=await social.friends()}catch{}
 if(token!==renderToken)return;
 const live=friends.filter(f=>!f.gone),me={...social.profile,...socialSnapshot(lib),me:true,uid:social.uid},board=leaderboard([me,...live]),feed=feedFrom(live,40),max=Math.max(1,...board.map(b=>b.minutes));
 body().innerHTML=(invite&&invite!==social.profile.handle&&!live.some(f=>f.handle===invite)?'<section class="settings-card invite-card"><p><b>@'+esc(invite)+'</b> seni davet etti.</p><button class="btn primary" data-action="social-accept" data-handle="'+esc(invite)+'">Arkadaş olarak ekle</button></section>':'')
  +'<section class="settings-card me-card"><div><span class="me-handle">@'+esc(social.profile.handle)+'</span><b>'+esc(social.profile.name)+'</b></div><div class="actions"><button class="btn primary" data-action="social-invite">Davet linkini paylaş</button><button class="btn" data-action="social-rename">Adı değiştir</button></div></section>'
  +'<section class="settings-card"><h2>Arkadaş ekle</h2><div class="add-friend"><input id="social-add" placeholder="kullanıcı adı" autocapitalize="none" autocomplete="off" spellcheck="false" maxlength="21"><button class="btn primary" data-action="social-follow">Ekle</button></div></section>'
  +'<section class="section"><div class="section-head"><h2>Bu hafta sıralama</h2><span class="muted">Pazartesiden beri izleme süresi</span></div><ol class="leaderboard">'+board.map((b,i)=>'<li class="'+(b.me?'me':'')+'"><span class="lb-rank">'+(i+1)+'</span><span class="lb-name">'+esc(b.name)+(b.me?' <small>(sen)</small>':'')+'</span><span class="lb-bar"><i style="width:'+Math.round(b.minutes/max*100)+'%"></i></span><span class="lb-val">'+hrs(b.minutes)+'</span></li>').join('')+'</ol>'+(live.length?'':'<p class="muted">Arkadaş ekleyince sıralama dolacak.</p>')+'</section>'
  +'<section class="section"><div class="section-head"><h2>Arkadaşların izledi</h2></div>'+(feed.length?'<div class="feed-list">'+feed.map(feedCard).join('')+'</div>':empty('Henüz hareket yok',live.length?'Arkadaşların izledikçe burada görünecek.':'Davet linkini paylaş ya da kullanıcı adıyla arkadaş ekle.'))+'</section>'
  +(friends.length?'<section class="section"><div class="section-head"><h2>Arkadaşların · '+friends.length+'</h2></div><div class="friend-list">'+friends.map(f=>'<div class="friend-row"><span><b>'+esc(f.gone?'Kapanmış profil':f.name)+'</b>'+(f.gone?'':' <small>@'+esc(f.handle)+'</small>')+'</span><button class="link" data-action="social-unfollow" data-uid="'+esc(f.uid)+'">Çıkar</button></div>').join('')+'</div></section>':'')
  +'<p class="muted friends-foot">Paylaşılanlar: görünen adın, kullanıcı adın, son izlediklerin ve haftalık süren. <button class="link" data-action="social-disable">Profilimi kapat</button></p>';
 try{await social.publish(socialSnapshot(lib))}catch{}
}
async function socialClaim(){const h=($('#social-handle')?.value||'').trim().toLowerCase(),n=($('#social-name')?.value||'').trim();if(!HANDLE_RX.test(h)){toast('Kullanıcı adı 3–20 karakter olmalı: küçük harf, rakam ve _');return}
 try{await social.claim(h,n,socialSnapshot(lib));toast('Profilin açıldı');let inv='';try{inv=sessionStorage.getItem('sinevu-invite')||''}catch{}if(inv&&inv!==h){try{await social.follow(inv);sessionStorage.removeItem('sinevu-invite');toast('@'+inv+' arkadaş olarak eklendi')}catch{}}render()}
 catch(e){console.warn('social claim',e);toast(e?.message==='taken'?'Bu kullanıcı adı alınmış, başka bir tane dene.':e?.message==='signin'?'Önce giriş yap.':'Profil açılamadı ('+(e?.code||e?.name||'hata')+'). Tekrar dene.')}}
async function socialFollow(handle){const h=(handle||$('#social-add')?.value||'').trim().toLowerCase().replace(/^@/,'');if(!h)return;
 try{await social.follow(h);try{sessionStorage.removeItem('sinevu-invite')}catch{}toast('@'+h+' arkadaş olarak eklendi');render()}
 catch(e){toast(e?.message==='notfound'?'Bu kullanıcı adı bulunamadı.':e?.message==='self'?'Kendini ekleyemezsin 🙂':e?.message==='handle'?'Geçersiz kullanıcı adı.':'Eklenemedi, tekrar dene.')}}
async function socialRename(){const n=window.prompt('Görünen ad',social.profile?.name||'');if(n==null)return;try{await social.claim(social.profile.handle,n,socialSnapshot(lib));toast('Ad güncellendi');render()}catch{toast('Güncellenemedi')}}
async function socialInvite(){if(!social.profile)return;const url=location.origin+location.pathname+'#add/'+social.profile.handle,text='Sinevu’da beni arkadaş olarak ekle: izlediklerimizi birbirimizden görelim.';
 try{if(navigator.share){await navigator.share({title:'Sinevu',text,url});return}}catch(e){if(e?.name==='AbortError')return}
 try{await navigator.clipboard.writeText(url);toast('Davet linki kopyalandı')}catch{window.prompt('Davet linki',url)}}
async function renderPushBox(){const box=$('#push-box');if(!box)return;
 if(!pushSupported()){const ios=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);box.innerHTML=ios&&!isStandalone()?'<p class="muted">iPhone’da bildirim için önce Sinevu’yu ana ekrana ekle, sonra oradan açıp bu düğmeye bas.</p><button class="btn primary" data-action="install-app">Ana ekrana ekle</button>':'<p class="muted">Bu tarayıcı bildirimleri desteklemiyor.</p>';return}
 if(!shared.push){box.innerHTML='<p class="muted">Bildirim sunucusu henüz hazır değil.</p>';return}
 let sub=null;try{sub=await currentSubscription()}catch{}
 box.innerHTML=sub&&Notification.permission==='granted'?'<span class="push-on">● Açık</span><button class="btn" data-action="push-disable">Kapat</button>':(Notification.permission==='denied'?'<p class="muted">Bildirim izni tarayıcı ayarlarından kapatılmış. Açmak için tarayıcının site ayarlarından izin ver.</p>':'<button class="btn primary" data-action="push-enable">Bildirimleri aç</button>')}
async function pushEnable(){try{await enablePush(snapshot());toast('Bildirimler açıldı. Bir deneme bildirimi gönderildi.')}catch(e){toast(e?.code==='denied'?'Bildirim izni verilmedi.':e?.code==='unsupported'?'Bu cihaz bildirimleri desteklemiyor.':'Bildirim açılamadı, biraz sonra tekrar dene.')}renderPushBox()}
async function enableNotifications(){if(!('Notification'in window)){toast('Bu tarayıcı cihaz bildirimlerini desteklemiyor.');return}try{const result=await Notification.requestPermission();toast(result==='granted'?'Bildirim izni verildi.':'Bildirim izni verilmedi.')}catch{toast('Bildirim açılamadı. Ana ekrana ekleyip tekrar dene.')}}
async function checkTracking(force=false){
 if(trackRunning||!hasTMDB()||!navigator.onLine||!appStarted)return;
 const uid=activeCloudUID;if(uid&&!cloud.ready)return;
 const previous=scopedGet('tracking',{}),alerts=scopedGet('alerts',[]),now=Date.now();
 const entries=snapshot().filter(x=>x.status!=='watched'||x.type==='tv').filter(x=>force||now-(previous[keyOf(x.type,x.id)]?.time||0)>8*3600e3).sort((a,b)=>(previous[keyOf(a.type,a.id)]?.time||0)-(previous[keyOf(b.type,b.id)]?.time||0)).slice(0,30);
 if(!entries.length){if(force)toast('Kontrol edilecek yapım yok.');return}
 trackRunning=true;if(tab==='tracking')renderTracking($('#main'));let changed=0;
 try{for(let i=0;i<entries.length;i+=3){if(uid!==activeCloudUID)break;await Promise.allSettled(entries.slice(i,i+3).map(async e=>{const k=keyOf(e.type,e.id),d=await tmdb('/'+e.type+'/'+e.id,{append_to_response:'watch/providers'},{ttl:8*3600e3,force,requireFresh:true});if(uid!==activeCloudUID||!lib[k])return;const next=providerState(d);if(!next)return;const events=trackChanges(previous[k],next,e);previous[k]={...next,time:Date.now(),checkedDate:todayISO()};changed++;for(const n of events)if(!alerts.some(a=>a.id===n.id)){alerts.unshift(n);if(typeof Notification!=='undefined'&&Notification.permission==='granted'){try{const reg=await navigator.serviceWorker?.getRegistration();if(reg)await reg.showNotification(n.title,{body:n.description,tag:n.id,icon:'sinevu-icon-192.png',data:{url:location.origin+location.pathname+'#tracking'}})}catch{}}}}))}
 if(uid===activeCloudUID){scopedSet('tracking',previous);scopedSet('alerts',alerts.slice(0,120));if(force)toast(changed+' yapım kontrol edildi');}
 }finally{trackRunning=false;if(tab==='tracking')renderTracking($('#main'))}
}
function torboxPanel(matches){
 const count=personalRows?.filter(r=>r.download_finished).length??0;
 return '<section class="settings-card section" id="torbox-panel" data-generation="'+personalGeneration+'"><h2>Kişisel TorBox kütüphanem</h2><p>Hesabındaki tamamlanmış, kullanma hakkın bulunan dosyaların adlarıyla eşleştirir. Stremio eklentilerindeki genel kaynakları aramaz. Anahtar doğrudan TorBox’a gönderilir; kaydedilmez.</p><label class="field">Kişisel TorBox API anahtarı<input id="torbox-token" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="TorBox API Key" '+(personalBusy?'disabled':'')+'></label><div class="actions"><button class="btn primary" data-action="torbox-check" '+(personalBusy?'disabled':'')+'>'+(personalBusy?'Kontrol ediliyor…':'Kütüphanemi kontrol et')+'</button><button class="btn" data-action="torbox-import" '+(personalBusy?'disabled':'')+'>JSON liste yükle</button>'+(personalRows?'<button class="btn ghost" data-action="torbox-clear">Sonuçları temizle</button>':'')+'</div><input type="file" id="torbox-file" hidden accept=".json,application/json,.txt,text/plain"><p id="torbox-result" class="muted" role="status">'+esc(personalStatus)+'</p>'+(personalRows?'<p class="notice">Son başarılı kontrol: '+personalRows.length+' hesap kaydı · '+count+' tamamlanmış · '+Object.values(matches).filter(Boolean).length+' olası film/dizi eşleşmesi'+(personalPartial?' · Kısmi liste':'')+'. Eşleşme olmaması filmin başka yerde yayınlanmadığını göstermez. Sonuçlar yalnızca bu oturumda tutulur.</p>':'')+'<details class="api-advanced"><summary>Bağlantı çalışmıyorsa</summary><p>TorBox’un <a href="https://api-docs.torbox.app/operations/get_download_list" target="_blank" rel="noopener noreferrer">resmî Get Download List sayfasını aç</a>. Try it in the playground seçeneğiyle hesabınla giriş yap, GET isteğini çalıştır ve JSON yanıtını bir .json dosyası olarak kaydet. Sonra JSON liste yükle düğmesiyle seç. Dosya yalnızca tarayıcında işlenir; Sinevu kayıtlarına aktarılmaz.</p><p>API anahtarını kimseyle paylaşma.</p></details></section>';
}
function torboxDetail(item,k){
 const matched=personalRows&&personalMediaMatches(personalRows,{[k]:item})[k];
 return '<div class="section"><h3>Kişisel TorBox kütüphanesi</h3>'+(matched?'<p class="track-status available">✓ Hesabında tamamlanmış dosyayla olası ad eşleşmesi</p><p class="muted">Dosyanın adı eşleşiyor; oynatılabilirliği ayrıca doğrulanmadı.</p>':personalRows?'<p class="muted">Kontrol edilen '+(personalPartial?'kısmi ':'')+'hesap listesinde eşleşme bulunmadı.</p>':'<p class="muted">Kişisel kütüphanen bu oturumda henüz kontrol edilmedi.</p>')+'<button class="btn small" data-action="torbox-open">TorBox kütüphanesini kontrol et</button></div>';
}
async function checkTorbox(b){
 const field=$('#torbox-token'),token=field?.value.trim();if(!token){personalStatus='Önce TorBox Ayarlar → API Key bölümünden kişisel anahtarını gir.';$('#torbox-result').textContent=personalStatus;return}
 if(personalBusy)return;
 const generation=++personalGeneration;field.value='';personalBusy=true;personalStatus='TorBox hesabın kontrol ediliyor…';renderTracking($('#main'));
 try{const result=await fetchTorboxLibrary(token);if(generation!==personalGeneration)return;personalRows=result.rows;personalPartial=result.partial;personalStatus='TorBox bağlantısı başarılı.'}
 catch(e){if(generation===personalGeneration)personalStatus=torboxErrorMessage(e)}
 finally{if(generation===personalGeneration){personalBusy=false;if(tab==='tracking')renderTracking($('#main'));else toast(personalStatus)}}
}
async function importTorbox(e){
 const file=e.target.files?.[0];if(!file||personalBusy)return;
 const generation=++personalGeneration;personalBusy=true;personalStatus='JSON liste okunuyor…';renderTracking($('#main'));
 try{if(file.size>20e6)throw Error('torbox-format');const rows=parseTorboxLibrary(JSON.parse(await file.text()));if(generation!==personalGeneration)return;personalRows=rows;personalPartial=true;personalStatus='JSON liste okundu. Sonuçlar dosyanın oluşturulduğu andaki durumu gösterir.'}
 catch(e){if(generation===personalGeneration)personalStatus='TorBox liste dosyası okunamadı. Resmî API’nin JSON liste yanıtını seç.'}
 finally{if(generation===personalGeneration){personalBusy=false;if(tab==='tracking')renderTracking($('#main'));else toast(personalStatus)}}
}

start();
if('serviceWorker'in navigator){const hadSW=!!navigator.serviceWorker.controller,t0=Date.now();let reloaded=false;
 // A new version took over: reload once if we just opened the app (or are in the background) so updates show without a second launch.
 navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!hadSW||reloaded)return;if(Date.now()-t0<20000||document.hidden){reloaded=true;location.reload()}});
 navigator.serviceWorker.register('sw.js').then(reg=>{document.addEventListener('visibilitychange',()=>{if(!document.hidden)reg.update().catch(()=>{})})}).catch(()=>{})}
installTilt();
initInstallBanner();

// ---------- Birlikte ne izlesek? (live match rooms) ----------
const matcher=new MatchRooms(cloud);
var M={code:null,room:null,votes:{},deckKey:'',seen:null,uid:null,busy:false};
const roomGet=()=>{try{return cleanCode(localStorage.getItem('sinevu-room'))}catch{return null}};
const roomSet=c=>{try{c?localStorage.setItem('sinevu-room',c):localStorage.removeItem('sinevu-room')}catch{}};
const myName=()=>social?.profile?.name||cloudState.user?.name?.split(' ')[0]||'Ben';
const mineVotes=()=>M.votes[cloudState.user?.uid]||{yes:[],no:[]};
async function popularFor(type,page=1){const opt={ttl:6*3600e3};const rs=await Promise.allSettled([
 tmdb('/discover/'+type,{watch_region:'TR',sort_by:'popularity.desc','vote_count.gte':type==='movie'?300:150,page},opt),
 tmdb('/discover/'+type,{watch_region:'TR',sort_by:'vote_average.desc','vote_count.gte':type==='movie'?3000:1500,page},opt)]);
 return rs.flatMap(r=>r.status==='fulfilled'?(r.value?.results||[]):[]).map(x=>({...x,type}))}
const myWatchlist=type=>Object.values(lib).filter(x=>x.status==='watchlist'&&x.type===type);
function matchFromHash(){const m=/^#match\/([A-Za-z0-9]{6})$/.exec(location.hash);if(!m)return false;try{sessionStorage.setItem('sinevu-room-join',m[1].toUpperCase())}catch{}history.replaceState(null,'',location.pathname+location.search+'#match');go('match',false);return true}
async function renderMatch(main,token){
 main.innerHTML=heading('Birlikte ne izlesek?','Aynı filmleri ikiniz de oylayın; ikinizin de beğendiği karşınıza çıksın.')+'<div id="match-body">'+loader()+'</div>';
 const body=$('#match-body');let pending='';try{pending=sessionStorage.getItem('sinevu-room-join')||''}catch{}
 if(!cloudState.user){matcher.stop();body.innerHTML='<section class="settings-card friends-intro"><h2>Önce giriş yap</h2><p>Oylar canlı eşleşsin diye iki tarafın da Google hesabıyla girmesi gerekiyor.'+(pending?' Seni <b>'+esc(pending)+'</b> odasına çağırdılar.':'')+'</p><button class="btn primary" data-action="cloud-signin">Google ile giriş yap</button></section>';return}
 if(!cloudState.ready||!cloud.db){setTimeout(()=>{if(tab==='match'&&token===renderToken)render()},700);return}
 if(pending){try{sessionStorage.removeItem('sinevu-room-join')}catch{}if(pending!==M.code){await matchJoin(pending);return}}
 const code=M.code||roomGet();if(code){matchOpen(code);return}
 matchLobby();
}
function matchLobby(){matcher.stop();M.code=null;M.room=null;$('#main')?.classList.remove('in-room');const body=$('#match-body');if(!body)return;
 body.innerHTML='<div class="match-lobby"><section class="settings-card match-join-card"><h2>Kodun mu var?</h2><p>Arkadaşının söylediği 4 haneli kodu yaz, otomatik katılırsın.</p><input id="match-code" class="match-code-input" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="one-time-code" spellcheck="false" placeholder="• • • •" aria-label="Oda kodu"></section>'
 +'<section class="settings-card match-start"><div class="match-hero-ico" aria-hidden="true">🍿</div><h2>Yeni oda aç</h2><p>Oda açılınca 4 haneli bir kod çıkar. Kodu söyle ya da linki gönder; ikiniz de filmleri sağa (beğendim) ya da sola (geç) kaydırın.</p><div class="match-type"><button class="btn primary" data-action="match-create" data-type="movie">Film seçelim</button><button class="btn" data-action="match-create" data-type="tv">Dizi seçelim</button></div></section></div>';
 const inp=$('#match-code');inp?.addEventListener('input',()=>{if(/^\d{4}$/.test(inp.value.trim()))matchJoin(inp.value)});
 inp?.addEventListener('keydown',e=>{if(e.key==='Enter')matchJoin(inp.value)});
}
async function matchCreate(type){if(M.busy)return;M.busy=true;const b=$('#match-body');if(b)b.innerHTML=loader();
 try{const seed=Date.now().toString(36);let pop=[];try{pop=[...await popularFor(type,1),...await popularFor(type,2)]}catch{}
  const pool=buildPool(myWatchlist(type),pop,seed,type);if(pool.length<5){toast('Liste hazırlanamadı, internetini kontrol et.');matchLobby();return}
  const code=await matcher.create(type,myName(),pool);roomSet(code);M.seen=null;matchOpen(code);setTimeout(matchInvite,500)}
 catch(e){toast(e?.message==='signin'?'Önce giriş yap.':'Oda açılamadı, tekrar dene.');matchLobby()}finally{M.busy=false}}
async function matchJoin(raw){const code=cleanCode(raw);if(!code){toast('Kod 6 karakter olmalı.');return}if(M.busy)return;M.busy=true;const b=$('#match-body');if(b)b.innerHTML=loader();
 try{const room=await matcher.join(code,myName());roomSet(code);M.seen=null;
  const merged=mergePool(room.pool||[],myWatchlist(room.type),code+cloudState.user.uid,room.type,{});if(merged.length!==(room.pool||[]).length){try{await matcher.addPool(code,merged)}catch{}}
  toast('Odaya katıldın');matchOpen(code)}
 catch(e){toast(e?.message==='notfound'?'Bu kodla bir oda yok.':e?.message==='full'?'Oda dolu.':'Katılamadın, tekrar dene.');matchLobby()}finally{M.busy=false}}
function matchOpen(code){M.code=code;M.deckKey='';M.uid=cloudState.user?.uid;$('#main')?.classList.add('in-room');const body=$('#match-body');if(!body)return;
 body.innerHTML='<div class="match-room"><div class="match-main"><div id="match-top"></div><div id="match-deck" class="match-deck">'+loader()+'</div></div><aside id="match-side" class="match-side"></aside></div>';
 matcher.watch(code,({room,votes})=>{if(M.code!==code)return;if(!room){roomSet(null);toast('Oda kapatıldı');matchLobby();return}
  if(!room.members.includes(cloudState.user?.uid)){roomSet(null);matchLobby();return}
  M.room=room;M.votes=votes;matchPaint()},()=>{toast('Odaya bağlanılamadı');roomSet(null);matchLobby()})}
function matchPaint(){if(tab!=='match'||!M.room)return;const {room,votes}=M,uid=cloudState.user?.uid,mine=mineVotes(),card=nextCard(room.pool,mine),pr=progressOf(room.pool,mine),matches=matchesOf(room,votes);
 const top=$('#match-top');if(top)top.innerHTML='<div class="match-bar"><button class="match-code" data-action="match-invite" title="Kodu paylaş"><span class="muted small">Oda kodu</span><b>'+esc(M.code)+'</b><span class="chip">'+(room.type==='tv'?'Dizi':'Film')+'</span></button><div class="match-people">'+room.members.map(u=>{const p=progressOf(room.pool,votes[u]);return '<span class="match-person'+(u===uid?' me':'')+'" title="'+p.done+' oy"><i>'+esc((room.names?.[u]||'?').slice(0,1).toUpperCase())+'</i>'+esc(u===uid?'Sen':room.names?.[u]||'Arkadaş')+'</span>'}).join('')+'</div><div class="match-actions"><button class="btn small primary" data-action="match-invite">Davet et</button><button class="btn small ghost" data-action="match-leave">Çık</button></div></div>'
  +(room.members.length<2?'<p class="match-hint">Arkadaşına kodu söyle: <b class="match-code-big">'+esc(M.code)+'</b> Sinevu’da <b>Birlikte seç</b>’e girip bu kodu yazsın. Ya da <b>Davet et</b> ile linki gönder.</p>':'');
 const key=card?.k||'end:'+pr.done;if(key!==M.deckKey){M.deckKey=key;const deck=$('#match-deck');if(deck)deck.innerHTML=card?matchCardHTML(card,pr):matchEndHTML(room);if(card)bindSwipe()}
 const side=$('#match-side');if(side)side.innerHTML='<h2>Eşleşmeler <span class="muted">'+matches.length+'</span></h2>'+(matches.length?'<div class="match-grid">'+matches.slice().reverse().map(x=>'<button class="match-hit" data-open="'+esc(x.k)+'" title="'+esc(mainTitle(x))+'">'+(imgPath(x.poster,'w185')?'<img src="'+imgPath(x.poster,'w185')+'" alt="" loading="lazy">':'<span>'+esc(mainTitle(x))+'</span>')+'<b>'+esc(mainTitle(x))+'</b></button>').join('')+'</div>':'<p class="muted">'+(room.members.length<2?'Arkadaşın katılınca ortak beğenileriniz burada görünecek.':'İkinizin de sağa kaydırdığı yapımlar burada çıkacak.')+'</p>');
 const ks=new Set(matches.map(x=>x.k));if(M.seen){const fresh=matches.filter(x=>!M.seen.has(x.k));if(fresh.length)matchCelebrate(fresh[fresh.length-1])}M.seen=ks;
}
function matchCardHTML(x,pr){const e=lib[x.k],badge=e?.status==='watched'?'<span class="match-badge">İzledin</span>':e?.status==='watchlist'?'<span class="match-badge list">Listende</span>':'';const pic=imgPath(x.poster,'w500');
 return '<div class="match-progress"><span style="width:'+Math.round(pr.done/Math.max(1,pr.total)*100)+'%"></span></div><div class="match-stack"><article class="match-card" id="match-card" data-k="'+esc(x.k)+'" tabindex="0" aria-label="'+esc(mainTitle(x))+'">'+(pic?'<img src="'+pic+'" alt="" draggable="false">':'<div class="match-noimg">'+esc(mainTitle(x))+'</div>')+'<span class="match-stamp yes">BEĞENDİM</span><span class="match-stamp no">GEÇ</span>'+badge+'<div class="match-info"><h3>'+esc(mainTitle(x))+'</h3><p>'+[x.year,x.vote?'★ '+x.vote.toFixed(1):''].filter(Boolean).join(' · ')+'</p></div></article></div>'
 +'<div class="match-buttons"><button class="match-btn no" data-action="match-vote" data-yes="0" aria-label="Geç">✕</button><button class="match-btn undo" data-action="match-undo" aria-label="Geri al" '+(pr.done?'':'disabled')+'>↶</button><button class="match-btn info" data-open="'+esc(x.k)+'" aria-label="Ayrıntılar">i</button><button class="match-btn yes" data-action="match-vote" data-yes="1" aria-label="Beğendim">♥</button></div><p class="muted small match-count">'+(pr.done+1)+' / '+pr.total+' · Klavyede ← →</p>'}
function matchEndHTML(room){return '<div class="match-end"><div class="match-hero-ico" aria-hidden="true">✨</div><h2>Hepsini oyladın</h2><p class="muted">'+(room.members.length<2?'Arkadaşın katılınca eşleşmeler görünecek.':'Diğerleri oylamayı bitirdikçe yeni eşleşmeler düşebilir.')+'</p><button class="btn primary" data-action="match-more">Daha fazla getir</button></div>'}
let matchUndoKey='';
async function matchVote(yes){const card=$('#match-card');if(!card||!M.code)return;const k=card.dataset.k,uid=cloudState.user?.uid;
 const v=M.votes[uid]=M.votes[uid]||{yes:[],no:[]};v.yes=(v.yes||[]).filter(x=>x!==k);v.no=(v.no||[]).filter(x=>x!==k);(yes?v.yes:v.no).push(k);matchUndoKey=k;
 card.classList.add(yes?'fly-yes':'fly-no');await new Promise(r=>setTimeout(r,220));matchPaint();
 try{await matcher.vote(M.code,k,yes)}catch{toast('Oy kaydedilemedi')}}
async function matchUndo(){const uid=cloudState.user?.uid,v=M.votes[uid];if(!v)return;const k=matchUndoKey||[...(v.yes||[]),...(v.no||[])].pop();if(!k)return;
 v.yes=(v.yes||[]).filter(x=>x!==k);v.no=(v.no||[]).filter(x=>x!==k);matchUndoKey='';M.deckKey='';matchPaint();try{await matcher.undo(M.code,k)}catch{}}
async function matchMore(){if(!M.room||M.busy)return;M.busy=true;try{const page=2+Math.ceil(M.room.pool.length/40);const pop=await popularFor(M.room.type,page);const have=new Set(M.room.pool.map(x=>x.k));
 const add=buildPool([],pop,M.code+page,M.room.type).filter(x=>!have.has(x.k));if(!add.length){toast('Yeni yapım bulunamadı');return}
 let pool=[...M.room.pool,...add];if(pool.length>MAX_POOL){const voted=new Set(Object.values(M.votes).flatMap(v=>[...(v.yes||[]),...(v.no||[])]));const liked=new Set(Object.values(M.votes).flatMap(v=>v.yes||[]));pool=pool.filter(x=>!voted.has(x.k)||liked.has(x.k)).slice(-MAX_POOL)}
 await matcher.addPool(M.code,pool)}catch{toast('Liste genişletilemedi')}finally{M.busy=false}}
async function matchInvite(){if(!M.code)return;const url=location.origin+location.pathname+'#match/'+M.code,text='Sinevu’da birlikte ne izleyeceğimizi seçelim 🍿 Linke dokun ya da Birlikte seç’e girip şu kodu yaz: '+M.code;
 try{if(navigator.share){await navigator.share({title:'Sinevu · Birlikte seçelim',text,url});return}}catch(e){if(e?.name==='AbortError')return}
 try{await navigator.clipboard.writeText(url);toast('Davet linki kopyalandı')}catch{window.prompt('Davet linki',url)}}
async function matchLeave(){if(!M.code)return;if(!confirm('Odadan çıkılsın mı? Oyların silinir.'))return;const c=M.code,r=M.room;roomSet(null);M.code=null;await matcher.leave(c,r);matchLobby()}
function matchCelebrate(x){document.querySelectorAll('.match-pop').forEach(n=>n.remove());const pic=imgPath(x.poster,'w342');const d=document.createElement('div');d.className='match-pop';d.setAttribute('role','alert');
 d.innerHTML='<div class="match-pop-card">'+(pic?'<img src="'+pic+'" alt="">':'')+'<h2>Eşleşme!</h2><p><b>'+esc(mainTitle(x))+'</b> — ikiniz de beğendiniz.</p><div><button class="btn primary" data-open="'+esc(x.k)+'">Ayrıntılara bak</button><button class="btn ghost" data-close-pop>Devam</button></div></div>';
 document.body.appendChild(d);confetti(innerWidth/2,innerHeight/2,true);const close=()=>d.remove();d.addEventListener('click',e=>{if(e.target===d||e.target.closest('[data-close-pop],[data-open]'))setTimeout(close,0)});setTimeout(close,9000)}
function bindSwipe(){const c=$('#match-card');if(!c)return;let x0=0,y0=0,dx=0,drag=false,id=null;
 c.addEventListener('pointerdown',e=>{if(e.button!==0)return;drag=true;id=e.pointerId;x0=e.clientX;y0=e.clientY;dx=0;c.setPointerCapture(id);c.classList.add('dragging')});
 c.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==id)return;dx=e.clientX-x0;const dy=e.clientY-y0;c.style.transform='translate('+dx+'px,'+dy*.2+'px) rotate('+dx/18+'deg)';c.style.setProperty('--yes',Math.max(0,Math.min(1,dx/110)));c.style.setProperty('--no',Math.max(0,Math.min(1,-dx/110)))});
 const end=e=>{if(!drag||e.pointerId!==id)return;drag=false;c.classList.remove('dragging');if(Math.abs(dx)>100){matchVote(dx>0);return}c.style.transform='';c.style.setProperty('--yes',0);c.style.setProperty('--no',0);if(Math.abs(dx)<6&&e.type==='pointerup')openDetail(...parseKey(c.dataset.k))};
 c.addEventListener('pointerup',end);c.addEventListener('pointercancel',end)}
document.addEventListener('keydown',e=>{if(tab!=='match'||!$('#match-card')||document.querySelector('dialog[open]')||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))return;
 if(e.key==='ArrowRight'){e.preventDefault();matchVote(true)}else if(e.key==='ArrowLeft'){e.preventDefault();matchVote(false)}else if((e.key==='z'||e.key==='Backspace')&&!e.metaKey){e.preventDefault();matchUndo()}});

// Some titles have no Turkish overview on TMDB yet: show the English one instead of an empty box.
async function fillEnglishOverview(type,id){const p=$('#detail .overview[data-need-en]');if(!p)return;const tok=detailToken;
 try{const d=await tmdb('/'+type+'/'+id,{language:'en-US'},{ttl:7*864e5});if(tok!==detailToken)return;const el=$('#detail .overview[data-need-en]');if(!el)return;const t=String(d?.overview||'').trim();
  el.removeAttribute('data-need-en');if(t){el.textContent=t;const n=document.createElement('small');n.className='overview-lang muted';n.textContent='Türkçe özet henüz yok, İngilizce özet gösteriliyor.';el.after(n)}else el.textContent='Bu yapım için henüz özet yazılmamış.'}
 catch{const el=$('#detail .overview[data-need-en]');if(el&&tok===detailToken){el.removeAttribute('data-need-en');el.textContent='Özet şu an yüklenemedi.'}}}

// Director / writers / creators / composer under the overview. Names open the person page.
function crewMarkup(d,type){if(!d)return '';const crew=(d.credits?.crew||[]).filter(p=>validId(p.id)&&p.name);
 const pick=(jobs,max=3)=>{const seen=new Set(),out=[];for(const j of jobs)for(const p of crew)if(p.job===j&&!seen.has(p.id)&&out.length<max){seen.add(p.id);out.push(p)}return out};
 const rows=[];
 if(type==='tv'){const cr=(d.created_by||[]).filter(p=>validId(p.id)&&p.name).slice(0,3);if(cr.length)rows.push(['Yaratıcı',cr])}
 else{const dir=pick(['Director'],2);if(dir.length)rows.push([dir.length>1?'Yönetmenler':'Yönetmen',dir])}
 const wr=pick(['Screenplay','Writer','Teleplay','Story','Novel','Author'],3);if(wr.length)rows.push(['Senaryo',wr]);
 if(type==='tv'){const ep=pick(['Director'],2);if(ep.length)rows.push(['Yönetmen',ep])}
 const mus=pick(['Original Music Composer','Music'],1);if(mus.length)rows.push(['Müzik',mus]);
 const dop=pick(['Director of Photography'],1);if(dop.length)rows.push(['Görüntü',dop]);
 if(!rows.length)return '';
 const seen=new Map();for(const [label,ps] of rows)for(const p of ps){const r=label.replace(/ler$/,'');if(seen.has(p.id)){seen.get(p.id).roles.push(r)}else seen.set(p.id,{p,roles:[r]})}
 return '<div class="section crew"><h3>Yapım ekibi</h3><div class="crew-cards">'+[...seen.values()].map(({p,roles})=>'<button class="crew-card" data-person="'+(+p.id)+'">'+(image(p.profile_path,'w185','crew-photo')||'<span class="crew-photo crew-initial">'+esc((p.name||'?').trim().charAt(0))+'</span>')+'<span class="crew-text"><b>'+esc(p.name)+'</b><small>'+esc(roles.join(' · '))+'</small></span></button>').join('')+'</div></div>'}

// Top billed cast in the overview (IMDb/Netflix style); the Oyuncular tab keeps the full list.
function starsMarkup(d){const cast=(d?.credits?.cast||[]).filter(p=>validId(p.id)&&p.name).sort((a,b)=>(a.order??99)-(b.order??99));if(!cast.length)return '';
 return '<div class="section crew stars"><div class="section-head"><h3>Başroller</h3>'+(cast.length>4?'<button class="link" data-goto-tab="cast">Tüm oyuncular ›</button>':'')+'</div><div class="crew-cards">'+cast.slice(0,4).map(p=>'<button class="crew-card" data-person="'+(+p.id)+'">'+(image(p.profile_path,'w185','crew-photo')||'<span class="crew-photo crew-initial">'+esc(p.name.trim().charAt(0))+'</span>')+'<span class="crew-text"><b>'+esc(p.name)+'</b><small>'+esc(p.character||'Oyuncu')+'</small></span></button>').join('')+'</div></div>'}

// Long biographies: show the first few lines with a "Devamını oku" toggle.
function bioCheck(){const p=$('#person-bio'),b=$('#detail [data-bio-toggle]');if(!p||!b)return;p.classList.remove('open');b.textContent='Devamını oku';b.hidden=p.scrollHeight<=p.clientHeight+4}

// Poster lightbox in the detail view (its own modal dialog so it covers the whole screen).
document.addEventListener('click',e=>{const img=e.target.closest?.('#detail img.detail-poster');if(!img)return;const src=img.currentSrc||img.src;if(!src)return;
 const big=src.replace(/\/t\/p\/w\d+\//,'/t/p/w780/');const z=document.createElement('dialog');z.className='poster-zoom';z.setAttribute('aria-label','Afiş');z.innerHTML='<button class="close-button" aria-label="Kapat">×</button><img alt="" src="'+esc(src)+'">';
 const im=z.querySelector('img');const hi=new Image();hi.onload=()=>{im.src=big};hi.src=big;z.addEventListener('click',()=>z.close());z.addEventListener('close',()=>z.remove());document.body.appendChild(z);z.showModal()});

// Search box before typing: recent searches (this device only), what's popular this week, quick genres.
const RECENT_KEY='sinevu-recent-searches';
const recentSearches=()=>{const v=store.get(RECENT_KEY,[]);return Array.isArray(v)?v.filter(x=>typeof x==='string').slice(0,5):[]};
function rememberSearch(q){q=String(q||'').trim().slice(0,80);if(q.length<2)return;const list=[q,...recentSearches().filter(x=>x.toLocaleLowerCase('tr')!==q.toLocaleLowerCase('tr'))].slice(0,5);store.set(RECENT_KEY,list)}
function forgetSearch(q){store.set(RECENT_KEY,recentSearches().filter(x=>x!==q))}
const QUICK_GENRES=[['35','Komedi'],['28','Aksiyon'],['27','Korku'],['18','Dram'],['878','Bilim-Kurgu'],['10749','Romantik'],['16','Animasyon'],['53','Gerilim']];
async function showSearchStart(){const box=$('#search-suggestions');if(!box)return;const seq=++suggestSeq;
 const paint=trend=>{if(seq!==suggestSeq||$('#q').value.trim().length>=2||document.activeElement!==$('#q'))return;const recent=recentSearches();
  box.innerHTML=(recent.length?'<div class="suggest-title">Son aramaların</div>'+recent.map(q=>'<div class="suggest-recent"><button class="suggest-row recent-row" data-suggest-query="'+esc(q)+'"><span class="recent-ico" aria-hidden="true">↺</span><span><b>'+esc(q)+'</b></span></button><button class="recent-del" data-recent-del="'+esc(q)+'" aria-label="'+esc(q)+' aramasını sil">✕</button></div>').join(''):'')
  +(trend.length?'<div class="suggest-title">Bu hafta popüler</div>'+trend.map(x=>'<button class="suggest-row" data-open="'+keyOf(x.type,x.id)+'">'+(image(x.poster,'w92')||'<span class="suggest-placeholder"></span>')+'<span><b>'+esc(mainTitle(x))+'</b><small>'+esc(x.year||'')+' · '+(x.type==='tv'?'Dizi':'Film')+'</small></span></button>').join(''):'')
  +'<div class="suggest-title">Türe göre keşfet</div><div class="quick-genres">'+QUICK_GENRES.map(([id,n])=>'<button class="quick-genre" data-quick-genre="'+id+'">'+n+'</button>').join('')+'</div>';
  box.hidden=false};
 paint([]);if(!hasTMDB())return;try{const d=await tmdb('/trending/all/week');paint(fromResults(d).slice(0,5))}catch{}}
