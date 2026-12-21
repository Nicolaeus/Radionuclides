RADIONUCLIDES — prototype PWA

Fichiers :
- index.html : structure de l'application
- styles.css : interface responsive
- app.js : navigation et interactions
- manifest.webmanifest : configuration installable
- sw.js : cache hors ligne
- icons/icon.svg : icône vectorielle

TEST SUR ORDINATEUR
1. Ouvrir un terminal dans le dossier radionuclides-pwa.
2. Lancer : python -m http.server 8000
3. Ouvrir http://localhost:8000 dans le navigateur.

INSTALLATION SUR SMARTPHONE
La PWA doit être servie en HTTPS (ou depuis localhost pour les tests). Déployer le contenu du dossier sur un hébergement HTTPS, ouvrir l'adresse dans Safari/Chrome puis utiliser « Ajouter à l'écran d'accueil » / « Installer l'application ».

IMPORTANT
Prototype initial. La fiche Lu-177 reprend les informations du document source fourni. Les autres radionucléides ne sont pas encore intégrés. Le spectre affiché est une visualisation schématique des énergies documentées, et non une acquisition expérimentale ou une simulation dosimétrique. Les informations de radioprotection doivent être validées avant tout usage opérationnel.
