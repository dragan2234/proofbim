const $=id=>document.getElementById(id)
// The brief format is the same for both examples. Only the wording differs.
const scenes={
 equipment:{
  names:['Height','Right clearance (+X)','Left clearance (−X)','Rear clearance (+Y)','Front clearance (−Y)'],
  inputs:['Bay width · X','Bay depth · Y','Maximum height','Left clearance','Right clearance','Front clearance','Rear clearance'],
  title:'Set the bay limits',recipient:'supplier',space:'Bay',plan:'Bay plan / Front at the bottom',free:' for the unit',
  help:'Metres, to 1 cm. The origin is the centre of the bay at floor level. Each clearance must stop short of the centre.',
  hint:'Blue marks the permitted footprint. Amber marks the service clearances.',
  model:'Cooling unit CU-07',fix:'Move the pipe box to the roof · View Rev B →',
  detail:'Fictional example. Doors, fans and pipe connections are illustrative. Only the box vertices are checked.'},
 building:{
  names:['Height','East setback (+X)','West setback (−X)','North setback (+Y)','South setback (−Y)'],
  inputs:['Width · E–W','Depth · N–S','Height cap','West setback','East setback','South setback','North setback'],
  title:'Set the building envelope',recipient:'design team',space:'Site',plan:'Site plan / North up',free:' buildable',
  help:'Metres, to 1 cm. The origin is the centre of the rectangular site. Each setback must stop short of the centre.',
  hint:'Blue marks the permitted footprint.',
  model:'Riverside House',fix:'Move 3 m west · View Rev B →',
  detail:'Fictional example. Windows and landscaping are illustrative. Only the massing vertices are checked.'}
}
const start=/[?&]example=building\b/.test(location.search||'')?'building':'equipment'
let scene=start,briefScene=start
const names=()=>scenes[scene].names
const text=(id,t)=>{$(id).textContent=t},press=(id,on)=>$(id).setAttribute('aria-pressed',on)
function note(id,t='',cls=''){text(id,t);$(id).className='note '+cls}
function save(name,data){
 const a=document.createElement('a'),plain=typeof data==='string'
 a.href=URL.createObjectURL(new Blob([plain?data:JSON.stringify(data)],{type:plain?'text/plain':'application/json'}))
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
function metric(target,k,v,cls=''){
 const line=document.createElement('div'),a=document.createElement('span'),x=document.createElement('b')
 line.className='line';a.textContent=k;x.textContent=v;x.className=cls;line.append(a,x);target.append(line)
}
function size(b){return b.width/1000+' × '+b.depth/1000+' m'}
const keys=['width','depth','height','west','east','south','north']
const fmt=n=>Number(n.toFixed(3))+' m'
const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
for(let [i,k] of keys.entries()){
 const l=document.createElement('label'),t=document.createElement('span'),n=document.createElement('input')
 t.id=k+'Label'
 Object.assign(n,{type:'number',required:true,min:i<3?'.01':'0',max:'500',step:'.01',id:k})
 l.append(t,n);$('dimensions').append(l)
}
let issued=null
function draft(){
 const b=sample(briefScene);b.ref=$('ref').value.trim()
 for(let k of keys)b[k]=Math.round(Number($(k).value)*1000)
 return Proof.brief(b)
}
function plan(){
 try{
  const b=draft(),w=(b.width-b.east-b.west)/1000,d=(b.depth-b.north-b.south)/1000
  note('briefError');text('area',fmt(w)+' × '+fmt(d)+scenes[briefScene].free)
  text('planText',scenes[briefScene].space+' '+size(b)+' · Maximum height '+fmt(b.height/1000)+'. '+scenes[briefScene].hint)
  $('plan').hidden=false;paint($('plan'),b,[],[],{scene:briefScene,plan:true})
 }catch{note('briefError','Check the project reference and dimensions. Use letters A–Z, numbers, spaces, /, dot, dash or underscore. Each clearance must be less than half of its side.','error');$('plan').hidden=true;text('area','Invalid brief');text('planText','')}
}
function edit(){issued=null;$('use').hidden=true;note('sent');plan()}
function reset(){const b=sample(briefScene);$('ref').value=b.ref;for(let k of keys)$(k).value=b[k]/1000;edit()}
function setBrief(name){
 briefScene=name;const s=scenes[name]
 press('bayBrief',name==='equipment');press('siteBrief',name==='building')
 text('briefTitle',s.title);text('recipient',s.recipient);text('briefHelp',s.help);text('planTitle',s.plan)
 for(let [i,k] of keys.entries())text(k+'Label',s.inputs[i]+' (m)')
 reset()
}
$('spec').oninput=edit;$('reset').onclick=reset
$('bayBrief').onclick=()=>setBrief('equipment');$('siteBrief').onclick=()=>setBrief('building')
$('spec').onsubmit=e=>{
 e.preventDefault()
 try{issued={...draft(),request:uid()};save('Brief-'+issued.request+'.json',issued)
 note('sent','Request '+issued.request+' created. Keep this exact file. A new download creates a different request.','good');$('use').hidden=false}
 catch{plan()}
}
let V=[],F=[],b=sample(scene),demo=true,rev=false,flat=false,raw='',filename='',loading=0,job=0,checkJob=0,handoverJob=0,model,proof,eligible=false,opened=false
// Shows the stage of a running job. A stage of unknown length gets a clock.
function track(id,bar,prefix=''){
 const start=performance.now();let label='Starting',value=null
 const show=()=>{
  note(id,prefix+label+(value===null?' · '+Math.round((performance.now()-start)/1000)+' s':''))
  if(bar&&value===null)$(bar).removeAttribute('value');else if(bar)$(bar).value=value
 }
 const timer=setInterval(show,1000);show()
 return {tell(...x){[label,value]=Proof.status(...x);show()},end(){clearInterval(timer)}}
}
function invalidate(){
 job++;Proof.stop('supplier');model=proof=null;eligible=opened=false
 for(let k of ['bound','ready','progress','cancel'])$(k).hidden=true
 $('mid').value='';$('bind').disabled=$('copyBrief').disabled=true;$('bind').hidden=false
 $('prove').disabled=true;text('copy','Copy ID');note('info');note('openingState')
 $('skip').checked=false;$('skipRow').hidden=false
}
function visualize(){
 if(!b||!V.length)return
 paint($('modelCanvas'),b,V,F,{scene,demo,plan:flat})
 press('iso',!flat);press('flat',flat)
}
function update(){
 invalidate()
 $('versions').hidden=!demo;$('fix').hidden=true;$('modelCanvas').hidden=true
 press('first',!rev);press('second',rev);press('bayDemo',demo&&scene==='equipment');press('siteDemo',demo&&scene==='building')
 text('fix',scenes[scene].fix)
 text('refName',b?b.ref:'Brief required');text('modelName',demo?scenes[scene].model+' · Rev '+(rev?'B':'A'):filename||'Load a model')
 text('subtitle',b?scenes[scene].space+' '+size(b)+' · '+(demo?scenes[scene].detail:'Request '+b.request):'Choose the original brief below.')
 text('summary','');text('metrics','');text('state','Awaiting input');note('advice')
 $('copyBrief').disabled=!b
 if(!b||!V.length){note('advice','Select a brief and an OBJ below to start the local check.');return}
 $('modelCanvas').hidden=false;visualize()
 const failures=[]
 const range=Proof.fits(V,b)
 for(let [j,[k,sign,cap]] of Proof.envelope(b).entries()){
  let peak=-Infinity
  for(const p of V)peak=Math.max(peak,p[k]*sign)
  const delta=cap/1000-peak,bound=j===0?0:(k===0?b.width:b.depth)/2000
  const value=j===0?peak:bound-peak,target=j===0?cap/1000:bound-cap/1000
  const ok=delta>=-1e-9
  metric($('metrics'),names()[j]+' '+(j===0?'≤ ':'≥ ')+fmt(target),(ok?'✓ ':'× ')+fmt(value),ok?'':'fail')
  if(!ok)failures.push(names()[j].replace(/ \(.*/,'')+(j?' short by ':' exceeds the limit by ')+(-delta<.001?'<1 mm':fmt(-delta)))
 }
 text('state',failures.length?'Revision needed':'All five limits met')
 text('summary',V.length.toLocaleString('en')+' vertices · '+F.length.toLocaleString('en')+' triangles · Local preview only')
 note('advice',failures.length?failures.join('. ')+'.':'Within the brief. Generate a proof to share the result.',(failures.length?'error':'good'))
 $('fix').hidden=!demo||rev
 eligible=!failures.length&&range&&V.length<=Proof.max
 $('bind').disabled=!eligible
 if(!eligible)note('info',failures.length?'Resolve the highlighted limits first.':!range?Proof.reach:'Local check only. Proofs support up to '+Proof.max.toLocaleString('en')+' vertices.','error')
}
function showDemo(ok,name=scene){
 scene=name;loading++;b=sample(scene);demo=true;rev=ok;flat=false;filename=raw='';V=demoModel(scene,ok);F=[]
 for(let i=0;i<V.length;i+=8)for(const [a,c,d,e] of [[0,1,2,3],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]])F.push([i+a,i+c,i+d],[i+a,i+d,i+e])
 $('requestFile').value=$('obj').value='';note('loadError');update()
}
$('first').onclick=$('demo').onclick=()=>showDemo(false)
$('second').onclick=$('fix').onclick=()=>showDemo(true)
$('bayDemo').onclick=()=>showDemo(false,'equipment');$('siteDemo').onclick=()=>showDemo(false,'building')
$('iso').onclick=()=>{flat=false;visualize()};$('flat').onclick=()=>{flat=true;visualize()}
$('copyBrief').onclick=()=>save('Brief-'+b.request+'.json',b)
let ownBrief=null
$('use').onclick=()=>{ownBrief=issued;scene=briefScene;$('requestFile').value='';loadInputs()}
async function json(file,max){if(!file||file.size>max)throw Error();return JSON.parse(await file.text())}
async function loadInputs(){
 const v=++loading
 demo=false;b=null;V=[];F=[];filename='';note('loadError');update()
 try{
  const request=$('requestFile').files[0],file=$('obj').files[0]
  const chosen=request?Proof.brief(await json(request,2048)):ownBrief
  if(v!==loading)return
  if(!chosen){note('loadError','Select your original brief or create one in step 01.');return}
  b=chosen;update()
  if(!file)return
  if(file.size>12000000)throw Error('OBJ exceeds 12 MB.')
  const data=await file.text()
  if(v!==loading)return
  ;[V,F]=parseOBJ(data,Number($('unit').value),$('up').value);filename=file.name;update()
 }catch(e){if(v===loading){V=[];F=[];update();note('loadError',b?e.message:'Invalid request. Select a ProofBIM brief JSON.','error')}}
}
for(let k of ['requestFile','obj','unit','up'])$(k).onchange=loadInputs
$('bind').onclick=async()=>{
 if(!eligible)return
 const t=++job,run=track('info','progress')
 $('bind').disabled=true;$('progress').hidden=$('cancel').hidden=false
 try{
  const m=await Proof.register(V,F,run.tell)
  if(t!==job)return
  model=m;$('mid').value=m.id;$('bind').hidden=true;$('bound').hidden=false;$('saveModel').hidden=!demo;note('info')
 }catch(e){if(t===job){note('info','Unable to create ID. '+(e.message||'Use HTTPS in a modern browser.'),'error');$('bind').disabled=false}}
 finally{run.end();if(t===job)$('progress').hidden=$('cancel').hidden=true}
}
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(model.id);text('copy','Copied ✓')}catch{$('mid').select()}}
// Proving starts only after the opening file is downloaded or explicitly skipped.
const allowProof=()=>{$('prove').disabled=!(opened||$('skip').checked)}
$('saveOpening').onclick=()=>{
 if(!model)return
 save('PRIVATE-opening-'+model.id.slice(0,12)+'.json',Proof.opening(model))
 opened=true;$('skip').checked=false;$('skipRow').hidden=true;allowProof()
 note('openingState','Download started. Check that the file is saved, then store it with the original OBJ.','good')
}
$('skip').onchange=()=>{allowProof();note('openingState',$('skip').checked?'Without the opening file, this ID can never be checked at handover.':'','error')}
$('saveModel').onclick=()=>save('Demo-'+scene+'-Rev-'+(rev?'B':'A')+'.obj',exportOBJ(V,F))
const exportOBJ=(V,F)=>['# Fictional ProofBIM demo. Metres, Z up.',...V.map(p=>'v '+p.map(n=>n.toFixed(3)).join(' ')),...F.map(t=>'f '+t.map(i=>i+1).join(' '))].join('\n')+'\n'
$('cancel').onclick=()=>{job++;Proof.stop('supplier');$('progress').hidden=$('cancel').hidden=true;$('bind').disabled=!eligible;if(model)allowProof();note('info','Cancelled.')}
$('prove').onclick=async()=>{
 if(!model||!eligible||!(opened||$('skip').checked))return
 const t=++job,start=performance.now(),run=track('info','progress')
 $('ready').hidden=true;proof=null;$('prove').disabled=true;$('progress').hidden=$('cancel').hidden=false
 try{
  const result=await Proof.issue(model,b,(...x)=>{
   if(t!==job)throw Error()
   run.tell(...x)
  })
  if(t!==job)return
  proof=result;$('ready').hidden=false
  note('info','Proof generated in '+((performance.now()-start)/1000).toFixed(1)+' s · '+Math.ceil(JSON.stringify(proof).length/1024)+' KiB. Verification pending.','good')
 }catch(e){if(t===job)note('info','Unable to generate proof. '+(e.message||'Check the model and limits.'),'error')}
 finally{run.end();if(t===job){allowProof();$('progress').hidden=$('cancel').hidden=true}}
}
$('save').onclick=()=>save('Proof-'+model.id.slice(0,12)+'.json',proof)
const waiting=$('receipt').innerHTML
function clearResult(){
 checkJob++;Proof.stop('verify');$('receipt').innerHTML=waiting;$('print').hidden=$('verifyCancel').hidden=true;$('verifyBtn').disabled=false;note('message')
}
$('reviewForm').oninput=clearResult;$('verifyCancel').onclick=()=>{clearResult();note('message','Cancelled.')};$('clear').onclick=()=>{$('reviewForm').reset();clearResult()}
async function verify(trial){
 clearResult();const t=checkJob
 const run=track('message',null,trial?'Same-session test · ':'')
 $('verifyBtn').disabled=true;$('verifyCancel').hidden=false
 try{
  const brief=trial?b:Proof.brief(await json($('original').files[0],2048))
  const id=trial?model.id:$('expected').value
  const p=trial?proof:await json($('proofFile').files[0],10000000)
  if(t!==checkJob)return
  await Proof.review(p,id,brief,(...x)=>{
   if(t!==checkJob)throw Error()
   run.tell(...x)
  })
  if(t!==checkJob)return
  note('message',trial?'Verified using the current session. For independent review, use the original brief and a separately agreed ID.':'Proof verified for this request and model ID. Keep the ID for handover.','good')
  const el=$('receipt')
  el.innerHTML='<h2>✓ Five limits verified</h2><p></p>'
  el.querySelector('p').textContent=trial?'Same-session test · ID supplied by the model workspace':'File verification · ID supplied by reviewer'
  metric(el,'Project',brief.ref);metric(el,scenes[scene].space,size(brief));metric(el,'Vertices',Proof.vertices(p))
  for(let [i,k] of ['height','east','west','north','south'].entries())metric(el,names()[i],(i?'≥ ':'≤ ')+fmt(brief[k]/1000))
  for(let [k,value] of [['Request',brief.request],['Model ID',id],['Brief SHA-256',p.request],['Local check time (UTC)',new Date().toISOString()]]){
   const x=document.createElement('code');x.textContent=k+' · '+value;x.style.marginTop='12px';el.append(x)
  }
  const warning=document.createElement('p');warning.className='muted';warning.textContent='Experimental check of committed millimetre coordinates. Z must also be within RANGE_NOTE. No assessment of completeness, orientation or legal compliance. This printout is unsigned. Recheck the proof files independently.';el.append(warning)
  $('print').hidden=false
 }catch(e){if(t===checkJob)note('message',e.unavailable?'No result. The proof was not checked. '+e.message:'Verification failed. '+(Proof.legacy?'':(e instanceof SyntaxError?'':e.message||'')+' ')+'Check the original brief, registered model ID and proof file.','error')}
 finally{run.end();if(t===checkJob){$('verifyBtn').disabled=false;$('verifyCancel').hidden=true}}
}
$('reviewForm').onsubmit=e=>{e.preventDefault();verify(false)}
$('preview').onclick=()=>{$('reviewForm').reset();location.hash='verify';verify(true)}
$('print').onclick=()=>window.print()
// Handover: recompute the agreed ID from the delivered OBJ and its opening file.
const emptyHandover=$('handoverReceipt').innerHTML
const units={'1':'Metres','.01':'Centimetres','.001':'Millimetres'}
function clearHandover(){
 handoverJob++;Proof.stop('handover');$('handoverReceipt').innerHTML=emptyHandover;$('handoverPrint').hidden=true;$('handoverBtn').disabled=false;note('handoverMessage')
 $('trialSame').disabled=$('trialMoved').disabled=!model
 text('trialText',model?'Uses the model and opening from step 02 in this session.':'Create a model ID in step 02 first. Then you can test a match and a mismatch here.')
}
$('handoverForm').oninput=clearHandover;$('handoverClear').onclick=()=>{$('handoverForm').reset();clearHandover()}
async function sha256(file){
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()))
 return Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('')
}
async function checkHandover(trial){
 clearHandover();const t=handoverJob
 $('handoverBtn').disabled=true;note('handoverMessage','Recomputing the model ID…')
 // Let the message appear before the calculation starts.
 await new Promise(done=>setTimeout(done,20))
 try{
  let points,faces,secret,agreed,source
  if(trial){
   points=V.map(p=>[...p]);faces=F;agreed=model.id
   if(trial==='moved')points[points.length-1][2]-=.001
   secret=JSON.parse(JSON.stringify(Proof.opening(model)))
   source=[['Delivered model','Same-session test'+(trial==='moved'?' · last vertex lowered by 1 mm':'')]]
  }else{
   const file=$('delivered').files[0],scale=$('deliveredUnit').value,axis=$('deliveredUp').value
   agreed=$('agreed').value
   if(!file)throw Error('Select the delivered OBJ.')
   if(file.size>12000000)throw Error('OBJ exceeds 12 MB.')
   try{secret=await json($('openingFile').files[0],65536)}catch{throw Error('Invalid opening file: not a readable ProofBIM JSON.')}
   ;[points,faces]=parseOBJ(await file.text(),Number(scale),axis)
   source=[['Delivered model',file.name],['Units',units[scale]],['Up axis',axis],['OBJ SHA-256',await sha256(file)]]
  }
  const result=await Proof.handover(points,faces,secret,agreed,(...x)=>{if(t===handoverJob)note('handoverMessage',Proof.status(...x)[0])})
  if(t!==handoverJob)return
  showHandover(result,agreed,points,faces,source,trial)
 }catch(e){if(t===handoverJob)note('handoverMessage','No result. '+(e.message||'Check the inputs.'),'error')}
 finally{if(t===handoverJob)$('handoverBtn').disabled=false}
}
function showHandover(result,agreed,points,faces,source,trial){
 const el=$('handoverReceipt'),title=document.createElement('h2'),lead=document.createElement('p')
 el.innerHTML=''
 title.textContent=result.match?'✓ Match':'× Mismatch';title.className=result.match?'':'fail'
 lead.textContent=(trial?'Same-session test, not an independent check. ':'')+(result.match?'The delivered model reproduces the agreed model ID.':'The delivered model does not reproduce the agreed model ID.')
 el.append(title,lead)
 for(const [k,v] of source)if(!k.includes('SHA'))metric(el,k,v)
 metric(el,'Vertices',points.length+(points.length===result.expected?'':' · opening file expects '+result.expected),points.length===result.expected?'':'fail')
 metric(el,'Triangles',faces.length)
 const code=(k,v)=>{const x=document.createElement('code');x.textContent=k+' · '+v;x.style.marginTop='12px';el.append(x)}
 code('Agreed model ID',agreed)
 code('Recomputed model ID',result.id||'Not computed because the vertex count differs')
 if(result.hint)code('The opening file names another model ID',result.hint)
 for(const [k,v] of source)if(k.includes('SHA'))code(k,v)
 code('Local check time (UTC)',new Date().toISOString())
 if(!result.match){
  const why=document.createElement('p');why.className='note error'
  why.textContent=result.hint?'The opening file belongs to a different model ID. Ask for the file saved with the agreed ID.':'Possible causes: a vertex or face changed, the wrong units or up axis, a different OBJ export, or the wrong opening file.'
  el.append(why)
 }
 const limits=document.createElement('p');limits.className='muted'
 limits.textContent='Experimental, unaudited check. Coordinates are compared after rounding to millimetres. A match does not prove that the physical product was built to this model, or that the model is complete. This printout is unsigned.'
 el.append(limits)
 note('handoverMessage',result.match?'The IDs match.':'The IDs do not match.',result.match?'good':'error')
 $('handoverPrint').hidden=false
}
$('handoverForm').onsubmit=e=>{e.preventDefault();return checkHandover()}
$('trialSame').onclick=()=>model&&checkHandover('same')
$('trialMoved').onclick=()=>model&&checkHandover('moved')
$('handoverPrint').onclick=()=>window.print()
function route(){
 const pages=['brief','model','verify','handover'],shown=Proof.legacy?pages.slice(2):pages,current=shown.includes(location.hash.slice(1))?location.hash.slice(1):shown[0]
 for(const id of pages)$(id).hidden=id!==current
 for(const link of document.querySelectorAll('.tabs a'))link.toggleAttribute('aria-current',link.hash==='#'+current)
 text('heading',{brief:'Create a brief',model:'Check a model',verify:'Review a proof',handover:'Check the delivered model'}[current])
 if(current==='model')visualize()
 if(current==='brief')plan()
 if(current!=='verify')clearResult()
 clearHandover()
 window.scrollTo(0,0)
}
window.onhashchange=route;window.onresize=()=>{if(!$('model').hidden)visualize();if(!$('brief').hidden)plan()}
setBrief(briefScene);showDemo(false);route()
