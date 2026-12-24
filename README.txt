ProofBIM 0.4 · Visina i odmak

1. Isprobaj korekciju
Otvori index.html, izaberi Preblizu ivici i pogledaj osnovu. Desno ostaje 2 m.
Primeni korekciju pomera zgradu 3 m ulevo. Sada desno ostaje tačno 5 m.
Izaberi Generiši i proveri dokaz. Kod primera Previsoka korekcija smanjuje broj
spratova. Korekcije su dostupne samo za demo zgradu i ne menjaju uslove.

2. Proveri dokaz bez modela
U Verifier.html izaberi javni primer ili ručno unesi ID iz Parcel-ID.txt,
kotu 24 m i odmak 5 m, pa izaberi Parcel-proof.json. Ako promeniš jedan uslov,
čak i na blaži, taj dokaz više ne odgovara zahtevu. Automatski primer je dostupan
na sajtu. Za rad bez mreže preuzmi HTML i prateće probne fajlove.
Za Example-ID.txt i Example-proof.json izaberi staru verziju i 24 m. Ta provera
pokriva samo visinu. Za stari model napravi novi ID u 0.4 jer stariji privatni
fajlovi za obnovu nisu kompatibilni.

3. Sopstveni model
Izvezi jednostavan OBJ iz 3ds Maxa bez terena i okruženja. Centar parcele je
(0,0,0), X je duža osa. Izaberi jedinice i osu visine. Example.obj koristi m i Z.
Za dokaz koristi 3–256 temena. Kod većih modela dostupna je lokalna provera.
Ako koristiš pojednostavljen izvoz, dokaz važi samo za njega.
U odvojenim koracima napravi ID i sačuvaj PRIVATE-opening.json samo kod sebe.
Za obnovu ID-ja upotrebi isti model, postavke i privatni fajl. Promena pravila
zadržava ID. Promena geometrije zahteva novi ID.
Primalac treba nezavisno da utvrdi ID i oba uslova pre prijema dokaza.
Pošalji mu JSON dokaza. Lokalni izveštaj otkriva mere i nije dokaz.

4. Granice
Lokalna provera koristi decimalne koordinate uz toleranciju 1e-9 m. Za dokaz
se XYZ zaokružuju na milimetar (Math.round). Svako vezano teme mora zadovoljiti
|X| ≤ 20000 − d, |Y| ≤ 15000 − d i h − 1048575 ≤ Z ≤ h u milimetrima.
Javni su ID, uslovi i broj temena. ID povezuje Pedersenove obaveze za XYZ sa
zasoljenim otiskom trouglova. Verifier ne proverava otvaranje tog otiska,
postojanje validnog OBJ-a, jedinice, orijentaciju, poreklo ili potpunost modela.
Bez nezavisno prihvaćenog ID-ja autor može izabrati drugi skup tačaka.
Prototip nema nezavisnu reviziju. Koristi samo nepoverljive primere.
Ovo nije provera urbanističkih propisa i ne služi za građevinske dozvole.

5. Razvoj
Za pet granica koriste se bitni Schnorr OR dokazi na secp256k1. Vreme i veličina
dokaza rastu linearno sa brojem temena. Biblioteka @noble/secp256k1 2.2.3,
MIT, Paul Miller. Originalni index.js umotan u lokalnu funkciju umesto ESM izvoza.
https://github.com/paulmillr/noble-secp256k1/tree/2.2.3
python3 build.py regeneriše HTML iz src/. node tests.cjs pokreće testove u Node 24.
