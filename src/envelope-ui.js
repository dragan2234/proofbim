const xyz=['X','Y','Z'],mm=n=>n.toLocaleString('en',{maximumFractionDigits:3})+' mm',many=(n,x,xs=x+'s')=>n.toLocaleString('en')+' '+(n===1?x:xs)
const sample=()=>({format:Envelope.kind,unit:'mm',ref:'Data hall 2 / Bay 07',request:'c001cafe0123456789abcdef01234567',boxes:[
 {min:[-1650,-450,0],max:[1250,850,2150]},{min:[-1450,-300,2050],max:[450,700,2450]},{min:[450,-150,2050],max:[1200,550,2750]}]})
const dims=b=>b.max.map((v,k)=>(v-b.min[k]).toLocaleString('en')).join(' × ')+' mm'
const overall=list=>dims({min:xyz.map((_,k)=>Math.min(...list.map(b=>b.min[k]))),max:xyz.map((_,k)=>Math.max(...list.map(b=>b.max[k])))})
const make=(tag,props={},...inside)=>{const x=Object.assign(document.createElement(tag),props);x.append(...inside);return x}
// 01 Envelope. The form always holds the current envelope. `env` is null while it is invalid.
let env=null,shown=0,boxPlan=false
const cell=(i,side,k)=>'box'+i+side+k
for(let i=0;i<Envelope.maxBoxes;i++){
 const grid=make('div',{className:'trio'},make('span'),...xyz.map(x=>make('b',{textContent:x})))
 for(const [side,word] of [['min','From'],['max','To']])grid.append(make('span',{textContent:word}),...xyz.map((x,k)=>{
  const n=make('input',{type:'number',step:'1',min:'-100000',max:'100000',required:true,id:cell(i,side,k)});n.setAttribute('aria-label','Box '+(i+1)+' '+word.toLowerCase()+' '+x+' in millimetres');return n
 }))
 $('boxList').append(make('fieldset',{className:'box',id:'boxRow'+i,hidden:true},make('div',{className:'tools'},make('h3',{textContent:'Box '+(i+1)}),make('button',{type:'button',className:'btn',id:'drop'+i,textContent:'Remove'})),grid))
}
function fill(list){
 shown=list.length
 for(let i=0;i<Envelope.maxBoxes;i++){
  $('boxRow'+i).hidden=$('boxRow'+i).disabled=i>=shown
  if(i<shown)for(const side of ['min','max'])for(const k of [0,1,2])$(cell(i,side,k)).value=String(list[i][side][k])
  $('drop'+i).disabled=shown===1
 }
 $('addBox').disabled=shown===Envelope.maxBoxes
}
// An empty or unreadable field becomes NaN, which the envelope check rejects.
const typed=()=>Array.from({length:shown},(_,i)=>Object.fromEntries(['min','max'].map(side=>[side,[0,1,2].map(k=>{const t=String($(cell(i,side,k)).value).trim();return t===''?NaN:Number(t)})])))
function change(){
 try{env=Envelope.read({format:Envelope.kind,unit:'mm',ref:String($('ref').value).trim(),request:String($('request').value).trim(),boxes:typed()});note('boxError')}
 catch(e){env=null;note('boxError',e.message,'error')}
 $('saveEnvelope').disabled=$('saveBoxes').disabled=!env
 text('overall',env?overall(env.boxes):'Check the boxes');$('sizes').innerHTML=''
 if(env)env.boxes.forEach((b,i)=>metric($('sizes'),'Box '+(i+1),dims(b)))
 drawBoxes();inspect()
}
function drawBoxes(){
 $('boxCanvas').hidden=!env;press('boxIso',!boxPlan);press('boxPlan',boxPlan)
 if(env)drawEnvelope($('boxCanvas'),{boxes:env.boxes,plan:boxPlan})
}
function useEnvelope(e){$('ref').value=e.ref;$('request').value=e.request;fill(e.boxes);change()}
$('editor').oninput=change;$('editor').onsubmit=e=>e.preventDefault()
$('boxIso').onclick=()=>{boxPlan=false;drawBoxes()};$('boxPlan').onclick=()=>{boxPlan=true;drawBoxes()}
$('newRequest').onclick=()=>{$('request').value=uid();change()}
$('addBox').onclick=()=>{
 const list=typed(),last=list.at(-1);if(shown===Envelope.maxBoxes)return
 // The new box starts on top of the last one and overlaps it by 100 mm.
 const ok=[...last.min,...last.max].every(Number.isFinite),z=last.max[2]-100
 fill([...list,ok?{min:[last.min[0],last.min[1],z],max:[last.max[0],last.max[1],z+500]}:{min:[0,0,0],max:[1000,1000,1000]}]);change()
}
for(let i=0;i<Envelope.maxBoxes;i++)$('drop'+i).onclick=()=>{if(shown>1){fill(typed().filter((_,j)=>j!==i));change()}}
$('resetBoxes').onclick=()=>{$('openEnvelope').value='';note('openNote');useEnvelope(sample())}
$('openEnvelope').onchange=async()=>{
 const file=$('openEnvelope').files[0];if(!file)return
 try{useEnvelope(Envelope.read(await json(file,8192)));note('openNote','Loaded '+file.name+'.','good')}
 catch(e){note('openNote','Not loaded. '+(e instanceof SyntaxError||!e.message?'Select a ProofBIM envelope JSON.':e.message),'error')}
}
$('saveEnvelope').onclick=()=>env&&save('Envelope-'+env.request.slice(0,8)+'.json',env)
$('saveBoxes').onclick=()=>env&&save('Envelope-'+env.request.slice(0,8)+'.obj',Envelope.obj(env))
// 02 Private model. Nothing from this step is shown in the customer check.
let V=[],F=[],fit=null,filename='',flat=false,loading=0,job=0,checkJob=0,model=null,proof=null
const track=(...x)=>tracker(Envelope.status,...x)
const usable=()=>!!(env&&fit?.ok&&fit.part.points.length<=Envelope.max)
function invalidate(){
 job++;Envelope.stop('supplier');model=proof=null
 for(const k of ['bound','ready','progress','cancel'])$(k).hidden=true
 $('mid').value='';$('bind').hidden=false;$('bind').disabled=!usable();$('prove').disabled=false;text('copy','Copy ID');note('info')
}
function visualize(){
 press('iso',!flat);press('flat',flat);$('modelCanvas').hidden=!env||!fit
 if(env&&fit)drawEnvelope($('modelCanvas'),{boxes:env.boxes,points:fit.points,faces:F,rejected:fit.rejected,outside:fit.outside,plan:flat})
}
const advice=r=>[
 r.outside.length&&many(r.outside.length,'vertex is','vertices are')+' outside every box, by up to '+mm(r.furthest)+'. Enlarge or add a box, or revise the model.',
 r.crossing&&many(r.crossing,'triangle crosses','triangles cross')+' between boxes, so no single box holds all three corners. Overlap the boxes there, or split the mesh.',
 'Nothing was moved or cut.'].filter(Boolean).join(' ')
// Splits the model again after every change of the envelope or the file.
function inspect(){
 fit=env&&V.length?Envelope.split(V,F,env.boxes):null;invalidate()
 text('modelName',filename||'Load a model');text('subtitle',env?'Envelope '+env.ref+' · '+many(env.boxes.length,'box','boxes'):'The envelope in step 01 is not valid yet.')
 $('metrics').innerHTML='';text('summary','');note('advice');visualize()
 if(!fit){text('state','Awaiting input');note('advice',env?'Select an OBJ below to start the local check.':'Correct the envelope in step 01 first.');return}
 text('state',fit.ok?'Fits the envelope':'Does not fit')
 text('summary',many(V.length,'vertex','vertices')+' · '+many(F.length,'triangle')+' · Local preview only')
 if(fit.ok){
  fit.counts.forEach((n,i)=>metric($('metrics'),'Part in box '+(i+1),many(n,'vertex','vertices')))
  metric($('metrics'),'Copies of shared vertices',String(fit.copies));if(fit.loose)metric($('metrics'),'Loose vertices, also checked',String(fit.loose))
 }else{
  metric($('metrics'),'Vertices outside every box',String(fit.outside.length),fit.outside.length?'fail':'')
  metric($('metrics'),'Triangles in no single box',String(fit.rejected.length),fit.rejected.length?'fail':'')
 }
 xyz.forEach((x,k)=>metric($('metrics'),'Model '+x+' range',fit.points.reduce((a,p)=>Math.min(a,p[k]),Infinity).toLocaleString('en')+' to '+mm(fit.points.reduce((a,p)=>Math.max(a,p[k]),-Infinity))))
 metric($('metrics'),'Largest rounding',fit.rounding<1e-6?'None':mm(Math.max(.001,fit.rounding)))
 note('advice',fit.ok?'Every triangle lies in one box. Generate a proof to share the result without the model.':advice(fit),fit.ok?'good':'error')
 if(fit.ok&&!usable())note('info','Local check only. Proofs support up to 2,048 vertices and this model has '+fit.part.points.length.toLocaleString('en')+' after copying.','error')
}
async function loadModel(){
 const t=++loading,file=$('obj').files[0];if(!file)return
 V=[];F=[];filename='';note('loadError');inspect()
 try{
  if(file.size>12000000)throw Error('OBJ exceeds 12 MB.')
  const data=await file.text();if(t!==loading)return
  ;[V,F]=parseOBJ(data,Number($('unit').value),$('up').value);filename=file.name;inspect()
 }catch(e){if(t===loading){V=[];F=[];inspect();note('loadError',e.message,'error')}}
}
for(const k of ['obj','unit','up'])$(k).onchange=loadModel
$('iso').onclick=()=>{flat=false;visualize()};$('flat').onclick=()=>{flat=true;visualize()}
$('bind').onclick=async()=>{
 if(!usable())return
 const t=++job,run=track('info','progress');$('bind').disabled=true;$('progress').hidden=$('cancel').hidden=false
 try{
  const m=await Envelope.register(fit.part,run.tell);if(t!==job)return
  model=m;$('mid').value=m.id;$('bind').hidden=true;$('bound').hidden=false;note('info')
 }catch(e){if(t===job){note('info','Unable to create ID. '+(e.message||'Use HTTPS in a modern browser.'),'error');$('bind').disabled=false}}
 finally{run.end();if(t===job)$('progress').hidden=$('cancel').hidden=true}
}
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(model.id);text('copy','Copied ✓')}catch{$('mid').select()}}
$('cancel').onclick=()=>{job++;Envelope.stop('supplier');$('progress').hidden=$('cancel').hidden=true;$('bind').disabled=!usable();$('prove').disabled=false;note('info','Cancelled.')}
$('prove').onclick=async()=>{
 if(!model||!usable()||$('prove').disabled)return
 const t=++job,run=track('info','progress');$('ready').hidden=true;proof=null;$('prove').disabled=true;$('progress').hidden=$('cancel').hidden=false
 try{
  const {file,ms}=await Envelope.issue(model,env,run.tell);if(t!==job)return
  proof=file;$('ready').hidden=false;note('info','Proof generated in '+(ms/1000).toFixed(2)+' s · '+Math.ceil(JSON.stringify(proof).length/1024)+' KiB.','good')
 }catch(e){if(t===job)note('info','Unable to generate proof. '+(e.message||'Check the model and envelope.'),'error')}
 finally{run.end();if(t===job){$('prove').disabled=false;$('progress').hidden=$('cancel').hidden=true}}
}
$('save').onclick=()=>proof&&save('Proof-'+model.id.slice(0,12)+'.json',proof)
// 03 Customer check. It draws and reads only the envelope file, never the model above.
let given=null,opening=0
const waiting=$('receipt').innerHTML
function clearResult(){checkJob++;Envelope.stop('verify');$('receipt').innerHTML=waiting;$('print').hidden=$('verifyCancel').hidden=true;$('verifyBtn').disabled=false;note('message')}
function showEnvelope(e){
 given=e;$('checkCanvas').hidden=!e;text('envelopeName',e?e.ref:'No envelope yet')
 text('envelopeText',e?many(e.boxes.length,'box','boxes')+' · '+overall(e.boxes)+' overall · Request '+e.request:'Load the envelope JSON to see it here.');drawGiven()
}
function drawGiven(){if(given)drawEnvelope($('checkCanvas'),{boxes:given.boxes})}
$('reviewForm').oninput=clearResult
$('original').onchange=async()=>{
 const t=++opening;clearResult();showEnvelope(null);const file=$('original').files[0];if(!file)return
 try{const e=Envelope.read(await json(file,8192));if(t===opening)showEnvelope(e)}
 catch(e){if(t===opening)note('message','Not a valid envelope. '+(e instanceof SyntaxError||!e.message?'Select a ProofBIM envelope JSON.':e.message),'error')}
}
$('clear').onclick=()=>{opening++;$('reviewForm').reset();clearResult();showEnvelope(null)}
$('verifyCancel').onclick=()=>{clearResult();note('message','Cancelled.')}
async function verify(trial){
 clearResult();const t=checkJob,run=track('message',null,trial?'Same-session test · ':'')
 $('verifyBtn').disabled=true;$('verifyCancel').hidden=false
 try{
  const e=trial?trial.envelope:Envelope.read(await json($('original').files[0],8192)),id=trial?trial.id:String($('expected').value).trim(),p=trial?trial.proof:await json($('proofFile').files[0],100000)
  if(t!==checkJob)return
  showEnvelope(e)
  const r=await Envelope.review(p,id,e,run.tell);if(t!==checkJob)return
  note('message',trial?'Verified with this session’s files. For an independent check, use the files and the ID you received.':'Proof verified for this envelope and model ID. Keep the ID for handover.','good')
  const el=$('receipt');el.innerHTML='';el.append(make('h2',{textContent:'✓ Proof verified'}),make('p',{textContent:(trial?'Same-session test. ':'')+'Every committed vertex of the private model lies inside its box of this envelope.'}))
  metric(el,'Project',e.ref);metric(el,'Envelope',many(e.boxes.length,'box','boxes'));metric(el,'Vertices','Up to '+r.most.toLocaleString('en')+' · exact number stays private')
  for(const [k,v] of [['Request',e.request],['Model ID',id],['Envelope SHA-256',r.digest],['Local check time (UTC)',new Date().toISOString()]]){const x=make('code',{textContent:k+' · '+v});x.style.marginTop='12px';el.append(x)}
  el.append(make('p',{className:'muted',textContent:'Experimental, unaudited check of committed vertices in whole millimetres. Hidden faces are first checked at handover. This printout is unsigned.'}))
  $('print').hidden=false
 }catch(e){if(t===checkJob){
  const why=e instanceof SyntaxError||!e.message?'Check the envelope, model ID and proof file.':e.message
  note('message',e.unavailable?'No result. The proof was not checked. '+why:'Verification failed. '+why,'error')
  if(!e.unavailable){$('receipt').innerHTML='';$('receipt').append(make('h2',{className:'fail',textContent:'× Proof not verified'}),make('p',{textContent:'Do not rely on this submission. '+why}))}
 }}finally{run.end();if(t===checkJob){$('verifyBtn').disabled=false;$('verifyCancel').hidden=true}}
}
$('reviewForm').onsubmit=e=>{e.preventDefault();return verify()}
$('preview').onclick=()=>{if(!proof)return;opening++;$('reviewForm').reset();const trial={envelope:env,id:model.id,proof};location.hash='check';return verify(trial)}
$('print').onclick=()=>window.print()
const titles={envelope:'Share the envelope',model:'Check the private model',check:'Check what you received'}
function route(){
 const pages=Object.keys(titles),current=pages.includes(location.hash.slice(1))?location.hash.slice(1):pages[0]
 for(const id of pages)$(id).hidden=id!==current
 for(const link of document.querySelectorAll('.tabs a'))link.toggleAttribute('aria-current',link.hash==='#'+current)
 text('heading',titles[current]);redraw();window.scrollTo(0,0)
}
function redraw(){if(!$('envelope').hidden)drawBoxes();if(!$('model').hidden)visualize();if(!$('check').hidden)drawGiven()}
window.onhashchange=route;window.onresize=redraw
useEnvelope(sample());route()
