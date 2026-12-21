// Sinevu · "Ana ekrana ekle" banner. Chrome/Android/desktop: native install prompt. iOS: short how-to sheet.
const KEY='sinevu-install-dismissed';
let deferred=null;
export const isStandalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
export const isIOS=()=>/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
export const canInstall=()=>!isStandalone()&&(!!deferred||isIOS());
const dismissedRecently=()=>{try{return Date.now()-(+localStorage.getItem(KEY)||0)<14*864e5}catch{return false}};
const remember=()=>{try{localStorage.setItem(KEY,String(Date.now()))}catch{}};

addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;document.dispatchEvent(new CustomEvent('sinevu-installable'))});
addEventListener('appinstalled',()=>{deferred=null;remember();document.querySelector('#install-banner')?.remove()});

export async function install(){
 if(deferred){deferred.prompt();try{const r=await deferred.userChoice;if(r?.outcome==='accepted')remember()}catch{}deferred=null;document.querySelector('#install-banner')?.remove();return}
 if(isIOS())showIOSGuide();
}
export function showIOSGuide(){
 let d=document.querySelector('#install-guide');
 if(!d){d=document.createElement('dialog');d.id='install-guide';d.className='dialog install-guide';d.setAttribute('aria-labelledby','install-guide-title');document.body.appendChild(d);
  d.addEventListener('click',e=>{if(e.target===d||e.target.closest('[data-guide-close]'))d.close()})}
 d.innerHTML='<button class="close-button" aria-label="Kapat" data-guide-close>×</button><div class="ig-body"><img src="sinevu-icon-180.png" alt="" width="64" height="64"><h2 id="install-guide-title">Sinevu’yu ana ekrana ekle</h2><p>Uygulama gibi tam ekran açılır, simgesi ana ekranında durur.</p><ol><li><span class="ig-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 8 5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg></span><span>Alttaki <b>Paylaş</b> düğmesine dokun</span></li><li><span class="ig-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg></span><span>Listeyi kaydırıp <b>Ana Ekrana Ekle</b>’yi seç</span></li><li><span class="ig-ico" aria-hidden="true">✓</span><span>Sağ üstten <b>Ekle</b>’ye dokun</span></li></ol><button class="btn primary" data-guide-close>Anladım</button></div>';
 d.showModal();
}
export function maybeShowBanner(){
 if(!canInstall()||dismissedRecently()||document.querySelector('#install-banner'))return;
 const b=document.createElement('div');b.id='install-banner';b.className='install-banner';b.setAttribute('role','dialog');b.setAttribute('aria-label','Sinevu’yu ana ekrana ekle');
 b.innerHTML='<img src="sinevu-icon-180.png" alt="" width="44" height="44"><div class="ib-text"><b>Sinevu’yu ana ekrana ekle</b><span>Uygulama gibi tek dokunuşla aç.</span></div><button class="btn primary ib-add">Ekle</button><button class="ib-close" aria-label="Şimdi değil">×</button>';
 b.querySelector('.ib-add').addEventListener('click',()=>{b.remove();install()});
 b.querySelector('.ib-close').addEventListener('click',()=>{remember();b.classList.add('out');setTimeout(()=>b.remove(),250)});
 document.body.appendChild(b);requestAnimationFrame(()=>b.classList.add('in'));
}
// Show once the user has spent a little time in the app.
export function initInstallBanner(delay=8000){
 if(isStandalone())return;
 setTimeout(maybeShowBanner,delay);
 document.addEventListener('sinevu-installable',()=>setTimeout(maybeShowBanner,delay));
}
