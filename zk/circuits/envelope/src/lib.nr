// The statement behind every ProofBIM envelope proof. N is the number of vertex slots.
//
// Public:  SHA-256 of the envelope file as two 128-bit limbs, six boxes, model ID.
// Private: salt, SHA-256 of the triangles as two limbs, and per slot a box index and a vertex.
//
// Every vertex lies in the box that its index names. Coordinates are integer millimetres
// stored as value + 2^20, so the signed range [-2^20, 2^20) becomes [0, 2^21).
use poseidon::poseidon2::Poseidon2;

// "ProofBIM/envelope-id/v1" as a big-endian integer. Separates this hash from any other use.
pub global DOMAIN: Field = 0x50726f6f6642494d2f656e76656c6f70652d69642f7631;
global BOXES: u32 = 6;
global PADDING: u32 = 6; // Index of the extra box that unused slots point to.
global HEADER: u32 = 5;
global COORDINATES: u32 = 11; // 11 coordinates of 21 bits fill 231 bits of a field element
global INDEXES: u32 = 84; // 84 box indexes of 3 bits fill 252 bits

/// P and Q must be the number of field elements that hold the packed coordinates and indexes.
pub fn check<let N: u32, let P: u32, let Q: u32>(
    envelope: [Field; 2],
    boxes: [[Field; 6]; BOXES], // min x, y, z, then max x, y, z. An unused box has min 1 and max 0.
    model_id: Field,
    salt: Field,
    faces: [Field; 2],
    parts: [u8; N],
    vertices: [[Field; 3]; N],
) {
    std::static_assert(P == (3 * N + COORDINATES - 1) / COORDINATES, "wrong packed length");
    std::static_assert(Q == (N + INDEXES - 1) / INDEXES, "wrong packed length");
    for limb in envelope {
        limb.assert_max_bit_size::<128>();
    }
    for limb in faces {
        limb.assert_max_bit_size::<128>();
    }
    // One table per axis and side. The padding box holds only the point zero, so an unused
    // slot can't hide a vertex.
    let mut table = [[0; BOXES + 1]; 6];
    for b in 0..BOXES {
        for k in 0..6 {
            boxes[b][k].assert_max_bit_size::<21>();
            table[k][b] = boxes[b][k];
        }
    }

    // An empty model would meet any envelope, so the first three slots must hold vertices. The
    // order of the slots needs no check: each vertex names its own box and the ID covers the order.
    for i in 0..3 {
        assert(parts[i] as u32 != PADDING, "at least three vertices");
    }

    let mut packed = [0; P];
    let mut indexes = [0; Q];
    let mut shift: Field = 1;
    let mut place: Field = 1;
    for i in 0..N {
        let part = parts[i] as u32;
        if i % INDEXES == 0 {
            place = 1;
        }
        indexes[i / INDEXES] += part as Field * place;
        place *= 8;
        for k in 0..3 {
            let value = vertices[i][k];
            // Both differences are below 2^15 = 32,768 and box sides are at most 20,000. The
            // field is far larger, so a vertex outside the box gives a huge value and fails.
            // Together they also keep the value within [0, 2^21).
            (value - table[k][part]).assert_max_bit_size::<15>();
            (table[k + 3][part] - value).assert_max_bit_size::<15>();

            let at = 3 * i + k;
            if at % COORDINATES == 0 {
                shift = 1;
            }
            packed[at / COORDINATES] += value * shift;
            shift *= 2097152; // 2^21
        }
    }
    assert(identify::<N, P, Q>(salt, faces, indexes, packed) == model_id, "wrong model ID");
}

/// The model ID covers the format, slot count, salt, triangles, part structure and coordinates.
pub fn identify<let N: u32, let P: u32, let Q: u32>(
    salt: Field,
    faces: [Field; 2],
    indexes: [Field; Q],
    packed: [Field; P],
) -> Field {
    let mut input = [0; HEADER + Q + P];
    input[0] = DOMAIN;
    input[1] = N as Field;
    input[2] = salt;
    input[3] = faces[0];
    input[4] = faces[1];
    for i in 0..Q {
        input[HEADER + i] = indexes[i];
    }
    for i in 0..P {
        input[HEADER + Q + i] = packed[i];
    }
    Poseidon2::hash(input, HEADER + Q + P)
}
