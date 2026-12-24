# ProofBIM

[Interaktivni demo](https://dragan2234.github.io/proofbim/) · [Verifier](https://dragan2234.github.io/proofbim/Verifier.html) · [Uputstvo](README.txt)

Eksperimentalna provera visine 3D modela. Otvori verifier i izaberi **Isprobaj javni dokaz za 24 m**.
Za sopstveni test koristi probni OBJ sa 3–256 temena. Obrada korisničkih modela odvija se u pregledaču.

Dokaz pokriva samo vezane Z koordinate zaokružene na milimetar. Ne potvrđuje poreklo ili potpunost modela, odmak od parcele ili usklađenost sa propisima.
Protokol nije nezavisno pregledan. Koristi samo nepoverljive primere. Privatne podatke za obnovu ID-ja čuvaj lokalno.

## Razvoj

Pokreni `python3 build.py` pa `node tests.cjs` (Node 24). Testovi proveravaju i priloženi primer.
Priložena biblioteka noble-secp256k1 2.2.3 koristi [MIT licencu](src/LICENSE-noble.txt).
