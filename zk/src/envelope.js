// Encoding for the envelope circuit, shared by the worker, the build and the tests. It mirrors
// circuits/envelope/src/lib.nr. It holds no secrets and does no cryptography of its own.
import {OFFSET,limbs,pack} from './statement.js'
export const maxBoxes=6,padding=6,maxSide=20000,reach=100000
const DOMAIN=0x50726f6f6642494d2f656e76656c6f70652d69642f7631n // "ProofBIM/envelope-id/v1"
// Six rows of min x, y, z, max x, y, z. An unused box has min 1 and max 0, so nothing fits in it.
export function encodeBoxes(boxes){
 const whole=(p,n)=>Array.isArray(p)&&p.length===n&&p.every(v=>Number.isInteger(v)&&Math.abs(v)<=reach)
 if(!Array.isArray(boxes)||boxes.length<1||boxes.length>maxBoxes||!boxes.every(b=>whole(b?.min,3)&&whole(b?.max,3)&&b.min.every((v,k)=>b.max[k]>v&&b.max[k]-v<=maxSide)))throw Error('Invalid envelope boxes.')
 const rows=boxes.map(b=>[...b.min,...b.max].map(v=>BigInt(v+OFFSET)))
 while(rows.length<maxBoxes)rows.push([1n,1n,1n,0n,0n,0n])
 return rows
}
// Unused slots name the padding box, which holds only the point zero.
export function encodeModel(points,parts,slots){
 if(points.length!==parts.length||points.length<3||points.length>slots)throw Error('Invalid number of vertices.')
 if(!parts.every(b=>Number.isInteger(b)&&b>=0&&b<maxBoxes))throw Error('Invalid box index.')
 if(!points.every(p=>p.length===3&&p.every(v=>Number.isInteger(v)&&v>=-OFFSET&&v<OFFSET)))throw Error('A coordinate is outside the proof range.')
 const spare=slots-points.length
 return {rows:[...points.map(p=>p.map(v=>BigInt(v+OFFSET))),...Array.from({length:spare},()=>[0n,0n,0n])],indexes:[...parts,...Array(spare).fill(padding)]}
}
export const idFields=({slots,salt,faces,rows,indexes})=>[DOMAIN,BigInt(slots),salt,...faces,...pack(indexes.map(BigInt),84,3),...pack(rows.flat(),11,21)]
// Order of the public inputs: envelope digest, six boxes, model ID.
export const publicFields=(envelope,boxes,id)=>[...limbs(envelope),...encodeBoxes(boxes).flat(),id]
export function circuitInputs({envelope,boxes,id,salt,faces,rows,indexes}){
 const h=x=>'0x'+x.toString(16)
 return {envelope:limbs(envelope).map(h),boxes:encodeBoxes(boxes).map(b=>b.map(h)),model_id:h(id),salt:h(salt),faces:faces.map(h),parts:indexes.map(i=>h(BigInt(i))),vertices:rows.map(p=>p.map(h))}
}
