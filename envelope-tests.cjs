// Tests the envelope protocol through the built page and the built fast/worker.js.
const assert=require('node:assert/strict'),app=require('./test-app.cjs'),{file}=app
const open=()=>app('','envelope.html'),page=open(),api=page.run('Envelope'),plain=x=>JSON.parse(JSON.stringify(x))
const submit={preventDefault(){}},last=(a,name)=>a.saved.filter(x=>x.name.startsWith(name)).at(-1)
const R=21888242871839275222246405745257275088548364400416034343698204186575808495617n
const sample=plain(page.run('sample()')),space=sample.boxes,m=p=>p.map(v=>v/1000)
const flip=(p,at,bit=1)=>{const d=Buffer.from(p.proof,'base64');d[at]^=bit;return {...p,proof:d.toString('base64')}}
// A cabinet and a hood that share the ring at 2.1 m, and a separate pipe box. The ring lies in
// boxes 1 and 2, and the underside of the pipe box in boxes 1 and 3, so both rings are copied.
const ring=(x,y,X,Y,z)=>[[x,y,z],[X,y,z],[X,Y,z],[x,Y,z]],band=(a,b)=>[0,1,2,3].flatMap(i=>{const j=(i+1)%4;return [[a+i,a+j,b+j],[a+i,b+j,b+i]]})
const unitV=[...ring(-1400,-400,400,650,0),...ring(-1400,-250,400,650,2100),...ring(-1300,-200,300,600,2400),...ring(500,-100,1150,500,2100),...ring(500,-100,1150,500,2700)]
const unitF=[[0,2,1],[0,3,2],...band(0,4),...band(4,8),[8,9,10],[8,10,11],[12,14,13],[12,15,14],...band(12,16),[16,17,18],[16,18,19]]
const obj=(V,F)=>[...V.map(p=>'v '+m(p).map(n=>n.toFixed(3)).join(' ')),...F.map(t=>'f '+t.map(i=>i+1).join(' '))].join('\n')+'\n'
const split=(V=unitV,F=unitF,boxes=space)=>api.split(V.map(m),F,boxes)
const middle=i=>space[i].min.map((v,k)=>(v+space[i].max[k])/2)
async function made(part=split().part,e=sample){const model=await api.register(part);return {model,id:model.id,proof:plain((await api.issue(model,e)).file)}}
const parts={
 // Supplier and customer run in separate pages and exchange only files and the ID.
 async flow(){
  const s=open();assert.equal(s.get('boxError').textContent,'');s.get('box2max2').value='2760';s.get('editor').oninput()
  s.get('saveEnvelope').onclick();s.get('saveBoxes').onclick();const envelope=last(s,'Envelope-').name.endsWith('.obj')&&s.saved.find(x=>x.name.endsWith('.json')).data
  assert.equal(JSON.parse(envelope).boxes[2].max[2],2760)
  assert.equal(s.get('bind').disabled,true) // No model yet.
  s.get('unit').value='1';s.get('up').value='Z';s.get('obj').files=file(obj(unitV,unitF),'Unit.obj');await s.get('obj').onchange()
  assert.equal(s.get('state').textContent,'Fits the envelope');assert.match(s.words('metrics'),/Part in box 1 12 vertices Part in box 2 8 vertices Part in box 3 8 vertices Copies of shared vertices 8 /)
  await s.get('bind').onclick();const id=s.get('mid').value;assert.match(id,/^pb3-[0-9a-f]{64}$/)
  await s.get('prove').onclick();assert.equal(s.get('ready').hidden,false,s.get('info').textContent);s.get('save').onclick();const proof=last(s,'Proof-').data
  // The proof file names only the public envelope. It holds no salt, ID, coordinates or counts.
  assert.deepEqual(Object.keys(JSON.parse(proof)),['format','circuit','envelope','proof']);const salt=s.run('model.salt');assert.match(salt,/^[0-9a-f]{62}$/)
  const bytes=Buffer.from(JSON.parse(proof).proof,'base64').toString('hex');for(const secret of [salt,id.slice(4),s.run('model.faces')])assert(!proof.includes(secret)&&!bytes.includes(secret))
  const c=open(),check=async(e=envelope,i=id,p=proof)=>{c.get('original').files=file(e);await c.get('original').onchange();c.get('proofFile').files=file(p);c.get('expected').value=i;await c.get('reviewForm').onsubmit(submit);return c.get('message').textContent}
  assert.match(await check(),/^Proof verified/);assert.match(c.words('receipt'),/✓ Proof verified .*Up to 256 · exact number stays private/);assert.equal(c.get('print').hidden,false)
  assert.equal(c.run('V.length+F.length'),0) // The customer's page never had a model.
  for(const bad of [[JSON.stringify(sample)],[envelope,id.slice(0,-1)+(id.endsWith('0')?'1':'0')],[envelope,id,JSON.stringify(flip(JSON.parse(proof),9000))]]){assert.match(await check(...bad),/^Verification failed/);assert.match(c.words('receipt'),/× Proof not verified/);assert.equal(c.get('print').hidden,true)}
  for(const junk of ['','{','null','[]','{}'])for(const at of [0,2]){const x=[envelope,id,proof];x[at]=junk;assert.match(await check(...x),/failed/)}
  // Every change of the envelope or model removes the ID and proof.
  s.get('box0max0').value='1251';s.get('editor').oninput();assert.equal(s.run('model||proof'),null);assert.equal(s.get('mid').value,'');assert.equal(s.get('ready').hidden,true);assert.equal(s.get('bind').disabled,false)
  s.get('box0max0').value='300';s.get('editor').oninput();assert.equal(s.get('state').textContent,'Does not fit');assert.equal(s.get('bind').disabled,true);await s.get('bind').onclick();assert.equal(s.run('model'),null)
  s.get('box0max0').value='';s.get('editor').oninput();assert.match(s.get('boxError').textContent,/Box 1 needs whole millimetres/);assert.equal(s.get('saveEnvelope').disabled&&s.get('saveBoxes').disabled,true)
 },
 // Adding, removing and loading boxes in the form, and the envelope file itself.
 async envelope(){
  const s=open(),now=()=>plain(s.run('env'))
  const ids=[1,2].map(()=>{s.get('newRequest').onclick();return now().request});assert(ids.every(x=>/^[0-9a-f]{32}$/.test(x))&&ids[0]!==ids[1])
  for(let i=4;i<=6;i++){s.get('addBox').onclick();assert.equal(now().boxes.length,i)}
  assert.equal(s.get('addBox').disabled,true);s.get('addBox').onclick();assert.equal(now().boxes.length,6)
  s.get('drop0').onclick();assert.deepEqual(now().boxes.slice(0,2),space.slice(1));for(let i=0;i<9;i++)s.get('drop0').onclick();assert.equal(now().boxes.length,1)
  s.get('openEnvelope').files=file(JSON.stringify(sample));await s.get('openEnvelope').onchange();assert.deepEqual(now(),sample)
  s.get('openEnvelope').files=file('{"format":1}');await s.get('openEnvelope').onchange();assert.match(s.get('openNote').textContent,/^Not loaded/);assert.deepEqual(now(),sample)
  // The OBJ holds the same boxes and reads back to the same millimetres.
  const [V,F]=s.run('parseOBJ')(api.obj(sample),1,'Z');assert.equal(V.length,24);assert.equal(F.length,36)
  space.forEach((b,i)=>{const own=V.slice(8*i,8*i+8);for(const k of [0,1,2]){assert.equal(Math.round(1000*Math.min(...own.map(p=>p[k]))),b.min[k]);assert.equal(Math.round(1000*Math.max(...own.map(p=>p[k]))),b.max[k])}
   // Outward faces: the signed volume equals the box volume.
   const volume=F.slice(12*i,12*i+12).reduce((t,[a,c,d])=>{const [p,q,r]=[V[a],V[c],V[d]];return t+(p[0]*(q[1]*r[2]-q[2]*r[1])-p[1]*(q[0]*r[2]-q[2]*r[0])+p[2]*(q[0]*r[1]-q[1]*r[0]))/6},0)
   assert(Math.abs(volume-b.max.reduce((t,v,k)=>t*(v-b.min[k])/1000,1))<1e-9)})
  const edge={...sample,boxes:[{min:[-100000,0,0],max:[-80000,20000,1]}]};assert.deepEqual(plain(api.read(edge)),edge)
  const box=space[0],bad=[null,[],{},{...sample,extra:1},{...sample,format:'ProofBIM/envelope/v2'},{...sample,unit:'m'},{...sample,ref:''},{...sample,ref:'<b>'},{...sample,ref:'a'.repeat(81)},{...sample,request:'A'.repeat(32)},{...sample,request:'0'.repeat(31)},
   ...['format','unit','ref','request','boxes'].map(k=>{const x={...sample};delete x[k];return x}),
   ...[[],{},null,'x',Array(7).fill(box),[null],[{min:box.min}],[{...box,name:'x'}],[{min:box.max,max:box.min}],[{min:box.min,max:box.max.with(0,box.min[0])}],[{min:[0,0,0],max:[20001,1,1]}],[{min:[0,0,0],max:[1,1,20001]}],[{min:[0.5,0,0],max:[9,9,9]}],[{min:['0',0,0],max:[9,9,9]}],[{min:[NaN,0,0],max:[9,9,9]}],[{min:[0,0],max:[9,9,9]}],[{min:[0,0,0,0],max:[9,9,9]}],[{min:[-100001,0,0],max:[-99000,9,9]}],[{min:[99999,0,0],max:[100001,9,9]}]].map(boxes=>({...sample,boxes}))]
  for(const x of bad)assert.throws(()=>api.read(x),undefined,JSON.stringify(x))
 },
 async split(){
  const r=split();assert(r.ok);assert.equal(r.copies,8);assert.deepEqual(plain(r.counts),[12,8,8]);assert.equal(r.loose,0);assert(api.whole(r.part))
  // Every triangle keeps its corners and order. Every vertex lies in the box of its part.
  assert.deepEqual(plain(r.part.faces.map(t=>t.map(j=>r.part.points[j]))),unitF.map(t=>t.map(j=>unitV[j])));assert(r.part.points.every((p,i)=>api.within(p,space[r.part.parts[i]])))
  assert.deepEqual(plain(r.part.parts),[...r.part.parts].sort())
  const flat=[0,0,0].map((_,i)=>i),one=(b,p)=>split([middle(b),middle(b),p],[flat])
  // Exactly on each of the six sides is accepted and 1 mm outside is not. These sides touch no other box.
  for(const [b,k,side,step] of [[0,0,'min',-1],[0,0,'max',1],[0,1,'min',-1],[0,1,'max',1],[0,2,'min',-1],[1,2,'max',1],[2,0,'max',1],[2,2,'max',1]]){
   const p=middle(b).with(k,space[b][side][k]);assert(one(b,p).ok);const out=one(b,p.with(k,p[k]+step))
   assert.equal(out.ok,false);assert.equal(out.furthest,1);assert.deepEqual(plain([out.outside,out.rejected,out.crossing]),[[2],[0],0]);assert.equal(out.part,undefined)
  }
  // Rounding is reported and never pulls a vertex further than half a millimetre.
  assert.equal(split([middle(0),middle(0),[1250.4,0,1000]],[flat]).ok,true);assert(Math.abs(split([middle(0),middle(0),[1250.4,0,1000]],[flat]).rounding-.4)<1e-6);assert.equal(split([middle(0),middle(0),[1250.6,0,1000]],[flat]).ok,false)
  // Each corner is in some box, but no box holds all three. Overlapping boxes solve it.
  const V=[[0,0,1000],[100,0,1000],[0,0,2400]],crossing=split(V,[flat]);assert.deepEqual(plain([crossing.ok,crossing.outside,crossing.rejected,crossing.crossing]),[false,[],[0],1])
  assert(split(V,[flat],[...space,{min:[-500,-400,900],max:[500,400,2450]}]).ok)
  // Loose vertices are checked and kept.
  assert.equal(split([...unitV,[9999,0,0]]).ok,false);const loose=split([...unitV,[0,0,2425]]);assert.equal(loose.loose,1);assert.equal(loose.part.points.length,29);assert.deepEqual(plain(loose.counts),[12,9,8])
  // The page explains and marks a rejected triangle.
  const s=open();s.get('unit').value='.001';s.get('up').value='Z';s.get('obj').files=file('v 0 0 1000\nv 100 0 1000\nv 0 0 2400\nv 9000 0 0\nf 1 2 3\nf 1 2 4\n');await s.get('obj').onchange()
  assert.equal(s.get('state').textContent,'Does not fit');assert.match(s.get('advice').textContent,/^1 vertex is outside every box, by up to 7,750 mm\..*1 triangle crosses between boxes.*Overlap the boxes there, or split the mesh\. Nothing was moved or cut\.$/);assert.equal(s.get('bind').disabled,true)
  s.get('obj').files=file('v 0 0 x\nf 1 1 1\n');await s.get('obj').onchange();assert.match(s.get('loadError').textContent,/line 1/);assert.equal(s.get('state').textContent,'Awaiting input')
 },
 // The worker refuses a model outside its boxes even when the page's own check is skipped.
 async limits(){
  const part=split().part,end=part.points.length-1,mid=part.points.map((_,i)=>middle(part.parts[i]).map(Math.round))
  for(const k of [0,1,2])for(const side of ['min','max'])for(const at of [0,end]){
   const b=part.parts[at],edge=mid[at].with(k,space[b][side][k]),model=await api.register({...part,points:part.points.with(at,edge.with(k,edge[k]+(side==='min'?-1:1)))})
   await assert.rejects(api.issue(model,sample),/does not meet the limits/)
  }
  // Parts swapped between boxes, a triangle over two parts and unknown parts.
  const swap=(a,b)=>part.parts.map(x=>x===a?b:x===b?a:x)
  for(const [a,b] of [[0,1],[1,2],[0,2]])await assert.rejects(api.issue(await api.register({...part,parts:swap(a,b)}),sample),/does not meet the limits/)
  await assert.rejects(api.register({...part,faces:[...part.faces,[0,1,part.parts.indexOf(1)]]}),/more than one part/);await assert.rejects(api.register({...part,faces:[[0,1,99]]}),/more than one part/)
  for(const parts of [part.parts.with(end,6),part.parts.with(end,-1),part.parts.with(end,.5),part.parts.slice(1)])await assert.rejects(api.register({...part,parts,faces:[]}),/box index|number of vertices/)
  await assert.rejects(api.issue(await api.register({...part,parts:part.parts.with(end,5),faces:[]}),sample),/does not meet the limits/)
  // A model or ID that no longer matches its salt is refused before proving.
  const model=await api.register(part),other=await api.register(part);assert.notEqual(model.id,other.id);assert.notEqual(model.salt,other.salt)
  for(const change of [{id:other.id},{salt:other.salt},{points:model.points.with(0,mid[0])},{faces:'0'.repeat(64)},{parts:model.parts.with(8,1)}])await assert.rejects(api.issue({...model,...change},sample),/does not match its ID/)
 },
 async large(){
  // 1,024 vertices that all lie where boxes 1 and 2 overlap, used from both sides.
  const V=Array.from({length:1024},(_,i)=>[-1400+i,(i*7)%600,2050+i%101]),top=[-1000,0,2400],bottom=[-1000,0,1000],F=Array.from({length:1020},(_,i)=>[i,i+1,i%2?1022:1023]).filter(t=>new Set(t).size===3)
  const full=split([...V.slice(0,1022),top,bottom],F);assert(full.ok,JSON.stringify([full.outside.length,full.rejected.length]));assert(full.copies>900)
  const n=full.part.points.length;assert(n>256&&n<=2048);const pad=(p,count)=>({...p,points:[...p.points,...Array(count-p.points.length).fill(middle(2).map(Math.round))],parts:[...p.parts,...Array(count-p.parts.length).fill(2)]})
  const big=await made(pad(full.part,2048));assert.equal(big.proof.circuit,'envelope-2048');assert.equal((await api.review(big.proof,big.id,sample)).most,2048)
  await assert.rejects(api.review({...big.proof,circuit:'envelope-256'},big.id,sample),/does not match/)
  const bad=pad(full.part,2048);bad.points=bad.points.with(2047,middle(2).map(Math.round).with(0,1201));await assert.rejects(api.issue(await api.register(bad),sample),/does not meet the limits/)
  await assert.rejects(api.register(pad(full.part,2049)),/3 to 2,048/)
  const small=split().part;assert.equal((await api.register(pad(small,256))).slots,256);assert.equal((await api.register(pad(small,257))).slots,2048)
 },
 async tamper(){
  const {proof,id}=await made(),bad=(p,i=id,e=sample,why=/./)=>assert.rejects(api.review(p,i,e),why),digest=async e=>(await made(undefined,e)).proof.envelope
  assert.equal((await api.review(proof,id,sample)).most,256)
  // Every other statement fails, both as sent and with the digest in the proof file corrected to match.
  const changed=[...space.flatMap((b,i)=>[0,1,2].flatMap(k=>[{min:b.min.with(k,b.min[k]-1),max:b.max},{min:b.min,max:b.max.with(k,b.max[k]+1)}]).map(x=>({...sample,boxes:space.with(i,x)}))),
   {...sample,boxes:[space[1],space[0],space[2]]},{...sample,boxes:[...space,space[0]]},{...sample,request:'0'+sample.request.slice(1)},{...sample,ref:sample.ref+'x'}]
  const roomy=changed.filter((_,i)=>i%7===0||i>17)
  for(const e of changed)await bad(proof,id,e,/different envelope or request/)
  for(const e of roomy.filter(e=>e.boxes[0]!==space[1]))await bad({...proof,envelope:await digest(e)},id,e,/does not match/)
  await bad(proof,(await made()).id,sample,/does not match/)
  // The ID of a model with swapped, moved or fewer parts, and altered proof bytes and fields.
  for(const at of [256,300,9000,14655])for(const bit of [1,128])await bad(flip(proof,at,bit),id,sample,/does not match|Invalid proof/)
  for(const p of [null,[],'x',{},{...proof,extra:1},{...proof,circuit:'box-256'},{...proof,circuit:'toString'},{...proof,proof:''},{...proof,proof:proof.proof.slice(4)},{...proof,proof:proof.proof+'AAAA'},{...proof,proof:proof.proof.replace(/^A/,'B')},{...proof,proof:'A'.repeat(proof.proof.length)}])await bad(p)
  const fields=Buffer.from(proof.proof,'base64'),over=Buffer.from(fields);Buffer.from(R.toString(16),'hex').copy(over,40*32);await bad({...proof,proof:over.toString('base64')},id,sample,/Invalid proof/)
  for(const i of ['',id.slice(4),'pb2-'+id.slice(4),'pb3-'+id.slice(4).toUpperCase(),id+'0','pb3-'+R.toString(16).padStart(64,'0'),null,7])if(i!==id)await bad(proof,i)
  // A real proof for a larger envelope, relabelled as a proof for the agreed one.
  for(const [k,side,step] of [[0,'max',1],[2,'max',1],[1,'min',-1]]){
   const loose={...sample,boxes:space.with(2,{...space[2],[side]:space[2][side].with(k,space[2][side][k]+step)})},p=split().part,at=p.points.length-1
   const forged=await made({...p,points:p.points.with(at,middle(2).map(Math.round).with(k,loose.boxes[2][side][k]))},loose);await api.review(forged.proof,forged.id,loose);await bad({...forged.proof,envelope:proof.envelope},forged.id,sample,/does not match/)
  }
 },
 // Files from one kind of check are never accepted by another.
 async formats(){
  const old=app(),box=old.run('Proof'),brief=old.run("sample('equipment')"),model=await box.register([[0,0,0],[.5,.5,1],[-.5,-.5,2]],[[0,1,2]]),before=plain(await box.issue(model,brief)),{proof,id}=await made()
  assert(await box.review(before,model.id,brief));await assert.rejects(api.review(before,model.id,sample),/earlier ProofBIM check/);await assert.rejects(api.review(before,id,sample),/earlier ProofBIM check/);await assert.rejects(api.review(proof,'a'.repeat(64),sample),/earlier ProofBIM check/)
  await assert.rejects(box.review(proof,id,brief));await assert.rejects(box.review(proof,model.id,brief));await assert.rejects(box.review(before,id,brief))
  // The same with the labels rewritten, so only the cryptographic check is left.
  const digits=x=>x.slice(4);for(const i of [id,'pb3-'+digits(model.id)])await assert.rejects(api.review({...proof,proof:before.proof},i,sample),/does not match/)
  for(const i of [model.id,'pb2-'+digits(id)])await assert.rejects(box.review({...before,proof:proof.proof},i,brief),/does not match/)
  const legacy=app.legacy().run('Proof');await assert.rejects(legacy.review(proof,digits(id),brief))
  for(const format of ['ProofBIM/review/v1','ProofBIM/box-40000x30000-mm/v2','ProofBIM/z-mm/v1'])await assert.rejects(api.review({format},id,sample),/earlier ProofBIM check/)
 }
}
const part=process.argv[2];assert(parts[part],'Choose a part: '+Object.keys(parts));process.exitCode=1 // Stays set if the run ends early.
module.exports=parts
parts[part]().then(async()=>{for(const w of app.workers)await w.terminate();console.log('Envelope '+part+' passed');process.exitCode=0})
