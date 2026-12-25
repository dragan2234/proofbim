const fs=require('node:fs'),assert=require('node:assert/strict'),{legacy:app,file}=require('./test-app.cjs')
const submit={preventDefault(){}},N=0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n
const hex=n=>n.toString(16).padStart(64,'0'),last=(a,name)=>a.saved.filter(x=>x.name.startsWith(name)).at(-1)
async function deliver({obj,opening,id,unit='1',up='Z'}){
 const a=app()
 a.get('delivered').files=file(obj,'Delivered.obj');a.get('openingFile').files=file(opening,'Opening.json')
 a.get('agreed').value=id;a.get('deliveredUnit').value=unit;a.get('deliveredUp').value=up
 await a.get('handoverForm').onsubmit(submit)
 return {message:a.get('handoverMessage').textContent,record:a.words('handoverReceipt'),printable:a.get('handoverPrint').hidden===false}
}
const match=x=>{assert.equal(x.message,'The IDs match.');assert.match(x.record,/✓ Match/);assert(x.printable)}
const mismatch=x=>{assert.equal(x.message,'The IDs do not match.');assert.match(x.record,/× Mismatch/);assert.doesNotMatch(x.record,/✓/);assert(x.printable)}
const rejected=(x,why)=>{assert.match(x.message,why);assert.doesNotMatch(x.record,/Match|Mismatch/);assert(!x.printable)}
// A supplier session with the passing demo unit, its model ID and its downloaded files.
async function supplier(){
 const a=app();a.get('fix').onclick();await a.get('bind').onclick()
 a.get('saveModel').onclick();a.get('saveOpening').onclick()
 return {a,id:a.get('mid').value,obj:last(a,'Demo-').data,opening:last(a,'PRIVATE-opening-').data}
}
const parts={
 // Customer, supplier, reviewer and handover each run in a separate page.
 async flow(){
  const customer=app();customer.run("setBrief('equipment')")
  customer.get('height').value='2.75';customer.get('spec').oninput()
  customer.get('spec').onsubmit(submit)
  const brief=last(customer,'Brief-').data
  assert.equal(JSON.parse(brief).height,2750)
  const s=app(),obj=(await supplier()).obj
  s.get('requestFile').files=file(brief);s.get('obj').files=file(obj,'Unit.obj');s.get('unit').value='1';s.get('up').value='Z'
  await s.get('obj').onchange()
  assert.match(s.get('state').textContent,/All five limits met/)
  assert.equal(s.get('prove').disabled,true)
  await s.get('bind').onclick()
  const id=s.get('mid').value
  assert.match(id,/^[0-9a-f]{64}$/)
  // No proof before the opening file is downloaded or skipped.
  assert.equal(s.get('prove').disabled,true)
  await s.get('prove').onclick();assert.equal(s.run('proof'),null)
  s.get('skip').checked=true;s.get('skip').onchange();assert.equal(s.get('prove').disabled,false)
  s.get('skip').checked=false;s.get('skip').onchange();assert.equal(s.get('prove').disabled,true)
  s.get('saveOpening').onclick();assert.equal(s.get('prove').disabled,false)
  const secret=last(s,'PRIVATE-opening-'+id.slice(0,12)).data
  await s.get('prove').onclick();assert.equal(s.get('ready').hidden,false)
  s.get('save').onclick()
  const proof=last(s,'Proof-').data
  // The proof never contains the private values.
  for(const value of [JSON.parse(secret).salt,...JSON.parse(secret).r])assert(!proof.includes(value))
  const reviewer=app()
  reviewer.get('original').files=file(brief);reviewer.get('proofFile').files=file(proof);reviewer.get('expected').value=id
  await reviewer.run('verify(false)')
  assert.match(reviewer.get('message').textContent,/^Proof verified/)
  const result=await deliver({obj,opening:secret,id})
  match(result)
  for(const text of [id,'Delivered.obj','Metres','rounding to millimetres','physical product'])assert(result.record.includes(text),text)
  // A new model requires a new download.
  s.get('second').onclick();await s.get('bind').onclick();assert.equal(s.get('prove').disabled,true)
 },
 async mismatch(){
  const {a,id,obj,opening}=await supplier(),rows=obj.split('\n'),at=rows.findIndex(x=>x.startsWith('v '))
  match(await deliver({obj,opening,id}))
  // One vertex moved by 1 mm fails on every axis, for the first and the last vertex.
  for(const row of [at,at+23])for(const k of [0,1,2])for(const d of [-.001,.001]){
   if(row===at&&d<0)continue
   const p=rows[row].split(' ').slice(1).map(Number);p[k]+=d
   mismatch(await deliver({obj:rows.with(row,'v '+p.map(n=>n.toFixed(3)).join(' ')).join('\n'),opening,id}))
  }
  // Less than half a millimetre rounds to the same coordinate. This limit is documented.
  match(await deliver({obj:rows.with(at,rows[at]+'4').join('\n'),opening,id}))
  const face=rows.findIndex(x=>x.startsWith('f ')),[,i,j,k]=rows[face].split(' ')
  mismatch(await deliver({obj:rows.with(face,`f ${i} ${k} ${j}`).join('\n'),opening,id}))
  mismatch(await deliver({obj:rows.toSpliced(face,1).join('\n'),opening,id}))
  mismatch(await deliver({obj:rows.toSpliced(face,0,rows[face]).join('\n'),opening,id}))
  const extra=await deliver({obj:rows.toSpliced(at,0,'v 0 0 0').join('\n'),opening,id})
  mismatch(extra);assert.match(extra.record,/opening file expects 24/)
  mismatch(await deliver({obj,opening,id,unit:'.001'}));mismatch(await deliver({obj,opening,id,unit:'.01'}));mismatch(await deliver({obj,opening,id,up:'Y'}))
  // The same coordinates written in millimetres match when the units are set correctly.
  match(await deliver({obj:rows.map(x=>x.startsWith('v ')?'v '+x.split(' ').slice(1).map(n=>Math.round(n*1000)).join(' '):x).join('\n'),opening,id,unit:'.001'}))
  // The same model registered twice has two IDs. Their opening files are not interchangeable.
  const second=await supplier()
  assert.equal(second.obj,obj);assert.notEqual(second.id,id)
  const wrong=await deliver({obj,opening:second.opening,id})
  mismatch(wrong);assert.match(wrong.record,/belongs to a different model ID/)
  // The ID inside the file is only a hint. Editing it can't turn a mismatch into a match.
  mismatch(await deliver({obj,opening:JSON.stringify({...JSON.parse(second.opening),id}),id}))
  mismatch(await deliver({obj,opening,id:'0'.repeat(64)}))
  const swapped=JSON.parse(opening);[swapped.r[0],swapped.r[1]]=[swapped.r[1],swapped.r[0]]
  mismatch(await deliver({obj,opening:JSON.stringify(swapped),id}))
  mismatch(await deliver({obj,opening:JSON.stringify({...JSON.parse(opening),salt:'0'.repeat(63)+'1'}),id}))
  await a.get('trialSame').onclick();assert.match(a.words('handoverReceipt'),/✓ Match.*Same-session test/)
  await a.get('trialMoved').onclick();assert.match(a.words('handoverReceipt'),/× Mismatch.*Same-session test/)
 },
 async format(){
  const {a,id,obj,opening}=await supplier(),o=JSON.parse(opening),invalid=/^No result\. Invalid opening file/
  assert.deepEqual(Object.keys(o),['format','version','scheme','id','vertices','salt','r'])
  assert.equal(o.r.length,72);assert.equal(new Set(o.r).size,72)
  for(const text of ['','{','null','[]','"text"','12',opening.slice(0,-1),opening+'}','{}',' '.repeat(65537)+opening])rejected(await deliver({obj,opening:text,id}),invalid)
  const r=(i,v)=>({r:o.r.with(i,v)})
  const changes=[{format:'ProofBIM/opening/v2'},{format:o.scheme},{version:2},{version:'1'},{scheme:'ProofBIM/z-mm/v1'},{extra:1},{id:id.toUpperCase()+'0'},{id:null},
   {vertices:23},{vertices:25},{vertices:'24'},{vertices:24.5},{vertices:2,r:o.r.slice(0,6)},{vertices:257,r:Array(771).fill(o.r[0])},
   {r:o.r.slice(1)},{r:[...o.r,o.r[0]]},{r:'x'},{r:null},r(0,hex(0n)),r(71,hex(N)),r(5,'f'.repeat(64)),r(5,o.r[5].slice(1)),r(5,'0x'+o.r[5].slice(2)),r(5,o.r[5].replace(/.$/,'G')),r(5,1),r(5,null),r(5,[o.r[5]]),
   {salt:hex(0n)},{salt:hex(N)},{salt:''},{salt:7}]
  for(const change of changes)rejected(await deliver({obj,opening:JSON.stringify({...o,...change}),id}),invalid)
  for(const key of Object.keys(o)){const copy={...o};delete copy[key];rejected(await deliver({obj,opening:JSON.stringify(copy),id}),invalid)}
  // The 0.4 private file, a proof and a brief are not opening files.
  rejected(await deliver({obj,opening:JSON.stringify({format:o.scheme,id,salt:o.salt,r:o.r}),id}),invalid)
  rejected(await deliver({obj,opening:fs.readFileSync('Parcel-proof.json','utf8').slice(0,60000),id}),invalid)
  rejected(await deliver({obj,opening:a.run('JSON.stringify(b)'),id}),invalid)
  for(const wrong of ['',id.slice(1),id+'0','g'.repeat(64)])rejected(await deliver({obj,opening,id:wrong}),/Invalid model ID/)
  rejected(await deliver({obj:'v 1 2',opening,id}),/OBJ at line 1/)
  rejected(await deliver({obj:obj.split('\n').filter(x=>x[0]!=='f').join('\n'),opening,id}),/No faces/)
  // The largest and smallest valid scalars are accepted as input and simply don't match.
  for(const edge of [hex(1n),hex(N-1n)])mismatch(await deliver({obj,opening:JSON.stringify({...o,...r(3,edge)}),id}))
 }
}
;(async()=>{
 // Pass flow, mismatch or format to run one independent part. Without it all parts run.
 const part=process.argv[2]
 process.exitCode=1 // Stays set if a run ends before the last check.
 assert(part===undefined||Object.hasOwn(parts,part))
 for(const name of part?[part]:Object.keys(parts)){await parts[name]();console.log('Handover',name,'passed')}
 process.exitCode=0
})()
