# ProofBIM

[Website](https://dragan2234.github.io/proofbim/?v=05) · [Review workspace](https://dragan2234.github.io/proofbim/review.html#model) · [Srpski demo 0.4](https://dragan2234.github.io/proofbim/ProofBIM-MVP.html) · [Older formats](README.txt)

## Concept design review

A developer invites design teams to check a rectangular building envelope before handing over editable geometry. The Riverside House example is fictional. Rev A has a 2 m east setback against a 5 m minimum. Rev B shifts 3 m west. The decorative windows and landscaping are illustrative. Only the massing vertices are used for the checks.

1. **Developer** — Create and download one brief. Keep that exact JSON and send a copy to each team. A new download creates a new request ID even with identical limits.
2. **Architect** — Load that file and an OBJ in Model. Check the units and axis. Share the model ID through a separately trusted channel before generating the proof. Download the proof and send it to the reviewer. Reloading the model generates a different ID.
3. **Reviewer** — Open Verify with your original brief, registered ID and received proof. The print view is an unsigned record. Retain the proof files for rechecking. Test as reviewer uses same-session inputs and cannot establish independent agreement.

For a local test, download Example.obj and use metres and Z up. The original Serbian demo and verifier use separate file formats.

## What is covered

The original brief includes a reference, 128-bit request ID, plot width and depth, elevation cap and four setbacks. Every field is bound into the proof via a SHA-256 digest of the normalized brief. The earlier commitment format is reused for the XYZ model ID. The verification checks five inequalities over the same commitments. The public inputs disclose the brief, vertex count and linkable model ID. No server processes the OBJ. No analytics or third-party scripts.

The site is centred at the origin, +X east, +Y north and Z measured from a shared datum. The form accepts dimensions up to 500 m in centimetre steps. All four boundaries must leave the centre inside. Local checks use floating point coordinates with 1e-9 m tolerance. Proofs use millimetres rounded with Math.round. The Z range extends 1,048.575 m below the cap. All vertices count, including unused ones. Local checks support up to 150,000 vertices, 250,000 triangles and 12 MB. Proofs support 3–256 vertices. A simplified export covers only that export.

**Experimental and unaudited. Use non-confidential test files only.** The system cannot establish completeness, authorship, correct placement, legally applicable constraints or compliance with building codes. A submitter could commit to arbitrary coordinates. An independently agreed ID is essential and cannot establish a connection to a real building on its own.

## Development

Run python3 build.py to regenerate the self-contained HTML pages. Run node tests.cjs and node review-tests.cjs with Node 24. The latter exercises the brief, two model revisions, OBJ import, independent verification and mismatched inputs with simulated browser APIs.

Bundled noble-secp256k1 2.2.3 is [MIT licensed](src/LICENSE-noble.txt).
