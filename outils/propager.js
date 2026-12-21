#!/usr/bin/env node
// ================================================
//   LABORO — Propager le moteur commun dans un site (lot 5, 20/12/2026)
//
//   node outils/propager.js --site <dossier du site>              → SIMULATION (rien n'est écrit)
//   node outils/propager.js --site <dossier du site> --appliquer  → copie + versions ?v= dans index.html
//
//   Copie dans le site les fichiers du moteur (site/ de ce dépôt) qui diffèrent ou manquent,
//   met leur version ?v= dans index.html à la version du moteur (fichier VERSION), puis vérifie
//   que le site est identique au moteur (empreintes). Ne touche à rien d'autre (data/, style.css, img/…).
//   Un fichier js/ du site absent du moteur bloque la propagation (à retirer ou à ajouter au moteur).
//   Un fichier nouveau du moteur (js/*.js, *.css) doit avoir sa balise dans index.html : sinon, refus.
//   Les fichiers de js/lib/ (bibliothèques chargées à la demande) n'en ont pas besoin.
// ================================================
"use strict";
const fs = require("fs");
const path = require("path");
const { SOURCE, comparer, lireVersion, versionsIndex } = require("./moteur-commun");

const a = process.argv.slice(2);
const site = a.includes("--site") ? path.resolve(a[a.indexOf("--site") + 1]) : null;
const appliquer = a.includes("--appliquer");
if (!site || !fs.existsSync(path.join(site, "index.html"))) { console.error("❌ usage : --site <dossier d'un site LABORO (avec index.html)> [--appliquer]"); process.exit(1); }

const version = lireVersion(), v = version.replace(/-/g, "");
const c = comparer(site);
console.log("=== Moteur " + version + " → " + site + (appliquer ? "  (APPLICATION)" : "  (SIMULATION : rien ne sera écrit)"));
console.log("  fichiers du moteur : " + Object.keys(c.ref).length);
console.log("  différents : " + (c.differents.join(", ") || "aucun"));
console.log("  absents du site : " + (c.absents.join(", ") || "aucun"));
console.log("  dans le site mais pas dans le moteur : " + (c.enTrop.join(", ") || "aucun"));
if (c.enTrop.length) { console.error("❌ des fichiers js/ du site ne sont pas dans le moteur : propagation refusée (les ajouter au moteur, ou les retirer du site)."); process.exit(2); }
let html = fs.readFileSync(path.join(site, "index.html"), "utf8");
const versions = versionsIndex(html);
// js/lib/ : bibliothèques chargées à la demande par le moteur (pas de balise dans index.html)
const sansBalise = c.absents.filter((f) => /^(js\/[^/]+\.js|[^/]+\.css)$/.test(f) && !versions[f]);
if (sansBalise.length) { console.error("❌ nouveaux fichiers sans balise dans index.html : " + sansBalise.join(", ") + " — ajouter d'abord leur <script>/<link> à index.html."); process.exit(2); }
if (c.conforme) { console.log("✅ déjà identique au moteur " + version + " : rien à faire."); process.exit(0); }
const aCopier = c.differents.concat(c.absents);
if (!appliquer) { console.log("\nSimulation terminée : " + aCopier.length + " fichier(s) à copier, version ?v=" + v + ". Pour écrire : relancer avec --appliquer."); process.exit(0); }

for (const f of aCopier) {
  fs.mkdirSync(path.dirname(path.join(site, f)), { recursive: true });
  fs.copyFileSync(path.join(SOURCE, f), path.join(site, f));
  const re = new RegExp('((?:src|href)="' + f.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&") + '\\?v=)[^"]+"', "g");
  html = html.replace(re, "$1" + v + '"');
}
fs.writeFileSync(path.join(site, "index.html"), html);
const apres = comparer(site);
if (!apres.conforme) { console.error("❌ après copie, le site diffère encore du moteur : " + apres.differents.concat(apres.absents).join(", ")); process.exit(3); }
console.log("✅ " + aCopier.length + " fichier(s) copié(s), versions ?v=" + v + " dans index.html ; le site est identique au moteur " + version + ".");
