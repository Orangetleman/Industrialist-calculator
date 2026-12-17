// Doutes décrits en entier (2026-12-09) : pour chaque famille de valeurs à vérifier, ce qu'on sait (valeurs et
// sources), ce qui manque, et quoi relever en jeu pour la régler. Messages du moteur (clés « eng.doubt.* »), posés
// sur les doutes par src/engine/doubts.ts et par les calculs qui créent leurs propres doutes (Mineshaft Drill,
// moteur diesel, ferme, Tree Scrubber, Coal Power Plant). Fiches correspondantes : data/a-verifier.md.
// Aucune valeur du jeu inventée : chaque chiffre vient de la source citée dans la phrase.
import type { Msg } from "../fr.ts";

export const doutesFr = {
  // ------------------------------------------------------------ morceaux communs
  "eng.doubt.variant": " et en fait une variante de {b}",
  "eng.doubt.send.value": "Saisir le résultat dans « Valeur relevée en jeu » juste en dessous ; s'il dépend d'un réglage, l'envoyer plutôt avec « Envoyer une remarque » (en haut de la page), réglage compris.",
  "eng.doubt.send.remark": "Envoyer le relevé avec « Envoyer une remarque » (en haut de la page), avec une capture si possible.",

  // ------------------------------------------------------------ machines (DOU-01 à DOU-03)
  "eng.doubt.unlockLimited.known": "La page {m} du wiki Miraheze la classe en édition limitée (« Limited »){base} ; ni sa fiche ni l'arbre de recherche du wiki (Module:RS/Data) ne nomment de recherche qui la débloque. Le site ne s'en sert que si tu la coches dans Mon usine › Machines spéciales possédées.",
  "eng.doubt.unlock.known": "Ni la page {m} du wiki Miraheze ni l'arbre de recherche du wiki (Module:RS/Data) ne nomment de recherche qui la débloque, et le wiki ne la classe pas en édition limitée. Le site la traite comme une machine spéciale : il ne s'en sert que si tu la coches dans Mon usine › Machines spéciales possédées.",
  "eng.doubt.unlock.missing": "Comment on l'obtient en jeu : par un nœud de l'arbre de recherche (lequel), ou autrement (achat, événement).",
  "eng.doubt.unlock.fix": "En jeu, chercher {m} dans l'arbre de recherche : noter le nœud qui la débloque, ou qu'aucun nœud ne la débloque et comment tu l'as eue. {send}",
  "eng.doubt.pollRange.known": "La page {m} du wiki Miraheze donne une plage, de {lo} à {hi} %/h, sans dire de quoi elle dépend. Par prudence, le site retient la plus forte : {p} %/h.",
  "eng.doubt.pollRange.missing": "Ce qui fait varier la pollution (recette en cours, réglage) et la valeur de chaque cas.",
  "eng.doubt.pollRange.fix": "En jeu, noter de combien la pollution du monde monte par heure avec une seule {m} en marche, puis sans elle, en notant la recette ou le réglage ; recommencer avec une autre recette si elle en a plusieurs. {send}",
  "eng.doubt.pollRecipes.known": "La page {m} du wiki Miraheze dit seulement « Depends on recipes » : la pollution dépend de la recette, sans aucun chiffre. Le site la compte comme inconnue (« — ») dans les plans.",
  "eng.doubt.pollRecipes.missing": "La pollution de {m} pour chaque recette.",
  "eng.doubt.pollRecipes.fix": "En jeu, noter de combien la pollution du monde monte par heure avec une seule {m} en marche sur une recette, puis sans elle ; une ligne par recette relevée. {send}",

  // ------------------------------------------------------------ recettes du wiki (DOU-04 à DOU-09)
  "eng.doubt.asuResidue.known": "Le module de recettes du wiki (Module:Recipes/Air Separation Unit) dit que le Residue dépend de la pollution du monde, sans quantité. La page Air Separation Unit (« Formulae ») donne 1 L/s jusqu'à 10 % de pollution, la pollution ÷ 10 au-delà, 20 L/s dès 200 % : les plans appliquent cette formule avec la pollution de Mon usine (la valeur affichée ici est celle du module, vide).",
  "eng.doubt.asuResidue.missing": "Une confirmation en jeu de la formule de la page.",
  "eng.doubt.asuResidue.fix": "En jeu, mesurer le Residue qui sort d'une Air Separation Unit (L/s) et noter la pollution du monde au même moment ; si possible à deux niveaux de pollution. {send}",
  "eng.doubt.maxwell.known": "Le module de recettes du wiki (Module:Recipes/{m}) donne une énergie variable de mode « maxwell », avec une valeur de base de 0 MF ; le wiki n'explique pas ce mode. Le site compte 0 MF/s.",
  "eng.doubt.maxwell.missing": "Ce que {m} consomme vraiment en fabriquant, et ce qui le fait varier.",
  "eng.doubt.maxwell.fix": "En jeu, poser un Power Rate Calculator sur le câble d'une {m} pendant qu'elle fabrique, et noter la puissance (MF/s). {send}",
  "eng.doubt.semiRandom.known": "Le module de recettes du wiki (Module:Recipes/{m}) donne une durée « semi-random », sans valeur de base. Sans durée, le calcul ne peut pas se servir de ce craft.",
  "eng.doubt.semiRandom.missing": "La durée moyenne d'un cycle (et, si possible, la plus courte et la plus longue).",
  "eng.doubt.semiRandom.fix": "En jeu, compter les {item} qui sortent d'une seule {m} pendant 10 minutes (Item Rate Meter ou compteur de stock), toujours alimentée, et diviser 600 s par le nombre de cycles : c'est la durée moyenne en secondes. {send}",
  "eng.doubt.twice.known": "Le module de recettes du wiki (Module:Recipes/{m}) cite {item} deux fois en entrée ; le site additionne les deux lignes : {n} par cycle.",
  "eng.doubt.twice.missing": "Si le jeu consomme bien la somme, ou si c'est une ligne en double sur le wiki.",
  "eng.doubt.twice.fix": "En jeu, regarder la recette que montre {m} et mesurer ce qu'elle consomme de {item} sur quelques cycles. {send}",
  "eng.doubt.treeLogs.known": "La page Tree du wiki Miraheze dit qu'un arbre donne « au moins 2 » Oak Logs ; le site en compte 2 (plus 50 % en hiver avec un Igloo Farm Controller, d'après sa page).",
  "eng.doubt.treeLogs.missing": "Combien un arbre en donne vraiment, en moyenne.",
  "eng.doubt.treeLogs.fix": "En jeu, compter les Oak Logs qui sortent d'une ferme (Item Rate Meter ou compteur de stock sur la Tree Farm Output) pendant que ses arbres sont coupés une fois chacun, et diviser par le nombre d'arbres. {send}",
  "eng.doubt.treeGrowth.known": "La page Tree du wiki Miraheze donne la pousse d'un arbre dans un tableau selon la pollution du monde, en valeurs arrondies (« ~363 s » de 0 à 5 %). Le site suit ce tableau avec la pollution de Mon usine.",
  "eng.doubt.treeGrowth.missing": "Des durées mesurées, à pollution connue.",
  "eng.doubt.treeGrowth.fix": "En jeu, chronométrer la pousse d'un arbre arrosé, de la coupe à la coupe suivante, en notant la pollution du monde. {send}",

  // ------------------------------------------------------------ installations d'énergie (DOU-10, DOU-11)
  "eng.doubt.firebox.known": "La page Firebox du wiki Miraheze annonce une vapeur « around {t} » °C ; le site en tire la puissance des Large Turbines (courbe température → puissance). En jeu, la vapeur relevée en sortie de Boiler tournait entre 105 et 115 °C (2026-10-12), ce qui donne bien moins : le plan affiche cette fourchette à côté.",
  "eng.doubt.firebox.missing": "La température réelle de la vapeur d'une installation Firebox (charbon) et la puissance qu'elle donne.",
  "eng.doubt.firebox.fix": "En jeu, sur une installation Firebox au charbon + 2 Boilers + 2 Large Turbines en régime établi, relever la température de la vapeur en sortie de Boiler et la puissance des turbines (Power Rate Calculator). {send}",
  "eng.doubt.gasBurner.known": "La page Gas Burner du wiki Miraheze donne {lo} à {hi} MMF/s par brûleur, sans dire de quoi cela dépend ; le site retient la borne basse.",
  "eng.doubt.gasBurner.missing": "La puissance réelle par brûleur, selon le gaz (Refined Gas ou Hydrogen).",
  "eng.doubt.gasBurner.fix": "En jeu, sur une installation Gas Burner + 10 Boilers + 10 Large Turbines en régime établi, mesurer la puissance totale des turbines (Power Rate Calculator) et la diviser par le nombre de brûleurs, en notant le gaz et la température de la vapeur. {send}",

  // ------------------------------------------------------------ Mineshaft Drill (MSD-01 à MSD-05)
  "eng.doubt.msdCycle.known": "Le site compte le cycle d'une tête de forage comme extraction + aller-retour dans le puits + changement de tête. Le wiki Miraheze (page Mineshaft Drill) donne la vitesse dans le puits (50 m/s, 100 m/s avec Machine Oil) et la perte de durabilité d'une tête, qui dépend de la tête, de l'acide et d'un « Resource Modifier » qu'il ne chiffre pas.",
  "eng.doubt.msdCycle.missing": "Le wiki ne dit pas si la tête fait l'aller-retour à chaque changement, ni combien de temps dure le changement : le site reprend ceux d'Industrialist Calculator (aller-retour à chaque tête, 12 s). Le Resource Modifier est compté 1.",
  "eng.doubt.msdCycle.fix": "En jeu, sur un Mineshaft Drill à une profondeur connue (tête Steel, Hydrochloric Acid, sans huile, le réglage par défaut du site), chronométrer la remontée et la redescente au changement de tête, et le changement lui-même ; noter aussi combien de temps dure une tête, de 100 % à 0 %. {send}",
  "eng.doubt.msdEnergy.known": "Le wiki Miraheze (page Mineshaft Drill) donne 3,1 MMF/s pendant le forage (0,1 au repos + 3) et la consommation au repos pendant le changement de tête ; il ne dit rien du trajet dans le puits, que le site compte aussi à 3,1 MMF/s. Industrialist Calculator compte 2 MMF/s en extraction, 0,5 en trajet et 0,1 au changement. Courant HV obligatoire.",
  "eng.doubt.msdEnergy.missing": "La consommation pendant le trajet dans le puits.",
  "eng.doubt.msdEnergy.fix": "En jeu, poser un Power Rate Calculator sur le câble HV d'un Mineshaft Drill et noter la puissance pendant le forage, pendant la remontée ou la descente, et pendant le changement de tête. {send}",
  "eng.doubt.msdAcid.known": "Le wiki Miraheze (page Mineshaft Drill) donne le débit de chaque acide pendant le forage, mais ne dit pas s'il coule aussi pendant le trajet et le changement de tête. Le site le compte pendant l'extraction seulement, comme Industrialist Calculator.",
  "eng.doubt.msdAcid.missing": "Si l'acide est consommé hors du forage.",
  "eng.doubt.msdAcid.fix": "En jeu, noter le niveau du réservoir d'acide qui alimente un Mineshaft Drill juste avant un changement de tête et juste après la redescente : s'il a baissé, l'acide coule aussi pendant le trajet. {send}",

  // ------------------------------------------------------------ moteur diesel modulaire (MOD-12, MOD-14, MOD-15)
  "eng.doubt.dieselPollution.known": "Le wiki Miraheze dit seulement que la pollution de l'échappement dépend de la configuration (« Depends »), sans chiffre. Le site la compte comme inconnue (« — »).",
  "eng.doubt.dieselPollution.missing": "La pollution d'un moteur selon ses cylindres, son rapport air/carburant et son accélérateur.",
  "eng.doubt.dieselPollution.fix": "En jeu, noter de combien la pollution du monde monte par heure avec un seul moteur en marche, puis à l'arrêt, avec sa configuration (cylindres, rapport, accélérateur, carburant). {send}",
  "eng.doubt.dieselThrottle.known": "Le tableau du contrôleur sur le wiki Miraheze (6 cylindres, rapport air/carburant de 10 à 16) ne dit pas à quel accélérateur il a été relevé. Sa ligne 16 est celle du montage simple du wiki à 100 % : le site suppose 100 % pour tout le tableau.",
  "eng.doubt.dieselThrottle.missing": "L'accélérateur du tableau, et la puissance et la consommation à d'autres accélérateurs.",
  "eng.doubt.dieselThrottle.fix": "En jeu, avec le montage simple du wiki (1 contrôleur, 8 vilebrequins, 6 cylindres, 1 entrée d'air, 1 échappement, 1 entrée de carburant, 1 générateur), un Diesel Engine Info Panel et un Power Rate Calculator en sortie : pour quelques rapports et accélérateurs, noter couple, carburant (L/s) et puissance. Les saisir dans Contribuer › Éditeur de bâtiments (Diesel Engine Controller, « Relevé de configuration »), ou les envoyer avec « Envoyer une remarque ».",
  "eng.doubt.dieselParts.known": "Le wiki Miraheze cite les blocs du moteur, mais ne dit pas à partir de quelle taille il faut une deuxième entrée d'air, un deuxième échappement, une deuxième entrée de carburant ou un deuxième générateur (il parle d'un seuil de 300 MT de couple). Le site en compte un de chaque ; le prix total est donc peut-être incomplet.",
  "eng.doubt.dieselParts.missing": "Le nombre de chaque bloc selon le nombre de cylindres.",
  "eng.doubt.dieselParts.fix": "En jeu, partir du montage simple du wiki et ajouter des cylindres par 3 jusqu'à ce que le Diesel Engine Info Panel signale un manque d'air ou d'échappement ; noter ce nombre de cylindres et le couple, puis combien de chaque bloc il faut pour un moteur de cette taille. {send}",

  // ------------------------------------------------------------ ferme d'arbres et Tree Scrubber (MOD-09, POL-13)
  "eng.doubt.farmHarvesters.known": "Le guide de la ferme sur le wiki Miraheze fait suivre {n} arbres à chaque récolteur (88 arbres, 4 récolteurs) ; la portée d'un récolteur a été relevée en jeu à 23 cases depuis son bord (2026-10-16). Le site compte au plus {n} arbres par récolteur.",
  "eng.doubt.farmHarvesters.missing": "Combien d'arbres un récolteur arrive vraiment à couper à temps.",
  "eng.doubt.farmHarvesters.fix": "En jeu, sur une ferme connue, compter les Oak Logs qui sortent en 10 minutes (Item Rate Meter ou compteur de stock sur la Tree Farm Output), en notant le nombre d'arbres et de récolteurs et la pollution du monde ; ajouter des arbres : quand le nombre de bûches cesse de monter, le récolteur est saturé. {send}",
  "eng.doubt.treeScrubber.known": "La page Tree Scrubber du wiki Miraheze donne −3,88 %/h à 0 % de pollution, « plus efficace que le Scrubber au-dessus de 0 % » et moins en pollution négative. La courbe selon la pollution vient d'Industrialist Calculator, qui la dit supposée (« only assumptions »).",
  "eng.doubt.treeScrubber.missing": "Le retrait réel à d'autres niveaux de pollution.",
  "eng.doubt.treeScrubber.fix": "En jeu, noter de combien la pollution du monde change par heure avec un Tree Scrubber en marche, puis à l'arrêt, à deux ou trois niveaux de pollution du monde. {send}",

  // ------------------------------------------------------------ Coal Power Plant (ENR-02, ENR-03, NUC-10)
  "eng.doubt.coolant.known": "Version 1.1 : le wiki donne les quantités du Gas Cryogenic Plant quand il est froid, avec une recette par température. Son refroidisseur intégré ne dépasse guère −45 °C ; plus froid, il faut un réfrigérant (azote, hydrogène ou hélium passés par Gas Compressor puis Turbo Expander).",
  "eng.doubt.coolant.missing": "L'électricité du refroidisseur intégré, et le débit de réfrigérant plus bas que −45 °C : le plan ne les compte pas, et évite ces recettes froides tant qu'une autre convient.",
  "eng.doubt.coolant.fix": "En jeu, relever pour un Gas Cryogenic Plant le réfrigérant utilisé, son débit et sa température à l'entrée, puis ce qui sort (L/s) et la consommation. {send}",
  "eng.doubt.gasTemp.known": "Version 1.1 : le wiki donne une seule consommation ou production pour chaque recette du {m}, en précisant qu'elle dépend de la température du gaz.",
  "eng.doubt.gasTemp.missing": "La puissance selon la température.",
  "eng.doubt.gasTemp.fix": "En jeu, relever la puissance du {m} et la température du gaz à l'entrée, à deux températures si possible. {send}",
  "eng.doubt.gasTurbine.known": "Version 1.1 : le wiki mesure la puissance de quatre montages au Methane, et dit seulement que leur pollution « dépend ».",
  "eng.doubt.gasTurbine.missing": "La pollution par heure : le plan ne la compte pas.",
  "eng.doubt.gasTurbine.fix": "En jeu, relever la pollution par heure d'une Gas Turbine en marche, avec son nombre de pales, de chambres de combustion et de compresseurs. {send}",
  "eng.doubt.steamTime.known": "Le module de recettes du wiki donne {s} s au {m} et précise que la durée change avec la température de la vapeur : le plan compte {s} s.",
  "eng.doubt.steamTime.missing": "La durée selon la température de la vapeur.",
  "eng.doubt.steamTime.fix": "En jeu, relever la durée d'un craft du {m} (compteur du jeu) et la température de la vapeur à l'entrée, à deux températures si possible. {send}",
  "eng.doubt.cppUnreliable.known": "Le guide Miraheze de la Coal Power Plant (version 1.0 du jeu) donne 340 MMF/s pour deux centrales, deux Heat Exchangers et quatre turbines 0 : 5, avec 88 Coal/s ; les tableaux du développeur sob_ad donnent 84 à 85 MMF/s par turbine 0 : 5 à 6 kL/s et 230 à 285 °C.",
  "eng.doubt.cppUnreliable.missing": "La version 1.1 refait la centrale et modifie les turbines, et le guide ne donne ni la température ni le débit de la vapeur. Les mesures 1.1 du wiki commencent à 8 kL/s par turbine et ne contiennent plus ce montage.",
  "eng.doubt.cppUnreliable.fix": "Dans un monde en 1.1, poser une centrale, un Heat Exchanger et deux turbines 0 : 5, Coal Feeder à 27,5 %, puis relever la puissance de chaque Turbine Generator, la température et le débit de la vapeur à la sortie de l'échangeur. {send}",
  "eng.doubt.cppOpenEnded.known": "Les tableaux de sob_ad donnent « {mf} MMF/s et plus » par turbine 1 : 5 (vapeur au-dessus de 330 °C) : le site retient la borne basse.",
  "eng.doubt.cppOpenEnded.missing": "La puissance réelle d'une turbine 1 : 5 selon la température de la vapeur.",
  "eng.doubt.cppOpenEnded.fix": "En jeu, relever la puissance d'une turbine 1 : 5 (Power Rate Calculator sur son Turbine Generator) avec la température de sa vapeur. {send}",
  "eng.doubt.cppCoal15.known": "{coal} Coal/s est la valeur du montage 0 : 5 du guide Miraheze (Coal Feeder à 27,5 %) ; la page Coal Power Plant donne 4 Coal/s par tranche de 2,5 % du Coal Feeder.",
  "eng.doubt.cppCoal15.missing": "Le charbon qu'il faut pour une vapeur au-dessus de 330 °C (turbines 1 : 5) : sans doute plus.",
  "eng.doubt.cppCoal15.fix": "En jeu, relever le réglage du Coal Feeder qui donne une vapeur au-dessus de 330 °C, et la puissance obtenue. {send}",
  "eng.doubt.cppSelfLoad.known": "Le guide donne {mf} MMF/s de consommation au réglage de référence, systèmes au repos compris, et cite la production de soude et d'acide chlorhydrique (2 L/s chacun) pour les polisseurs. Le site ne retire rien de la puissance.",
  "eng.doubt.cppSelfLoad.missing": "Si cette consommation vaut pour une centrale ou pour les deux, et si les polisseurs consomment en continu.",
  "eng.doubt.cppSelfLoad.fix": "En jeu, relever ce que tire une centrale en marche (Power Rate Calculator ou panneau de la centrale), et dire si les polisseurs consomment en continu. {send}",
  // ------------------------------------------------------------ nœuds importés d'Industrialist Calculator (POL-16)
  "eng.doubt.pwChem.known": "La page Chemical Plant du wiki Miraheze (« Modifying Settings ») donne les bornes de l'écran : vitesse +5 % d'entrées et de sorties par cran, jusqu'à 2× (0,5× au plus bas) ; efficacité jusqu'à 0,83× d'entrées pour 2× d'énergie, ou 1,25× d'entrées pour 0,8× d'énergie. Entre ces bornes, le nœud importé ({s}) suit la règle d'Industrialist Calculator : des crans réguliers de 5 %.",
  "eng.doubt.pwChem.missing": "Les trois nombres de l'écran (Resource Input, Resource Output, Power Input) à ce réglage.",
  "eng.doubt.pwChem.fix": "En jeu, régler une Chemical Plant à {s} (vitesse / efficacité) et relever les trois nombres affichés par l'écran. {send}",
  "eng.doubt.pwTemp.known": "Le wiki donne la recette de {m} à la vapeur par défaut ({d} °C) sans dire comment elle change avec la température. Le nœud importé est à {t} °C : l'effet vient de la formule d'Industrialist Calculator, non sourcée, qui redonne la valeur du wiki à {d} °C.",
  "eng.doubt.pwTemp.missing": "Comment {m} change avec la température de la vapeur.",
  "eng.doubt.pwTemp.fix": "En jeu, alimenter {m} en vapeur à {t} °C et relever la durée du cycle et les quantités (Recipe Book ou écran de la machine). {send}",
  "eng.doubt.pwFarm.known": "La Tree Farm d'Industrialist Calculator compte qu'un récolteur coupe un arbre toutes les 11 s, soit {n} arbres par récolteur sur une pousse de {g} s, et que les arroseurs ne limitent pas les arbres. Le guide du wiki Miraheze fait suivre 22 arbres à chaque récolteur. Le nœud importé ({s} : arbres / récolteurs / arroseurs) suit leur règle : {h} arbres coupés par pousse.",
} satisfies Record<string, Msg>;
