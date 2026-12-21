# laboro-moteur — le moteur commun des plateformes LABORO

Une seule version de référence du moteur du site (dossier `site/`), copiée dans chaque plateforme
(LABORO MCV `mcv-91`, LABORO Auto `laboro-auto`, LABORO 2nde…) par un outil qui vérifie ensuite
que toutes ont exactement la même (empreintes). Décision du 19/12/2026 (solution A, « propagation »,
avis de Grok partagé) : chaque plateforme reste autonome, et une plateforme pilote peut être mise à jour avant les autres.

- `site/` : `js/` (tous les fichiers du moteur), `moteur.css`, `moteur-animations.css`, `espace-prof.css`.
  **Rien de propre à un univers ici** : les données (`data/`), `index.html`, `style.css` et `img/` restent dans chaque site.
- `VERSION` : version du moteur (ex. `2026-12-20a`), reprise dans les `?v=` de `index.html` des fichiers copiés.
- Le serveur (`server.js`) n'est pas ici : il est dans le dépôt privé `laboro-serveur`.

## Règle de travail
1. Toute correction du moteur se fait **ici**, dans `site/`, puis on change `VERSION`.
2. On la propage d'abord à une plateforme (pilote), on teste, puis aux autres.
3. On vérifie que toutes les plateformes ont le même moteur.

## Outils
```
node outils/propager.js --site ../mcv-91               # simulation : liste ce qui changerait
node outils/propager.js --site ../mcv-91 --appliquer   # copie + versions ?v= dans index.html + vérification
node outils/verifier.js ../mcv-91 ../laboro-auto       # tous identiques au moteur de référence ?
```
`propager.js` ne touche qu'aux fichiers du moteur et aux `?v=` correspondants de `index.html`.
Il refuse si le site a dans `js/` un fichier qui n'est pas dans le moteur, ou si un nouveau fichier
du moteur n'a pas encore sa balise dans `index.html` (l'ordre de chargement est décidé à la main).

L'outil de création de plateforme (`laboro-serveur/outils/creer-site.js --moteur <ce dépôt>`) copie le moteur depuis ce dépôt.

## Historique
- 2026-12-21b : RGPD — « Observations » de l'enseignant sur un élève retirées (classe-serveur.js).
- 2026-12-21a : RGPD — plus aucun chargement depuis un site tiers : bibliothèque Excel (SheetJS 0.18.5, Apache-2.0) hébergée dans `site/js/lib/`, image de remplacement du catalogue dessinée en SVG.
- 2026-12-20b : listes de palier et d’option de la page limitées au diplôme (habillage.js).
- 2026-12-20a : version initiale = moteur identique de `mcv-91` (`8cd5bbe`) et `laboro-auto` (`2bdaaeb`), 44 fichiers.
