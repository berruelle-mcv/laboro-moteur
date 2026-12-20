// ================================================
//   LABORO — Moteur commun : habillage par profil (lot 3 du « modèle de diplôme »)
//   18/12/2026 — lot 3a : intitulés de poste ; lot 3b : messages du tuteur ; lot 3c : postures.
//
//   Le DIPLÔME (data/diplome.js) décrit la structure : profils, niveaux, options…
//   L'HABILLAGE (data/univers.js) décrit les textes propres à un univers : intitulés
//   de poste, et bientôt messages du tuteur (lot 3b) et postures (lot 3c).
//
//   RÈGLE UNIQUE DE RECHERCHE (validée par Pascal le 18/12/2026), pour tout texte
//   d'habillage rangé par profil dans une table de LABORO_CONFIG :
//       1. identifiant EXACT du profil   (ex. « Term-AGEC »)
//       2. option du profil              (ex. « AGEC »)
//       3. niveau du profil              (ex. « 2nde »)
//       4. « defaut »
//   Les clés de la table sont comparées sans tenir compte des majuscules
//   (« 2NDE » = « 2nde »). Un univers ne remplit que ce dont il a besoin : une clé
//   par option suffit si la 1ère et la Terminale partagent le même texte.
//
//   habillagePour(table, profilId) → valeur trouvée, ou null
//   intitulePoste(profilId)        → LABORO_CONFIG.postes[…].titre, ou null
//   messageTuteur(situation, profilId) → LABORO_CONFIG.messages_tuteur[situation][…], ou null
//   remplirTexte(texte, valeurs)   → remplace {cle} par valeurs.cle (clé inconnue : laissée telle quelle)
//   postureDuProfil(profilId, score) → palier { min, max, label, emoji } de LABORO_CONFIG.postures, ou null
//
//   Jamais d'écran cassé : l'appelant affiche un texte neutre si rien n'est trouvé.
//   Au chargement, le vérificateur signale les manques en console (préfixe [HABILLAGE]).
//   Identique dans tous les univers — ne rien y mettre de propre à un univers.
// ================================================
(function(){
  function lireDiplome(){
    try { return Function('return typeof DIPLOME !== "undefined" ? DIPLOME : null;')(); } catch(e){ return null; }
  }
  function lireConfig(){
    try { return Function('return typeof LABORO_CONFIG !== "undefined" ? LABORO_CONFIG : null;')() || {}; } catch(e){ return {}; }
  }
  // Profil de DIPLOME.profils dont l'id est EXACTEMENT profilId (même règle que profil.js)
  function profilExact(profilId){
    if(typeof window.profilDeClasse === 'function') return window.profilDeClasse(profilId);
    var D = lireDiplome();
    if(!D || !Array.isArray(D.profils) || profilId == null) return null;
    for(var i = 0; i < D.profils.length; i++){ if(D.profils[i].id === profilId) return D.profils[i]; }
    return null;
  }
  // Clés essayées, dans l'ordre de la règle unique
  function clesPour(profilId){
    var p = profilExact(profilId);
    var cles = [];
    if(profilId != null && profilId !== '') cles.push(String(profilId));
    if(p && p.option) cles.push(String(p.option));
    if(p && p.niveau) cles.push(String(p.niveau));
    cles.push('defaut');
    return cles;
  }
  // Clé de la table correspondant à cle, sans tenir compte des majuscules
  function cleDeTable(table, cle){
    if(Object.prototype.hasOwnProperty.call(table, cle)) return cle;
    var c = cle.toLowerCase();
    var ks = Object.keys(table);
    for(var i = 0; i < ks.length; i++){ if(ks[i].toLowerCase() === c) return ks[i]; }
    return null;
  }
  // Renvoie { cle, valeur } ou null
  function chercher(table, profilId){
    if(!table || typeof table !== 'object') return null;
    var cles = clesPour(profilId);
    for(var i = 0; i < cles.length; i++){
      var k = cleDeTable(table, cles[i]);
      if(k !== null && table[k] != null) return { cle: k, valeur: table[k] };
    }
    return null;
  }

  window.habillagePour = function(table, profilId){
    var r = chercher(table, profilId);
    return r ? r.valeur : null;
  };

  // ── Lot 3a : intitulé de poste (LABORO_CONFIG.postes[…].titre) ──
  window.intitulePoste = function(profilId){
    var poste = window.habillagePour(lireConfig().postes, profilId);
    var t = poste && typeof poste.titre === 'string' ? poste.titre.trim() : '';
    return t || null;
  };

  // ── Lot 3b : messages du tuteur (LABORO_CONFIG.messages_tuteur) ──
  // La table est rangée par SITUATION, puis par profil / option / niveau / defaut.
  var SITUATIONS = ['premiere_connexion', 'missions_en_attente', 'moyenne_faible', 'moyenne_forte', 'sprint_final', 'periodes'];
  window.messageTuteur = function(situation, profilId){
    var mt = lireConfig().messages_tuteur;
    if(!mt || typeof mt !== 'object') return null;
    return window.habillagePour(mt[situation], profilId);
  };
  window.remplirTexte = function(texte, valeurs){
    valeurs = valeurs || {};
    return String(texte == null ? '' : texte).replace(/\{(\w+)\}/g, function(m, k){
      return (Object.prototype.hasOwnProperty.call(valeurs, k) && valeurs[k] != null) ? String(valeurs[k]) : m;
    });
  };

  // ── Lot 3c : postures (LABORO_CONFIG.postures), une seule source élève + enseignant ──
  window.postureDuProfil = function(profilId, score){
    var liste = window.habillagePour(lireConfig().postures, profilId);
    if(!Array.isArray(liste) || !liste.length) return null;
    var s = score || 0;
    for(var i = 0; i < liste.length; i++){ if(s >= liste[i].min && s <= liste[i].max) return liste[i]; }
    return liste[0];
  };
  // Une liste de postures doit couvrir 0 à 100 sans trou ni chevauchement
  function verifierListePostures(liste){
    if(!Array.isArray(liste) || !liste.length) return 'liste vide';
    var tri = liste.slice().sort(function(a, b){ return a.min - b.min; });
    if(tri[0].min !== 0) return 'ne commence pas à 0';
    for(var i = 1; i < tri.length; i++){ if(tri[i].min !== tri[i-1].max + 1) return 'trou ou chevauchement après ' + tri[i-1].max; }
    if(tri[tri.length-1].max < 100) return 's\'arrête à ' + tri[tri.length-1].max;
    for(var j = 0; j < tri.length; j++){ if(!tri[j].label) return 'palier ' + tri[j].min + '-' + tri[j].max + ' sans libellé'; }
    return null;
  }

  // ── Vérificateur (console uniquement) ──
  function verifier(){
    var D = lireDiplome();
    if(!D || !Array.isArray(D.profils)){ console.info('[HABILLAGE] data/diplome.js absent : rien à vérifier.'); return; }
    var postes = lireConfig().postes;
    var lignes = [], manques = [];
    D.profils.forEach(function(p){
      var r = chercher(postes, p.id);
      var t = r && r.valeur && typeof r.valeur.titre === 'string' ? r.valeur.titre.trim() : '';
      if(t) lignes.push(p.id + ' → « ' + t + ' » (clé « ' + r.cle + ' »)');
      else manques.push(p.id);
    });
    if(manques.length) console.warn('[HABILLAGE] ⚠️ intitulé de poste manquant dans data/univers.js (postes) pour : ' + manques.join(', ') + ' → texte neutre « Collaborateur(trice) »');
    console.info('[HABILLAGE] ' + (manques.length ? '' : '✅ ') + 'intitulés de poste (' + lignes.length + '/' + D.profils.length + ' profil(s)) :\n- ' + lignes.join('\n- '));
    // Lot 3b : messages du tuteur. Seule « periodes » est indispensable (message par défaut) ;
    // les autres situations sont facultatives (le moteur passe à la suivante).
    var mt = lireConfig().messages_tuteur, msgLignes = [], sansPeriodes = [];
    if(!mt) console.warn('[HABILLAGE] ⚠️ aucun message du tuteur dans data/univers.js (messages_tuteur) → message neutre pour tous');
    else {
      D.profils.forEach(function(p){
        var ok = SITUATIONS.filter(function(sit){ return chercher(mt[sit], p.id); });
        if(ok.indexOf('periodes') < 0) sansPeriodes.push(p.id);
        msgLignes.push(p.id + ' : ' + ok.length + '/' + SITUATIONS.length + (ok.length < SITUATIONS.length ? ' (sans : ' + SITUATIONS.filter(function(x){ return ok.indexOf(x) < 0; }).join(', ') + ')' : ''));
      });
      if(sansPeriodes.length) console.warn('[HABILLAGE] ⚠️ messages du tuteur : pas de « periodes » pour ' + sansPeriodes.join(', ') + ' → message neutre');
      console.info('[HABILLAGE] ' + (sansPeriodes.length ? '' : '✅ ') + 'messages du tuteur (situations trouvées par profil) :\n- ' + msgLignes.join('\n- '));
    }
    // Lot 3c : postures
    var pst = lireConfig().postures, pstLignes = [], pstProblemes = [];
    D.profils.forEach(function(p){
      var r = chercher(pst, p.id);
      if(!r){ pstProblemes.push(p.id + ' : aucune liste'); return; }
      var pb = verifierListePostures(r.valeur);
      if(pb) pstProblemes.push(p.id + ' (clé « ' + r.cle + ' ») : ' + pb);
      else pstLignes.push(p.id + ' → clé « ' + r.cle + ' » : ' + r.valeur.map(function(x){ return x.label; }).join(' / '));
    });
    if(pstProblemes.length) console.warn('[HABILLAGE] ⚠️ postures (data/univers.js, postures) :\n- ' + pstProblemes.join('\n- ') + '\n→ posture non affichée pour ces profils');
    else console.info('[HABILLAGE] ✅ postures (' + pstLignes.length + '/' + D.profils.length + ' profil(s)) :\n- ' + pstLignes.join('\n- '));
    window.HABILLAGE_VERIF = { postes: { trouves: lignes, manques: manques }, messages: { profils: msgLignes, sansPeriodes: sansPeriodes }, postures: { trouvees: pstLignes, problemes: pstProblemes } };
  }
  // 20/12/2026 (moteur 2026-12-20b) : listes de la page limitées au diplôme de la plateforme.
  //   - filtres de palier (#f-pal « Mes missions », #g-pal « Générer une mission ») : seulement DIPLOME.paliers ;
  //   - options de « Générer une mission » (#g-opt) : seulement DIPLOME.options_missions.
  //   Ex. LABORO 2nde (paliers 1 à 3, sans option) ne propose plus « P4 » ni « option A / B ».
  function adapterListes(){
    var D = lireDiplome();
    if(!D) return;
    function garder(id, valeurs){
      var sel = document.getElementById(id);
      if(!sel || !Array.isArray(valeurs) || !valeurs.length) return;
      var v = valeurs.map(String);
      Array.prototype.slice.call(sel.options).forEach(function(o){ if(o.value !== '' && v.indexOf(String(o.value)) < 0) o.remove(); });
    }
    garder('f-pal', D.paliers); garder('g-pal', D.paliers); garder('g-opt', D.options_missions);
  }
  function lancer(){ try { adapterListes(); } catch(e){ console.warn('[HABILLAGE] listes non adaptées :', e); } try { verifier(); } catch(e){ console.warn('[HABILLAGE] vérification interrompue :', e); } }
  if(document.readyState === 'complete') setTimeout(lancer, 0);
  else window.addEventListener('load', function(){ setTimeout(lancer, 0); });
})();
