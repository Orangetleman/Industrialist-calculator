# Retours de Jolly (2026-12-13) — lots

Diagnostic : `DIAGNOSTIC.md`. Réponses de l'utilisateur du 2026-12-13 reportées ici.

## Décisions de l'utilisateur (2026-12-13)

- **Import = exactement le graphe d'Industrialist Calculator** : mêmes nœuds, mêmes réglages par nœud
  (Chemical Plant : vitesse et efficacité ; Mineshaft Drill : profondeur, tête, acide, huile ; Tree Farm :
  arbres, récolteurs, arroseurs, sorties, contrôleur), mêmes nombres de machines, mêmes liens. Aucun
  réglage ramené à celui du plan. Vérifier que le résultat n'est pas cassé (Tree Farm en particulier).
- Toutes leurs recettes spéciales qui ont un équivalent chez nous sont reliées, pas seulement les quatre citées.
- Valve bypass : oui. Ce que le wiki ne donne pas se relève en jeu, dans le lot 4.
- Bouton d'import : déplacé dans le panneau de droite « Ce plan », sous « Modifier ou partager » (maquette
  `maquette/import-graphe-panneau.html`).
- « T3 only » : mieux placer l'option et voir quelles options du même genre seraient utiles.
- Priorité « place » : la question de la vraie surface du plan de pose reste ouverte (voir lot 1).

## Lots

1. **Calcul : le HCl et l'arrondi.** Essayer le plan sans chaque recette utilisée et garder le meilleur total
   en machines entières. Cas de test réalistes : Coal 352/s (électrolyse attendue), Gearbox, Crankshaft.
2. **Import exact.** Réglages par nœud dans le graphe, recettes spéciales reliées, liens résolus par produit
   quand le rang ne suffit pas, fichier de test reconstruit d'après `5.webp`.
3. **Ergonomie.** Bouton d'import dans « Ce plan » ; options du plan de pose (T3 et voisines) mieux placées.
4. **Valve bypass.** Item Valve Control pour les entrées qu'on ne préremplit pas (têtes de forage) : relevé
   en jeu de ce que le wiki ne donne pas (ports, réglage « set amounts »), puis génération.

## Mesure pour la question « place » (2026-12-13)

Coal 352/s, notre plan de pose, Overflow Gate permise :

| Voie du HCl | cases au sol | « par module » | « usine entière » | temps du dessin |
|---|---|---|---|---|
| Acide sulfurique (choix actuel) | 8 060 | 168 × 125 = 21 000 | 167 × 116 = 19 372 | 22 s / 28 s |
| Électrolyse | 7 548 | 286 × 64 = 18 304 | 280 × 64 = 17 920 | 8 s / 14 s |

Même sens que les mesures du joueur (30 282 contre 19 008). La multiplication est instantanée ; c'est
d'obtenir la largeur et la longueur (placer les modules, tracer les tuyaux) qui prend 8 à 28 s par plan,
alors que le solveur compare des dizaines de variantes.
