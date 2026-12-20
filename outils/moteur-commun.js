// ================================================
//   LABORO — fonctions partagées des outils du moteur commun (lot 5, 20/12/2026)
// ================================================
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const RACINE = path.resolve(__dirname, "..");
const SOURCE = path.join(RACINE, "site");           // la version de référence du moteur

// Fichiers du moteur, chemins relatifs à la racine d'un site (ex. « js/missions.js », « moteur.css »)
function fichiersMoteur(dossier) {
  const r = [];
  (function parcourir(d, rel) {
    for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const p = path.join(d, e.name), q = rel ? rel + "/" + e.name : e.name;
      if (e.isDirectory()) parcourir(p, q); else r.push(q);
    }
  })(dossier, "");
  return r;
}
function empreinte(fichier) { return crypto.createHash("sha256").update(fs.readFileSync(fichier)).digest("hex").slice(0, 16); }
function lireVersion() { return fs.readFileSync(path.join(RACINE, "VERSION"), "utf8").trim(); }
// Empreintes de la version de référence
function empreintesSource() { const e = {}; for (const f of fichiersMoteur(SOURCE)) e[f] = empreinte(path.join(SOURCE, f)); return e; }
// Comparaison d'un site avec la référence
function comparer(site) {
  const ref = empreintesSource();
  const differents = [], absents = [], enTrop = [];
  for (const f of Object.keys(ref)) {
    const p = path.join(site, f);
    if (!fs.existsSync(p)) absents.push(f);
    else if (empreinte(p) !== ref[f]) differents.push(f);
  }
  // fichiers du dossier js/ du site qui ne sont pas dans le moteur
  if (fs.existsSync(path.join(site, "js"))) for (const f of fichiersMoteur(path.join(site, "js")).map((x) => "js/" + x)) if (!ref[f]) enTrop.push(f);
  return { ref, differents, absents, enTrop, conforme: !differents.length && !absents.length && !enTrop.length };
}
// Version (?v=) d'un fichier du moteur dans index.html
function versionsIndex(html) {
  const v = {};
  for (const m of html.matchAll(/(?:src|href)="((?:js\/[^"?]+\.js)|(?:[a-z-]+\.css))\?v=([^"]+)"/g)) v[m[1]] = m[2];
  return v;
}
module.exports = { RACINE, SOURCE, fichiersMoteur, empreinte, lireVersion, empreintesSource, comparer, versionsIndex };
