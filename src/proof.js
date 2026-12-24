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
 async function commit(V,F,prev){
  count(V.length)
  const H=await basis(),r=prev?prev.r.map(scalar):V.map(rand),salt=prev?prev.salt:hex(rand())
  check(r.length===V.length&&r.every(x=>x>0n)&&scalar(salt)>0n)
  check(V.every(v=>v.length===3&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e6)))
  const z=V.map(v=>Math.round(v[2]*1000))
  const xy=await dig([tag,'mesh',salt,V.map(([x,y])=>[x,y]),F])
  const C=z.map((v,i)=>mul(G,r[i]).add(mul(H,BigInt(v))).toHex())
  return {id:await key(xy,C),xy,C,r,z,salt}
 }
 const tick=()=>new Promise(resolve=>setTimeout(resolve,0))
 async function prove(m,h,progress=()=>{}){
  bounds(h);count(m.z.length)
  if(m.z.some(z=>z>h||h-z>=2**B))throw Error('Dokaz nije moguć. Proveri kotu, jedinice i opseg modela.')
  const H=await basis(),rows=[]
  for(let i=0;i<m.z.length;i++){
   let left=mod(-m.r[i]),row=[]
   for(let j=0;j<B;j++){
    const b=((h-m.z[i])>>j)&1,f=1-b,U=mul(H,1n<<BigInt(j))
    const r=j===B-1?left:rand();left=mod(left-r)
    const D=mul(G,r).add(b?U:I),P=[D,sub(D,U)]
    const k=rand(),A=[],e=[],s=[]
    A[b]=mul(G,k);e[f]=rand();s[f]=rand()
    A[f]=sub(mul(G,s[f]),mul(P[f],e[f]))
    const d=D.toHex()
    e[b]=mod(await challenge([m.id,h,i,j],d,A)-e[f]);s[b]=mod(k+e[b]*r)
    row.push([d,...e.map(hex),...s.map(hex)])
   }
   rows.push(row);progress(i+1,m.z.length);await tick()
  }
  return {format:tag,h,xy:m.xy,C:m.C,rows}
 }
 async function verify(p,id,h,progress=()=>{}){
  bounds(h);check(p&&p.format===tag&&p.h===h&&Array.isArray(p.C)&&Array.isArray(p.rows))
  count(p.C.length);check(p.rows.length===p.C.length&&typeof p.xy==='string'&&/^[a-f0-9]{64}$/.test(p.xy))
  check(typeof id==='string'&&id===await key(p.xy,p.C))
  const H=await basis(),limit=mul(H,BigInt(h))
  for(let i=0;i<p.C.length;i++){
   let sum=I;const row=p.rows[i],target=sub(limit,point(p.C[i]))
   check(Array.isArray(row)&&row.length===B)
   for(let j=0;j<B;j++){
    let a=row[j];check(Array.isArray(a)&&a.length===5)
    let D=point(a[0]),P=[D,sub(D,mul(H,1n<<BigInt(j)))]
    let [e0,e1,s0,s1]=a.slice(1).map(scalar)
    let A=[sub(mul(G,s0),mul(P[0],e0)),sub(mul(G,s1),mul(P[1],e1))]
    check(mod(e0+e1)===await challenge([id,h,i,j],a[0],A))
    sum=sum.add(D)
   }
   check(sum.equals(target));progress(i+1,p.C.length);await tick()
  }
  return true
 }
 return {commit,prove,verify}
})();
