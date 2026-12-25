 // ProofBIM 0.5 and 0.6 protocol. Kept only to check proofs and openings made with it.
 const schema='ProofBIM/review/v1'
 async function issue(m,b,progress=()=>{}){
  const limits=envelope(b),request=await dig(brief(b)),rows=[]
  check(m.format===format)
  for(const [j,[k,sign,cap,bits]] of limits.entries()){
   const z=axis(m.xyz,k).map(x=>sign*x),r=axis(m.r,k).map(x=>BigInt(sign)*x)
   rows.push(await proveAxis({z,r},cap,step(progress,j),bits,[schema,request,m.id,j]))
  }
  return {format:schema,request,mesh:m.mesh,C:m.C,rows}
 }
 async function review(p,id,b,progress=()=>{}){
  const limits=envelope(b),request=await dig(brief(b))
  check(p&&p.format===schema&&p.request===request&&Array.isArray(p.C)&&p.C.length%3===0)
  count(p.C.length/3)
  check(p.C.every(x=>typeof x==='string'&&/^0[23][a-f0-9]{64}$/.test(x)))
  check(Array.isArray(p.rows)&&p.rows.length===5&&typeof p.mesh==='string'&&/^[a-f0-9]{64}$/.test(p.mesh))
  check(id===await modelID(p.mesh,p.C))
  for(const [j,[k,sign,cap,bits]] of limits.entries()){
   const C=axis(p.C,k).map(x=>sign===1?x:point(x).negate().toHex())
   await verifyAxis(C,p.rows[j],[schema,request,id,j],cap,step(progress,j),bits)
  }
  return true
 }
 const status=(i,n)=>['Limit '+(Math.floor((i-1)*5/n)+1)+' of 5 · '+Math.round(i*100/n)+'%',i/n]
 const fits=(V,b)=>envelope(b).every(([k,sign,cap,bits])=>V.every(p=>cap-sign*Math.round(p[k]*1000)<2**bits))
 const reach='A vertex is more than 1,048.575 m below the height cap.',vertices=p=>p.C.length/3,stop=()=>{},register=(V,F)=>commit(V,F)
