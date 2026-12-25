const fs=require('node:fs'),assert=require('node:assert/strict'),{legacy:app,file}=require('./test-app.cjs')
;(async()=>{
 process.exitCode=1 // Stays set if the run ends before the last check.
 // Equipment is the default demo. Rev A blocks one clearance and Rev B passes all five.
 const unit=app(),limits=()=>JSON.parse(unit.run(`JSON.stringify(Proof.envelope(b).map(([k,sign,cap])=>cap-Math.max(...V.map(p=>sign*Math.round(p[k]*1000)))))`))
 assert.equal(unit.run('scene'),'equipment')
 assert.match(unit.get('modelName').textContent,/Cooling unit CU-07 · Rev A/)
 assert.match(unit.get('subtitle').textContent,/Fictional example/)
 assert.equal(unit.get('advice').textContent,'Right clearance short by 0.35 m.')
 assert.equal(unit.get('bind').disabled,true)
 assert.equal(unit.get('fix').hidden,false)
 assert.deepEqual(limits().map(x=>x<0),[false,true,false,false,false])
 assert.equal(limits()[1],-350)
 unit.get('fix').onclick()
 assert.match(unit.get('modelName').textContent,/Rev B/)
 assert.match(unit.get('state').textContent,/All five limits met/)
 assert(limits().every(x=>x>=0))
 assert.equal(unit.get('bind').disabled,false)
 assert.equal(unit.get('fix').hidden,true)
 assert.equal(unit.run('V.length'),24)
 unit.get('flat').onclick();unit.get('iso').onclick()
 unit.get('siteDemo').onclick()
 assert.match(unit.get('advice').textContent,/East setback short by 3 m/)
 // The brief form keeps the same file format for both presets.
 for(const name of ['equipment','building']){
  unit.run(`setBrief('${name}')`)
  assert.equal(unit.run('draft().ref'),unit.run(`sample('${name}').ref`))
  assert.equal(unit.run('draft().height'),name==='building'?25000:2800)
 }
 // The building example remains available and keeps its original checks.
 const {get,run}=app('?example=building')
 assert.equal(get('bind').disabled,true)
 assert.match(get('advice').textContent,/East setback short by 3 m/)
 get('fix').onclick()
 assert.equal(get('bind').disabled,false)
 assert.equal(run('V.length'),24)
 const api=run('Proof'),b=run("sample('building')")
 const x=await api.commit([[-16,-9,0],[15,11,25],[0,0,1]],[[0,1,2]])
 const p=await api.issue(x,b)
 assert(await api.review(p,x.id,b))
 for(let k of ['width','depth','height','west','north','east','south','ref','request']){
 const other={...b,[k]:k==='ref'?'Other':k==='request'?'a'.repeat(32):b[k]+10}
 await assert.rejects(api.review(p,x.id,other))}
 await assert.rejects(api.review(p,'0'.repeat(64),b))
 assert.throws(()=>api.brief({...b,east:20000}))
 get('requestFile').files=[{size:400,text:async()=>JSON.stringify({...b,width:52000,depth:34000})}]
 get('obj').files=[{size:200,name:'Example.obj',text:async()=>fs.readFileSync('Example.obj','utf8')}]
 get('up').value='Z';get('unit').value='1'
 await get('obj').onchange()
 assert.equal(get('bind').disabled,false)
 await get('bind').onclick()
 await get('prove').onclick()
 assert.equal(get('ready').hidden,true)
 get('saveOpening').onclick()
 await get('prove').onclick()
 assert.equal(get('ready').hidden,false)
 const other=app()
 other.get('original').files=file(run('JSON.stringify(b)'))
 other.get('proofFile').files=file(run('JSON.stringify(proof)'))
 other.get('expected').value=get('mid').value
 await other.run('verify(false)')
 assert.equal(other.get('print').hidden,false)
 other.get('original').files=file(JSON.stringify(b))
 await other.run('verify(false)')
 assert.equal(other.get('print').hidden,true)
 assert.match(other.get('message').textContent,/failed/)
 get('demo').onclick();assert.equal(get('ready').hidden,true)
 console.log('Review workflow passed')
 process.exitCode=0
})()
