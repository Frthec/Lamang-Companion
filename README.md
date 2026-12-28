# GZW Companion (Electron — Linux & Windows)

Application de bureau pour **Gray Zone Warfare** conçue pour ton **deuxième écran**, avec **Spotlight flottant** en jeu :

- **Wiki local** : lit directement tes fiches Markdown et tes images (`../images/...`), avec zoom au clic et pages liées cliquables.
- **Repère (Hideout)** : les 15 établis, les 50 matériaux traduits en français, le calcul en direct des capacités (Chaleur, Extraction, Sécurité, Calcul, Énergie en `kW`…), le blocage du passage automatique si une capacité manque, et la progression **PvE / PvP** séparée (`hideout.json`).
- **To-Do PvE / PvP** : regroupement automatique des items identiques (`todo.json` 100 % compatible avec ton fichier existant).
- **GZW TacMap intégré** : onglet navigateur persistant sur `https://gzwtacmap.com` (tes marqueurs et ta faction restent sauvegardés et la carte ne se recharge pas quand tu changes d'onglet).
- **Spotlight flottant (`Alt + Espace` ou `Ctrl + K`)** : recherche rapide de quêtes, items et établis + **calculatrice intégrée** (`45000 + 35000`, `12 * 3`, etc.) qui ouvre la fiche directement sur le 2e écran.

## Installation et lancement

Prérequis : **Node.js 20+**

```bash
cd gzw-companion
npm install
npm run dev
```

Au premier lancement, clique sur **Wiki** (en haut à droite) pour sélectionner ton dossier racine contenant tes fichiers Markdown, `todo.json` et `hideout.json`.

## Générer un exécutable autonome

- **Linux (AppImage)** : `npm run dist:linux`
- **Windows (installateur .exe)** : `npm run dist:win`

## Raccourci Spotlight sur Linux Wayland

Si `Alt + Espace` est intercepté par ton environnement Wayland (KDE, GNOME, Hyprland), crée un raccourci système personnalisé qui exécute :

```bash
/chemin/vers/GZW-Companion.AppImage --toggle-spotlight
```
