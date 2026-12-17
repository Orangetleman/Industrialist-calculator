# Données à vérifier

> Fichier généré par `node scripts/build-data.ts` à partir du cache du 2026-12-17. Ne modifie que la section « Notes manuelles » en bas : le reste est réécrit à chaque génération.
>
> Source principale : **Miraheze**. Le Fandom, non officiel, n'est plus lu. Les corrections vont dans `data/overrides.json`, ou se saisissent directement dans l'appli.

## Résumé

| Fichier | Objets | Dont à vérifier |
|---|---|---|
| recipes.json | 473 | 49 |
| machines.json | 276 | 21 |
| items.json | 219 | 2 |
| research.json | 150 | 25 |

## Concordance avec la référence (`reference/ligne-vilebrequin.html`)

La référence n'est pas une source de données. Chaque recette doit soit être identique dans `data/`, soit figurer ci-dessous.

Identiques : Steel Rod (Roller) = `roller_03` ; Steel Ingot (Blast Furnace) = `blast_furnace_10` ; Iron Mix (Industrial Kiln) = `industrial_kiln_08` ; Iron Mix (Blast Furnace) = `blast_furnace_11` ; Iron Powder (Grinder) = `grinder_03` ; Coke Fuel (Blast Furnace) = `blast_furnace_05` ; Raw Iron (Iron Drill) = `iron_drill_01` ; Coal (Coal Drill) = `coal_drill_01`.

| Recette | Champ | Référence | Données | Recette des données |
|---|---|---|---|---|
| Crankshaft (Craft Assembler) <!-- ref:crank:durationS --> | durationS | 17.2 | 15 | `craft_assembler_05` |
| Crankshaft (Craft Assembler) <!-- ref:crank:energyMFps --> | energyMFps | 3488 | 4000 | `craft_assembler_05` |
| Gear (Roller) <!-- ref:gear:energyMFps --> | energyMFps | 750 | 6250 | `roller_04` |
| Steel Plate (Press) <!-- ref:plate:durationS --> | durationS | 5.1 | 4 | `press_03` |
| Steel Plate (Press) <!-- ref:plate:energyMFps --> | energyMFps | 9804 | 12500 | `press_03` |
| Oak Log (Tree) <!-- ref:oak:durationS --> | durationS | 345 | 363 | `tree_01` |

## Recettes

### Valeurs manquantes — 6

Ces recettes donnent un résultat partiel, ou ne sont pas choisies si l'option « recettes à vérifier » est désactivée.

| Recette | Machine | Entrées → sorties | Champ | Détail | Alternatives |
|---|---|---|---|---|---|
| [`gas_cryogenic-plant_02`](https://industrialist.miraheze.org/wiki/Module:Recipes/Gas_Cryogenic_Plant) | Gas Cryogenic Plant | 100 Water-Free Gas → 55 Methane + 12 NGL + 20 Tail Gas | coolant | réfrigérant (-95 °C) non compté |  |
| [`gas_cryogenic-plant_03`](https://industrialist.miraheze.org/wiki/Module:Recipes/Gas_Cryogenic_Plant) | Gas Cryogenic Plant | 100 Water-Free Gas → 3 LNG + 10 Residue + 35 Tail Gas | coolant | réfrigérant (-160 °C) non compté |  |
| [`gas_cryogenic-plant_04`](https://industrialist.miraheze.org/wiki/Module:Recipes/Gas_Cryogenic_Plant) | Gas Cryogenic Plant | 100 Tail Gas → 50 Methane + 10 NGL + 5 Residue | coolant | réfrigérant (-115 °C) non compté |  |
| [`gas_cryogenic-plant_05`](https://industrialist.miraheze.org/wiki/Module:Recipes/Gas_Cryogenic_Plant) | Gas Cryogenic Plant | 100 Tail Gas → 50 Methane + 10 NGL + 5 Nitrogen | coolant | réfrigérant (-145 °C) non compté |  |
| [`gas_cryogenic-plant_06`](https://industrialist.miraheze.org/wiki/Module:Recipes/Gas_Cryogenic_Plant) | Gas Cryogenic Plant | 100 Methane → 7 LNG + 1 Nitrogen + 0.2 Helium | coolant | réfrigérant (-162 °C) non compté |  |
| [`gas_cryogenic-plant_07`](https://industrialist.miraheze.org/wiki/Module:Recipes/Gas_Cryogenic_Plant) | Gas Cryogenic Plant | 100 Methane → 7.5 LNG + 0.4 Helium | coolant | réfrigérant (-185 °C) non compté |  |

### Valeurs variables (dépendent d'un réglage du jeu) — 24

Le wiki donne une valeur de base et un mode (vitesse du Chemical Plant, température de vapeur, pollution…). Le moteur n'utilise ces recettes que si l'option est activée.

| Recette | Machine | Entrées → sorties | Champ | Détail | Alternatives |
|---|---|---|---|---|---|
| [`air_separation_unit_01`](https://industrialist.miraheze.org/wiki/Module:Recipes/Air_Separation_Unit) | Air Separation Unit | ∅ → 60 Liquid Nitrogen + 15 Liquid Oxygen + 3 Liquid Argon + — Residue | outputs.residue | quantité de Residue variable (mode « world_pollution ») |  |
| [`cat_assembler_01`](https://industrialist.miraheze.org/wiki/Module:Recipes/Cat_Assembler) | Cat Assembler | 31 Gasoline + 4 Electric Motor + 15 Sulfur → 1 Cat | energyMFps | énergie variable (mode « maxwell »), valeur de base 0MF |  |
| [`chemical_plant_01`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 30 Hydrogen + 10 Nitrogen → 20 Ammonia | inputs.hydrogen | quantité de Hydrogen variable (mode « plant_speed_efficency »), valeur de base 30 |  |
| [`chemical_plant_01`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 30 Hydrogen + 10 Nitrogen → 20 Ammonia | inputs.nitrogen | quantité de Nitrogen variable (mode « plant_speed_efficency »), valeur de base 10 |  |
| [`chemical_plant_01`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 30 Hydrogen + 10 Nitrogen → 20 Ammonia | outputs.ammonia | quantité de Ammonia variable (mode « plant_speed »), valeur de base 20 |  |
| [`chemical_plant_02`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 25 Ammonia + 5 Naphtha → 50 Hardened Plastic Pellets | energyMFps | énergie variable (mode « plant_speed_efficency »), valeur de base 1MMF |  |
| [`chemical_plant_02`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 25 Ammonia + 5 Naphtha → 50 Hardened Plastic Pellets | inputs.ammonia | quantité de Ammonia variable (mode « plant_speed_efficency »), valeur de base 25 |  |
| [`chemical_plant_02`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 25 Ammonia + 5 Naphtha → 50 Hardened Plastic Pellets | inputs.naphtha | quantité de Naphtha variable (mode « plant_speed_efficency »), valeur de base 5 |  |
| [`chemical_plant_02`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 25 Ammonia + 5 Naphtha → 50 Hardened Plastic Pellets | outputs.hardened-plastic-pellets | quantité de Hardened Plastic Pellets variable (mode « plant_speed »), valeur de base 50 |  |
| [`chemical_plant_03`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 90 Steam + 45 Methane → 90 Hydrogen | energyMFps | énergie variable (mode « plant_speed_efficency »), valeur de base 500kMF |  |
| [`chemical_plant_03`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 90 Steam + 45 Methane → 90 Hydrogen | inputs.steam | quantité de Steam variable (mode « plant_speed_efficency »), valeur de base 90 |  |
| [`chemical_plant_03`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 90 Steam + 45 Methane → 90 Hydrogen | inputs.methane | quantité de Methane variable (mode « plant_speed_efficency »), valeur de base 45 |  |
| [`chemical_plant_03`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 90 Steam + 45 Methane → 90 Hydrogen | outputs.hydrogen | quantité de Hydrogen variable (mode « plant_speed »), valeur de base 90 |  |
| [`chemical_plant_04`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 0.5 Yellowcake + 0.5 Hydrofluoric Acid → 1.5 Unenriched UF6 Gas | energyMFps | énergie variable (mode « plant_speed_efficency »), valeur de base 500kMF |  |
| [`chemical_plant_04`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 0.5 Yellowcake + 0.5 Hydrofluoric Acid → 1.5 Unenriched UF6 Gas | inputs.yellowcake | quantité de Yellowcake variable (mode « plant_speed_efficency »), valeur de base 0.5 |  |
| [`chemical_plant_04`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 0.5 Yellowcake + 0.5 Hydrofluoric Acid → 1.5 Unenriched UF6 Gas | inputs.hydrofluoric-acid | quantité de Hydrofluoric Acid variable (mode « plant_speed_efficency »), valeur de base 0.5 |  |
| [`chemical_plant_04`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 0.5 Yellowcake + 0.5 Hydrofluoric Acid → 1.5 Unenriched UF6 Gas | outputs.unenriched-uf6-gas | quantité de Unenriched UF6 Gas variable (mode « plant_speed »), valeur de base 1.5 |  |
| [`chemical_plant_05`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 0.5 Mixed Fissile Oxides + 0.5 Hydrochloric Acid + 0.5 Sodium Hydroxide Solution + 30 Argon → 3 Residue + 0.1 Reprocessed Uranium + 0.05 Plutonium Oxide Pellets | energyMFps | énergie variable (mode « plant_speed_efficency »), valeur de base 500kMF |  |
| [`chemical_plant_05`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 0.5 Mixed Fissile Oxides + 0.5 Hydrochloric Acid + 0.5 Sodium Hydroxide Solution + 30 Argon → 3 Residue + 0.1 Reprocessed Uranium + 0.05 Plutonium Oxide Pellets | inputs.mixed-fissile-oxides | quantité de Mixed Fissile Oxides variable (mode « plant_speed_efficency »), valeur de base 0.5 |  |
| [`chemical_plant_05`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 0.5 Mixed Fissile Oxides + 0.5 Hydrochloric Acid + 0.5 Sodium Hydroxide Solution + 30 Argon → 3 Residue + 0.1 Reprocessed Uranium + 0.05 Plutonium Oxide Pellets | inputs.hydrochloric-acid | quantité de Hydrochloric Acid variable (mode « plant_speed_efficency »), valeur de base 0.5 |  |
| [`chemical_plant_05`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 0.5 Mixed Fissile Oxides + 0.5 Hydrochloric Acid + 0.5 Sodium Hydroxide Solution + 30 Argon → 3 Residue + 0.1 Reprocessed Uranium + 0.05 Plutonium Oxide Pellets | inputs.sodium-hydroxide-solution | quantité de Sodium Hydroxide Solution variable (mode « plant_speed_efficency »), valeur de base 0.5 |  |
| [`chemical_plant_05`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 0.5 Mixed Fissile Oxides + 0.5 Hydrochloric Acid + 0.5 Sodium Hydroxide Solution + 30 Argon → 3 Residue + 0.1 Reprocessed Uranium + 0.05 Plutonium Oxide Pellets | inputs.argon | quantité de Argon variable (mode « plant_speed_efficency »), valeur de base 30 |  |
| [`chemical_plant_05`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 0.5 Mixed Fissile Oxides + 0.5 Hydrochloric Acid + 0.5 Sodium Hydroxide Solution + 30 Argon → 3 Residue + 0.1 Reprocessed Uranium + 0.05 Plutonium Oxide Pellets | outputs.residue | quantité de Residue variable (mode « plant_speed »), valeur de base 3 |  |
| [`chemical_plant_05`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 0.5 Mixed Fissile Oxides + 0.5 Hydrochloric Acid + 0.5 Sodium Hydroxide Solution + 30 Argon → 3 Residue + 0.1 Reprocessed Uranium + 0.05 Plutonium Oxide Pellets | outputs.reprocessed-uranium | quantité de Reprocessed Uranium variable (mode « plant_speed »), valeur de base 0.1 |  |
| [`chemical_plant_05`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 0.5 Mixed Fissile Oxides + 0.5 Hydrochloric Acid + 0.5 Sodium Hydroxide Solution + 30 Argon → 3 Residue + 0.1 Reprocessed Uranium + 0.05 Plutonium Oxide Pellets | outputs.plutonium-oxide-pellets | quantité de Plutonium Oxide Pellets variable (mode « plant_speed »), valeur de base 0.05 |  |
| [`chemical_plant_06`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 0.5 Deep Earth Fragment + 0.5 Sulfuric Acid → 2 Hydrofluoric Acid + 2 Residue | energyMFps | énergie variable (mode « plant_speed_efficency »), valeur de base 100kMF |  |
| [`chemical_plant_06`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 0.5 Deep Earth Fragment + 0.5 Sulfuric Acid → 2 Hydrofluoric Acid + 2 Residue | inputs.deep-earth-fragment | quantité de Deep Earth Fragment variable (mode « plant_speed_efficency »), valeur de base 0.5 |  |
| [`chemical_plant_06`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 0.5 Deep Earth Fragment + 0.5 Sulfuric Acid → 2 Hydrofluoric Acid + 2 Residue | inputs.sulfuric-acid | quantité de Sulfuric Acid variable (mode « plant_speed_efficency »), valeur de base 0.5 |  |
| [`chemical_plant_06`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 0.5 Deep Earth Fragment + 0.5 Sulfuric Acid → 2 Hydrofluoric Acid + 2 Residue | outputs.hydrofluoric-acid | quantité de Hydrofluoric Acid variable (mode « plant_speed »), valeur de base 2 |  |
| [`chemical_plant_06`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 0.5 Deep Earth Fragment + 0.5 Sulfuric Acid → 2 Hydrofluoric Acid + 2 Residue | outputs.residue | quantité de Residue variable (mode « plant_speed »), valeur de base 2 |  |
| [`chemical_plant_07`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 1 Reprocessed Uranium + 0.5 Hydrofluoric Acid → 2 Slightly Enriched UF6 Gas | energyMFps | énergie variable (mode « plant_speed_efficency »), valeur de base 100kMF |  |
| [`chemical_plant_07`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 1 Reprocessed Uranium + 0.5 Hydrofluoric Acid → 2 Slightly Enriched UF6 Gas | inputs.reprocessed-uranium | quantité de Reprocessed Uranium variable (mode « plant_speed_efficency »), valeur de base 1 |  |
| [`chemical_plant_07`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 1 Reprocessed Uranium + 0.5 Hydrofluoric Acid → 2 Slightly Enriched UF6 Gas | inputs.hydrofluoric-acid | quantité de Hydrofluoric Acid variable (mode « plant_speed_efficency »), valeur de base 0.5 |  |
| [`chemical_plant_07`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 1 Reprocessed Uranium + 0.5 Hydrofluoric Acid → 2 Slightly Enriched UF6 Gas | outputs.slightly-enriched-uf6-gas | quantité de Slightly Enriched UF6 Gas variable (mode « plant_speed »), valeur de base 2 |  |
| [`chemical_plant_08`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 1.6 Impure Boron + 0.5 Hydrochloric Acid → 2 Boric Acid + 2 Residue | energyMFps | énergie variable (mode « plant_speed_efficency »), valeur de base 250kMF |  |
| [`chemical_plant_08`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 1.6 Impure Boron + 0.5 Hydrochloric Acid → 2 Boric Acid + 2 Residue | inputs.impure-boron | quantité de Impure Boron variable (mode « plant_speed_efficency »), valeur de base 1.6 |  |
| [`chemical_plant_08`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 1.6 Impure Boron + 0.5 Hydrochloric Acid → 2 Boric Acid + 2 Residue | inputs.hydrochloric-acid | quantité de Hydrochloric Acid variable (mode « plant_speed_efficency »), valeur de base 0.5 |  |
| [`chemical_plant_08`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 1.6 Impure Boron + 0.5 Hydrochloric Acid → 2 Boric Acid + 2 Residue | outputs.boric-acid | quantité de Boric Acid variable (mode « plant_speed »), valeur de base 2 |  |
| [`chemical_plant_08`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 1.6 Impure Boron + 0.5 Hydrochloric Acid → 2 Boric Acid + 2 Residue | outputs.residue | quantité de Residue variable (mode « plant_speed »), valeur de base 2 |  |
| [`chemical_plant_09`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 1.6 Impure Boron + 0.35 Sulfuric Acid → 2 Boric Acid + 2 Residue | energyMFps | énergie variable (mode « plant_speed_efficency »), valeur de base 250kMF |  |
| [`chemical_plant_09`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 1.6 Impure Boron + 0.35 Sulfuric Acid → 2 Boric Acid + 2 Residue | inputs.impure-boron | quantité de Impure Boron variable (mode « plant_speed_efficency »), valeur de base 1.6 |  |
| [`chemical_plant_09`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 1.6 Impure Boron + 0.35 Sulfuric Acid → 2 Boric Acid + 2 Residue | inputs.sulfuric-acid | quantité de Sulfuric Acid variable (mode « plant_speed_efficency »), valeur de base 0.35 |  |
| [`chemical_plant_09`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 1.6 Impure Boron + 0.35 Sulfuric Acid → 2 Boric Acid + 2 Residue | outputs.boric-acid | quantité de Boric Acid variable (mode « plant_speed »), valeur de base 2 |  |
| [`chemical_plant_09`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 1.6 Impure Boron + 0.35 Sulfuric Acid → 2 Boric Acid + 2 Residue | outputs.residue | quantité de Residue variable (mode « plant_speed »), valeur de base 2 |  |
| [`chemical_plant_10`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 2 Shallow Earth Fragment + 6 Hydrochloric Acid → 3 Phosphorus Oxychloride + 2 Residue | energyMFps | énergie variable (mode « plant_speed_efficency »), valeur de base 1MMF |  |
| [`chemical_plant_10`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 2 Shallow Earth Fragment + 6 Hydrochloric Acid → 3 Phosphorus Oxychloride + 2 Residue | inputs.shallow-earth-fragment | quantité de Shallow Earth Fragment variable (mode « plant_speed_efficency »), valeur de base 2 |  |
| [`chemical_plant_10`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 2 Shallow Earth Fragment + 6 Hydrochloric Acid → 3 Phosphorus Oxychloride + 2 Residue | inputs.hydrochloric-acid | quantité de Hydrochloric Acid variable (mode « plant_speed_efficency »), valeur de base 6 |  |
| [`chemical_plant_10`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 2 Shallow Earth Fragment + 6 Hydrochloric Acid → 3 Phosphorus Oxychloride + 2 Residue | outputs.phosphorus-oxychloride | quantité de Phosphorus Oxychloride variable (mode « plant_speed »), valeur de base 3 |  |
| [`chemical_plant_10`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 2 Shallow Earth Fragment + 6 Hydrochloric Acid → 3 Phosphorus Oxychloride + 2 Residue | outputs.residue | quantité de Residue variable (mode « plant_speed »), valeur de base 2 |  |
| [`chemical_plant_11`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 1.5 Phosphorus Oxychloride + 1.5 Ethanol + 90 Steam → 1 Tributyl Phosphate + 1 Hydrochloric Acid | energyMFps | énergie variable (mode « plant_speed_efficency »), valeur de base 1.1MMF |  |
| [`chemical_plant_11`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 1.5 Phosphorus Oxychloride + 1.5 Ethanol + 90 Steam → 1 Tributyl Phosphate + 1 Hydrochloric Acid | inputs.phosphorus-oxychloride | quantité de Phosphorus Oxychloride variable (mode « plant_speed_efficency »), valeur de base 1.5 |  |
| [`chemical_plant_11`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 1.5 Phosphorus Oxychloride + 1.5 Ethanol + 90 Steam → 1 Tributyl Phosphate + 1 Hydrochloric Acid | inputs.ethanol | quantité de Ethanol variable (mode « plant_speed_efficency »), valeur de base 1.5 |  |
| [`chemical_plant_11`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 1.5 Phosphorus Oxychloride + 1.5 Ethanol + 90 Steam → 1 Tributyl Phosphate + 1 Hydrochloric Acid | inputs.steam | quantité de Steam variable (mode « plant_speed_efficency »), valeur de base 90 |  |
| [`chemical_plant_11`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 1.5 Phosphorus Oxychloride + 1.5 Ethanol + 90 Steam → 1 Tributyl Phosphate + 1 Hydrochloric Acid | outputs.tributyl-phosphate | quantité de Tributyl Phosphate variable (mode « plant_speed »), valeur de base 1 |  |
| [`chemical_plant_11`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 1.5 Phosphorus Oxychloride + 1.5 Ethanol + 90 Steam → 1 Tributyl Phosphate + 1 Hydrochloric Acid | outputs.hydrochloric-acid | quantité de Hydrochloric Acid variable (mode « plant_speed »), valeur de base 1 |  |
| [`chemical_plant_12`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 0.05 Enriched UF6 Gas + 90 Steam + 1 Tributyl Phosphate → 0.05 Enriched UO2 Pellets + 5 Residue | energyMFps | énergie variable (mode « plant_speed_efficency »), valeur de base 2MMF |  |
| [`chemical_plant_12`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 0.05 Enriched UF6 Gas + 90 Steam + 1 Tributyl Phosphate → 0.05 Enriched UO2 Pellets + 5 Residue | inputs.enriched-uf6-gas | quantité de Enriched UF6 Gas variable (mode « plant_speed_efficency »), valeur de base 0.05 |  |
| [`chemical_plant_12`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 0.05 Enriched UF6 Gas + 90 Steam + 1 Tributyl Phosphate → 0.05 Enriched UO2 Pellets + 5 Residue | inputs.steam | quantité de Steam variable (mode « plant_speed_efficency »), valeur de base 90 |  |
| [`chemical_plant_12`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 0.05 Enriched UF6 Gas + 90 Steam + 1 Tributyl Phosphate → 0.05 Enriched UO2 Pellets + 5 Residue | inputs.tributyl-phosphate | quantité de Tributyl Phosphate variable (mode « plant_speed_efficency »), valeur de base 1 |  |
| [`chemical_plant_12`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 0.05 Enriched UF6 Gas + 90 Steam + 1 Tributyl Phosphate → 0.05 Enriched UO2 Pellets + 5 Residue | outputs.enriched-uo2-pellets | quantité de Enriched UO2 Pellets variable (mode « plant_speed »), valeur de base 0.05 |  |
| [`chemical_plant_12`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 0.05 Enriched UF6 Gas + 90 Steam + 1 Tributyl Phosphate → 0.05 Enriched UO2 Pellets + 5 Residue | outputs.residue | quantité de Residue variable (mode « plant_speed »), valeur de base 5 |  |
| [`chemical_plant_13`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 0.02 Enriched UF6 Gas + 90 Steam + 4 Hydrogen → 0.01 Enriched UO2 Pellets + 5 Residue | energyMFps | énergie variable (mode « plant_speed_efficency »), valeur de base 2.5MMF |  |
| [`chemical_plant_13`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 0.02 Enriched UF6 Gas + 90 Steam + 4 Hydrogen → 0.01 Enriched UO2 Pellets + 5 Residue | inputs.enriched-uf6-gas | quantité de Enriched UF6 Gas variable (mode « plant_speed_efficency »), valeur de base 0.02 |  |
| [`chemical_plant_13`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 0.02 Enriched UF6 Gas + 90 Steam + 4 Hydrogen → 0.01 Enriched UO2 Pellets + 5 Residue | inputs.steam | quantité de Steam variable (mode « plant_speed_efficency »), valeur de base 90 |  |
| [`chemical_plant_13`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 0.02 Enriched UF6 Gas + 90 Steam + 4 Hydrogen → 0.01 Enriched UO2 Pellets + 5 Residue | inputs.hydrogen | quantité de Hydrogen variable (mode « plant_speed_efficency »), valeur de base 4 |  |
| [`chemical_plant_13`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 0.02 Enriched UF6 Gas + 90 Steam + 4 Hydrogen → 0.01 Enriched UO2 Pellets + 5 Residue | outputs.enriched-uo2-pellets | quantité de Enriched UO2 Pellets variable (mode « plant_speed »), valeur de base 0.01 |  |
| [`chemical_plant_13`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 0.02 Enriched UF6 Gas + 90 Steam + 4 Hydrogen → 0.01 Enriched UO2 Pellets + 5 Residue | outputs.residue | quantité de Residue variable (mode « plant_speed »), valeur de base 5 |  |
| [`chemical_plant_14`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 14 Sulfur Trioxide + 11 Distilled Water + 70 Argon → 11 Sulfuric Acid + 2 Residue | energyMFps | énergie variable (mode « plant_speed_efficency »), valeur de base 1.5MMF |  |
| [`chemical_plant_14`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 14 Sulfur Trioxide + 11 Distilled Water + 70 Argon → 11 Sulfuric Acid + 2 Residue | inputs.sulfur-trioxide | quantité de Sulfur Trioxide variable (mode « plant_speed_efficency »), valeur de base 14 |  |
| [`chemical_plant_14`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 14 Sulfur Trioxide + 11 Distilled Water + 70 Argon → 11 Sulfuric Acid + 2 Residue | inputs.distilled-water | quantité de Distilled Water variable (mode « plant_speed_efficency »), valeur de base 11 |  |
| [`chemical_plant_14`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 14 Sulfur Trioxide + 11 Distilled Water + 70 Argon → 11 Sulfuric Acid + 2 Residue | inputs.argon | quantité de Argon variable (mode « plant_speed_efficency »), valeur de base 70 |  |
| [`chemical_plant_14`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 14 Sulfur Trioxide + 11 Distilled Water + 70 Argon → 11 Sulfuric Acid + 2 Residue | outputs.sulfuric-acid | quantité de Sulfuric Acid variable (mode « plant_speed »), valeur de base 11 |  |
| [`chemical_plant_14`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 14 Sulfur Trioxide + 11 Distilled Water + 70 Argon → 11 Sulfuric Acid + 2 Residue | outputs.residue | quantité de Residue variable (mode « plant_speed »), valeur de base 2 |  |
| [`chemical_plant_15`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 20 Chlorine + 20 Hydrogen + 10 Distilled Water + 20 Argon → 10 Hydrochloric Acid | energyMFps | énergie variable (mode « plant_speed_efficency »), valeur de base 1.5MMF |  |
| [`chemical_plant_15`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 20 Chlorine + 20 Hydrogen + 10 Distilled Water + 20 Argon → 10 Hydrochloric Acid | inputs.chlorine | quantité de Chlorine variable (mode « plant_speed_efficency »), valeur de base 20 |  |
| [`chemical_plant_15`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 20 Chlorine + 20 Hydrogen + 10 Distilled Water + 20 Argon → 10 Hydrochloric Acid | inputs.hydrogen | quantité de Hydrogen variable (mode « plant_speed_efficency »), valeur de base 20 |  |
| [`chemical_plant_15`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 20 Chlorine + 20 Hydrogen + 10 Distilled Water + 20 Argon → 10 Hydrochloric Acid | inputs.distilled-water | quantité de Distilled Water variable (mode « plant_speed_efficency »), valeur de base 10 |  |
| [`chemical_plant_15`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 20 Chlorine + 20 Hydrogen + 10 Distilled Water + 20 Argon → 10 Hydrochloric Acid | inputs.argon | quantité de Argon variable (mode « plant_speed_efficency »), valeur de base 20 |  |
| [`chemical_plant_15`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Plant) | Chemical Plant | 20 Chlorine + 20 Hydrogen + 10 Distilled Water + 20 Argon → 10 Hydrochloric Acid | outputs.hydrochloric-acid | quantité de Hydrochloric Acid variable (mode « plant_speed »), valeur de base 10 |  |
| [`gas_compressor_01`](https://industrialist.miraheze.org/wiki/Module:Recipes/Gas_Compressor) | Gas Compressor | 30 Nitrogen → 3 Pressurized Nitrogen | energyMFps | énergie variable selon la température du gaz |  |
| [`gas_compressor_02`](https://industrialist.miraheze.org/wiki/Module:Recipes/Gas_Compressor) | Gas Compressor | 30 Hydrogen → 3 Pressurized Hydrogen | energyMFps | énergie variable selon la température du gaz |  |
| [`gas_compressor_03`](https://industrialist.miraheze.org/wiki/Module:Recipes/Gas_Compressor) | Gas Compressor | 30 Helium → 3 Pressurized Helium | energyMFps | énergie variable selon la température du gaz |  |
| [`logic_assembler_01`](https://industrialist.miraheze.org/wiki/Module:Recipes/Logic_Assembler) | Logic Assembler | 3 Logic Plate + 12 Copper Wire + 3 Semiconductor + 6 Gold Wire → 1 2x Microchip | durationS | durée variable (mode « semi-random ») |  |
| [`turbo_expander_01`](https://industrialist.miraheze.org/wiki/Module:Recipes/Turbo_Expander) | Turbo Expander | 12 Pressurized Nitrogen → 120 Nitrogen | energyMFps | énergie variable selon la température du gaz |  |
| [`turbo_expander_02`](https://industrialist.miraheze.org/wiki/Module:Recipes/Turbo_Expander) | Turbo Expander | 12 Pressurized Hydrogen → 120 Hydrogen | energyMFps | énergie variable selon la température du gaz |  |
| [`turbo_expander_03`](https://industrialist.miraheze.org/wiki/Module:Recipes/Turbo_Expander) | Turbo Expander | 12 Pressurized Helium → 120 Helium | energyMFps | énergie variable selon la température du gaz |  |

### Valeurs approximatives — 16

| Recette | Machine | Entrées → sorties | Champ | Détail | Alternatives |
|---|---|---|---|---|---|
| [`alloyer_01`](https://industrialist.miraheze.org/wiki/Module:Recipes/Alloyer) | Alloyer | 4 Iron Ingot + 2 Aluminium Ingot + 200 Steam → 2 Molten Ferroaluminium Alloy | durationS | durée variable (mode « steam_temperature »), valeur de base 10 s |  |
| [`alloyer_02`](https://industrialist.miraheze.org/wiki/Module:Recipes/Alloyer) | Alloyer | 1 Gold Ingot + 2 Aluminium Ingot + 200 Steam → 2 Molten Purple Gold | durationS | durée variable (mode « steam_temperature »), valeur de base 10 s |  |
| [`alloyer_03`](https://industrialist.miraheze.org/wiki/Module:Recipes/Alloyer) | Alloyer | 6 Copper Ingot + 3 Zinc + 200 Steam → 9 Liquid Brass | durationS | durée variable (mode « steam_temperature »), valeur de base 10 s |  |
| [`coal_liquefaction_plant_01`](https://industrialist.miraheze.org/wiki/Module:Recipes/Coal_Liquefaction_Plant) | Coal Liquefaction Plant | 40 Coal + 10 Crude Oil + 200 Steam → 10 Residue + 40 Heavy Oil + 30 Light Oil | durationS | durée variable (mode « steam_temperature »), valeur de base 10 s |  |
| [`gas_cryogenic-plant_01`](https://industrialist.miraheze.org/wiki/Module:Recipes/Gas_Cryogenic_Plant) | Gas Cryogenic Plant | 100 Water-Free Gas → 15 Methane + 1 Nitrogen + 44 Tail Gas | energyMFps | refroidisseur intégré non compté |  |
| [`industrial_drill_01`](https://industrialist.miraheze.org/wiki/Module:Recipes/Industrial_Drill) | Industrial Drill | 720 Steam → 40 Raw Iron | outputs.raw-iron | quantité de Raw Iron variable (mode « steam_temperature »), valeur de base 40 |  |
| [`industrial_drill_02`](https://industrialist.miraheze.org/wiki/Module:Recipes/Industrial_Drill) | Industrial Drill | 720 Steam → 40 Raw Copper | outputs.raw-copper | quantité de Raw Copper variable (mode « steam_temperature »), valeur de base 40 |  |
| [`industrial_drill_03`](https://industrialist.miraheze.org/wiki/Module:Recipes/Industrial_Drill) | Industrial Drill | 720 Steam → 2 Bauxite Residue | outputs.bauxite-residue | quantité de Bauxite Residue variable (mode « steam_temperature »), valeur de base 2 |  |
| [`steam_cracking_plant_01`](https://industrialist.miraheze.org/wiki/Module:Recipes/Steam_Cracking_Plant) | Steam Cracking Plant | 2 Crude Oil + 150 Steam → 2 Paraxylene + 3 Ethylene | durationS | durée variable (mode « steam_temperature »), valeur de base 3 s |  |
| [`steam_cracking_plant_02`](https://industrialist.miraheze.org/wiki/Module:Recipes/Steam_Cracking_Plant) | Steam Cracking Plant | 15 Light Oil + 150 Steam → 12 Crude Diesel + 3 Residue | durationS | durée variable (mode « steam_temperature »), valeur de base 3 s |  |
| [`steam_cracking_plant_03`](https://industrialist.miraheze.org/wiki/Module:Recipes/Steam_Cracking_Plant) | Steam Cracking Plant | 20 Heavy Oil + 150 Steam → 12 Light Oil + 8 Residue | durationS | durée variable (mode « steam_temperature »), valeur de base 3 s |  |
| [`steam_cracking_plant_06`](https://industrialist.miraheze.org/wiki/Module:Recipes/Steam_Cracking_Plant) | Steam Cracking Plant | 12 NGL + 150 Steam → 12 Ethylene + 12 Hydrogen | durationS | durée variable (mode « steam_temperature »), valeur de base 3 s |  |
| [`tree_01`](https://industrialist.miraheze.org/wiki/Tree) | Tree | ∅ → 2 Oak Log | durationS | « 0% - 5% (Normal) → ~363s (Normal) » : valeur arrondie (~) et dépendante de la pollution |  |
| [`water_treatment_plant_01`](https://industrialist.miraheze.org/wiki/Module:Recipes/Water_Treatment_Plant) | Water Treatment Plant | 64 Water + 90 Steam → 64 Distilled Water | inputs.water | quantité de Water variable (mode « steam_temperature »), valeur de base 64 |  |
| [`water_treatment_plant_01`](https://industrialist.miraheze.org/wiki/Module:Recipes/Water_Treatment_Plant) | Water Treatment Plant | 64 Water + 90 Steam → 64 Distilled Water | inputs.steam | quantité de Steam variable (mode « steam_temperature »), valeur de base 90 |  |
| [`water_treatment_plant_01`](https://industrialist.miraheze.org/wiki/Module:Recipes/Water_Treatment_Plant) | Water Treatment Plant | 64 Water + 90 Steam → 64 Distilled Water | outputs.distilled-water | quantité de Distilled Water variable (mode « steam_temperature »), valeur de base 64 |  |
| [`water_treatment_plant_02`](https://industrialist.miraheze.org/wiki/Module:Recipes/Water_Treatment_Plant) | Water Treatment Plant | 64 Condensate + 90 Steam → 64 Distilled Water | inputs.condensate | quantité de Condensate variable (mode « steam_temperature »), valeur de base 64 |  |
| [`water_treatment_plant_02`](https://industrialist.miraheze.org/wiki/Module:Recipes/Water_Treatment_Plant) | Water Treatment Plant | 64 Condensate + 90 Steam → 64 Distilled Water | inputs.steam | quantité de Steam variable (mode « steam_temperature »), valeur de base 90 |  |
| [`water_treatment_plant_02`](https://industrialist.miraheze.org/wiki/Module:Recipes/Water_Treatment_Plant) | Water Treatment Plant | 64 Condensate + 90 Steam → 64 Distilled Water | outputs.distilled-water | quantité de Distilled Water variable (mode « steam_temperature »), valeur de base 64 |  |
| [`water_treatment_plant_03`](https://industrialist.miraheze.org/wiki/Module:Recipes/Water_Treatment_Plant) | Water Treatment Plant | 64 Contaminated Water + 90 Steam → 64 Distilled Water | inputs.contaminated-water | quantité de Contaminated Water variable (mode « steam_temperature »), valeur de base 64 |  |
| [`water_treatment_plant_03`](https://industrialist.miraheze.org/wiki/Module:Recipes/Water_Treatment_Plant) | Water Treatment Plant | 64 Contaminated Water + 90 Steam → 64 Distilled Water | inputs.steam | quantité de Steam variable (mode « steam_temperature »), valeur de base 90 |  |
| [`water_treatment_plant_03`](https://industrialist.miraheze.org/wiki/Module:Recipes/Water_Treatment_Plant) | Water Treatment Plant | 64 Contaminated Water + 90 Steam → 64 Distilled Water | outputs.distilled-water | quantité de Distilled Water variable (mode « steam_temperature »), valeur de base 64 |  |

### Valeurs sans source fiable — 3

| Recette | Machine | Entrées → sorties | Champ | Détail | Alternatives |
|---|---|---|---|---|---|
| [`chemical_reactor_07`](https://industrialist.miraheze.org/wiki/Module:Recipes/Chemical_Reactor) | Chemical Reactor | 5 Microchip Scrap + 7 Sulfuric Acid + 20 Distilled Water → 1 Gold Ingot | inputs.sulfuric-acid | Sulfuric Acid apparaît deux fois ; quantités additionnées |  |
| [`heat_exchanger_01`](https://industrialist.miraheze.org/wiki/Module:Recipes/Heat_Exchanger) | Heat Exchanger | 800 Distilled Water → 400 Distilled Water + 12000 High Pressure Steam | inputs.distilled-water | Distilled Water apparaît deux fois ; quantités additionnées |  |
| [`vertical_heat_exchanger_01`](https://industrialist.miraheze.org/wiki/Module:Recipes/Vertical_Heat_Exchanger) | Vertical Heat Exchanger | 800 Distilled Water → 400 Distilled Water + 12000 High Pressure Steam | inputs.distilled-water | Distilled Water apparaît deux fois ; quantités additionnées |  |

## Machines

| Machine | Champ | Raison | Détail | Alternatives |
|---|---|---|---|---|
| [Advanced Diesel Refinery](https://industrialist.miraheze.org/wiki/Advanced_Diesel_Refinery) | unlockedBy | manquant | aucun nœud de recherche ne la débloque (ni RS/Data, ni infobox) |  |
| [Advanced Electric Furnace](https://industrialist.miraheze.org/wiki/Advanced_Electric_Furnace) | unlockedBy | manquant | aucun nœud de recherche ne la débloque (ni RS/Data, ni infobox) |  |
| [American Oil Rig](https://industrialist.miraheze.org/wiki/American_Oil_Rig) | unlockedBy | manquant | aucun nœud de recherche ne la débloque (ni RS/Data, ni infobox) |  |
| [Cat Assembler](https://industrialist.miraheze.org/wiki/Cat_Assembler) | unlockedBy | manquant | aucun nœud de recherche ne la débloque (ni RS/Data, ni infobox) |  |
| [Chemical Plant](https://industrialist.miraheze.org/wiki/Chemical_Plant) | pollutionPerHour | variable | Pollution : "Depends on recipes" |  |
| [Diesel Engine Flywheel](https://industrialist.miraheze.org/wiki/Diesel_Engine_Flywheel) | unlockedBy | contradiction | débloquée par plusieurs nœuds : Modular Diesel Engines, Modular Diesel Engines | "modular-diesel-engines" ([miraheze](https://industrialist.miraheze.org/wiki/Module:RS/Data)) |
| [Fancy Coal Drill](https://industrialist.miraheze.org/wiki/Fancy_Coal_Drill) | unlockedBy | manquant | aucun nœud de recherche ne la débloque (ni RS/Data, ni infobox) |  |
| [Foundry](https://industrialist.miraheze.org/wiki/Foundry) | pollutionPerHour | approximatif | plage 0.05-0.29%/h |  |
| [Gas Burner](https://industrialist.miraheze.org/wiki/Gas_Burner) | pollutionPerHour | approximatif | plage 0-0.173%/h |  |
| [Gas Condenser](https://industrialist.miraheze.org/wiki/Gas_Condenser) | pollutionPerHour | variable | Pollution : "TBA" |  |
| [Gasoline Generator](https://industrialist.miraheze.org/wiki/Gasoline_Generator) | pollutionPerHour | approximatif | plage 0.02-6.48%/h |  |
| [Industrial Drill](https://industrialist.miraheze.org/wiki/Industrial_Drill) | unlockedBy | manquant | aucun nœud de recherche ne la débloque (ni RS/Data, ni infobox) |  |
| [Industrial Press](https://industrialist.miraheze.org/wiki/Industrial_Press) | unlockedBy | manquant | aucun nœud de recherche ne la débloque (ni RS/Data, ni infobox) |  |
| [Large Diesel Engine](https://industrialist.miraheze.org/wiki/Large_Diesel_Engine) | pollutionPerHour | approximatif | plage 0.648 - 0.432%/h |  |
| [Liquid Burner](https://industrialist.miraheze.org/wiki/Liquid_Burner) | unlockedBy | contradiction | RS/Data : « Liquid Burner (dump) » ; infobox : « Liquid Burner (Dump) » | "Liquid Burner (Dump)" ([miraheze](https://industrialist.miraheze.org/wiki/Liquid_Burner)) |
| [OG Oil Rig](https://industrialist.miraheze.org/wiki/OG_Oil_Rig) | unlockedBy | manquant | aucun nœud de recherche ne la débloque (ni RS/Data, ni infobox) |  |
| [Residue Refinery](https://industrialist.miraheze.org/wiki/Residue_Refinery) | unlockedBy | manquant | aucun nœud de recherche ne la débloque (ni RS/Data, ni infobox) |  |
| [Sand Excavator](https://industrialist.miraheze.org/wiki/Sand_Excavator) | unlockedBy | manquant | aucun nœud de recherche ne la débloque (ni RS/Data, ni infobox) |  |
| [Scrubber](https://industrialist.miraheze.org/wiki/Scrubber) | pollutionPerHour | variable | Pollution : "Depends on input" |  |
| [Soil Excavator](https://industrialist.miraheze.org/wiki/Soil_Excavator) | unlockedBy | manquant | aucun nœud de recherche ne la débloque (ni RS/Data, ni infobox) |  |
| [Uranium Drill](https://industrialist.miraheze.org/wiki/Uranium_Drill) | unlockedBy | manquant | aucun nœud de recherche ne la débloque (ni RS/Data, ni infobox) |  |

**Variantes et éditions limitées** (12) : Advanced Diesel Refinery (variante de Diesel Refinery) [Limited] ; Advanced Electric Furnace (variante de Electric Furnace) [Limited] ; American Oil Rig (variante de Oil Rig) [Limited] ; Cat Assembler [Limited] ; Fancy Coal Drill (variante de Coal Drill) [Limited] ; Flag (variante de flag) ; Metal Sign (variante de decoration) ; OG Oil Rig (variante de Oil Rig) [Limited] ; Residue Refinery [Limited] ; Sand Excavator [Limited] ; Soil Excavator [Limited] ; Uranium Drill (variante de Iron Drill) [Limited].
La façon dont elles se débloquent en jeu n'est pas précisée par le wiki ; à confirmer.

## Arbre de recherche

| Nœud | Catégorie | Champ | Détail |
|---|---|---|---|
| Firebox | Energy | requires | 2 parents ; règle « tous requis » déduite d'une capture du jeu (Oil Fracking), le wiki ne la précise pas (parents : Boiler, Turbines) |
| Gas Turbines | Energy | requires | 3 parents ; règle « tous requis » déduite d'une capture du jeu (Oil Fracking), le wiki ne la précise pas (parents : Large Diesel Engine, Modular Diesel Engines, Gas Burner) |
| HV Battery | Energy | requires | 2 parents ; règle « tous requis » déduite d'une capture du jeu (Oil Fracking), le wiki ne la précise pas (parents : Double MV Battery, High Capacity Infrastructure) |
| HV battery MK2 | Energy | requires | 2 parents ; règle « tous requis » déduite d'une capture du jeu (Oil Fracking), le wiki ne la précise pas (parents : HV Battery, Extreme Capacity Infrastructure) |
| Large Scale Power Production | Energy | requires | 3 parents ; règle « tous requis » déduite d'une capture du jeu (Oil Fracking), le wiki ne la précise pas (parents : Large Diesel Engine, Modular Diesel Engines, Gas Burner) |
| Large Turbines | Energy | requires | 2 parents ; règle « tous requis » déduite d'une capture du jeu (Oil Fracking), le wiki ne la précise pas (parents : Boiler, Turbines) |
| MV Battery | Energy | requires | 2 parents ; règle « tous requis » déduite d'une capture du jeu (Oil Fracking), le wiki ne la précise pas (parents : Medium Capacity Infrastructure, Rusty Battery) |
| Nuclear Power Plant | Energy | requires | 2 parents ; règle « tous requis » déduite d'une capture du jeu (Oil Fracking), le wiki ne la précise pas (parents : Coal Power Plant, Modular Turbines) |
| Air Separation Unit | Production | requires | 2 parents ; règle « tous requis » déduite d'une capture du jeu (Oil Fracking), le wiki ne la précise pas (parents : Advanced Cryogenics, Plastic Molding) |
| Blast Furnace MK2 | Production | requires | 2 parents ; règle « tous requis » déduite d'une capture du jeu (Oil Fracking), le wiki ne la précise pas (parents : Press MK2, Roller MK2) |
| Chemical Reactor | Production | requires | 2 parents ; règle « tous requis » déduite d'une capture du jeu (Oil Fracking), le wiki ne la précise pas (parents : Industrial Diesel Refining, Advanced Oil Refining) |
| Gold Acid Refinery | Production | requires | 2 parents ; règle « tous requis » déduite d'une capture du jeu (Oil Fracking), le wiki ne la précise pas (parents : Alloyer, Pressurized Water Filter) |
| Gold Refining | Production | requires | 2 parents ; règle « tous requis » déduite d'une capture du jeu (Oil Fracking), le wiki ne la précise pas (parents : Industrial Electric Furnace, Industrial Roller) |
| Grinder MK2 | Production | requires | 2 parents ; règle « tous requis » déduite d'une capture du jeu (Oil Fracking), le wiki ne la précise pas (parents : Press MK2, Roller MK2) |
| Large Oil Rig | Production | requires | 2 parents ; règle « tous requis » déduite d'une capture du jeu (Oil Fracking), le wiki ne la précise pas (parents : Oil Fracking, Gas Refining) |
| Lithium | Production | requires | 2 parents ; règle « tous requis » déduite d'une capture du jeu (Oil Fracking), le wiki ne la précise pas (parents : Gold Refining, Gold Acid Refinery) |
| Logic Assembler | Production | requires | 3 parents ; règle « tous requis » déduite d'une capture du jeu (Oil Fracking), le wiki ne la précise pas (parents : Charger, Precision Assembler, Advanced Assembler) |
| Mineshaft Drill | Production | requires | 3 parents ; règle « tous requis » déduite d'une capture du jeu (Oil Fracking), le wiki ne la précise pas (parents : Advanced Copper Extraction, Advanced Coal Extraction, Steel) |
| Oil Extraction | Production | requires | 2 parents ; règle « tous requis » déduite d'une capture du jeu (Oil Fracking), le wiki ne la précise pas (parents : Coal Extracting, Water Pump) |
| Oil Fracking | Production | requires | 2 parents ; règle « tous requis » déduite d'une capture du jeu (Oil Fracking), le wiki ne la précise pas (parents : Quarry, Industrial Diesel Refining) |
| Ore Enrichment Facility | Production | requires | 2 parents ; règle « tous requis » déduite d'une capture du jeu (Oil Fracking), le wiki ne la précise pas (parents : Electrolysis Plant, Foundry) |
| Radioactive Waste Storage | Production | requires | 2 parents ; règle « tous requis » déduite d'une capture du jeu (Oil Fracking), le wiki ne la précise pas (parents : Mineshaft Drill, Concrete Production) |
| Research Station 4 | Production | requires | 2 parents ; règle « tous requis » déduite d'une capture du jeu (Oil Fracking), le wiki ne la précise pas (parents : Gold Refining, Gold Acid Refinery) |
| Better Intersection Pipes | Utility | requires | 2 parents ; règle « tous requis » déduite d'une capture du jeu (Oil Fracking), le wiki ne la précise pas (parents : Intersection Pipes, Better Fluid Pipes) |
| Better Item Pipes | Utility | children | enfant « Better Intersecction Pipes » introuvable dans RS/Data |

## Items

| Item | Champ | Raison | Détail |
|---|---|---|---|
| 2x Microchip | researchValue | approximatif | plage « 1-300 » |
| 8x Microchip | researchValue | approximatif | plage « 1-300 » |

**Items sans aucune recette de production** (7) : Deep Earth Fragment, Low Pressure Steam, Medium Earth Fragment, Microchip Scrap, Raw Uranium, Raw Zirconium, Spent Fuel.
Le moteur les signalera comme « source inconnue » s'ils apparaissent dans une chaîne.

<!-- extension:debut -->
## Extension : énergie, logistique, RP, monde

Lu dans le cache du 2026-12-17 : 87 bâtiments d'énergie, 45 pièces de tuyauterie, 6 silos, 5 dépôts, formules RP et faits du monde. Ports relevés en jeu : **97** bâtiment(s) (voir RELEVES.md).

Toutes les formules et tous les faits attendus ont été reconnus.

**Relevés en jeu appliqués** (source « jeu », 2026-10-12 ; prioritaires sur le wiki) :

| Élément | Champ | Wiki | Relevé en jeu |
|---|---|---|---|
| LV Pole | portée (tuiles) | 10 | **10.5** |
| MV Pole | portée (tuiles) | — | **10.5** |
| Advanced MV Pole | portée (tuiles) | 8 | **10.5** |
| Small MV Pole | portée (tuiles) | — | **10.5** |
| HMVT | portée (tuiles) | 22 | **22** |
| Gold Fluid Storage Silo | capacité | — | **1000000 L** |
| Gold Item Storage Silo | capacité | — | **1000000 unités** |
| Huge Truck Depot | durée d'un cycle de vente (s) | 80 | **80** (confirmé) |
| Large Liquid Truck Depot | durée d'un cycle de vente (s) | 80 | **80** (confirmé) |
| Liquid Truck Depot | durée d'un cycle de vente (s) | 80 | **80** (confirmé) |
| Medium Fluid Storage Silo | capacité | — | **3000 L** |
| Medium Item Storage Silo | capacité | — | **5000 unités** |
| Small Fluid Storage Silo | capacité | — | **500 L** |
| Small Item Storage Silo | capacité | — | **250 unités** |
| Van Depot | durée d'un cycle de vente (s) | 80 | **80** (confirmé) |
| Recherche | acquises d'office dans un nouveau monde | — | **transportation, truck-depot** |
| Research Station3 | deux fois le même item | contradiction sur le wiki | **accepté, avec la pénalité de 30 %** |
| Grille de construction | 1 case | — | **2 studs = 1 Short Pipe ; une case entière (un Short Pipe) ; pas de demi-case** |
| Grille de construction | rotations | — | **4 : quarts de tour seulement, pour tous les bâtiments : pas de 45° (d'où les pièces Light et Inclined Light)** |

**Reste à vérifier :**

| Élément | Champ | Raison | Détail |
|---|---|---|---|
| Coal Power Plant | énergie · input | variable | valeur du wiki non lisible telle quelle : « Varies » |
| Diesel Engine Generator | énergie · output | variable | valeur du wiki non lisible telle quelle : « Depends » |
| Diesel Generator | énergie · output | approximatif | puissance variable (météo, heure, vapeur ou combustible) : 55.2kMF/s-90kMF/s |
| Electric Water Heater | énergie · input | variable | valeur du wiki non lisible telle quelle : « Varies » |
| Electric Water Heater | énergie · capacity | non-sourcé | valeur du wiki non lisible telle quelle : « 6MMF (MV) 10MMF (HV) » |
| Gas Turbine Generator | énergie · output | variable | valeur du wiki non lisible telle quelle : « Varies » |
| Gas Turbine Generator | énergie · input | variable | valeur du wiki non lisible telle quelle : « Varies » |
| Gasoline Generator | énergie · output | approximatif | puissance variable (météo, heure, vapeur ou combustible) : 12kMF/s-100kMF/s |
| Large Diesel Engine | énergie · output | approximatif | puissance variable (météo, heure, vapeur ou combustible) : 5MMF/s - 6MMF/s |
| Large Turbine | énergie · output | approximatif | puissance variable (météo, heure, vapeur ou combustible) : 1kMF/s - 515.096kMF/s — courbe température → puissance disponible (41 points, 0 à 400 °C) |
| Nuclear Power Plant | énergie · input | variable | valeur du wiki non lisible telle quelle : « Varies (HV/MV) » |
| Nuclear Power Plant | énergie · capacity | non-sourcé | valeur du wiki non lisible telle quelle : « 100MMF (HV) ⚡2MMF (MV) » |
| Resistor | énergie · capacity | non-sourcé | valeur du wiki non lisible telle quelle : « 550kMF* » |
| Solar Farm1 | énergie · output | approximatif | puissance variable (météo, heure, vapeur ou combustible) : 0MF/s - 664.1kMF/s |
| Solar Panel | énergie · output | approximatif | puissance variable (météo, heure, vapeur ou combustible) : 120MF/s - 240MF/s |
| Solar Panel2 | énergie · output | approximatif | puissance variable (météo, heure, vapeur ou combustible) : 0MF/s - 5kMF/s |
| Solar Panel3 | énergie · output | approximatif | puissance variable (météo, heure, vapeur ou combustible) : 0MF/s - 29.7kMF/s |
| Steam Turbine | énergie · output | approximatif | puissance variable (météo, heure, vapeur ou combustible) : 432MF/s - 9.36kMF/s |
| Turbine Generator | énergie · output | approximatif | puissance variable (météo, heure, vapeur ou combustible) : 0-550MMF/s |
| Turbo Expander | énergie · output | variable | valeur du wiki non lisible telle quelle : « Depends » |
| Wind Turbine1 | énergie · output | approximatif | puissance variable (météo, heure, vapeur ou combustible) : 700MF/s - 4.97kMF/s |
| Wind Turbine2 | énergie · output | approximatif | puissance variable (météo, heure, vapeur ou combustible) : 2.35kMF/s - 16.24kMF/s |
| Wind Turbine3 | énergie · output | approximatif | puissance variable (météo, heure, vapeur ou combustible) : 10.37kMF/s - 68.72kMF/s |
| Large Liquid Truck Depot | logistique · itemsPerSec | manquant | litres par voyage inconnus (cycle relevé en jeu : 80 s) : à relever en jeu |
| Liquid Truck Depot | logistique · itemsPerSec | manquant | litres par voyage inconnus (cycle relevé en jeu : 80 s) : à relever en jeu |
| Truck Depot | logistique · itemsPerSec | approximatif | 10 objets toutes les ~15 s d'après le wiki |
| Steam Turbine | énergie · puissance selon la température | approximatif | Seulement une plage (432 MF/s à 9,36 kMF/s) : pas de courbe sur le wiki. |
| Firebox (coal) + 2 Boilers + 2 Large Turbines | énergie · energyMFps | approximatif | température de la vapeur « around 190 » °C d'après la page Firebox : à confirmer en jeu |
| Gas Burner (methane) + 10 Boilers + 10 Large Turbines | énergie · energyMFps | approximatif | 4.5 à 5 MMF/s par brûleur d'après la page Gas Burner : borne basse retenue |
| Gas Burner (hydrogen) + 10 Boilers + 10 Large Turbines | énergie · energyMFps | approximatif | 4.5 à 5 MMF/s par brûleur d'après la page Gas Burner : borne basse retenue |
| Gas Burner (tail-gas) + 10 Boilers + 10 Large Turbines | énergie · energyMFps | approximatif | 4.5 à 5 MMF/s par brûleur d'après la page Gas Burner : borne basse retenue |
| Gas Turbine 3:3:3:7 (Methane) | énergie · pollutionPerHour | manquant | pollution de la turbine à gaz non chiffrée par le wiki |
| Gas Turbine 3:3:3:7 (Methane + Machine Oil) | énergie · pollutionPerHour | manquant | pollution de la turbine à gaz non chiffrée par le wiki |
| Gas Turbine 4:3:4:9 (Methane) | énergie · pollutionPerHour | manquant | pollution de la turbine à gaz non chiffrée par le wiki |
| Gas Turbine 4:3:4:9 (Methane + Machine Oil) | énergie · pollutionPerHour | manquant | pollution de la turbine à gaz non chiffrée par le wiki |
| Industrial Firebox | énergie · non calculé | manquant | eau chaude à 300 °C, mais température de la vapeur inconnue : à relever en jeu |
| Geothermal Well | énergie · non calculé | manquant | jusqu'à 220 °C avec trois puits en chaîne, perte d'un tiers de l'eau ; température de la vapeur inconnue : à relever en jeu |
| Electric Water Heater | énergie · non calculé | manquant | d'après le wiki, une installation Boiler + turbine ne couvre même pas sa propre consommation |
| Steam Turbine | énergie · non calculé | manquant | puissance de 432 MF/s à 9,36 kMF/s selon la température, sans courbe |
| Coal Power Plant | énergie · non calculé | manquant | grande centrale modulaire : réglages et données insuffisants pour un calcul fiable |
| Nuclear Power Plant | énergie · non calculé | manquant | grande centrale modulaire : réglages et données insuffisants pour un calcul fiable |
| Turbine Generator | énergie · non calculé | manquant | grande centrale modulaire : réglages et données insuffisants pour un calcul fiable |
| Diesel Engine Generator | énergie · non calculé | manquant | grande centrale modulaire : réglages et données insuffisants pour un calcul fiable |
| Solar Panel2 | énergie · non calculé | manquant | production selon l'heure inconnue (seulement une plage) : moyenne impossible à calculer |
| Solar Panel3 | énergie · non calculé | manquant | production selon l'heure inconnue (seulement une plage) : moyenne impossible à calculer |
| Solar Farm1 | énergie · non calculé | manquant | production selon l'heure inconnue (seulement une plage) : moyenne impossible à calculer |
<!-- extension:fin -->

## Notes manuelles

<!-- notes-manuelles:debut -->
_Ajoute ici tes remarques ou relevés en jeu. Cette section est conservée à chaque régénération._

- **2026-12-07, wiki Fandom retiré** : décision de l'utilisateur, le wiki officiel (Miraheze) fait foi pour toutes les ambiguïtés entre wikis. Le Fandom n'est plus téléchargé ni comparé ; ses valeurs en contradiction ont été retirées (recettes, `modular.json`, `interfaces.json`). Ce que seul le Fandom donne, sans équivalent sur Miraheze (couple d'un cylindre, panneau de débogage, débit du contrôleur de ferme, sortie de la turbine, sorties multiples du récolteur, fermes de joueurs, entrée d'air pour 6 cylindres), est gardé dans `modular.json` avec sa source. Les mentions du Fandom plus bas dans ces notes sont l'historique des sessions passées.
- **2026-10-12, vapeur des Boilers** : en jeu, la vapeur en sortie de Boiler tourne souvent entre
  105 et 115 °C au maximum, loin des 190 °C donnés par le wiki pour une installation à Firebox.
  À 110 °C, une Large Turbine produit environ 132 kMF/s au lieu de 320 kMF/s (courbe des
  turbines) : les centrales thermiques de `energy.json` sont peut-être surestimées d'un facteur
  2 à 2,5. Le jeu annonce lui-même des valeurs qu'il ne tient pas (Industrial Firebox : 12 L d'eau
  chauffés par seconde, non constaté). **Fait** : relevé dans `releves.json` (`steamObservedC`) ;
  chaque plan qui utilise une centrale thermique affiche la fourchette observée à côté du calcul
  du wiki (Firebox : 264 à 297 kMF/s par installation au lieu de 640). Reste à relever la
  température exacte par chauffe-eau (`steamTempC`) pour remplacer la valeur du wiki.
- **2026-10-12, paraboles** : le « log » du bonus est décimal (confirmé par l'utilisateur,
  « je crois »).
- **2026-10-12, plafond de RP** : d'après l'utilisateur, c'est un plafond général (commun à toutes
  les stations), pas un plafond par type de station. Le calcul compte un seul plafond pour toute
  l'installation proposée (un seul type de station à la fois) ; les installations mixtes ne sont
  pas proposées. À préciser en jeu : le plafond vient-il de la station la plus forte, ou de leur
  somme ?
- **2026-10-13, Boiler** : deux entrées d'eau (ports relevés) : l'eau convertie en vapeur et
  l'eau chaude d'un chauffe-eau. Miraheze (6) compte les deux, le Fandom (3) seulement la
  première. **Fait** : ressource « Hot Water » (releves.json `hotWater`) ; les chauffe-eau
  (Firebox, Gas Burner, Industrial Firebox, Geothermal Well) rendent de l'eau chaude, le Boiler
  en consomme 3 avec 3 d'eau ; pas de vapeur sans chauffe-eau. Les variantes à l'eau filtrée ou
  distillée ne sont pas encore reliées au Boiler.
- **2026-10-13, prudence** : quand une valeur est une plage, la plus défavorable est retenue
  (pollution : la borne haute), tant qu'aucun relevé ne la remplace.
- **2026-10-13, Scrubber** : pollution prise recette par recette sur la page du wiki
  (−3,24 / −3,57 / −6,29 / +6,48 %/h).
- **2026-10-13, Industrial Diesel Refinery** : débloquée par la recherche « Industrial Diesel
  Refining » (overrides.json) ; « Industrial Diesel Refinery » dans l'infobox est le nom de la
  machine.
- **2026-10-13, ports et vecteurs (onglet 3)** : un port n'est qu'un point de contact ; le jeu
  redirige ce qui arrive sur un port vers n'importe quelle entrée (ou sortie) de la machine, du
  même type (objet ou fluide). Un tuyau ne porte qu'une ressource ; un croisement compte pour
  deux tuyaux, donc un croisement collé à un port peut y amener deux flux. Deux machines dont les
  ports se touchent peuvent échanger directement (« une seule marchandise par contact » : erreur, corrigée le 2026-10-31,
  BAS-07 : autant de liaisons qu'on veut entre ports du même type) (un vecteur ne
  fait que donner le sens du flux). **Fait** : les plans de pose choisissent librement le port de
  chaque ressource, et le côté de chaque collecteur (priorité « le moins cher » : les raccords
  contournent les machines) ; un collecteur passe collé aux machines et une autre ressource le
  traverse par un croisement collé au port. **Pas encore utilisé** : les machines collées entre
  elles (usine assemblée), le Rusty Pipe Intersection (250 $, 6/s ; l'utilisateur ne s'en sert pas).
- **2026-10-13, Rusty Pipe Intersection** (capture vue de dessus) : socle 2 × 2 cases, une croix
  dont les deux tuyaux se croisent sur une case décentrée du socle, un raccord au bout de chaque
  bras. À confirmer avant de l'utiliser : longueur de chaque bras et case exacte du croisement.
- **2026-10-13, poteaux électriques** : un poteau a plusieurs nœuds (1, 2 ou 4 selon le modèle, comme
  sur le wiki : Small MV 1, LV et MV 2, Advanced MV et HMVT 4) ; sa capacité est la somme de celle de
  ses nœuds, et il peut se relier à autant d'engins qu'il faut. Les câbles sont des vecteurs : un seul
  sens par liaison. **Fait** : capacité = débit par nœud × nœuds, dans les plans de pose et le réseau
  de l'objectif énergie. Relevés de 13 bâtiments intégrés à `data/ports.json` (dont les poteaux).
- **2026-10-14, portée des câbles** : la même entre deux poteaux et d'un poteau vers une machine ; mais
  quand le câble part d'une machine qui produit de l'électricité (générateur…), la portée est celle de
  cette machine. **À relever** : la portée de câble de chaque générateur (aucune donnée pour l'instant).
- **2026-10-14, redirection des ports : en entrée seulement** : une ressource peut entrer par n'importe
  quel port de la machine du même type (même un port de sortie) ; une sortie doit partir de son port
  de sortie. **Fait** : les plans de pose ne redirigent plus que les entrées.
  **Confirmé le 2026-10-31 (testé en jeu par l'utilisateur)** : une entrée peut arriver par un port de sortie (un
  croisement objet posé sur la sortie d'un Grinder gère son entrée et sa sortie) ; la seule contrainte : ce que la
  machine produit sort uniquement par son port de sortie, dans le flux branché directement dessus (voir BAS-11).

### Machines modulaires (S11, 2026-10-16)

Données dans `data/modular.json`. Chaque question ci-dessous y est citée (`"question": "MOD-xx"`).
Cherché : Miraheze, Fandom, Internet (guides, vidéos, forums). Hors des deux wikis, rien de
chiffré. La méthode de relevé est dans RELEVES.md (« Machines modulaires »).

**Ferme d'arbres (Tier I)**

- **MOD-01** Rayon de portée du **Tree Farm Controller** : aucune valeur sur les deux wikis.
  Le guide Miraheze place le contrôleur sur un côté d'une ferme d'environ 14 arbres de long, ce
  qui laisse penser à une grande portée, mais ce n'est pas mesurable sur l'image. À relever.
  → **Réponse du 2026-10-16** : 58 cases depuis le bord du contrôleur.
- **MOD-02** Le **réservoir** a-t-il sa propre portée vers les arroseurs, ou suffit-il qu'il soit
  à portée du contrôleur ? Les wikis ne parlent que de la portée du contrôleur.
  → **Réponse du 2026-10-16** : portée infinie : il suffit que le réservoir soit à portée du contrôleur.
- **MOD-03** Rayon de portée du **Tree Farm Sprinkler** : pas de valeur écrite. Déduit des deux
  images du wiki : entre 12 et 14 cases depuis le centre de l'arroseur si l'arbre est arrosé dès
  que le cercle touche son emprise (le Fandom le dit) ; entre 14,4 et 16 cases si c'est le centre
  de l'arbre qui compte. À relever pour trancher.
  → **Réponse du 2026-10-16** : 10 cases depuis le bord de l'arroseur (12 depuis son centre, dans la fourchette déduite).
- **MOD-04** **Critère de portée** : faut-il que le centre du bloc soit dans le cercle, que le
  cercle touche le bloc, ou que le bloc soit entièrement dedans ? Le Fandom dit « toucher à
  peine » pour l'arroseur ; rien pour les autres blocs. La portée part-elle du centre du bloc ?
  → **Réponse du 2026-10-16** : il suffit que le cercle touche le bloc. Toutes les portées se mesurent depuis le bord du bloc.
- **MOD-05** Rayon de portée du **Farm Harvester** vers les arbres : aucune valeur.
  → **Réponse du 2026-10-16** : 23 cases depuis le bord du récolteur.
- **MOD-06** Lien **récolteur → sortie** : « la sortie la plus proche à portée de sa base »
  (Miraheze) ou « doit toucher la sortie » (FAQ 13) ? Une portée, ou un contact ?
  → **Réponse du 2026-10-16** : une portée, la même que vers les arbres : 23 cases.
- **MOD-07** **Arrosage** : 33 L toutes les 33,33 s (Miraheze) ou 25 L toutes les 36 s (Fandom) ?
  Cela fixe l'eau à amener au réservoir (environ 1 L/s ou 0,7 L/s par arroseur).
  → **Réponse du 2026-10-16** : Miraheze (33 L toutes les 33,33 s).
- **MOD-08** Les **réservoirs en plus** ont-ils besoin d'eau ? Miraheze dit que non (ils
  relèvent seulement la limite de 3 arroseurs) ; le Fandom n'en parle pas.
  → **Réponse du 2026-10-16** : oui, chaque réservoir doit être alimenté en eau (Miraheze se trompe sur ce point).
- **MOD-09** **Rythme du récolteur** : le Fandom dit 15 arbres par récolteur au mieux (30 à
  1 500 % de pollution), alors que le guide Miraheze en fait suivre 22 à chacun. Combien d'arbres
  un récolteur suit-il vraiment ? Le guide donne aussi 18,8 kMF/s là où 88 arbres à 200 kMF par
  coupe en demandent environ 48,5 kMF/s, et un total de 17 040 $ qui ne compte que 3 récolteurs
  sur 4 (17 690 $ avec 4). Ce sont les trois chiffres dont S13 a besoin pour le bois par minute.
  → **Réponse du 2026-10-16** : l'utilisateur retient Miraheze. Le contrôleur reçoit l'électricité par sa prise et la distribue aux récolteurs à sa portée, qui n'ont pas de prise. Restent ouverts : le nombre maximal d'arbres par récolteur, et les deux chiffres du guide (énergie, prix).

**Ports des blocs modulaires**

- **MOD-10** Position des ports, à relever comme les autres bâtiments (RELEVES.md) : sortie
  d'Oak Logs de la Tree Farm Output, entrée d'eau du réservoir, prise électrique du contrôleur ;
  entrée de carburant et prise du générateur du moteur diesel ; entrées de vapeur de la Turbine
  Input (deux, sur les côtés d'après le wiki), sortie de la Turbine Output, nœuds électrique et de
  données du Turbine Generator.
  → **Réponse du 2026-10-16** : ports de la ferme relevés (data/ports.json) : sortie d'Oak Logs en bas case 2, entrée d'eau du réservoir en bas case 2, prise du contrôleur sur le dessus ; arbre, récolteur et arroseur sans port. Restent : la prise de l'arroseur (non cochée), et les ports du moteur diesel et de la turbine.
  → **Export du 2026-10-18 (S14)**, corrigé par l'utilisateur : l'arroseur n'a pas de prise ; le contrôleur du moteur n'a ni port ni prise ; l'entrée d'air n'a aucun port ; l'entrée de carburant a son port fluide à gauche, case 2 (sa prise n'est pas relevée). Restent : la prise du générateur du moteur, celle de l'entrée de carburant, et les ports de la turbine.

**Moteur diesel (Tier II)**

- **MOD-11** **Faces** : quelle face du vilebrequin est « plate » (vers le contrôleur ?) ; un bloc
  par côté, donc deux par vilebrequin ? Où se fixe le volant (6 × 4 cases) ?
  → **Réponse du 2026-10-16** : pas de réponse pour l'instant (à relever avec la méthode de RELEVES.md).
  → **Réponse du 2026-10-18 (S12)** : le volant se place comme un vilebrequin (dans la chaîne,
  devant le contrôleur, entre vilebrequins ou avant le générateur), sans face obligatoire. Restent :
  ses côtés portent-ils des blocs ? Le premier vilebrequin d'une 2ᵉ ligne (parti d'un Crankshaft
  Sideways) n'a rien derrière lui : « derrière obligatoire » ne vaut-il que pour la 1ʳᵉ ligne ?
  → **Réponse du 2026-10-18 (S14)** : un bloc de côté par côté de vilebrequin, des deux côtés ; le
  contrôleur porte aussi des blocs de côté (relevé) ; l'entrée de carburant peut aller n'importe où ;
  la longueur du moteur ne change pas la puissance. Restent : les côtés du volant, et la 2ᵉ ligne.
- **MOD-17** **Orientation des blocs par contact** (S12) : sur la capture vue de dessus d'un bloc
  posé sans rotation (celle de son relevé), quel bord regarde « devant », dans le sens de la chaîne
  (vers le générateur, ou vers la Turbine Output) ? Un champ « Devant, sur la grille du relevé »
  l'attend dans l'éditeur de bâtiments ; il servira aux plans de pose (S14).
  → **Réponse du 2026-10-18 (S14)** : le sens ne pose jamais problème ; le champ est retiré. Close.
- **MOD-12** **Formule** de la puissance et de la consommation selon le nombre de cylindres, le
  rapport air/carburant et l'accélérateur : le wiki n'a que des tableaux (6 cylindres de 10 à 16)
  et des exemples (6 et 32 cylindres). Le gain du volant n'est pas chiffré. La consommation
  affichée par l'Info Panel est-elle à multiplier par le rapport (Fandom) ? Le graphique
  « One column engine » a-t-il le couple ou l'accélérateur en abscisse ?
  → **Réponse du 2026-10-16** : pas de réponse.
  → **S13 (2026-10-18)** : sans formule, le calcul n'utilise que les configurations relevées. Le
  tableau à 6 cylindres (rapport 10 à 16) est supposé à l'accélérateur 100 % (sa ligne 16 est celle
  du montage simple à 100 %) : à confirmer en jeu. Toute autre configuration s'affiche « à relever ».
  → **Réponse du 2026-10-18 (S18)** : l'Info Panel affiche la vraie consommation (pas à multiplier
  par le rapport). Les configurations se notent dans l'éditeur (« Relevé de configuration »).
- **MOD-13** **Distance entre deux moteurs** : le Fandom signale que deux contrôleurs trop
  proches ne marchent pas (bogue) ; distance non donnée.
  → **Réponse du 2026-10-16** : probablement aucune : un joueur a collé plusieurs moteurs complets à la suite.
- **MOD-14** **Nombre de blocs selon la taille** : à partir de quel couple faut-il une deuxième
  entrée d'air, un deuxième échappement, une deuxième entrée de carburant, un deuxième générateur
  (seuil de 300 MT sur Miraheze, 240 MT sur le Fandom) ? Où pose-t-on un deuxième générateur ?
  Combien de chaque pour le moteur à 32 cylindres ?
  → **Réponse du 2026-10-16** : pas de réponse.
- **MOD-15** **Pollution** de l'échappement selon la configuration (« Depends » sur le wiki).
  → **Réponse du 2026-10-16** : pas de réponse.

**Turbine modulaire (Tier IV)**

- **MOD-16** **Puissance** d'une turbine hors des tableaux du développeur (débits 6, 12 et
  24 kL/s seulement) : pas de formule publiée. Le tableur cité par le Fandom est daté d'avant la
  v0.11.3, de son propre aveu.
  → **Réponse du 2026-10-16** : pas de formule trouvée ailleurs ; ajout de deux montages du guide de la Coal Power Plant (Miraheze). Décision : le site dira que la production électrique n'est pas fiable quand un plan utilise une turbine modulaire.

### Interfaces des machines (S10, 2026-10-17)

Données dans `data/interfaces.json` (chaque interface avec ses sources). Cherché : Miraheze (pages
des machines, recherche « lever », « interact », « menu », « toggle », « monitor »…), Fandom en
contrôle. Réponses de l'utilisateur : le levier des mouleurs passe de « bottle » à « container » ;
en « container », l'Industrial Plastic Molder fait la Plastic Casing ou, avec des Hardened Plastic
Pellets, la Hardened Plastic Casing ; le « carry » est la Quarry.

- **IF-01** **Quarry** : le wiki n'écrit que le choix « Soil & Clay ». Le texte exact des deux
  autres choix de l'écran (« Sand », « Limestone » supposés, d'après les crafts) est à relever.
- **IF-02** **Chemical Plant, crafts « variables »** : le tableau « Valeurs variables » ci-dessus
  liste encore leurs quantités et leur énergie (modes « plant_speed… »). Depuis S10, le calcul ne
  les compte plus « à vérifier » : ce sont les valeurs de l'écran à 1× (« Speed and Efficiency at
  100% »), multipliées par le réglage saisi pour le plan.
- **IF-03** **Chemical Plant, énergie de `chemical_plant_01`** (Ammonia) : le module du wiki ne
  marque pas son énergie comme variable, contrairement aux 14 autres crafts. Le calcul la
  multiplie quand même par « Power Input » (la page dit que l'écran change la consommation). À
  vérifier en jeu.
- **IF-04** **Chemical Plant, crans** : le wiki donne les pas de la vitesse (+5 % / +10 %
  d'énergie, −5 % / −7 %) mais pas ceux de l'efficacité. Le site ne calcule pas les crans : on
  saisit les trois multiplicateurs que l'écran affiche.
- **IF-05** **Drapeaux** (Flag) : l'utilisateur dit qu'ils ont une interface ; le wiki n'en dit
  rien. Ce qu'elle règle est à relever (aucun effet attendu sur le calcul).
- **IF-06** Interfaces notées **sans effet sur le calcul** : Electric Water Heater (pas
  d'installation calculée), Mineshaft Drill (aucun craft), Diesel Engine Controller (S13), Coal et
  Nuclear Power Plant (non calculées), HV Power Control, Underground Waste Facility, Hand Crank,
  portes et capteurs logiques, Metal Sign. Le Sign, la Statue, le Large Flag, le Logic Buzzer ne
  sont pas dans `machines.json` (variantes ou objets d'événement).

### Vitesse des RP et plafond souple (recherche du 2026-10-18)

Recherche sans code, pour le lot S20 proposé (PLAN-ACTION.md). Cherché : Miraheze (Research
System, RP Making, Research Station3, Research Tracking Panel, Satellite Dish Controller, lus le
2026-10-18), Fandom en contrôle (pages refusées au robot : HTTP 402, comme avant), guide
allthings.how (mis à jour le 25 juillet 2026), recherche générale (Reddit, YouTube, Discord : rien
de chiffré trouvé).

**Ce que disent les sources** (toutes déjà dans `research-stations.json`, sauf mention) :

| Fait | Source | Date |
| --- | --- | --- |
| Au-delà du plafond, RP/s = RP/s actuels × 10^(1−x) pour les stations 1 à 3, × 10^(1−√x) pour la 4, avec x = max(RP actuels ÷ plafond, 1). C'est un plafond **souple** : on peut le dépasser. | Miraheze, Research System | page modifiée le 2026-10-06, lue le 2026-10-18 |
| Le Research Tracking Panel affiche un « Absolute Cap », où la production de RP est proche de 0. | Miraheze, Research System | idem |
| Le panneau suit la production totale et celle de chaque station, le plafond souple (« efficiency threshold ») et le plafond dur ; texte rouge quand un plafond est atteint. « Up until you reach the efficiency threshold, you will gain research at a constant speed. » | Miraheze, Research Tracking Panel | lue le 2026-10-18 |
| L'écran du bas du panneau donne les contrôleurs de paraboles, leur efficacité, les paraboles et les RP/s des contrôleurs. | Miraheze, Research Tracking Panel | idem |
| Bonus des paraboles = B × 0,78 × log(R + 1). B : RP de base des stations ; R : somme des valeurs de recherche des liquides de **tous** les contrôleurs. Paraboles pour 100 % : ⌈S + √(S × R)⌉ (S : contrôleurs actifs). Chaque parabole alimentée ajoute la même part d'efficacité ; le bonus ne joue qu'au-dessus de 0 %. Pas de formule de l'efficacité. | Miraheze, Satellite Dish Controller | lue le 2026-10-18 |
| RS3 : « research efficiency threshold (the soft cap) is based on the item's sell value » ; m = stations RS3 actives. | Miraheze, Research Station3 | idem |
| Mini-jeu Logic : « roughly doubles RP/s and the soft cap ». Le site calcule autrement (circuits de la RS4, formule de la page Research Station4). | Miraheze, RP Making | idem |
| Le plafond porte sur le **solde** de RP, pas sur le temps ; dépenser des RP dans le menu Research le fait redescendre et rend la pleine vitesse. Le panneau écrit « MAX RP BEFORE RP/S IS NEARLY ZERO ». | allthings.how (guide, source secondaire) | 2026-07-25 |
| Aucune source ne dit comment se combinent les plafonds de plusieurs tiers, ni si les RP/s de tiers différents s'additionnent. | — | — |

**Confrontation avec le relevé de l'utilisateur** (capture du Research Tracking Panel, 2026-10-18) :
19 273,50 RP, 50,40 RP/s ; Tier 3 : 4 actives (+47,47 RP/s), seuil 76 875 RP ; « Max RP before RP/s is
nearly zero » > 231 000 RP ; tiers 1, 2 et 4 à 0 ; paraboles : 2 contrôleurs (+2,93 RP/s), 7 paraboles
(100 % d'efficacité).

Les formules du wiki retrouvent tous les nombres, **en supposant** deux Crankshaft dans chaque
station (Crankshaft : 754 $, valeur de recherche 35, `items.json`) et un liquide de valeur 0,1 dans
chaque contrôleur :

| Nombre de l'écran | Calcul | Résultat |
| --- | --- | --- |
| +47,47 RP/s | V = 4 × (35 + 35) × 0,7 (même item deux fois) = 196 ; 2 × 196^0,6 | 47,466 |
| 76 875 RP (seuil) | C = 4 × (log₄(754 ÷ 600) + 1) = 4,6592 ; 16 500 × (log₂(C + 1) + √C) | 76 875,4 |
| > 231 000 RP | 3 × seuil = 230 626, où le facteur vaut 10^(1−3) = 1 % (0,50 RP/s) | arrondi au millier supérieur ? |
| +2,93 RP/s | bonus = 2,93 ÷ 47,47 = 0,0617 = 0,78 × log₁₀(R + 1) → R = 0,1999 | R = 0,2 = 2 × 0,1 |
| 50,40 RP/s | 47,47 + 2,93 | 50,40 |

Conséquences : le seuil d'efficacité du panneau **est** le plafond (« RP Cap ») du wiki, et le
« Max RP before RP/s is nearly zero » est le point où la vitesse tombe à 1 % (3 × seuil pour les
tiers 1 à 3 ; 9 × seuil supposé pour le tier 4, où √x = 3). Le « log » des paraboles est bien décimal
(le logarithme népérien donnerait R = 0,082, le binaire 0,056 : aucun liquide de cette valeur).
76 875 = 4 × 19 218,75 n'est qu'une coïncidence : le seuil ne croît pas comme le nombre de stations
(5 stations : 85 535 ; 6 : 93 087, mêmes items).

**Évolution prévue pour cette installation** (déduite des formules, rien de mesuré) : seuil atteint
dans 19 min (à 50,40 RP/s constants). Au-delà, sans dépense, le solde suit
RP(t) = seuil × (1 + log₁₀(1 + ln 10 × r × t ÷ seuil)), t compté depuis le seuil : 100 000 RP →
25,2 RP/s ; 2 × seuil (153 751 RP) → 5,04 RP/s, 1 h 40 après le seuil ; 3 × seuil → 0,50 RP/s,
18 h 13 après. Le site compte aujourd'hui les RP en ligne droite (`currentRp`) : au bout de 24 h, il
afficherait environ 4,4 millions de RP au lieu d'environ 240 000.

**Questions :**

- **RP-01** Quels items sont dans tes 4 Research Station3 ? Deux Crankshaft dans chacune
  (déduit des nombres, à confirmer) ?
- **RP-02** Quel liquide dans tes 2 Satellite Dish Controllers ? Le calcul donne une valeur de
  recherche de 0,1 chacun : Light Oil ou Naphtha (`items.json`) ?
- **RP-03** Paraboles : le wiki en demande ⌈2 + √(2 × 0,2)⌉ = 3 pour 100 %, tu en as 7. Si tu
  coupes l'électricité d'une parabole à la fois, à partir de combien l'efficacité passe-t-elle sous
  100 %, et quel pourcentage s'affiche à chaque pas ? (donne la formule de l'efficacité, que le wiki
  n'a pas)
- **RP-04** Au-delà du seuil, la vitesse suit-elle 10^(1−x) ? Prévu, sans dépenser de RP : vers
  100 000 RP, environ 25,2 RP/s au total ; vers 153 750 RP, environ 5,0 RP/s. Le +2,93 des paraboles
  baisse-t-il dans la même proportion ?
- **RP-05** Plusieurs tiers à la fois : chacun a-t-il son seuil, appliqué à ses propres RP/s (le
  panneau les affiche par tier), ou un seul plafond commun (ta note du 2026-10-12) ? Que devient le
  « Max RP before … » ?
- **RP-06** « > 231 000 » : est-ce 3 × le seuil arrondi au millier supérieur ? Contrôle avec une
  5ᵉ station identique : seuil prévu 85 535 RP, « Max RP » vers 256 604 (> 257 000 ?), +54,27 RP/s
  pour les stations, +3,35 pour les paraboles.
- **RP-07** Une station est-elle « active » dès qu'elle est alimentée et reçoit ses deux items ?
  Une station qui manque d'un item compte-t-elle à moitié, ou pas du tout ?
- **RP-08** Dépenser des RP au-delà du seuil rend-il la pleine vitesse tout de suite (le guide le
  dit) ?
- **RP-09** (seulement avec une Research Station4) Mini-jeu Logic : le wiki dit tantôt « double à
  peu près la vitesse et le plafond », tantôt des circuits qui ajoutent plafond ÷ 40 000 × n × 6 ÷ t
  RP/s. Que montre le panneau avant et après ?

- **RP-10** (2026-10-20, page Research System du wiki, texte recopié par l'utilisateur) : « Research
  Station3 and Research Station4 use the **average** RPx of the 2 Items inside ». La page Research
  Station3 (formule du site) prend la **somme** des valeurs, avec −30 % pour deux items identiques.
  Ta capture tranche pour la somme (deux Crankshaft supposés) : somme 4 × 70 × 0,7 = 196 → 47,47 RP/s,
  comme le panneau ; moyenne 4 × 35 × 0,7 = 98 → 31,3 RP/s. Le site garde la somme. À confirmer avec
  RP-01.
- **RP-11** (S20) : stations d'un même tier avec des items **différents** d'une station à l'autre. Le
  site additionne les valeurs (V) et les facteurs de seuil (C = somme, station par station, de
  log₄(x ÷ 600) + 1) : identique au wiki quand toutes les stations sont pareilles, **supposé** sinon.
  Contrôle : deux groupes d'items différents, et comparer le seuil du panneau.
- **RP-12** (S20) : les contrôleurs de paraboles ajoutent B × 0,78 × log₁₀(R + 1) ; le site multiplie
  ce bonus par l'efficacité affichée (supposé, faute de formule : RP-03) et le répartit entre les
  tiers au prorata de leurs RP/s (supposé, RP-04/RP-05).

- **Règle (utilisateur, 2026-10-20)** : les RP ne s'accumulent que quand le joueur est connecté au jeu ;
  la sauvegarde suit le temps d'activité en jeu. Le site compte encore le temps réel depuis la saisie
  (à corriger en S21 : interrupteur « Je joue / Je ne joue plus », temps de jeu). Le site ne déduit
  rien de plus de cette règle.

Méthode de relevé : RELEVES.md, « Points de recherche (panneau de suivi) ».

### Mots anglais du jeu (S30, glossaire de la traduction)

- **TR-01** : « case » (1 Short Pipe, unité de place au sol du site) → **cell**. Le wiki n'a pas de mot
  pour cette unité ; il compte en *tiles* (portée des poteaux, Building System : « cross 133 tiles »),
  et 1 tile = 2 cases (relevé de l'utilisateur, 2026-10-13). À confirmer : le mot que le jeu affiche,
  s'il en affiche un.
- **TR-02** : « parcelle » (terrain du joueur) → **build area**. Le wiki parle du « world » du joueur
  (page Pollution), jamais de « plot » ni de « land ». À confirmer : le mot du jeu pour la zone
  constructible et son agrandissement.
- **TR-03** : outils de construction → **Build, Wire, Pipe, Delete** (Building System : « All four
  tools (Build, Wire, Pipe and Delete) »). Les touches 1, 2, 3 viennent de S15 ; le wiki ne donne que
  « 1 » pour l'inventaire.

### Bac à sable (S17)

- **BAS-01** (répondu le 2026-10-26, captures du menu Build) : tiers I à IV à droite, catégories en
  liste. Tier I : Pipes, Logic, Power, Decorations, Factories, Modular, Misc, Extractors, Tanks.
  Tier II : Power, Modular, Factories, Extractors, Misc, Tanks. Tier III : Pipes, Factories, Power,
  Misc, Extractors, Tanks. Tier IV : Pipes, Factories, Extractors. Ces captures ne montrent pas tout,
  car tout n'est pas débloqué. L'ordre change d'un tier à l'autre ; le bac à sable garde celui du
  tier I partout, pour que chaque catégorie reste à la même place. Encore à confirmer :
  « Storage Silos » (wiki) est rangé dans Tanks, et aucun bâtiment du dépôt n'est dans Decorations.
  **S52 (2026-11-02)** : l'éditeur de bâtiments relève la catégorie de chaque bâtiment (« Catégorie du menu Build ») et la portée de
  ses câbles logiques ; aucune n'est encore saisie.
- **BAS-02** (répondu le 2026-10-26) : un tuyau se raccorde à un port seulement si son ouverture le
  regarde. Le sens d'une pièce sans sens propre (droit, coude, té, croix) vient de ses voisins. Té :
  1 entrée pour 2 sorties, ou 2 entrées pour 1 sortie. Croix : 1 pour 3, 2 pour 2, 3 pour 1. Chaque
  pièce limite ce qui en sort à son débit. Un croisement a deux voies, et le flux prend celle de son
  côté d'entrée. Détail : PLAN-BAC-A-SABLE.md, § 4. `ports.json` donne une entrée et une sortie aux
  tuyaux droits ; le bac à sable ne s'en sert pas.
- **BAS-03** (répondu le 2026-10-26) : ce qui passe par chaque port est écrit dans son infobulle relevée
  (`tip` dans `ports.json`, par exemple « Input for Crude Oil/heavy Oil/Fracking Oil/Light Oil »). La
  maquette lit le nom de l'objet dans l'infobulle. L'éditeur de bâtiments enregistrera ces objets
  proprement, port par port, choisis parmi les recettes de la machine (R16, lot S38).
- **BAS-04** (répondu le 2026-10-26) : Fluid Pipe2 fait 2 cases, comme sur le wiki. `ports.json` est
  corrigé (1 × 2).
- **BAS-05** (répondu le 2026-10-26) : le partage d'une jonction suit la règle déjà donnée (BAS-02) :
  avec une entrée, le flux est distribué sur les deux sorties ; avec deux entrées, il sort par la
  seule sortie ; chaque pièce limite ce qui en sort à son débit. Le moteur (B1) distribuera à parts
  égales dans ces limites. La maquette fait un flot maximal, qui s'en approche.
  **Précision du 2026-11-25** (utilisateur) : un embranchement divise le flux en deux (ou en trois selon la pièce). Une
  branche pleine renvoie son flux à l'autre : **confirmé par l'utilisateur** (2026-11-25). Overflow Gate (relevée le 2026-11-25 : 1 × 2, entrée
  en bas, sortie en haut, surplus à gauche et à droite) : la sortie principale d'abord, d'après le wiki. L'Item Overflow
  Gate a été relevée le même jour : mêmes ports, en objets.
- **BAS-06** (répondu le 2026-10-26) : le mois courant, la pollution globale et le « Satellite buff »
  sont des mécaniques décrites sur le wiki, à prendre en compte (R18, lot S40). Formules de Industrialist Calculator : COMPARAISON-POLLYWRATH.md, § 4 (POL-12).
- **BAS-07** (rappel de l'utilisateur, 2026-10-31, après B1) : deux machines dont des ports se touchent
  sont liées, même par deux entrées ; le joueur clique sur un port de la 1re puis sur un port de la 2de
  pour envoyer un flux de l'une à l'autre, dans les règles du 2026-10-13 et du 2026-10-14 (onglet 3
  ci-dessus). **Fait dans le moteur** (`routeError`, `machineLinks`). Choix faits en attendant
  confirmation : (a) le contact doit être du même type que la ressource (deux ports objet pour un objet) ;
  (b) sans choix du joueur, une sortie collée à une entrée du même type s'y raccorde seule ; (c) dès que le
  joueur choisit une liaison entre deux machines, ses choix remplacent ces raccords automatiques pour ce
  type. À confirmer en jeu. (d) **Réponse du 2026-10-31** : un contact d'un type autorise autant de
  liaisons qu'on veut entre tous les ports de ce type des deux machines (la « marchandise par contact »
  du 2026-10-13 était une erreur) ; le type se respecte : un contact objet ne laisse pas passer de fluide.
- **BAS-08** (rappel de l'utilisateur, 2026-10-31) : la portée d'un câble est celle du bâtiment d'où il
  part (début de la flèche), par exemple celle du générateur pour un câble générateur → poteau. Corrigé
  dans le moteur (B1 prenait la plus grande des deux). **À relever** : la portée de câble de chaque
  générateur ; d'ici là, le câble se pose à la main avec un avertissement, jamais en automatique.
- **BAS-09** (**répondu le 2026-11-01, S57** : les deux voies d'un croisement sortent chacune où le joueur veut sur
  les 4 côtés, dans la limite du type ; elles se règlent d'un bouton à l'autre, plus de menu ; croisement objet × fluide :
  un bouton objet, un bouton fluide) (B3, 2026-10-31) : voies d'un croisement réglables à la main (§ 4 du plan :
  « ce choix automatique pourra être changé »). L'écran propose trois réglages pour un croisement d'un seul
  type : tout droit (défaut), virages haut-droite / bas-gauche, virages haut-gauche / bas-droite
  (`Placed.pair`). Le croisement objet × fluide garde ses voies par type. Quels réglages le jeu permet-il
  vraiment (et par quel geste) ?
- **BAS-10** (B3, 2026-10-31, défaut du moteur relevé à l'écran) : deux machines collées par deux contacts
  (sortie de A sur l'entrée de B, et sortie de B sur l'entrée de A) : la déduction des recettes peut osciller
  sans se fixer (exemple : Press au-dessus d'un Roller tourné d'un demi-tour, Press réglé sur Iron Plate).
  Le joueur s'en sort en choisissant la liaison (outil Liaisons). À corriger dans le moteur (lot à part).

### Comparaison avec Industrialist Calculator (2026-10-26)

Données du dépôt MIT Pollywrath/Industrialist-Production-Calculator (commit `cdcd34b`) comparées
aux nôtres. Ce ne sont **pas** une source : elles servent à repérer où regarder. Tableau complet :
COMPARAISON-POLLYWRATH.md. Aucune valeur de `data/` changée. Machines (prix, tier, taille) et RP
des recherches : aucun écart. « Wiki » = Miraheze relu le 2026-10-26, sauf mention.

**2026-10-27, choix de l'utilisateur** : les valeurs du site sont reprises dans `overrides.json`
(source « saisie ») pour POL-01 à POL-05 et POL-07 à POL-09. POL-06 (eau du Large Diesel Engine)
n'est pas repris : une recette ajoutée doit avoir une sortie, ce que le moteur exige.

- **POL-01** `trommel_03`, Deep Earth Fragment : nous 29, eux 28. Wiki : **28** depuis la
  révision 43888 du module Trommel (2026-10-17, « recipe book error, is actually 28 ») ; Fandom 20.
  Notre relevé date du 2026-10-11 : relancer `build-data`. C'est le seul module de recettes changé
  depuis.
- **POL-02** `lithium_brine_extractor_01`, Water : nous 60, eux 300. Wiki : module 60 ; page de la
  machine « 300 liter consumption per recipe » (4 phases de 30 s à 60 L). Miraheze se contredit.
- **POL-03** `industrial_sawmill_01` à `_04` : eux ont 300 Steam par cycle, nous aucune vapeur.
  Wiki : module sans vapeur ; page de la machine 30 L/s en marche, 6 L/s à l'arrêt.
- **POL-04** `foundry_01` à `_10`, Water : nous 3500, eux 5000. Wiki : module 3500 ; Fandom 5000
  (déjà dans les contradictions).
- **POL-05** `industrial_firebox_25`, Water : nous 12, eux 16. Wiki : module 12. Pas de source pour 16.
- **POL-06** `large_diesel_engine_01` à `_04` : eux ajoutent 20 Water, ou 7,5 Filtered Water, ou
  15 Distilled Water (les deux dernières : +1 MMF/s). Wiki, page de la machine : « Always consumes
  20 Water or 7.5 Filtered Water » ; les 15 L de Distilled Water ne sont pas écrits. Nous : pas
  d'eau.
- **POL-07** `8x-microchip`, valeur de vente : nous 4 000, eux 13 200. Wiki : tableau de la page
  Microchip **13 200** ; l'infobox commune dit 4 000 (prix du 2x). Erreur probable chez nous.
- **POL-08** `2x-microchip` et `8x-microchip`, valeur de recherche : nous « 1-300 », eux 1. Wiki :
  infobox « 1-300 ».
- **POL-09** Microchips 4x, 16x, 32x, 64x, 2x64x à 8x64x : chez eux, pas chez nous. Wiki (tableau de
  la page Microchip) : 4x 8 400, 16x 17 600, 32x 22 000, 64x 26 400 ; les autres non relus.
- **POL-10** Machines chez eux seulement : Gold Drill, Hand Crank MK2, Footstep Power Generator,
  Small Turbine, Lightning Rod, 3 Turbine Wind, 4 Panel Solar, Energy Wheel, RTG, Wind Turbine4,
  Solar Heater, Big Liquid Burner, Incinerator, Item Dump, Tree Scrubber, Fort-Tech Heavy Cannon
  MK2, plus les variantes d'événement et du mode bac à sable. Recherche « Large Scale Power
  Output » chez eux, « Large Scale Power Production » chez nous : nom à vérifier.
- **POL-11** Générateurs : eux une valeur fixe (Solar Panel 200 MF/s, Solar Panel2 575, Solar
  Panel3 3 400, Solar Farm1 80 000), nous la plage du wiki (`power.json` : [120, 240], [0, 5 000],
  [0, 29 700], [0, 664 100]). Origine de leurs valeurs inconnue.
- **POL-12** Mécaniques qu'ils calculent et pas nous : température de la vapeur (Alloyer, Coal
  Liquefaction, Steam Cracking, Industrial Drill, Water Treatment), pollution globale (arbres,
  Residue de l'ASU, Tree Scrubber), mois courant (Igloo Farm Controller × 1,5 en hiver),
  efficacité des paraboles (linéaire chez eux : supposition, voir RP-03), bonus des RS4,
  difficulté. Formules dans COMPARAISON-POLLYWRATH.md, § 4 : à retrouver sur le wiki avant usage.
- **POL-13** (S50, 2026-11-06) Tree Scrubber : retrait selon la pollution pris chez Industrialist Calculator, qui le dit supposé (« only assumptions ») ; le wiki donne seulement −3,88 %/h à 0 %, « plus efficace que le Scrubber au-dessus de 0 % » et moins en pollution négative. Choix de l'utilisateur : la courbe, marquée. À relever en jeu. Ports non relevés.
- **POL-14** (S50, réglé en partie le 2026-11-06) Air Separation Unit : sortie de « valeurs à vérifier ». Le plan la garde si elle est seule source, ou si elle est strictement meilleure en machines entières et employée à 10 % au moins (seuil choisi par le site et validé par l'utilisateur le 2026-11-07, pas une valeur du jeu). Reste : ports de l'ASU non relevés (absente de `data/ports.json`) ; sur une très grosse usine avec ASU (8x Microchip 60/min forcé), le réseau électrique se coupe en 7 groupes de poteaux (charge de 15 MMF/s sur un poteau, au-delà du HMVT à 6 MMF/s) ; le plan par défaut l'évite grâce au seuil.
- **POL-15** (S50, 2026-11-06) Igloo Farm Controller : l'interrupteur applique le +50 % de bûches, mais le plan dessine et compte un Tree Farm Controller (l'Igloo coûte 1 500 $, 4 × 4 ; absent de nos machines). Candy Cane Tree (sans bonus) non modélisé.
- **POL-16** (2026-12-13, retours de Jolly) Import d'un graphe d'Industrialist Calculator « exactement comme sur leur
  site » (choix de l'utilisateur) : leurs recettes spéciales deviennent nos variantes réglées
  (`src/engine/graph/pollywrath-special.ts`, leur code lu comme texte au commit 4d14532). Quantités de base : les
  nôtres (wiki). Effet des réglages : Chemical Plant (vitesse, efficacité) = nos multiplicateurs de l'écran
  (`interfaces.json`) ; Mineshaft Drill = notre modèle (`mineshaft.json`) ; **pris chez eux, non sourcés par le wiki,
  marqués à vérifier sur la recette** : température de la vapeur (Alloyer, Coal Liquefaction, Steam Cracking,
  Industrial Drill, Water Treatment ; à la température par défaut chacune redonne la valeur du wiki) et Tree Farm (un
  récolteur coupe un arbre toutes les 11 s, les arroseurs ne limitent pas les arbres ; chez nous 22 arbres par
  récolteur d'après le guide, MOD-09). Non repris (signalés à l'import) : réglages des échangeurs de chaleur, du
  Steam Condenser et du Boiler, arbres autres que Tree, contrôleur Igloo. Liaisons de leurs recettes spéciales :
  résolues par produit (leur ordre de prises diffère du nôtre) ; l'export suit leur ordre (`pollywrath-map.json`,
  « special »). Boucle d'un nœud sur lui-même (Coke Production) : absorbée, nos recettes sont nettes.
- **POS-RUSTY** (2026-12-13, retours de Jolly) Option « Croisements : Rusty 2×2 » des plans de pose (jamais par
  défaut). Sources : socle, prix et débit dans `logistics.json` (wiki : 4 × 4 studs = 2 × 2 cases, 250 $, 6/s ;
  fluide + objets 6 × 6 studs = 3 × 3) ; ports relevés dans l'éditeur (`ports.json`, export du 2026-10-18) : un
  port à la case 2 de chaque côté, donc les deux tuyaux se croisent sur la case d'indice 1 du socle (ce qui répond à
  la question du 2026-10-13 sur la « case décentrée »). **À confirmer en jeu** : (a) les deux voies vont tout droit
  (nord-sud, est-ouest) comme la Pipe Intersection ; (b) une pièce rusty se raccorde aux tuyaux de tier I (supposé,
  comme toute pièce d'objet) ; (c) raccord à un tuyau de tier III : non relevé, donc l'option ne s'applique pas
  avec « Tier III ». Un choix « Éviter les croisements » a été essayé puis retiré : le traceur ne sort pas du cadre
  de l'usine, les croisements viennent de l'ordre des modules (8x Microchip : 89 croisements entre modules quel que
  soit leur coût) ; il faudrait revoir la disposition des modules.
- **VALVE-01** (2026-12-13, retours de Jolly, lot 4) Option « Têtes de forage : Valve bypass » (maquette
  `maquette/valve-bypass.html`) : une Item Valve Control par Mineshaft Drill sur le collecteur de têtes, au lieu d'un
  té. Le wiki (Miraheze, page « Pipes », rév. 44868 ; pas de page « Item Valve Control », Fandom illisible) donne
  seulement 5 000 $, 6 × 2 studs, « 40 units input/30 units output/40 units bypassed », « 120 units/s input,
  bypassed 60 units/s output » et « Outputs the input item to the bypass output in the set amounts. If integrated
  overflow is enabled it will overflow, preferably into the straight direction. » **À relever en jeu** : (a) ses
  prises (entrée, sortie droite, sortie bypass) et sa taille en cases (3 × 1 attendu) ; (b) ce que règle « set
  amounts » (nombre d'objets, par quoi, ou proportion) ; (c) bypass servi, l'objet suivant part-il tout droit ou la
  valve bloque-t-elle ; où s'active « integrated overflow » ; (d) prises du Mineshaft Drill (jamais relevées : le
  plan les suppose) et nombre de têtes que son entrée accepte. Rien n'est codé avant ce relevé.
  **Relevé du 2026-12-13** (éditeur de bâtiments, export du joueur, et captures de la fenêtre « Configure Valve » et
  de l'écran du foreur) : Item Valve Control 1 × 3 cases, entrée en bas, sortie « non-bypassed » en haut, sorties
  « Bypassed items 1/2 et 2/2 » à gauche et à droite de la case du milieu ; réglages « Amount to bypass in % »
  (nombre, 100 par défaut) et « Bypass flow if it cannot distribute » (OFF/ON). Selon l'utilisateur : à 75 %, 75 objets
  sur 100 vont sur le côté et 25 tout droit ; ON laisse le flux continuer tout droit quand les côtés sont pleins (c'est
  l'« integrated overflow » du wiki). Mineshaft Drill 14 × 14 : entrée de tête en bas case 4 (« max 1 unit »),
  sorties en bas cases 6 à 9, acide ou eau en haut case 8, Machine Oil en haut case 7, Dynamite à gauche case 7,
  « Unused node » fluide à gauche case 8, prise haute tension. Intégré dans `data/ports.json` et
  `data/interfaces.json`, et l'option est codée (`src/engine/build/valves.ts`) : valve k réglée sur
  servies ÷ (servies + restantes), au centième : 12,5, 14,29, 16,67, 20, 25, 33,33, 50 % pour 8 foreuses, la
  dernière sur la sortie droite. **Réponses du 2026-12-13** : (e) décimales acceptées (l'utilisateur a tapé 66.66) ;
  (f) avec les deux côtés raccordés, la part se partage à égalité (66.66 : un tiers par sortie) ; (g) le wiki
  (Mineshaft Drill, rév. du 2026-11-23) donne quatre sorties d'objets et, par profondeur, quatre produits dans un ordre
  fixe, sans dire quelle case sort lequel : le plan suit l'ordre du tableau (cases 6 à 9), et le foreur détruit ce qui
  bouche une sortie (« void clogged outputs ») ; **reste ouvert** : la case de chaque produit ; (h) rien dans le wiki
  sur une perte de têtes ; la page « Pipes » dit seulement que l'« integrated overflow » déborde de préférence tout
  droit : **reste ouvert**, supposé non (consigne de l'utilisateur).
- **ENR-01** (2026-12-09) Retour d'un joueur sur l'énergie (source « joueur ») : moteur diesel modulaire plutôt que
  Large Diesel Engine ; Coal Power Plant par défaut, au-delà d'environ 100 MMF/s ; turbines 0 : 5 ou 1 : 5 ; moteur
  32 cylindres, réglage 14 : 59. Confirmés par Miraheze : 32 cylindres, rapport 14, accélérateur 59 % (3 MMF/s,
  0,092 L/s, `modular.json` « 32-cylinders ») ; 0 : 5 et 1 : 5 dans les tableaux de sob_ad (6 kL/s : 0 : 5 de 230 à
  285 °C, 84-85 MMF/s ; 1 : 5 au-dessus de 330 °C, 101 MMF/s et plus) et 0 : 5 dans le guide de la Coal Power Plant.
  Le seuil de 100 MMF/s n'est pas une valeur du jeu (choix de conception proposé par le joueur).
- **ENR-02** (2026-12-09) Coal Power Plant, guide Miraheze rév. 45150 (2026-12-08) : deux centrales, un Heat Exchanger
  chacune, 4 turbines 0 : 5 = 340 MMF/s ; « 88/s Coal » pour les deux (Coal Feeder 27,5 % = 44/s ; page principale
  rév. 45055 : 2,5 % = 4 Coal/s, minimum 8/s). Une centrale seule = 170 MMF/s et 44 Coal/s : **déduction** (moitié du
  montage). Température et débit de la vapeur du Heat Exchanger non donnés : 0 : 5 ou 1 : 5 ne se choisit pas sans
  eux. Le guide ne parle pas de la 1.1 (« CPP revamp », NUC-10) : chiffres de la 1.0.
- **ENR-03** (2026-12-09) Coal Power Plant, consommation propre : le guide donne « 10.95 MMF/s » au réglage de référence
  (systèmes au repos compris), « ~33 MMF/s » pour tout le montage, 17,3 MMF/s pour la production de soude et d'HCl,
  6,58 MMF/s pour les têtes de forage. Par centrale ou pour les deux ? À retirer de la puissance ou non ? Les 2 L/s de
  Sodium Hydroxide Solution et d'HCl (polisseurs) sont-ils une consommation continue de la centrale ?
- **DIF-01** (S51, 2026-11-11) Difficulté : liste des recherches bloquées prise chez Industrialist Calculator (`researchRules.ts`) ; le wiki (Game Difficulties) ne cite que des familles (renouvelables, batteries, poteaux…). En Impossible², le wiki ajoute le Power Rate Calculator, absent de la liste. Seules les recherches citées sont bloquées (décision du 2026-11-11), à confirmer en jeu.
- **2026-12-09, doutes décrits en entier** (demande de l'utilisateur) : chaque valeur à vérifier affichée par le site
  (Contribuer › Valeurs à vérifier) dit ce qu'on sait (valeurs et sources), ce qui manque, et quoi relever en jeu
  (où, avec quel réglage, comment l'envoyer). Textes : `src/i18n/vues/doutes.fr.ts` et `.en.ts` ; posés par
  `src/engine/doubts.ts` ; le test `src/engine/doubts.test.ts` vérifie qu'aucun doute affiché n'en manque. Le
  `detail` des données reste la version courte (pastilles, menu « À régler »). Fiches des familles sans numéro :
- **DOU-01** (2026-12-09) Machines sans recherche connue (12 : Advanced Diesel Refinery, Advanced Electric Furnace,
  American Oil Rig, Cat Assembler, Fancy Coal Drill, Industrial Drill, Industrial Press, OG Oil Rig, Residue Refinery,
  Sand Excavator, Soil Excavator, Uranium Drill) : ni l'infobox ni Module:RS/Data. Toutes « Limited » sur Miraheze sauf
  l'Industrial Drill. Le site ne s'en sert que si le joueur les coche (Mon usine › Machines spéciales possédées). À
  relever : le nœud qui les débloque, ou comment on les obtient.
- **DOU-02** (2026-12-09) Pollution donnée en plage : Foundry (0,05 à 0,29 %/h), Large Diesel Engine (0,432 à
  0,648 %/h). Borne haute retenue (prudence, 2026-10-13). À relever : ce qui la fait varier et la valeur de chaque cas.
- **DOU-03** (2026-12-09) Chemical Plant : pollution « Depends on recipes », sans chiffre ; comptée inconnue. À relever
  recette par recette.
- **DOU-04** (2026-12-09) Air Separation Unit, Residue : le module dit « world_pollution » sans quantité ; les plans
  appliquent la formule de la page (« Formulae » : 1 L/s jusqu'à 10 %, pollution ÷ 10, 20 L/s dès 200 %). Voir POL-14.
  À confirmer en jeu.
- **DOU-05** (2026-12-09) Cat Assembler : énergie de mode « maxwell », base 0 MF, mode non expliqué ; comptée 0.
- **DOU-06** (2026-12-09) Logic Assembler (2x Microchip) : durée « semi-random » sans valeur de base ; le craft est
  inutilisable par le calcul tant qu'une durée moyenne n'est pas relevée.
- **DOU-07** (2026-12-09) Entrées citées deux fois par le module de recettes, additionnées : Chemical Reactor (Gold
  Ingot, Sulfuric Acid, 7), Heat Exchanger et Vertical Heat Exchanger (Distilled Water, 800). Somme réelle ou doublon
  du wiki ?
- **DOU-08** (2026-12-09) Tree : « au moins 2 » Oak Logs par arbre (2 comptés) ; pousse en valeurs arrondies selon la
  pollution (« ~363 s » de 0 à 5 %).
- **DOU-09** (2026-12-09) Firebox : vapeur « around 190 » °C sur la page, contre 105 à 115 °C relevés en sortie de
  Boiler (2026-10-12, `releves.json` `steamObservedC`). À relever : température et puissance d'une installation.
- **DOU-10** (2026-12-09) Gas Burner : 4,5 à 5 MMF/s par brûleur, borne basse retenue. À relever selon le gaz.
- **MSD-01 à MSD-07** (remarque n°16, 2026-11-16 ; fiches rétablies le 2026-12-09, elles étaient citées par
  `data/mineshaft.json` et le site sans figurer ici) : Mineshaft Drill, écarts entre la page Miraheze (rév. 44241) et
  Industrialist Calculator (détail : `COMPARAISON-POLLYWRATH.md`).
  - **MSD-01** « Resource Modifier » de la perte de durabilité (0,5 × tête × acide × Resource Modifier × Speed
    Modifier) : non chiffré par le wiki, compté 1.
  - **MSD-02** Trajet : le wiki donne 50 m/s (100 avec Machine Oil) sans dire si la tête fait l'aller-retour à chaque
    changement ; repris d'Industrialist Calculator : aller-retour 2 × profondeur ÷ vitesse à chaque tête.
  - **MSD-03** Changement de tête : non dit par le wiki ; 12 s repris d'Industrialist Calculator.
  - **MSD-04** Énergie : wiki 3,1 MMF/s en forage (0,1 au repos + 3), consommation au repos au changement ; trajet
    compté 3,1 faute de source (Industrialist Calculator : 2 / 0,5 / 0,1 MMF/s).
  - **MSD-05** Acide : compté pendant l'extraction seulement, comme Industrialist Calculator ; le wiki ne dit rien.
  - **MSD-06** Durée de vie d'une tête : 100 ÷ perte, sans arrondi (Industrialist Calculator arrondit au-dessus) ;
    non dite par le wiki.
  - **MSD-07** Rendements : écarts de décimales avec Industrialist Calculator (2 000 m Raw Lead 9,27 / wiki 9,3 ;
    4 000 m Table Salt 58,54 / 58,84 ; 7 000 m Rock absent du wiki ; 7 800 m Medium Earth Fragment 7,67 / 6,67) ;
    valeurs du wiki retenues.
- **VID-01** (2026-12-10) **Electrolysis Plant et Mineshaft Drill détruisent seuls leur surplus** : retour d'un joueur sur
  l'Electrolysis Plant, **confirmé** par Miraheze (page Electrolysis Plant, rév. 44629 : « one of the very few machines
  that void clogged outputs » ; Mineshaft Drill, rév. 44241, même phrase) et par Fandom (Electrolysis Plant, rév. 17170).
  Toutes les sorties des trois recettes de l'Electrolysis Plant. Le plan ne les dit plus à évacuer, l'usine n'y pose plus
  de tuyau et le bac à sable ne ralentit plus ces machines. Le changelog 1.1 étudié n'en dit rien.
  Non étendu, à décider : **Quarry** (Miraheze : seulement avec Soil & Clay).
- **VID-02** (2026-12-10) **Air Separation Unit, gaz détruits** : retour d'un joueur (« air separtion tower also auto
  voids »), **confirmé** par Miraheze (page Liquid Oxygen : « voids clogged outputs (excluding its Residue output) » ;
  description de la machine : « Does not shut off automatically when full on gasses »). Liquid Nitrogen, Oxygen et Argon
  en trop ne sont plus à évacuer ; le **Residue** le reste.
- **VID-03** (2026-12-10) **Quand ces machines s'arrêtent-elles ?** Air Separation Unit, **réglé** : elle s'arrête quand
  son Residue est plein et continue gaz pleins (le joueur a corrigé son premier message, d'accord avec le wiki) ; c'est
  ce que fait le bac à sable. Reste : l'Electrolysis Plant et le Mineshaft Drill s'arrêtent-ils toutes sorties pleines ?
  Le bac à sable suppose que non ; sans effet sur les plans. À relever en jeu : remplir toutes leurs sorties.
- **VID-04** (2026-12-10) **Air Separation Unit, énergie en continu** : gaz pleins, elle consomme sans arrêt (joueur :
  25 MMF/s ; wiki et guide Discord d'un joueur du 2026-04-29 : 20, retenu). Décision de l'utilisateur : le plan, le
  graphe et l'énergie autonome comptent chaque machine posée à 20 MMF/s, et tout son Residue en sortie ; une remarque
  explique comment la brider (guide, **non vérifié** : 40 L de Residue par impulsion, 6 ticks/s, 1 000 ticks au plus
  par horloge ; intervalle = 40 ÷ Residue à retirer par seconde × 6).
- **VID-05** (2026-12-11) **Air Separation Unit, câblage** : elle demande du HV (Miraheze), or le plan ne pose que des
  poteaux jusqu'au HMVT (6 MMF/s). À 20 MMF/s, il la laisse sans poteau et le signale ; avant, sous-utilisée, elle
  recevait un HMVT trop faible. **Fait le 2026-12-11** : le plan de pose (module et usine entière) lui donne des
  **HV Poles** (seul poteau qui porte 20 MMF/s : 8 nœuds × 120 MMF/s) et compte un **HV Transformer** (750 k$) dans ses
  pièces ; l'usine relie chaque branche HV à l'arrivée par un HV Transformer, sans passer par le réseau normal, et
  ne donne jamais de HV Pole aux autres machines. Reste à relever en jeu :
  - **VID-06** Ports de l'ASU (dont sa prise HV) : non relevés, le plan suppose une prise au centre ; ports du HV Pole
    et du HV Transformer non relevés non plus, donc le bac à sable et le schéma ne tracent pas les câbles HV.
  - **VID-07** Où brancher le HV Transformer : le plan le met à l'arrivée électrique (réseau normal → HV), un par
    branche HV. Le réseau normal doit alors porter 20 MMF/s par ASU jusqu'au transformateur, plus qu'un HMVT (6) :
    à vérifier si plusieurs câbles en parallèle suffisent, ou s'il vaut mieux une Modular Turbine (HV direct).
  - **VID-08** Le Mineshaft Drill demande aussi du HV (Miraheze, rév. 44241 : « Regular Power cannot be used to power
    the Mineshaft Drill ») : **fait le 2026-12-11**, il reçoit des HV Poles comme l'ASU. Ses ports ne sont pas relevés
    non plus (prise supposée au centre).
- **MAJ-01** (2026-12-17) **Mise à jour 1.1 intégrée** d'après Miraheze (relu le 2026-12-17) et les captures de l'arbre en jeu
  (2026-12-10). Choix faits, à confirmer en jeu :
  - **MAJ-02** Crude Oil chaud : le wiki n'a plus qu'un seul « Crude Oil ». Les données gardent un fluide à part, « Crude Oil
    (600 °C) », pour ne pas oublier les Liquid Boilers devant le Crude Oil Separator. Le bonus au-delà de 630 °C (Gas
    Compressor + Boiler, jusqu'à +25 %) n'est pas compté.
  - **MAJ-03** Gas Cryogenic Plant : −45 °C avec le refroidisseur intégré (sa consommation n'est pas chiffrée) ; plus froid,
    réfrigérant obligatoire, débit et machines (Gas Compressor, Electric Radiator, Turbo Expander) inconnus. Le calcul évite
    ces recettes tant qu'une autre convient ou que le joueur ne les choisit pas.
  - **MAJ-04** Gas Turbine (rév. 46410) : seuls les quatre montages mesurés du wiki sont proposés (3:3:3:7 et 4:3:4:9, Methane
    360 L/s, avec ou sans Machine Oil). Pollution « Depends » : inconnue. Ports et assemblage non relevés.
  - **MAJ-05** Industrial Firebox : le wiki ne liste plus que le Coke Fuel ; les trois autres combustibles sont recalculés avec
    ses énergies de combustion (300 kMF et 900 kMF par cycle).
  - **MAJ-06** Modular Turbine (rév. 46473) : nouveaux tableaux de 8 à 24 kL/s, sans 0 : 5 ni 6 kL/s. La page de la Coal Power
    Plant 1.1 ne donne ni puissance ni charbon (son guide est rangé « old ») : la centrale du site reste en chiffres 1.0,
    marquée peu fiable (ENR-02).
  - **MAJ-07** Tailles changées par le wiki : Natural Gas Well 16 × 14 et Plastic Refinery 15 × 10. Leurs relevés de ports,
    faits sur les anciennes tailles, sont retirés : à relever de nouveau.
<!-- notes-manuelles:fin -->
