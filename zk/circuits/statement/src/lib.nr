// The statement behind every ProofBIM 0.7 proof. N is the number of vertex slots.
//
// Public:  SHA-256 of the brief as two 128-bit limbs, five limits, model ID.
// Private: salt, vertex count, SHA-256 of the faces as two limbs, vertices.
//
// Coordinates are integer millimetres stored as value + OFFSET, so the signed range
// [-2^20, 2^20) becomes [0, 2^21). All values below stay far under the field size.
// Every difference is range-checked, so a negative one can't wrap around.
use poseidon::poseidon2::Poseidon2;

pub global OFFSET: Field = 1048576; // 2^20
// "ProofBIM/model-id/v2" as a big-endian integer. Separates this hash from any other use.
pub global DOMAIN: Field = 0x50726f6f6642494d2f6d6f64656c2d69642f7632;
global PER_FIELD: u32 = 11; // 11 coordinates of 21 bits fill 231 bits of a field element
global HEADER: u32 = 6;

/// Marks the first `count` slots. The result is only a hint. `check` constrains it.
pub unconstrained fn mark<let N: u32>(count: Field) -> [bool; N] {
    let mut active = [false; N];
    for i in 0..N {
        active[i] = (i as u64) < (count as u64);
    }
    active
}

/// P must be the number of field elements that hold 3 * N packed coordinates.
pub fn check<let N: u32, let P: u32>(
    brief: [Field; 2],
    limits: [Field; 5], // height, right, left, rear, front
    model_id: Field,
    salt: Field,
    count: Field,
    faces: [Field; 2],
    vertices: [[Field; 3]; N],
    active: [bool; N],
) {
    std::static_assert(P == (3 * N + PER_FIELD - 1) / PER_FIELD, "wrong packed length");
    for limb in brief {
        limb.assert_max_bit_size::<128>();
    }
    for limb in faces {
        limb.assert_max_bit_size::<128>();
    }
    for limit in limits {
        limit.assert_max_bit_size::<20>();
    }
    let high = [OFFSET + limits[1], OFFSET + limits[3], OFFSET + limits[0]];
    let low = [OFFSET - limits[2], OFFSET - limits[4], 0];

    // Active slots come first and there are at least three. Together with the sum
    // below this leaves exactly one possible value for every flag.
    assert(active[2], "at least three vertices");
    for i in 1..N {
        assert((active[i] as Field) * (1 - active[i - 1] as Field) == 0, "active slots come first");
    }

    let mut total: Field = 0;
    let mut packed = [0; P];
    let mut shift: Field = 1;
    for i in 0..N {
        let on = active[i] as Field;
        total += on;
        for k in 0..3 {
            let value = vertices[i][k];
            value.assert_max_bit_size::<21>();
            // A slot is either a checked vertex or all zero. Nothing can hide in padding.
            assert(value * (1 - on) == 0, "padding must be zero");
            (on * high[k] - value).assert_max_bit_size::<21>();
            (value - on * low[k]).assert_max_bit_size::<21>();

            let at = 3 * i + k;
            if at % PER_FIELD == 0 {
                shift = 1;
            }
            packed[at / PER_FIELD] += value * shift;
            shift *= 2097152; // 2^21
        }
    }
    assert(total == count, "wrong vertex count");
    assert(identify::<N, P>(salt, count, faces, packed) == model_id, "wrong model ID");
}

/// The model ID covers the format, slot count, salt, vertex count, faces and coordinates.
pub fn identify<let N: u32, let P: u32>(
    salt: Field,
    count: Field,
    faces: [Field; 2],
    packed: [Field; P],
) -> Field {
    let mut input = [0; HEADER + P];
    input[0] = DOMAIN;
    input[1] = N as Field;
    input[2] = salt;
    input[3] = count;
    input[4] = faces[0];
    input[5] = faces[1];
    for i in 0..P {
        input[HEADER + i] = packed[i];
    }
    Poseidon2::hash(input, HEADER + P)
}
