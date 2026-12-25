// ProofBIM 0.8 envelope protocol, page side. The envelope is public and the model is private.
// All lengths are whole millimetres. The worker in fast/ does the calculation.
const Envelope=(()=>{
JOBS_JS
 const kind='ProofBIM/envelope/v1',proofKind='ProofBIM/envelope-proof/v1',openingKind='ProofBIM/envelope-opening/v1',circuits={'envelope-256':256,'envelope-2048':2048}
 const max=2048,maxBoxes=6,maxSide=20000,reach=100000
 const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k))
 const point=p=>Array.isArray(p)&&p.length===3&&p.every(v=>Number.isInteger(v)&&Math.abs(v)<=reach)
 function boxes(list){
  check(Array.isArray(list)&&list.length>=1&&list.length<=maxBoxes,'An envelope needs 1 to 6 boxes')
  return list.map((b,i)=>{
   const name='Box '+(i+1)
   check(exact(b,['min','max'])&&point(b.min)&&point(b.max),name+' needs whole millimetres within 100 m of the origin')
   for(const k of [0,1,2]){
    check(b.max[k]>b.min[k],name+': the '+'XYZ'[k]+' maximum must be greater than the minimum')
    check(b.max[k]-b.min[k]<=maxSide,name+' is longer than 20 m along '+'XYZ'[k])
   }
   return {min:[...b.min],max:[...b.max]}
  })
 }
 // The proof is bound to a digest of exactly these fields, in this order.
 function read(e){
  check(e?.format===kind,'This is not a ProofBIM envelope')
  check(exact(e,['format','unit','ref','request','boxes'])&&e.unit==='mm','The envelope has unexpected or missing fields')
  check(typeof e.ref==='string'&&/^[a-zA-Z0-9][ a-zA-Z0-9_./-]{0,79}$/.test(e.ref),'Invalid project reference. Use letters A–Z, numbers, spaces, /, dot, dash or underscore')
  check(typeof e.request==='string'&&/^[0-9a-f]{32}$/.test(e.request),'Invalid request ID. It has 32 hexadecimal characters')
  return {format:kind,unit:'mm',ref:e.ref,request:e.request,boxes:boxes(e.boxes)}
 }
 const within=(p,b)=>p.every((v,k)=>v>=b.min[k]&&v<=b.max[k])
 // How far a point lies outside the nearest box, along the worst axis.
 const beyond=(p,list)=>Math.min(...list.map(b=>Math.max(...p.map((v,k)=>Math.max(b.min[k]-v,v-b.max[k],0)))))
 // Gives every triangle to the first box that contains all three corners, then gives every box its
 // own copy of the vertices it uses. Points only move by rounding to millimetres, never to fit.
 function split(V,F,list){
  const space=boxes(list),raw=V.map(p=>p.map(x=>x*1000)),points=raw.map(p=>p.map(x=>Math.round(x)+0))
  const holds=points.map(p=>space.reduce((m,b,i)=>m|(within(p,b)?1<<i:0),0)),first=m=>31-Math.clz32(m&-m)
  const used=new Uint8Array(V.length),home=F.map(t=>{for(const i of t)used[i]=1;return holds[t[0]]&holds[t[1]]&holds[t[2]]})
  const rejected=[];home.forEach((m,i)=>{if(!m)rejected.push(i)})
  const outside=[];holds.forEach((m,i)=>{if(!m)outside.push(i)})
  const result={points,outside,rejected,crossing:rejected.filter(i=>F[i].every(j=>holds[j])).length,
   furthest:outside.reduce((d,i)=>Math.max(d,beyond(points[i],space)),0),
   rounding:raw.reduce((d,p,i)=>p.reduce((e,x,k)=>Math.max(e,Math.abs(x-points[i][k])),d),0)}
  if(rejected.length||outside.length)return {...result,ok:false}
  // Parts follow the box order. Inside a part, vertices keep their order from the file.
  const uses=space.map(()=>new Set())
  F.forEach((t,i)=>{for(const j of t)uses[first(home[i])].add(j)})
  used.forEach((u,j)=>{if(!u)uses[first(holds[j])].add(j)}) // Loose vertices count too.
  const part={points:[],parts:[],faces:[]},place=uses.map((set,b)=>{
   const at=new Map
   for(const j of [...set].sort((x,y)=>x-y)){at.set(j,part.points.length);part.points.push(points[j]);part.parts.push(b)}
   return at
  })
  part.faces=F.map((t,i)=>t.map(j=>place[first(home[i])].get(j)))
  return {...result,ok:true,part,copies:part.points.length-V.length,loose:used.reduce((n,u)=>n+!u,0),counts:uses.map(s=>s.size)}
 }
 const whole=({points,parts,faces})=>faces.every(t=>t.length===3&&t.every(j=>Number.isInteger(j)&&j>=0&&j<points.length)&&parts[t[0]]===parts[t[1]]&&parts[t[1]]===parts[t[2]])
 // One digest for all triangles, in file order. The salt in the model ID hides it.
 async function faceDigest(faces){
  const name=new TextEncoder().encode('ProofBIM/envelope-faces/v1'),data=new DataView(new ArrayBuffer(name.length+4+12*faces.length))
  name.forEach((x,i)=>data.setUint8(i,x));data.setUint32(name.length,faces.length)
  faces.flat().forEach((x,i)=>data.setUint32(name.length+4+4*i,x))
  return digest(data.buffer)
 }
 async function shape(part){
  check(part.points.length>=3&&part.points.length<=max,'Proofs support 3 to 2,048 vertices, counted after shared vertices are copied')
  check(whole(part),'A triangle uses vertices from more than one part')
  return {kind:'envelope',points:part.points,parts:part.parts,faces:await faceDigest(part.faces)}
 }
 async function register(part,tell){
  const s=await shape(part),{id,slots,salt}=await run('supplier','identify',s,tell,true)
  return {...s,id,slots,salt}
 }
 async function statement(e){const clean=read(e);return {envelope:await dig(clean),boxes:clean.boxes}}
 async function issue(m,e,tell){
  const s=await statement(e),{proof,ms}=await run('supplier','prove',{...m,...s},tell)
  return {file:{format:proofKind,circuit:'envelope-'+m.slots,envelope:s.envelope,proof},ms}
 }
 const identity=x=>typeof x==='string'&&/^pb3-[0-9a-f]{64}$/.test(x)
 function agreed(id){
  check(!(typeof id==='string'&&/^(pb2-)?[0-9a-f]{64}$/.test(id)),'This model ID is from an earlier ProofBIM check. Use the earlier workspaces')
  check(identity(id),'Invalid model ID. It starts with pb3- and has 64 hexadecimal characters')
 }
 // The statement comes from the customer's own envelope and ID. The proof file can't change it.
 async function review(p,id,e,tell){
  agreed(id)
  check(!(typeof p?.format==='string'&&/^ProofBIM\/(proof|review|box-|z-mm)/.test(p.format)),'This proof is from an earlier ProofBIM check. Use the earlier workspaces')
  check(exact(p,['format','circuit','envelope','proof'])&&p.format===proofKind&&typeof p.circuit==='string'&&Object.hasOwn(circuits,p.circuit)&&typeof p.proof==='string','This is not a ProofBIM envelope proof')
  const s=await statement(e)
  check(p.envelope===s.envelope,'The proof was made for a different envelope or request')
  const {valid,ms}=await run('verify','verify',{kind:'envelope',slots:circuits[p.circuit],id,proof:p.proof,...s},tell)
  check(valid===true,'The proof does not match this envelope and model ID')
  return {digest:s.envelope,most:circuits[p.circuit],ms}
 }
 // The envelope as an OBJ for coordination software. The JSON stays the file that the proof uses.
 function obj(e){
  const {ref,request,boxes:list}=read(e),rows=['# ProofBIM public envelope. Metres, Z up.','# '+ref+' / request '+request]
  list.forEach(({min:[x,y,z],max:[X,Y,Z]},i)=>{
   rows.push('o Envelope_box_'+(i+1),...[z,Z].flatMap(h=>[[x,y,h],[X,y,h],[X,Y,h],[x,Y,h]]).map(p=>'v '+p.map(v=>(v/1000).toFixed(3)).join(' ')))
   rows.push(...[[4,3,2,1],[5,6,7,8],[1,2,6,5],[2,3,7,6],[3,4,8,7],[4,1,5,8]].map(f=>'f '+f.map(j=>8*i+j).join(' ')))
  })
  return rows.join('\n')+'\n'
 }
 // Plain check of the public envelope against the customer's bay. It uses no proof and says
 // nothing about the private model. The origin is the centre of the bay at floor level.
 const bayFields=['width','depth','height','left','right','front','rear']
 function bay(x){
  check(exact(x,bayFields)&&bayFields.every(k=>Number.isInteger(x[k])&&x[k]>=0&&x[k]<=500000),'Enter all seven bay values in whole millimetres, up to 500 m')
  check(x.width>0&&x.depth>0&&x.height>0,'The bay width, depth and height must be greater than zero')
  check(x.left+x.right<x.width&&x.front+x.rear<x.depth,'The clearances leave no room in the bay')
  return x
 }
 function space(e,x){
  const {boxes:list}=read(e),b=bay(x),low=k=>Math.min(...list.map(r=>r.min[k])),high=k=>Math.max(...list.map(r=>r.max[k]))
  const gap=(name,value,need)=>({name,value,need,ok:value>=need})
  return [{name:'Height',value:high(2),need:b.height,most:true,ok:high(2)<=b.height},{name:'Above the floor',value:low(2),need:0,ok:low(2)>=0},
   gap('Left',b.width/2+low(0),b.left),gap('Right',b.width/2-high(0),b.right),gap('Front',b.depth/2+low(1),b.front),gap('Rear',b.depth/2-high(1),b.rear)]
 }
 // The opening file holds the private randomness behind one model ID and the boxes that split the
 // model. With the same OBJ it reproduces that ID. Nothing in it is taken as proof of a match.
 const opening=(m,e)=>({format:openingKind,id:m.id,circuit:'envelope-'+m.slots,vertices:m.points.length,salt:m.salt,boxes:boxes(e.boxes)})
 function readOpening(o){
  const need=(ok,why)=>check(ok,'Invalid opening file: '+why)
  need(o&&typeof o==='object'&&!Array.isArray(o),'expected a ProofBIM envelope opening')
  need(!/^ProofBIM\/opening/.test(o.format),'it is from an earlier ProofBIM check. Use the earlier workspaces')
  need(o.format===openingKind,'unknown format')
  need(exact(o,['format','id','circuit','vertices','salt','boxes']),'unexpected or missing fields')
  need(identity(o.id),'model ID')
  need(typeof o.circuit==='string'&&Object.hasOwn(circuits,o.circuit),'unknown circuit')
  need(Number.isInteger(o.vertices)&&o.vertices>=3&&o.vertices<=circuits[o.circuit],'vertex count')
  need(typeof o.salt==='string'&&/^[0-9a-f]{62}$/.test(o.salt),'salt')
  try{boxes(o.boxes)}catch(e){need(false,'boxes. '+e.message.slice(0,-1))}
  return o
 }
 // Splits the delivered model again, confirms that no triangle uses two parts, and compares the
 // recomputed ID with the agreed one. A wrong box list in the file can only cause a mismatch.
 async function handover(V,F,o,id,tell){
  const secret=readOpening(o);agreed(id)
  const r=split(V,F,secret.boxes),result={match:false,id:null,single:false,expected:secret.vertices,hint:secret.id===id?null:secret.id,rejected:r.rejected.length,outside:r.outside.length,vertices:r.ok?r.part.points.length:null}
  if(!r.ok)return {...result,why:'split'}
  if(!whole(r.part))return {...result,why:'split'}
  result.single=true
  // The vertex count is part of the ID, so a different count can't match.
  if(r.part.points.length!==secret.vertices)return {...result,why:'count'}
  const again=await run('handover','identify',{...await shape(r.part),slots:circuits[secret.circuit],salt:secret.salt},tell)
  return {...result,id:again.id,match:again.id===id,why:again.id===id?null:'id'}
 }
 return {kind,boxes,read,split,register,issue,review,obj,bayFields,bay,space,opening,handover,stop,status,whole,within,max,maxBoxes}
})();
