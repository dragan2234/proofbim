const Proof=(()=>{
 const {G,Point,N,I}=EC, B=20, tag='ProofBIM/z-mm/v1'
 function check(x){if(!x)throw Error('Podaci ne odgovaraju zahtevu ili dokaz nije ispravan.')}
 const hex=x=>x.toString(16).padStart(64,'0')
 const mod=x=>(x%N+N)%N
 const mul=(p,x)=>mod(x)===0n?I:p.multiply(mod(x))
 const sub=(a,b)=>a.add(b.negate())
 const dig=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(data)))),x=>x.toString(16).padStart(2,'0')).join('')
 function rand(){for(;;){let n=BigInt('0x'+Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join(''));if(n>0n&&n<N)return n}}
 function scalar(x){check(typeof x==='string'&&/^[0-9a-f]{64}$/.test(x));let n=BigInt('0x'+x);check(n<N);return n}
 function point(x){check(typeof x==='string'&&/^0[23][0-9a-f]{64}$/.test(x));return Point.fromHex(x)}
 async function basis(){
  for(let i=0;;i++){const x=await dig([tag,'base',i]);try{return point('02'+x)}catch{}}
 }
 const key=(xy,C)=>dig([tag,'model',xy,C])
 const challenge=async(ctx,D,A)=>BigInt('0x'+await dig([tag,'or',...ctx,D,...A.map(p=>p.toHex())]))%N
 function bounds(h){check(Number.isInteger(h)&&h>=0&&h<=500000)}
 function count(n){if(n<3||n>256)throw Error('Za dokaz izaberi 3–256 temena. Veliki modeli imaju samo lokalnu proveru.')}
 const tick=()=>new Promise(resolve=>setTimeout(resolve,0))
 async function proveAxis(m,h,progress,bits,ctx){
  bounds(h);count(m.z.length)
  if(m.z.some(z=>z>h||h-z>=2**bits))throw Error('Dokaz nije moguć. Proveri kotu, jedinice i opseg modela.')
  const H=await basis(),rows=[]
  for(let i=0;i<m.z.length;i++){
   let left=mod(-m.r[i]),row=[]
   for(let j=0;j<bits;j++){
    const b=((h-m.z[i])>>j)&1,f=1-b,U=mul(H,1n<<BigInt(j))
    const r=j===bits-1?left:rand();left=mod(left-r)
    const D=mul(G,r).add(b?U:I),P=[D,sub(D,U)]
    const k=rand(),A=[],e=[],s=[]
    A[b]=mul(G,k);e[f]=rand();s[f]=rand()
    A[f]=sub(mul(G,s[f]),mul(P[f],e[f]))
    const d=D.toHex()
    e[b]=mod(await challenge([ctx,h,i,j],d,A)-e[f]);s[b]=mod(k+e[b]*r)
    row.push([d,...e.map(hex),...s.map(hex)])
   }
   rows.push(row);progress(i+1,m.z.length);await tick()
  }
  return rows
 }
 async function verifyAxis(C,rows,id,h,progress,bits){
  check(Array.isArray(rows)&&rows.length===C.length)
  const H=await basis(),limit=mul(H,BigInt(h))
  for(let i=0;i<C.length;i++){
   let sum=I;const row=rows[i],target=sub(limit,point(C[i]))
   check(Array.isArray(row)&&row.length===bits)
   for(let j=0;j<bits;j++){
    let a=row[j];check(Array.isArray(a)&&a.length===5)
    let D=point(a[0]),P=[D,sub(D,mul(H,1n<<BigInt(j)))]
    let [e0,e1,s0,s1]=a.slice(1).map(scalar)
    let A=[sub(mul(G,s0),mul(P[0],e0)),sub(mul(G,s1),mul(P[1],e1))]
    check(mod(e0+e1)===await challenge([id,h,i,j],a[0],A))
    sum=sum.add(D)
   }
   check(sum.equals(target));progress(i+1,C.length);await tick()
  }
  return true
 }
 // Share each axis commitment between its two signed inequalities.
 // Coordinates are ordered x0,y0,z0,x1,y1,z1,... throughout.
 const format='ProofBIM/box-40000x30000-mm/v2'
 const modelID=(mesh,C)=>dig([format,'model',mesh,C])
 async function commit(V,F,prev){
  count(V.length)
  const xyz=V.flatMap(v=>{
   check(v.length===3&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e6))
   return v.map(x=>Math.round(x*1000))
  })
  if(prev)check(prev.format===format&&Array.isArray(prev.r))
  const H=await basis(),r=prev?prev.r.map(scalar):xyz.map(rand),salt=prev?prev.salt:hex(rand())
  check(r.length===xyz.length&&r.every(x=>x>0n)&&scalar(salt)>0n)
  const mesh=await dig([format,'faces',salt,F])
  const C=xyz.map((v,i)=>mul(G,r[i]).add(mul(H,BigInt(v))).toHex())
  return {format,id:await modelID(mesh,C),mesh,C,r,xyz,salt}
 }
 function rules(h,d){
  bounds(h);check(Number.isInteger(d)&&d>=0&&d<=14990)
  return [[2,1,h,B],[0,1,20000-d,16],[0,-1,20000-d,16],
          [1,1,15000-d,15],[1,-1,15000-d,15]]
 }
 const axis=(a,k)=>a.filter((_,i)=>i%3===k)
 const context=(id,h,d,j)=>[format,id,h,d,j]
 const step=(cb,j)=>(i,n)=>cb(j*n+i,5*n)
 async function prove(m,h,d,progress=()=>{}){
  const limits=rules(h,d),rows=[]
  check(m.format===format)
  const inputs=limits.map(([k,sign,cap,bits])=>{
   const z=axis(m.xyz,k).map(x=>sign*x)
   if(z.some(v=>cap-v<0||cap-v>=2**bits))throw Error('Model izlazi iz dozvoljenog prostora ili opsega dokaza.')
   return {z,r:axis(m.r,k).map(x=>BigInt(sign)*x)}
  })
  for(const [j,[,,cap,bits]] of limits.entries()){
   rows.push(await proveAxis(inputs[j],cap,step(progress,j),bits,context(m.id,h,d,j)))
  }
  return {format,h,d,mesh:m.mesh,C:m.C,rows}
 }
 async function verify(p,id,h,d,progress=()=>{}){
  const limits=rules(h,d)
  check(p&&p.format===format&&p.h===h&&p.d===d&&Array.isArray(p.C)&&p.C.length%3===0)
  count(p.C.length/3)
  check(Array.isArray(p.rows)&&p.rows.length===5&&typeof p.mesh==='string'&&/^[a-f0-9]{64}$/.test(p.mesh))
  check(id===await modelID(p.mesh,p.C))
  for(const [j,[k,sign,cap,bits]] of limits.entries()){
   const C=axis(p.C,k).map(x=>sign===1?x:point(x).negate().toHex())
   await verifyAxis(C,p.rows[j],context(id,h,d,j),cap,step(progress,j),bits)
  }
  return true
 }
 // Only an explicit legacy request accepts a height-only proof.
 async function legacy(p,id,h,progress=()=>{}){
  bounds(h);check(p&&p.format===tag&&p.h===h&&Array.isArray(p.C))
  count(p.C.length)
  check(typeof p.xy==='string'&&/^[a-f0-9]{64}$/.test(p.xy)&&id===await key(p.xy,p.C))
  return verifyAxis(p.C,p.rows,id,h,progress,B)
 }
 return {commit,prove,verify,legacy}
})();
