// Page helpers shared by the workspaces.
const $=id=>document.getElementById(id)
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
const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
// Shows the stage of a running job. A stage of unknown length gets a clock.
function tracker(status,id,bar,prefix=''){
 const start=performance.now();let label='Starting',value=null
 const show=()=>{
  note(id,prefix+label+(value===null?' · '+Math.round((performance.now()-start)/1000)+' s':''))
  if(bar&&value===null)$(bar).removeAttribute('value');else if(bar)$(bar).value=value
 }
 const timer=setInterval(show,1000);show()
 return {tell(...x){[label,value]=status(...x);show()},end(){clearInterval(timer)}}
}
async function json(file,max){if(!file||file.size>max)throw Error();return JSON.parse(await file.text())}
const units={'1':'Metres','.01':'Centimetres','.001':'Millimetres'}
async function sha256(file){
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()))
 return Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('')
}
const exportOBJ=(V,F)=>['# Fictional ProofBIM demo. Metres, Z up.',...V.map(p=>'v '+p.map(n=>n.toFixed(3)).join(' ')),...F.map(t=>'f '+t.map(i=>i+1).join(' '))].join('\n')+'\n'
