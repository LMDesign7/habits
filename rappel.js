/* ═══ Rappel de 21h ═══
   L'iPhone reçoit la notification même app fermée. Ici : l'autoriser, la
   couper, l'essayer. L'envoi se fait côté Supabase (supabase/functions/rappel). */
window.Rappel = (() => {
  const ACTIF = 'rappel_actif', VU = 'rappel_vu';
  const $ = id => document.getElementById(id);
  const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const installee = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const possible = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  let occupe = false, message = '';

  async function appel(corps){
    if(!window.rappelAppel) throw new Error('hors ligne');
    return window.rappelAppel(corps);
  }

  function etat(){
    if(iOS && !installee()) return 'installer';
    if(!possible()) return 'impossible';
    if(Notification.permission === 'denied') return 'bloque';
    return localStorage.getItem(ACTIF) && Notification.permission === 'granted' ? 'actif' : 'inactif';
  }

  const TEXTES = {
    installer: ['Ouvre l\'app installée', 'Ouvre Habits depuis l\'icône de ton écran d\'accueil, pas depuis Safari.'],
    impossible: ['Indisponible ici', 'Cet appareil ne sait pas recevoir les notifications de Habits.'],
    bloque: ['Notifications bloquées', 'Va dans Réglages de l\'iPhone > Notifications > Habits, puis autorise-les.'],
    inactif: ['Rappel coupé', 'Une notification chaque soir à 21h. Rien si tout est déjà coché.'],
    actif: ['Rappel activé', 'Chaque soir à 21h. Rien si tout est déjà coché.'],
  };

  function render(){
    const e = etat();
    $('rappelHub').textContent = e === 'actif' ? 'Activé' : '';
    $('rappelDot').className = 'cloud-dot ' + (e === 'actif' ? 'synced' : e === 'bloque' ? 'error' : '');
    $('rappelMain').textContent = TEXTES[e][0];
    $('rappelSub').textContent = TEXTES[e][1];
    $('rappelActiver').style.display = e === 'inactif' ? 'block' : 'none';
    $('rappelEssai').style.display = $('rappelCouper').style.display = e === 'actif' ? 'block' : 'none';
    ['rappelActiver','rappelEssai','rappelCouper'].forEach(id => { $(id).disabled = occupe; });
    $('rappelActiver').textContent = occupe ? 'Un instant…' : 'Activer le rappel';
    $('rappelInfo').textContent = message;
  }

  const octets = s => Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')), c => c.charCodeAt(0));
  const pareil = (a, b) => a && a.byteLength === b.length && new Uint8Array(a).every((x,i) => x === b[i]);

  async function abonner(){
    const cle = octets((await appel({ action:'cle' })).cle);
    const sw = await navigator.serviceWorker.ready;
    let s = await sw.pushManager.getSubscription();
    // Abonnement fait avec une autre clé : inutilisable, on le refait.
    if(s && s.options && s.options.applicationServerKey && !pareil(s.options.applicationServerKey, cle)){ await s.unsubscribe(); s = null; }
    if(!s) s = await sw.pushManager.subscribe({ userVisibleOnly:true, applicationServerKey:cle });
    await appel({ action:'activer', abonnement:s.toJSON() });
    localStorage.setItem(ACTIF, '1');
    localStorage.setItem(VU, todayKey());
  }

  async function faire(travail, echec){
    if(occupe) return;
    occupe = true; message = ''; render();
    try { await travail(); }
    catch(e){ console.error('[rappel]', e); message = e.message === 'connexion requise' ? 'Connecte-toi d\'abord dans Réglages > Sauvegarde.' : echec; }
    occupe = false; render();
  }

  function activer(){
    // La demande doit partir directement du toucher, sinon l'iPhone la refuse.
    const demande = Notification.requestPermission();
    return faire(async () => {
      if(await demande !== 'granted') return;
      await abonner();
      message = 'C\'est activé. Fais un essai pour vérifier.';
    }, 'Activation impossible. Vérifie ta connexion et réessaie.');
  }
  function essai(){
    return faire(async () => {
      await abonner();
      const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
      await appel({ action:'essai', endpoint:s.endpoint });
      message = 'Envoyé. La notification arrive dans quelques secondes.';
    }, 'L\'essai n\'est pas parti. Réessaie dans un instant.');
  }
  function couper(){
    return faire(async () => {
      const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
      if(s){ await appel({ action:'couper', endpoint:s.endpoint }); await s.unsubscribe(); }
      localStorage.removeItem(ACTIF);
    }, 'Impossible de couper le rappel. Réessaie dans un instant.');
  }

  /* L'iPhone perd parfois l'abonnement sans prévenir. Une fois par jour, à
     l'ouverture de l'app, on vérifie et on le refait si besoin. */
  async function verifier(){
    if(etat() !== 'actif' || localStorage.getItem(VU) === todayKey()) return;
    try { await abonner(); } catch(e){ console.warn('[rappel] vérification', e); }
    render();
  }

  function ouvrir(){ message = ''; render(); $('rappelOverlay').classList.add('open'); }

  /* La notification ouvre /?rappel=2026-12-29 : on affiche ce jour-là, même
     si elle est touchée après minuit ou si l'app était restée ailleurs. */
  function ouvrirJour(cle){
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(cle || '');
    if(!m) return;
    const d = new Date(+m[1], +m[2]-1, +m[3], 12);
    if(isNaN(d) || d > new Date(Date.now() + 864e5)) return;
    document.querySelectorAll('.overlay.open').forEach(o => { if(o.id !== 'conflictOverlay') o.classList.remove('open'); });
    selectedDate = d;
    switchTab('home'); switchHabView('jour');
    loadState(); renderHeader(); renderWeek(); renderHabits(); updateProgress();
  }

  function demarrer(){
    const u = new URL(location.href), j = u.searchParams.get('rappel');
    if(j){ u.searchParams.delete('rappel'); history.replaceState(null, '', u.pathname + u.search + u.hash); ouvrirJour(j); }
    if('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if(e.data && e.data.rappel) ouvrirJour(e.data.rappel); });
    $('rappelOverlay').addEventListener('click', e => { if(e.target.id === 'rappelOverlay') e.target.classList.remove('open'); });
    render();
  }
  demarrer();
  return { ouvrir, activer, essai, couper, verifier, render };
})();
