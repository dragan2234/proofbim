function sample(){return {format:'ProofBIM/brief/v1',request:'beef0123456789ab0123456789abcdef',ref:'Riverside House / 01',width:40000,depth:30000,height:25000,east:5000,west:4000,north:4000,south:6000}}
function building(ok){
 const x=ok?3:6,v=[]
 for(let [w,d,z,t,dx,dy] of [[24,15,0,15.6,0,0],[18,12,15.6,22.2,-1,-.5],[8,6,22.2,23.6,-2,-1]])
 for(let h of [z,t])for(let [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]])v.push([x+dx+a*w/2,dy+b*d/2,h])
 return v
}
function paint(c,b,v,f,demo,hero=false,plan=false){
 const g=c.getContext('2d'),r=Math.min(devicePixelRatio||1,2.5),W=c.clientWidth,H=c.clientHeight
 if(!W||!H)return
 c.width=W*r;c.height=H*r;g.scale(r,r)
 const w=b.width/2000,l=b.depth/2000,h=b.height/1000,L=-w+b.west/1000,R=w-b.east/1000,T=-l+b.south/1000,B=l-b.north/1000
 const project=([x,y,z])=>plan?[x,-y,z]:[.844*x-.63*y,.31*x+.42*y-.91*z,x*.63+y*.844+z*.57]
 const rect=(x,y,X,Y,z=0)=>[[x,y,z],[X,y,z],[X,Y,z],[x,Y,z]]
 const plot=rect(-w,-l,w,l),top=rect(L,T,R,B,h),base=rect(L,T,R,B)
 let x1=Infinity,x2=-Infinity,y1=Infinity,y2=-Infinity
 for(const p of [...plot,...top,...v]){
  let [x,y]=project(p);x1=Math.min(x1,x);x2=Math.max(x2,x);y1=Math.min(y1,y);y2=Math.max(y2,y)
 }
 const scale=Math.min(W/(x2-x1)*(hero?.81:.82),H/(y2-y1)*.84)
 const pt=p=>{let [x,y]=project(p);return [W/2+scale*(x-(x1+x2)/2),H/2+scale*(y-(y1+y2)/2)]}
 function path(arr,fill,col,size=.7,dash=[]){
  g.beginPath();for(let p of arr)g.lineTo(...pt(p));if(arr.length>2)g.closePath()
  if(fill){g.fillStyle=fill;g.fill()}
  if(col){g.lineWidth=size;g.strokeStyle=col;g.setLineDash(dash);g.stroke();g.setLineDash([])}
 }
 const blue='#1965ef',red='#d84a18',ink='#657d97'
 const bad=([x,y,z])=>x<L-1e-9||x>R+1e-9||y<T-1e-9||y>B+1e-9||z>h+1e-9
 const fail=v.some(bad),color=fail?red:blue
 if(hero){
  for(let i=-80;i<=80;i+=4){
   path([[i,-80,0],[i,80,0]],null,'#cbdae873',.6)
   path([[-80,i,0],[80,i,0]],null,'#cbdae873',.6)
  }
  for(const p of [rect(-54,-15,-26,15),rect(-20,21,20,48),rect(26,-15,55,15),rect(-20,-42,20,-21)]){
   path(p,'#f3f7fb99','#cad7e4');path(p.map(([x,y])=>[x+1,y+1,0]),null,'#d7e1ec')
  }
 }
 g.shadowColor='#2a466635';g.shadowBlur=19;g.shadowOffsetY=12
 path(plot,'#fff',ink);g.shadowColor='transparent';g.shadowOffsetY=g.shadowBlur=0
 path(base,'#e3ecfa',blue,1,[4,3])
 if(demo&&!plan){
  path([[-9,-7,0],[14,-7,0],[19,7,0],[10,13,0],[-13,10,0]],'#25456925')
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
 if(demo&&!plan)for(const [x,y,d] of [[-17,-10,1.25],[-17,-5,.93],[-17,7,1.35],[-17,11,1],[17,-11,1.3]])tree(x,y,d)
 if(demo){
  for(let i=0;i<v.length;i+=8){
   const [x,y,z]=v[i],[X,Y,Z]=v[i+6],warn=v.slice(i,i+8).some(bad)
   if(!plan)for(const side of [0,1]){
    const n=i===16?0:i===8?2:5,N=side?7:11
    const p=(t,h)=>side?[X,y+(Y-y)*t,h]:[x+(X-x)*t,Y,h]
    const face=(a,b,c,d,fill,edge)=>path([p(a,c),p(b,c),p(b,d),p(a,d)],fill,edge,.45)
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
  if(!plan)for(const [x,y,d] of [[-12,12,1.3],[-8,12,1],[13,12,1.1],[17,10,1.28]])tree(x,y,d)
 }else{
  const faces=[],stride=Math.max(1,Math.ceil(f.length/20000))
  for(let i=0;i<f.length;i+=stride){
   const a=f[i].map(j=>v[j]);faces.push([a.reduce((s,p)=>s+project(p)[2],0),a])
  }
  faces.sort((a,b)=>a[0]-b[0])
  for(const [,a] of faces)path(a,a.some(bad)?'#f5a27f':'#adbfce','#667f95',.5)
 }
 path(top,null,blue,1.3,[6,4])
 if(!plan)for(let j of [1,2,3])path([top[j],base[j]],null,blue,1.2,[5,4])
 if(fail)for(let j=0;j<v.length;j+=Math.ceil(v.length/1500))if(bad(v[j])){let [x,y]=pt(v[j]);g.fillStyle=red;g.fillRect(x-2,y-2,4,4)}
 function label(p,text,dx,dy,col){
  let [x,y]=pt(p);g.font='bold '+(W<460?10:12)+'px monospace'
  const d=g.measureText(text).width/2+8
  const a=Math.max(d+2,Math.min(W-d-2,x+dx)),t=Math.max(13,Math.min(H-13,y+dy))
  g.fillStyle=col;g.fillRect(a-d,t-11,2*d,22)
  g.fillStyle='white';g.textAlign='center';g.textBaseline='middle';g.fillText(text,a,t+1)
 }
 if(!plan)label(top[0],h+' m MAX',0,-10,blue)
 label(plan?plot[1]:plot[2],w*2+' × '+l*2+' m',0,19,'#243c55')
 if(demo)label([v[1][0],-7.5,0],(w-v[1][0])+' m EAST',W*.075,0,color)
}
