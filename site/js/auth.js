// ── Restriction horaire d'accès élèves : coupe l'accès et affiche l'écran de blocage ──
function afficherBlocageHoraire(message){
  // Évite les doubles affichages si plusieurs requêtes échouent en même temps
  if(document.getElementById('blocage') && document.getElementById('blocage').classList.contains('on')) return;
  localStorage.removeItem('laboro_token');
  localStorage.removeItem('laboro_u');
  localStorage.removeItem('laboro_est_admin');
  if(typeof CU !== 'undefined') CU = null;
  document.querySelectorAll('.scr').forEach(function(s){ s.classList.remove('on'); });
  const blocageMsg = document.getElementById('blocage-msg');
  if(blocageMsg) blocageMsg.textContent = message || "La plateforme LABORO n'est pas accessible pour le moment.";
  const blocage = document.getElementById('blocage');
  if(blocage) blocage.classList.add('on');
}

// ── Affichage erreur inline (remplace les alert() natifs) ──
function showLoginError(msg){
  let el = document.getElementById('login-error');
  if(!el){
    el = document.createElement('div');
    el.id = 'login-error';
    el.style.cssText = 'margin-top:10px;padding:10px 14px;background:#FEE2E2;border:1px solid #FCA5A5;border-radius:8px;font-size:12px;color:#B91C1C;font-weight:600;display:flex;align-items:center;gap:8px;animation:fadeIn .2s ease';
    el.innerHTML = '<span style="flex-shrink:0">⚠️</span><span id="login-error-txt"></span>';
    const btn = document.getElementById('btn-li') || document.querySelector('.btn-li');
    if(btn && btn.parentNode) btn.parentNode.insertBefore(el, btn.nextSibling);
  }
  document.getElementById('login-error-txt').textContent = msg;
  el.style.display = 'flex';
  clearTimeout(el._t);
  el._t = setTimeout(function(){ el.style.display='none'; }, 5000);
}

// ================================================
//   LABORO — Moteur commun : authentification, login, logout, onboarding
//   Version 1.0 — Architecture modulaire
// ================================================

// ═══ LOGIN ═══
// (updatePoste() supprimée au lot 6b, 18/12/2026 : code mort, plus appelée nulle part)
// ── Lot 2d-c (12/12/2026) : profils et intitulés de poste ──
// Profil de data/diplome.js dont l'id est EXACTEMENT la classe (CU.classe vient du
// serveur sous cette forme) ; null si diplome.js manque ou si ce n'est pas un profil.
// Lot 6e : une seule fonction « profil exact », profilDeClasse() de js/profil.js (ce nom reste pour les appelants).
function profilDuDiplome(cls){
  return (typeof profilDeClasse === 'function') ? profilDeClasse(cls) : null;
}
// Intitulé de poste du profil. Lot 3a (18/12/2026) : le TEXTE est lu dans data/univers.js
// (LABORO_CONFIG.postes[…].titre) par js/habillage.js — règle profil → option → niveau → defaut.
// Même intitulé partout (barre latérale, en-tête, fiche de poste). Rien trouvé → texte neutre.
// « Enseignant » est un rôle, pas un profil du diplôme : il reste ici.
function posteDuProfil(cls){
  if(cls === 'enseignant') return 'Enseignant — Accès direction';
  return ((typeof intitulePoste === 'function') && intitulePoste(cls)) || 'Collaborateur(trice)';   // lot 6b : plus d'anciens textes
}
// Libellé d'un profil pour le menu « ana » (📗 2nde, 📘 1ère AGEC, 📕 Term. AGEC…).
// Lot 6b : libellé du profil dans data/univers.js (LABORO_CONFIG.niveaux) ; pastille selon la place du
// niveau dans le cursus (DIPLOME.niveaux) : 📕 = dernier niveau, 📘 = avant-dernier, 📗 = celui d'avant.
function libelleProfil(p){
  const nivs = (typeof DIPLOME !== 'undefined' && DIPLOME && Array.isArray(DIPLOME.niveaux)) ? DIPLOME.niveaux.map(function(n){ return n.id; }) : [];
  const rang = nivs.indexOf(p.niveau), depuisFin = rang < 0 ? -1 : nivs.length - 1 - rang;
  const pastille = ['📕', '📘', '📗'][depuisFin] || '👤';
  return pastille + ' ' + ((typeof libelleNiveauUnivers === 'function' && libelleNiveauUnivers(p.id)) || p.id);
}
// Vérification au chargement (console). Depuis le lot 3a, les intitulés de poste sont
// vérifiés par js/habillage.js (préfixe [HABILLAGE]) : ils diffèrent volontairement des anciens.
(function(){
  function verifier(){
    if(typeof DIPLOME === 'undefined' || !DIPLOME || !Array.isArray(DIPLOME.profils)){
      console.error('[AUTH] ❌ data/diplome.js absent : menu « ana » réduit à « Enseignant ».'); return;
    }
    if(typeof intitulePoste !== 'function') console.error('[AUTH] ❌ js/habillage.js absent : intitulés de poste neutres (« Collaborateur(trice) »).');
    console.info('[AUTH] ✅ menu « ana » : ' + DIPLOME.profils.length + ' profil(s) de diplome.js ; intitulés de poste : data/univers.js (voir [HABILLAGE])');
  }
  function lancer(){ try { verifier(); } catch(e){ console.warn('[AUTH] auto-vérification interrompue :', e); } }
  if(document.readyState === 'complete') setTimeout(lancer, 0);
  else window.addEventListener('load', function(){ setTimeout(lancer, 0); });
})();

// Outil de test (Pascal) : menu d'accès rapide à tous les profils.
// Déclenché en tapant "ana" dans le champ mail (sur doLogin ET doLoginServeur).
// Raccourci VOLONTAIRE et permanent, demandé par Pascal : ne jamais le retirer
// sans sa demande explicite (confirmé à plusieurs reprises).
function ouvrirAccesRapide(){
  // Lot 2d-c : profils lus dans data/diplome.js (chaque univers n'affiche que les siens) ; lot 6b : plus d'ancienne liste.
  const profilsDiplome = (typeof DIPLOME !== 'undefined' && DIPLOME && Array.isArray(DIPLOME.profils))
    ? DIPLOME.profils.map(function(p){ return {cls:p.id, label:libelleProfil(p)}; }) : [];
  const profils = [{cls:'enseignant', label:'👨‍🏫 Enseignant'}].concat(profilsDiplome);
  const overlay = document.createElement('div');
  overlay.id = 'ana-menu';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:9999;display:flex;align-items:center;justify-content:center';
  const box = document.createElement('div');
  box.style.cssText = 'background:#fff;border-radius:16px;padding:28px;min-width:280px;text-align:center';
  box.innerHTML = '<div style="font-size:16px;font-weight:800;color:var(--th-fonce);margin-bottom:20px">🔑 Accès rapide Pascal</div>';
  profils.forEach(function(p){
    const btn = document.createElement('button');
    btn.textContent = p.label;
    btn.style.cssText = 'display:block;width:100%;margin-bottom:8px;padding:12px;background:var(--th-fond);color:var(--th-fonce);border:none;border-radius:8px;cursor:pointer;font-size:13px;font-weight:700';
    btn.onclick = function(){
      document.body.removeChild(overlay);
      // Mêmes intitulés que la vraie connexion (décision de Pascal, 12/12/2026)
      const poste = posteDuProfil(p.cls);
      finishLogin('pascal@laboro.fr', p.cls, poste, 'Pascal');
    };
    box.appendChild(btn);
  });
  overlay.appendChild(box);
  document.body.appendChild(overlay);
}

// (ancien doLogin() de la version pré-serveur, supprimé le 20/09/2026 — code mort,
// jamais appelé depuis le passage à doLoginServeur(). Contenait un hash de code
// d'accès enseignant exposé côté client inutilement.)
function finishLogin(mail,cls,poste,nomParam){
  const nom=nomParam||mail.split('@')[0].replace(/[._]/g,' ').replace(/\b\w/g,l=>l.toUpperCase());
  CU={mail,classe:cls,poste,nom};
  localStorage.setItem('laboro_u',JSON.stringify(CU));
  const s=gS();
  const isNew=!s[mail];
  document.getElementById('login').classList.remove('on');
  if(cls==='enseignant'){
    const s2=gS();
    if(!s2['__ens_ob_done']){startObEns();}
    else{showApp();}
  }
  else if(isNew){
    // Charte d'abord, puis onboarding
    setTimeout(function(){
      if(typeof checkCharte === 'function') checkCharte();
      // Démarrer l'onboarding après acceptation de la charte
      const charteEl = document.getElementById('charte-laboro');
      if(charteEl && charteEl.style.display !== 'none'){
        // La charte est visible — on attend qu'elle soit acceptée
        // accepterCharte() appellera startOb() ensuite
        window.__pendingOnboarding = true;
      } else {
        startOb();
      }
    }, 100);
  }
  else{
    setTimeout(function(){
      if(typeof checkCharte === 'function') checkCharte();
      showApp();
    }, 100);
  }
}
function startOb(){
  document.getElementById('onboarding').classList.add('on');
  const prenom=CU.nom.split(' ')[0];
  document.getElementById('ob-prenom').textContent=prenom;
  // Peupler le badge employé
  const badgeNom=document.getElementById('ob-badge-nom');
  const badgePoste=document.getElementById('ob-badge-poste');
  if(badgeNom) badgeNom.textContent=CU.nom||'—';
  if(badgePoste) badgePoste.textContent=CU.poste||'Collaborateur(trice)';
  const badgeNom2=document.getElementById('ob-badge-nom2');
  const badgePoste2=document.getElementById('ob-badge-poste2');
  const badgeInit=document.getElementById('ob-badge-init');
  if(badgeNom2) badgeNom2.textContent=CU.nom||'—';
  if(badgePoste2) badgePoste2.textContent=CU.poste||'Collaborateur(trice)';
  if(badgeInit) badgeInit.textContent=(CU.nom||'?').split(' ').map(w=>w[0]).join('').substring(0,2).toUpperCase();
  // Adapter le contenu selon le niveau
  const cls=CU.classe||'';
  // Lot 4c : « dernière année du cursus » lue dans le diplôme (niveau.derniere_annee) ; lot 6b : plus d'anciens tests
  const estTermOb=(typeof estDerniereAnnee==='function')&&estDerniereAnnee(cls);
  const ob3=document.getElementById('ob3');
  if(ob3){
    let msg='';
    // Lot 4d (18/12/2026) : textes de l'écran 3 lus dans data/univers.js (LABORO_CONFIG.accueil, règle
    // profil → option → niveau → defaut) ; le moteur ne garde que les 3 mises en page et des textes neutres.
    // Épreuves présentées : data/diplome.js (titre_court, coef, contenu). Un diplôme sans épreuve à
    // présenter n'a pas l'écran « épreuves » ; le conseil « portfolio » n'apparaît que si le profil en a un.
    const epAcc=(typeof epreuvesAccueil==='function')?epreuvesAccueil():null;
    const pfAccueil=(typeof profilChamp==='function')?profilChamp(cls,'portfolio'):undefined;
    const vAcc={nom_court:getNomCourt()};
    const tAcc=function(t){ return (typeof remplirTexte==='function')?remplirTexte(t,vAcc):String(t==null?'':t).replace(/\{nom_court\}/g,getNomCourt()); };
    const NEUTRE_DECOUVERTE={modele:'decouverte',surtitre:"Mode d'emploi",titre:'Comment ça fonctionne ?',sous_titre:'3 étapes simples pour chaque mission.',etapes:[
      {titre:'📚 Tu apprends la notion',texte:"Chaque mission commence par une ressource courte. Lis-la — elle contient tout ce qu'il faut savoir."},
      {titre:'✍️ Tu réponds aux questions',texte:"Des situations réelles chez {nom_court} — tu observes, tu identifies, tu complètes. C'est guidé."},
      {titre:'⭐ Tu progresses',texte:'Ton enseignant valide tes réponses. Tu montes en compétences et tu débloques de nouvelles missions.'}]};
    const NEUTRE_EPREUVES={modele:'epreuves',titre:'Prêt(e) pour tes épreuves ?',sous_titre:"Cette année, tu passes les épreuves de ton diplôme. LABORO t'y prépare directement.",prefixe_epreuve:'Épreuve',
      conseil_portfolio:'<strong>Ton portfolio LABORO</strong> reprend les compétences que tu as travaillées. Génère-le depuis ton espace avant chaque épreuve.'};
    let acc=(typeof habillagePour==='function')?habillagePour(getCfg().accueil,cls):null;
    if(!acc) acc=(estTermOb && epAcc && epAcc.length) ? NEUTRE_EPREUVES : NEUTRE_DECOUVERTE;
    if(acc.modele==='epreuves' && !(epAcc && epAcc.length)) acc=NEUTRE_DECOUVERTE;   // aucune épreuve à présenter
    const etapesAcc=Array.isArray(acc.etapes)?acc.etapes:[];
    if(acc.modele==='epreuves'){
      const couleursOb=['var(--th-accent)','var(--th-second)','var(--th-fonce)'];
      const etapesEp=epAcc.map(function(e,i){
        return `
        <div class="ob-step"><div class="ob-step-n" style="background:${couleursOb[i%couleursOb.length]};color:#fff">${e.code}</div><div>
          <div class="ob-step-t">${tAcc(acc.prefixe_epreuve||'Épreuve')} ${e.code} — ${e.titre} <span style="font-size:10px;opacity:.7">coef. ${e.coef}</span></div>
          <div class="ob-step-d">${e.contenu}</div>
        </div></div>`;
      }).join('')+`
      `;
      msg=`<div class="ob-h1">${tAcc(acc.titre)}</div>
      <div class="ob-sub">${tAcc(acc.sous_titre)}</div>
      <div class="ob-steps">
${etapesEp}      </div>
      ${(pfAccueil===false||!acc.conseil_portfolio)?'':`<div style="background:var(--th-fond,#F8FAFF);border-radius:10px;padding:12px 16px;margin-top:10px;font-size:12px;color:#374151">
        💡 ${tAcc(acc.conseil_portfolio)}
      </div>`}`;
    } else if(acc.modele==='etapes'){
      const couleursEt=['var(--th-accent)','var(--th-second)','var(--th-fonce)'];
      msg=`<div class="ob-h1">${tAcc(acc.titre)}</div>
      <div class="ob-sub">${tAcc(acc.sous_titre)}</div>
      <div class="ob-steps">`+etapesAcc.map(function(e,i){ return `
        <div class="ob-step"><div class="ob-step-n" style="background:${couleursEt[i%couleursEt.length]};color:#fff">${i+1}</div><div>
          <div class="ob-step-t">${tAcc(e.titre)}</div>
          <div class="ob-step-d">${tAcc(e.texte)}</div>
        </div></div>`; }).join('')+`
      </div>`;
    } else {
      const couleursDc=['var(--th-fonce)','var(--th-accent)','var(--th-principal)'];
      msg=`<div style="font-size:11px;font-weight:700;color:var(--th-second);text-transform:uppercase;letter-spacing:1px;margin-bottom:10px">${tAcc(acc.surtitre||'')}</div>
      <div style="font-size:22px;font-weight:900;color:var(--th-fonce);margin-bottom:6px">${tAcc(acc.titre)}</div>
      <div style="font-size:13px;color:#6B7280;margin-bottom:20px">${tAcc(acc.sous_titre)}</div>
      <div style="display:flex;flex-direction:column;gap:12px;margin-bottom:8px">`+etapesAcc.map(function(e,i){ return `
        <div style="display:flex;align-items:flex-start;gap:14px;padding:14px 16px;background:#F8FAFF;border-radius:12px;border:1px solid var(--th-ciel)">
          <div style="width:34px;height:34px;background:${couleursDc[i%couleursDc.length]};border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:16px;font-weight:900;color:#fff;flex-shrink:0">${i+1}</div>
          <div><div style="font-size:13px;font-weight:800;color:var(--th-fonce);margin-bottom:3px">${tAcc(e.titre)}</div>
          <div style="font-size:12px;color:#6B7280;line-height:1.5">${tAcc(e.texte)}</div></div>
        </div>`; }).join('')+`
      </div>`;
    }
    const wrapStart='<div style="background:#fff;border-radius:16px;padding:28px 32px;max-width:560px;width:100%;box-shadow:0 8px 40px rgba(0,0,0,.15)">';
    const navHtml='<div style="display:flex;justify-content:space-between;align-items:center;margin-top:16px"><button class="ob-btn-prev" onclick="obPrev()" style="background:#F3F4F6;border:none;color:#374151;padding:10px 20px;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer">← Précédent</button><div style="display:flex;gap:10px"><button onclick="skipOb()" style="background:none;border:1px solid #E5E7EB;color:#6B7280;padding:10px 16px;border-radius:8px;font-size:12px;cursor:pointer">Passer</button><button class="ob-btn-next" onclick="obNext()" style="background:var(--th-fonce);border:none;color:#fff;padding:10px 24px;border-radius:8px;font-size:13px;font-weight:700;cursor:pointer">Commencer mes missions →</button></div></div></div>';
    ob3.innerHTML=wrapStart+msg+navHtml;
  }
  obStep=0;updateOb();
}
// Nombre d'étapes = nombre de panneaux .obp présents dans index.html (propre à chaque univers)
function nbEtapesOb(){return document.querySelectorAll('.obp').length||1}
function obNext(){obStep++;if(obStep>=nbEtapesOb()){skipOb();return}updateOb()}
function obPrev(){if(obStep>0){obStep--;updateOb();}}
function updateOb(){
  document.querySelectorAll('.obp').forEach((p,i)=>p.classList.toggle('on',i===obStep));
  document.querySelectorAll('.obs').forEach((s,i)=>{s.className='obs'+(i<obStep?' done':i===obStep?' on':'');});
  // Mettre à jour les boutons nav dans chaque step
  const isLast = obStep>=nbEtapesOb()-1;
  const isFirst = obStep===0;
  document.querySelectorAll('.ob-btn-prev').forEach(b=>{b.style.display=isFirst?'none':'inline-flex';});
  document.querySelectorAll('.ob-btn-next').forEach(b=>{b.textContent=isLast?'Commencer mes missions →':'Suivant →';});
}
function skipOb(){document.getElementById('onboarding').classList.remove('on');showApp()}

// ════════════════════════════════════════════════
// ONBOARDING ENSEIGNANT (écran #ob-ens, pages obe0..obe3)
// Recréé : pilote l'intro enseignant en 4 pages.
// Navigation par index explicite (les boutons passent la page cible).
// ════════════════════════════════════════════════
let obEnsStep = 0;

function startObEns(){
  const scr = document.getElementById('ob-ens');
  if(!scr){ showApp(); return; } // sécurité : si l'écran n'existe pas, on entre dans l'app
  // Insère le prénom de l'enseignant
  const spanPrenom = document.getElementById('ob-ens-prenom');
  if(spanPrenom && CU && CU.nom){ spanPrenom.textContent = CU.nom.split(' ')[0]; }
  // Affiche l'écran d'onboarding (neutralise le display:none inline + classe .on du CSS)
  scr.style.display = '';
  scr.classList.add('on');
  goObEns(0);
}

function goObEns(n){
  obEnsStep = n;
  // Pages : seule obe{n} a la classe 'on'
  for(let i=0; i<4; i++){
    const page = document.getElementById('obe'+i);
    if(page) page.classList.toggle('on', i===n);
    const dot = document.getElementById('obed'+i);
    if(dot) dot.classList.toggle('cur', i===n);
  }
}

function nextObEns(n){ goObEns(n); }
function prevObEns(n){ goObEns(n); }

function skipObEns(){
  // Marque l'onboarding enseignant comme vu (ne se relancera plus à la connexion)
  const s = gS();
  s['__ens_ob_done'] = true;
  sS(s);
  const scr = document.getElementById('ob-ens');
  if(scr){ scr.classList.remove('on'); scr.style.display = 'none'; }
  showApp();
}

function revoirObEns(){
  // Rejoue l'intro depuis l'espace enseignant (bouton "Guide de démarrage")
  startObEns();
}

function showApp(){
  document.getElementById('app').classList.add('on');
  setAccentColor(CU.classe);
  const init=CU.nom.split(' ').map(w=>w[0]).join('').substring(0,2).toUpperCase();
  document.getElementById('av-i').textContent=init;
  document.getElementById('sb-n').textContent=CU.nom;
  document.getElementById('sb-r').textContent=CU.poste.split('—')[0].trim();
  document.getElementById('tb-c').textContent=CU.classe;
  document.getElementById('tb-d').textContent=new Date().toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'});
  const ens=CU.classe==='enseignant';
  document.body.classList.toggle('ens-mode',ens);
  ['ns-ens','ni-mdj','ni-sm','ni-cl'].forEach(id=>document.getElementById(id).style.display=ens?'':'none');
  const btnGuide=document.getElementById('btn-guide-ens');if(btnGuide)btnGuide.style.display=ens?'block':'none';
  // Message personnalisé
  const msgCfg=getMsg(CU.classe,CU.poste);
  document.getElementById('msg-f').textContent=msgCfg.from;
  document.getElementById('msg-t').textContent=msgCfg.txt;
  if(ens)populateMDJSelect();
  // Visibilité nav E2 AGEC -- visible pour élèves AGEC et 2nde (tous sauf PVOC pur)
  const niE2 = document.getElementById('ni-e2agec');
  const niE2Pvoc = document.getElementById('ni-e2pvoc');
  // Lot 4c : préparation E2 lue dans le profil (champ prepa_e2 de data/diplome.js) ; lot 6b : plus d'anciens tests
  const prepaE2 = (typeof profilChamp === 'function') ? profilChamp(CU.classe, 'prepa_e2') : undefined;
  const isTermAgec = !ens && prepaE2 === 'AGEC';
  const isTermPvoc = !ens && prepaE2 === 'PVOC';
  if(niE2) niE2.style.display = isTermAgec ? 'block' : 'none';
  if(niE2Pvoc) niE2Pvoc.style.display = isTermPvoc ? 'block' : 'none';
  // Titre "Préparation examen" visible pour toutes les Terminales
  const nsPrepa = document.getElementById('ns-prepa');
  if(nsPrepa) nsPrepa.style.display = (isTermAgec || isTermPvoc) ? 'block' : 'none';
  // Bouton "Générer mon portfolio" : masqué pour les élèves de 2nde
  // (la 2nde est transversale AGEC/PVOC/Accueil — pas de logique CCF).
  // Le portfolio reste disponible côté enseignant (fiche élève).
  const btnPortfolio = document.getElementById('btn-portfolio-eleve');
  // Lot 4c : portfolio prévu ou non pour ce profil (champ portfolio de data/diplome.js) ; lot 6b : plus d'anciens tests
  const est2ndePf = (typeof profilChamp === 'function') && profilChamp(CU.classe, 'portfolio') === false;
  if(btnPortfolio) btnPortfolio.style.display = (!ens && est2ndePf) ? 'none' : '';
  // Visibilité nav enseignant
  const niMdj = document.getElementById('ni-mdj');
  const niCl = document.getElementById('ni-cl');
  const nsEns = document.getElementById('ns-ens');
  if(niMdj) niMdj.style.display = ens ? '' : 'none'; // '' = affichage du CSS (.ni en flex : pastille alignée avec le texte)
  if(niCl) niCl.style.display = ens ? '' : 'none';
  const niSm = document.getElementById('ni-sm');
  if(niSm) niSm.style.display = ens ? '' : 'none';
  if(nsEns) nsEns.style.display = ens ? 'block' : 'none';
  // Visibilité nav "Gestion des classes" (administrateur uniquement)
  const estAdminUtilisateur = localStorage.getItem('laboro_est_admin') === '1';
  const niClassesAdmin = document.getElementById('ni-classes-admin');
  if(niClassesAdmin) niClassesAdmin.style.display = (ens && estAdminUtilisateur) ? '' : 'none';
  const niAccesEleves = document.getElementById('ni-acces-eleves');
  // « Accès élèves » : tout enseignant (ouvertures/fermetures sur SES classes) ; le réglage
  // général des horaires y reste réservé à l'administrateur (10/10/2026)
  if(niAccesEleves) niAccesEleves.style.display = ens ? '' : 'none';
  // Génération de mission par IA (univers qui la proposent : menu présent dans index.html)
  const niGn = document.getElementById('ni-gn');
  if(niGn) niGn.style.display = ens ? '' : 'none';
  // « Trouver une mission » : recherche par mot-clé (enseignants)
  const niRm = document.getElementById('ni-rm');
  if(niRm) niRm.style.display = ens ? '' : 'none';
  if(ens && typeof populateClasseSelects === 'function') populateClasseSelects();
  // ── Boutons export/import dans la sidebar (sauvegarde entre postes) ──
  const sbBt = document.querySelector('.sb-bt');
  if(sbBt && !document.getElementById('btn-export') && !ens){
    const exportWrap = document.createElement('div');
    exportWrap.style.cssText = 'display:flex;gap:6px;margin-bottom:8px';
    exportWrap.innerHTML =
      '<button id="btn-export" onclick="exporterDonnees()" title="Sauvegarder ta progression en fichier" '
      + 'style="flex:1;padding:6px 8px;background:none;border:.5px solid var(--gb);border-radius:6px;cursor:pointer;font-size:11px;color:var(--gm);font-weight:600">💾 Sauvegarder</button>'
      + '<button id="btn-import" onclick="importerDonnees()" title="Restaurer une sauvegarde" '
      + 'style="flex:1;padding:6px 8px;background:none;border:.5px solid var(--gb);border-radius:6px;cursor:pointer;font-size:11px;color:var(--gm);font-weight:600">📂 Restaurer</button>';
    sbBt.insertBefore(exportWrap, sbBt.firstChild);
  }
  renderAll();
  // Charte et rappels
  setTimeout(function(){
    checkCharte();
    checkRappelsEnAttente();
  }, 600);
}
function doLogout(){
  CU=null;localStorage.removeItem('laboro_u');
  // Effacer aussi le jeton serveur : sur un poste partagé, l'élève suivant
  // ne doit hériter d'aucune session.
  localStorage.removeItem('laboro_token');
  localStorage.removeItem('laboro_est_admin');
  // Remettre la couleur par défaut
  const r=document.documentElement;
  r.style.setProperty('--bl','var(--th-principal)');r.style.setProperty('--bf','var(--th-profond)');
  r.style.setProperty('--bm','var(--th-bordure)');r.style.setProperty('--bc','var(--th-voile)');
  ['app','onboarding'].forEach(id=>document.getElementById(id).classList.remove('on'));
  document.getElementById('login').classList.add('on');
}
function goP(id,el){
  document.querySelectorAll('.panel').forEach(p=>p.classList.remove('on'));
  document.querySelectorAll('.ni').forEach(n=>n.classList.remove('on'));
  const panel=document.getElementById('panel-'+id); if(panel)panel.classList.add('on');
  if(el)el.classList.add('on');
  const t2={dashboard:'Tableau de bord',missions:'Mes missions',competences:'Mes compétences',catalogue:'Catalogue produits',clients:'Fichier clients',indicateurs:'Indicateurs commerciaux',missiondujour:'Mission du jour',suivi:'Suivi des missions',indicclasse:'Indicateurs de la classe',classe:'Vue classe',generation:'Générer une mission',recherche:'Trouver une mission',e2agec:'Préparation E2 — Option AGEC',e2pvoc:'Préparation E2 — Option PVOC',classesadmin:'Gestion des classes',acceseleves:'Accès élèves'};
  document.getElementById('tb-t').textContent=(id==='missions'&&CU&&CU.classe==='enseignant')?'Banque de missions':(t2[id]||id);
  if(id==='classe')renderClasse();
  if(id==='dashboard')renderDashboard();

  // Callbacks spécifiques par panel
  if(id==='indicateurs' && typeof renderIndicateursPedago==='function') renderIndicateursPedago();
  if(id==='competences' && typeof renderCompetences==='function') renderCompetences();
  if(id==='e2agec' && typeof renderE2AGEC==='function') renderE2AGEC();
  if(id==='e2pvoc' && typeof renderE2PVOC==='function') renderE2PVOC();
  // Lot B (12/12/2026) : univers sans contenu de préparation E2 (data/e2-agec.js ou
  // data/e2-pvoc.js absent) → message « Bientôt disponible » au lieu d'une page vide.
  if((id==='e2agec' && typeof renderE2AGEC!=='function') || (id==='e2pvoc' && typeof renderE2PVOC!=='function')){
    const e2Home=document.getElementById(id==='e2agec'?'e2-home':'e2pvoc-home');
    if(e2Home) e2Home.innerHTML='<div class="card" style="text-align:center;padding:40px 24px">'
      +'<div style="font-size:34px;margin-bottom:10px">🚧</div>'
      +'<div style="font-size:16px;font-weight:800;color:var(--th-fonce);margin-bottom:6px">Bientôt disponible</div>'
      +'<div style="font-size:13px;color:var(--gm)">La préparation à l\'épreuve E2 de ton option est en cours de construction.</div></div>';
  }
  if(id==='missiondujour' && typeof renderMDJPanel==='function') renderMDJPanel();
  if(id==='suivi' && typeof renderSuiviMissions==='function') renderSuiviMissions();
  if(id==='indicclasse' && typeof renderIndicateursClasse==='function') renderIndicateursClasse();
  if(id==='generation' && typeof initGenerationMission==='function') initGenerationMission();
  if(id==='recherche' && typeof initRechercheMissions==='function') initRechercheMissions();
  if(id==='classesadmin' && typeof renderClassesAdmin==='function') renderClassesAdmin();
  if(id==='acceseleves' && typeof renderAccesEleves==='function') renderAccesEleves();
}
function renderAll(){
  const safe = function(fn, name){
    try{ fn(); }
    catch(e){ console.error('LABORO renderAll - '+name+' error:', e.message, e); }
  };
  safe(renderDashboard, 'renderDashboard');
  safe(renderMissions, 'renderMissions');
  safe(renderCompetences, 'renderCompetences');
  safe(renderCatalogue, 'renderCatalogue');
  safe(renderClients, 'renderClients');
  if(CU && CU.classe==='enseignant') safe(renderClasse, 'renderClasse');
}


// ════════════════════════════════════════════
// EXPORT / IMPORT des données élève
// Solution de secours en attendant un backend —
// permet à l'élève de sauvegarder et restaurer
// sa progression entre différents postes.
// ════════════════════════════════════════════
function exporterDonnees(){
  if(!CU){ showLoginError('Connecte-toi d\'abord.'); return; }
  const s = gS();
  const ud = s[CU.mail] || {};
  const exportData = {
    version: '1.0',
    date: new Date().toISOString(),
    mail: CU.mail,
    classe: CU.classe,
    nom: CU.nom,
    poste: CU.poste,
    donnees: ud
  };
  const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'laboro_sauvegarde_' + CU.nom.replace(/ /g,'_') + '_' + new Date().toISOString().slice(0,10) + '.json';
  a.click();
  URL.revokeObjectURL(url);
}

function importerDonnees(){
  if(!CU){ showLoginError('Connecte-toi d\'abord.'); return; }
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json';
  input.onchange = function(e){
    const file = e.target.files[0];
    if(!file) return;
    const reader = new FileReader();
    reader.onload = function(ev){
      try {
        const data = JSON.parse(ev.target.result);
        if(!data.donnees || !data.mail){
          alert('Fichier invalide — ce n\'est pas une sauvegarde LABORO.');
          return;
        }
        if(data.mail !== CU.mail){
          if(!confirm('Ce fichier appartient à ' + data.mail + '. Importer quand même sur ton compte ?')) return;
        }
        const s = gS();
        s[CU.mail] = data.donnees;
        sS(s);
        alert('✅ Données restaurées ! La page va se recharger.');
        location.reload();
      } catch(err){
        alert('Erreur de lecture du fichier. Vérifie qu\'il s\'agit bien d\'une sauvegarde LABORO.');
      }
    };
    reader.readAsText(file);
  };
  input.click();
}

// ════════════════════════════════════════════════
// LOGIN SERVEUR (version branchée sur le backend — seule utilisée)
// ════════════════════════════════════════════════
// Adresse du serveur de l'univers (data/univers.js) — jamais écrite en dur ici
// Volontairement AUCUNE adresse par défaut : si data/univers.js manquait, le site
// ne doit surtout pas se brancher par erreur sur le serveur d'un autre univers.
const LABORO_API = getCfg().api || '';
if(!LABORO_API) console.error('[LABORO] Adresse du serveur absente (data/univers.js) : connexion impossible.');

async function doLoginServeur(){
  const mail = document.getElementById('inp-mail').value.trim();
  const mdp  = document.getElementById('inp-mdp').value;

  // Outil de test : "ana" ouvre le menu d'accès rapide (avant toute vérification).
  if(mail.toLowerCase()==='ana'){
    ouvrirAccesRapide();
    return;
  }

  if(!mail || !mdp){ showLoginError('Merci de saisir ton adresse mail et ton mot de passe.'); return; }

  const r = await fetchJSON(LABORO_API + '/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: mail, motDePasse: mdp })
  });

  if(!r.ok){
    // Écran de blocage horaire déjà affiché par fetchJSON — pas de message d'erreur en plus.
    if(r.data && r.data.erreur === 'ACCES_HORAIRE_BLOQUE') return;
    showLoginError(r.erreur);
    return;
  }
  const data = r.data;

  if(!data.ok){
    showLoginError(data.erreur || 'Identifiants incorrects.');
    return;
  }

  localStorage.setItem('laboro_token', data.token);
  const u = data.utilisateur;
  localStorage.setItem('laboro_est_admin', u.est_admin ? '1' : '0');

  const cls = u.classe || '';
  const poste = posteDuProfil(cls); // intitulé lu dans data/univers.js (js/habillage.js)

  const nomComplet = (u.prenom || u.nom)
    ? ((u.prenom||'') + ' ' + (u.nom||'')).trim()
    : mail.split('@')[0].replace(/[._]/g,' ').replace(/\b\w/g, l => l.toUpperCase());

  // Mot de passe par défaut / réinitialisé : on force le changement avant d'entrer dans l'appli
  if(u.doit_changer_mdp){
    window.__pendingLogin = { mail, cls, poste, nomComplet };
    document.getElementById('login').classList.remove('on');
    const modal = document.getElementById('modal-changer-mdp');
    if(modal) modal.style.display = 'flex';
    return;
  }

  finishLogin(mail, cls, poste, nomComplet);
}

// --- Soumission du nouveau mot de passe (changement obligatoire à la 1ère connexion) ---
async function soumettreNouveauMdp(){
  const p1 = document.getElementById('new-mdp-1').value;
  const p2 = document.getElementById('new-mdp-2').value;
  const msgEl = document.getElementById('new-mdp-msg');
  const setMsg = function(t,c){ if(msgEl){ msgEl.textContent = t; msgEl.style.color = c; } };

  if(!p1 || p1.length < 6){ setMsg('Le mot de passe doit contenir au moins 6 caractères.', '#C53030'); return; }
  if(p1 !== p2){ setMsg('Les deux mots de passe ne correspondent pas.', '#C53030'); return; }

  const token = localStorage.getItem('laboro_token');
  if(!token){ setMsg('Session expirée — reconnecte-toi.', '#C53030'); return; }

  setMsg('Enregistrement…', '#6B7280');
  const r = await fetchJSON(LABORO_API + '/api/changer-mdp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
    body: JSON.stringify({ nouveauMdp: p1 })
  });
  if(!r.ok){ setMsg(r.erreur, '#C53030'); return; }
  const d = r.data;
  if(!d.ok){ setMsg('Échec : ' + (d.erreur || 'erreur inconnue'), '#C53030'); return; }

  const modal = document.getElementById('modal-changer-mdp');
  if(modal) modal.style.display = 'none';
  document.getElementById('new-mdp-1').value = '';
  document.getElementById('new-mdp-2').value = '';

  const pending = window.__pendingLogin;
  window.__pendingLogin = null;
  if(pending) finishLogin(pending.mail, pending.cls, pending.poste, pending.nomComplet);
}

// ═══════════════════════════════════════════════════════════
//   Ajout d'un élève depuis l'espace enseignant
// ═══════════════════════════════════════════════════════════
async function ajouterEleve(){
  const nomEl  = document.getElementById('add-nom');
  const mailEl = document.getElementById('add-mail');
  const clsEl  = document.getElementById('add-cls');
  const msgEl  = document.getElementById('add-msg');

  const nomComplet = (nomEl?.value || '').trim();
  const email      = (mailEl?.value || '').trim();
  const classeCode = (clsEl?.value || '').trim();

  const showMsg = (txt, couleur) => {
    if(msgEl){ msgEl.textContent = txt; msgEl.style.color = couleur; }
  };

  if(!nomComplet || !email || !classeCode){
    showMsg("Merci de remplir le nom, l'email et la classe.", '#C53030');
    return;
  }
  if(!email.includes('@')){
    showMsg("L'adresse email semble incomplète.", '#C53030');
    return;
  }

  const token = localStorage.getItem('laboro_token');
  if(!token){
    showMsg("Session expirée — reconnecte-toi en tant qu'enseignant.", '#C53030');
    return;
  }

  showMsg('Création en cours…', '#6B7280');

  const r = await fetchJSON(LABORO_API + '/api/eleves', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + token
    },
    body: JSON.stringify({ nomComplet, email, classeCode, groupe: (document.getElementById('add-grp')||{}).value || null })
  });

  if(!r.ok){
    showMsg('⚠️ ' + r.erreur, '#C53030');
    return;
  }
  const data = r.data;

  if(!data.ok){
    showMsg('⚠️ ' + (data.erreur || 'Création impossible.'), '#C53030');
    return;
  }

  showMsg('✅ ' + data.prenom + ' ' + data.nom + ' ajouté(e)' + (data.groupe ? ' en ' + data.groupe : '') + ' — mot de passe : ' + data.motDePasseInitial, '#2E7D5E');
  if(nomEl) nomEl.value = '';
  if(mailEl) mailEl.value = '';
  if(typeof renderClasse === 'function') renderClasse();
}
