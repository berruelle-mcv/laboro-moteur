// ================================================
//   LABORO — Moteur commun : catalogue, produits, navigation
//   Catégories et photos propres à l'univers : CATALOGUE_CFG / CATALOGUE_IMAGES
//   (fichier de données de l'univers, ex. data/catalogue-visuels.js) ; à défaut, aucune.
// ================================================

// ═══ CONFIGURATION CATÉGORIES ═══
const CAT_CFG = (typeof CATALOGUE_CFG !== 'undefined') ? CATALOGUE_CFG : {};

// ═══ IMAGES PAR PRODUIT ═══

const PROD_IMAGES = (typeof CATALOGUE_IMAGES !== 'undefined') ? CATALOGUE_IMAGES : {};

// ═══ CATALOGUE ═══
function renderCatalogue(catFiltre){
  const cats=[...new Set(PRODUITS.map(p=>p.cat))];
  const tabsHtml='<div class="cat-tabs">'
    +'<div class="cat-tab '+((!catFiltre)?'on':'')+'" onclick="renderCatalogue(\'\')">Tous <span class="cat-count">'+PRODUITS.length+'</span></div>'
    +cats.map(function(c){
      const count=PRODUITS.filter(function(p){return p.cat===c;}).length;
      const cc=CAT_CFG[c]||{col:'var(--th-second)'};
      const isActive=catFiltre===c;
      return '<div class="cat-tab '+(isActive?'on':'')+'" onclick="renderCatalogue(\''+c+'\')" style="'+(isActive?'border-bottom:3px solid '+cc.col+';color:'+cc.col:'')+'">'+c+' <span class="cat-count">'+count+'</span></div>';
    }).join('')+'</div>';

  let gridHtml='';
  const makeBanner=function(cat,filtered){
    const cc=CAT_CFG[cat]||{col:'var(--th-second)'};
    return '<div style="background:var(--th-fond2);border:1px solid var(--th-bordure2);border-radius:14px;padding:14px 18px;margin-bottom:14px;display:flex;align-items:center;gap:16px">'
      +'<div style="width:10px;height:10px;border-radius:50%;background:'+cc.col+';flex-shrink:0"></div>'
      +'<div><div style="font-size:15px;font-weight:900;color:var(--th-nuit)">'+cat+'</div></div>'
      +'<div style="margin-left:auto;font-size:11px;font-weight:700;color:var(--th-principal);background:var(--th-fond3);padding:4px 12px;border-radius:20px">'+filtered.length+' produits</div>'
      +'</div>';
  };

  if(!catFiltre){
    cats.forEach(function(cat){
      const ps=PRODUITS.filter(function(p){return p.cat===cat;});
      gridHtml+='<div class="cat-section">'+makeBanner(cat,ps)+'<div class="pg">'+ps.map(function(p){return renderProdCard(p);}).join('')+'</div></div>';
    });
  } else {
    const filtered=PRODUITS.filter(function(p){return p.cat===catFiltre;});
    gridHtml=makeBanner(catFiltre,filtered)+'<div class="pg">'+filtered.map(function(p){return renderProdCard(p);}).join('')+'</div>';
  }
  document.getElementById('cat-list').innerHTML=tabsHtml+gridHtml;
  document.getElementById('fiche-produit').classList.remove('on');
}

// ═══ CARD PRODUIT ═══
function renderProdCard(p){
  const c = CAT_CFG[p.cat]||{col:'var(--th-principal)', light:'var(--th-fond)'};
  const img = PROD_IMAGES[p.id] || (typeof carPlaceholder === 'function' ? carPlaceholder(p.segment) : 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400" fill="#F8FAFC"/><text x="200" y="210" font-family="sans-serif" font-size="28" fill="#94A3B8" text-anchor="middle">LABORO</text></svg>'));

  const stockBadge = p.stock===0
    ? '<span style="display:inline-block;font-size:9px;font-weight:700;color:#6B7280;background:#F3F4F6;padding:3px 8px;border-radius:6px;margin-top:6px">Sur commande</span>'
    : p.stock<=p.seuil
    ? '<span style="display:inline-block;font-size:9px;font-weight:700;color:#B45309;background:#FEF3C7;padding:3px 8px;border-radius:6px;margin-top:6px">⚠ Stock faible</span>'
    : '<span style="display:inline-block;font-size:9px;font-weight:700;color:var(--th-principal);background:var(--th-fond);padding:3px 8px;border-radius:6px;margin-top:6px">✓ En stock</span>';

  return '<div class="pc" onclick="openProduit(\''+p.id+'\')">'
    + '<div style="position:relative;height:120px;overflow:hidden;background:#F8FAFC;border-radius:10px 10px 0 0">'
    + '<img src="'+img+'" alt="'+p.nom+'" loading="lazy" style="width:100%;height:100%;object-fit:contain;padding:8px;transition:transform .3s" '
    + 'onerror="'+(typeof carPlaceholder === 'function' ? 'this.onerror=null;this.src=\''+carPlaceholder(p.segment)+'\'' : 'this.style.display=\'none\';this.nextSibling.style.display=\'flex\'')+'">'
    + '<div style="display:none;width:100%;height:100%;align-items:center;justify-content:center;font-size:32px;background:#F1F5F9;color:#94A3B8">LABORO</div>'
    + '<div style="position:absolute;bottom:8px;left:8px;background:rgba(255,255,255,.92);backdrop-filter:blur(4px);border:1px solid rgba(0,0,0,.08);color:#374151;font-size:9px;font-weight:800;padding:3px 9px;border-radius:20px;letter-spacing:.4px">'+p.marque+'</div>'
    + '</div>'
    + '<div style="padding:12px 14px 14px">'
    + '<div style="font-size:13px;font-weight:800;color:var(--th-nuit);line-height:1.35;margin-bottom:3px">'+p.nom+'</div>'
    + '<div style="font-size:10px;color:#94A3B8;margin-bottom:10px">Réf. '+p.ref+'</div>'
    + '<div style="display:flex;align-items:center;justify-content:space-between">'
    + '<div style="font-size:18px;font-weight:900;color:'+c.col+';letter-spacing:-.5px">'+p.pv+' €</div>'
    + '<div style="font-size:10px;color:'+c.col+';font-weight:700;background:'+c.light+';padding:3px 8px;border-radius:8px">+'+p.mar+'%</div>'
    + '</div>'
    + stockBadge
    + '</div></div>';
}

// ═══ RAPPELS ═══
function selectRappel(id){
  RAPPELS_TYPES.forEach(function(r){
    const el = document.getElementById('rc-'+r.id);
    const check = document.getElementById('rc-check-'+r.id);
    if(el) el.style.borderColor = '#E5E7EB';
    if(check) check.style.display = 'none';
  });
  const el = document.getElementById('rc-'+id);
  const check = document.getElementById('rc-check-'+id);
  if(el){ el.style.borderColor='var(--th-accent)'; el.style.background='var(--th-fond)'; }
  if(check) check.style.display = 'block';
  selectedRappelId = id;
  const cw = document.getElementById('rappel-custom-wrap');
  if(cw) cw.style.display = (id==='libre') ? 'block' : 'none';
}

function showNotifEleve(message, type){
  type = type || 'info';
  let notif = document.getElementById('laboro-notif');
  if(!notif){
    notif = document.createElement('div');
    notif.id = 'laboro-notif';
    document.body.appendChild(notif);
  }
  const icons = {info:'📋', success:'✅', warning:'⚠️', rappel:'🔔'};
  const bgs = {info:'var(--th-nuit)', success:'var(--th-nuit)', warning:'#7B3F00', rappel:'var(--th-fonce)'};
  const borders = {info:'var(--th-principal)', success:'var(--th-vif2)', warning:'#D97706', rappel:'var(--th-second)'};
  const ic = icons[type]||'📋';
  const bg = bgs[type]||'var(--th-fonce)';
  const bd = borders[type]||'var(--th-second)';
  const closeBtn = document.createElement('button');
  closeBtn.textContent = '✕';
  closeBtn.style.cssText = 'background:none;border:none;color:rgba(255,255,255,.5);font-size:18px;cursor:pointer;flex-shrink:0;padding:0;margin-left:8px';
  closeBtn.onclick = function(){ notif.style.display='none'; };
  notif.innerHTML = '';
  const wrap = document.createElement('div');
  wrap.style.cssText = 'display:flex;align-items:flex-start;gap:12px';
  wrap.innerHTML = '<div style="font-size:22px;flex-shrink:0">'+ic+'</div>'
    +'<div><div style="font-size:11px;font-weight:700;color:rgba(255,255,255,.6);margin-bottom:4px">MESSAGE LABORO</div>'
    +'<div style="font-size:13px;color:#fff;line-height:1.5">'+message+'</div></div>';
  wrap.appendChild(closeBtn);
  notif.appendChild(wrap);
  notif.style.cssText = 'position:fixed;bottom:24px;right:24px;max-width:380px;background:'+bg+';border:1px solid '+bd+';border-radius:14px;padding:16px 18px;z-index:9998;box-shadow:0 8px 32px rgba(0,0,0,.3);display:block';
  setTimeout(function(){ if(notif) notif.style.display='none'; }, 8000);
}

const RAPPELS_TYPES = [
  {id:'tenue', label:'Tenue vestimentaire', icon:'👔',
   msg:'Rappel professionnel : la tenue vestimentaire chez '+getNomCourt()+' doit être soignée et adaptée au poste. Merci de vous y conformer.'},
  {id:'telephone', label:'Téléphone portable', icon:'📱',
   msg:'Votre responsable vous demande de ranger votre téléphone personnel. Pendant les heures de travail, seuls les outils de travail de l\'entreprise sont autorisés.'},
  {id:'materiel', label:'Matériel de travail', icon:'🖊️',
   msg:'Un collaborateur '+getNomCourt()+' arrive toujours équipé : stylo, carnet, matériel nécessaire. Pensez-y pour votre prochaine session.'},
  {id:'posture', label:'Posture et attitude', icon:'💺',
   msg:"Rappel : la posture physique fait partie de l'image professionnelle chez "+getNomCourt()+". Tenez-vous droit et restez concentré(e)."},
  {id:'concentration', label:'Concentration', icon:'🎯',
   msg:'Votre responsable note un manque de concentration. Chez '+getNomCourt()+', chaque mission compte. Reprenez votre travail avec sérieux.'},
  {id:'ponctualite', label:'Ponctualité', icon:'⏰',
   msg:"La ponctualité est une valeur fondamentale chez "+getNomCourt()+". Merci d'être à l'heure et de respecter les délais."},
  {id:'respect', label:"Respect et esprit d'équipe", icon:'🤝',
   msg:"Rappel : le respect mutuel est au cœur des valeurs "+getNomCourt()+". Adoptez un comportement professionnel en toutes circonstances."},
  {id:'libre', label:'Message personnalisé…', icon:'✏️', msg:''}
];

let selectedRappelId = null;
