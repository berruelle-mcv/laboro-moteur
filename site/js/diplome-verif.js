// ================================================
//   LABORO — Moteur commun : vérification de data/diplome.js (lot 1, 10/12/2026)
//   Compare la description du diplôme (DIPLOME) aux données réellement chargées
//   (LABORO_CONFIG, COMP, MISSIONS, listes MISSIONS_*). N'affiche RIEN à l'écran,
//   ne modifie rien : résultat dans la console du navigateur, préfixe [DIPLOME].
//   Identique dans tous les univers — ne rien y mettre de propre à un univers.
// ================================================
(function(){
  function globale(nom){
    // Les « const » de haut niveau ne sont pas sur window : lecture par leur nom.
    try { return Function('return typeof ' + nom + ' !== "undefined" ? ' + nom + ' : undefined;')(); }
    catch(e){ return undefined; }
  }
  function verifier(){
    var D = globale('DIPLOME');
    if(!D){ console.info('[DIPLOME] data/diplome.js absent : rien à vérifier.'); return; }
    var erreurs = [], remarques = [], n = 0;
    function exiger(cond, msg){ n++; if(!cond) erreurs.push(msg); }
    function noter(msg){ remarques.push(msg); }
    var CFG = globale('LABORO_CONFIG') || {};
    var COMP = globale('COMP') || [];
    var MISSIONS = globale('MISSIONS') || [];
    var parId = {}; MISSIONS.forEach(function(m){ parId[m.id] = m; });

    var profils = D.profils || [], blocs = D.blocs || [], comps = D.competences || [];
    var idsProfils = profils.map(function(p){ return p.id; });
    var idsBlocs = blocs.map(function(b){ return b.id; });
    var idsOptions = (D.options || []).map(function(o){ return o.id; });
    var idsNiveaux = (D.niveaux || []).map(function(x){ return x.id; });
    var codesGrille = comps.map(function(c){ return c.code; });
    var sousComp = D.sous_competences || {};
    var transv = (D.transversales || []).map(function(t){ return t.code; });

    // 1. Profils ↔ classes de l'univers (LABORO_CONFIG.niveaux)
    var classes = (CFG.niveaux || []).map(function(x){ return x.id; });
    classes.forEach(function(c){ exiger(idsProfils.indexOf(c) >= 0, 'classe « ' + c + ' » de univers.js sans profil dans diplome.js'); });
    idsProfils.forEach(function(p){ exiger(classes.indexOf(p) >= 0, 'profil « ' + p + ' » absent des classes de univers.js'); });
    // 2. Options ↔ univers.js
    (CFG.options || []).forEach(function(o){ exiger(idsOptions.indexOf(o.id) >= 0, 'option « ' + o.id + ' » de univers.js absente de diplome.js'); });
    // 3. Chaque profil : niveau, option, listes de missions, filtres
    profils.forEach(function(p){
      exiger(idsNiveaux.indexOf(p.niveau) >= 0, 'profil ' + p.id + ' : niveau inconnu « ' + p.niveau + ' »');
      exiger(p.option === null || idsOptions.indexOf(p.option) >= 0, 'profil ' + p.id + ' : option inconnue « ' + p.option + ' »');
      var total = 0;
      (p.missions || []).forEach(function(nomListe){
        var liste = globale(nomListe);
        if(!liste){ noter('profil ' + p.id + ' : liste ' + nomListe + ' absente (ignorée par le moteur)'); return; }
        total += liste.length;
        liste.forEach(function(id){
          var m = parId[id];
          exiger(!!m, nomListe + ' : mission « ' + id + ' » introuvable dans MISSIONS');
          if(!m) return;
          if(m.palier && D.palier_reserve && D.palier_reserve[m.palier]) exiger(D.palier_reserve[m.palier] === p.niveau, nomListe + ' : mission ' + id + ' de palier ' + m.palier + ' hors niveau ' + D.palier_reserve[m.palier]);
        });
      });
      // Lot B (12/12/2026) : un profil peut être ouvert avant ses missions (« missions_a_venir: true »)
      if(p.missions_a_venir && total === 0) noter('profil ' + p.id + ' : missions à venir (l\'élève voit « Missions à venir »)');
      else exiger(total > 0, 'profil ' + p.id + ' : aucune mission');
      (p.filtres || []).forEach(function(f){
        exiger(blocs.some(function(b){ return b.filtre === f; }) || transv.indexOf(f) >= 0, 'profil ' + p.id + ' : filtre « ' + f + ' » sans bloc');
      });
    });
    // 4. Grille de compétences (COMP) ↔ diplome.js
    COMP.forEach(function(c){
      var d = comps.filter(function(x){ return x.code === c.code; })[0];
      exiger(!!d, 'compétence « ' + c.code + ' » de competences.js absente de diplome.js');
      if(d) exiger(d.bloc === c.g, 'compétence ' + c.code + ' : bloc ' + d.bloc + ' dans diplome.js, ' + c.g + ' dans competences.js');
    });
    comps.forEach(function(c){
      exiger(COMP.some(function(x){ return x.code === c.code; }), 'compétence « ' + c.code + ' » de diplome.js absente de competences.js');
      exiger(idsBlocs.indexOf(c.bloc) >= 0, 'compétence ' + c.code + ' : bloc inconnu « ' + c.bloc + ' »');
    });
    Object.keys(sousComp).forEach(function(k){ exiger(codesGrille.indexOf(sousComp[k]) >= 0, 'sous-compétence ' + k + ' → « ' + sousComp[k] + ' » absente de la grille'); });
    // 5. Missions : compétence, palier, option
    MISSIONS.forEach(function(m){
      exiger(codesGrille.indexOf(m.comp) >= 0 || sousComp[m.comp] || transv.indexOf(m.comp) >= 0, 'mission ' + m.id + ' : compétence inconnue « ' + m.comp + ' »');
      exiger((D.paliers || []).indexOf(m.palier) >= 0, 'mission ' + m.id + ' : palier inconnu « ' + m.palier + ' »');
      exiger((D.options_missions || []).indexOf(m.option) >= 0, 'mission ' + m.id + ' : option inconnue « ' + m.option + ' »');
    });
    var dansListes = {};
    profils.forEach(function(p){ (p.missions || []).forEach(function(l){ (globale(l) || []).forEach(function(id){ dansListes[id] = 1; }); }); });
    var hors = MISSIONS.filter(function(m){ return !dansListes[m.id]; }).length;
    if(hors) noter(hors + ' mission(s) dans aucune liste élève (banque enseignant uniquement)');
    // 6. Épreuves → blocs connus
    (D.epreuves || []).forEach(function(e){
      (e.blocs || []).forEach(function(b){ exiger(idsBlocs.indexOf(b) >= 0 || b === 'G4' || b === 'G4A' || b === 'G4B', 'épreuve ' + e.id + ' : bloc inconnu « ' + b + ' »'); });
    });

    var titre = '[DIPLOME] ' + (D.nom || D.id) + ' — ' + n + ' contrôles';
    if(erreurs.length){
      console.warn(titre + ' : ⚠️ ' + erreurs.length + ' écart(s)\n- ' + erreurs.join('\n- '));
    } else {
      console.info(titre + ' : ✅ cohérent avec les données (' + profils.length + ' profil(s), ' + comps.length + ' compétences, ' + MISSIONS.length + ' missions)');
    }
    if(remarques.length) console.info('[DIPLOME] remarques :\n- ' + remarques.join('\n- '));
    window.DIPLOME_VERIF = { controles: n, erreurs: erreurs, remarques: remarques };
  }
  function lancer(){ try { verifier(); } catch(e){ console.warn('[DIPLOME] vérification interrompue :', e); } }
  if(document.readyState === 'complete') setTimeout(lancer, 0);
  else window.addEventListener('load', function(){ setTimeout(lancer, 0); });
})();
