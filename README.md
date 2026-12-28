# GZW Companion (Electron — Linux & Windows)

Application de bureau pour **Gray Zone Warfare**, avec **Spotlight flottant** en jeu :

- **Wiki** : consulte directement le wiki intégré (fiches Markdown et images), avec zoom au clic, liens cliquables et quêtes liées.
- **Repère (Hideout)** : les 15 établis, les 50 matériaux traduits en français, le calcul en direct des capacités (Chaleur, Extraction, Sécurité, Calcul, Énergie en `kW`…), le blocage du passage automatique si une capacité manque, et la progression **PvE / PvP** séparée (`hideout.json`).
- **To-Do PvE / PvP** : regroupement automatique des items identiques.
- **GZW TacMap intégré** : onglet navigateur persistant sur `https://gzwtacmap.com` (tes marqueurs et ta faction restent sauvegardés et la carte ne se recharge pas quand tu changes d'onglet).
- **Spotlight flottant (`Alt + Espace` ou `Ctrl + K`)** : recherche rapide de quêtes, items et établis + **calculatrice intégrée** (`45000 + 35000`, `12 * 3`, etc.).

## Installation et lancement

Prérequis : **Node.js 20+**

```bash
cd gzw-companion
npm install
npm run dev
```

Au premier lancement, clique sur **Wiki** (en haut à droite) pour sélectionner ton dossier racine contenant tes fichiers Markdown, `todo.json` et `hideout.json`.

## Raccourci Spotlight sur Linux Wayland

Si `Alt + Espace` est intercepté par ton environnement Wayland (KDE, GNOME, Hyprland), crée un raccourci système personnalisé qui exécute :

```bash
/chemin/vers/GZW-Companion.AppImage --toggle-spotlight
```
