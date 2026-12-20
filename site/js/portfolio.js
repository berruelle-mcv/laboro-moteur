// ================================================
//   LABORO — Moteur commun : génération du Portfolio CCF
//   Portfolio d'activités professionnelles imprimable
//   Recréé en juin 2026 (fonction perdue lors d'un remplacement de fichier)
// ================================================

// Portfolio de l'ÉLÈVE COURANT (bouton "Générer mon portfolio" côté élève)
async function genererPortfolio(){
  if(!CU || !CU.mail){ if(typeof showLoginError==='function') showLoginError('Connecte-toi d\'abord.'); return; }
  // Côté élève, le portfolio CCF n'est pas proposé en 2nde (année transversale
  // de découverte : AGEC + PVOC + Accueil, sans logique d'épreuve CCF).
  // L'enseignant, lui, garde l'accès via la Vue classe (genererPortfolioEleveServeur).
  // Lot 4c : portfolio prévu ou non pour ce profil (champ portfolio de data/diplome.js) ; lot 6c : plus d'ancien test
  const pfEst2nde = (typeof profilChamp === 'function') && profilChamp(CU.classe, 'portfolio') === false;
  if(pfEst2nde && CU.classe!=='enseignant'){
    // Lot 4d : texte lu dans data/univers.js (portfolio_indisponible, règle profil → option → niveau → defaut)
    const txtPf = (typeof habillagePour === 'function') ? habillagePour(getCfg().portfolio_indisponible, CU.classe) : null;
    alert(txtPf || 'Le portfolio n\'est pas prévu à ton niveau. Ta progression est enregistrée.');
    return;
  }
  const token = localStorage.getItem('laboro_token');
  if(token){
    // Compte serveur : la progression réelle vient de la base (fiable, multi-appareil)
    const r = await fetchJSON(LABORO_API + '/api/progressions', {
      headers: { 'Authorization': 'Bearer ' + token }
    });
    if(r.ok && r.data.ok){
      const ud = { missions:{}, competences:{} };
      (r.data.progressions||[]).forEach(function(p){
        ud.missions[p.mission_id] = {
          id: p.mission_id, // requis par calcScore() pour retrouver la mission (comp, coefficient) dans MISSIONS
          status: p.statut === 'valide' ? 'done' : (p.statut === 'a_examiner' || p.statut === 'soumis' ? 'att' : 'wip'),
          score: p.note_finale,
          date_validation: p.validated_at || p.submitted_at
        };
      });
      afficherPortfolioDoc(ud, CU.nom, CU.classe);
      return;
    }
    // En cas d'échec serveur, on retombe sur les données locales ci-dessous
  }
  genererPortfolioEleve(CU.mail);
}

// Portfolio d'un élève donné à partir de son identifiant serveur (bouton "📄 Portfolio"
// dans la Vue classe côté enseignant — données réelles issues de la base).
async function genererPortfolioEleveServeur(eleveId, nomAff, classeCode){
  const token = localStorage.getItem('laboro_token');
  if(!token){ alert('Session expirée — reconnecte-toi en tant qu\'enseignant.'); return; }
  const r = await fetchJSON(LABORO_API + '/api/eleves/' + eleveId + '/progressions', {
    headers: { 'Authorization': 'Bearer ' + token }
  });
  if(!r.ok){ alert(r.erreur); return; }
  const d = r.data;
  if(!d.ok){ alert('Échec : ' + (d.erreur || 'erreur inconnue')); return; }
  const ud = { missions:{}, competences:{} };
  (d.progressions||[]).forEach(function(p){
    ud.missions[p.mission_id] = {
      id: p.mission_id, // requis par calcScore() pour retrouver la mission (comp, coefficient) dans MISSIONS
      status: p.statut === 'valide' ? 'done' : (p.statut === 'a_examiner' || p.statut === 'soumis' ? 'att' : 'wip'),
      score: p.note_finale,
      date_validation: p.validated_at || p.submitted_at
    };
  });
  const nom = nomAff || (d.eleve.prenom + ' ' + d.eleve.nom);
  afficherPortfolioDoc(ud, nom, classeCode || '');
}

// Portfolio d'un élève donné (ancienne fiche élève locale, conservée pour compatibilité).
function genererPortfolioEleve(mail){
  const s = (typeof gS==='function') ? gS() : {};
  // Données de l'élève : depuis le store, ou l'utilisateur courant
  const ud = s[mail] || (CU && CU.mail===mail ? {missions:CU.missions, competences:CU.competences} : null) || {missions:{}, competences:{}};
  if(!ud.missions) ud.missions = {};
  if(!ud.competences) ud.competences = {};

  const nom = ud.nom || (CU && CU.mail===mail ? CU.nom : null) || mail.split('@')[0];
  const classe = ud.classe || (CU && CU.mail===mail ? CU.classe : '') || '';
  afficherPortfolioDoc(ud, nom, classe);
}

// Construit et affiche le document de portfolio à partir d'un objet ud
// {missions:{id:{status,score,date_validation}}, competences:{}} déjà prêt
// (source locale ou serveur — la logique de rendu est identique dans les deux cas).
function afficherPortfolioDoc(ud, nom, classe){
  const score = (typeof calcScore==='function') ? calcScore(ud) : 0;

  // Labels de niveau (0 à 4)
  const niveauLabels = (typeof libellesDegres === 'function') ? libellesDegres() : ['Non évalué','Novice','Débrouillé','Averti','Expert']; // degrés officiels (19/12/2026)
  const niveauCols   = ['#9CA3AF','var(--th-vif)','var(--th-second)','var(--th-principal)','var(--th-nuit)'];

  // Positionnement global LABORO selon le score
  const posGlobal = score>=75 ? 'Professionnel performant'
                  : score>=50 ? 'Professionnel compétent'
                  : score>=25 ? 'Professionnel en développement'
                  : 'Professionnel débutant';

  // Niveau de chaque compétence (via calcNiveauComp si dispo, sinon données brutes)
  // Compétence « bloc entier » → missions du bloc (lot 4a : règle de DIPLOME.blocs, profil.js)
  function niveauDe(code){
    const codeRecherche = (typeof prefixeCalcul === 'function') ? prefixeCalcul(code) : code;
    if(typeof calcNiveauComp==='function') return calcNiveauComp(codeRecherche, ud);
    return ud.competences[code] || 0;
  }

  // Missions validées, triées par note décroissante
  const missionsValidees = Object.entries(ud.missions)
    .filter(function(e){ return e[1] && e[1].status==='done'; })
    .map(function(e){
      const m = (typeof MISSIONS!=='undefined') ? MISSIONS.find(function(x){return x.id===e[0];}) : null;
      return { id:e[0], titre: m?m.titre:e[0], comp: m?m.comp:(e[1].comp||''), palier: m?m.palier:'', score: e[1].score||0, date: e[1].date_validation||null };
    })
    .sort(function(a,b){ return b.score - a.score; });

  const nbValidees = missionsValidees.length;
  const moyenne = nbValidees ? (missionsValidees.reduce(function(a,m){return a+m.score;},0)/nbValidees).toFixed(1) : '—';

  // Épreuves et compétences regroupées : lues dans DIPLOME.epreuves (profil.js, lot 4b). Lot 6c : plus de liste
  // du Bac Pro MCV dans le moteur. Option de l'élève d'après son profil ; à défaut, celle de la plateforme si elle
  // n'en a qu'une (LABORO_CONFIG.options) ; sinon aucune (ex. enseignant : toutes les options de l'épreuve).
  const optUnivers = (getCfg().options || []).map(function(o){ return o.id; });
  const optProfil = (typeof profilOption === 'function') ? profilOption(classe) : null;
  const optionPortfolio = optProfil || (optUnivers.length === 1 ? optUnivers[0] : null);
  const epreuves = ((typeof epreuvesPortfolio === 'function') ? epreuvesPortfolio(optionPortfolio) : null) || [];

  // Construire les cartes de compétences par épreuve
  function carteComp(c){
    const lv = niveauDe(c.code);
    const segments = [0,1,2,3].map(function(i){
      const on = (i < lv);
      return '<div style="width:18px;height:6px;border-radius:3px;background:'+(on?niveauCols[lv]:'#E5E7EB')+'"></div>';
    }).join('');
    return '<div style="background:#fff;border-radius:8px;padding:10px 12px;border:1px solid #E5E7EB">'
      + '<div style="font-size:10px;font-weight:700;color:'+niveauCols[lv]+';margin-bottom:4px">'+codeComp(c.code)+' — '+c.label+'</div>'
      + '<div style="display:flex;gap:3px;margin-bottom:4px">'+segments+'</div>'
      + '<div style="font-size:9px;color:'+niveauCols[lv]+';font-weight:700">Niveau '+lv+' — '+niveauLabels[lv]+'</div>'
      + '</div>';
  }

  const epreuvesHtml = epreuves.map(function(ep){
    const comps = COMP.filter(function(c){ return ep.groupes.indexOf(c.g) >= 0; });
    if(!comps.length) return '';
    return '<div style="margin-bottom:16px">'
      + '<div style="font-size:11px;font-weight:800;color:var(--th-accent);margin-bottom:8px;text-transform:uppercase;letter-spacing:.04em">'
      + ep.code+' — '+ep.titre+' <span style="font-size:9px;opacity:.6;font-weight:600">'+ep.coef+'</span></div>'
      + '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px">'
      + comps.map(carteComp).join('')
      + '</div></div>';
  }).join('');

  // Liste des missions validées (les 8 meilleures pour rester lisible)
  const missionsHtml = nbValidees
    ? missionsValidees.slice(0,8).map(function(m){
        const col = m.score>=12 ? 'var(--th-principal)' : m.score>=8 ? '#D97706' : '#C53030'; // barème de maîtrise (26/09/2026)
        const dateTxt = m.date ? new Date(m.date).toLocaleDateString('fr-FR',{day:'2-digit',month:'2-digit',year:'numeric'}) : '—';
        return '<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid #F3F4F6;font-size:11px">'
          + '<span style="color:#374151;flex:1">'+m.titre+'</span>'
          + '<span style="color:#9CA3AF;font-size:10px;white-space:nowrap;margin:0 12px">'+dateTxt+'</span>'
          + '<span style="font-weight:800;color:'+col+';white-space:nowrap">'+m.score+'/20</span>'
          + '</div>';
      }).join('')
    : '<div style="font-size:11px;color:#9CA3AF;font-style:italic">Aucune mission validée pour le moment.</div>';

  // Appréciation générée automatiquement
  const compAcquises = COMP.filter(function(c){ return niveauDe(c.code)>=3; });
  const pointsForts = compAcquises.slice(0,2).map(function(c){ return c.label+' ('+codeComp(c.code)+', niveau '+niveauDe(c.code)+')'; }).join(' et ');
  const enCours = COMP.filter(function(c){ const lv=niveauDe(c.code); return lv===1||lv===2; });
  const phraseEnCours = enCours.length ? ' La compétence '+codeComp(enCours[0].code)+' ('+enCours[0].label+') est en cours d\'acquisition.' : '';
  const appreciation = nbValidees
    ? nom+' a validé '+nbValidees+' mission'+(nbValidees>1?'s':'')+' avec une moyenne de '+moyenne+'/20.'
      + (pointsForts ? ' Points forts : '+pointsForts+'.' : '')
      + phraseEnCours
      + ' Positionnement global : '+posGlobal+'.'
    : 'Le parcours de '+nom+' est en cours de constitution. Les premières missions permettront d\'établir le positionnement.';

  // Lot 4d (décision de Pascal, 18/12/2026) : un élève dont le profil n'a pas de portfolio (ex. 2nde)
  // reçoit une « Fiche de suivi de l'élève » (même contenu, sans la mention des grilles CCF).
  const sansPortfolio = (typeof profilChamp === 'function') && profilChamp(classe, 'portfolio') === false;
  const titreDoc = sansPortfolio ? 'Fiche de suivi de l\'élève' : 'Portfolio d\'activités professionnelles';
  // La mention « aligné grilles CCF » seulement si le diplôme a des épreuves en CCF (data/diplome.js, mode)
  const diplomeCCF = (typeof DIPLOME !== 'undefined' && DIPLOME && Array.isArray(DIPLOME.epreuves)) && DIPLOME.epreuves.some(function(e){ return e.mode === 'CCF'; });
  const titrePositionnement = (sansPortfolio || !diplomeCCF) ? 'Positionnement par compétence' : 'Positionnement par compétence — aligné grilles CCF';

  // 18/12/2026 (validé par Pascal) : libellé du profil (data/univers.js) au lieu de son code technique
  // (« 1ère AGEC » plutôt que « 1ere-AGEC ») ; sans classe : nom du diplôme (data/diplome.js)
  const nomDiplome = (typeof DIPLOME !== 'undefined' && DIPLOME && DIPLOME.nom) ? DIPLOME.nom : '';
  const classeAffichee = classe ? (((typeof libelleNiveauUnivers === 'function') && libelleNiveauUnivers(classe)) || classe) : '';

  // Date du jour
  const dateJour = new Date().toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'});

  // Construire l'overlay portfolio
  let overlay = document.getElementById('portfolio-overlay');
  if(!overlay){
    overlay = document.createElement('div');
    overlay.id = 'portfolio-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:10000;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:24px 16px';
    overlay.onclick = function(e){ if(e.target===overlay) fermerPortfolio(); };
    document.body.appendChild(overlay);
  }

  overlay.innerHTML =
    '<div id="portfolio-doc" style="max-width:780px;margin:0 auto;background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 10px 50px rgba(0,0,0,.3)">'
    // En-tête
    + '<div style="background:linear-gradient(135deg,var(--th-fonce),var(--th-accent));padding:22px 26px;color:#fff;display:flex;justify-content:space-between;align-items:flex-start">'
    + '<div>'
    + '<div style="font-size:10px;font-weight:700;color:rgba(255,255,255,.6);text-transform:uppercase;letter-spacing:.1em;margin-bottom:4px">'+titreDoc+'</div>'
    + '<div style="font-size:20px;font-weight:900">'+nom+'</div>'
    + '<div style="font-size:11px;color:rgba(255,255,255,.75);margin-top:3px">'+(classeAffichee||nomDiplome)+' · '+String(getNomEntreprise()).replace(/&/g,'&amp;')+' · '+dateJour+'</div>'
    + '</div>'
    + '<div style="text-align:right">'
    + '<div style="font-size:10px;color:rgba(255,255,255,.5);margin-bottom:4px">Score LABORO</div>'
    + '<div style="font-size:30px;font-weight:900;color:var(--th-pastel)">'+score+'<span style="font-size:13px;opacity:.6">/100</span></div>'
    + '</div>'
    + '</div>'
    // Corps
    + '<div style="padding:24px 26px">'
    + '<div style="font-size:11px;font-weight:700;color:#6B7280;text-transform:uppercase;letter-spacing:.08em;margin-bottom:14px">'+titrePositionnement+'</div>'
    + epreuvesHtml
    // Missions validées
    + '<div style="margin-top:8px;margin-bottom:16px">'
    + '<div style="font-size:11px;font-weight:700;color:#6B7280;text-transform:uppercase;letter-spacing:.08em;margin-bottom:8px">Missions validées · '+nbValidees+' · moyenne '+moyenne+'/20</div>'
    + missionsHtml
    + '</div>'
    // Appréciation
    + '<div style="font-size:11px;font-weight:700;color:#6B7280;text-transform:uppercase;letter-spacing:.08em;margin-bottom:8px">Appréciation motivée — générée automatiquement</div>'
    + '<div style="background:var(--th-fond2);border-left:3px solid var(--th-accent);border-radius:0 8px 8px 0;padding:12px 16px;font-size:12px;color:var(--th-fonce);line-height:1.7">'+appreciation+'</div>'
    + '<div style="font-size:10px;color:#9CA3AF;font-style:italic;margin-top:10px;text-align:right">Généré par LABORO · '+nbValidees+' missions validées'+(classeAffichee?' · '+classeAffichee:'')+'</div>'
    + '</div>'
    // Barre d'actions (non imprimée)
    + '<div class="portfolio-actions" style="padding:14px 26px;background:#F8FAFF;border-top:1px solid #F3F4F6;display:flex;gap:10px;justify-content:flex-end">'
    + '<button onclick="window.print()" style="background:var(--th-accent);color:#fff;border:none;padding:9px 18px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer">🖨 Imprimer / PDF</button>'
    + '<button onclick="fermerPortfolio()" style="background:#fff;color:#4B5563;border:1px solid #E5E7EB;padding:9px 18px;border-radius:8px;font-size:12px;font-weight:600;cursor:pointer">Fermer</button>'
    + '</div>'
    + '</div>';

  overlay.style.display = 'block';
  overlay.scrollTop = 0;
}

function fermerPortfolio(){
  const overlay = document.getElementById('portfolio-overlay');
  if(overlay) overlay.style.display = 'none';
}
