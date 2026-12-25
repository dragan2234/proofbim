// Slot counts and the generated entry points. Only the numbers differ between sizes.
export const sizes=[256,2048]
export const packed=n=>Math.ceil(3*n/11)
const manifest=name=>`[package]\nname = "${name}"\ntype = "bin"\nauthors = ["ProofBIM"]\ncompiler_version = ">=1.0.0"\n\n[dependencies]\nstatement = { path = "../statement" }\n`
const inputs=n=>`
    brief: pub [Field; 2],
    limits: pub [Field; 5],
    model_id: pub Field,
    salt: Field,
    count: Field,
    faces: [Field; 2],
    vertices: [[Field; 3]; ${n}],`
export const entry=n=>({name:'box_'+n,manifest:manifest('box_'+n),main:`use statement::{check, mark};

fn main(${inputs(n)}
) {
    // Safety: \`check\` constrains every flag.
    let active = unsafe { mark::<${n}>(count) };
    check::<${n}, ${packed(n)}>(brief, limits, model_id, salt, count, faces, vertices, active);
}
`})
// Test only: the same constraints, with the hint supplied by the caller.
export const probe=n=>({name:'probe_'+n,manifest:manifest('probe_'+n),main:`use statement::check;

fn main(${inputs(n)}
    active: [bool; ${n}],
) {
    check::<${n}, ${packed(n)}>(brief, limits, model_id, salt, count, faces, vertices, active);
}
`})
