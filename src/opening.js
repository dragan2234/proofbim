 // The opening file holds the private randomness behind one model ID. Together with
 // the same OBJ it reproduces that ID. Nothing in it is taken as proof of a match.
 const openingKind='ProofBIM/opening',openingVersion=1
 function opening(m){
  check(m.format===format)
  return {format:openingKind,version:openingVersion,scheme:format,id:m.id,vertices:m.r.length/3,salt:m.salt,r:m.r.map(hex)}
 }
 const identity=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x)
 function readOpening(o){
  const need=(ok,why)=>{if(!ok)throw Error('Invalid opening file: '+why+'.')}
  const secret=x=>{try{return scalar(x)>0n}catch{return false}}
  need(o&&typeof o==='object'&&!Array.isArray(o),'expected a ProofBIM opening')
  need(o.format===openingKind,'unknown format')
  need(o.version===openingVersion&&o.scheme===format,'unsupported version')
  const expected=['format','version','scheme','id','vertices','salt','r'],keys=Object.keys(o)
  need(keys.length===expected.length&&expected.every(k=>Object.hasOwn(o,k)),'unexpected or missing fields')
  need(identity(o.id),'model ID')
  need(Number.isInteger(o.vertices)&&o.vertices>=3&&o.vertices<=256,'vertex count')
  need(Array.isArray(o.r)&&o.r.length===3*o.vertices,'number of values')
  need(secret(o.salt)&&o.r.every(secret),'value out of range')
  return o
 }
 // Recomputes the ID from the delivered geometry and compares it with the agreed ID.
 async function handover(V,F,o,agreed){
  const secret=readOpening(o)
  if(!identity(agreed))throw Error('Invalid model ID. Enter 64 hexadecimal characters.')
  const hint=secret.id===agreed?null:secret.id
  // The vertex count is part of the committed list, so a different count can't match.
  if(V.length!==secret.vertices)return {match:false,id:null,expected:secret.vertices,hint}
  const m=await commit(V,F,{format:secret.scheme,r:secret.r,salt:secret.salt})
  return {match:m.id===agreed,id:m.id,expected:secret.vertices,hint}
 }
