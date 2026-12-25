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
function save(name,obj){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(obj)],{type:'application/json'}))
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
let V=[],F=[],b=sample(scene),demo=true,rev=false,flat=false,raw='',filename='',loading=0,job=0,checkJob=0,model,proof,eligible=false
function invalidate(){
 job++;model=proof=null;eligible=false
 for(let k of ['bound','ready','progress','cancel'])$(k).hidden=true
 $('mid').value='';$('bind').disabled=$('copyBrief').disabled=true;$('bind').hidden=false
 $('prove').disabled=false;text('copy','Copy ID');note('info')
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
 let range=true
 for(let [j,[k,sign,cap,bits]] of Proof.envelope(b).entries()){
  let peak=-Infinity
  for(const p of V){peak=Math.max(peak,p[k]*sign);if(cap-sign*Math.round(p[k]*1000)>=2**bits)range=false}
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
 eligible=!failures.length&&range&&V.length<=256
 $('bind').disabled=!eligible
 if(!eligible)note('info',failures.length?'Resolve the highlighted limits first.':!range?'A vertex is more than 1,048.575 m below the height cap.':'Local check only. Proofs support up to 256 vertices.','error')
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
 const t=++job;$('bind').disabled=true;note('info','Creating model ID…')
 try{
  const m=await Proof.commit(V,F)
  if(t!==job)return
  model=m;$('mid').value=m.id;$('bind').hidden=true;$('bound').hidden=false;note('info')
 }catch{if(t===job){note('info','Unable to create ID. Use HTTPS in a modern browser.','error');$('bind').disabled=false}}
}
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(model.id);text('copy','Copied ✓')}catch{$('mid').select()}}
$('cancel').onclick=()=>{job++;$('progress').hidden=$('cancel').hidden=true;$('prove').disabled=false;note('info','Cancelled.')}
$('prove').onclick=async()=>{
 if(!model||!eligible)return
 const t=++job,start=performance.now()
 $('ready').hidden=true;proof=null;$('prove').disabled=true;$('progress').hidden=$('cancel').hidden=false
 $('progress').value=0;note('info','Generating proof…')
 try{
  const result=await Proof.issue(model,b,(i,n)=>{
   if(t!==job)throw Error()
   $('progress').value=i/n;note('info','Generating · '+names()[Math.floor((i-1)*5/n)]+' · '+Math.round(i*100/n)+'%')
  })
  if(t!==job)return
  proof=result;$('ready').hidden=false
  note('info','Proof generated in '+((performance.now()-start)/1000).toFixed(1)+' s · '+Math.ceil(JSON.stringify(proof).length/1024)+' KiB. Verification pending.','good')
 }catch{if(t===job)note('info','Unable to generate proof. Check the model and limits.','error')}
 finally{if(t===job){$('prove').disabled=false;$('progress').hidden=$('cancel').hidden=true}}
}
$('save').onclick=()=>save('Proof-'+model.id.slice(0,12)+'.json',proof)
const waiting=$('receipt').innerHTML
function clearResult(){
 checkJob++;$('receipt').innerHTML=waiting;$('print').hidden=true;$('verifyBtn').disabled=false;note('message')
}
$('reviewForm').oninput=clearResult;$('clear').onclick=()=>{$('reviewForm').reset();clearResult()}
async function verify(trial){
 clearResult();const t=checkJob
 $('verifyBtn').disabled=true;note('message','Checking submission…')
 try{
  const brief=trial?b:Proof.brief(await json($('original').files[0],2048))
  const id=trial?model.id:$('expected').value
  const p=trial?proof:await json($('proofFile').files[0],10000000)
  if(t!==checkJob)return
  await Proof.review(p,id,brief,(i,n)=>{
   if(t!==checkJob)throw Error()
   note('message',(trial?'Same-session test · ':'')+'Verifying '+names()[Math.floor((i-1)*5/n)]+' · '+Math.round(i*100/n)+'%')
  })
  if(t!==checkJob)return
  note('message',trial?'Verified using the current session. For independent review, use the original brief and a separately agreed ID.':'Proof verified for this request and model ID.','good')
  const el=$('receipt')
  el.innerHTML='<h2>✓ Five limits verified</h2><p></p>'
  el.querySelector('p').textContent=trial?'Same-session test · ID supplied by the model workspace':'File verification · ID supplied by reviewer'
  metric(el,'Project',brief.ref);metric(el,scenes[scene].space,size(brief));metric(el,'Vertices',p.C.length/3)
  for(let [i,k] of ['height','east','west','north','south'].entries())metric(el,names()[i],(i?'≥ ':'≤ ')+fmt(brief[k]/1000))
  for(let [k,value] of [['Request',brief.request],['Model ID',id],['Brief SHA-256',p.request],['Local check time (UTC)',new Date().toISOString()]]){
   const x=document.createElement('code');x.textContent=k+' · '+value;x.style.marginTop='12px';el.append(x)
  }
  const warning=document.createElement('p');warning.className='muted';warning.textContent='Experimental check of committed millimetre coordinates. Z must also be within 1,048.575 m below the cap. No assessment of completeness, orientation or legal compliance. This printout is unsigned. Recheck the proof files independently.';el.append(warning)
  $('print').hidden=false
 }catch{if(t===checkJob)note('message','Verification failed. Check the original brief, registered model ID and proof file.','error')}
 finally{if(t===checkJob)$('verifyBtn').disabled=false}
}
$('reviewForm').onsubmit=e=>{e.preventDefault();verify(false)}
$('preview').onclick=()=>{$('reviewForm').reset();location.hash='verify';verify(true)}
$('print').onclick=()=>window.print()
function route(){
 const current=['brief','model','verify'].includes(location.hash.slice(1))?location.hash.slice(1):'brief'
 for(const id of ['brief','model','verify'])$(id).hidden=id!==current
 for(const link of document.querySelectorAll('.tabs a'))link.toggleAttribute('aria-current',link.hash==='#'+current)
 text('heading',{brief:'Create a brief',model:'Check a model',verify:'Review a proof'}[current])
 if(current==='model')visualize()
 if(current==='brief')plan()
 if(current!=='verify')clearResult()
 window.scrollTo(0,0)
}
window.onhashchange=route;window.onresize=()=>{if(!$('model').hidden)visualize();if(!$('brief').hidden)plan()}
setBrief(briefScene);showDemo(false);route()
