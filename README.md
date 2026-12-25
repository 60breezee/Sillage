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

- **Flèches** ou **A / D** : virer
- **Espace** : boost (jauge d’énergie)
- **Q** : bouclier
- **E** : onde EMP
- **F** : dash
- **Échap** ou **P** : pause

Sur mobile, le virage se fait en touchant la moitié gauche ou droite de l’écran, et les compétences restent en bas à droite.

## Scripts

- `npm test` : tests unitaires de la simulation
- `npx tsc --noEmit` : vérification TypeScript
- `npm run build` : build de production

## Documentation

Le détail de la vision, de l’architecture et de la feuille de route se trouve dans [`docs/CAHIER_DES_CHARGES.md`](docs/CAHIER_DES_CHARGES.md).
