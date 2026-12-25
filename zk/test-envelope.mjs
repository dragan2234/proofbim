// Attacks the envelope circuit directly, without the JavaScript checks in front of it.
// Usage: node test-envelope.mjs 256 inputs. `npm test` runs every size and part at the same time.
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Barretenberg} from '@aztec-foundation/bb.js'
import {Noir,acvm} from '@noir-lang/noir_js'
import {compile} from './compile.mjs'
import {envelope,sizes} from './circuits.mjs'
import {setupPoints,sha256} from './setup.mjs'
import {witnesses,prover} from './harness.mjs'
import * as S from './src/statement.js'
import * as E from './src/envelope.js'
process.exitCode=1 // Stays set if the run ends before the last check.
const N=Number(process.argv[2]),part=process.argv[3];assert(sizes.includes(N)&&['inputs','altered','claims'].includes(part))
const api=await Barretenberg.new({backend:'Wasm',threads:1,skipSrsInit:true})
const real=await compile(envelope(N),part),circuit=new Noir(real),shipped=JSON.parse(readFileSync(new URL('../fast/manifest.json',import.meta.url))).circuits['envelope-'+N]
// These tests must cover exactly the circuit and key that the site uses.
const bytecode=gunzipSync(Buffer.from(real.bytecode,'base64'));assert.equal(sha256(bytecode),shipped.bytecode_sha256)
const boxes=[{min:[-1650,-450,0],max:[1250,850,2150]},{min:[-1450,-300,2050],max:[450,700,2450]},{min:[450,-150,2050],max:[1200,550,2750]}]
const digest='f'.repeat(32)+'0'.repeat(31)+'7',faces=[2n**128n-1n,5n],O=BigInt(S.OFFSET),h=x=>'0x'+x.toString(16)
// Reduced like the circuit's own arithmetic, so the ID also matches values outside the range.
const hash=async f=>S.number((await api.poseidon2Hash({inputs:f.map(x=>S.bytes(x%S.R))})).hash)
// [box, x, y, z] per vertex. The ID always matches the rows, so only the tested rule can fail.
async function make(list,{edit=()=>{},space=boxes,triangles=faces,slots=N}={}){
 const model=E.encodeModel(list.map(v=>v.slice(1)),list.map(v=>v[0]),N),salt=S.number(randomBytes(31));edit(model)
 const id=await hash(E.idFields({slots,salt,faces:triangles,...model}))
 return E.circuitInputs({envelope:digest,boxes:space,id,salt,faces:triangles,...model})
}
const corners=boxes.flatMap((b,i)=>[[i,...b.min],[i,...b.max]]),middle=i=>[i,...boxes[i].min.map((v,k)=>(v+boxes[i].max[k])/2|0)]
const fill=n=>Array.from({length:n},(_,i)=>middle(Math.floor(3*i/n)))
const base=await make(corners)
if(part==='inputs'){
 let rejected=0
 const accepts=async(i,label)=>{await circuit.execute(i);console.log('accepted',label)}
 const rejects=async(i,label)=>{await assert.rejects(circuit.execute(i),/Failed|assert|unsatisf|Cannot satisfy|range|bit|bounds|execution/i,label);rejected++}
 await accepts(base,'both corners of every box');await accepts(await make(fill(N)),'every slot in use');await accepts(await make(corners.slice(0,3)),'three vertices')
 const wide=Array.from({length:6},(_,i)=>({min:[-1e5,1e5-E.maxSide,-1e4*i],max:[-1e5+E.maxSide,1e5,E.maxSide-1e4*i]}))
 await accepts(await make(wide.flatMap((b,i)=>[[i,...b.min],[i,...b.max]]),{space:wide}),'six boxes of the largest size at the edge of the range')
 // 1 mm outside on each of the six sides of every box, in the first vertex, inside a part and in
 // the last vertex of the last part. The last slot of the circuit is covered too.
 for(const [i,b] of boxes.entries())for(const k of [0,1,2])for(const [side,step] of [['min',-1],['max',1]]){
  const out=middle(i);out[k+1]=b[side][k]+step
  await rejects(await make([out,...corners]),`box ${i} ${side} ${k} first`)
  await rejects(await make([...corners.slice(0,3),out,...corners.slice(3)]),`box ${i} ${side} ${k} inside`)
  await rejects(await make([...corners,out]),`box ${i} ${side} ${k} last`)
  if(i===2)await rejects(await make([...fill(N-1),out]),`box ${i} ${side} ${k} in the last slot`)
 }
 // Parts swapped between boxes, and vertices moved to another box that doesn't hold them.
 for(const [a,b] of [[0,1],[0,2],[1,2]])await rejects(await make(corners.map(([i,...p])=>[i===a?b:i===b?a:i,...p])),'parts swapped')
 for(const [i,...p] of corners)for(const j of [0,1,2])if(!p.every((v,k)=>v>=boxes[j].min[k]&&v<=boxes[j].max[k]))await rejects(await make([...corners,[j,...p]]),'vertex in the wrong box')
 // Boxes that the envelope doesn't have, and indexes that don't exist.
 for(const j of [3,4,5])for(const p of [[0n,0n,0n],[1n,1n,1n],[O,O,O],[1n,0n,1n]])await rejects(await make(corners,{edit:m=>{m.indexes[5]=j;m.rows[5]=p}}),'vertex in an unused box')
 for(const j of [7,8,63,255])for(const p of [[0n,0n,0n],[O,O,O]])for(const at of [5,20,N-1])await rejects(await make(corners,{edit:m=>{m.indexes[at]=j;m.rows[at]=p}}),'unknown box '+j)
 for(const v of [256n,2n**32n,2n**64n,S.R-1n]){const i=await make(corners);i.parts[5]=h(v);await rejects(i,'index out of range')}
 // Nothing can hide in unused slots.
 for(const at of [6,100,N-1])for(const p of [[O,O,O],[O+5000n,O,O],[1n,0n,0n],[0n,1n,0n],[0n,0n,1n],[S.R-1n,0n,0n]])await rejects(await make(corners,{edit:m=>{m.rows[at]=p}}),'vertex hidden in padding')
 for(const n of [0,1,2])await rejects(await make(corners,{edit:m=>{for(let i=n;i<6;i++){m.indexes[i]=E.padding;m.rows[i]=[0n,0n,0n]}}}),n+' vertices')
 // Values that would wrap around the field.
 for(const v of [S.R-1n,S.R-O,2n**15n,2n**21n,2n**21n+O,2n**64n,2n**253n])for(const k of [0,1,2])await rejects(await make(corners,{edit:m=>{m.rows[5]=m.rows[5].with(k,v)}}),'out of range')
 for(const [b,k,v] of [[0,0,2n**21n],[0,3,S.R-1n],[5,0,2n**21n]]){const i=await make(corners);i.boxes[b][k]=h(v);await rejects(i,'box value out of range')}
 for(const k of [0,1]){
  const i=await make(corners);i.envelope[k]=h(2n**128n);await rejects(i,'envelope limb over 128 bits')
  await rejects(await make(corners,{triangles:faces.with(k,2n**128n)}),'faces limb over 128 bits')
 }
 // Private values that don't belong to the public model ID.
 const bump=x=>h(BigInt(x)+1n)
 await rejects({...base,model_id:bump(base.model_id)},'changed ID');await rejects({...base,salt:bump(base.salt)},'changed salt')
 for(const k of [0,1])await rejects({...base,faces:base.faces.with(k,h(k?6n:1n))},'changed faces')
 await rejects({...base,vertices:base.vertices.with(0,base.vertices[0].with(1,bump(base.vertices[0][1])))},'moved vertex')
 await rejects({...base,vertices:base.vertices.with(0,base.vertices[1]).with(1,base.vertices[0])},'reordered vertices')
 // This vertex lies in both boxes, so only the ID can notice the change of part.
 const shared=await make([...corners,[0,0,0,2100]]);await circuit.execute(shared);await rejects({...shared,parts:shared.parts.with(6,'0x1')},'changed part of a shared vertex')
 await rejects(await make(corners,{slots:sizes.find(n=>n!==N)}),'ID of another circuit size')
 // Changed envelopes. The same model must fit the boxes in the order the ID uses.
 for(const [a,b] of [[0,1],[1,2],[0,2]])await rejects({...base,boxes:base.boxes.with(a,base.boxes[b]).with(b,base.boxes[a])},'changed box order')
 await rejects({...base,boxes:base.boxes.with(2,base.boxes[5])},'removed box')
 console.log('rejected',rejected,'invalid inputs')
}else{
 await api.srsInitSrs(await setupPoints(shipped.rows))
 const {verificationKey,reasons,prove,verify,forged}=await prover(api,bytecode);assert.equal(sha256(verificationKey),shipped.vk_sha256)
 const publics=(space,id,d=digest)=>E.publicFields(d,space,BigInt(id)).map(S.bytes),pub=publics(boxes,base.model_id),plus=b=>S.bytes((S.number(b)+1n)%S.R)
 const word=x=>'0x'+S.hex(((x%S.R)+S.R)%S.R),{witness}=await circuit.execute(base)
 if(part==='altered'){
  const {uses,last,only}=witnesses(bytecode)
  for(let w=0;w<=last;w++)assert(uses.has(w),'unconstrained witness '+w)
  assert.deepEqual(only('range'),[0,1]) // The envelope digest is bound as a public input.
  for(const kind of ['lookup index','lookup value','table'])assert.deepEqual(only(kind),[])
  const spare=only('hash output');assert.deepEqual(spare,[last-2,last-1,last]) // Unused outputs of the final permutation.
  console.log('all',last+1,'witnesses are constrained')
  const [one,two]=[await prove(witness),await prove(witness)];assert.equal(await verify(one,pub),true);assert.equal(await verify(two,pub),true)
  assert.equal(one.length,S.proofFields);assert(one.filter((x,i)=>!Buffer.from(x).equals(Buffer.from(two[i]))).length>400)
  // An honest proof verifies for no other public input, in any position.
  for(let k=0;k<39;k++)assert.notEqual(await verify(one,pub.with(k,plus(pub[k]))),true,'public input '+k)
  // Inputs come first: digest 0-1, boxes 2-37, ID 38, salt 39, faces 40-41, parts from 42, then vertices.
  const solved=acvm.decompressWitness(witness),v=42+N,tried=[];assert.equal(solved.size,last+1);assert.equal(BigInt(solved.get(38)),BigInt(base.model_id));assert.equal(BigInt(solved.get(v)),BigInt(base.vertices[0][0]))
  for(const at of [2,5,20,37,38,39,40,41,42,47,48,42+N-1,v,v+17,v+18,v+3*N-1]){
   const copy=new Map(solved);copy.set(at,word(BigInt(copy.get(at))+1n));const result=await forged(acvm.compressWitness(copy),pub);assert.notEqual(result,true,'altered witness '+at);tried.push(at+':'+result)
  }
  console.log('altered witnesses rejected',tried.join(' '))
  // Barretenberg recomputes hash outputs, so an altered one still proves the same true statement.
  // It must never verify for any other statement.
  for(const at of [last-3,...spare]){const copy=new Map(solved);copy.set(at,word(BigInt(copy.get(at))+1n));const proof=await prove(acvm.compressWitness(copy));for(const k of [0,1,2,37,38])assert.notEqual(await verify(proof,pub.with(k,plus(pub[k]))),true)}
  const copy=new Map(solved),fake=(BigInt(base.model_id)+1n)%S.R;assert.equal(BigInt(copy.get(last-3)),BigInt(copy.get(38)));copy.set(last-3,word(fake));copy.set(38,word(fake));assert.notEqual(await forged(acvm.compressWitness(copy),pub.with(38,S.bytes(fake))),true,'false model ID')
 }else{
  // False statements with an otherwise consistent witness. Solve for a box that is 1 mm larger on
  // one side, with the last vertex on that side, then claim the real envelope.
  for(const k of [0,1,2])for(const [side,step,shift] of [['min',-1,0],['max',1,3]]){
   const loose=boxes.with(2,{...boxes[2],[side]:boxes[2][side].with(k,boxes[2][side][k]+step)}),out=middle(2);out[k+1]=loose[2][side][k]
   const input=await make([...corners,out],{space:loose}),run=await circuit.execute(input),proof=await prove(run.witness),claim=publics(boxes,input.model_id)
   assert.equal(await verify(proof,publics(loose,input.model_id)),true);assert.notEqual(await verify(proof,claim),true,'honest proof, tighter claim')
   const copy=acvm.decompressWitness(run.witness),at=2+6*2+k+shift;copy.set(at,word(BigInt(boxes[2][side][k]+S.OFFSET)))
   assert.notEqual(await forged(acvm.compressWitness(copy),claim),true,'false claim '+side+k)
  }
  // An honest proof can't be moved to another request, envelope or ID.
  const proof=await prove(witness),id=base.model_id,other=(await make(corners)).model_id;assert.equal(await verify(proof,pub),true)
  for(const [claim,label] of [[publics(boxes,id,digest.replace('7','8')),'digest'],[publics(boxes,other),'ID'],[publics([boxes[1],boxes[0],boxes[2]],id),'box order'],[publics(boxes.slice(0,2),id),'removed box'],[publics([...boxes,boxes[0]],id),'added box']])assert.notEqual(await verify(proof,claim),true,label)
  console.log('false statements rejected')
 }
 console.log('reasons',[...reasons].join(' | '))
}
await api.destroy()
console.log('Envelope',N,part,'passed')
process.exitCode=0
process.exit() // bb.js keeps a handle open.
