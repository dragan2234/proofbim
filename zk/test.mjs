// Runs every circuit test, a few at a time. Pass a file name to run only that file.
import {spawn} from 'node:child_process'
const jobs=['test-circuit.mjs','test-envelope.mjs'].flatMap(file=>[2048,256].flatMap(n=>['altered','claims','inputs'].map(part=>[file,String(n),part])))
const queue=process.argv[2]?jobs.filter(j=>j[0]===process.argv[2]):jobs,all=[]
const run=args=>new Promise(done=>{
 const start=Date.now(),child=spawn(process.execPath,args,{cwd:import.meta.dirname});let out=''
 for(const s of [child.stdout,child.stderr])s.on('data',x=>out+=x)
 child.on('close',code=>{console.log((code===0?'pass':'FAIL')+'  '+args.join(' ')+'  '+((Date.now()-start)/1000).toFixed(1)+' s\n'+out.split('\n').filter(x=>x&&!x.startsWith('Compiling')).map(x=>'      '+x.slice(0,300)).join('\n'));done(code===0)})
})
await Promise.all(Array.from({length:6},async()=>{while(queue.length)all.push(await run(queue.shift()))}))
process.exitCode=all.length&&all.every(Boolean)?0:1
