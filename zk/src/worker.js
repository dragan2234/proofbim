// Runs proving, verification and ID calculation away from the page. Every file it loads comes
// from its own folder and must match the SHA-256 recorded when this worker was built.
import {Barretenberg} from '@aztec-foundation/bb.js'
import {Noir} from '@noir-lang/noir_js'
import initACVM from '@noir-lang/acvm_js'
import initAbi from '@noir-lang/noirc_abi'
import {setWasm} from './wasm-url.js'
import * as S from './statement.js'
import * as E from './envelope.js'
/* global FILES, ABI, SETUP */ // Filled in by build.mjs.
let api,ready=0,tools
const tell=(stage,done=0,total=0)=>postMessage({stage,done,total})
const base64=b=>{let s='';for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode(...b.subarray(i,i+32768));return btoa(s)}
const fromBase64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
const gunzip=async b=>new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
const sha256=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('')
// A missing or damaged site file says nothing about a proof, so the page reports it differently.
const broken=why=>Object.assign(Error(why),{unavailable:true})
// Downloads files together, reports progress and rejects anything that doesn't match its hash.
async function load(names){
 const total=names.reduce((n,x)=>n+FILES[x].bytes,0);let done=0
 return Promise.all(names.map(async name=>{
  const {bytes,sha256:hash}=FILES[name],res=await fetch(new URL(name+'?v='+hash.slice(0,12),self.location.href)).catch(()=>null)
  if(!res?.ok)throw broken('Could not load '+name+'.')
  const out=new Uint8Array(bytes),reader=res.body.getReader();let at=0
  for(;;){
   const {done:end,value}=await reader.read().catch(()=>{throw broken('Could not load '+name+'.')})
   if(end)break
   if(at+value.length>bytes)throw broken(name+' has the wrong size.')
   out.set(value,at);at+=value.length;done+=value.length;tell('Loading',done,total)
  }
  if(at!==bytes||await sha256(out)!==hash)throw broken(name+' does not match its recorded checksum.')
  return out
 }))
}
async function start(){
 if(api)return
 const [code]=await load(['barretenberg.wasm.gz'])
 tell('Starting')
 const url=URL.createObjectURL(new Blob([await gunzip(code)]));setWasm(url)
 try{api=await Barretenberg.new({backend:'Wasm',threads:1,skipSrsInit:true})}finally{URL.revokeObjectURL(url)}
}
// A verifier needs one point of the setup. A prover needs one for every row of the circuit.
async function setup(points){
 if(ready>=points)return
 const parts=points===1?[fromBase64(SETUP.first)]:await load(SETUP.parts.filter(p=>p.from<points).map(p=>p.name))
 const pointsBuf=new Uint8Array(points*64);let at=0
 for(const p of parts){pointsBuf.set(p.subarray(0,Math.min(p.length,pointsBuf.length-at)),at);at+=p.length}
 await api.srsInitSrs({pointsBuf,numPoints:points,g2Point:fromBase64(SETUP.g2)});ready=points
}
// The two kinds of proof. Each has its own circuits, hash domain and ID prefix.
const kinds={
 box:{
  prefix:'pb2-',
  model:({points,faces,slots,salt})=>({slots,salt:BigInt('0x'+salt),count:points.length,faces:S.limbs(faces),rows:S.encode(points,slots)}),
  fields:S.idFields,
  publics:(x,id)=>S.publicFields(x.request,x.limits,id),
  inputs:(x,m,id)=>S.circuitInputs({request:x.request,limits:x.limits,id,...m})
 },
 envelope:{
  prefix:'pb3-',
  model:({points,parts,faces,slots,salt})=>({slots,salt:BigInt('0x'+salt),faces:S.limbs(faces),...E.encodeModel(points,parts,slots)}),
  fields:E.idFields,
  publics:(x,id)=>E.publicFields(x.envelope,x.boxes,id),
  inputs:(x,m,id)=>E.circuitInputs({envelope:x.envelope,boxes:x.boxes,id,...m})
 }
}
function known({kind='box',slots}){
 if(!Object.hasOwn(kinds,kind)||!S.sizes.includes(slots))throw Error('Unknown circuit.')
 return {...kinds[kind],name:kind+'-'+slots}
}
const hash=async fields=>S.number((await api.poseidon2Hash({inputs:fields.map(S.bytes)})).hash)
async function check(name,publicInputs,proof){
 const {verified}=await api.circuitVerify({verificationKey:fromBase64(FILES[name+'.vk'].data),publicInputs,proof,settings:S.settings})
 return verified===true
}
const actions={
 // A new ID always gets 248 fresh random bits. A given salt recomputes an agreed ID.
 async identify(x){
  const slots=x.slots??S.slotsFor(x.points.length),salt=x.salt??Array.from(crypto.getRandomValues(new Uint8Array(31)),b=>b.toString(16).padStart(2,'0')).join('')
  const {model,fields,prefix}=known({...x,slots}),m=model({...x,slots,salt})
  await start();tell('Calculating')
  return {id:S.writeId(await hash(fields(m)),prefix),slots,salt}
 },
 async prove(x){
  const {name,prefix,model,fields,publics,inputs}=known(x);await start()
  const [circuit,...wasm]=await load([name+'.bin',...tools?[]:['acvm.wasm.gz','noirc_abi.wasm.gz']])
  const {rows,abi}=ABI[name];await setup(rows)
  if(!tools){const [a,b]=await Promise.all(wasm.map(gunzip));await Promise.all([initACVM({module_or_path:a}),initAbi({module_or_path:b})]);tools=true}
  tell('Checking the model')
  const begin=performance.now(),m=model(x),id=await hash(fields(m))
  if(S.writeId(id,prefix)!==x.id)throw Error('The model does not match its ID.')
  const publicInputs=publics(x,id).map(S.bytes),values=inputs(x,m,id)
  let witness
  try{({witness}=await new Noir({bytecode:base64(circuit),abi}).execute(values))}catch{throw Error('The model does not meet the limits.')}
  tell('Proving')
  const bytecode=await gunzip(circuit),verificationKey=fromBase64(FILES[name+'.vk'].data)
  const {proof}=await api.circuitProve({witness:await gunzip(witness),circuit:{name,bytecode,verificationKey},settings:S.settings})
  const ms=performance.now()-begin
  tell('Checking the proof')
  if(!await check(name,publicInputs,proof))throw Error('The new proof did not verify.')
  return {proof:S.writeProof(proof),ms}
 },
 async verify(x){
  const {name,prefix,publics}=known(x),proof=S.readProof(x.proof),publicInputs=publics(x,S.readId(x.id,prefix)).map(S.bytes)
  await start();await setup(1);tell('Verifying')
  // Barretenberg aborts on some malformed proofs. That is a rejection, and this worker is not reused.
  const begin=performance.now(),valid=await check(name,publicInputs,proof).catch(()=>false)
  return {valid,ms:performance.now()-begin}
 }
}
// Linear memory only grows, so its size after a job is the peak so far.
const memory=()=>api?.backend?.wasm?.memory?.buffer.byteLength||0
onmessage=async({data:{type,input}})=>{
 try{const result=await actions[type](input);postMessage({result,memory:memory()})}
 catch(e){postMessage({error:String(e?.message||e).slice(0,300),unavailable:e?.unavailable===true})}
}
