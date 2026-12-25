// Runs every circuit test at the same time.
import {spawn} from 'node:child_process'
const jobs=[256,2048].flatMap(n=>['inputs','altered','claims'].map(part=>['test-circuit.mjs',String(n),part]))
const all=await Promise.all(jobs.map(args=>new Promise(done=>{
 const start=Date.now(),child=spawn(process.execPath,args,{cwd:import.meta.dirname});let out=''
 for(const s of [child.stdout,child.stderr])s.on('data',x=>out+=x)
 child.on('close',code=>{console.log((code===0?'pass':'FAIL')+'  '+args.slice(1).join(' ')+'  '+((Date.now()-start)/1000).toFixed(1)+' s\n'+out.split('\n').filter(x=>x&&!x.startsWith('Compiling')).map(x=>'      '+x.slice(0,300)).join('\n'));done(code===0)})
})))
process.exitCode=all.every(Boolean)?0:1
