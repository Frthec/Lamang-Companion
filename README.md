# Lamang Companion (Electron — Linux & Windows)

Application de bureau pour **Gray Zone Warfare**, avec **Spotlight flottant** en jeu.

## Fonctionnalités

- **Wiki intégré** : plus de 3 000 fiches locales en français (quêtes, armes, munitions, accessoires, équipements, clés, matériaux, lieux, marchands, factions & boss…), avec liste virtualisée fluide, recherche multi-mots insensible aux accents (FR/EN), filtres par catégorie, zoom d'images au clic, liens internes cliquables, historique de navigation et ajout rapide à la To-Do.
- **Repère (Hideout)** : les 15 établis, les 50 matériaux traduits en français, le calcul en direct des capacités (Chaleur, Extraction, Sécurité, Calcul, Énergie en `kW`…), le blocage du passage automatique si une capacité manque, l'envoi des matériaux manquants à la To-Do et la progression sauvegardée par personnage.
- **Production & Démontage** :
  - **37 recettes et démontages** répartis en 4 catégories (*Laboratoire — Production*, *Laboratoire — Stims*, *Atelier — Fabrication*, *Atelier — Démontage*).
  - Calcul économique automatique (valeur de vente en USD, profit net et profit/heure), tri par catégorie ou prix de vente décroissant, vérification en direct des capacités du Repère requises, liens vers le Wiki et ajout des matériaux en un clic à la To-Do.
  - **Arbres de quêtes interactifs** (*Laboratoire* — 18 quêtes, *Atelier électronique* — 8 quêtes) : graphe visuel navigable à la souris (glisser-déposer), suivi de complétion par personnage, prérequis de capacités et accès direct aux recettes débloquées.
  - **Emplacements sur TacMap isolé** : fenêtre dédiée centrée sur les zones de spawn de l'objet à démonter sur `gzwtacmap.com`, dans une session éphémère isolée qui préserve tes filtres de l'onglet TacMap principal (pré-filtrage automatique sur *Disassembly Item*, *Key-locked Doors* et *Code-locked Doors*).
- **To-Do multi-personnages** : regroupement automatique des matériaux identiques, synchronisée avec le Repère, le Wiki et la Production.
- **GZW TacMap intégré** : onglet navigateur persistant sur `https://gzwtacmap.com` (tes marqueurs, filtres et ta faction restent sauvegardés et la carte ne se recharge pas quand tu changes d'onglet).
- **Spotlight flottant (`Alt + Espace` global ou `Ctrl + K` dans l'app)** : recherche instantanée de fiches Wiki, d'établis du Repère et de recettes/démontages de Production (y compris par matériau, quête ou zone de spawn), choix de l'écran d'affichage + **calculatrice intégrée** (`45000 + 35000`, `12 * 3`, etc.).
- **Multi-personnages, raccourcis & mises à jour** : jusqu'à **4 profils** indépendants (nom, mode **PvE / PvP**, faction **LRI / Mithras / Crimson**, bascule rapide `Ctrl + M`), raccourcis clavier entièrement personnalisables (`Ctrl + ,`) et mises à jour automatiques depuis [GitHub Releases](https://github.com/Frthec/gzw-companion-fr/releases) (auto-installation sur Linux AppImage & Windows NSIS, ou version Windows Portable).

## Téléchargement

Télécharge directement la dernière version (Linux `AppImage`, Windows `Setup` ou `Portable`) depuis les [Releases GitHub](https://github.com/Frthec/gzw-companion-fr/releases).

## Raccourci Spotlight sur Linux Wayland

Si `Alt + Espace` est intercepté par ton environnement Wayland (KDE, GNOME, Hyprland), crée un raccourci système personnalisé qui exécute :

```bash
/chemin/vers/Lamang-Companion.AppImage --toggle-spotlight
```

## Licence & mentions

Le code source de **Lamang Companion** est distribué sous licence **GNU GPL v3.0** — voir le fichier [LICENSE](LICENSE) pour plus de détails.

**Lamang Companion** est un projet communautaire non officiel, non affilié ni approuvé par **MADFINGER Games**. Les marques, noms, données et images issus de **Gray Zone Warfare** restent la propriété exclusive de MADFINGER Games et ne sont pas couverts par la licence GPL-3.0. Les outils tiers consultés ou référencés (`gzwtacmap.com`, `gzwitems.com`) appartiennent à leurs auteurs respectifs.
