# Réponse à « Jolly Intersection Pipe Hater » (brouillon, jamais posté par Claude)

À poster par l'utilisateur, **après le déploiement** des lots 1 à 4 (rien n'est en ligne au 2026-12-13). Ton du fil :
messages courts et décontractés, il a attendu (« now time to wait like 6 hrs »), il prépare ses examens.

---

Hey @Jolly Intersection Pipe Hater, sorry for the wait, and thanks a lot for the detailed feedback (and good luck with
your finals!). Here's what changed, point by point. Tell me if I got each problem right; if not, the easiest way to
show me is a screenshot, your exported graph file (the `_save.json`), the share link of your design, or the values
you see in game.

**1. Import button**: it's now in the "This plan" panel, right under "Edit or share" (on mobile: Summary tab, same
place). Is that where you wanted it?

**2. Imported flowcharts**: you were right, every building with settings was dropped, along with all of its links.
Chemical Plant, Mineshaft Drill, Tree Farm, Air Separation Unit (and Boiler, Alloyer, Steam Cracking Plant…) now
come in with their own settings (speed/efficiency, depth/head/acid/oil, trees/harvesters…), the same machine counts
and the same links. I rebuilt your Coal graph from your screenshot: 18 nodes, nothing missing. Export back to
Industrialist Calculator keeps your settings too. Can you try importing your real file?

**3. HCl through Table Salt + Sulfuric Acid**: half right, and it helped a lot. The solver counted fractional
machines, so the sulfuric acid route looked smaller; once every machine is rounded up, electrolysis wins (7,548 floor
cells vs 8,060 at 352 Coal/s). It now compares with whole machines, and your 352 Coal/s plan uses electrolysis. On
your "total area" point: the site now also lays out its 2–3 best plans in the background and keeps the smallest one
by width × height, because, like you said, the extra steps add modules and pipes that floor cells don't count.

**4. Valve bypass for drill heads**: done. In This plan › Build plan › Construction, "Drill heads: Valve bypass"
replaces each tee on the drill-head line with an Item Valve Control, already set: "Amount to bypass in %" (12.5,
14.29, 16.67, 20, 25, 33.33, 50 % for 8 drills, from the inlet to the end) and "Bypass flow if it cannot distribute" ON. The last
drill sits at the end of the line, with no valve. Each valve shows its setting when you tap it, and the .msch
schematic places them too. Is this how you'd build it in game?

**5. T3 only**: that option moved into the same "Construction" block, with the others: pipes (cheapest / Tier III),
Overflow Gate (if needed / never), crossings (Intersection / Rusty 2×2), drill heads.

**6. Common items**: I tested gearboxes, crankshafts and lots of coal (50/s, 352/s, 1000/s): none of them got
bigger, and some got smaller. If you find a case that still looks wrong, send it!

**And for everyone who wants a more reliable tool**: a lot of game values still aren't on the wiki, so the site marks
them "to verify". You can help here: https://industrialist.myprisme.fr/#contribuer/verifier. The page opens on the
"From the last plan" tab (only the values your last plan used); the **"All"** tab has the full list. Each one
says what we know, what's missing and what to look at in game. Even one answer helps.

---

# Réponse 2 (à ses messages « it doesn't go exactly with the flow chart » et « 352 = 88 × 4 »)

À poster par l'utilisateur après le déploiement du lot 5.

---

Thanks for the save file, it made this easy to track down! You were right: after an import, the Factory, dashboard and
build plans still followed our own solver's proposal until you clicked "Recalculate", and that proposal picks its own
recipes (hence the rock and grinders instead of your Iron Drills). Recalculate also re-optimises, so it could change
your split between the Blast Furnace and the Blast Furnace MK2.

Now an imported graph is followed as is: same recipes and same machine counts. With your 352 coal/s file: 31.8 Iron
Drills, 0.75 Blast Furnace + 1 Blast Furnace MK2, 10.6 Ingot Molders… The banner says "Plan taken as is from your
imported graph". "Recalculate" is still there if you want our solver to optimise it, but only when you ask.

And got it for 352 = 4 × 88: the plan already splits the coal into 4 parallel collectors. Is 88/s per line what you'd
expect in game, or would you rather have it as a setting?

---

# Réponse 3 (à « above 50 machines it makes a really long line and not a square »)

**NE PAS POSTER telle quelle (2026-12-14).** Vérifié ensuite dans le navigateur : sur le site, chaque essai passe par
le simulateur du bac à sable, et il refuse tous les blocs repliés (60 Iron Drill : « ne reçoit pas assez de Raw Iron »,
la sortie reste bouchée). La longue bande revient donc même avec « Compact shape » en premier. Les chiffres ci-dessous
viennent des tests sans simulateur. À réécrire une fois le repli corrigé.

---

That one is a setting: by default, module layout ranks "Floor space" first, and a single long strip uses the least
floor area, so it wins. If you put "Compact shape" first (Build plan > More options > Module layout, drag it to the
top), the same modules fold into 2 to 4 stacked rows fed by main pipes. For example, 60 Ingot Molders go from 122×10
to 45×39, and 60 Blast Furnaces from 242×25 to 87×75. It applies to the Factory too.
