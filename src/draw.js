// Shared scenes and canvas drawing. Both examples are fictional.
// +X right / east, +Y rear / north, Z up. The camera looks from the front right.
function sample(kind='equipment'){
 return kind==='building'
  ?{format:'ProofBIM/brief/v1',request:'beef0123456789ab0123456789abcdef',ref:'Riverside House / 01',width:40000,depth:30000,height:25000,east:5000,west:4000,north:4000,south:6000}
  :{format:'ProofBIM/brief/v1',request:'c001cafe0123456789abcdef01234567',ref:'Data hall 2 / Bay 07',width:4800,depth:3600,height:2800,east:900,west:600,north:800,south:1200}
}
// Each box is [x0,x1,y0,y1,z0,z1] in metres and adds eight vertices.
const boxes=list=>list.flatMap(([x,X,y,Y,z,Z])=>[z,Z].flatMap(h=>[[x,y,h],[X,y,h],[X,Y,h],[x,Y,h]]))
function building(ok){
 const x=ok?3:6
 return boxes([[24,15,0,15.6,0,0],[18,12,15.6,22.2,-1,-.5],[8,6,22.2,23.6,-2,-1]]
  .map(([w,d,z,t,dx,dy])=>[x+dx-w/2,x+dx+w/2,dy-d/2,dy+d/2,z,t]))
}
// Cabinet, fan deck and pipe connection box. Rev A mounts the box on the right
// side, inside the service clearance. Rev B moves the same box to the roof.
function equipment(ok){
 return boxes([[-1.6,1.2,-.4,.8,0,2.1],[-1.4,.4,-.25,.65,2.1,2.4],
  ok?[.5,1.15,-.1,.5,2.1,2.7]:[1.2,1.85,-.1,.5,.7,1.3]])
}
const demoModel=(kind,ok)=>kind==='building'?building(ok):equipment(ok)
function paint(c,b,v,f,{scene='equipment',demo=false,hero=false,plan=false}={}){
 const g=c.getContext('2d'),r=Math.min(devicePixelRatio||1,2.5),W=c.clientWidth,H=c.clientHeight
 if(!W||!H)return
 c.width=W*r;c.height=H*r;g.scale(r,r)
 const bay=scene==='equipment'
 const w=b.width/2000,l=b.depth/2000,h=b.height/1000,L=-w+b.west/1000,R=w-b.east/1000,T=-l+b.south/1000,B=l-b.north/1000
 const project=([x,y,z])=>plan?[x,-y,z]:[.844*x+.63*y,.31*x-.42*y-.91*z,x*.63-y*.844+z*.57]
 const rect=(x,y,X,Y,z=0)=>[[x,y,z],[X,y,z],[X,Y,z],[x,Y,z]]
 const plot=rect(-w,-l,w,l),top=rect(L,T,R,B,h),base=rect(L,T,R,B)
 const walls=[[[-w,l,0],[w,l,0],[w,l,h],[-w,l,h]],[[-w,-l,0],[-w,l,0],[-w,l,h],[-w,-l,h]]]
 let x1=Infinity,x2=-Infinity,y1=Infinity,y2=-Infinity
 for(const p of [...plot,...top,...v,...(bay&&!plan?walls.flat():[])]){
  let [x,y]=project(p);x1=Math.min(x1,x);x2=Math.max(x2,x);y1=Math.min(y1,y);y2=Math.max(y2,y)
 }
 const scale=Math.min(W/(x2-x1)*(hero?.81:.82),H/(y2-y1)*.84)
 const pt=p=>{let [x,y]=project(p);return [W/2+scale*(x-(x1+x2)/2),H/2+scale*(y-(y1+y2)/2)]}
 function path(arr,fill,col,size=.7,dash=[]){
  g.beginPath();for(let p of arr)g.lineTo(...pt(p));if(arr.length>2)g.closePath()
  if(fill){g.fillStyle=fill;g.fill()}
  if(col){g.lineWidth=size;g.strokeStyle=col;g.setLineDash(dash);g.stroke();g.setLineDash([])}
 }
 const blue='#1965ef',red='#d84a18',ink='#657d97',amber='#b87514'
 const bad=([x,y,z])=>x<L-1e-9||x>R+1e-9||y<T-1e-9||y>B+1e-9||z>h+1e-9
 const fail=v.some(bad),color=fail?red:blue
 if(hero){
  const k=b.width/40000
  for(let i=-80;i<=80;i+=4){
   path([[i*k,-80*k,0],[i*k,80*k,0]],null,'#cbdae873',.6)
   path([[-80*k,i*k,0],[80*k,i*k,0]],null,'#cbdae873',.6)
  }
  for(const [x,y,X,Y] of [[-54,-15,-26,15],[-20,-48,20,-21],[26,-15,55,15],[-20,21,20,42]]){
   const p=rect(x*k,y*k,X*k,Y*k)
   path(p,'#f3f7fb99','#cad7e4');path(p.map(([x,y])=>[x+k,y+k,0]),null,'#d7e1ec')
  }
 }
 g.shadowColor='#2a466635';g.shadowBlur=19;g.shadowOffsetY=12
 path(plot,'#fff',ink);g.shadowColor='transparent';g.shadowOffsetY=g.shadowBlur=0
 // Clearance strips around the permitted footprint: front, rear, left, right.
 const zones=[
  ['Front',rect(-w,-l,w,T),b.south,v.some(p=>p[1]<T-1e-9)],['Rear',rect(-w,B,w,l),b.north,v.some(p=>p[1]>B+1e-9)],
  ['Left',rect(-w,T,L,B),b.west,v.some(p=>p[0]<L-1e-9)],['Right',rect(R,T,w,B),b.east,v.some(p=>p[0]>R+1e-9)]
 ].filter(z=>z[2]>0)
 function hatch(poly,col){
  g.save();g.beginPath();for(const p of poly)g.lineTo(...pt(p));g.closePath();g.clip()
  const n=2*l,s=(w+l)/26
  for(let x=-w-n;x<w;x+=s)path([[x,-l,0],[x+n,l,0]],null,col,1)
  g.restore()
 }
 if(bay){
  if(!plan){path(walls[0],'#eef3f8','#b4c4d4');path(walls[1],'#e3ebf3','#b4c4d4')}
  if(b.width<=30000&&b.depth<=30000){
   for(let x=-w+.6;x<w-1e-6;x+=.6)path([[x,-l,0],[x,l,0]],null,'#d5dfe9',.6)
   for(let y=-l+.6;y<l-1e-6;y+=.6)path([[-w,y,0],[w,y,0]],null,'#d5dfe9',.6)
  }
  for(const [,poly,,hit] of zones){path(poly,hit?'#ffddcb':'#fdf1d8',hit?red:'#d9a441',.8);hatch(poly,hit?'#d84a1866':'#d9a44159')}
 }
 path(base,bay?'#e3ecfacc':'#e3ecfa',blue,1,[4,3])
 if(demo&&!plan){
  path((bay?[[-1.5,-.7],[1.05,-.7],[1.2,-.4],[1.2,.8],[-1.6,.8],[-1.75,-.45]]:[[-9,7],[14,7],[19,-7],[10,-13],[-13,-10]]).map(p=>[...p,0]),'#25456925')
  for(let i=0;i<4;i++)path([base[i],top[i]],null,'#3478e5a6',1,[4,4])
  path(top,'#528ffc09',blue,1,[5,4])
 }
 function tree(x,y,d){
  const [a,t]=pt([x,y,0])
  g.fillStyle='#16435118';g.beginPath();g.ellipse(a,t,d*scale*1.35,d*scale*.48,-.25,0,Math.PI*2);g.fill()
  g.strokeStyle='#607465';g.lineWidth=1;g.beginPath();g.moveTo(a,t);g.lineTo(a,t-scale*2);g.stroke()
  for(let k=0;k<60;k++){
   const u=Math.sin(k*41.4)*.9,M=Math.cos(k*2.4)*Math.sqrt(1-u*u)
   g.beginPath();g.arc(a+u*d*scale,t+(M*1.2-2.4)*d*scale,scale*d*(.18+.14*Math.abs(Math.sin(k*35))),0,Math.PI*2)
   g.fillStyle=['#72896d','#8ea486','#a7bb93','#c2d1af'][Math.max(0,Math.min(3,Math.floor(1.6-M-u+Math.sin(k*3))))];g.fill()
  }
 }
 // Visible walls of a box: side 0 is the front (-Y), side 1 is the right (+X).
 const wall=([x,y,z],[X,Y,Z])=>(side,a,b,c,d,fill,edge,size=.45)=>{
  const p=(t,h)=>side?[X,y+(Y-y)*t,h]:[x+(X-x)*t,y,h]
  path([p(a,c),p(b,c),p(b,d),p(a,d)],fill,edge,size)
 }
 function drawBuilding(){
  if(!plan)for(const [x,y,d] of [[-17,11,1],[-17,7,1.35],[17,11,1.3],[-17,-5,.93],[-17,-10,1.25]])tree(x,y,d)
  for(let i=0;i<v.length;i+=8){
   const [x,y,z]=v[i],[X,Y,Z]=v[i+6],warn=v.slice(i,i+8).some(bad)
   if(!plan)for(const side of [0,1]){
    const n=i===16?0:i===8?2:5,N=side?7:11
    const paintFace=wall(v[i],v[i+6]),face=(...a)=>paintFace(side,...a)
    face(0,1,z,Z,side?'#9cabb7':'#e1e5e8','#657584')
    for(let j=0;j<n;j++){
     let a=z+j*(Z-z)/n,t=a+(Z-z)/n
     face(0,1,a+.24,t-.18,side?'#233948':'#345165')
     for(let k=0;k<N;k++){
      const left=k/N,right=(k+1)/N
      const glass=side?['#3e586a','#486477','#314856']:['#90abbd','#7593ab','#637f91','#b4c6d0']
      face(left+.004,right-.004,a+.37,t-.42,glass[(k+2*j)%glass.length])
      face(left+.004,right-.004,t-.81,t-.42,'#142c455c')
      face(left,left+.012,a+.12,t,side?'#a6b2b8':'#f9f8f2')
      if(k%4===1)face(left+.012,left+.023,a+.24,t-.2,side?'#956445':'#c99261')
     }
     face(0,1,a,a+.24,side?'#97a9b7':'#f9faf7','#687d90')
    }
   }
   path(rect(x,y,X,Y,Z),'#fafbfc',warn?red:'#788fa3',1)
   path(rect(x+.45,y+.45,X-.45,Y-.45,Z),'#e5ebef','#acbbc6',.6)
   if(i===16)for(let k=0;k<5;k++)path(rect(x+1+k*1.24,y+1,x+2+k*1.24,Y-1,Z),'#b8cad3','#8299aa',.4)
  }
  if(!plan)for(const [x,y,d] of [[13,-12,1.1],[17,-10,1.28],[-8,-12,1],[-12,-12,1.3]])tree(x,y,d)
 }
 function drawEquipment(){
  const ring=(at,n=28)=>Array.from({length:n},(_,i)=>at(Math.cos(i*2*Math.PI/n),Math.sin(i*2*Math.PI/n)))
  const flat=(x,y,z,r)=>ring((a,b)=>[x+a*r,y+b*r,z]),upright=(x,y,z,r)=>ring((a,b)=>[x,y+a*r,z+b*r])
  const [cab,deck,conn]=[0,8,16].map(i=>({a:v[i],b:v[i+6],warn:v.slice(i,i+8).some(bad)}))
  const line='#5d7183'
  function shell(m,front,side,lid){
   const p=wall(m.a,m.b),edge=m.warn?red:line,s=m.warn?1.4:.8
   if(!plan){p(0,0,1,m.a[2],m.b[2],front,edge,s);p(1,0,1,m.a[2],m.b[2],side,edge,s)}
   path(rect(m.a[0],m.a[1],m.b[0],m.b[1],m.b[2]),lid,edge,s)
   return p
  }
  const p=shell(cab,'#e6ebf0','#a9b7c4','#f5f8fa')
  const doors=3,width=(cab.b[0]-cab.a[0])/doors
  if(plan)for(let i=0;i<doors;i++){
   // Door swings show why the front clearance exists.
   const x=cab.a[0]+i*width,y=cab.a[1],arc=Array.from({length:13},(_,k)=>[x+Math.cos(k*Math.PI/24)*width,y-Math.sin(k*Math.PI/24)*width,0])
   for(let k=1;k<arc.length;k++)path([arc[k-1],arc[k]],null,line,.8)
   path([[x,y,0],[x,y-width,0]],null,line,1.4)
  }else{
   p(0,0,1,0,.12,'#33475a');p(1,0,1,0,.12,'#263748')
   for(let i=0;i<doors;i++){
    const a=i/doors+.012,d=(i+1)/doors-.012
    p(0,a,d,.17,2.03,i===1?'#d5dde5':'#eff3f6','#8296a8',.7)
    p(0,d-.03,d-.016,.95,1.25,'#2d4254')
    if(i===1){
     p(0,a+.05,d-.07,1.42,1.8,'#1c3144','#0f2131')
     p(0,a+.07,a+.15,1.54,1.7,'#53c2a3');p(0,a+.17,d-.1,1.64,1.69,'#8fb5d6');p(0,a+.17,d-.13,1.54,1.58,'#5f86a8')
     for(let k=0;k<5;k++)p(0,a+.05,d-.07,.34+k*.09,.375+k*.09,'#8fa2b3')
    }else for(let k=0;k<17;k++)p(0,a+.035,d-.055,.3+k*.095,.345+k*.095,'#7f94a6')
   }
   for(const [a,d] of [[.06,.48],[.52,.94]]){
    p(1,a,d,.2,1.98,'#98a8b7','#73889b',.7)
    for(let k=0;k<6;k++)p(1,a+.05,d-.05,1.55+k*.055,1.575+k*.055,'#6d8295')
   }
  }
  shell(deck,'#c3ced8','#8496a7','#e3e9ee')
  const y=(deck.a[1]+deck.b[1])/2,step=(deck.b[0]-deck.a[0])/2,z=deck.b[2]
  for(const x of [deck.a[0]+step/2,deck.a[0]+step*1.5]){
   path(flat(x,y,z,.37),'#41586c','#2a3e50',1);path(flat(x,y,z,.33),'#24394b')
   for(let k=0;k<7;k++){
    const t=k*2*Math.PI/7,q=(r,s)=>[x+Math.cos(t+s)*r,y+Math.sin(t+s)*r,z]
    path([q(.08,0),q(.32,.12),q(.32,.55),q(.08,.5)],'#8ba0b2')
   }
   path(flat(x,y,z,.09),'#d9e1e8','#2a3e50',.6)
   for(const r of [.18,.27])path(flat(x,y,z,r),null,'#dfe7ee80',.6)
  }
  const box=conn.warn?['#f7c4ad','#e79a78','#fbdccd']:['#ccd9e4','#8fa5b8','#e8eff5']
  shell(conn,...box)
  const [ax,ay,az]=conn.a,[bx,by,bz]=conn.b,roof=az>=cab.b[2]
  for(const t of [.29,.71])for(const [r,fill] of [[.115,'#54697c'],[.07,t<.5?'#c46a43':'#3f7fb8']]){
   if(roof||plan)path(flat(ax+(bx-ax)*(plan&&!roof?.5:t),plan&&!roof?ay+(by-ay)*t:(ay+by)/2,bz,r),fill,'#2f4456',.7)
   else path(upright(bx,ay+(by-ay)*t,(az+bz)/2,r),fill,'#2f4456',.7)
  }
 }
 if(demo)bay?drawEquipment():drawBuilding()
 else{
  const faces=[],stride=Math.max(1,Math.ceil(f.length/20000))
  for(let i=0;i<f.length;i+=stride){
   const a=f[i].map(j=>v[j]);faces.push([a.reduce((s,p)=>s+project(p)[2],0),a])
  }
  faces.sort((a,b)=>a[0]-b[0])
  for(const [,a] of faces)path(a,a.some(bad)?'#f5a27f':'#adbfce','#667f95',.5)
 }
 path(top,null,blue,1.3,[6,4])
 if(!plan)for(let j of [0,1,2])path([top[j],base[j]],null,blue,1.2,[5,4])
 if(fail)for(let j=0;j<v.length;j+=Math.ceil(v.length/1500))if(bad(v[j])){let [x,y]=pt(v[j]);g.fillStyle=red;g.fillRect(x-2,y-2,4,4)}
 function label(p,text,dx,dy,col){
  let [x,y]=pt(p);g.font='bold '+(W<460?10:12)+'px monospace'
  const d=g.measureText(text).width/2+8
  const a=Math.max(d+2,Math.min(W-d-2,x+dx)),t=Math.max(13,Math.min(H-13,y+dy))
  g.fillStyle=col;g.fillRect(a-d,t-11,2*d,22)
  g.fillStyle='white';g.textAlign='center';g.textBaseline='middle';g.fillText(text,a,t+1)
 }
 const metres=n=>Number(n.toFixed(3))+' m'
 if(bay)for(const [name,poly,size,hit] of zones){
  if(!plan&&name==='Rear')continue
  const mid=poly[0].map((_,k)=>poly.reduce((s,p)=>s+p[k],0)/4)
  // Amber labels show the required clearance. The right side shows the measured gap.
  if(demo&&name==='Right'){
   const x=Math.max(...v.map(p=>p[0])),y=plan?.2:T
   path([[x,y,0],[w,y,0]],null,color,2)
   for(const k of [x,w])path([[k,y-.08,0],[k,y+.08,0]],null,color,2)
   label(plan?[(x+w)/2,-.32,0]:[w,.1,0],'RIGHT '+metres(w-x),plan?0:W*.09,plan?0:10,color)
  }else label(mid,name.toUpperCase()+(W<460?'':' ≥ '+metres(size/1000)),0,0,hit?red:amber)
 }
 if(!plan)label(top[3],h+' m MAX',0,-10,blue)
 label(plot[1],w*2+' × '+l*2+' m',0,19,'#243c55')
 if(demo&&!bay)label([v[1][0],0,0],(w-v[1][0])+' m EAST',W*.075,0,color)
}
