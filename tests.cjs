const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
function runtime(path){
 const els={},ctx={setTimeout,performance,crypto,console,TextEncoder,Uint8Array,window:{},devicePixelRatio:1}
 const get=id=>els[id]??={clientWidth:700,clientHeight:450,checkValidity:()=>true,getContext:()=>new Proxy({},{get:()=>()=>{}}),style:{},setAttribute:()=>{}}
 ctx.document={getElementById:get,querySelector:get}
 for(const [id,value] of Object.entries({height:'25',inset:'5',offset:'0',floors:'7',axis:'Z',unit:'1'}))get(id).value=value
 vm.createContext(ctx)
 const run=s=>vm.runInContext(s,ctx)
 run(fs.readFileSync(path,'utf8').split('<script>')[1].split('</script>')[0])
 return {run,get}
}
;(async()=>{
 // Pass demo, samples or edges to run one independent part. Without it all parts run.
 const part=process.argv[2]
 process.exitCode=1 // Stays set if a run ends before the last check.
 assert([undefined,'demo','samples','edges'].includes(part))
 const {run,get}=runtime('ProofBIM-MVP.html'),v=runtime('Verifier.html'),verify=v.run('Proof.verify')
 const sample=JSON.parse(fs.readFileSync('Example-proof.json','utf8'))
 if(!part||part==='demo'){
 assert.equal(run('V.length'),24)
 assert.equal(run('report.pass'),true)
 get('tall').onclick()
 assert.equal(run('report.pass'),false)
 assert.equal(get('quick').disabled,true)
 get('repair').onclick()
 assert.equal(+get('floors').value,7)
 assert(run('report.pass'))
 get('edge').onclick()
 assert.equal(run('report.observedSetback_m'),2)
 assert.equal(get('quick').disabled,true)
 get('repair').onclick()
 assert.equal(+get('offset').value,3)
 assert.equal(run('report.observedSetback_m'),5)
 assert(run('report.pass'))
 get('plan').onclick();get('front').onclick();get('iso').onclick()
 get('reset').onclick()
 const obj=fs.readFileSync('Example.obj','utf8')
 run('source='+JSON.stringify(obj)+';refresh()')
 assert.equal(run('report.observedMaxZ_m'),24)
 assert.equal(run('report.pass'),true)
 await get('quick').onclick()
 assert.match(get('msg').textContent,/✓/)
 assert.equal(get('download').disabled,false)
 const id=run('model.id')
 const opening=run('JSON.stringify({format:model.format,id:model.id,salt:model.salt,r:model.r.map(n=>n.toString(16).padStart(64,"0"))})')
 await run('bindModel({text:async()=>'+JSON.stringify(opening)+'})')
 assert.equal(run('model.id'),id)
 get('height').value=23;get('height').oninput()
 await get('generate').onclick();assert.equal(run('artifact'),null)
 get('height').value=24;get('height').oninput()
 await get('generate').onclick()
 const p=JSON.parse(run('JSON.stringify(artifact)'))
 assert.deepEqual(Object.keys(p),['format','h','d','mesh','C','rows'])
 assert(await verify(p,id,24000,5000))
 v.get('#proof').files=[{size:JSON.stringify(p).length,text:async()=>JSON.stringify(p)}]
 v.get('#d').value=5;v.get('#h').value=24;v.get('#id').value=id
 await v.get('form').onsubmit({preventDefault(){}})
 assert.match(v.get('output').textContent,/✓/)
 await assert.rejects(verify(p,id,25000,5000))
 await assert.rejects(verify(p,id,24000,6000))
 await assert.rejects(verify(p,'0'.repeat(64),24000,5000))
 for(const change of [x=>x.rows.pop(),x=>x.C.reverse(),x=>x.rows[0][0][0][1]='0'.repeat(64),x=>x.rows[0].reverse(),x=>x.mesh='0'.repeat(64),x=>x.h=25000]){
 let copy=structuredClone(p);change(copy);await assert.rejects(verify(copy,id,copy.h,5000))}
 await assert.rejects(verify(sample,id,24000,5000))
 console.log('Passed',get('msg').textContent,id)
 }
 if(!part||part==='samples'){
 assert(await v.run('Proof.legacy')(sample,fs.readFileSync('Example-ID.txt','utf8').trim(),24000))
 assert(await verify(JSON.parse(fs.readFileSync('Parcel-proof.json')),fs.readFileSync('Parcel-ID.txt','utf8').trim(),24000,5000))
 console.log('Passed samples')
 }
 if(!part||part==='edges'){
 const api=run('Proof'),vertices=[[-15,-10,0],[15,10,24],[0,0,1]]
 const m=await api.commit(vertices,[[0,1,2]])
 assert(await verify(await api.prove(m,24000,5000),m.id,24000,5000))
 for(const [i,k,delta] of [[0,0,-1],[0,1,-1],[1,0,1],[1,1,1],[1,2,1]]){
 const vv=structuredClone(vertices);vv[i][k]+=delta/1000
 await assert.rejects(api.prove(await api.commit(vv,[[0,1,2]]),24000,5000))
 }
 console.log('Passed edges')
 }
 process.exitCode=0
})()
