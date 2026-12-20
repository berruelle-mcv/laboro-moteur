#!/usr/bin/env node
// ================================================
//   LABORO — Vérifier que des sites ont exactement le moteur commun (lot 5, 20/12/2026)
//   node outils/verifier.js <site1> <site2> …
//   Pour chaque site : identique ou non à la version de référence (empreintes de chaque fichier).
//   Code de sortie 0 si tous sont identiques, 1 sinon.
// ================================================
"use strict";
const path = require("path");
const crypto = require("crypto");
const { comparer, lireVersion, empreintesSource } = require("./moteur-commun");
const sites = process.argv.slice(2);
if (!sites.length) { console.error("usage : node outils/verifier.js <site1> <site2> …"); process.exit(1); }
const ref = empreintesSource();
const globale = crypto.createHash("sha256").update(JSON.stringify(ref)).digest("hex").slice(0, 16);
console.log("Moteur de référence " + lireVersion() + " — " + Object.keys(ref).length + " fichiers — empreinte " + globale);
let tous = true;
for (const s of sites) {
  const c = comparer(path.resolve(s));
  if (c.conforme) console.log("  ✅ " + s + " : identique");
  else { tous = false; console.log("  ❌ " + s + " : différents " + (c.differents.join(", ") || "—") + " · absents " + (c.absents.join(", ") || "—") + " · en trop " + (c.enTrop.join(", ") || "—")); }
}
process.exit(tous ? 0 : 1);
