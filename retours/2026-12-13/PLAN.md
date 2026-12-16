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

Décision (2026-12-13) : **l'hybride**. Le solveur choisit en cases au sol (machines entières), puis le plan de
pose dessine en arrière-plan ses deux ou trois meilleurs plans et garde le plus petit en largeur × hauteur.

## Lot 1 — fait (2026-12-13)

**Calcul (`src/engine/optimize.ts`, commit `99b1045`).** Le simplexe compte des machines fractionnaires ;
une voie faite de petites étapes y gagne, puis perd une fois chaque étape arrondie. Nouvelle étape : chaque
recette utilisée voit son coefficient multiplié par (total arrondi ÷ total fractionnaire), et l'on recommence
jusqu'à ce que les recettes utilisées ne changent plus ; puis la même chose sans les quatre recettes dont les
fournisseurs perdent le plus à l'arrondi, et sans les deux machines qui perdent le plus.

| Cas (place d'abord, tout débloqué) | avant | après |
|---|---|---|
| Coal 352/s | 8 060 (Table Salt + Sulfuric Acid) | 7 548 (électrolyse) |
| Gearbox 1/s | 3 772 | 3 772 |
| Gearbox 10/s | 28 379 | 28 379 |
| Crankshaft 1/s | 2 084 | 2 020 |
| Crankshaft 10/s | 15 517 | 15 152 |
| Coal 50/s | 2 400 | 2 400 |
| Coal 1000/s | 20 232 | 19 936 |

Aucun cas ne prend plus de place (`src/engine/objets-courants.test.ts`). Gasoline 120/s : avec ou sans
Mineshaft Drill, 40 774 cases ; le test dit maintenant « jamais plus que la Quarry » au lieu de « moins ».
Recherche (objectif RP) : ses calculs unitaires sautent cette étape (`roundingSearch: false`), environ
+15 à +25 % de temps. En passant : un relais électrique posé hors du cadre (x = −4) décalait tout le .msch relu.

**Hybride (interface).** Le solveur rend ses deux meilleurs autres plans (à 20 % au plus en cases au sol, choix
du site). Une seconde après le calcul, le site les pose un par un dans le Web Worker, avec les réglages de pose
en cours, et garde le plus petit en largeur × hauteur (résultats en cache : « Toute l'usine » s'ouvre ensuite
sans attendre). Chiffre « cases au sol » : « posé : L × H », « en calcul… » pendant la comparaison, et dans sa
bulle les tailles comparées. Barre « Ton plan » : « Plus petit une fois posé : 86 × 142 (au lieu de 109 × 116) »,
qui ouvre Toute l'usine ; ✕ revient au plan du solveur (retenu pour ces réglages).

Mesuré dans le navigateur (réglages de pose du navigateur de test) :
- Coal 352/s : 157 × 116, 302 × 66, 307 × 79 → le plan du solveur reste (électrolyse).
- Gearbox 1/s : 109 × 116, 86 × 142, 137 × 97 → le deuxième est gardé (12 212 contre 12 644 cases).

## Lot 2 — fait (2026-12-13)

**Recettes spéciales (`src/engine/graph/pollywrath-special.ts`).** Chez eux, Chemical Plant, Mineshaft Drill, Tree
Farm, Air Separation Unit, Alloyer, Boiler… sont des recettes « spéciales » : la sauvegarde ne garde que leur
identifiant et les réglages du nœud. Leur code (commit 4d14532) a été lu comme du texte, jamais exécuté. Chaque nœud
réglé devient une variante de notre recette, dont l'identifiant porte le réglage : `chemical_plant_15~v100e120`,
`mineshaft_drill@6000~steel.hydrochloric.0`, `tree_01~f50h2s24`, `alloyer_01~t250`. Les quantités de base restent
celles du wiki ; l'effet du réglage vient de nos écrans (Chemical Plant), de notre modèle (Mineshaft Drill) ou, à
défaut, de leur code, marqué à vérifier (températures, règle des récolteurs : POL-16). Firebox : leur procédé et
leur combustible donnent notre recette. Réglages qu'on ne sait pas calculer (échangeurs, Steam Condenser, Boiler,
arbres autres que Tree) : gardés sur le nœud, listés dans la fenêtre d'import.

**Liaisons.** Celles d'une recette spéciale se résolvent par produit (leur ordre de prises n'est pas le nôtre).
La boucle d'un nœud sur lui-même (Coke Production qui reprend son Coke Fuel) est déjà dans notre recette nette :
absorbée à l'import, recréée à l'export. Export : leurs réglages et leur ordre de prises
(`pollywrath-map.json`, « special »), nombre de machines rendu (Tree Farm : nos arbres ÷ ceux d'une ferme).

**Garde-fou.** Une variante ne sert qu'au plan qui l'impose (graphe ou plan importé), jamais à une proposition
(`Chooser`, option `variants`). Dans la bulle du nœud, la variante se lit « réglage importé 100 % / 120 % ».

**Graphe de Jolly** (`src/ui/fixtures/pollywrath-jolly-coal.json`, reconstruit d'après `5.webp`) : 18 nœuds, 0
inconnu, 0 liaison perdue. Débits retrouvés : HCl réglé à 120 % d'efficacité (16,67 argon, chlore, hydrogène,
8,33 eau distillée pour 10 HCl), Mineshaft Drill 6000 m 352 Coal/s sur 7,66 machines, Tree Farm de 50 arbres
23,76 eau/s et 0,2757 bûche/s. Aller-retour export → import : même graphe. Tutoriel « Gearbox » : Boiler et Steam
Cracking Plant reliés (25 liaisons au lieu de 21 ; les 4 perdues touchent le Gas Burner et le Van Depot, sans
équivalent). Au navigateur, aux vrais clics (sauf le choix du fichier, simulé) : import, rechargement,
« Recalculer » (leurs recettes gardées, HCl 1 → 0,99, Mineshaft 7,66 → 7,66).

## Lot 3 — fait (2026-12-13)

**Bouton d'import, fait.** « Importer un graphe (Industrialist Calculator) » quitte « Réglages » (volet de gauche) pour
« Ce plan », sous « Modifier ou partager », pleine largeur (maquette `maquette/import-graphe-panneau.html`). Sur
mobile : onglet « Bilan », même place. Le menu « Fichier » du schéma garde son import.

**Doutes des nœuds importés, décrits en entier.** Sur « Contribuer › Valeurs à vérifier », chaque réglage importé a
« Ce qu'on sait / Ce qui manque / Pour régler » (`doutes.*.ts`, familles pwChem, pwTemp, pwFarm) et une valeur
lisible (« [object Object] » corrigé). Chemical Plant aux bornes de l'écran données par le wiki (vitesse 50 à
200 %, efficacité 80, 100 ou 120 %) : rien à vérifier ; le HCl de Jolly à 120 % n'y figure donc plus.

**Options T3 et voisines : maquette** `maquette/options-pose-panneau.html`, en attente de l'accord de l'utilisateur.
Bloc « Construction » en tête de « Ce plan › Plan de pose » : tuyaux (le moins cher / tier III partout), Overflow Gate
(si besoin / jamais), puis valve bypass des têtes de forage (lot 4) et « éviter les croisements » (idée à étudier).
Notre catalogue n'a que des tuyaux de tier I et III : pas de choix « tier II ».

Retour de l'utilisateur (2026-12-13) sur la maquette : chiffres du plan toujours visibles en tête, explications dans
des points ⓘ plutôt qu'en phrases ; pour les croisements, un troisième choix entre « permis » et « éviter » : la
croisement rusty, moins cher mais en 2 × 2 et à débit plus faible. D'après nos données (`logistics.json`, wiki ;
`ports.json`, relevé) : Rusty Pipe Intersection 2 × 2 cases, 250 $, 6/s, contre Pipe Intersection 1 case,
4 000 $, 120/s ; versions fluide (2 × 2) et fluide + objets (3 × 3) aussi. Choix explicite, jamais par défaut (la
règle « jamais de rusty » vaut pour les choix du site). Maquette v2 en attente d'accord.

**Bloc « Construction », fait** (maquette v2 acceptée : « Oui, code-la »). En tête de « Ce plan › Plan de pose » :
les chiffres du plan en lignes (taille, modules, tuyaux · croisements, électricité), puis une ligne par option avec
son « i » : Tuyaux (le moins cher / Tier III), Overflow Gate (si besoin / jamais), Croisements (Intersection /
Rusty 2×2), Têtes de forage (grisé, lot 4). Les deux cases de « Plus d'options » sont parties (une ligne y renvoie).
Rusty 2×2 : après le tracé, un croisement entre modules devient une Rusty Pipe Intersection si les deux tuyaux
passent au plus 6/s, que les cases de ses bras sont des tuyaux droits et que ses coins sont libres ; le plan garde sa
taille (`src/engine/build/rusty.ts`, pièce posée aussi dans le schéma .msch). Pas avec « Tier III » (raccord non
relevé, POS-RUSTY dans `data/a-verifier.md`). Mesures : 8x Microchip, 18 Rusty sur 89 croisements entre modules ;
plan Coal de Jolly, 3 sur 54.
**« Éviter les croisements » : essayé puis retiré.** Relever le coût d'un croisement (8 → 40 → 400 cases) et le
compter dans le choix de la disposition ne change rien en « module par module » (8x Microchip : 89 croisements dans
tous les cas) ; en « toute l'usine », 151 → 143 croisements pour 2 883 → 3 141 cases de tuyau, et pire à 400. Les
croisements viennent de l'ordre des modules, pas du tracé : il faudrait revoir la disposition (chantier à part).

## Lot 4 — valve bypass des têtes de forage (2026-12-13)

Le wiki ne dit ni où sont les prises de l'Item Valve Control, ni ce que règle « set amounts » (Miraheze, page
« Pipes » seulement ; pas de page à elle). Les prises du Mineshaft Drill ne sont pas relevées non plus : le plan
les suppose (entrées à gauche, sorties à droite). Maquette `maquette/valve-bypass.html` : aujourd'hui un té par
foreuse (la première prend la moitié des têtes jusqu'à remplir son stock) ; avec « Valve bypass », une Item Valve
Control par foreuse sauf la dernière, réglée sur « n » (plan Coal de Jolly : 8 foreuses, 7 valves, 35 000 $ ; une
tête Steel tous les 28 min environ par foreuse à 6 000 m, d'après notre modèle). Questions du relevé : VALVE-01
dans `data/a-verifier.md`. La génération se code après le relevé.

**Fait le 2026-12-13, après le relevé** (éditeur de bâtiments et captures de l'utilisateur) : prises et réglages de
l'Item Valve Control et du Mineshaft Drill dans `data/ports.json` et `data/interfaces.json`. Option « Têtes de
forage » active dans Ce plan › Plan de pose › Construction (« Entrée normale » par défaut). Avec « Valve bypass »,
`src/engine/build/valves.ts` remplace chaque té du collecteur de têtes (té et ses deux voisins droits) par une valve
tournée dans le bon sens, réglée en % (servies ÷ (servies + restantes)), « Bypass flow if it cannot distribute » sur
ON ; le plan d'un module préfère une disposition où chaque té peut devenir une valve. Valves dessinées dans l'Usine
et dans le module (bleu, bulle avec le réglage), listées sous le dessin du module, comptées dans « modules » ; le
.msch les pose. Le bac à sable ne traverse plus une valve ou une Overflow Gate d'une sortie à l'autre
(`src/engine/sandbox/orient.ts`). Plan Coal de Jolly : 7 valves (12,5, 14,29, 16,67, 20, 25, 33,33, 50 % : décimales acceptées en jeu), 35 000 $, aucun té
refusé ; tests `src/engine/build/valves.test.ts`. Testé aux vrais clics (mobile). Reste à relever : VALVE-01 (e) à
(h).

## Réponse au joueur (consigne de l'utilisateur, 2026-12-13)

À rédiger à la fin, en anglais, jamais postée. Tenir compte du fil de discussion (ce qu'il a dit, dans quel
ordre, sur quel ton) ; lui demander si on a bien identifié chaque problème, et sinon comment nous montrer ce
qui le gêne (capture, fichier de graphe exporté, lien de partage du design, valeurs relevées en jeu).

Ajout (2026-12-13, au lancement du lot 3) : terminer par une demande générale à tous les utilisateurs qui veulent un
outil plus fiable : répondre aux valeurs à vérifier dans l'interface dédiée
https://industrialist.myprisme.fr/#contribuer/verifier, en expliquant comment y accéder (la page s'ouvre par défaut
sur l'onglet « celles du dernier calcul » : dire où trouver la liste complète).

## Lot 5 — l'Usine suit le graphe importé tel quel (2026-12-13, second retour de Jolly)

Retour : « it doesn't go exactly with the flow chart » ; son graphe (vrai fichier `src/ui/fixtures/jolly-352-coal-save.json`)
prend des Iron Drill pour le fer, l'Usine passait au Rock et aux broyeurs du Mineshaft Drill. Cause : après un import, le
tableau de bord, l'Usine et les plans de pose suivaient la proposition du solveur tant qu'on n'avait pas cliqué
« Recalculer » ; et « Recalculer » réoptimise (ses 0,75 Blast Furnace 09 remplacés par des Blast Furnace MK2).

Fait : option `exactMachines` du solveur (machines exactes par recette, sans choix ni arrondi, écart de 0,1 % toléré car
leurs nombres sont arrondis) et `exactFromGraph`. À l'import, le graphe devient le plan suivi (`GraphEdit.exact`, gardé
au rechargement) ; bandeau « Plan tiré tel quel de ton graphe importé » ; « Recalculer » reste l'optimisation, au choix.
Son vrai fichier : 17 étapes, mêmes recettes et mêmes machines (31,8 Iron Drill, 0,749 Blast Furnace + 1 Blast Furnace
MK2), 351,98 Coal/s, aucun manque (`src/engine/graph/jolly-exact.test.ts`). Son vrai fichier diffère de notre
reconstitution par la pollution (2 % au lieu de 0) et des réglages par défaut absents (rien de perdu à l'import).

Remarque du joueur : 352 = 4 × 88, « 88u/s is the new standard » (88 Coal/s pour deux Coal Power Plant, ENR-02) ; notre
plan fait déjà 4 collecteurs de Coal en parallèle.

## Lot 6 : gros modules en longue bande (2026-12-15)

- Retour : « above 50 machines… a really long line and not a square ».
- Cause : le repli existait (`foldModule`), mais le simulateur refusait tous les blocs repliés du site. Sur le tuyau
  principal de sortie, il y a des machines des deux côtés et une seule issue ; `orientPipes` ne prévoyait pas ce cas et
  laissait un tuyau droit à l'envers. Les tests ne passaient pas par le simulateur, ils ne le voyaient pas.
- Corrigé dans `src/engine/sandbox/orient.ts` : le flux va vers le seul côté qui a un bout ouvert. Sur 87 modules essayés
  (60 et 300/min), les refus passent de 15 à 6, aucun nouveau.
- `BIG_MODULE` = 50 (choix de l'utilisateur, pas une valeur du jeu) : la forme ramassée passe devant la place au sol.
- Schéma du bac à sable : un poteau dont une prise dépasse la portée se décale de 1 ou 2 cases.
- Reste : 6 modules encore refusés à 300/min (MEG, Copper Mix, Treated Raw Iron, Treated Raw Copper, Galvanized Steel,
  Paraxylene), et un câble trop long dans les usines Crankshaft et Gearbox. Ils l'étaient déjà avant.
- Test : `src/engine/build/fold.test.ts` (modules repliés jugés par le simulateur, comme sur le site).

## Lot 7 : voie de l'Hydrochloric Acid (2026-12-16)

- Retour : « it keeps doing sulf acid + table salt… it's also bigger », à 176 Coal/s.
- Reproduit, place d'abord : 4 424 cases au sol, alors que l'électrolyse en prend 4 220. La recherche n'essayait que les
  quatre pires pertes, une seule fois.
- Corrigé dans `src/engine/optimize.ts`, étape 7 : chaque recette du plan est écartée ou remplacée par une rivale, et l'on
  repart du meilleur plan (40 essais au plus). Sur 17 objets et 3 critères, 8 plans sont meilleurs, aucun moins bon
  (Gasoline 5 128 → 4 654 cases) ; environ 0,15 s de plus par plan. L'objectif recherche s'en passe (`localSearch: false`).
- Recette du Chemical Plant (Argon) imposée : 704 Coal Drill, parce que le plan était calculé sans Air Separation Unit.
  Corrigé dans `solve.ts` : 4 316 cases. Avec l'option « à vérifier » à 352/s : 7 080 au lieu de 7 548.
- Recherche bornée : elle ne garantit pas le meilleur plan possible (Gasoline descend à 4 490 avec dix fois plus d'essais).
- Tests : `src/engine/objets-courants.test.ts`.
