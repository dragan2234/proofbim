// Runs invalid witnesses against the circuit itself, without the JavaScript checks in front of it.
// Usage: node test-circuit.mjs 256 inputs. `npm test` runs every size and part at the same time.
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {Unpackr} from 'msgpackr'
import {Barretenberg} from '@aztec-foundation/bb.js'
import {Noir,acvm} from '@noir-lang/noir_js'
import {compile} from './compile.mjs'
import {readFileSync} from 'node:fs'
import {entry,probe,sizes} from './circuits.mjs'
import {setupPoints,sha256} from './setup.mjs'
import * as S from './src/statement.js'
process.exitCode=1 // Stays set if the run ends before the last check.
const N=Number(process.argv[2]),part=process.argv[3];assert(sizes.includes(N)&&['inputs','altered','claims'].includes(part))
const api=await Barretenberg.new({backend:'Wasm',threads:1,skipSrsInit:true})
const real=await compile(entry(N),part),circuit=new Noir(real),shipped=JSON.parse(readFileSync(new URL('../fast/manifest.json',import.meta.url))).circuits['box-'+N]
// These tests must cover exactly the circuit and key that the site uses.
const bytecode=gunzipSync(Buffer.from(real.bytecode,'base64'));assert.equal(sha256(bytecode),shipped.bytecode_sha256)
const request='f'.repeat(32)+'0'.repeat(31)+'7',faces=[2n**128n-1n,5n],limits=[2800,1500,1800,1000,600] // height, right, left, rear, front
const O=BigInt(S.OFFSET),on=n=>Array.from({length:N},(_,i)=>i<n)
const hash=async f=>S.number((await api.poseidon2Hash({inputs:f.map(S.bytes)})).hash)
// Builds inputs with a matching ID unless told otherwise. Rows and count may be anything.
async function make(points,{count=points.length,change={},rows=S.encode(points,N),salt=S.number(randomBytes(31)),slots=N}={}){
 const id=await hash(S.idFields({slots,salt,count,faces,rows:slots===N?rows:S.encode(points,slots)}))
 return {...S.circuitInputs({request,limits,id,salt,count,faces,rows}),...change}
}
const inside=[[1500,1000,2800],[-1800,-600,0],[0,0,-1048576],[-1,-1,-1]]
const accepts=async(i,label)=>{await circuit.execute(i);console.log('accepted',label)}
let rejected=0
async function rejects(i,label,by=circuit){await assert.rejects(by.execute(i),/Failed|assert|unsatisf|Cannot satisfy|range|bit/i,label);rejected++}
if(part==='inputs'){
const open=new Noir(await compile(probe(N),part))
await accepts(await make(inside),'all limits met exactly, negative values and the lowest height')
await accepts(await make(Array.from({length:N},()=>inside[0])),'every slot in use')
await accepts(await make(inside.slice(0,3)),'three vertices')
// Each limit exceeded by 1 mm, in the first, a middle and the last active vertex.
for(const [axis,value,name] of [[2,2801,'height'],[0,1501,'right'],[0,-1801,'left'],[1,1001,'rear'],[1,-601,'front']])for(const at of [0,7,19,N-1]){
 const points=Array.from({length:at===N-1?N:20},()=>[0,0,0]);points[at]=[...points[at]];points[at][axis]=value
 await rejects(await make(points),name+' by 1 mm at '+at)
}
// Hidden or malformed padding. The probe circuit lets the caller choose the slot flags.
const flags=async(points,active,options)=>({...await make(points,options),active})
await open.execute(await flags(inside,on(4)))
const hide=(at,p)=>{const rows=S.encode(inside,N);rows[at]=p;return rows}
for(const p of [[O+5000n,O,O],[O,O,O],[0n,0n,1n],[1n,0n,0n]])for(const at of [4,100,N-1]){
 await rejects(await make(inside,{rows:hide(at,p)}),'vertex hidden in padding')
 await rejects(await flags(inside,on(4),{rows:hide(at,p)}),'vertex hidden in padding, honest flags',open)
}
const holes=on(6);holes[4]=false
const far=hide(4,[O+5000n,O,O]);far[5]=[O,O,O]
await rejects(await flags(inside,holes,{rows:far,count:5}),'gap in the slot flags',open)
// The same gap with an empty slot in it. Only the order of the flags is wrong here.
const gap=S.encode(inside,N);gap[5]=[O,O,O]
await rejects(await flags(inside,holes,{rows:gap,count:5}),'gap over an empty slot',open)
// Honest flags and vertices. Only the count and the ID made with it are wrong.
for(const count of [0,3,5,N])await rejects(await flags(inside,on(4),{count}),'count '+count+' for 4 vertices',open)
await rejects(await flags(inside,on(3)),'fewer flags than vertices',open)
await rejects(await flags(inside,on(5)),'more flags than vertices',open)
await rejects(await flags(inside,on(0),{rows:S.encode([],N),count:0}),'no vertices',open)
await rejects(await flags(inside,on(2),{rows:S.encode(inside.slice(0,2),N),count:2}),'two vertices',open)
await rejects(await flags(inside,on(4).map((x,i)=>i===3?'2':x)),'flag that is not a boolean',open)
for(const count of [0,1,2,3,5,N,N+1,-1])await rejects(await make(inside,{count:count<0?S.R-1n:count}),'wrong count '+count)
// Values that would wrap around the field or leave the 21-bit range.
for(const v of [S.R-1n,S.R-O,2n**21n,2n**21n+O,2n**64n,2n**253n])for(const k of [0,1,2]){
 const rows=S.encode(inside,N);rows[3]=[O,O,O];rows[3][k]=v
 await rejects({...await make(inside),vertices:rows.map(p=>p.map(x=>'0x'+x.toString(16)))},'out of range '+v)
}
for(const k of [0,1,2,3,4])for(const v of ['0x100000','0x'+(S.R-1n).toString(16)]){const i=await make(inside);i.limits[k]=v;await rejects(i,'limit out of range')}
for(const k of [0,1]){
 const i=await make(inside);i.brief[k]='0x1'+'0'.repeat(32);await rejects(i,'brief limb over 128 bits')
 // The ID matches the oversized limb, so only the range check can reject it.
 const wide=faces.with(k,2n**128n),rows=S.encode(inside,N),salt=S.number(randomBytes(31)),id=await hash(S.idFields({slots:N,salt,count:4,faces:wide,rows}))
 await rejects(S.circuitInputs({request,limits,id,salt,count:4,faces:wide,rows}),'faces limb over 128 bits')
}
// Private values that don't belong to the public model ID.
const base=await make(inside),bump=x=>'0x'+(BigInt(x)+1n).toString(16)
await rejects({...base,model_id:bump(base.model_id)},'changed model ID')
await rejects({...base,salt:bump(base.salt)},'changed salt')
await rejects({...base,faces:[base.faces[0],bump(base.faces[1])]},'changed faces')
await rejects({...base,vertices:base.vertices.with(1,base.vertices[1].with(1,bump(base.vertices[1][1])))},'moved vertex')
await rejects({...base,vertices:[base.vertices[1],base.vertices[0],...base.vertices.slice(2)]},'reordered vertices')
await rejects(await make(inside,{slots:sizes.find(n=>n!==N)}),'ID of another circuit size')
console.log('rejected',rejected,'invalid inputs')
}else{
const base=await make(inside)
// A dishonest prover can skip the witness solver. Feed altered witnesses straight to the prover.
await api.srsInitSrs(await setupPoints(shipped.rows))
const program={name:'c',bytecode},vk=(await api.circuitComputeVk({circuit:program,settings:S.settings})).bytes
const {witness}=await circuit.execute(base),pub=S.publicFields(request,limits,BigInt(base.model_id)).map(S.bytes)
const word=x=>'0x'+S.hex(((x%S.R)+S.R)%S.R)
const reasons=new Set()
const prove=async stack=>{try{return (await api.circuitProve({witness:gunzipSync(stack),circuit:{...program,verificationKey:vk},settings:S.settings})).proof}catch(e){reasons.add(e.message.slice(0,80));return null}}
const verify=async(proof,publicInputs)=>proof?(await api.circuitVerify({verificationKey:vk,publicInputs,proof,settings:S.settings})).verified:'refused'
const forged=async(stack,publicInputs=pub)=>verify(await prove(stack),publicInputs)
assert.equal(sha256(vk),shipped.vk_sha256)
if(part==='altered'){
// Structure: every witness of the compiled circuit must be tied down by a constraint.
const listing=new Unpackr({mapsAsObjects:false,useRecords:false,int64AsType:'bigint'}).unpack(bytecode.subarray(1))
const uses=new Map(),use=(w,kind)=>uses.set(w,[...uses.get(w)||[],kind]),opcodes=listing[0][0][1]
for(const op of opcodes){
 const [kind,x]=[...op][0]
 if(kind==='AssertZero'){for(const t of x[0]){use(t[1],'equation');use(t[2],'equation')}for(const t of x[1])use(t[1],'equation')}
 else if(kind==='BlackBoxFuncCall'){
  const [name,args]=[...x][0]
  if(name==='RANGE')use(args[0].get('Witness'),'range')
  else{assert.equal(name,'Poseidon2Permutation');for(const w of args[0])if(w.has('Witness'))use(w.get('Witness'),'hashed');for(const w of args[1])use(w,'hash output')}
 }else assert.equal(kind,'BrilligCall') // Hints only. They constrain nothing.
}
const last=Math.max(...uses.keys()),only=k=>[...uses].filter(([,u])=>u.every(x=>x===k)).map(([w])=>w).sort((x,y)=>x-y)
for(let w=0;w<=last;w++)assert(uses.has(w),'unconstrained witness '+w)
assert.deepEqual(only('range'),[0,1]) // The brief digest is bound as a public input.
const spare=only('hash output');assert.deepEqual(spare,[last-2,last-1,last]) // The three unused outputs of the final permutation.
console.log('all',last+1,'witnesses are constrained')
const [one,two]=[await prove(witness),await prove(witness)],plain=(await api.circuitProve({witness:gunzipSync(witness),circuit:{...program,verificationKey:vk},settings:{...S.settings,disableZk:true}})).proof
assert.equal(await verify(one,pub),true);assert.equal(await verify(two,pub),true)
// The zero-knowledge flavor is in use: proofs are randomized, longer, and a plain proof doesn't verify.
assert.equal(one.length,S.proofFields);assert(one.filter((x,i)=>!Buffer.from(x).equals(Buffer.from(two[i]))).length>400)
assert(plain.length<one.length);assert.notEqual(await verify(plain,pub).catch(()=>false),true)
const solved=acvm.decompressWitness(witness),tried=[];assert.equal(solved.size,last+1)
// Inputs come first: brief 0-1, limits 2-6, ID 7, salt 8, count 9, faces 10-11, vertices from 12, then flags.
const flag=12+3*N
for(const at of [7,8,9,10,12,13,14,12+3*4,flag-1,flag,flag+3,flag+4,flag+N-1]){
 const copy=new Map(solved);copy.set(at,word(BigInt(copy.get(at))+1n))
 const result=await forged(acvm.compressWitness(copy));assert.notEqual(result,true,'altered witness '+at);tried.push(at+':'+result)
}
console.log('altered witnesses rejected',tried.join(' '))
// Barretenberg recomputes every hash output and drops the value in the witness, so an altered one
// still proves the same true statement. It must never verify for any other statement.
const outputs=[...uses].filter(([,u])=>u.includes('hash output')).map(([w])=>w).sort((x,y)=>x-y)
for(const at of [outputs[0],outputs[50],last-3,...spare]){
 const copy=new Map(solved);copy.set(at,word(BigInt(copy.get(at))+1n));const proof=await prove(acvm.compressWitness(copy))
 for(let k=0;k<8;k++)assert.notEqual(await verify(proof,pub.with(k,S.bytes((S.number(pub[k])+1n)%S.R))),true,'altered hash output, false statement '+k)
}
{ // Hash output and claimed ID altered together, so they agree with each other but not with the model.
 const copy=new Map(solved),fake=(BigInt(base.model_id)+1n)%S.R;assert.equal(copy.get(last-3),copy.get(7));copy.set(last-3,word(fake));copy.set(7,word(fake))
 assert.notEqual(await forged(acvm.compressWitness(copy),pub.with(7,S.bytes(fake))),true,'false model ID')
}
}else{
// False statements with an otherwise consistent witness: solve for a looser limit, then claim the real one.
for(let k=0;k<5;k++){
 const points=[...inside];points[1]=[0,0,0];points[1][[2,0,0,1,1][k]]=[1,1,-1,1,-1][k]*(limits[k]+1)
 const loose=limits.with(k,limits[k]+1),rows=S.encode(points,N),salt=S.number(randomBytes(31)),id=await hash(S.idFields({slots:N,salt,count:4,faces,rows}))
 const run=await circuit.execute(S.circuitInputs({request,limits:loose,id,salt,count:4,faces,rows}))
 const honest=S.publicFields(request,loose,id).map(S.bytes),claim=S.publicFields(request,limits,id).map(S.bytes)
 assert.equal(await forged(run.witness,honest),true)
 assert.notEqual(await forged(run.witness,claim),true,'honest proof, stricter claim '+k)
 const copy=acvm.decompressWitness(run.witness);copy.set(2+k,word(BigInt(limits[k])))
 assert.notEqual(await forged(acvm.compressWitness(copy),claim),true,'false claim '+k)
}
console.log('false statements rejected')
}
console.log('reasons',[...reasons].join(' | '))
}
await api.destroy()
console.log('Circuit',N,part,'passed')
process.exitCode=0
process.exit() // bb.js keeps a handle open.
