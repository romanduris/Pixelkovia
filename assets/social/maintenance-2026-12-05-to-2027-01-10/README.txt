PIXELKOVIA · UDRŽIAVACIA KAMPAŇ
5. december 2026 – 10. január 2027

Pripravené na kontrolu a manuálne naplánovanie vlastníkom. Nič sa automaticky
nepublikuje ani neplánuje; nevytvára sa platená reklama.

FINÁLNE SÚBORY
10 × *_feed.png: 1080 × 1350 px (4:5), sRGB.
10 × *_story.png: 1080 × 1920 px (9:16), sRGB.
Každá Story má vlastnú generovanú scénu a kompozíciu; nie je orezom feedu.
Názvy obsahujú presný plánovaný dátum publikovania.

KONTROLA A PLÁNOVANIE
OTVORIT-NAHLAD.html – všetkých desať dvojíc, texty a odkazy na finálne PNG.
PREHLAD-10-PRISPEVKOV.jpg – všetkých desať feed obrázkov naraz.
PREHLAD-10-STORIES.jpg – všetkých desať Stories naraz.
SOCIAL_POSTS_2026-12_2027-01.md – hotové texty pre Facebook aj Instagram,
krátke voliteľné texty pre Story a odporúčané dátumy/časy.
PUBLIKACNY-PLAN.csv – pracovný prehľad; nejde o garantovaný importný formát MBS.
Časy sú návrhom v pásme Europe/Bratislava, nie optimalizáciou z Insights účtu.

Pri ručnom nahratí zvoľte príslušný formát PNG. Pre Stories pridajte natívnu
klikateľnú odkazovú nálepku „Pozrieť Pixelkoviu“ na
https://pixelkovia.rodulab.com/ (odporúčane x270/y1500, 540 × 120 px).
Horných 15 % a spodných 20 % Story zostáva bez reklamného textu.
Krátky Story text je voliteľný; obrázok už má jeden slogan. URL v popise
Instagramu nie je klikateľná. Odkaz v BIO spomínajte iba ak je nastavený.

PÔVOD A VIZUÁL
Nové rodinné scény vznikli vstavaným image_gen. Ide o generované ilustračné
fotografie, nie skutočných zákazníkov ani recenzie. Papierové a mobilné rekvizity
sú ilustračné, nie presné zobrazenie konkrétnych úloh alebo herného rozhrania.
Úkryty slúžia ako námet; skutočná príprava sa riadi rodičovským návodom.
Papiere neobsahujú kompletné platené pracovné listy, riešenia ani funkčné QR.
Nepoužívajú sa žiadne zákaznícke tvrdenia, ceny či sľuby darčekového poukazu.
Vianočné texty hovoria o spoločnom zážitku; darčekový poukaz zostáva odložený.

Identita vychádza zo schváleného A1, coveru B a pôvodných postáv. Logo je natívna
sadzba pôvodnej štvorice mätových pixelov a názvu Pixelkovia podľa existujúceho
campaign design.cjs. Typografia: pôvodné Manrope ExtraBold, DM Sans Medium,
Caveat; žiadna typografia nie je generovaná v scéne. Pôvodní Piko, Guardy a Pixi
sú vložení z už schválených transparentných súborov bez prekreslenia; Guardy má
oranžový štít, tyrkysovú kravatu a cyanovú kľúčovú dierku. Mená postáv nie sú
súčasťou obrázkov. Obrazové referencie sa používajú iba ako štýlové podklady.

ZDROJE A ÚPRAVY
campaign.json – schválené zadanie, texty a kompozičné scenáre.
prompts.json – úplné generačné zadania a referencie.
sources/ – samostatne generované fotografické scény bez reklamnej typografie.
editable/ – SVG s editovateľným logom a sloganom; spoločné podklady a fonty
sú uložené iba raz v sources/ a prepojené relatívnymi cestami. Pri presúvaní
autorských súborov zachovajte štruktúru celého priečinka kampane.
previews/ – náhľady pri šírke 360 px.
artwork.json – rozmery, pôvod, kontrolné súčty a namerané hranice textu.
render.cjs – offline export cez existujúci admin/node_modules/sharp.

Obnovenie exportov:
node assets/social/maintenance-2026-12-05-to-2027-01-10/render.cjs

Autorské súbory assets/social sa nevkladajú do verejného aplikačného balíka.
Toto je obsahová dodávka do repozitára; produkčný web nie je jej cieľom nasadenia.

KONTROLA ODOVZDANIA · 4. 12. 2026
Vizuálne skontrolované všetky feedy a Stories v prehľadoch aj mobilné náhľady.
Overené: 20 nezávislých zdrojových scén, presné rozmery, nepriehľadné sRGB,
kontrolné súčty exportov, 10 dátumov, 10 Facebook a 10 Instagram textov,
CSV s desiatimi riadkami a správnym časovým pásmom, všetky prepojené podklady
SVG a bezpečné hranice textov Stories. Build node scripts/prepare-static.mjs
prešiel; sociálna kampaň nie je súčasťou dist/funnel. Verejná aplikácia preto
nemá z tejto obsahovej dodávky žiadny nový artefakt na nasadenie.
