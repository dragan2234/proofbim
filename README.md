# ProofBIM

[Website](https://dragan2234.github.io/proofbim/?v=06) · [Review workspace](https://dragan2234.github.io/proofbim/review.html#model) · [Srpski demo 0.4](https://dragan2234.github.io/proofbim/ProofBIM-MVP.html) · [Older formats](README.txt)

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

A model ID is built from random values and can't be recomputed from the OBJ alone. `PRIVATE-opening-*.json` stores those values. Keep it private until handover. If it is lost, nobody can reproduce the ID. **Anyone who has this file and the proof can calculate every vertex coordinate**, even without the OBJ, so treat it like the model itself.

The file has exactly these fields: `format` (`ProofBIM/opening`), `version` (`1`), `scheme` (the model ID format), `id`, `vertices`, `salt` and `r` (three scalars per vertex). The page rejects other versions, unknown or missing fields, wrong lengths and scalars outside 1…n−1. The `id` field is only a hint for error messages. The result always comes from the recomputed ID. Private files from the 0.4 demo are not accepted.

Limits of the handover check:

- It reveals the model to the person who runs it.
- Coordinates are compared after rounding to millimetres. Smaller differences are not detected.
- Vertex order, face order, units and up axis must be the same. A new export of the same shape can give a different ID.
- A match does not prove that the physical product was built to the model.

## What the proof covers

The original brief includes a reference, 128-bit request ID, width and depth, maximum height and four clearances. Every field is bound into the proof via a SHA-256 digest of the normalized brief. The earlier commitment format is reused for the XYZ model ID. The verification checks five inequalities over the same commitments. The public inputs disclose the brief, vertex count and linkable model ID. No server processes the OBJ. No analytics or third-party scripts.

The bay or site is centred at the origin. +X is right or east, +Y is rear or north and Z is measured from a shared datum. The form accepts dimensions up to 500 m in centimetre steps. All four boundaries must leave the centre inside. Local checks use floating point coordinates with 1e-9 m tolerance. Proofs use millimetres rounded with Math.round. The Z range extends 1,048.575 m below the height limit. All vertices count, including unused ones. Local checks support up to 150,000 vertices, 250,000 triangles and 12 MB. Proofs and handover checks support 3–256 vertices. A simplified export covers only that export.

The system cannot establish completeness, authorship, correct placement, legally applicable constraints or compliance with building codes. A submitter could commit to arbitrary coordinates. An independently agreed ID is essential and cannot establish a connection to a real product or building on its own.

## Development

Edit files in src/ and run `python3 build.py` to regenerate the self-contained HTML pages. Run all tests with Node 24 or later:

    node run-tests.cjs

It runs independent parts at the same time. `node tests.cjs` covers the 0.4 formats, `node review-tests.cjs` covers the brief, both examples and independent verification, and `node handover-tests.cjs` covers opening files and the full flow from brief to handover. Browser APIs are simulated.

Bundled noble-secp256k1 2.2.3 is [MIT licensed](src/LICENSE-noble.txt).
