ProofBIM 0.3 · eksperimentalni dokaz visine
===========================================

Raspakuj ZIP. Otvaraj lokalne HTML fajlove u savremenom Chrome-u. Svi resursi su priloženi.
Za demonstraciju koristi samo probne ili nepoverljive modele.

1. PROVERA BEZ MODELA
Otvori Verifier.html. Kopiraj ID iz Example-ID.txt (bez novog reda).
Upiši 24 kao limit u metrima. Izaberi Example-proof.json i klikni Proveri dokaz.
Promeni limit na 23 i ponovi. Dokaz mora biti odbijen. Svaki dokaz je za tačan
limit, pa ga i promena na 25 čini neodgovarajućim za novu proveru.
Primer ID-ja u paketu je demonstracija, a ne potvrda porekla.

2. NAPRAVI NOVI DOKAZ
Otvori ProofBIM-MVP.html. Učitaj Example.obj (metri, Z gore) ili svoj jednostavni
OBJ bez okruženja. Koristi pravougaonu parcelu centriranu u (0,0,0). Izaberi
ispravne jedinice i osu visine. Postavi kotu 24 za primer.
U odeljku 02 napravi ID modela preko odvojenih koraka ili izaberi Generiši i proveri dokaz. ID kopiraj i dogovori sa primaocem pre provere.
Otvori Kako sačuvati identitet modela i sačuvaj PRIVATE-opening.json samo kod sebe.
Generiši dokaz i preuzmi ga. Primaocu prosledi samo fajl dokaza. Verifier radi
bez OBJ-a. Ne šalji lokalni izveštaj ako ne želiš da otkriješ mere.
Svako novo vezivanje daje novi ID. Za obnovu učitaj isti OBJ sa istim postavkama
i izaberi Obnovi ID sa privatnim fajlom. Promena limita ne menja ID.
Kod velikih scena eksportuj probni model malog broja poligona. Dokaz tada
važi isključivo za taj izvoz. Nema automatskog prenosa na celu scenu.

3. GRANICE
Lokalna provera visine i odmaka koristi decimalne koordinate. Za dokaz se Z
zaokružuje na najbliži mm (Math.round, na pola ka +beskonačnosti). Manja
odstupanja mogu dati drugačiji rezultat. Dokazuje se samo da su sve vezane
Z vrednosti u intervalu [limit_mm - 1048575, limit_mm]. Nema provere odmaka
u dokazu. Broj temena, limit i ID su javni. Lokalni SHA-256 izveštaj nije ID.
ID je vezan za listu Pedersenovih obaveza za Z i zasoljen otisak XY i površina.
Verifier ne proverava otvaranje tog otiska, postojanje validnog OBJ-a, jedinice,
orijentaciju, poreklo ili potpunost objekta. Bez nezavisno prihvaćenog ID-ja
autor može odabrati proizvoljan drugi skup tačaka. Nije za građevinske dozvole.
Ovo je istraživački prototip bez nezavisne revizije ili formalnog dokaza
bezbednosti. Ne koristiti kao zaštitu poverljivih ili ugovornih podataka.

4. IMPLEMENTACIJA
Za svaki Z postoji C = rG + ZH na secp256k1. H je deterministički izvedena tačka
iz javnog domena. Za svaku od 20 binarnih cifara razlike limit - Z generiše se
obaveza D sa težinom 2^j i Schnorr OR dokaz za 0 ili 2^j. Fiat–Shamir izazov
uključuje domen, ID, limit, indekse, D i oba najavna elementa. Verifier proverava
i zbir D = limit*H - C za svako teme. Vreme i veličina dokaza rastu linearno.
Ograničenje 256 temena važi za dokaz. Geometrijski pregled podržava veće modele.
Biblioteka @noble/secp256k1 2.2.3, MIT, Paul Miller. Originalni index.js umotan
u lokalnu funkciju umesto ESM izvoza. https://github.com/paulmillr/noble-secp256k1/tree/2.2.3
Biblioteka obezbeđuje operacije na krivoj. Protokol i integracija su eksperimentalni.

5. RAZVOJ
python3 build.py regeneriše oba HTML fajla iz src/.
node tests.cjs pokreće testove u Node 24 sa simuliranim DOM-om i proverava priloženi
par Example-ID.txt i Example-proof.json. Nije test renderovanja u pravom browseru.
