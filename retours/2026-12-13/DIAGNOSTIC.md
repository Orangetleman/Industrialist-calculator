# Retours de « Jolly Intersection Pipe Hater » (Discord) — diagnostic du 2026-12-13

Captures : `1.png`, `2.png` (messages), `3.png` (bouton d'import), `4.png` (panneau « This plan »),
`5.webp` (son graphe dans Industrialist Calculator), `6.png` (le même graphe importé chez nous).
Code de référence : `main` à `a837d90` (version 0.1.30, en ligne).

## Classement

| # | Retour | Nature | Reproduit |
|---|--------|--------|-----------|
| 1 | Bouton « Import a graph » dans le panneau « This plan », sous « Edit or share » | ergonomie | oui : il est caché dans « Réglages » (volet de gauche) |
| 2 | Import : Chemical Plant, Mineshaft Drill, Tree Farm, Air Separation Unit manquants, liens faux | bug d'import | oui (cause trouvée) |
| 3 | HCl par Table Salt + Sulfuric Acid au lieu de l'électrolyse | bug de calcul | oui (cause trouvée) |
| 4 | Valve bypass pour les entrées qu'on ne peut pas préremplir (têtes de forage) | génération du plan de pose | demande nouvelle ; mécanisme du Valve Control à relever |
| 5 | « I saw the setting for T3 only » | remarque | pas un problème : l'option « Seulement des tuyaux de tier III » existe dans Plan de pose |
| 6 | Il va passer en revue les objets courants | tests | cas réalistes mesurés ci-dessous |

## Point 2 — import

Leurs bâtiments à réglages sont des « recettes spéciales » (`src/data/special_recipes/*.ts`, 61 fichiers) :
`r_chemical_plant_01` à `_15`, `r_mineshaft_drill_01`, `r_tree_farm_01`, `r_air_separation_unit_01`,
mais aussi `r_boiler_01`, `r_gas_burner_01`, `r_steam_cracking_plant_01`, `r_van_depot_01`…
`data/pollywrath-map.json` n'a été construit qu'à partir de leur `recipes.json` : ces identifiants n'y sont
pas, `pollywrathToGraph` laisse le nœud de côté **et toutes ses arêtes**. Les « liens faux » de `6.png`
viennent de là : chaque lien vers HCl, l'ASU, la Tree Farm ou le puits disparaît, le reste est juste
(Water → Distillation, Salt Solution → Chlorine, Iron Ingot → Steel Ingot ×2, etc.). Même défaut sur leur
propre tutoriel Gearbox : 9 arêtes sur 30 perdues (`groups.test.ts`).

Équivalents chez nous :
- Chemical Plant : `chemical_plant_01` à `_15`, mêmes produits, même ordre. Leur nœud porte
  `speed_factor` (50–200 %) et `efficiency_factor` (80–120 %) ; à 100/100, correspondance directe.
- Air Separation Unit : `air_separation_unit_01`, même ordre des sorties (Residue dépend de la pollution).
- Mineshaft Drill : leur nœud porte `depth`, `drill_head`, `acid_type`, `has_machine_oil` → notre recette
  `mineshaft_drill@…` pour ce réglage (`mineshaftRecipe`). Leurs prises : entrées [tête, acide, huile],
  sorties = les rendements de la profondeur dans leur ordre, à relier par produit et non par rang.
- Tree Farm : leur nœud = une ferme de `tree_count` arbres (défaut 600), `harvester_count`, etc. → nos
  arbres `tree_01` (notre calcul de ferme refait récolteurs et arroseurs).

L'ordre des prises des recettes ordinaires est bon : 362 sur 363 identiques
(`r_chemical_reactor_07` : ils listent deux fois Sulfuric Acid).

## Point 3 — acide chlorhydrique (352 Coal/s, tout débloqué, priorités par défaut « place » d'abord)

Reproduit à l'identique de `4.png` (83 machines, 51,26 MMF/s, 42,8 M$). Le plan prend
`chemical_reactor_11` (Table Salt + Sulfuric Acid) et traîne une longue chaîne de soufre.

| Voie du HCl | cases au sol, machines fractionnaires | cases au sol, machines entières | machines |
|---|---|---|---|
| Table Salt + Sulfuric Acid (choisie) | **6 841** | 8 060 | 83 |
| Électrolyse (Chlorine + Hydrogen, `chemical_reactor_13`) | 6 997 | **7 548** | 89 |

Le simplexe minimise des machines fractionnaires : la voie à l'acide sulfurique y gagne de 156 cases. Une
fois chaque machine arrondie, elle perd de 512 cases, à cause de ses nombreuses étapes à 0,01–0,5 machine
(Sulfuric Acid, Sulfur Trioxide, Sulfur Dioxide, Liquid Sulfur, un second puits pour la Table Salt…).
Les essais de rattrapage (élagage des recettes à moins d'une machine, puis sans la machine qui perd le plus
à l'arrondi, ajoutés le 2026-12-11) n'essaient jamais « sans `chemical_reactor_11` », qui fait 10 machines.

**L'hypothèse du joueur est donc à moitié juste** : même en cases au sol, l'électrolyse est plus petite une
fois les machines comptées entières ; le défaut est l'arrondi, pas le choix de la mesure. Sa mesure de la
surface totale (30 282 contre 19 008) creuse l'écart : chaque étape de plus ajoute un module, des
collecteurs et des tuyaux que les cases au sol ne comptent pas.

Même schéma ailleurs (cases au sol entières / fractionnaires, priorités par défaut) :

| Objectif | machines | sol entier | sol exact | étapes | petites étapes (< 0,5 machine) |
|---|---|---|---|---|---|
| Gearbox 1/s | 112 | 3 772 | 3 232 | 24 | 5 |
| Gearbox 10/s | 717 | 28 379 | 26 204 | 34 | 5 |
| Crankshaft 1/s | 76 | 2 084 | 1 835 | 12 | 1 |
| Crankshaft 10/s | 445 | 15 517 | 13 741 | 29 | 12 (les deux voies de HCl à la fois) |
| Coal 50/s | 200 | 2 400 | 2 400 | 1 | 0 |
| Coal 1000/s | 242 | 20 232 | 19 877 | 11 | 0 |

## Point 4 — valve bypass

Le plan de pose répartit une ressource entre plusieurs machines par Overflow Gate (`src/engine/build/lines.ts`) :
la première machine se remplit, le surplus passe à la suivante. Le joueur explique que cela marche quand
on peut préremplir les tampons, mais pas pour des têtes de forage (rares et chères). Le jeu a l'Item Valve
Control (« Outputs the input item to the bypass output in the set amounts », 120 objets/s en entrée,
60 objets/s en dérivation, 5 000 $) et le Valve Control (fluides, 120 L/s). Ce que règle « set amounts »
(rapport, quantité par cycle ?) n'est pas connu : à relever en jeu avant de coder.
