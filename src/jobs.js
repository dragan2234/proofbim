 const check=(ok,why='Invalid input')=>{if(!ok)throw Error(why+'.')}
 const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')
 const dig=data=>digest(new TextEncoder().encode(JSON.stringify(data)))
 // Separate workers for the supplier's steps, verification and handover. Every check gets a new
 // one, so a malformed proof can't leave anything behind for the next.
 const jobs={}
 function stop(name){
  const job=jobs[name];if(!job)return
  delete jobs[name];job.worker.terminate();job.fail?.(Error('Cancelled.'))
 }
 function run(name,type,input,tell=()=>{},keep=false){
  if(jobs[name]?.fail)stop(name)
  if(location.protocol==='file:')throw Object.assign(Error('Open this page from a web server. Browsers block the proof worker on local files.'),{unavailable:true})
  const job=jobs[name]??={worker:new Worker('fast/worker.js?v=WORKER_HASH')}
  return new Promise((done,fail)=>{
   job.fail=fail;let started=false
   const end=()=>{job.fail=null;if(!keep)stop(name)}
   job.worker.onmessage=({data})=>{
    started=true
    if(data.stage)return tell(data.stage,data.done,data.total)
    end();if('error' in data)fail(Object.assign(Error(data.error),{unavailable:data.unavailable}));else done({...data.result,memory:data.memory})
   }
   job.worker.onerror=e=>{e.preventDefault?.();job.fail=null;stop(name);fail(Object.assign(Error(started?'The proof worker stopped unexpectedly.':'The proof worker could not start.'),{unavailable:!started}))}
   job.worker.postMessage({type,input})
  })
 }
 const status=(stage,done,total)=>total?[stage+' · '+(done/1e6).toFixed(1)+' of '+(total/1e6).toFixed(1)+' MB',done/total]:[stage,null]
