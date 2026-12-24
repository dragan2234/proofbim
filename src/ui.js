function saveJSON(name,data){
 const a=document.createElement('a');a.download=name
 a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
let model=null,artifact=null,job=0
const say=s=>$('msg').textContent=s
function invalidate(full=true){
 job++;artifact=null;$('progress').hidden=$('cancel').hidden=true
 $('quick').disabled=!report||V.length>256||!report.pass
 $('idrow').hidden=full||!model
 $('download').disabled=true;$('pin').disabled=false
 if(full){model=null;$('identity').value='';$('secret').disabled=true}
 $('generate').disabled=!model||!report?.pass
 say(model?'ID ostaje isti. Generiši dokaz za izabrane uslove.':'Napravi ID za prikazani model.')
}
async function bindModel(file){
 invalidate();const id=job
 try{
 if(!report)throw Error('Prvo proveri model i parametre.')
 if(file&&file.size>60000)throw Error('Prevelik fajl.')
 const prev=file?JSON.parse(await file.text()):undefined
 if(id!==job)return
 say('Računam ID…')
 const result=await Proof.commit(V,F,prev)
 if(id!==job)return
 if(file&&result.id!==prev.id)throw Error('Izabrani model se ne poklapa sa sačuvanim ID-jem.')
 model=result;$('idrow').hidden=false;$('identity').value=model.id;$('secret').disabled=false;$('generate').disabled=!report.pass
 say('ID je spreman. Sačuvaj ga pre generisanja dokaza.')
 }catch(e){if(job===id)say(e.message)}
}
$('identity').onclick=e=>e.target.select()
$('pin').onclick=()=>bindModel()
$('restore').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)bindModel(f)}
$('secret').onclick=()=>saveJSON('PRIVATE-opening.json',{format:model.format,id:model.id,salt:model.salt,r:model.r.map(v=>v.toString(16).padStart(64,'0'))})
function progressLabel(i,n){
 const size=n/5,side=Math.floor((i-1)/size)
 return ['visina','desno','levo','gore','dole'][side]+' · '+((i-1)%size+1)+' / '+size
}
async function generate(auto){
 invalidate(false);const id=job
 try{
 if(!report?.pass||!model)throw Error('Proveri ulaz.')
 const h=Math.round(num('height')*1000),d=Math.round(num('inset')*1000)
 if(Math.abs(h-num('height')*1000)>1e-7)throw Error('Limit mora biti u celim milimetrima.')
 $('generate').disabled=$('quick').disabled=true
 $('progress').max=auto?2:1;$('progress').value=0
 $('progress').hidden=$('cancel').hidden=false
 const t=performance.now()
 const result=await Proof.prove(model,h,d,(i,n)=>{if(job!==id)throw Error('Prekinuto');$('progress').value=i/n;say('Generisanje · '+progressLabel(i,n))})
 if(job!==id)return
 if(auto){
  await Proof.verify(result,model.id,h,d,(i,n)=>{
   if(job!==id)throw Error('Prekinuto')
   $('progress').value=1+i/n;say('Provera · '+progressLabel(i,n))
  })
  if(job!==id)return
 }
 artifact=result;$('download').disabled=false
 say((auto?'✓ Svih pet uslova je potvrđeno · kota ≤ ':'Dokaz je generisan · ')+h/1000+' m · odmak ≥ '+d/1000+' m · '+((performance.now()-t)/1000).toFixed(1)+' s · '+Math.ceil(JSON.stringify(result).length/1024)+' KiB.')
 }catch(e){if(job===id)say(e.message)}finally{if(job===id){$('generate').disabled=!model||!report?.pass;$('progress').hidden=$('cancel').hidden=true;$('quick').disabled=!report||V.length>256||!report.pass}}
}
$('download').onclick=()=>saveJSON('ProofBIM-'+model.id.slice(0,8)+'.json',artifact)
$('generate').onclick=()=>generate(false)
$('quick').onclick=async()=>{
 if(!model){
  const expected=job+1
  await bindModel()
  if(job!==expected||!model)return
 }
 await generate(true)
}
$('cancel').onclick=()=>{invalidate(false);say('Postupak prekinut.')}
$('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText(model.id);$('copy').textContent='Kopirano ✓';setTimeout(()=>$('copy').textContent='Kopiraj ID',1500)}
 catch{$('identity').select();say('ID je označen. Kopiraj ga ručno.')}
}
