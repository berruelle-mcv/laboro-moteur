// ================================================
//   LABORO — Moteur commun : lecture du profil de l'élève (lot 2a, 10/12/2026)
//   Le profil = valeur de CU.classe (« 2nde », « 1ere-AGEC », « Term-PVOC »…),
//   décrit dans data/diplome.js (DIPLOME.profils).
//
//   profilOption(classe) → "AGEC" | "PVOC" | null
//   profilNiveau(classe) → "2nde" | "1ere" | "term" | null
//   profilEst(classe, id) → true si la classe est ce profil (casse ignorée)
//
//   Lot 6a (18/12/2026) : plus AUCUN repli sur les anciens tests du Bac Pro MCV.
//   Une classe qui n'est pas un profil (ex. « enseignant ») → null ; data/diplome.js
//   absent → null partout + erreur [PROFIL] en console (le diplôme est obligatoire).
//   Contrôle au chargement : console, préfixe [PROFIL]. Rien à l'écran.
//   Identique dans tous les univers — ne rien y mettre de propre à un univers.
//
//   Lot 2g (18/12/2026) — côté ENSEIGNANT. Règle : on ne décide JAMAIS d'après le
//   nom d'une classe (texte libre choisi par chaque enseignant). Le serveur envoie,
//   pour chaque élève de GET /api/eleves, le champ « classe » = identifiant de profil
//   calculé depuis le PARCOURS de sa classe (même calcul qu'à la connexion de l'élève).
//   profilDeClasse(id)       → profil de DIPLOME.profils dont l'id est EXACTEMENT id, sinon null
//   optionDeLEleve(e)        → "AGEC" | "PVOC" | null pour un élève de /api/eleves
//                              (profil inconnu ou classe sans parcours → null : affichage neutre)
//   couleurProfil(id)        → couleur du profil dans LABORO_CONFIG.niveaux (data/univers.js), sinon null
//   couleurClasseAffichee(libelle, eleves, defaut)
//                            → couleur d'une classe affichée (onglets, cartes) : celle du profil
//                              commun à ses élèves ; sinon (aucun ou plusieurs profils) → defaut
//   Aucun repli sur le nom de la classe (lot 6a).
//
//   Lot 4a (18/12/2026) — compétences de la grille et missions (règle lue dans DIPLOME.blocs) :
//   prefixeCalcul(code)              → préfixe des missions sur lesquelles se calcule une
//                                      compétence de la grille. Une compétence dont le code est
//                                      celui d'un BLOC entier (G4A, G4B) se calcule sur les missions
//                                      de ce bloc (« filtre » du bloc : C4A, B4) ; les autres, sur
//                                      leur propre code. (Avant : écrit en dur à 4 endroits.)
//   blocDeLOption(option)            → bloc 4 de l'option (ex. AGEC → G4A, filtre C4A), ou null
//   competenceVisiblePourOption(code, option) → false pour une compétence « bloc entier » réservée
//                                      à une autre option (G4A pour un élève PVOC…) ; true sinon
//
//   Lot 4b (18/12/2026) — épreuves (DIPLOME.epreuves). Le moteur ne connaît AUCUN nom d'épreuve
//   ni AUCUN coefficient : chaque diplôme décrit les siens.
//   coefMission(comp)        → poids d'une mission dans le score LABORO : coef de l'épreuve du bloc
//                              de la mission (bloc trouvé par le préfixe « filtre » le plus long) ;
//                              compétence transversale : son « coef » ; sinon 1
//   epreuvesPortfolio(option)→ [{code, titre, coef (texte), groupes}] pour le portfolio, ou null
//   epreuvesAccueil()        → [{code, titre, coef, contenu}] des épreuves qui ont un « titre_court »
//
//   Lot 4c (18/12/2026) — ce que le moteur testait encore en dur (« 2nde », « Terminale ») :
//   profilChamp(classe, champ) → valeur d'un champ du PROFIL (portfolio, reflexivite, prepa_e2…)
//                                ou undefined si la classe n'est pas un profil
//   estDerniereAnnee(classe)   → true si le NIVEAU du profil porte « derniere_annee: true »
//                                (dernière année du cursus : Terminale du Bac Pro, 2e année de CAP…) ;
//                                (lot 6a : sans cette marque → false)
//   libelleNiveauUnivers(id)   → libellé du profil dans LABORO_CONFIG.niveaux (data/univers.js), ou null
// ================================================
(function(){
  function lireDiplome(){
    try { return Function('return typeof DIPLOME !== "undefined" ? DIPLOME : null;')(); } catch(e){ return null; }
  }
  function trouver(classe){
    var D = lireDiplome();
    if(!D || !D.profils || classe == null) return null;
    var c = String(classe), cu = c.toUpperCase();
    var exact = null, approx = null;
    D.profils.forEach(function(p){
      if(p.id === c) exact = p;
      else if(String(p.id).toUpperCase() === cu) approx = p;
    });
    return exact || approx;
  }
  function lireConfig(){
    try { return Function('return typeof LABORO_CONFIG !== "undefined" ? LABORO_CONFIG : null;')() || {}; } catch(e){ return {}; }
  }
  window.profilOption = function(classe){
    var p = trouver(classe);
    return p ? (p.option || null) : null;
  };
  window.profilNiveau = function(classe){
    var p = trouver(classe);
    return p ? (p.niveau || null) : null;
  };
  window.profilEst = function(classe, id){
    if(classe == null || id == null) return false;
    var p = trouver(classe);
    if(p) return String(p.id).toUpperCase() === String(id).toUpperCase();
    return String(classe).toUpperCase() === String(id).toUpperCase();
  };

  // ── Lot 2g : côté enseignant (voir l'en-tête) ──
  window.profilDeClasse = function(id){
    var D = lireDiplome();
    if(!D || !Array.isArray(D.profils) || id == null) return null;
    for(var i = 0; i < D.profils.length; i++){ if(D.profils[i].id === id) return D.profils[i]; }
    return null;
  };
  window.optionDeLEleve = function(e){
    if(!e) return null;
    var p = window.profilDeClasse(e.classe);
    return p ? (p.option || null) : null;
  };
  window.couleurProfil = function(id){
    var niv = lireConfig().niveaux || [];
    for(var i = 0; i < niv.length; i++){
      if(niv[i] && niv[i].id === id) return /^#[0-9A-Fa-f]{3,8}$/.test(niv[i].couleur || '') ? niv[i].couleur : null;
    }
    return null;
  };
  window.couleurClasseAffichee = function(libelle, eleves, defaut){
    defaut = defaut || 'var(--th-principal)';
    var ids = {};
    (eleves || []).forEach(function(e){
      if(e && (e.classe_libelle || 'Sans classe') === libelle && e.classe) ids[e.classe] = 1;
    });
    var k = Object.keys(ids);
    return (k.length === 1 && window.couleurProfil(k[0])) || defaut;
  };

  // ── Lot 4a : compétences de la grille et missions (voir l'en-tête) ──
  function blocParId(D, code){
    var bs = (D && Array.isArray(D.blocs)) ? D.blocs : [];
    for(var i = 0; i < bs.length; i++){ if(bs[i].id === code) return bs[i]; }
    return null;
  }
  window.prefixeCalcul = function(code){
    var D = lireDiplome();
    var b = blocParId(D, code);
    return (b && b.filtre) ? b.filtre : code;
  };
  window.blocDeLOption = function(option){
    if(!option) return null;
    var D = lireDiplome();
    var bs = (D && Array.isArray(D.blocs)) ? D.blocs : [];
    for(var i = 0; i < bs.length; i++){ if(bs[i].option === option) return bs[i]; }
    return null;
  };
  window.competenceVisiblePourOption = function(code, option){
    var D = lireDiplome();
    var reservee = (blocParId(D, code) || {}).option || null;
    return reservee ? option === reservee : true;
  };

  // ── Lot 4b : épreuves (voir l'en-tête) ──
  function blocDeMission(D, comp){
    var c = String(comp || ''), best = null;
    ((D && D.blocs) || []).forEach(function(b){
      if(b.filtre && c.indexOf(b.filtre) === 0 && (!best || b.filtre.length > best.filtre.length)) best = b;
    });
    return best;
  }
  function blocsDeLEpreuve(e){
    var l = (e.blocs || []).slice(), bpo = e.blocs_par_option || {};
    Object.keys(bpo).forEach(function(k){ (bpo[k] || []).forEach(function(b){ if(l.indexOf(b) < 0) l.push(b); }); });
    return l;
  }
  function epreuveDuBloc(D, blocId){
    var es = D.epreuves || [];
    for(var i = 0; i < es.length; i++){ if(blocsDeLEpreuve(es[i]).indexOf(blocId) >= 0) return es[i]; }
    return null;
  }
  window.coefMission = function(comp){
    var D = lireDiplome();
    if(!D) return 1;
    var c = String(comp || '');
    var b = blocDeMission(D, c);
    if(b){ var e = epreuveDuBloc(D, b.id); if(e && typeof e.coef === 'number') return e.coef; }
    var ts = D.transversales || [];
    for(var i = 0; i < ts.length; i++){
      if(c === ts[i].code || c.indexOf(ts[i].code) === 0) return typeof ts[i].coef === 'number' ? ts[i].coef : 1;
    }
    return 1;
  };
  window.epreuvesPortfolio = function(option){
    var D = lireDiplome();
    if(!D || !Array.isArray(D.epreuves) || !D.epreuves.length) return null;
    return D.epreuves.map(function(e){
      var groupes, titre = e.label, bpo = e.blocs_par_option;
      if(bpo){
        var dansOptions = {};
        Object.keys(bpo).forEach(function(k){ (bpo[k] || []).forEach(function(b){ dansOptions[b] = 1; }); });
        var communs = (e.blocs || []).filter(function(b){ return !dansOptions[b]; });
        groupes = (option && bpo[option]) ? bpo[option].concat(communs) : (e.blocs || []).slice();
        var libelles = groupes.map(function(id){ return (blocParId(D, id) || {}).label; }).filter(Boolean);
        if(libelles.length) titre = libelles.join(' / ');
      } else groupes = (e.blocs || []).slice();
      return { code: e.id, titre: titre, coef: String(e.texte_coef || 'Coef. {coef}').replace('{coef}', e.coef), groupes: groupes };
    });
  };
  window.epreuvesAccueil = function(){
    var D = lireDiplome();
    if(!D || !Array.isArray(D.epreuves)) return null;
    return D.epreuves.filter(function(e){ return e.titre_court; })
      .map(function(e){ return { code: e.id, titre: e.titre_court, coef: e.coef, contenu: e.contenu || '' }; });
  };

  // ── Lot 4c (voir l'en-tête) ──
  function profilExactLocal(classe){
    var D = lireDiplome();
    if(!D || !Array.isArray(D.profils) || classe == null) return null;
    for(var i = 0; i < D.profils.length; i++){ if(D.profils[i].id === classe) return D.profils[i]; }
    return null;
  }
  window.profilChamp = function(classe, champ){
    var p = profilExactLocal(classe);
    return (p && Object.prototype.hasOwnProperty.call(p, champ)) ? p[champ] : undefined;
  };
  window.estDerniereAnnee = function(classe){
    var D = lireDiplome(), p = profilExactLocal(classe);
    if(!D || !p) return false;
    var nivs = Array.isArray(D.niveaux) ? D.niveaux : [];
    for(var i = 0; i < nivs.length; i++){ if(nivs[i].id === p.niveau) return nivs[i].derniere_annee === true; }
    return false;
  };
  window.libelleNiveauUnivers = function(id){
    var nivs = lireConfig().niveaux || [];
    for(var i = 0; i < nivs.length; i++){ if(nivs[i] && nivs[i].id === id && nivs[i].label) return nivs[i].label; }
    return null;
  };

  // Lot 6a : contrôle de démarrage (le diplôme est obligatoire ; plus de comparaison avec les anciens tests)
  function autoVerification(){
    var D = lireDiplome();
    if(!D || !Array.isArray(D.profils) || !D.profils.length){
      console.error('[PROFIL] ❌ data/diplome.js absent ou sans profil : le moteur ne reconnaît aucun élève. Vérifie data/diplome.js et son chargement dans index.html.');
      window.PROFIL_VERIF = { erreur: 'diplome absent' }; return;
    }
    var nivIds = (D.niveaux || []).map(function(n){ return n.id; });
    var sansNiveau = D.profils.filter(function(p){ return nivIds.indexOf(p.niveau) < 0; }).map(function(p){ return p.id; });
    if(sansNiveau.length) console.warn('[PROFIL] ⚠️ profil(s) dont le niveau n\'existe pas dans DIPLOME.niveaux : ' + sansNiveau.join(', '));
    var derniere = (D.niveaux || []).filter(function(n){ return n.derniere_annee === true; }).map(function(n){ return n.id; });
    console.info('[PROFIL] ✅ ' + D.profils.length + ' profil(s) : ' + D.profils.map(function(p){ return p.id; }).join(', ') + ' — dernière année du cursus : ' + (derniere.join(', ') || 'aucune'));
    // Lot 2g : chaque profil du diplôme doit avoir sa couleur dans data/univers.js (onglets de classe côté enseignant)
    var sansCouleur = D.profils.filter(function(p){ return !window.couleurProfil(p.id); }).map(function(p){ return p.id; });
    if(sansCouleur.length) console.warn('[PROFIL] ⚠️ profil(s) sans couleur dans data/univers.js (niveaux[].couleur) : ' + sansCouleur.join(', ') + ' → couleur du thème');
    else console.info('[PROFIL] ✅ couleurs : ' + D.profils.length + ' profil(s) ont leur couleur dans data/univers.js');
    window.PROFIL_VERIF = { profils: D.profils.length, sansNiveau: sansNiveau, sansCouleur: sansCouleur };
  }
  function lancer(){ try { autoVerification(); } catch(e){ console.warn('[PROFIL] auto-vérification interrompue :', e); } }
  if(document.readyState === 'complete') setTimeout(lancer, 0);
  else window.addEventListener('load', function(){ setTimeout(lancer, 0); });
})();
