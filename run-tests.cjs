// Runs all independent test parts at the same time. Fails if any part fails.
const {spawn}=require('node:child_process')
const parts=[['tests.cjs','demo'],['tests.cjs','samples'],['tests.cjs','edges'],['review-tests.cjs'],
 ['handover-tests.cjs','flow'],['handover-tests.cjs','mismatch'],['handover-tests.cjs','format'],
 ...['flow','limits','large','tamper','formats','files'].map(x=>['fast-tests.cjs',x])]
Promise.all(parts.map(args=>new Promise(done=>{
 const start=Date.now(),child=spawn(process.execPath,args,{cwd:__dirname});let out=''
 for(const s of [child.stdout,child.stderr])s.on('data',x=>out+=x)
 child.on('close',code=>{
  console.log((code===0?'pass':'FAIL')+'  '+args.join(' ')+'  '+((Date.now()-start)/1000).toFixed(1)+' s')
  if(code!==0)console.log(out)
  done(code===0)
 })
}))).then(all=>{
 const failed=all.filter(ok=>!ok).length
 console.log(failed?failed+' of '+all.length+' parts failed':'All '+all.length+' parts passed')
 process.exitCode=failed?1:0
})
