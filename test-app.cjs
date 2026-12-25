// Runs the built review page with simulated browser APIs. Shared by the test files.
const fs=require('node:fs'),vm=require('node:vm')
const script=fs.readFileSync('review.html','utf8').split('<script>')[1].split('</script>')[0]
module.exports=function app(search=''){
 const elements={},saved=[]
 let blob
 const elem=()=>({clientWidth:600,clientHeight:400,files:[],style:{},children:[],get innerHTML(){return this.html??''},set innerHTML(x){this.html=x;this.children=[];this.inner=null},setAttribute(k,v){this[k]=v},append(...x){this.children.push(...x)},reset(){},click(){if(this.download)saved.push({name:this.download,data:blob})},querySelector(){return this.inner??=elem()},getContext:()=>new Proxy({},{get:(_,k)=>k==='measureText'?()=>({width:48}):()=>{}})})
 const get=id=>elements[id]??=elem()
 const ctx={console,crypto,performance,TextEncoder,Uint8Array,location:{hash:'#model',search},window:{scrollTo(){}},devicePixelRatio:1,
  Blob:class{constructor(parts){blob=parts.join('')}},URL:{createObjectURL:()=>'blob:test',revokeObjectURL(){}},
  document:{createElement:elem,querySelectorAll:()=>[],getElementById:get}}
 // Only the delayed download cleanup may be dropped when a test ends.
 ctx.setTimeout=(f,ms)=>{const t=setTimeout(f,ms);if(ms>=10000)t.unref();return t}
 vm.createContext(ctx)
 const run=s=>vm.runInContext(s,ctx)
 run(script)
 const words=e=>[e.textContent,e.inner&&words(e.inner),...e.children.map(words)].filter(Boolean).join(' ')
 return {get,run,saved,words:id=>words(get(id))}
}
module.exports.file=(data,name='file')=>[{name,size:Buffer.byteLength(data),text:async()=>data,arrayBuffer:async()=>new TextEncoder().encode(data).buffer}]
