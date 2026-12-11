# Remarque joueur n°16 : Mineshaft Drill et graphe du Purple Gold (2026-11-16)

Remarque (red_draggy) : « par défaut MSD plutôt que Quarry, ex. Purple Gold » ; le graphe calculé
n'est pas optimal (400 Trommels, Deep Earth Fragment → 10 Karat Gold ; il manquait des machines ou
de la place) ; suggestion : importer le graphe de `!ratios` (Industrialist Calculator).

## Ce qui est fait

- Le **Mineshaft Drill** est une machine du calcul (avant : simple bâtiment, aucune recette). Une
  recette par profondeur = le cycle d'une tête (extraction, aller-retour du puits, changement de
  tête). Données : `data/mineshaft.json` (wiki Miraheze) ; calcul : `src/engine/mineshaft.ts` ;
  doutes : `data/a-verifier.md` MSD-01 à MSD-07 ; écarts avec Industrialist Calculator :
  `COMPARAISON-POLLYWRATH.md` § 6.
- Réglage **par plan**, enregistré avec lui : profondeur (auto = la meilleure pour chaque objet, ou
  une des 41 profondeurs), tête (Copper, Iron, Steel, Tungsten Carbide), acide (aucun, Water,
  Acetic, Sulfuric, Hydrochloric), Machine Oil. Défaut : auto, Steel, Hydrochloric, sans huile
  (choix du site, pas une valeur du jeu). Il se règle dans la barre du bloc du schéma ; une
  pastille « Ton plan » le rappelle et le remet par défaut.

## Pourquoi le résultat d'avant n'était pas optimal

Mesures (tout débloqué, `solve`, Purple Gold Ingot) :

| Débit | Critère | Sans Mineshaft Drill | Avec |
| --- | --- | --- | --- |
| 60/min | moins de machines | 180 machines, 25 460 cases | 108 machines, 19 025 cases |
| 60/min | moins de place (défaut) | 205 machines, 22 392 cases | 132 machines, 12 923 cases |
| 300/min | moins de machines | 794 machines, 113 256 cases | 443 machines, 68 217 cases |
| 300/min | moins de place (défaut) | 997 machines, 98 824 cases | 561 machines, 47 647 cases |
| 300/min | moins d'étapes | 2 269 machines dont 438 Trommels | identique |

1. **Aucun producteur de Deep Earth Fragment.** Sans recette du Mineshaft Drill, le solveur ne
   pouvait pas prendre la voie Deep Earth Fragment → 24 Karat Gold (Ore Enrichment Facility) ou
   → 18 Karat Gold (Trommel + Hydrochloric Acid) : il partait du sol (Quarry → Trommel → Rich Soil
   → or bas de gamme). C'est corrigé : 6 Mineshaft Drills à 8 000 m suffisent pour 300/min.
2. **La voie 10 Karat Gold coûte 10 fois plus d'or.** L'Industrial Electric Furnace donne 0,1
   Liquid Gold par 10 Karat Gold, contre 1 par 24 Karat Gold. À 60/min, la voie Trommel → 10 Karat
   Gold demande 80 Trommels et 100 fours (test `mineshaft.test.ts`) ; à 300/min, 400 Trommels et
   500 fours : c'est le graphe du joueur. Le solveur ne la choisit jamais avec « machines » ou
   « place » ; elle ne vient que d'une recette forcée.
3. **« Moins d'étapes » donne des plans démesurés.** Ce critère compte les étapes, pas les
   machines : il prend 8 Karat Gold (0,08 Liquid Gold par unité) et fait 438 Trommels à 300/min.
   Le Mineshaft Drill n'y change rien (une voie Deep Earth Fragment a autant d'étapes).
4. **Sous contrainte de machines ou de place : l'arrondi des petites étapes.** Le simplexe compte
   des machines fractionnaires. Avec la profondeur auto, il ajoute un Mineshaft Drill à 4 000 m
   pour 0,03 machine de Table Salt, un à 6 000 m pour 0,05 de Coal, un à 5 200 m pour 0,02 de Raw
   Iron : chacun arrondi à 1 machine de 14 × 14 cases et 1,1 M$. Le plan affiché paie donc 3
   machines entières pour 0,1 machine de travail.

## Correctifs proposés (à décider : préférences de jeu)

- **A. Arrondi dans l'optimisation** : après le simplexe, retirer une à une les étapes dont la part
  arrondie coûte plus qu'elle ne sert (ex. < 0,1 machine d'une machine chère) et recalculer sans
  elles ; garder si le total entier baisse. Coût : quelques calculs de plus par plan.
- **B. Profondeur unique** : option « un seul puits » qui essaie chaque profondeur (41 calculs) et
  garde la meilleure pour tout le plan, au lieu d'une profondeur par objet.
- **C. « Moins d'étapes »** : le garder seulement comme critère de départage, ou avertir quand le
  plan compte beaucoup plus de machines que le meilleur plan « machines ».
- **D. Mineshaft Drill par défaut plutôt que Quarry** : c'est déjà le cas dès qu'il est débloqué et
  meilleur pour le critère. Il demande la recherche Mineshaft Drill (175 000 RP), 1,1 M$ et du
  courant HV ; le préférer même quand il n'est pas meilleur serait une préférence de jeu.
- **E. Tête et acide** : Tungsten Carbide s'use 4 fois moins que Steel (Lathe : 1 275 Tungsten
  Carbide Plate contre 3 500 Steel Ingot). Le défaut reste Steel + Hydrochloric (recommandé par le
  wiki) tant que le joueur n'en décide pas autrement.

## Lot à part (non fait)

Importer le graphe de `!ratios` (Industrialist Calculator) : noté seulement.

## Retour d'un joueur, 2026-12-11 : « it really likes mineshaft drills »

120 Gasoline/s ou 120 Fracking Oil/s, place d'abord : le plan prenait des Mineshaft Drills pour le sable alors
que des Quarries faisaient mieux, et mettait parfois un second puits à une autre profondeur.

**Cause.** Le simplexe compte des machines fractionnaires : la voie Mineshaft Drill y est la moins chère
(Fracking Oil : 6 575 cases contre 6 965). Mais elle traîne une petite chaîne (têtes de forage, Steel, Iron,
acide, un puits à 900 m pour 0,07 machine) qui, arrondie en machines entières, la rend pire : 10 141 cases
contre 9 326. L'élagage d'après le simplexe ne retirait que des recettes à moins d'une machine, une à une : il
ne pouvait pas retirer toute la voie. Et la profondeur « auto » offrait plusieurs profondeurs à la fois : le
mélange s'arrondit plus mal qu'une profondeur unique.

**Correctif (`src/engine/optimize.ts`, étape 5).** Pour les critères comptés en machines entières (place,
machines, prix, pollution), après l'élagage : essayer le plan sans chacune des 4 machines et des 4 recettes qui
perdent le plus à l'arrondi, et avec chaque profondeur du Mineshaft Drill seule ; garder le meilleur total entier
(et seulement un plan qui tient toutes les contraintes). Pas pour les recettes imposées (machines fixées, graphe).
Offrir les 41 profondeurs au simplexe a été essayé et écarté : il s'éparpille (Deep Earth Fragment 3 000/min :
7 866 cases au lieu de 5 712).

| 7 200/min, place d'abord | Avant | Après | Sans Mineshaft Drill |
| --- | --- | --- | --- |
| Fracking Oil | 10 141 cases, 106 machines | 7 726 cases, 67 machines (Quarry) | 7 726 |
| Gasoline | 42 443 cases (puits à 300, 900 et 4 000 m) | 41 079 cases (tous à 900 m) | 41 726 |

Sur 81 plans comparés (9 objets × place / machines / prix × 3 débits), aucun ne recule, 28 gagnent ; calcul
environ 25 % plus long. Pour Gasoline, les puits restent meilleurs que la Quarry une fois la chaîne arrondie.
