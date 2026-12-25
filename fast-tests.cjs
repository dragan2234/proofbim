// Tests the 0.7 protocol through the built page and the built fast/worker.js.
const fs=require('node:fs'),assert=require('node:assert/strict'),app=require('./test-app.cjs'),{file,legacy}=app
const submit={preventDefault(){}},last=(a,name)=>a.saved.filter(x=>x.name.startsWith(name)).at(-1)
const R=21888242871839275222246405745257275088548364400416034343698204186575808495617n
const page=app(),api=page.run('Proof'),brief=page.run("sample('equipment')"),lim=api.envelope(brief).map(x=>x[2]) // height, right, left, rear, front
const faces=[[0,1,2]],inside=[[0,0,0],[.5,.5,1],[-.5,-.5,2]],m=x=>x/1000
const plain=x=>JSON.parse(JSON.stringify(x)),flip=(p,at,bit=1)=>{const d=Buffer.from(p.proof,'base64');d[at]^=bit;return {...p,proof:d.toString('base64')}}
async function made(V=inside,F=faces,b=brief){const model=await api.register(V,F);return {model,id:model.id,proof:plain(await api.issue(model,b))}}
const parts={
 // Customer, supplier, reviewer and handover each run in a separate page.
 async flow(){
  const customer=app();customer.run("setBrief('equipment')");customer.get('height').value='2.75';customer.get('spec').oninput();customer.get('spec').onsubmit(submit)
  const request=last(customer,'Brief-').data,maker=app();maker.get('fix').onclick();await maker.get('bind').onclick();maker.get('saveModel').onclick()
  const obj=last(maker,'Demo-').data,s=app()
  s.get('requestFile').files=file(request);s.get('obj').files=file(obj,'Unit.obj');s.get('unit').value='1';s.get('up').value='Z'
  await s.get('obj').onchange();await s.get('bind').onclick()
  const id=s.get('mid').value;assert.match(id,/^pb2-[0-9a-f]{64}$/)
  // No proof before the opening file is downloaded or skipped.
  assert.equal(s.get('prove').disabled,true);await s.get('prove').onclick();assert.equal(s.run('proof'),null)
  s.get('saveOpening').onclick();const secret=last(s,'PRIVATE-opening-'+id.slice(0,12)).data
  await s.get('prove').onclick();assert.equal(s.get('ready').hidden,false,s.get('info').textContent);s.get('save').onclick()
  const proof=last(s,'Proof-').data,salt=JSON.parse(secret).salt
  // The proof holds neither the salt nor the exact vertex count.
  assert.deepEqual(Object.keys(JSON.parse(proof)),['format','circuit','request','proof'])
  assert(!proof.includes(salt)&&!Buffer.from(JSON.parse(proof).proof,'base64').toString('hex').includes(salt)&&!proof.includes(id.slice(4)))
  const r=app();r.get('original').files=file(request);r.get('proofFile').files=file(proof);r.get('expected').value=id
  await r.run('verify(false)');assert.match(r.get('message').textContent,/^Proof verified/)
  assert.match(r.words('receipt'),/Up to 256 · exact number stays private/);assert.equal(r.get('print').hidden,false)
  r.get('original').files=file(JSON.stringify({...JSON.parse(request),height:2760}))
  await r.run('verify(false)');assert.match(r.get('message').textContent,/different brief/);assert.equal(r.get('print').hidden,true)
  // Handover: match, then one vertex moved by 1 mm, a flipped face, an extra vertex and wrong units.
  const deliver=async(o,text=secret,agreed=id,unit='1')=>{const a=app();a.get('delivered').files=file(o,'Delivered.obj');a.get('openingFile').files=file(text);a.get('agreed').value=agreed;a.get('deliveredUnit').value=unit;a.get('deliveredUp').value='Z';await a.get('handoverForm').onsubmit(submit);return a.get('handoverMessage').textContent+' '+a.words('handoverReceipt')}
  const rows=obj.split('\n'),v=rows.findIndex(x=>x.startsWith('v ')),f=rows.findIndex(x=>x.startsWith('f ')),[,i,j,k]=rows[f].split(' ')
  assert.match(await deliver(obj),/The IDs match\..*✓ Match/)
  const moved=(at,axis)=>{const p=rows[at].split(' ').slice(1).map(Number);p[axis]-=.001;return rows.with(at,'v '+p.map(n=>n.toFixed(3)).join(' ')).join('\n')}
  for(const other of [moved(v,0),moved(v+23,1),moved(v+23,2),rows.with(f,`f ${i} ${k} ${j}`).join('\n'),rows.toSpliced(f,1).join('\n'),rows.toSpliced(v,0,'v 0 0 0').join('\n')])assert.match(await deliver(other),/do not match.*× Mismatch/)
  assert.match(await deliver(obj,secret,id,'.01'),/do not match/)
  assert.match(await deliver(obj,JSON.stringify({...JSON.parse(secret),salt:'0'.repeat(62)})),/do not match/)
  assert.match(await deliver(obj,secret,'pb2-'+'0'.repeat(64)),/belongs to a different model ID/)
  // The same model registered again has a new ID, and the hint in the file can't force a match.
  await maker.run("showDemo(true)");await maker.get('bind').onclick();maker.get('saveOpening').onclick();const again=last(maker,'PRIVATE-opening-').data
  assert.notEqual(JSON.parse(again).id,id);assert.match(await deliver(obj,JSON.stringify({...JSON.parse(again),id})),/do not match/)
 },
 // The worker refuses a model outside the limits even when the page's own check is skipped.
 async limits(){
  const at=[[2,1,0],[0,1,1],[0,-1,2],[1,1,3],[1,-1,4]] // axis, sign, index of the limit
  const edge=at.map(([k,s,i])=>[0,0,0].with(k,m(s*lim[i])))
  const exact=await made([...edge,[0,0,-1048.576]]);assert(await api.review(exact.proof,exact.id,brief))
  for(const [k,s,i] of at)for(const position of ['first','last']){
   const bad=[0,0,0].with(k,m(s*(lim[i]+1))),model=await api.register(position==='first'?[bad,...inside]:[...inside,bad],faces)
   await assert.rejects(api.issue(model,brief),/does not meet the limits/)
  }
  for(const V of [[...inside,[0,0,-1048.577]],[...inside,[1048.576,0,0]],[...inside,[NaN,0,0]],inside.slice(0,2)])await assert.rejects(api.register(V,faces))
  // A model or ID that no longer matches its salt is refused before proving.
  const model=await api.register(inside,faces),other=await api.register(inside,faces);assert.notEqual(model.id,other.id);assert.notEqual(model.salt,other.salt);assert.match(model.salt,/^[0-9a-f]{62}$/)
  for(const change of [{id:other.id},{salt:other.salt},{points:model.points.with(0,[1,0,0])},{faces:'0'.repeat(64)}])await assert.rejects(api.issue({...model,...change},brief),/does not match its ID/)
 },
 // 2,048 slots: a full model, the size boundary and a violation in the very last vertex.
 async large(){
  const V=Array.from({length:2048},(_,i)=>[m(i%1400-700),m(i%900-450),m(i)]),big=await made(V)
  assert.equal(big.proof.circuit,'box-2048');assert(await api.review(big.proof,big.id,brief))
  await assert.rejects(api.review({...big.proof,circuit:'box-256'},big.id,brief),/does not match/)
  const bad=await api.register(V.with(2047,[0,0,m(lim[0]+1)]),faces);await assert.rejects(api.issue(bad,brief),/does not meet the limits/)
  assert.equal((await api.register(V.slice(0,256),faces)).slots,256);assert.equal((await api.register(V.slice(0,257),faces)).slots,2048)
  await assert.rejects(api.register([...V,[0,0,0]],faces),/3 to 2,048/)
  const small=await made();await assert.rejects(api.review({...small.proof,circuit:'box-2048'},small.id,brief),/does not match/)
 },
 async tamper(){
  const {proof,id}=await made(),bad=(p,i=id,b=brief,why=/./)=>assert.rejects(api.review(p,i,b),why)
  assert(await api.review(proof,id,brief))
  // Every field of the brief is bound, and so is the ID.
  for(const k of ['width','depth','height','west','north','east','south'])await bad(proof,id,{...brief,[k]:brief[k]+10},/different brief/)
  await bad(proof,id,{...brief,ref:'Other'},/different brief/);await bad(proof,id,{...brief,request:'a'.repeat(32)},/different brief/)
  // Copying the digest of the changed brief into the proof file doesn't help.
  const other={...brief,height:brief.height+10},fake=(await made(inside,faces,other)).proof.request
  await bad({...proof,request:fake},id,other,/does not match/)
  await bad(proof,id.slice(0,-1)+(id.endsWith('0')?'1':'0'),brief,/does not match/);await bad(proof,(await api.register(inside,faces)).id,brief,/does not match/)
  // An ID is never reduced to fit the field.
  const same='pb2-'+(BigInt('0x'+id.slice(4))+R).toString(16);if(same.length===68)await bad(proof,same)
  const size=Buffer.from(proof.proof,'base64').length
  for(const at of [300,2000,Math.floor(size/2),size-1])await bad(flip(proof,at),id,brief,/does not match/)
  // The accumulator for nested proofs must stay empty, in each of its eight fields.
  for(let i=0;i<8;i++)await bad(flip(proof,32*i+31),id,brief,/Invalid proof data/)
  const data=Buffer.from(proof.proof,'base64'),text=d=>({...proof,proof:Buffer.from(d).toString('base64')})
  for(const p of [text(data.subarray(32)),text(Buffer.concat([data,Buffer.alloc(32)])),text(Buffer.alloc(size)),text(Buffer.alloc(size,255)),{...proof,proof:proof.proof.slice(0,-4)},{...proof,proof:proof.proof+'\n'},{...proof,proof:'-'+proof.proof.slice(1)},{...proof,proof:''},{...proof,proof:null},{...proof,proof:[proof.proof]}])await bad(p)
  for(const p of [null,[],'x',1,{},{...proof,extra:1},{...proof,verificationKey:'x'},{...proof,format:'ProofBIM/proof/v1'},{...proof,circuit:'box-16384'},{...proof,circuit:'constructor'},{...proof,circuit:256},{format:proof.format,circuit:proof.circuit,proof:proof.proof}])await bad(p)
  for(const i of ['',id.slice(4),id.toUpperCase(),id+'0',null,[id]])await bad(proof,i)
  assert(await api.review(proof,id,brief)) // Still accepted after every rejected attempt.
  api.stop('supplier');assert.equal(app.workers.size,0) // Every check used and closed its own worker.
 },
 // Files of the two protocols are never interchangeable.
 async formats(){
  const now=await made(),l=legacy(),old=l.run('Proof'),b=l.run("sample('equipment')"),V=inside,oldModel=await old.commit(V,faces),oldProof=plain(await old.issue(oldModel,b)),oldOpening=plain(old.opening(oldModel)),opening=plain(api.opening(now.model))
  assert(await old.review(oldProof,oldModel.id,b));assert((await old.handover(V,faces,oldOpening,oldModel.id)).match)
  await assert.rejects(api.review(oldProof,now.id,brief),/legacy verifier/);await assert.rejects(api.review(now.proof,oldModel.id,brief),/legacy verifier/);await assert.rejects(api.review(oldProof,oldModel.id,brief),/legacy verifier/)
  await assert.rejects(api.review({...oldProof,format:now.proof.format},now.id,brief),/not a ProofBIM 0.7 proof/);await assert.rejects(api.review(oldProof,'pb2-'+oldModel.id,brief))
  await assert.rejects(old.review(now.proof,now.id,b));await assert.rejects(old.review(now.proof,now.id.slice(4),b));await assert.rejects(old.review({...now.proof,format:oldProof.format},now.id.slice(4),b))
  await assert.rejects(api.handover(V,faces,oldOpening,now.id),/legacy verifier/);await assert.rejects(api.handover(V,faces,opening,oldModel.id),/legacy verifier/)
  await assert.rejects(old.handover(V,faces,opening,oldModel.id),/Invalid opening file/);await assert.rejects(old.handover(V,faces,oldOpening,now.id),/Invalid model ID/)
  for(const name of ['Example-proof.json','Parcel-proof.json'])await assert.rejects(api.review(JSON.parse(fs.readFileSync(name)),now.id,brief))
  // The new opening file is validated strictly.
  assert.deepEqual(Object.keys(opening),['format','id','circuit','vertices','salt']);assert((await api.handover(V,faces,opening,now.id)).match)
  const s=opening.salt
  for(const change of [{format:'ProofBIM/opening'},{format:'ProofBIM/opening/v3'},{extra:1},{id:null},{id:now.id.slice(4)},{circuit:'box-1024'},{circuit:'toString'},{circuit:null},{vertices:2},{vertices:257},{vertices:'3'},{vertices:3.5},{salt:''},{salt:s.slice(1)},{salt:s+'00'},{salt:s.toUpperCase()+'G'},{salt:s.replace(/.$/,'g')},{salt:1},{salt:[s]}])await assert.rejects(api.handover(V,faces,{...opening,...change},now.id),/Invalid opening file/,JSON.stringify(change))
  for(const key of Object.keys(opening)){const o={...opening};delete o[key];await assert.rejects(api.handover(V,faces,o,now.id),/Invalid opening file/)}
  for(const o of [null,[],'x',3,now.proof,brief])await assert.rejects(api.handover(V,faces,o,now.id),/Invalid opening file/)
  assert.equal((await api.handover(V,faces,{...opening,circuit:'box-2048'},now.id)).match,false) // The slot count is part of the ID.
 },
 // Damaged site files are refused, and a job can be cancelled.
 async files(){
  const {proof,id}=await made(),damaged=name=>{const d=fs.readFileSync('fast/'+name);d[d.length>>1]^=1;return d}
  for(const name of ['barretenberg.wasm.gz']){app.swap={[name]:damaged(name)};await assert.rejects(api.review(proof,id,brief),e=>e.unavailable&&/recorded checksum/.test(e.message))
   // A damaged site file must not look like an invalid proof.
   const r=app();r.get('original').files=file(JSON.stringify(brief));r.get('proofFile').files=file(JSON.stringify(proof));r.get('expected').value=id
   await r.run('verify(false)');assert.match(r.get('message').textContent,/^No result. The proof was not checked/);assert.equal(r.get('print').hidden,true)}
  for(const name of ['box-256.bin','setup-16384.dat','acvm.wasm.gz','noirc_abi.wasm.gz']){
   app.swap={[name]:damaged(name)};const model=await api.register(inside,faces)
   await assert.rejects(api.issue(model,brief),new RegExp(name.replaceAll('.','\\.')+' does not match its recorded checksum'))
  }
  app.swap=undefined;assert(await api.review(proof,id,brief))
  const model=await api.register(inside,faces),job=api.issue(model,brief,stage=>{if(stage==='Proving')setImmediate(()=>api.stop('supplier'))})
  await assert.rejects(job,/Cancelled/);assert.equal(app.workers.size,0)
  assert(await api.review(plain(await api.issue(model,brief)),model.id,brief)) // A cancelled job can be repeated.
  const {files}=JSON.parse(fs.readFileSync('fast/manifest.json')),{createHash}=require('node:crypto')
  assert.deepEqual(fs.readdirSync('fast').filter(x=>x!=='manifest.json').sort(),Object.keys(files).sort())
  for(const [name,x] of Object.entries(files)){const d=fs.readFileSync('fast/'+name);assert.equal(d.length,x.bytes);assert.equal(createHash('sha256').update(d).digest('hex'),x.sha256)}
  assert(fs.readFileSync('review.html','utf8').includes('fast/worker.js?v='+files['worker.js'].sha256.slice(0,12)))
 }
}
;(async()=>{
 const part=process.argv[2]
 process.exitCode=1 // Stays set if a run ends before the last check.
 assert(part===undefined||Object.hasOwn(parts,part))
 for(const name of part?[part]:Object.keys(parts)){await parts[name]();console.log('Fast',name,'passed')}
 process.exitCode=0
 for(const w of app.workers)w.terminate() // The page keeps one for the next step.
})()
