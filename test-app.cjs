// Runs the built review page with simulated browser APIs. Shared by the test files.
const fs=require('node:fs'),vm=require('node:vm'),threads=require('node:worker_threads')
const scripts={},script=page=>scripts[page]??=fs.readFileSync(page,'utf8').split('<script>')[1].split('</script>')[0]
// Runs the built fast/worker.js in a thread. Its files come from disk instead of the network.
const shell=`const {parentPort,workerData}=require('node:worker_threads'),fs=require('node:fs'),native=fetch
globalThis.self=globalThis;globalThis.onmessage=null;globalThis.location={href:'http://localhost/fast/worker.js'}
globalThis.postMessage=x=>parentPort.postMessage(x)
globalThis.fetch=async u=>String(u).startsWith('blob:')?native(u):new Response(workerData.swap?.[new URL(u).pathname.split('/').pop()]??fs.readFileSync('fast/'+new URL(u).pathname.split('/').pop()))
parentPort.on('message',data=>globalThis.onmessage({data}))
require('node:vm').runInThisContext(fs.readFileSync('fast/worker.js','utf8'))`
const workers=new Set()
class Worker{
 constructor(){
  this.thread=new threads.Worker(shell,{eval:true,workerData:{swap:module.exports.swap}});workers.add(this.thread)
  this.thread.on('message',data=>{module.exports.log.push(data);this.onmessage?.({data})});this.thread.on('error',error=>this.onerror?.({error}))
 }
 postMessage(x){this.thread.postMessage(x)}
 terminate(){workers.delete(this.thread);this.thread.terminate()}
}
function app(search='',page='review.html'){
 const elements={},saved=[]
 let blob
 const elem=()=>({clientWidth:600,clientHeight:400,files:[],style:{},children:[],get innerHTML(){return this.html??''},set innerHTML(x){this.html=x;this.children=[];this.inner=null},setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]},append(...x){this.children.push(...x)},reset(){},click(){if(this.download)saved.push({name:this.download,data:blob})},querySelector(){return this.inner??=elem()},getContext:()=>new Proxy({},{get:(_,k)=>k==='measureText'?()=>({width:48}):()=>{}})})
 const get=id=>elements[id]??=elem()
 const ctx={console,crypto,performance,TextEncoder,Uint8Array,Worker,setInterval,clearInterval,location:{hash:'#model',search,protocol:'http:'},window:{scrollTo(){}},devicePixelRatio:1,
  Blob:class{constructor(parts){blob=parts.join('')}},URL:{createObjectURL:()=>'blob:test',revokeObjectURL(){}},
  document:{createElement:elem,querySelectorAll:()=>[],getElementById:get}}
 // Only the delayed download cleanup may be dropped when a test ends.
 ctx.setTimeout=(f,ms)=>{const t=setTimeout(f,ms);if(ms>=10000)t.unref();return t}
 vm.createContext(ctx)
 const run=s=>vm.runInContext(s,ctx)
 run(script(page))
 const words=e=>[e.textContent,e.inner&&words(e.inner),...e.children.map(words)].filter(Boolean).join(' ')
 return {get,run,saved,words:id=>words(get(id))}
}
module.exports=app
module.exports.legacy=search=>app(search,'legacy.html')
module.exports.log=[] // Every message from every worker.
module.exports.workers=workers
module.exports.file=(data,name='file')=>[{name,size:Buffer.byteLength(data),text:async()=>data,arrayBuffer:async()=>new TextEncoder().encode(data).buffer}]
