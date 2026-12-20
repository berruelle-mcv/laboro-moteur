// ================================================
//   LABORO — Moteur commun : état global, score, classement, utilitaires
//   (identique pour tous les univers ; ce qui change d'un univers à l'autre
//    est lu dans LABORO_CONFIG, défini par data/univers.js)
// ================================================



// ═══ APPEL SERVEUR AVEC GESTION D'ERREUR FINE ═══
// Distingue proprement 3 cas d'échec, chacun avec un message utilisateur
// adapté, au lieu d'un unique catch générique :
//   - panne réseau (serveur injoignable, pas de connexion)
//   - erreur HTTP (le serveur a répondu mais avec un statut d'erreur)
//   - JSON invalide (le serveur a répondu 200 mais le corps n'est pas
//     du JSON exploitable — cas rare mais qui existait sans diagnostic clair)
// Utilisation : const {ok, data, erreur} = await fetchJSON(url, options);
// - ok===true  → data contient la réponse JSON du serveur
// - ok===false → erreur contient un message prêt à afficher à l'utilisateur
async function fetchJSON(url, options){
  let reponse;
  try{
    reponse = await fetch(url, options);
  }catch(e){
    console.error('fetchJSON — panne réseau :', url, e);
    return { ok:false, type:'reseau', erreur:'Impossible de joindre le serveur LABORO. Vérifie ta connexion internet.' };
  }
  let data;
  try{
    data = await reponse.json();
  }catch(e){
    console.error('fetchJSON — JSON invalide :', url, reponse.status, e);
    return { ok:false, type:'json', erreur:'Réponse inattendue du serveur LABORO (données invalides). Réessaie dans un instant.', status:reponse.status };
  }
  if(!reponse.ok){
    console.error('fetchJSON — erreur HTTP :', url, reponse.status, data);
    // Restriction horaire d'accès élèves : coupe l'accès partout, quel que soit l'appel en cours.
    if(reponse.status === 403 && data && data.erreur === 'ACCES_HORAIRE_BLOQUE' && typeof afficherBlocageHoraire === 'function'){
      afficherBlocageHoraire(data.message);
    }
    return { ok:false, type:'http', erreur:(data && data.erreur) || ('Erreur serveur (code '+reponse.status+').'), status:reponse.status, data };
  }
  return { ok:true, data, status:reponse.status };
}

// ═══ DONNÉES ═══
// Données chargées depuis les fichiers externes :
// - data/competences.js  (COMP, RES)
// - data/missions.js     (MISSIONS_*, MISSIONS)
// - data/catalogue.js    (PRODUITS, CLIENTS, IMPREVU)

// ═══ PROFIL DE L'ÉLÈVE (lot 2f du « modèle de diplôme », 12/12/2026) ═══
// Lit le profil dans DIPLOME.profils (data/diplome.js) via profilDuDiplome() de auth.js
// (identifiant EXACT de la classe). Si la classe n'est pas un profil du diplôme → null (lot 6b : plus d'anciens tests).
function profilApp(classe){
  if(typeof profilDuDiplome !== 'function') return null;
  return profilDuDiplome(classe) || null;
}

// ═══ MESSAGE DU TUTEUR (lot 3b, 18/12/2026) ═══
// Les TEXTES sont dans data/univers.js (LABORO_CONFIG.messages_tuteur), lus par js/habillage.js
// (profil exact → option → niveau → defaut). Ici, seulement les RÈGLES : quelle situation
// s'applique, dans quel ordre (la première qui a un texte pour ce profil l'emporte).
// « Enseignant » est un rôle, pas un profil : son message reste ici.
function getMsg(classe,poste){
  if(classe==='enseignant') return {from:'LABORO — Plateforme pédagogique',txt:"Bienvenue"+((CU&&CU.nom)?" "+CU.nom:"")+". Consultez la vue classe pour suivre vos élèves, valider les missions en attente et générer les analyses de classe."};
  const m=new Date().getMonth(); // 0=jan, 11=dec
  const ud=gUD();
  const missions=Object.values(ud.missions||{});
  const done=missions.filter(x=>x.status==='done').length;
  const att=missions.filter(x=>x.status==='att').length;
  const moy=done>0?Math.round(missions.filter(x=>x.status==='done'&&x.score!=null).reduce((s,x)=>s+x.score,0)/done*10)/10:0;
  // Lot 4c : « dernière année du cursus » lue dans le diplôme (niveau.derniere_annee) ; lot 6b : plus d'anciens tests
  const isTerminale = (typeof estDerniereAnnee==='function') && estDerniereAnnee(classe);
  const sprintFinal=isTerminale&&m>=2; // mars à décembre en Terminale
  const R=getResp(), T=getTutrice();
  // Lot 6b : js/habillage.js est obligatoire ; s'il manque, message neutre (plus d'anciens textes)
  if(typeof messageTuteur !== 'function' || typeof remplirTexte !== 'function') return {from:R.nom+' — '+R.poste,txt:"Bienvenue chez "+getNomCourt()+" ! Lis bien la ressource avant chaque mission."};
  const valeurs={ nom_court:getNomCourt(), resp_nom:R.nom, resp_poste:R.poste, tutrice_nom:T.nom, tutrice_poste:T.poste, att:att, moy:moy, done:done };
  const signe=de=>{ const p=(de==='tutrice')?T:R; return p.nom+' — '+p.poste; };
  const essai=sit=>{ const e=messageTuteur(sit,classe); return (e&&typeof e.texte==='string')?{from:signe(e.de),txt:remplirTexte(e.texte,valeurs)}:null; };
  let r=null;
  if(done===0&&att===0) r=essai('premiere_connexion');
  if(!r&&att>=2) r=essai('missions_en_attente');
  if(!r&&done>=3&&moy<10) r=essai('moyenne_faible');
  if(!r&&done>=3&&moy>=15) r=essai('moyenne_forte');
  if(!r&&sprintFinal) r=essai('sprint_final');
  if(r) return r;
  // Message selon la période, compté en mois de l'ANNÉE SCOLAIRE (0 = septembre)
  const per=messageTuteur('periodes',classe);
  const mScolaire=(m+4)%12;
  if(per&&Array.isArray(per.textes)&&per.textes.length){
    const t=per.textes.find(x=>mScolaire>=x.debut&&mScolaire<=x.fin)||per.textes[per.textes.length-1];
    return {from:signe(per.de),txt:remplirTexte(t.texte,valeurs)};
  }
  // Aucun texte pour ce profil : message neutre (signalé par le vérificateur [HABILLAGE])
  return {from:signe('responsable'),txt:remplirTexte("Bienvenue chez {nom_court} ! Lis bien la ressource avant chaque mission.",valeurs)};
}

// (ancienGetMsg supprimée au lot 6b, 18/12/2026 : les textes sont dans data/univers.js)
function estCompteTest(e){ return !!e && /(^|[._+@-])test/i.test(e.email || e.mail || ''); }
function sansComptesTest(liste){ return (liste || []).filter(function(e){ return !estCompteTest(e); }); }
// ── Accès aux réglages de l'univers (data/univers.js, source unique)
const getCfg = () => (typeof LABORO_CONFIG !== 'undefined' && LABORO_CONFIG) || {};
const getNomEntreprise = () => (getCfg().entreprise || {}).nom || 'LABORO';
// Couleur réelle (#RRGGBB) d'une couleur de thème « var(--th-…) » : nécessaire quand
// on lui ajoute une transparence en suffixe (ex. couleur + '22').
function hexTheme(c){
  const m = /^var\((--[\w-]+)\)$/.exec(c || '');
  if(!m) return c;
  const v = getComputedStyle(document.documentElement).getPropertyValue(m[1]).trim();
  return /^#[0-9A-Fa-f]{6}$/.test(v) ? v : '#6B7280';
}
// Nom court de l'entreprise dans les phrases : « chez Vasseur », « l'équipe LABORO »…
const getNomCourt = () => (getCfg().entreprise || {}).nom_court || 'LABORO';
const getVille = () => (getCfg().entreprise || {}).ville || '';
const getResp = () => {
  const r = (getCfg().personnages || {}).responsable || {};
  return { nom: ((r.prenom||'') + ' ' + (r.nom||'')).trim() || 'Ton responsable', poste: r.poste||'Responsable' };
};
const getTutrice = () => {
  const t = (getCfg().personnages || {}).tutrice || {};
  return { nom: ((t.prenom||'') + ' ' + (t.nom||'')).trim() || 'Ta tutrice', poste: t.poste||'Tutrice' };
};

const gS=()=>{try{return JSON.parse(localStorage.getItem('laboro_s')||'{}')}catch{return{}}};
const sS=d=>localStorage.setItem('laboro_s',JSON.stringify(d));
const gUD=()=>{
  const s=gS();
  if(!s[CU.mail])s[CU.mail]={missions:{},competences:{},notes:{}};
  const ud=s[CU.mail];
  // Mémoriser la classe de l'utilisateur courant dans ses données
  // (nécessaire pour filtrer le classement par classe).
  if(CU.classe && ud.classe !== CU.classe){ ud.classe = CU.classe; }
  // (Lot 6e, 18/12/2026 : regroupement C2.1b→C2.1, B4.x→G4B, C4A.x→G4A supprimé — il écrivait dans
  //  ud.competences des valeurs qu'aucun écran ne lisait, tout est recalculé par calcNiveauComp ;
  //  et « C2.1b → C2.1 » contredisait le référentiel : C2.1b est la compétence 2.2.)
  return ud;
};
const sUD=d=>{const s=gS();s[CU.mail]=d;sS(s)};
const allU=()=>{
  const s=gS();
  const enDemo = CU && CU.mail && CU.mail.indexOf('@laboro-demo.fr')>=0;
  const SYS=['ak','mdj','__ens_ob_done'];
  // Comptes techniques toujours exclus du classement
  const EXCL=['test@laboro-test.fr','ana@laboro-test.fr','pascal@laboro.fr','eleve.test@laboro-demo.fr'];
  return Object.keys(s)
    .filter(k=>!SYS.includes(k) && !EXCL.includes(k) && k.includes('@') && !k.startsWith('_'))
    .filter(k=>{
      const estDemo = k.indexOf('@laboro-demo.fr')>=0;
      // En mode démo : ne garder QUE les comptes démo. Hors démo : exclure les comptes démo.
      return enDemo ? estDemo : !estDemo;
    })
    .map(k=>({mail:k,...s[k]}));
};

const getMDJ=()=>{try{return JSON.parse(localStorage.getItem('laboro_mdj')||'{}')}catch{return{}}};
const setMDJ=d=>localStorage.setItem('laboro_mdj',JSON.stringify(d));

// ═══ SCORE LABORO (70 qualité / 30 engagement) — validé par Pascal le 25/09/2026 ═══
// Calculé UNIQUEMENT à partir des missions validées et de leur note, pour que
// l'élève et la Vue classe (données serveur) affichent toujours le même chiffre.
//   • Qualité  /70 : moyenne des notes, pondérée par bloc de compétences, ramenée sur 70
//   • Engagement /30 : 3 pts par mission validée, plafonné à 10 missions
// (L'ancien bonus "progression" est supprimé : il n'existait que dans le navigateur
//  de l'élève et valait +10 dès la 1re soumission — cause de l'écart élève / Vue classe.)
const SCORE_PTS_PAR_MISSION = 3, SCORE_MISSIONS_MAX = 10;
function calcScoreDetail(ud){
  const ms=Object.values((ud&&ud.missions)||{});
  const done=ms.filter(m=>m.status==='done'&&m.score!=null);
  let sw=0,wt=0,nb=0;
  done.forEach(m=>{
    const mis=MISSIONS.find(x=>x.id===m.id);
    if(!mis)return;
    // Lot 4b (18/12/2026) : poids = coef de l'épreuve du bloc de la mission, lu dans DIPLOME.epreuves (profil.js)
    const c=(typeof coefMission==='function')?coefMission(mis.comp):1;
    sw+=m.score*c;wt+=c;nb++;
  });
  const moyenne=wt?sw/wt:0;                                   // moyenne pondérée /20
  const qualite=Math.round(moyenne/20*70);                    // /70
  const engagement=Math.min(nb,SCORE_MISSIONS_MAX)*SCORE_PTS_PAR_MISSION; // /30
  return {total:qualite+engagement, qualite, engagement, moyenne, nb};
}
function calcScore(ud){ return calcScoreDetail(ud).total; }

// ═══ CLASSEMENT ═══
// Classement filtré PAR CLASSE : un élève ne voit que les élèves de sa propre classe.
// La classe de chaque user est lue depuis ses données stockées (u.classe).
// L'utilisateur courant (CU) est toujours rattaché à CU.classe.
// ═══ CLASSEMENT SERVEUR (comptes connectés au backend) ═══
// Le calcul du score reste 100% client (calcScore), seules les données brutes
// des progressions de chaque élève de la classe viennent du serveur — évite
// de dupliquer la logique de notation côté backend.
let CLASSEMENT_CACHE = {};
let CLASSEMENT_META = {};

async function refreshClassementServeur(classe){
  const token = localStorage.getItem('laboro_token');
  if(!token || !classe || classe==='enseignant') return;
  const meta = CLASSEMENT_META[classe] || (CLASSEMENT_META[classe] = {lastFetch:0, fetching:false});
  if(meta.fetching) return;
  if(Date.now() - meta.lastFetch < 15000) return; // évite de spammer le serveur
  meta.fetching = true;
  // Le serveur détermine la classe réelle de l'élève connecté à partir de son jeton
  // (et non du code générique niveau-option) : évite toute ambiguïté si 2 classes
  // partagent le même niveau/option (ex: 2 groupes de 2nde attribués à 2 enseignants).
  const r = await fetchJSON(LABORO_API + '/api/classement/moi', {
    headers: { 'Authorization': 'Bearer ' + token }
  });
  meta.fetching = false;
  meta.lastFetch = Date.now();
  if(!r.ok || !r.data.ok) return;
  const list = (r.data.eleves||[]).filter(function(e){ return !estCompteTest(e) || (CU && e.email === CU.mail); }).map(function(e){
    const missions = {};
    Object.entries(e.missions || {}).forEach(function(entry){
      const mid = entry[0], p = entry[1];
      missions[mid] = {
        id: mid, // requis par calcScore() pour retrouver la mission (comp, coefficient) dans MISSIONS
        status: p.statut === 'valide' ? 'done' : (p.statut === 'a_examiner' || p.statut === 'soumis' ? 'att' : 'wip'),
        score: p.score
      };
    });
    const ud = { missions: missions };
    return { nom: ((e.prenom?e.prenom+' ':'')+e.nom).trim(), mail: e.email, score: calcScore(ud), classe: classe };
  }).sort(function(a,b){ return b.score - a.score; });
  const changed = JSON.stringify(list) !== JSON.stringify(CLASSEMENT_CACHE[classe]);
  CLASSEMENT_CACHE[classe] = list;
  if(changed && typeof renderDashboard==='function'){
    const dp = document.getElementById('panel-dashboard');
    if(dp && dp.classList.contains('on')) renderDashboard();
  }
}

function getClassement(classe){
  const token = localStorage.getItem('laboro_token');
  if(token && classe && classe!=='enseignant'){
    refreshClassementServeur(classe); // rafraîchit en arrière-plan (throttlé)
    return CLASSEMENT_CACHE[classe] || [];
  }
  // Ancien comportement local (comptes de test non connectés au serveur)
  const users = allU().filter(u => u.mail && !u.mail.includes('berruelle'));
  return users
    .map(u => {
      // Classe de cet utilisateur : stockée dans ses données, ou CU.classe si c'est l'utilisateur courant
      const uClasse = u.classe || (CU && u.mail === CU.mail ? CU.classe : null);
      return { nom: u.nom || u.mail, mail: u.mail, score: calcScore(u), classe: uClasse };
    })
    // Ne garder que les élèves de la même classe (si une classe est demandée)
    .filter(u => !classe || u.classe === classe)
    .sort((a, b) => b.score - a.score);
}

// ═══ FILTRE COMPÉTENCES — adapté à la classe de l'élève ═══
// Appelée à chaque renderMissions() pour adapter le menu aux compétences accessibles.
// Règles (lot 6b) : élève → DIPLOME.profils[].filtres ; enseignant → blocs et transversales du diplôme qui ont des missions.
function updateFiltreComp() {
  const sel = document.getElementById('f-comp');
  if (!sel || !CU) return;
  const cls = CU.classe || '';
  const isEns  = cls === 'enseignant';
  // Lot 6b (18/12/2026) : menu entièrement lu dans data/diplome.js (plus d'intitulés du Bac Pro MCV dans le moteur).
  //   élève : DIPLOME.profils[].filtres, dans leur ordre ; intitulés = blocs[].libelle_menu (sinon label) / transversales[].label
  //   enseignant : blocs puis compétences transversales du diplôme qui ont des missions
  const pr = isEns ? null : profilApp(cls);
  const D = (typeof DIPLOME !== 'undefined' && DIPLOME) || {};
  const toutes = { v: '', l: 'Toutes compétences' };
  const libelleDiplome = function(code){
    const b = (D.blocs || []).find(x => x.filtre === code);
    if (b) return b.libelle_menu || b.label;
    const t = (D.transversales || []).find(x => x.code === code);
    return t ? t.label : null;
  };
  const aMissions = function(prefixe){ return typeof MISSIONS !== 'undefined' && MISSIONS.some(function(m){ return m.comp && m.comp.indexOf(prefixe) === 0; }); };
  let options = [toutes];
  if (pr && Array.isArray(pr.filtres)) {
    options = options.concat(pr.filtres.map(code => ({ v: code, l: libelleDiplome(code) || code })));
  } else if (isEns) {
    options = options
      .concat((D.blocs || []).filter(function(b){ return b.filtre && aMissions(b.filtre); }).map(function(b){ return { v: b.filtre, l: b.libelle_menu || b.label }; }))
      .concat((D.transversales || []).filter(function(t){ return aMissions(t.code); }).map(function(t){ return { v: t.code, l: t.label }; }));
  }

  // Mémoriser la valeur courante avant de reconstruire
  const current = sel.value;
  sel.innerHTML = options
    .map(o => `<option value="${o.v}"${o.v === current ? ' selected' : ''}>${o.l}</option>`)
    .join('');
}
