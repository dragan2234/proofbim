// Encoding shared by the worker, the build and the circuit tests. It mirrors
// circuits/statement/src/lib.nr. It holds no secrets and does no cryptography of its own.
export const R=21888242871839275222246405745257275088548364400416034343698204186575808495617n
export const OFFSET=1048576
export const sizes=[256,2048]
const DOMAIN=0x50726f6f6642494d2f6d6f64656c2d69642f7632n // "ProofBIM/model-id/v2"
export const hex=(x,size=64)=>x.toString(16).padStart(size,'0')
export const bytes=x=>Uint8Array.from(hex(x).match(/../g),b=>parseInt(b,16))
export const number=b=>BigInt('0x'+Array.from(b,x=>x.toString(16).padStart(2,'0')).join(''))
// A SHA-256 digest is larger than the field, so it is always split into two 128-bit limbs.
export function limbs(digest){
 if(typeof digest!=='string'||!/^[0-9a-f]{64}$/.test(digest))throw Error('Invalid digest.')
 return [BigInt('0x'+digest.slice(0,32)),BigInt('0x'+digest.slice(32))]
}
export function slotsFor(count){
 if(!Number.isInteger(count)||count<3)throw Error('A proof needs at least 3 vertices.')
 const slots=sizes.find(n=>count<=n)
 if(!slots)throw Error('Proofs support up to '+sizes.at(-1)+' vertices.')
 return slots
}
// Integer millimetres to field values. Unused slots are all zero.
export function encode(points,slots){
 const rows=points.map(p=>{
  if(p.length!==3||!p.every(v=>Number.isInteger(v)&&v>=-OFFSET&&v<OFFSET))throw Error('A coordinate is outside the proof range of ±1,048 m.')
  return p.map(v=>BigInt(v+OFFSET))
 })
 while(rows.length<slots)rows.push([0n,0n,0n])
 if(rows.length!==slots)throw Error('Too many vertices for this circuit.')
 return rows
}
// Packs small values into field elements, lowest bits first.
export function pack(values,perField,bits){
 const packed=Array(Math.ceil(values.length/perField)).fill(0n)
 values.forEach((v,i)=>{packed[Math.floor(i/perField)]+=v<<BigInt(bits*(i%perField))})
 return packed
}
export const idFields=({slots,salt,count,faces,rows})=>[DOMAIN,BigInt(slots),salt,BigInt(count),...faces,...pack(rows.flat(),11,21)]
// Order of the public inputs in every circuit: brief digest, five limits, model ID.
export function publicFields(request,limits,id){
 if(!Array.isArray(limits)||limits.length!==5||!limits.every(x=>Number.isInteger(x)&&x>=0&&x<OFFSET))throw Error('Invalid limits.')
 return [...limbs(request),...limits.map(BigInt),id]
}
export function circuitInputs({request,limits,id,salt,count,faces,rows}){
 const h=x=>'0x'+x.toString(16),all=publicFields(request,limits,id)
 return {brief:all.slice(0,2).map(h),limits:all.slice(2,7).map(h),model_id:h(id),salt:h(salt),count:h(BigInt(count)),faces:faces.map(h),vertices:rows.map(p=>p.map(h))}
}
export const settings={ipaAccumulation:false,oracleHashType:'poseidon2',disableZk:false,optimizedSolidityVerifier:false}
// The prefix keeps the kinds of model ID apart: pb2- for limit proofs and pb3- for envelope
// proofs. IDs from ProofBIM 0.5 and 0.6 have none.
export const writeId=(x,prefix='pb2-')=>prefix+hex(x)
export function readId(id,prefix='pb2-'){
 if(typeof id!=='string'||!id.startsWith(prefix)||!/^[0-9a-f]{64}$/.test(id.slice(prefix.length)))throw Error('Invalid model ID.')
 const x=BigInt('0x'+id.slice(prefix.length))
 if(x>=R)throw Error('Invalid model ID.') // Never reduce an ID to fit the field.
 return x
}
// A proof is a fixed number of field elements, each stored as 32 canonical bytes. The first eight
// hold the accumulator for proofs inside proofs. These circuits never use one, so it must be empty.
// This also keeps crafted accumulators away from Barretenberg (GHSA-73xc-j27q-wg75).
export const proofFields=458,accumulator=8
export function writeProof(fields){
 if(fields.length!==proofFields||fields.some(f=>f.length!==32))throw Error('Unexpected proof size.')
 let s='';for(const f of fields)s+=String.fromCharCode(...f)
 return btoa(s)
}
export function readProof(text){
 const size=proofFields*32
 if(typeof text!=='string'||text.length!==4*Math.ceil(size/3)||!/^[A-Za-z0-9+/]+=*$/.test(text))throw Error('Invalid proof data.')
 const data=Uint8Array.from(atob(text),c=>c.charCodeAt(0))
 if(data.length!==size||btoa(String.fromCharCode(...data))!==text)throw Error('Invalid proof data.')
 const fields=Array.from({length:proofFields},(_,i)=>data.slice(32*i,32*i+32))
 if(fields.some(f=>number(f)>=R)||fields.slice(0,accumulator).some(f=>number(f)!==0n))throw Error('Invalid proof data.')
 return fields
}
