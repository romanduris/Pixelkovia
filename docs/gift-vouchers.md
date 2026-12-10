# Darčekové poukazy Pixelkovia

Každý darčekový kód zníži celý aktuálny výber v pokladnici na **0 €** vrátane kníh, Atlasu a voliteľnej druhej hry. Každý možno použiť na **jednu dokončenú objednávku**, bez nastavenej expirácie. Nedokončená pokladnica poukaz nespotrebuje. Rozpracovaný nákup ho rezervuje; pri úprave objednávky alebo po skončení 30-minútovej relácie sa rezervácia uvoľní až po bezpečnom overení Stripe. Dokončená relácia ostáva rezervovaná aj počas čakania na webhook.

## Nová tlačová sada · 10. 12. 2026

Aktuálne PDF obsahuje štyri nové jednorazové poukazy: **XN8ZH5**, **JU3BA4**, **WSU5M7** a **J2GSF2**. Každý kód má šesť znakov, iba veľké písmená a číslice. V databáze sa ukladajú normalizované na malé písmená; zadávanie nerozlišuje veľkosť písmen. Všetky majú nulovú cenu a pôvodné pravidlá jednorazového uplatnenia. Pridané migráciou `0030_four_gift_vouchers.sql`.

Pôvodné kódy KOVO, SANDY a ROSOS zostávajú v databáze so svojím doterajším stavom; nová tlač ich nemení ani neobnovuje. Samostatný LINHY je platený poukaz za 1 € a do tejto darčekovej sady nepatrí.

## Tlač a použitie

- [Náhľad a PDF v administrácii](https://pixelkovia.rodulab.com/admin/vouchers); odkaz „Darčekové poukazy“ je aj v navigácii administrácie.
- [PDF A4](https://pixelkovia.rodulab.com/admin/vouchers.pdf) vyžaduje prihlásenie správcu. Tlačiť na A4, v skutočnej veľkosti **100 %**, bez prispôsobenia a bez hlavičky/päty prehliadača. PDF už obsahuje farby.
- Papier rozstrihnúť pozdĺž dvoch prerušovaných osí. XN8ZH5 je vľavo hore, JU3BA4 vpravo hore, WSU5M7 vľavo dole a J2GSF2 vpravo dole.
- QR otvorí verejnú ponuku `https://pixelkovia.rodulab.com`. Obdarovaný si vyberie obsah, klikne na „Mám zľavový kód“, zadá kód a dokončí objednávku zdarma so svojím e-mailom. Prístup dostane existujúcim systémom doručovania.

## Zdroj a overenie

Zdroj tlače je `gift-vouchers.html` a `gift-vouchers.css`; obrázok je existujúci schválený Guardy. QR a jednopagové PDF obnoví `scripts/export-gift-vouchers.cjs`. Ako pri existujúcom exporte pracovných listov sa voliteľné autorské moduly Playwright a qrcode inštalujú mimo repozitára a odovzdajú cez `PLAYWRIGHT_MODULE` a `QRCODE_MODULE`.

Kódy sú v existujúcej produkčnej D1, migrácia `0028_gift_vouchers.sql`. Verejný katalóg ich neobsahuje; pokladnica overuje zadaný kód serverom. Unikátna rezervácia vzniká v rovnakej transakcii ako checkout. Spotrebovanie poukazu vzniká v rovnakej transakcii ako obe prípadné objednávky, oprávnenia a šifrované doručovacie údaje. Vyžaduje správnu rezerváciu a dokončenú nulovú Stripe Session; prístup vytvára existujúci podpísaný webhook. Opakované udalosti nevytvoria ďalšie objednávky. Administrácia v platbách zobrazuje konkrétny darčekový kód.

PDF, jeho náhľad, QR aj tlačové štýly majú serverovú rolu `admin`; priamy `_protected` prístup zostáva 404. Herné materiály, úlohy a nahrávky sa nemenia. Produkčné darčekové kódy sa pri overovaní nespotrebúvajú.
