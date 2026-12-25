// The fictional cooling unit. v holds three boxes of eight vertices in metres: cabinet, fan deck
// and pipe connection. Doors, fans and pipes are illustrative. Only the door swings
// in the bay plan reach outside these boxes.
// Visible walls of a box: side 0 is the front (-Y), side 1 is the right (+X).
const wallPainter=path=>([x,y,z],[X,Y,Z])=>(side,a,b,c,d,fill,edge,size=.45)=>{
 const p=(t,h)=>side?[X,y+(Y-y)*t,h]:[x+(X-x)*t,y,h]
 path([p(a,c),p(b,c),p(b,d),p(a,d)],fill,edge,size)
}
function unitArt({path,rect,plan,v,bad,swings=true}){
 const red='#d84a18',wall=wallPainter(path)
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
 if(plan&&swings)for(let i=0;i<doors;i++){
  // Door swings show why the front clearance exists.
  const x=cab.a[0]+i*width,y=cab.a[1],arc=Array.from({length:13},(_,k)=>[x+Math.cos(k*Math.PI/24)*width,y-Math.sin(k*Math.PI/24)*width,0])
  for(let k=1;k<arc.length;k++)path([arc[k-1],arc[k]],null,line,.8)
  path([[x,y,0],[x,y-width,0]],null,line,1.4)
 }else if(!plan){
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
