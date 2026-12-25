// Full flow in real Chrome: four separate pages, real downloads and file inputs, one thread.
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import {open} from './browser.mjs'
process.exitCode=1 // Stays set if the run ends before the last check.
const chrome=await open(),{requests,errors}=chrome
try{
 console.log(chrome.version)
 const customer=await chrome.page('review.html#brief')
 assert.equal(await customer.run('crossOriginIsolated'),false)
 await customer.run("document.querySelector('#spec').requestSubmit()")
 const brief=await chrome.download('Brief-')
 const s=await chrome.page('review.html#model'),text=(p,id)=>p.run(`document.getElementById('${id}').textContent`)
 // The demo model saved as an OBJ, then loaded with the downloaded brief.
 await s.run("$('fix').click();$('bind').click()");await s.until("!$('bound').hidden");await s.run("$('saveModel').click()")
 const obj=await chrome.download('Demo-')
 await s.files('#requestFile',brief);await s.files('#obj',obj);await s.until("$('state').textContent.includes('All five')&&!$('bind').disabled&&filename")
 await s.run("$('bind').click()");await s.until("!$('bound').hidden")
 const id=await s.run("$('mid').value");assert.match(id,/^pb2-[0-9a-f]{64}$/)
 assert.equal(await s.run("$('prove').disabled"),true)
 await s.run("$('saveOpening').click()");const opening=await chrome.download('PRIVATE-opening-'+id.slice(0,12))
 // Cancel while proving. The page must react at once and allow a new attempt.
 await s.run("window.stages=[];new MutationObserver(()=>stages.push($('info').textContent)).observe($('info'),{childList:true})")
 await s.run("$('prove').click()");await s.until("$('info').textContent.startsWith('Proving')")
 const before=Date.now();await s.run("$('cancel').click()");assert(Date.now()-before<500)
 assert.equal(await text(s,'info'),'Cancelled.');await chrome.wait(1500);assert.equal(await s.run("$('ready').hidden"),true)
 await s.run("$('prove').click()");await s.until("!$('ready').hidden");console.log(await text(s,'info'))
 const stages=await s.run('[...new Set(stages.map(x=>x.replace(/ ·.*/,"")))]');for(const x of ['Loading','Proving','Checking the proof'])assert(stages.includes(x),x+' in '+stages)
 await s.run("$('save').click()");const proof=await chrome.download('Proof-')
 // The same-session tests change tabs while a check starts.
 await s.run("$('preview').click()");await s.until("!$('print').hidden");assert.match(await text(s,'message'),/^Verified using the current session/)
 await s.run("location.hash='handover'");await s.until("!$('handover').hidden&&!$('trialMoved').disabled")
 await s.run("$('trialSame').click()");await s.until("!$('handoverPrint').hidden");assert.equal(await text(s,'handoverMessage'),'The IDs match.')
 await s.run("$('trialMoved').click()");await s.until("$('handoverMessage').textContent==='The IDs do not match.'")
 // Leaving the tab during a check must not leave the page stuck.
 await s.run("$('trialSame').click();location.hash='verify'");await s.until("!$('verify').hidden");assert.equal(await s.run("$('handoverBtn').disabled||$('verifyBtn').disabled"),false)
 await s.run("location.hash='model'");await s.until("!$('model').hidden")
 // Another page stands in for the reviewer.
 const r=await chrome.page('review.html#verify')
 const verify=async(b,i,p,page=r)=>{await page.run("$('clear').click()");await page.files('#original',b);await page.files('#proofFile',p);await page.run(`$('expected').value='${i}';$('reviewForm').requestSubmit()`);await page.until("!$('verifyBtn').disabled&&/^(Proof verified|Verification failed)/.test($('message').textContent)");return text(page,'message')}
 assert.match(await verify(brief,id,proof),/^Proof verified/);assert.equal(await r.run("$('print').hidden"),false)
 assert.match(await verify(brief,id.slice(0,-1)+(id.endsWith('0')?'1':'0'),proof),/^Verification failed. The proof does not match/)
 const edit=async(file,change)=>{const out=file.replace(/\.json$/,'-changed.json');await fs.writeFile(out,JSON.stringify(change(JSON.parse(await fs.readFile(file)))));return out}
 assert.match(await verify(await edit(brief,b=>({...b,height:b.height+10})),id,proof),/different brief/)
 assert.match(await verify(brief,id,await edit(proof,p=>{const d=Buffer.from(p.proof,'base64');d[9000]^=1;return {...p,proof:d.toString('base64')}})),/^Verification failed/)
 // A fourth page checks the delivery.
 const h=await chrome.page('review.html#handover')
 const deliver=async(o,i=id)=>{await h.run("$('handoverClear').click()");await h.files('#delivered',o);await h.files('#openingFile',opening);await h.run(`$('agreed').value='${i}';$('handoverForm').requestSubmit()`);await h.until("!$('handoverBtn').disabled&&/match|No result/.test($('handoverMessage').textContent)");return text(h,'handoverMessage')}
 assert.equal(await deliver(obj),'The IDs match.')
 const moved=obj.replace(/\.obj$/,'-moved.obj');await fs.writeFile(moved,(await fs.readFile(obj,'utf8')).replace(/^v (\S+)/m,(_,x)=>'v '+(+x+.001).toFixed(3)))
 assert.equal(await deliver(moved),'The IDs do not match.')
 // Legacy and current files never cross over.
 const l=await chrome.page('legacy.html');assert.equal(await l.run("$('brief').hidden&&$('model').hidden&&!$('verify').hidden"),true)
 assert.match(await verify(brief,id.slice(4),proof,l),/^Verification failed/)
 // The interface fits a phone.
 for(const [p,name] of [[r,'review.html#verify'],[s,'review.html#model'],[l,'legacy.html']]){await p.size(390,844);assert(await p.run('document.documentElement.scrollWidth<=innerWidth'),name)}
 const outside=requests.filter(u=>!u.startsWith(chrome.site)&&!u.startsWith('blob:'+chrome.site)&&!u.startsWith('data:')&&u!=='about:blank')
 assert.deepEqual(outside,[]);assert(requests.some(u=>u.includes('barretenberg.wasm.gz')),'worker requests are visible')
 assert.deepEqual(errors,[])
 console.log(requests.length+' requests, all from this site');console.log([...new Set(requests.map(u=>u.replace(chrome.site,'').replace(/^blob:.*/,'blob (this page)').replace(/\?v=.*/,'')))].join(', '))
 console.log('Browser tests passed');process.exitCode=0
}finally{await chrome.close()}
