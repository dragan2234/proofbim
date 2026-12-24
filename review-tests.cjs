const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
function app(){
 const elements={}
 const elem=()=>({clientWidth:600,clientHeight:400,files:[],style:{},setAttribute(){},append(){},reset(){},querySelector:()=>elem(),getContext:()=>new Proxy({},{get:(_,k)=>k==='measureText'?()=>({width:48}):()=>{}})})
 const get=id=>elements[id]??=elem()
 const ctx={console,crypto,performance,TextEncoder,Uint8Array,location:{hash:'#model'},window:{scrollTo(){}},setTimeout,devicePixelRatio:1,document:{createElement:elem,querySelectorAll:()=>[],getElementById:get}}
 vm.createContext(ctx)
 const run=s=>vm.runInContext(s,ctx)
 run(fs.readFileSync('review.html','utf8').split('<script>')[1].split('</script>')[0])
 return {get,run}
}
;(async()=>{
 const {get,run}=app()
 assert.equal(get('bind').disabled,true)
 assert.match(get('advice').textContent,/East setback short by 3 m/)
 get('fix').onclick()
 assert.equal(get('bind').disabled,false)
 assert.equal(run('V.length'),24)
 const api=run('Proof'),b=run('sample()')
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
 assert.equal(get('ready').hidden,false)
 const other=app(),file=data=>[{size:data.length,text:async()=>data}]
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
})()
