# ProofBIM

[Website](https://dragan2234.github.io/proofbim/?v=07) · [Review workspace](https://dragan2234.github.io/proofbim/review.html#model) · [Legacy verifier 0.5–0.6](https://dragan2234.github.io/proofbim/legacy.html) · [Srpski demo 0.4](https://dragan2234.github.io/proofbim/ProofBIM-MVP.html) · [Older formats](README.txt)

Check that equipment fits a bay before you receive the 3D model, then check at handover that the delivered model is the one that was proven.

**Experimental and unaudited. Use non-confidential test files only.**

## Equipment fit and handover

The main example is fictional: cooling unit CU-07 in a 4.8 × 3.6 m data center bay with a 2.8 m height limit and four service clearances. In Rev A the pipe connection box leaves 0.55 m on the right side against a 0.9 m minimum. Rev B moves the box to the roof and meets all five limits. Doors, fans and pipe connections are illustrative. Only the box vertices are checked.

1. **Customer** — Create and download one brief. Keep that exact JSON and send a copy to each supplier. A new download creates a new request ID even with identical limits. The brief is public.
2. **Supplier** — Load that file and an OBJ in Model. Check the units and axis. Create the model ID and share it through a separately trusted channel. Download the private opening file, or explicitly skip it, then generate the proof and send it to the reviewer.
3. **Reviewer** — Open Verify with your original brief, registered ID and received proof. The print view is an unsigned record. Retain the proof files for rechecking. Test as reviewer uses same-session inputs and cannot establish independent agreement.
4. **Handover** — The supplier delivers the OBJ and the opening file. Enter the agreed ID, units and up axis. The page recomputes the ID locally and shows match or mismatch with a printable record.

The second example, Riverside House, checks a fictional concept building against a height cap and four setbacks. Open it with the Building switch or `review.html?example=building#model`. Example.obj is a sample for a larger site, in metres and Z up. The original Serbian demo and verifier use separate file formats.

## Private opening file

A model ID includes a random 248-bit salt and can't be recomputed from the OBJ alone. `PRIVATE-opening-*.json` stores that salt. Keep it private until handover. If it is lost, nobody can reproduce the ID. **Anyone who has this file and the ID can test guesses of the model**, and a simple shape can be guessed, so treat it like the model itself.

The file has exactly these fields: `format` (`ProofBIM/opening/v2`), `id`, `circuit`, `vertices` and `salt`. The page rejects other formats and unknown, missing or malformed fields. The `id` field is only a hint for error messages. The result always comes from the recomputed ID.

Limits of the handover check:

- It reveals the model to the person who runs it.
- Coordinates are compared after rounding to millimetres. Smaller differences are not detected.
- Vertex order, face order, units and up axis must be the same. A new export of the same shape can give a different ID.
- A match does not prove that the physical product was built to the model.

## What the proof covers

The brief includes a reference, 128-bit request ID, width and depth, maximum height and four clearances. Its SHA-256 digest and the five limits are public inputs. The reviewer's page always computes them from the reviewer's own brief, takes the model ID from the reviewer, and uses the verification keys shipped with the site. The proof shows that someone knows a model where:

- every vertex, in integer millimetres, meets all five limits, and
- the model ID is the Poseidon2 hash of the format name, circuit size, salt, vertex count, faces digest and all coordinates in file order.

There are two circuit sizes, for up to 256 and up to 2,048 vertices. Unused slots must be zero and can't hide a vertex. A proof reveals the brief, the model ID and which of the two sizes was used. The exact vertex count, faces and coordinates stay private. No server processes the OBJ. No analytics or third-party requests.

The bay or site is centred at the origin. +X is right or east, +Y is rear or north and Z is measured from a shared datum. The form accepts dimensions up to 500 m in centimetre steps. All four boundaries must leave the centre inside. Local checks use floating point coordinates with 1e-9 m tolerance. Proofs use millimetres rounded with Math.round, within 1,048.576 m of the origin on every axis. In 0.6 the lowest Z was measured from the height limit instead. All vertices count, including unused ones. Local checks support up to 150,000 vertices, 250,000 triangles and 12 MB. A simplified export covers only that export.

The system cannot establish completeness, authorship, correct placement, legally applicable constraints or compliance with building codes. A submitter could commit to arbitrary coordinates. An independently agreed ID is essential and cannot establish a connection to a real product or building on its own.

## Proof system

The circuit is written in [Noir](https://noir-lang.org) 1.0.0 and proved in the browser with [Barretenberg](https://github.com/AztecProtocol/aztec-packages) UltraHonk 6.0.0, in its zero-knowledge flavor. It runs in a Web Worker on one thread, because GitHub Pages can't send the headers that shared memory needs. All files in `fast/` are served from this site. [fast/manifest.json](fast/manifest.json) lists their versions, sizes and SHA-256 hashes, and the worker refuses any file that doesn't match.

Measured in Chrome 159 on an Apple M1 Pro (16 GB, macOS 26.2), one thread, median of 5 runs:

| Vertices | 0.6 prove | 0.6 verify | 0.6 file | 0.7 prove | 0.7 verify | 0.7 file |
| --- | --- | --- | --- | --- | --- | --- |
| 24 | 2.08 s | 3.06 s | 786 KB | 0.50 s | 0.03 s | 20 KB |
| 256 | 22.26 s | 32.64 s | 8.4 MB | 0.51 s | 0.03 s | 20 KB |
| 2,048 | not supported | | | 2.13 s | 0.03 s | 20 KB |

These times start when all files are loaded. Starting a new worker adds about 0.13 s to the first ID and to each check, with files coming from a local server or the browser cache. The first visit also has to download 4.3 MB to verify, 6.5 MB to prove up to 256 vertices or 10 MB to prove up to 2,048. WebAssembly memory peaked at 46 MiB and 144 MiB. Phones and older computers were not measured.

What you have to trust:

- **No external audit.** This circuit and page have not been audited. The Barretenberg 6.0.0 sources list external audits of the zero-knowledge flavor as not started.
- **The setup data.** The proofs use the public Aztec setup for BN254. If everyone who took part in that ceremony had colluded, they could create false proofs.
- **The site itself.** Whoever controls the site controls the verifier. Use your own copy for an independent check.
- **The agreed ID.** It has to come from the supplier through a separate channel before review.
- **A known Barretenberg issue.** With [GHSA-73xc-j27q-wg75](https://github.com/advisories/GHSA-73xc-j27q-wg75) a crafted proof can crash the verifier. It is never accepted. The page rejects the proof data that triggers it, runs every check in its own worker, and never counts a crash as a pass.

## Files from earlier versions

New model IDs start with `pb2-`. IDs from 0.5 and 0.6 are 64 characters without a prefix. Their proofs and opening files work only in the [legacy verifier](legacy.html), and new files work only in the current workspace. With an old opening file and its proof, anyone can calculate every coordinate.

## Development

Edit files in src/ and run `python3 build.py` to regenerate the HTML pages. The workspace needs a web server, for example `python3 -m http.server`, because browsers block workers on local files. The legacy pages also open directly from disk. Run all page tests with Node 24 or later:

    node run-tests.cjs

It runs independent parts at the same time. `tests.cjs` covers the 0.4 formats, `review-tests.cjs` and `handover-tests.cjs` cover the 0.5 and 0.6 protocol in legacy.html, and `fast-tests.cjs` covers the current one with the real worker. Page APIs are simulated.

The circuit, worker and keys live in `zk/`. Run `python3 build.py` again after `npm run build`.

    cd zk
    npm ci --ignore-scripts
    npm run build          # writes ../fast, downloads the setup data once
    npm test               # invalid witnesses against the circuit itself
    npm run test:browser   # full flow in Google Chrome
    npm run bench          # the measurements above

Bundled noble-secp256k1 2.2.3 is [MIT licensed](src/LICENSE-noble.txt). Licenses for the files in fast/ are in [fast/LICENSES.txt](fast/LICENSES.txt).
