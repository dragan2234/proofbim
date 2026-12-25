# ProofBIM

[Website](https://dragan2234.github.io/proofbim/?v=08) · [Envelope workspace](https://dragan2234.github.io/proofbim/envelope.html#model) · [Bay limit check 0.7](https://dragan2234.github.io/proofbim/review.html) · [Legacy verifier 0.5–0.6](https://dragan2234.github.io/proofbim/legacy.html) · [Srpski demo 0.4](https://dragan2234.github.io/proofbim/ProofBIM-MVP.html) · [Older formats](README.txt)

**Share the envelope. Protect the design.** Suppliers share a simplified 3D model. ProofBIM proves that the confidential design fits inside it. At handover, the customer checks the delivered model against the same ID.

**Experimental and unaudited. Use non-confidential test files only.**

## Envelope proofs

The demo is fictional: cooling unit CU-07 in a data center bay, with an envelope of three boxes. In Rev A the pipe connection sticks out of the envelope by 600 mm and the check fails. Rev B moves it to the roof and passes. Rev B has 32 vertices, or 40 after shared ones are copied. Doors, fans and pipes are illustrative.

1. **Envelope (supplier, public)**: Describe the equipment with 1 to 6 axis-aligned boxes in whole millimetres, with sides up to 20 m. Boxes may overlap. Download the envelope as JSON and OBJ. The proof is bound to the JSON. The OBJ shows the same boxes in coordination software.
2. **Private model (supplier)**: Load an OBJ in the browser. Each triangle goes to the first box that holds all three of its corners, and shared vertices are copied so that every box has its own part. Anything that fits in no single box is marked and rejected. Coordinates are rounded to whole millimetres and are never moved to fit. Create the model ID, save the private opening file, then generate the proof.
3. **Customer check**: Use the envelope JSON, the model ID received through a separate channel, and the proof. The page also compares the public envelope with your bay and four clearances. That is plain arithmetic, shown as a separate result.
4. **Handover**: Load the delivered OBJ, its units and up axis, the opening file and the agreed ID. The page splits the model again, confirms that every triangle uses one part, recomputes the ID and shows match or mismatch.

### Limits

- Before handover, the proof covers the committed vertices only. Hidden faces are first checked at handover. Until then a supplier could commit to a triangle that crosses from one box to another through open space.
- It reveals the envelope, whether the model has up to 256 or up to 2,048 vertices, and a model ID that links files about the same model.
- Curved surfaces are checked as exported triangles, so the real surface may stick out slightly.
- It does not prove that the model is complete or that the physical unit was built to it.
- The software is experimental and unaudited. Use non-confidential test files only.

### What the proof covers

The public inputs are the SHA-256 digest of the envelope, all six box slots in order, and the model ID. The digest covers the format version, project reference, request ID and boxes. The customer's page computes them from the customer's own envelope file and ID. The proof shows that someone knows a model where:

- every vertex names one of the public boxes and lies between its minimum and maximum on X, Y and Z, and
- the model ID is the Poseidon2 hash of the format name, circuit size, salt, digest of the faces, box index of every vertex and all coordinates.

Each of the six comparisons per vertex is a 15-bit range check. That covers 32,767 mm, more than the longest side of 20,000 mm. The field has about 254 bits, so a vertex outside the box gives a huge number instead of wrapping back into range. Unused slots can hold only zeros. Every challenge in the proof depends on the public inputs, and the box, axis and side of each check are fixed by the circuit and its verification key.

Box coordinates must be within 100 m of the origin. For the bay comparison, the origin is the centre of the bay at floor level, +X is right, +Y is rear and Z is up. Proofs support 3 to 2,048 vertices after copying. Loose vertices count too. The local check supports 12 MB, 150,000 vertices and 250,000 triangles.

### Files

| File | Format | Share it? |
| --- | --- | --- |
| `Envelope-*.json` | `ProofBIM/envelope/v1` | Yes |
| `Envelope-*.obj` | OBJ in metres, Z up | Yes |
| `Proof-*.json` | `ProofBIM/envelope-proof/v1` | Yes |
| `PRIVATE-opening-*.json` | `ProofBIM/envelope-opening/v1` | Only at handover |

Envelope model IDs start with `pb3-`. The opening file holds the random salt and the boxes used for the split. Without it nobody can reproduce the ID. **Anyone who has this file and the ID can test guesses of the model**, so treat it like the model itself. Unknown, missing or malformed fields are rejected. The delivered OBJ must be the same export: another vertex order, face order, unit or axis gives a different ID, even if the shape looks the same.

### Measured times

Chrome 159 on an Apple M1 Pro (16 GB, macOS 26.2), one thread, median of 5 runs, with all files loaded:

| Model | Prove | Verify | Proof file |
| --- | --- | --- | --- |
| Demo unit, Rev B, 40 vertices | 0.50 s | 0.03 s | 20 KB |
| 256 vertices | 0.51 s | 0.02 s | 20 KB |
| 2,048 vertices | 2.14 s | 0.03 s | 20 KB |

A new worker adds about 0.13 s to the first ID and to each check. The first visit also downloads 4.3 MB to verify, 6.5 MB to prove up to 256 vertices or 10 MB to prove up to 2,048. Phones and older computers were not measured. The proof system and what you have to trust are described [below](#proof-system).

## Earlier check: bay limits (0.7)

This workspace is `review.html`. It proves five limits for one rectangular bay or site, without a shared envelope, and it keeps working for existing files.

The main example is fictional: cooling unit CU-07 in a 4.8 × 3.6 m data center bay with a 2.8 m height limit and four service clearances. In Rev A the pipe connection box leaves 0.55 m on the right side against a 0.9 m minimum. Rev B moves the box to the roof and meets all five limits. Doors, fans and pipe connections are illustrative. Only the box vertices are checked.

1. **Customer** — Create and download one brief. Keep that exact JSON and send a copy to each supplier. A new download creates a new request ID even with identical limits. The brief is public.
2. **Supplier** — Load that file and an OBJ in Model. Check the units and axis. Create the model ID and share it through a separately trusted channel. Download the private opening file, or explicitly skip it, then generate the proof and send it to the reviewer.
3. **Reviewer** — Open Verify with your original brief, registered ID and received proof. The print view is an unsigned record. Retain the proof files for rechecking. Test as reviewer uses same-session inputs and cannot establish independent agreement.
4. **Handover** — The supplier delivers the OBJ and the opening file. Enter the agreed ID, units and up axis. The page recomputes the ID locally and shows match or mismatch with a printable record.

The second example, Riverside House, checks a fictional concept building against a height cap and four setbacks. Open it with the Building switch or `review.html?example=building#model`. Example.obj is a sample for a larger site, in metres and Z up. The original Serbian demo and verifier use separate file formats.

### Private opening file in 0.7

A model ID includes a random 248-bit salt and can't be recomputed from the OBJ alone. `PRIVATE-opening-*.json` stores that salt. Keep it private until handover. If it is lost, nobody can reproduce the ID. **Anyone who has this file and the ID can test guesses of the model**, and a simple shape can be guessed, so treat it like the model itself.

The file has exactly these fields: `format` (`ProofBIM/opening/v2`), `id`, `circuit`, `vertices` and `salt`. The page rejects other formats and unknown, missing or malformed fields. The `id` field is only a hint for error messages. The result always comes from the recomputed ID.

Limits of the handover check:

- It reveals the model to the person who runs it.
- Coordinates are compared after rounding to millimetres. Smaller differences are not detected.
- Vertex order, face order, units and up axis must be the same. A new export of the same shape can give a different ID.
- A match does not prove that the physical product was built to the model.

### What the 0.7 proof covers

The brief includes a reference, 128-bit request ID, width and depth, maximum height and four clearances. Its SHA-256 digest and the five limits are public inputs. The reviewer's page always computes them from the reviewer's own brief, takes the model ID from the reviewer, and uses the verification keys shipped with the site. The proof shows that someone knows a model where:

- every vertex, in integer millimetres, meets all five limits, and
- the model ID is the Poseidon2 hash of the format name, circuit size, salt, vertex count, faces digest and all coordinates in file order.

There are two circuit sizes, for up to 256 and up to 2,048 vertices. Unused slots must be zero and can't hide a vertex. A proof reveals the brief, the model ID and which of the two sizes was used. The exact vertex count, faces and coordinates stay private. No server processes the OBJ. No analytics or third-party requests.

The bay or site is centred at the origin. +X is right or east, +Y is rear or north and Z is measured from a shared datum. The form accepts dimensions up to 500 m in centimetre steps. All four boundaries must leave the centre inside. Local checks use floating point coordinates with 1e-9 m tolerance. Proofs use millimetres rounded with Math.round, within 1,048.576 m of the origin on every axis. In 0.6 the lowest Z was measured from the height limit instead. All vertices count, including unused ones. Local checks support up to 150,000 vertices, 250,000 triangles and 12 MB. A simplified export covers only that export.

The system cannot establish completeness, authorship, correct placement, legally applicable constraints or compliance with building codes. A submitter could commit to arbitrary coordinates. An independently agreed ID is essential and cannot establish a connection to a real product or building on its own.

## Proof system

The circuits are written in [Noir](https://noir-lang.org) 1.0.0 and the proofs are made in the browser with [Barretenberg](https://github.com/AztecProtocol/aztec-packages) UltraHonk 6.0.0, in its zero-knowledge flavor. It runs in a Web Worker on one thread, because GitHub Pages can't send the headers that shared memory needs. All files in `fast/` are served from this site. [fast/manifest.json](fast/manifest.json) lists their versions, sizes and SHA-256 hashes, and the worker refuses any file that doesn't match.

The bay limit check, measured in the same way:

| Vertices | 0.6 prove | 0.6 verify | 0.6 file | 0.7 prove | 0.7 verify | 0.7 file |
| --- | --- | --- | --- | --- | --- | --- |
| 24 | 2.08 s | 3.06 s | 786 KB | 0.50 s | 0.03 s | 20 KB |
| 256 | 22.26 s | 32.64 s | 8.4 MB | 0.51 s | 0.03 s | 20 KB |
| 2,048 | not supported | | | 2.13 s | 0.03 s | 20 KB |

These times start when all files are loaded. Starting a new worker adds about 0.13 s to the first ID and to each check, with files coming from a local server or the browser cache. The first visit also has to download 4.3 MB to verify, 6.5 MB to prove up to 256 vertices or 10 MB to prove up to 2,048. WebAssembly memory peaked at 46 MiB and 144 MiB. Phones and older computers were not measured.

What you have to trust:

- **No external audit.** The circuits and pages have not been audited. The Barretenberg 6.0.0 sources list external audits of the zero-knowledge flavor as not started.
- **The setup data.** The proofs use the public Aztec setup for BN254. If everyone who took part in that ceremony had colluded, they could create false proofs.
- **The site itself.** Whoever controls the site controls the verifier. Use your own copy for an independent check.
- **The agreed ID.** It has to come from the supplier through a separate channel before review.
- **A known Barretenberg issue.** With [GHSA-73xc-j27q-wg75](https://github.com/advisories/GHSA-73xc-j27q-wg75) a crafted proof can crash the verifier. It is never accepted. The page rejects the proof data that triggers it, runs every check in its own worker, and never counts a crash as a pass.

## Files from earlier versions

The prefix of a model ID shows where its files belong. `pb3-` IDs belong in the envelope workspace and `pb2-` IDs in the [bay limit check](review.html). IDs from 0.5 and 0.6 are 64 characters without a prefix, and their files work only in the [legacy verifier](legacy.html). No page accepts files of another kind. With an old opening file and its proof, anyone can calculate every coordinate.

## Development

Edit files in src/ and run `python3 build.py` to regenerate the HTML pages. The workspace needs a web server, for example `python3 -m http.server`, because browsers block workers on local files. The legacy pages also open directly from disk. Run all page tests with Node 24 or later:

    node run-tests.cjs

It runs independent parts at the same time. `envelope-tests.cjs` covers envelope proofs, `tests.cjs` covers the 0.4 formats, `review-tests.cjs` and `handover-tests.cjs` cover the 0.5 and 0.6 protocol in legacy.html, and `fast-tests.cjs` covers the 0.7 bay limit check. The envelope and 0.7 tests use the real worker. Page APIs are simulated.

The circuits, worker and keys live in `zk/`. Run `python3 build.py` again after `npm run build`.

    cd zk
    npm ci --ignore-scripts
    npm run build          # writes ../fast, downloads the setup data once
    npm test               # invalid witnesses against the circuits themselves
    npm run test:browser   # full flows in Google Chrome
    npm run bench          # the measurements above

Bundled noble-secp256k1 2.2.3 is [MIT licensed](src/LICENSE-noble.txt). Licenses for the files in fast/ are in [fast/LICENSES.txt](fast/LICENSES.txt).
