// ProofBIM 0.7 protocol, page side. The worker in fast/ does the calculation.
const Proof=(()=>{
 const check=(ok,why='Invalid input')=>{if(!ok)throw Error(why+'.')}
 const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')
 const dig=data=>digest(new TextEncoder().encode(JSON.stringify(data)))
BRIEF_JS
 const proofKind='ProofBIM/proof/v2',openingKind='ProofBIM/opening/v2',circuits={'box-256':256,'box-2048':2048},max=2048,legacy=false
 // Separate workers for the supplier's steps, verification and handover. Every check gets a new
 // one, so a malformed proof can't leave anything behind for the next.
 const jobs={}
 function stop(name){
  const job=jobs[name];if(!job)return
  delete jobs[name];job.worker.terminate();job.fail?.(Error('Cancelled.'))
 }
 function run(name,type,input,tell=()=>{},keep=false){
  if(jobs[name]?.fail)stop(name)
  if(location.protocol==='file:')throw Object.assign(Error('Open this page from a web server. Browsers block the proof worker on local files.'),{unavailable:true})
  const job=jobs[name]??={worker:new Worker('fast/worker.js?v=WORKER_HASH')}
  return new Promise((done,fail)=>{
   job.fail=fail;let started=false
   const end=()=>{job.fail=null;if(!keep)stop(name)}
   job.worker.onmessage=({data})=>{
    started=true
    if(data.stage)return tell(data.stage,data.done,data.total)
    end();if('error' in data)fail(Object.assign(Error(data.error),{unavailable:data.unavailable}));else done({...data.result,memory:data.memory})
   }
   job.worker.onerror=e=>{e.preventDefault?.();job.fail=null;stop(name);fail(Object.assign(Error(started?'The proof worker stopped unexpectedly.':'The proof worker could not start.'),{unavailable:!started}))}
   job.worker.postMessage({type,input})
  })
 }
 const status=(stage,done,total)=>total?[stage+' · '+(done/1e6).toFixed(1)+' of '+(total/1e6).toFixed(1)+' MB',done/total]:[stage,null]
 const reach='A vertex is more than 1,048 m from the origin.'
 const fits=V=>V.every(p=>p.every(x=>{const n=Math.round(x*1000);return n>=-1048576&&n<1048576}))
 // Integer millimetres and one digest for the triangles, in file order.
 async function geometry(V,F){
  check(V.length>=3&&V.length<=max,'Proofs support 3 to 2,048 vertices');check(V.every(p=>p.length===3)&&fits(V),reach.slice(0,-1))
  const name=new TextEncoder().encode('ProofBIM/faces/v2'),data=new DataView(new ArrayBuffer(name.length+4+12*F.length))
  name.forEach((x,i)=>data.setUint8(i,x));data.setUint32(name.length,F.length)
  F.flat().forEach((x,i)=>data.setUint32(name.length+4+4*i,x))
  return {points:V.map(p=>p.map(x=>Math.round(x*1000))),faces:await digest(data.buffer)}
 }
 async function register(V,F,tell){
  const shape=await geometry(V,F),{id,slots,salt}=await run('supplier','identify',shape,tell,true)
  return {...shape,id,slots,salt}
 }
 async function statement(b){const clean=brief(b);return {request:await dig(clean),limits:envelope(clean).map(x=>x[2])}}
 async function issue(m,b,tell){
  const s=await statement(b),{proof}=await run('supplier','prove',{points:m.points,faces:m.faces,slots:m.slots,salt:m.salt,id:m.id,...s},tell)
  return {format:proofKind,circuit:'box-'+m.slots,request:s.request,proof}
 }
 const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k))
 const identity=x=>typeof x==='string'&&/^pb2-[0-9a-f]{64}$/.test(x)
 const old='from ProofBIM 0.6 or earlier. Use the legacy verifier'
 // The statement comes from the reviewer's own brief and ID. The proof file can't change it.
 async function review(p,id,b,tell){
  check(!(typeof id==='string'&&/^[0-9a-f]{64}$/.test(id)),'This model ID is '+old)
  check(identity(id),'Invalid model ID. It starts with pb2- and has 64 hexadecimal characters')
  check(!/^ProofBIM\/(review\/v1|box-|z-mm)/.test(p?.format),'This proof is '+old)
  check(exact(p,['format','circuit','request','proof'])&&p.format===proofKind&&typeof p.circuit==='string'&&Object.hasOwn(circuits,p.circuit)&&typeof p.proof==='string','This is not a ProofBIM 0.7 proof')
  const s=await statement(b)
  check(p.request===s.request,'The proof was made for a different brief')
  const {valid}=await run('verify','verify',{slots:circuits[p.circuit],id,proof:p.proof,...s},tell)
  check(valid===true,'The proof does not match this brief and model ID')
  return true
 }
 const vertices=p=>'Up to '+circuits[p.circuit].toLocaleString('en')+' · exact number stays private'
 // The opening file holds the private randomness behind one model ID. With the same OBJ it
 // reproduces that ID. Nothing in it is taken as proof of a match.
 const opening=m=>({format:openingKind,id:m.id,circuit:'box-'+m.slots,vertices:m.points.length,salt:m.salt})
 function readOpening(o){
  const need=(ok,why)=>check(ok,'Invalid opening file: '+why)
  need(o&&typeof o==='object'&&!Array.isArray(o),'expected a ProofBIM opening')
  need(o.format!=='ProofBIM/opening','it is '+old)
  need(o.format===openingKind,'unknown format')
  need(exact(o,['format','id','circuit','vertices','salt']),'unexpected or missing fields')
  need(identity(o.id),'model ID')
  need(typeof o.circuit==='string'&&Object.hasOwn(circuits,o.circuit),'unknown circuit')
  need(Number.isInteger(o.vertices)&&o.vertices>=3&&o.vertices<=circuits[o.circuit],'vertex count')
  need(typeof o.salt==='string'&&/^[0-9a-f]{62}$/.test(o.salt),'salt')
  return o
 }
 // Recomputes the ID from the delivered geometry and compares it with the agreed ID.
 async function handover(V,F,o,agreed,tell){
  const secret=readOpening(o)
  check(!(typeof agreed==='string'&&/^[0-9a-f]{64}$/.test(agreed)),'This model ID is '+old)
  check(identity(agreed),'Invalid model ID. It starts with pb2- and has 64 hexadecimal characters')
  const hint=secret.id===agreed?null:secret.id,slots=circuits[secret.circuit]
  // The vertex count is part of the ID, so a different count can't match.
  if(V.length!==secret.vertices)return {match:false,id:null,expected:secret.vertices,hint}
  const {id}=await run('handover','identify',{...await geometry(V,F),slots,salt:secret.salt},tell)
  return {match:id===agreed,id,expected:secret.vertices,hint}
 }
 return {brief,envelope,register,issue,review,opening,handover,stop,status,fits,reach,vertices,max,legacy}
})();
