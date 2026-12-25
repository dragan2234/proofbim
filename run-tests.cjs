// Runs all independent test parts, up to eight at a time. Fails if any part fails.
const {spawn}=require('node:child_process')
const parts=[['tests.cjs','demo'],['tests.cjs','samples'],['tests.cjs','edges'],['review-tests.cjs'],
 ['handover-tests.cjs','flow'],['handover-tests.cjs','mismatch'],['handover-tests.cjs','format'],
 ...['flow','limits','large','tamper','formats','files'].map(x=>['fast-tests.cjs',x]),
 ...['flow','envelope','split','limits','large','tamper','formats','handover','malformed','hidden','space','demo'].map(x=>['envelope-tests.cjs',x])]
const total=parts.length,run=args=>new Promise(done=>{
 const start=Date.now(),child=spawn(process.execPath,args,{cwd:__dirname});let out=''
 for(const s of [child.stdout,child.stderr])s.on('data',x=>out+=x)
 child.on('close',code=>{
  console.log((code===0?'pass':'FAIL')+'  '+args.join(' ')+'  '+((Date.now()-start)/1000).toFixed(1)+' s')
  if(code!==0)console.log(out)
  done(code===0)
 })
}),all=[]
Promise.all(Array.from({length:8},async()=>{while(parts.length)all.push(await run(parts.shift()))})).then(()=>{
 const failed=all.filter(ok=>!ok).length
 console.log(failed?failed+' of '+total+' parts failed':'All '+all.length+' parts passed')
 process.exitCode=failed||all.length!==total?1:0
})
