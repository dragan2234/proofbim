function saveJSON(name,data){
 const a=document.createElement('a');a.download=name
 a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
let model=null,artifact=null,job=0
const say=s=>$('msg').textContent=s
function invalidate(full=true){
 job++;artifact=null;$('download').disabled=true;$('pin').disabled=false
 if(full){model=null;$('identity').value='';$('secret').disabled=true}
 $('generate').disabled=!model||!report
 say(model?'ID ostaje isti. Generiši dokaz za izabranu kotu.':'Napravi ID za prikazani model.')
}
async function bindModel(file){
 invalidate();const id=job
 try{
 if(!report)throw Error('Prvo proveri model i parametre.')
 if(file&&file.size>50000)throw Error('Prevelik fajl.')
 const prev=file?JSON.parse(await file.text()):undefined
 if(id!==job)return
 say('Računam ID…')
 const result=await Proof.commit(V,F,prev)
 if(id!==job)return
 if(file&&result.id!==prev.id)throw Error('Izabrani model se ne poklapa sa sačuvanim ID-jem.')
 model=result;$('identity').value=model.id;$('generate').disabled=$('secret').disabled=false
 say('ID je spreman. Sačuvaj ga pre generisanja dokaza.')
 }catch(e){if(job===id)say(e.message)}
}
$('identity').onclick=e=>e.target.select()
$('pin').onclick=()=>bindModel()
$('restore').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)bindModel(f)}
$('secret').onclick=()=>saveJSON('PRIVATE-opening.json',{id:model.id,salt:model.salt,r:model.r.map(v=>v.toString(16).padStart(64,'0'))})
$('generate').onclick=async()=>{
 invalidate(false);const id=job
 try{
 if(!report||!model)throw Error('Proveri ulaz.')
 const h=Math.round(num('height')*1000)
 if(Math.abs(h-num('height')*1000)>1e-7)throw Error('Limit mora biti u celim milimetrima.')
 $('generate').disabled=true
 const t=performance.now()
 const result=await Proof.prove(model,h,(i,n)=>{if(job!==id)throw Error('Prekinuto');say('Generisanje · '+i+' / '+n+' temena')})
 if(job!==id)return
 artifact=result;$('download').disabled=false
 say('Dokaz generisan za '+h+' mm · '+((performance.now()-t)/1000).toFixed(1)+' s · '+Math.ceil(JSON.stringify(result).length/1024)+' KiB. Otvori Verifier.html za nezavisnu proveru.')
 }catch(e){if(job===id)say(e.message)}finally{if(job===id)$('generate').disabled=!model}
}
$('download').onclick=()=>saveJSON('ProofBIM-'+model.id.slice(0,8)+'.json',artifact)
