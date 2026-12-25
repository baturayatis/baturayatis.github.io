/* Atış Cari bulut katmanı: Google girişi + Firestore. cari.js'in beklediği arayüzü sağlar.
   Firebase web ayarı gizli değildir; erişimi firestore.rules korur (cari/{uid}/musteriler/{id}). */
const CONFIG = {apiKey: 'AIzaSyD4veP22hrLKfR01n5vJ-nnwTiLVlq_7YU', authDomain: 'izlerim-35e0a.firebaseapp.com', projectId: 'izlerim-35e0a', storageBucket: 'izlerim-35e0a.firebasestorage.app', messagingSenderId: '838123513440', appId: '1:838123513440:web:8911c402a08b01d1e34505'};
const base = 'https://www.gstatic.com/firebasejs/13.5.1/firebase-';
const $ = id => document.getElementById(id);
const kod = e => String(e?.code || '').split('/').at(-1);
let yap; const hazir = new Promise(r => yap = r);

const sar = e => ({code: {'permission-denied': 'invalid_argument', 'resource-exhausted': 'quota_exceeded'}[kod(e)] || 'unavailable', message: String(e?.message || e)});
function kur(F, fs, uid) {
  const yol = p => { const [c, id] = p.split('/'); return F.doc(fs, 'cari', uid, c, id); };
  // Yazma önce cihaza işlenir; sunucu onayı gecikirse beklemeden devam edilir, bağlantı gelince gönderilir.
  const yaz = async p => {
    let gec = false; p = p.catch(e => { if (gec) dispatchEvent(new CustomEvent('cari-hata', {detail: sar(e)})); throw sar(e); });
    const r = await Promise.race([p.then(() => 1), new Promise(r => setTimeout(r, navigator.onLine ? 5000 : 300))]);
    if (!r) { gec = true; p.catch(() => {}); dispatchEvent(new CustomEvent('cari-bilgi', {detail: 'Cihaza kaydedildi. İnternet gelince buluta gönderilecek.'})); }
  };
  return {
    doc: p => ({
      set: d => yaz(F.setDoc(yol(p), d)),
      update: d => yaz(F.setDoc(yol(p), d, {merge: true})), // iç içe haritaları birleştirir
      delete: () => yaz(F.deleteDoc(yol(p)))
    }),
    collection: c => ({onSnapshot: (ok, no) => F.onSnapshot(F.collection(fs, 'cari', uid, c), {includeMetadataChanges: true},
      s => ok({docs: s.docs, empty: s.empty, metadata: s.metadata}), e => { if (kod(e) === 'permission-denied') return dispatchEvent(new Event('cari-yetkisiz')); no(sar(e)); })})
  };
}

/* Dosya: telefonda paylaşım menüsü, bilgisayarda indirme */
const TUR = {pdf: 'application/pdf', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'};
async function save({filename, data}) {
  const type = TUR[filename.split('.').pop()] || 'application/octet-stream', f = new File([data], filename, {type});
  const paylas = () => navigator.share({files: [f]}).catch(e => { if (e.name === 'AbortError') throw {code: 'declined'}; throw e; });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({files: [f]})) {
    try { await paylas(); return {status: 'saved'}; }
    catch (e) {
      if (e.name !== 'NotAllowedError') throw e;
      const d = $('dPay'); $('payAd').textContent = filename; d.showModal(); // dokunuş süresi geçtiyse yeniden dokunulur
      return new Promise((ok, no) => { d.onclose = () => no({code: 'declined'}); $('payOk').onclick = () => paylas().then(() => { d.onclose = null; d.close(); ok({status: 'saved'}); }, e => { d.onclose = null; d.close(); no(e); }); });
    }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = filename; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
  return {status: 'saved'};
}
window.claude = {use: async n => n === 'db' ? hazir : n === 'downloads' ? {save} : null};

const ekran = m => { $('giris').hidden = false; $('app').hidden = true; $('gMsg').textContent = m || ''; };
(async () => {
  try {
    const [A, U, F] = await Promise.all(['app', 'auth', 'firestore'].map(x => import(base + x + '.js')));
    const app = A.initializeApp(CONFIG, 'cari'), auth = U.getAuth(app);
    auth.languageCode = 'tr';
    const fs = F.initializeFirestore(app, {localCache: F.persistentLocalCache({tabManager: F.persistentMultipleTabManager()})});
    let acik = false;
    addEventListener('cari-yetkisiz', async () => { sessionStorage.cariMsg = 'Bu Google hesabının Atış Cari’ye erişimi yok.'; await U.signOut(auth).catch(() => {}); });
    $('gir').onclick = async () => {
      const p = new U.GoogleAuthProvider(); p.setCustomParameters({prompt: 'select_account'}); $('gMsg').textContent = '';
      try { await U.signInWithPopup(auth, p); }
      catch (e) { const k = kod(e); $('gMsg').textContent = /popup-closed|cancelled/.test(k) ? '' : k === 'popup-blocked' ? 'Tarayıcı giriş penceresini engelledi. Pencerelere izin verip tekrar dene.' : 'Giriş yapılamadı. İnternet bağlantını kontrol edip tekrar dene.'; }
    };
    $('cik').onclick = async () => { await U.signOut(auth); try { await F.terminate(fs); await F.clearIndexedDbPersistence(fs); } catch (e) { console.error(e); } location.replace('./'); };
    U.onAuthStateChanged(auth, u => {
      if (!u) { if (acik) return location.reload(); const m = sessionStorage.cariMsg; delete sessionStorage.cariMsg; return ekran(m); }
      if (acik) return; acik = true;
      $('giris').hidden = true; $('app').hidden = false; $('cik').hidden = false; $('cik').textContent = 'Çıkış'; $('cik').title = u.email || '';
      yap(kur(F, fs, u.uid));
    });
  } catch (e) { console.error(e); ekran('Bağlantı kurulamadı. İnternetini kontrol edip sayfayı yeniden aç.'); $('gir').hidden = true; }
})();
let kurIst; addEventListener('beforeinstallprompt', e => { e.preventDefault(); kurIst = e; const b = $('install'); b.hidden = false; b.textContent = 'Uygulamayı kur'; b.onclick = async () => { await kurIst.prompt(); b.hidden = true; }; });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(console.error);
