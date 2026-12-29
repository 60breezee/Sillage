# Sillage

**Sillage** est une arène 3D originale de motos de lumière. Deux équipes, Bleu et Rouge, s’affrontent en 3 contre 3 sur une place de glace au crépuscule, cernée de maisons pastel aux toits enneigés.

Ce dépôt contient le cahier des charges et le prototype jouable de la phase 1 (solo contre bots).

## Lancer le prototype

```bash
npm install
npm run dev
```

Puis ouvrir l’adresse locale affichée par Vite.

## Contrôles

- **Flèches** ou **A / D** : virer. La gauche fait tourner vers la gauche de l’écran.
- **Course** : flèche haut ou Z / W pour accélérer, bas ou S pour freiner, **Espace** pour le boost.
- **Match** : **Espace** boost, **Q** bouclier, **E** onde, **F** dash.
- **Échap** ou **P** : pause.

Sur mobile, la moitié gauche de l’écran vire à gauche et la moitié droite vire à droite. Les boutons d’action restent en bas à droite.

Le menu hamburger regroupe le mode, le circuit, la moto, la qualité, le son, les commandes et la pause.

## Durées

- Course : Circuit Solaire 3 tours, Col des Crêtes 2 tours, Canyon du Levant 4 tours.
- Espace : nitro. Un second appui dans la fenêtre rouge déclenche le Perfect Nitro.
- Maj ou Q, ou frein + virage : drift. Le drift, les sauts, les frôlements et l’aspiration rechargent le nitro.
- Match 3v3 : 3:00.
- Jeu libre : 4:00.

## Scripts

- `npm test` : tests unitaires de la simulation
- `npx tsc --noEmit` : vérification TypeScript
- `npm run build` : build de production

## Documentation

Le détail de la vision, de l’architecture et de la feuille de route se trouve dans [`docs/CAHIER_DES_CHARGES.md`](docs/CAHIER_DES_CHARGES.md).
