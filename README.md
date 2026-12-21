# Radionuclides — PWA de radioprotection

Application web progressive (PWA) statique, conçue pour GitHub Pages.

## Contenu

- Bibliothèque de fiches radionucléides, avec les données séparées dans `data/nuclides.json`.
- Première fiche complète : Lutétium-177 (Lu-177), issue du document source `Fiches pratique Lu177 V25092026.pdf` fourni par l'utilisateur.
- Spectres expérimentaux reproduits en images dans `assets/spectra/` (CsI, 200 s et 300 s).
- Outils : visualisation spectrale, calcul de décroissance physique, détection et mesures, radioprotection, gestion des déchets.
- Manifeste PWA et service worker avec pré-cache de la base JSON et des deux spectres pour consultation hors ligne après le premier chargement.

## Données Lu-177

La base conserve les informations et les valeurs telles qu'elles figurent dans la fiche source, y compris les deux valeurs publiées pour la raie de 208 keV : 11 % dans l'en-tête et 10 % dans le tableau des émissions. Elles ne sont pas harmonisées silencieusement.

Les spectres sont conservés comme images expérimentales ; les données numériques brutes n'étant pas présentes dans le PDF, aucune série de comptages n'est inventée ou présentée comme une mesure. La courbe interactive du panneau de démonstration reste schématique.

## Lancer en local

Depuis le dossier du projet :

```bash
python -m http.server 8000
```

Puis ouvrir `http://localhost:8000`.

## Publier sur GitHub Pages

1. Décompresser l'archive et déposer le contenu de `radionuclides-pwa/` à la racine du dépôt (ou conserver ce dossier et configurer Pages sur celui-ci).
2. Dans **Settings → Pages**, choisir **Deploy from a branch**, branche `main`, dossier `/ (root)`.
3. Ouvrir l'URL GitHub Pages en HTTPS.

Les chemins des ressources sont relatifs pour supporter un déploiement sous `https://<utilisateur>.github.io/<depot>/`.

## Ajouter un radionucléide

Ajouter un objet dans le tableau `nuclides` de `data/nuclides.json`, en respectant le schéma de la fiche Lu-177. Ajouter les images de spectres documentaires dans `assets/spectra/`, puis référencer leurs chemins relatifs dans la fiche.

## Limites d'usage

Cette version est un prototype documentaire et pédagogique. Les indications opérationnelles, seuils et critères d'élimination affichés sont ceux du document source fourni et ne remplacent ni les procédures locales ni la vérification des exigences réglementaires applicables. Toute nouvelle fiche doit être renseignée à partir d'une source identifiée et validée.
