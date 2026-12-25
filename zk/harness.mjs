// Shared by the circuit tests.
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {Unpackr} from 'msgpackr'
import {settings} from './src/statement.js'
// Reads the compiled circuit and lists how every witness is constrained.
export function witnesses(bytecode){
 const listing=new Unpackr({mapsAsObjects:false,useRecords:false,int64AsType:'bigint'}).unpack(bytecode.subarray(1))
 const uses=new Map(),use=(w,kind)=>uses.set(w,[...uses.get(w)||[],kind])
 for(const op of listing[0][0][1]){
  const [kind,x]=[...op][0]
  if(kind==='AssertZero'){for(const t of x[0]){use(t[1],'equation');use(t[2],'equation')}for(const t of x[1])use(t[1],'equation')}
  else if(kind==='BlackBoxFuncCall'){
   const [name,args]=[...x][0]
   if(name==='RANGE')use(args[0].get('Witness'),'range')
   else{assert.equal(name,'Poseidon2Permutation');for(const w of args[0])if(w.has('Witness'))use(w.get('Witness'),'hashed');for(const w of args[1])use(w,'hash output')}
  }else if(kind==='MemoryInit')for(const w of x.get?.('init')??x[1])use(w,'table')
  else if(kind==='MemoryOp'){const [write,index,value]=x[1];assert(!write);use(index,'lookup index');use(value,'lookup value')}
  else assert.equal(kind,'BrilligCall') // Hints only. They constrain nothing.
 }
 return {uses,last:Math.max(...uses.keys()),only:k=>[...uses].filter(([,u])=>u.every(x=>x===k)).map(([w])=>w).sort((x,y)=>x-y)}
}
// Proves from any witness, the way a dishonest prover would, and verifies any public inputs.
export async function prover(api,bytecode){
 const program={name:'c',bytecode},verificationKey=(await api.circuitComputeVk({circuit:program,settings})).bytes,reasons=new Set()
 const prove=async stack=>{try{return (await api.circuitProve({witness:gunzipSync(stack),circuit:{...program,verificationKey},settings})).proof}catch(e){reasons.add(e.message.slice(0,80));return null}}
 const verify=async(proof,publicInputs)=>proof?(await api.circuitVerify({verificationKey,publicInputs,proof,settings})).verified:'refused'
 return {verificationKey,reasons,prove,verify,forged:async(stack,publicInputs)=>verify(await prove(stack),publicInputs)}
}
