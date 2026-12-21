// ================================================
//   LABORO — Vue classe (lecture serveur) + actions élève
//   Chargé APRÈS teacher.js dans index.html.
// ================================================

let ELEVES_SERVEUR = [];
let SELECTED_ELEVE = null;
// Classe affichée dans la Vue classe, le Bilan, le relevé et les groupes ('' = toutes les classes).
// Déclarée ici le 20/12/2026 : elle n'était déclarée nulle part (« classeFiltre is not defined »
// si la Vue classe s'affichait avant qu'une classe ait été choisie).
var classeFiltre = '';

async function renderClasse(){
  const token = localStorage.getItem('laboro_token');
  const tb = document.getElementById('cl-tbody');

  if(!token){
    if(tb) tb.innerHTML = '<tr><td colspan="12" style="padding:16px;color:var(--gm);font-size:12px">'
      + 'Connecte-toi via le serveur (adresse mail + mot de passe) pour afficher la liste des élèves.'
      + '</td></tr>';
    if(typeof renderMDJListe === 'function') renderMDJListe();
    return;
  }

  if(typeof populateClasseSelects === 'function') populateClasseSelects();

  const r = await fetchJSON(LABORO_API + '/api/eleves', {
    headers: { 'Authorization': 'Bearer ' + token }
  });
  if(!r.ok){
    if(tb) tb.innerHTML = '<tr><td colspan="12" style="padding:16px;color:var(--rg);font-size:12px">'
      + r.erreur + '</td></tr>';
    return;
  }
  const data = r.data;
  if(!data.ok){
    if(tb) tb.innerHTML = '<tr><td colspan="12" style="padding:16px;color:var(--rg);font-size:12px">'
      + 'Erreur : ' + (data.erreur || 'chargement impossible') + '</td></tr>';
    return;
  }
  ELEVES_SERVEUR = data.eleves || [];

  // Premier rendu immédiat (identité des élèves), puis on charge la progression
  // réelle de chacun (notes/missions) et on ré-affiche avec les vraies colonnes.
  afficherClasse();
  const actifs = ELEVES_SERVEUR.filter(function(e){ return e.statut !== 'archive'; });
  await chargerProgressionsClasse(actifs);
  afficherClasse();
}

// ================================================
//   Progression réelle des élèves (compétences, score, missions)
//   — alimente les colonnes C1/C2/C3/G4/Score/Posture/Missions/Moy.
//   de la Vue classe, l'export CSV et l'Analyse de classe.
// ================================================

let PROGRESSIONS_CLASSE = {}; // eleveId -> ud ({missions:{...}}) reconstruit depuis le serveur
let PROGRESSIONS_BRUTES = {}; // eleveId -> progressions serveur telles quelles (note_ia, note_finale, statut…)

function construireUdEleve(progressions){
  const ud = { missions: {} };
  (progressions || []).forEach(function(p){
    ud.missions[p.mission_id] = {
      id: p.mission_id, // requis par calcScore()/calcNiveauComp() pour retrouver la mission dans MISSIONS
      status: p.statut === 'valide' ? 'done' : (p.statut === 'a_examiner' || p.statut === 'soumis' || p.statut === 'corrige' ? 'att' : 'wip'),
      score: p.note_finale != null ? p.note_finale : p.note_ia
    };
  });
  return ud;
}

async function chargerProgressionsClasse(eleves){
  const token = localStorage.getItem('laboro_token');
  if(!token) return;
  await Promise.all(eleves.map(async function(e){
    const r = await fetchJSON(LABORO_API + '/api/eleves/' + e.id + '/progressions', {
      headers: { 'Authorization': 'Bearer ' + token }
    });
    if(r.ok && r.data && r.data.ok){
      PROGRESSIONS_CLASSE[e.id] = construireUdEleve(r.data.progressions);
      PROGRESSIONS_BRUTES[e.id] = r.data.progressions || []; // pour le relevé de notes Pronote
    }
  }));
}

// Lot 2g (18/12/2026) : option d'un élève pour la Vue classe = celle de son PROFIL (profil.js),
// jamais le nom de sa classe. Profil inconnu ou classe sans parcours → null (affichage neutre).
// Lot 6d (18/12/2026) : plus d'ancien test sur le nom (une chaîne au lieu d'un élève → null).
function optionPourVueClasse(eleve){
  return (eleve && typeof eleve === 'object' && typeof optionDeLEleve === 'function') ? optionDeLEleve(eleve) : null;
}
// Couleur d'un onglet / d'une carte de classe : couleur du profil de ses élèves (data/univers.js)
function couleurOngletClasse(libelle, defaut){
  defaut = defaut || 'var(--th-principal)';
  return (typeof couleurClasseAffichee === 'function') ? couleurClasseAffichee(libelle, ELEVES_SERVEUR, defaut) : defaut;
}

// Libellé de "posture" pro selon le score (2e paramètre : l'élève de /api/eleves — lot 2g).
// Lot 3c (18/12/2026) : lu dans data/univers.js (LABORO_CONFIG.postures) par js/habillage.js,
// avec le PROFIL de l'élève (champ « classe » envoyé par le serveur) — MÊME source que le
// tableau de bord de l'élève. Lot 6d : plus d'anciennes listes.
function posturePourScore(score, eleve){
  if(typeof postureDuProfil === 'function' && eleve && typeof eleve === 'object'){
    const pst = postureDuProfil(eleve.classe || null, score);
    return pst ? pst.label : '—';
  }
  return '—';
}

// Niveau de compétence combiné pour la colonne "G4", selon le parcours de l'élève
// (miroir de la consolidation C4A.x→G4A / B4.x→G4B faite ailleurs sur la plateforme — gUD() dans app.js)
// (2e paramètre : l'élève de /api/eleves — lot 2g)
function niveauG4PourEleve(ud, eleve){
  const opt = optionPourVueClasse(eleve);
  // Lot 4a (18/12/2026) : bloc de l'option et préfixe de ses missions lus dans DIPLOME.blocs ; lot 6d : plus d'anciens tests
  const b = (typeof blocDeLOption === 'function') ? blocDeLOption(opt) : null;
  return (b && b.filtre) ? calcNiveauComp(b.filtre, ud) : null; // profil sans option ou inconnu : pas de bloc d'option
}

function badgeNiveau(n){
  if(n === null || n === undefined) return '<span style="color:var(--gm);font-size:11px">—</span>';
  const cols = ['#A0AEC0','var(--th-vif)','var(--th-second)','var(--th-principal)','var(--th-nuit)'];
  return '<span style="display:inline-block;min-width:18px;text-align:center;font-size:11px;font-weight:800;color:#fff;background:'+cols[n]+';border-radius:5px;padding:2px 5px">'+n+'</span>';
}

function afficherClasse(){
  const eleves = ELEVES_SERVEUR.filter(e => e.statut !== 'archive');

  // On regroupe/affiche par classe_libelle (nom réel de la classe, ex: "2nde FMRC1")
  // plutôt que par le code générique niveau-option, pour bien distinguer 2 classes
  // de même niveau/option (ex: 2 groupes de 2nde attribués à 2 enseignants différents).
  const classes = [...new Set(eleves.map(e => e.classe_libelle || 'Sans classe'))].sort();
  const tabsEl = document.getElementById('classe-tabs');
  if(tabsEl){
    tabsEl.innerHTML =
      '<div style="font-size:11px;font-weight:700;color:var(--gm);margin-right:4px">Filtrer :</div>'
      + '<div class="cls-tab' + (classeFiltre===''?' on':'') + '" onclick="filtrerClasse(\'\')">Toutes '
      + '<span class="cls-count">' + eleves.length + '</span></div>'
      + classes.map(function(cls){
          const n = eleves.filter(e => (e.classe_libelle||'Sans classe')===cls).length;
          const clsColor = couleurOngletClasse(cls);
          const activeStyle = classeFiltre===cls ? ('background:'+clsColor+';color:#fff;border-color:'+clsColor) : ('border-color:'+clsColor+';color:'+clsColor);
          return '<div class="cls-tab' + (classeFiltre===cls?' on':'') + '" onclick="filtrerClasse(\'' + cls + '\')" style="' + activeStyle + '">'
            + cls + ' <span style="font-size:9px;background:var(--th-voile);color:var(--th-principal);padding:1px 5px;border-radius:8px">' + n + '</span></div>';
        }).join('');
  }

  const listeClasse = classeFiltre ? eleves.filter(e => (e.classe_libelle||'Sans classe')===classeFiltre) : eleves;
  if(typeof renderGroupeTabs === 'function') renderGroupeTabs(listeClasse);
  const liste = (typeof filtrerParGroupe === 'function') ? filtrerParGroupe(listeClasse) : listeClasse;

  // Stats agrégées à partir de la progression réelle (PROGRESSIONS_CLASSE, chargée par renderClasse())
  const statsListe = sansComptesTest(liste).map(function(e){
    const ud = PROGRESSIONS_CLASSE[e.id] || { missions: {} };
    const done = Object.values(ud.missions).filter(function(m){ return m.status === 'done'; });
    return { done: done.length, score: (typeof calcScore === 'function') ? calcScore(ud) : 0 };
  });
  const totalMissionsValidees = statsListe.reduce(function(a,x){ return a + x.done; }, 0);
  const actifsScore = statsListe.filter(function(x){ return x.done > 0; });
  const moyenneClasse = actifsScore.length ? Math.round(actifsScore.reduce(function(a,x){ return a+x.score; },0)/actifsScore.length) : null;

  const statsEl = document.getElementById('classe-stats');
  if(statsEl){
    statsEl.innerHTML =
      '<div style="background:var(--bc);border-radius:8px;padding:10px;text-align:center"><div style="font-size:18px;font-weight:700;color:var(--bl)">' + sansComptesTest(liste).length + '</div><div class="u-label-up">Élèves</div></div>'
      + '<div style="background:var(--vc);border-radius:8px;padding:10px;text-align:center"><div style="font-size:18px;font-weight:700;color:var(--vt)">' + classes.length + '</div><div class="u-label-up">Classe(s)</div></div>'
      + '<div style="background:var(--gc);border-radius:8px;padding:10px;text-align:center"><div style="font-size:18px;font-weight:700;color:var(--gr)">' + totalMissionsValidees + '</div><div class="u-label-up">Missions validées</div></div>'
      + '<div style="background:var(--gc);border-radius:8px;padding:10px;text-align:center"><div style="font-size:18px;font-weight:700;color:var(--gr)">' + (moyenneClasse!==null ? moyenneClasse+'/100' : '—') + '</div><div class="u-label-up">Moyenne classe</div></div>';
  }

  const titreEl = document.getElementById('cl-titre');
  if(titreEl) titreEl.textContent = classeFiltre
    ? ('Classe : ' + classeFiltre + ((typeof libelleGroupeFiltre === 'function' && libelleGroupeFiltre()) ? ' (' + libelleGroupeFiltre() + ')' : '') + ' — ' + liste.length + ' élève(s)')
    : ('Tous les élèves — ' + liste.length);

  const tb = document.getElementById('cl-tbody');
  if(!tb){ if(typeof renderMDJListe === 'function') renderMDJListe(); return; }

  if(!liste.length){
    tb.innerHTML = '<tr><td colspan="12" style="padding:16px;color:var(--gm);font-size:12px">'
      + (classeFiltre ? 'Aucun élève dans cette classe.' : 'Aucun élève pour le moment. Ajoute des élèves avec le formulaire ci-dessus.')
      + '</td></tr>';
    if(typeof renderMDJListe === 'function') renderMDJListe();
    return;
  }

  // Tri optionnel par dernière activité (activite-eleves.js, 07/10/2026)
  const listeAffichee = (typeof trierParActivite === 'function') ? trierParActivite(liste) : liste;
  tb.innerHTML = listeAffichee.map(function(e){
    const nomAff = ((e.prenom ? e.prenom + ' ' : '') + (e.nom || '')).trim() || e.email;
    const cls = e.classe_libelle || '—';
    const classeCodePortfolio = e.classe || '';
    const nomAffPropre = nomAff.replace(/'/g,"");
    const ud = PROGRESSIONS_CLASSE[e.id] || { missions: {} };
    const done = Object.values(ud.missions).filter(function(m){ return m.status === 'done'; });
    const score = (typeof calcScore === 'function') ? calcScore(ud) : 0;
    const c1 = calcNiveauComp('C1', ud), c2 = calcNiveauComp('C2', ud), c3 = calcNiveauComp('C3', ud);
    const g4 = niveauG4PourEleve(ud, e);
    const posture = done.length ? posturePourScore(score, e) : '—';
    const moy = done.length ? (done.reduce(function(a,m){ return a + (m.score||0); },0) / done.length).toFixed(1) : '—';
    const btnReset = '<button onclick="event.stopPropagation();resetMdpEleve(\'' + e.id + '\',\'' + nomAffPropre + '\')" '
      + 'title="Réinitialiser le mot de passe" '
      + 'style="background:none;border:.5px solid var(--gb);border-radius:6px;padding:3px 8px;cursor:pointer;font-size:12px">🔑</button>';
    const btnPortfolio = '<button onclick="event.stopPropagation();genererPortfolioEleveServeur(\'' + e.id + '\',\'' + nomAffPropre + '\',\'' + classeCodePortfolio + '\')" '
      + 'title="Générer le portfolio" '
      + 'style="background:none;border:.5px solid var(--gb);border-radius:6px;padding:3px 8px;cursor:pointer;font-size:12px">📄</button>';
    const estSelectionne = SELECTED_ELEVE && SELECTED_ELEVE.id === e.id;
    return '<tr onclick="selectionnerEleve(\'' + e.id + '\')" style="cursor:pointer' + (estSelectionne ? ';background:var(--bc)' : '') + '">'
      + '<td style="font-weight:700">' + nomAff + (e.statut && e.statut!=='actif' ? ' <span style="font-size:9px;font-weight:400;color:var(--gm)">(' + e.statut + ')</span>' : '') + (estCompteTest(e) ? ' <span title="Compte test : non compté dans les statistiques" style="font-size:9.5px;font-weight:700;background:#F3E8FF;color:#6B21A8;padding:1px 6px;border-radius:8px">🧪 test</span>' : '') + '<div style="font-size:9px;color:var(--gm);font-weight:400">' + e.email + '</div></td>'
      + '<td class="u-label-sm">' + cls + ((typeof badgeGroupe === 'function') ? badgeGroupe(e.groupe) : '') + '</td>'
      + '<td>' + ((typeof celluleActivite === 'function') ? celluleActivite(e) : '—') + '</td>'
      + '<td style="text-align:center">' + badgeNiveau(c1) + '</td>'
      + '<td style="text-align:center">' + badgeNiveau(c2) + '</td>'
      + '<td style="text-align:center">' + badgeNiveau(c3) + '</td>'
      + '<td style="text-align:center">' + badgeNiveau(g4) + '</td>'
      + '<td style="text-align:center;font-weight:800;color:var(--bl)">' + score + '</td>'
      + '<td style="font-size:10px;color:var(--gm)">' + posture + '</td>'
      + '<td style="text-align:center">' + done.length + '</td>'
      + '<td style="text-align:center">' + moy + '</td>'
      + '<td style="text-align:center;display:flex;gap:4px;justify-content:center">' + btnPortfolio + btnReset + '</td>'
      + '</tr>';
  }).join('');

  if(typeof renderMDJListe === 'function') renderMDJListe();
  renderArchives();
}

function filtrerClasse(cls){
  classeFiltre = cls || '';
  if(typeof groupeFiltre !== 'undefined') groupeFiltre = '';
  afficherClasse();
}

async function resetMdpEleve(eleveId, nomAff){
  if(!confirm('Réinitialiser le mot de passe de ' + nomAff + ' ?\n\nSon mot de passe redeviendra "Laboro2025" et il devra en choisir un nouveau à sa prochaine connexion.')) return;
  const token = localStorage.getItem('laboro_token');
  if(!token){ alert('Session expirée — reconnecte-toi en tant qu\'enseignant.'); return; }
  const r = await fetchJSON(LABORO_API + '/api/eleves/reset-mdp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
    body: JSON.stringify({ eleve_id: eleveId })
  });
  if(!r.ok){ alert(r.erreur); return; }
  const d = r.data;
  if(!d.ok){ alert('Échec : ' + (d.erreur || 'erreur inconnue')); return; }
  alert('✅ Mot de passe réinitialisé pour ' + d.prenom + ' ' + d.nom + '.\n\nNouveau mot de passe : ' + d.motDePasse + '\n(il devra le changer à sa prochaine connexion)');
}

// ================================================
//   Sélection d'un élève dans le tableau + actions
// ================================================

function selectionnerEleve(eleveId){
  const e = ELEVES_SERVEUR.find(function(x){ return String(x.id) === String(eleveId); });
  if(!e) return;
  SELECTED_ELEVE = e;
  const nomAff = ((e.prenom ? e.prenom + ' ' : '') + (e.nom || '')).trim() || e.email;
  const nomEl = document.getElementById('eleve-selectionne-nom');
  if(nomEl) nomEl.textContent = '✅ Sélectionné : ' + nomAff + (e.classe_libelle ? ' (' + e.classe_libelle + ')' : '');
  const chcl = document.getElementById('chcl-panel');
  if(chcl) chcl.style.display = 'none';
  const chgrp = document.getElementById('chgrp-panel');
  if(chgrp) chgrp.style.display = 'none';
  afficherClasse();
}

// 21/12/2026 (RGPD) : « Observations » de l'enseignant sur un élève retirées (champ libre inutilisé).

function verifierEleveSelectionne(){
  if(!SELECTED_ELEVE){
    alert('Sélectionne d\'abord un élève en cliquant sur sa ligne dans le tableau.');
    return false;
  }
  return true;
}

function changerClasseEleve(){
  if(!verifierEleveSelectionne()) return;
  const chcl = document.getElementById('chcl-panel');
  const sel = document.getElementById('chcl-select');
  if(sel && SELECTED_ELEVE.classe_id) sel.value = SELECTED_ELEVE.classe_id;
  if(chcl){ chcl.style.display = chcl.style.display === 'none' ? 'flex' : 'none'; }
}

async function validerChangementClasse(){
  if(!verifierEleveSelectionne()) return;
  const selEl = document.getElementById('chcl-select');
  const nouvelleClasse = selEl.value;
  const nouvelleClasseLabel = selEl.options[selEl.selectedIndex] ? selEl.options[selEl.selectedIndex].textContent : nouvelleClasse;
  const nomAff = ((SELECTED_ELEVE.prenom ? SELECTED_ELEVE.prenom + ' ' : '') + (SELECTED_ELEVE.nom || '')).trim() || SELECTED_ELEVE.email;
  if(!nouvelleClasse){ alert('Choisis une classe dans la liste.'); return; }
  if(!confirm('Confirmer le changement de classe de ' + nomAff + ' vers "' + nouvelleClasseLabel + '" ?')) return;
  const token = localStorage.getItem('laboro_token');
  if(!token){ alert('Session expirée — reconnecte-toi en tant qu\'enseignant.'); return; }
  const r = await fetchJSON(LABORO_API + '/api/eleves/' + SELECTED_ELEVE.id + '/classe', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
    body: JSON.stringify({ classeCode: nouvelleClasse })
  });
  if(!r.ok){ alert(r.erreur); return; }
  const d = r.data;
  if(!d.ok){ alert('Échec : ' + (d.erreur || 'erreur inconnue')); return; }
  document.getElementById('chcl-panel').style.display = 'none';
  SELECTED_ELEVE = null;
  document.getElementById('eleve-selectionne-nom').textContent = '';
  alert('✅ Classe mise à jour pour ' + nomAff + '.');
  renderClasse();
}

function modifierEleve(){
  if(!verifierEleveSelectionne()) return;
  const chcl = document.getElementById('chcl-panel');
  if(chcl) chcl.style.display = 'none';
  const panel = document.getElementById('mod-panel');
  const msg = document.getElementById('mod-msg');
  if(msg) msg.textContent = '';
  document.getElementById('mod-nom').value = SELECTED_ELEVE.nom || '';
  document.getElementById('mod-prenom').value = SELECTED_ELEVE.prenom || '';
  document.getElementById('mod-email').value = SELECTED_ELEVE.email || '';
  if(panel){ panel.style.display = panel.style.display === 'none' ? 'flex' : 'none'; }
}

async function validerModificationEleve(){
  if(!verifierEleveSelectionne()) return;
  const msg = document.getElementById('mod-msg');
  const nom = document.getElementById('mod-nom').value.trim();
  const prenom = document.getElementById('mod-prenom').value.trim();
  const email = document.getElementById('mod-email').value.trim();
  if(!nom || !prenom || !email){
    if(msg){ msg.textContent = 'Nom, prénom et email sont obligatoires.'; msg.style.color = 'var(--rg)'; }
    return;
  }
  const token = localStorage.getItem('laboro_token');
  if(!token){ alert('Session expirée — reconnecte-toi en tant qu\'enseignant.'); return; }
  const r = await fetchJSON(LABORO_API + '/api/eleves/' + SELECTED_ELEVE.id, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
    body: JSON.stringify({ nom: nom, prenom: prenom, email: email })
  });
  if(!r.ok){ if(msg){ msg.textContent = r.erreur; msg.style.color = 'var(--rg)'; } return; }
  const d = r.data;
  if(!d.ok){ if(msg){ msg.textContent = d.erreur || 'Échec de la modification.'; msg.style.color = 'var(--rg)'; } return; }
  document.getElementById('mod-panel').style.display = 'none';
  SELECTED_ELEVE = null;
  document.getElementById('eleve-selectionne-nom').textContent = '';
  if(msg) msg.textContent = '';
  alert('✅ Informations mises à jour pour ' + d.prenom + ' ' + d.nom + '.');
  renderClasse();
}

async function reinitialiserEleve(){
  if(!verifierEleveSelectionne()) return;
  const nomAff = ((SELECTED_ELEVE.prenom ? SELECTED_ELEVE.prenom + ' ' : '') + (SELECTED_ELEVE.nom || '')).trim() || SELECTED_ELEVE.email;
  if(!confirm('⚠️ Réinitialiser TOUTES les missions de ' + nomAff + ' ?\n\nToute sa progression (missions faites, notes, validations) sera définitivement effacée. Cette action est irréversible.')) return;
  if(!confirm('Dernière confirmation : vraiment tout effacer pour ' + nomAff + ' ?')) return;
  const token = localStorage.getItem('laboro_token');
  if(!token){ alert('Session expirée — reconnecte-toi en tant qu\'enseignant.'); return; }
  const r = await fetchJSON(LABORO_API + '/api/eleves/' + SELECTED_ELEVE.id + '/reinitialiser-missions', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + token }
  });
  if(!r.ok){ alert(r.erreur); return; }
  const d = r.data;
  if(!d.ok){ alert('Échec : ' + (d.erreur || 'erreur inconnue')); return; }
  alert('✅ Missions réinitialisées pour ' + nomAff + ' (' + d.supprimees + ' progression(s) effacée(s)).');
}

async function supprimerEleve(){
  if(!verifierEleveSelectionne()) return;
  const nomAff = ((SELECTED_ELEVE.prenom ? SELECTED_ELEVE.prenom + ' ' : '') + (SELECTED_ELEVE.nom || '')).trim() || SELECTED_ELEVE.email;
  // Même règle que le serveur : « test » en début d'adresse ou de segment (test.x@, x.test@, @test.fr)
  const estTest = /(^|[._+@-])test/i.test(SELECTED_ELEVE.email || '');
  let permanent;
  if(estTest){
    permanent = confirm('"' + nomAff + '" semble être un compte de test (adresse de test).\n\nSupprimer DÉFINITIVEMENT ce compte ?\n\n(Annuler = archiver seulement, sans supprimer)');
  } else {
    if(!confirm('Archiver ' + nomAff + ' ?\n\nL\'élève disparaîtra de la vue classe mais ses données sont conservées (réversible par un administrateur de la base).')) return;
    permanent = false;
  }
  const token = localStorage.getItem('laboro_token');
  if(!token){ alert('Session expirée — reconnecte-toi en tant qu\'enseignant.'); return; }
  const url = LABORO_API + '/api/eleves/' + SELECTED_ELEVE.id + '?permanent=' + (permanent ? '1' : '0');
  const r = await fetchJSON(url, {
    method: 'DELETE',
    headers: { 'Authorization': 'Bearer ' + token }
  });
  if(!r.ok){ alert(r.erreur); return; }
  const d = r.data;
  if(!d.ok){ alert('Échec : ' + (d.erreur || 'erreur inconnue')); return; }
  SELECTED_ELEVE = null;
  document.getElementById('eleve-selectionne-nom').textContent = '';
  alert(d.mode === 'supprime_definitivement' ? ('🗑 ' + nomAff + ' a été supprimé définitivement.') : ('📦 ' + nomAff + ' a été archivé(e).'));
  renderClasse();
}

// ================================================
//   Export CSV de la Vue classe (respecte le filtre de classe en cours)
// ================================================

function exporterClasse(){
  const eleves = sansComptesTest(ELEVES_SERVEUR.filter(function(e){ return e.statut !== 'archive'; }));
  const listeClasse = classeFiltre ? eleves.filter(function(e){ return (e.classe_libelle||'Sans classe')===classeFiltre; }) : eleves;
  const liste = (typeof filtrerParGroupe === 'function') ? filtrerParGroupe(listeClasse) : listeClasse;
  if(!liste.length){ alert('Aucun élève à exporter.'); return; }

  const lignes = [['Nom','Prénom','Email','Classe','Groupe','Bloc 1','Bloc 2','Bloc 3','Bloc 4','Score /100','Posture','Missions validées','Moyenne /20']];
  liste.forEach(function(e){
    const ud = PROGRESSIONS_CLASSE[e.id] || { missions: {} };
    const done = Object.values(ud.missions).filter(function(m){ return m.status === 'done'; });
    const score = (typeof calcScore === 'function') ? calcScore(ud) : 0;
    const c1 = calcNiveauComp('C1', ud), c2 = calcNiveauComp('C2', ud), c3 = calcNiveauComp('C3', ud);
    const g4 = niveauG4PourEleve(ud, e);
    const posture = done.length ? posturePourScore(score, e) : '';
    const moy = done.length ? (done.reduce(function(a,m){ return a + (m.score||0); },0) / done.length).toFixed(1) : '';
    lignes.push([
      e.nom || '', e.prenom || '', e.email || '', e.classe_libelle || '', e.groupe || '',
      c1, c2, c3, (g4===null || g4===undefined ? '' : g4),
      score, posture, done.length, moy
    ]);
  });

  const csv = lignes.map(function(ligne){
    return ligne.map(function(v){
      const s = String(v==null ? '' : v);
      return /[",;\n]/.test(s) ? '"' + s.replace(/"/g,'""') + '"' : s;
    }).join(';');
  }).join('\n');

  // BOM UTF-8 + séparateur ';' pour une ouverture correcte dans Excel en français
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStr = new Date().toISOString().slice(0,10);
  a.href = url;
  a.download = 'laboro-classe' + (classeFiltre ? '-' + classeFiltre.replace(/\s+/g,'_') : '') + '-' + dateStr + '.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// (Ancienne « Analyse de classe » en fenêtre — remplacée le 07/10/2026 par la page
//  « Indicateurs de la classe », voir indicateurs-classe.js.)

// (Validation groupée des notes IA ≥ 12/20 — supprimée le 26/09/2026 : le serveur
//  valide déjà toute note ≥ seuil de la classe, et l'enseignant décide copie par copie
//  depuis « À examiner » / le Relevé, voir copie.js.)


// ================================================
//   Élèves archivés (26/09/2026) — repliés sous le tableau de la Vue classe.
//   Un élève archivé n'apparaît plus nulle part ; d'ici on peut le supprimer
//   définitivement (même route que « 🗑 Supprimer cet élève », ?permanent=1).
// ================================================
let ARCHIVES_OUVERTES = false;
function renderArchives(){
  const el = document.getElementById('archives-wrap');
  if(!el) return;
  const archives = ELEVES_SERVEUR.filter(function(e){ return e.statut === 'archive' && (!classeFiltre || (e.classe_libelle||'Sans classe') === classeFiltre); });
  if(!archives.length){ el.innerHTML = ''; return; }
  el.innerHTML = '<div class="card" style="margin-bottom:12px">'
    + '<div onclick="ARCHIVES_OUVERTES=!ARCHIVES_OUVERTES;renderArchives()" style="cursor:pointer;font-size:12px;font-weight:800;color:var(--gm)">' + (ARCHIVES_OUVERTES ? '▼' : '▶') + ' 📦 Élèves archivés (' + archives.length + ')</div>'
    + (ARCHIVES_OUVERTES ? '<div style="font-size:11px;color:var(--gm);margin:6px 0 8px">Ils n\'apparaissent plus nulle part (listes, classement, tableau de bord). Leurs données sont effacées automatiquement 3 mois après l\'archivage ; d\'ici là, on peut les réintégrer.</div>'
      + archives.map(function(e){
          const nom = ((e.nom||'').toUpperCase() + ' ' + (e.prenom||'')).trim();
          return '<div style="display:flex;align-items:center;gap:10px;padding:6px 0;border-top:1px solid #EDF2F7;font-size:12px">'
            + '<div style="flex:1"><strong>' + nom + '</strong> <span style="color:var(--gm)">' + (e.email||'') + ' · ' + (e.classe_libelle||'') + '</span>' + dateEffacementArchive(e) + '</div>'
            + '<button onclick="reintegrerArchive(\'' + e.id + '\')" style="padding:4px 10px;background:none;border:.5px solid var(--gm);border-radius:6px;cursor:pointer;font-size:11px;color:var(--gm);font-weight:700">↩ Réintégrer</button>'
            + '<button onclick="supprimerArchiveDefinitivement(\'' + e.id + '\')" style="padding:4px 10px;background:none;border:.5px solid var(--rg);border-radius:6px;cursor:pointer;font-size:11px;color:var(--rg);font-weight:700">🗑 Supprimer définitivement</button></div>';
        }).join('') : '')
    + '</div>';
}
// 21/12/2026 (RGPD) : date d'effacement automatique (archivage + 90 jours, voir server.js).
function dateEffacementArchive(e){
  if(!e.archive_le) return '';
  const d = new Date(String(e.archive_le).replace(' ', 'T') + 'Z');
  if(isNaN(d)) return '';
  d.setDate(d.getDate() + 90);
  return ' <span style="color:var(--gm);font-style:italic">· effacé le ' + d.toLocaleDateString('fr-FR') + '</span>';
}
async function reintegrerArchive(id){
  const e = ELEVES_SERVEUR.find(function(x){ return String(x.id) === String(id); });
  if(!e) return;
  const nom = ((e.prenom||'') + ' ' + (e.nom||'')).trim() || e.email;
  if(!confirm('Réintégrer « ' + nom + ' » ?\n\nL\'élève réapparaîtra dans sa classe avec toutes ses données, et ne sera plus effacé automatiquement.')) return;
  const token = localStorage.getItem('laboro_token');
  if(!token){ alert('Session expirée — reconnecte-toi en tant qu\'enseignant.'); return; }
  const r = await fetchJSON(LABORO_API + '/api/eleves/' + encodeURIComponent(id) + '/reintegrer', { method: 'POST', headers: { 'Authorization': 'Bearer ' + token } });
  if(!r.ok){ alert(r.erreur); return; }
  if(!r.data.ok){ alert('Échec : ' + (r.data.erreur || 'erreur inconnue')); return; }
  e.statut = 'actif'; e.archive_le = null;
  alert('↩ ' + nom + ' a été réintégré(e).');
  renderClasse();
}
async function supprimerArchiveDefinitivement(id){
  const e = ELEVES_SERVEUR.find(function(x){ return String(x.id) === String(id); });
  if(!e) return;
  const nom = ((e.prenom||'') + ' ' + (e.nom||'')).trim() || e.email;
  if(!confirm('Supprimer DÉFINITIVEMENT « ' + nom + ' » (' + (e.email||'') + ') ?\n\nToutes ses données (missions, notes, copies) seront effacées. Cette action est irréversible.')) return;
  const token = localStorage.getItem('laboro_token');
  if(!token){ alert('Session expirée — reconnecte-toi en tant qu\'enseignant.'); return; }
  const r = await fetchJSON(LABORO_API + '/api/eleves/' + encodeURIComponent(id) + '?permanent=1', { method: 'DELETE', headers: { 'Authorization': 'Bearer ' + token } });
  if(!r.ok){ alert(r.erreur); return; }
  if(!r.data.ok){ alert('Échec : ' + (r.data.erreur || 'erreur inconnue')); return; }
  alert(r.data.mode === 'supprime_definitivement' ? '🗑 ' + nom + ' a été supprimé(e) définitivement.' : 'Réponse du serveur : ' + (r.data.mode || 'ok'));
  renderClasse();
}
