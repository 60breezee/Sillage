# Cahier des charges — Sillage

## 1. Vision et identité

**Sillage** est un jeu d’arène 3D original. Le joueur pilote une moto de lumière en vue troisième personne dans un match 3 contre 3. L’identité visuelle est une **place hivernale au crépuscule** : glace claire, lignes de patinoire, ciel lavande et pêche, maisons pastel aux toits enneigés autour de l’aire de jeu.

Les équipes se distinguent par la couleur de leur sillage :

- **Bleu** `#1DA1FF`
- **Rouge** `#FF3B5C`

Le nom, l’interface, les modèles et les sons sont propres à Sillage. Aucun asset ni nom d’un autre jeu n’est repris.

L’ambiance recherchée est lumineuse, lisible et élégante : peu d’encombrement au centre de l’arène, silhouettes nettes, traînées verticales lumineuses, HUD aéré.

## 2. Architecture découplée

La simulation vit dans `src/game/` en TypeScript pur :

- aucun import Three.js, React ou DOM ;
- pas fixe de `1/60 s` avec accumulateur et `dt` borné ;
- état sérialisable (motos, traînées, scores, bonus, minuteur) ;
- générateur pseudo-aléatoire à graine, pour le déterminisme.

Le rendu (`src/render/`), l’interface (`src/ui/`), les entrées (`src/input/`) et l’audio (`src/audio/`) consomment cet état. Cette séparation prépare la phase 2 : la même simulation pourra tourner côté serveur **Colyseus 0.18**.

Boucle locale actuelle :

1. lecture des entrées clavier / tactile ;
2. avance de l’accumulateur ;
3. un ou plusieurs `stepMatch` ;
4. interpolation visuelle et mise à jour du HUD.

## 3. Mécaniques — phase 1

### 3.1 Match

- Mode solo : le joueur et deux bots **Bleu** contre trois bots **Rouge**.
- Difficultés : **Détente**, **Normal**, **Féroce**.
- Victoire : **PREMIER À 30**, ou meilleur score à la fin du chrono **3:30**.
- En cas d’égalité à `0:00`, le match est déclaré nul.

### 3.2 Pilotage

- La moto avance en permanence.
- Les virages sont nerveux (taux de lacet élevé).
- Vue troisième personne, caméra ressort, inclinaison en virage, coup de champ de vision au boost.

### 3.3 Traînées

- Chaque moto pose un mur-sillage derrière elle.
- Tampon circulaire par moto, expiration après environ 5 secondes.
- Collision 2D segment / cercle, rapide et déterministe.
- **Fenêtre de grâce** sur sa propre traînée récente, afin qu’un virage serré ne provoque pas d’auto-élimination.
- Murs d’arène solides ; deux bornes de glace latérales, sans fermer les lignes de vue.

### 3.4 Élimination et réapparition

- Un choc contre un mur, une borne ou une traînée adverse élimine la moto.
- Toast **TAKEDOWN !**, gerbe d’étincelles, hitstop et tremblement de caméra.
- L’équipe adverse marque 1 point.
- Réapparition après 2 secondes, avec clignotement d’invulnérabilité.

### 3.5 Bonus

Apparition périodique sur la glace :

- **Éclair doré** : recharge d’énergie et brève pointe de vitesse ;
- **Anneau cyan** : charge de bouclier / d’énergie.

### 3.6 Compétences

| Touche | Nom | Effet |
| --- | --- | --- |
| Espace | Boost | Turbo tant que la jauge verte d’énergie le permet |
| Q | Bouclier | Absorbe un impact de traînée adverse, halo visible |
| E | Onde EMP | Efface les segments ennemis proches et repousse légèrement |
| F | Dash | Accélération franche et sillage renforcé |

Chaque compétence a un délai de recharge visible dans le HUD.

### 3.7 Bots

Les bots sondent plusieurs rayons devant et sur les côtés (murs, bornes, traînées), se dirigent vers les bonus proches et ajustent leur agressivité selon la difficulté.

## 4. Architecture réseau — phase 2

La phase 2 introduira un multijoueur autoritaire avec **Colyseus 0.18**.

- Salons 3 contre 3.
- Le serveur fait foi : positions, collisions, scores, bonus, compétences.
- Le client prédit le pilotage local, puis se réconcilie avec l’état serveur.
- Les adversaires sont interpolés pour lisser la latence.
- Compensation de latence sur les tirs de collision / compétences, dans une fenêtre bornée.
- La simulation `src/game/` reste la source de vérité partagée.

Hébergement envisagé :

- **Auto-hébergé** : processus Node Colyseus derrière un reverse-proxy TLS, maîtrise complète, coût fixe.
- **Managé** : offre Colyseus Cloud ou équivalent, moins d’exploitation, dépendance fournisseur.

Le choix se fera selon la charge visée et le besoin d’exploitation.

## 5. Ergonomie PC et mobile

### PC

- Clavier : flèches ou A/D, Espace, Q, E, F, pause.
- HUD compact : `BLEU | chrono | ROUGE`, `PREMIER À 30`, jauge d’énergie, icônes de compétences.

### Mobile

Cibles : iPhone 11 (`414×896`) et viewport `390×844`.

- Boutons de direction à gauche, compétences et boost à droite.
- Marges `safe-area-inset` pour l’encoche et la barre d’accueil.
- Aucun chevauchement avec le tableau de score, aucun débordement hors viewport.

## 6. Budget performance et feuille de route

### Budget

Machines cibles : **MacBook Intel 2015** (GPU intégré, macOS Monterey 12) et **iPhone 11**.

- triangles réellement rendus sous 60k–80k ;
- peu d’appels de dessin (`InstancedMesh` pour les maisons, tampons préalloués pour les traînées) ;
- DPR plafonné à 1,5 ;
- pas de post-traitement lourd ni de bloom ;
- shaders Fresnel / émissifs et géométrie additive légère ;
- aucun CDN à l’exécution : polices locales, pas de textures distantes.

### Feuille de route

1. **Phase 1 — MVP solo** : prototype jouable 3 contre 3 contre bots, HUD, audio synthétisé, mobile.
2. **Phase 2 — Multijoueur Colyseus 0.18** : salons, serveur autoritaire, prédiction et réconciliation.
3. **Phase 3 — Polish** : modèles Blender, sons plus riches, arènes multiples.
4. **Phase 4 — Empaquetage** : Tauri 2 si une distribution bureau est souhaitée.
