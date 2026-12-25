// Measures the built site in real Chrome with one thread. Nothing else should be running.
// Usage: node bench.mjs [envelope|fast|legacy|all] [runs]
import os from 'node:os'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {open} from './browser.mjs'
const what=process.argv[2]||'all',runs=Number(process.argv[3]||5),median=a=>[...a].sort((x,y)=>x-y)[Math.floor(a.length/2)]
const s=a=>`${(median(a)/1000).toFixed(2)} s (${(Math.min(...a)/1000).toFixed(2)}-${(Math.max(...a)/1000).toFixed(2)})`
const {files}=JSON.parse(readFileSync(new URL('../fast/manifest.json',import.meta.url))),mb=(...n)=>(n.reduce((t,x)=>t+files[x].bytes,0)/1e6).toFixed(2)+' MB'
// Same generated model for every protocol. All vertices meet the equipment limits.
const model="window.mk=n=>[Array.from({length:n},(_,i)=>[(i%1400-700)/1000,(i%900-450)/1000,(i%2700)/1000]),Array.from({length:n-2},(_,i)=>[0,i+1,i+2])];window.brief=sample('equipment')"
const chrome=await open()
console.log(`${chrome.version}, ${os.cpus()[0].model}, ${os.totalmem()/2**30} GB, macOS ${execFileSync('sw_vers',['-productVersion']).toString().trim()}, ${runs} runs, median (min-max)`)
try{
 // Envelope proofs: the demo unit (Rev B) and generated models that fill each circuit.
 if(['envelope','all'].includes(what))for(const n of [40,256,2048]){
  const x={}
  for(let i=0;i<runs;i++){
   const p=await chrome.page('envelope.html')
   const r=await p.run(`(async()=>{
    const t=()=>performance.now(),e=demoEnvelope(),n=${n},b=e.boxes
    const made=n===40?envelopeDemo(true):[Array.from({length:n},(_,i)=>b[i*3/n|0].min.map((v,k)=>(v+(i*(7+k))%(b[i*3/n|0].max[k]-v))/1000)),[]]
    const s=Envelope.split(...made,b),part=s.part;if(part.points.length!==n)throw Error('Wrong size '+part.points.length)
    let a=t();const m=await Envelope.register(part),register=t()-a;a=t();const {file,ms}=await Envelope.issue(m,e),total=t()-a
    a=t();const {ms:verify}=await Envelope.review(file,m.id,e);return {register,total,proving:ms,verify,verifyTotal:t()-a,file:JSON.stringify(file).length}
   })()`)
   for(const [k,v] of Object.entries(r))(x[k]??=[]).push(v)
   await p.close()
  }
  console.log(`\nenvelope ${n} vertices${n===40?' (demo, Rev B)':''}
  proving, files ready     ${s(x.proving)}
  verifying, files ready   ${s(x.verify)}
  first ID, cold worker    ${s(x.register)}
  prove step, complete     ${s(x.total)}
  verify step, cold worker ${s(x.verifyTotal)}
  file ${median(x.file)} bytes`)
 }
 const fast=['fast','all'].includes(what)
 if(fast)for(const n of [24,256,2048]){
  const slots=n>256?2048:256,x={}
  for(let i=0;i<runs;i++){
   // A new page for every run. Loading from the local server still downloads, checks and compiles every file.
   const p=await chrome.page('review.html');await p.run(model)
   const r=await p.run(`(async()=>{
    const [V,F]=mk(${n}),t=()=>performance.now(),stage={};let a=t(),last
    const watch=name=>(...z)=>{if(last)stage[last]=(stage[last]||0)+t()-stage.at;last=name+z[0];stage.at=t()}
    const m=await Proof.register(V,F,watch('id '));const register=t()-a;last=null
    a=t();const p=await Proof.issue(m,brief,watch('prove '));const total=t()-a;watch('end')('');last=null
    const cold=(stage['prove Loading']||0),proving=stage['prove Checking the model']+stage['prove Proving']
    a=t();await Proof.review(p,m.id,brief,watch('verify '));const verifyTotal=t()-a;watch('end')('')
    return {register,total,cold,proving,verifyTotal,verify:stage['verify Verifying'],size:atob(p.proof).length,file:JSON.stringify(p).length}
   })()`)
   for(const [k,v] of Object.entries(r))(x[k]??=[]).push(v)
   await p.close()
  }
  console.log(`\nfast ${n} vertices (box-${slots})
  proving, files ready     ${s(x.proving)}
  verifying, files ready   ${s(x.verify)}
  first ID, cold worker    ${s(x.register)}
  prove step, complete     ${s(x.total)}, of which loading ${s(x.cold)}
  verify step, cold worker ${s(x.verifyTotal)}
  proof ${median(x.size)} bytes, file ${median(x.file)} bytes`)
  const p=await chrome.page('review.html');await p.run(model)
  console.log('  peak WebAssembly memory  '+await p.run(`(async()=>{const [V,F]=mk(${n}),m=await Proof.register(V,F);let peak=0;const W=Worker.prototype,post=W.postMessage;const seen=[];window.Worker=new Proxy(Worker,{construct(T,a){const w=new T(...a);w.addEventListener('message',e=>{if(e.data.memory)peak=Math.max(peak,e.data.memory)});return w}});Proof.stop('supplier');await Proof.issue(m,brief);return (peak/2**20).toFixed(0)+' MiB'})()`))
  await p.close()
 }
 if(fast)console.log(`\nDownload before compression by the host: verifier ${mb('worker.js','barretenberg.wasm.gz')}, prover up to 256 ${mb('worker.js','barretenberg.wasm.gz','acvm.wasm.gz','noirc_abi.wasm.gz','box-256.bin','setup-16384.dat')}, prover up to 2048 ${mb('worker.js','barretenberg.wasm.gz','acvm.wasm.gz','noirc_abi.wasm.gz','box-2048.bin','setup-16384.dat','setup-65536.dat')}`)
 if(['legacy','all'].includes(what))for(const n of [24,256]){
  const x={},p=await chrome.page('legacy.html');await p.run(model)
  for(let i=0;i<runs;i++){
   const r=await p.run(`(async()=>{const [V,F]=mk(${n}),t=()=>performance.now();let a=t();const m=await Proof.commit(V,F),register=t()-a;a=t();const p=await Proof.issue(m,brief),prove=t()-a;a=t();await Proof.review(p,m.id,brief);return {register,prove,verify:t()-a,file:JSON.stringify(p).length}})()`)
   for(const [k,v] of Object.entries(r))(x[k]??=[]).push(v)
  }
  await p.close()
  console.log(`\nlegacy ${n} vertices\n  create ID ${s(x.register)}\n  proving   ${s(x.prove)}\n  verifying ${s(x.verify)}\n  file ${median(x.file)} bytes`)
 }
}finally{await chrome.close()}
