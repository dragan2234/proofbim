// Envelope proofs in real Chrome: supplier, customer and handover on separate pages, with real
// downloads and file inputs.
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import {open} from './browser.mjs'
process.exitCode=1 // Stays set if the run ends before the last check.
const chrome=await open(),{requests,errors}=chrome,text=(p,id)=>p.run(`document.getElementById('${id}').textContent`)
const edit=async(file,change)=>{const out=file.replace(/\.json$/,'-changed.json');await fs.writeFile(out,JSON.stringify(change(JSON.parse(await fs.readFile(file)))));return out}
const fits=async(p,name)=>{for(const [w,h] of [[390,844],[1280,900]]){await p.size(w,h);assert(await p.run('document.documentElement.scrollWidth<=innerWidth'),name+' at '+w)}}
try{
 console.log(chrome.version)
 // The home page shows the envelope first and the model only in the supplier's drawing.
 const home=await chrome.page('index.html');await fits(home,'home');assert.equal(await text(home,'outcome'),'The public envelope only')
 const pixels=p=>p.run("$('drawing').toDataURL().length"),before=await pixels(home);await home.run("$('supplier').click()");assert.notEqual(await pixels(home),before)
 // Supplier: edit the envelope with real input events, download it, then load the demo as an OBJ.
 const s=await chrome.page('envelope.html');await s.run("$('newRequest').click();$('box0max1').value='860';$('box0max1').dispatchEvent(new Event('input',{bubbles:true}))");assert.equal(await s.run('env.boxes[0].max[1]'),860)
 await s.run("$('saveEnvelope').click()");const envelope=await chrome.download('Envelope-');assert(envelope.endsWith('.json'));await s.run("$('saveBoxes').click()")
 await s.run("location.hash='model'");await s.until("!$('model').hidden");assert.match(await text(s,'modelName'),/Rev A$/);assert.equal(await text(s,'state'),'Does not fit');assert.equal(await s.run("$('bind').disabled"),true)
 await s.run("$('fix').click();$('bind').click()");await s.until("!$('bound').hidden");await s.run("$('saveModel').click()");const obj=await chrome.download('Demo-unit-Rev-B')
 await s.files('#obj',obj);await s.until("filename&&!$('bind').disabled");assert.equal(await s.run('demo'),false);assert.equal(await text(s,'state'),'Fits the envelope')
 await s.run("$('bind').click()");await s.until("!$('bound').hidden");const id=await s.run("$('mid').value");assert.match(id,/^pb3-[0-9a-f]{64}$/);assert.equal(await s.run("$('prove').disabled"),true)
 await s.run("$('saveOpening').click()");const opening=await chrome.download('PRIVATE-opening-'+id.slice(0,12))
 await s.run("$('prove').click()");await s.until("$('info').textContent.startsWith('Proving')");await s.run("$('cancel').click()");assert.equal(await text(s,'info'),'Cancelled.')
 await s.run("$('prove').click()");await s.until("!$('ready').hidden");console.log(await text(s,'info'));await s.run("$('save').click()");const proof=await chrome.download('Proof-')
 // The same-session buttons change tabs while a check starts.
 await s.run("$('preview').click()");await s.until("!$('print').hidden");assert.equal(await s.run("$('model').hidden&&!$('check').hidden"),true)
 await s.run("location.hash='handover'");await s.until("!$('handover').hidden&&!$('trialMoved').disabled");await s.run("$('trialSame').click()");await s.until("$('handoverMessage').textContent==='The IDs match.'");await s.run("$('trialMoved').click()");await s.until("$('handoverMessage').textContent==='The model does not match.'")
 await s.run("$('trialSame').click();location.hash='check'");await s.until("!$('check').hidden");assert.equal(await s.run("$('handoverBtn').disabled||$('verifyBtn').disabled"),false)
 // Customer on another page: only the envelope, the ID and the proof.
 const c=await chrome.page('envelope.html#check')
 const verify=async(e,i,p,page=c)=>{await page.run("$('clear').click()");await page.files('#original',e);await page.files('#proofFile',p);await page.run(`$('expected').value='${i}';$('reviewForm').requestSubmit()`);await page.until("!$('verifyBtn').disabled&&/^(Proof|Verif|No result)/.test($('message').textContent)&&!/·/.test($('message').textContent)");return text(page,'message')}
 assert.match(await verify(envelope,id,proof),/^Proof verified/);assert.equal(await c.run("$('checkCanvas').hidden"),false)
 await c.run("$('demoBay').click()");assert.match(await text(c,'spaceResult'),/^✓ Envelope fits your bay/);await c.run("$('bay-rear').value='960';$('bay-rear').dispatchEvent(new Event('input',{bubbles:true}))");assert.match(await text(c,'spaceResult'),/^× Envelope does not fit your bay/);assert.match(await text(c,'receipt'),/^✓ Proof verified/)
 await c.media('print');for(const x of ['record','spaceRecord'])assert(await c.run(`$('${x}').getBoundingClientRect().height>50`),'printed '+x);assert.equal(await c.run("$('reviewForm').getBoundingClientRect().height"),0);await c.media('screen')
 assert.match(await verify(envelope,id.slice(0,-1)+(id.endsWith('0')?'1':'0'),proof),/^Verification failed. The proof does not match/)
 assert.match(await verify(await edit(envelope,e=>({...e,boxes:e.boxes.toReversed()})),id,proof),/different envelope or request/)
 assert.match(await verify(envelope,id,await edit(proof,p=>{const d=Buffer.from(p.proof,'base64');d[9000]^=1;return {...p,proof:d.toString('base64')}})),/^Verification failed/)
 // Handover on a third page.
 const h=await chrome.page('envelope.html#handover')
 const deliver=async(o,unit='1')=>{await h.run("$('handoverClear').click()");await h.files('#delivered',o);await h.files('#openingFile',opening);await h.run(`$('agreed').value='${id}';$('deliveredUnit').value='${unit}';$('handoverForm').requestSubmit()`);await h.until("!$('handoverBtn').disabled&&!$('handoverPrint').hidden");return text(h,'handoverMessage')}
 assert.equal(await deliver(obj),'The IDs match.');assert.equal(await deliver(obj,'.001'),'The model does not match.')
 const moved=obj.replace(/\.obj$/,'-moved.obj');await fs.writeFile(moved,(await fs.readFile(obj,'utf8')).replace(/^v (\S+)/m,(_,x)=>'v '+(+x+.001).toFixed(3)));assert.equal(await deliver(moved),'The model does not match.')
 // Files from one kind of check are refused by the others. The forms already refuse a pb3- ID, so
 // the prefix is changed here to reach the check itself.
 for(const [page,other] of [['review.html#verify','pb2-'+id.slice(4)],['legacy.html',id.slice(4)]]){const p=await chrome.page(page);assert.equal(await p.run(`$('expected').value='${id}';$('expected').checkValidity()`),false);assert.match(await verify(envelope,other,proof,p),/^Verification failed/,page)}
 for(const tab of ['envelope','model','check','handover']){await s.run(`location.hash='${tab}'`);await s.until(`!$('${tab}').hidden`);await fits(s,tab)}
 const outside=requests.filter(u=>!u.startsWith(chrome.site)&&!u.startsWith('blob:'+chrome.site)&&!u.startsWith('data:')&&u!=='about:blank')
 assert.deepEqual(outside,[]);assert(requests.some(u=>u.includes('envelope-256.bin')),'worker requests are visible');assert.deepEqual(errors,[])
 console.log(requests.length+' requests, all from this site');console.log('Envelope browser tests passed');process.exitCode=0
}finally{await chrome.close()}
