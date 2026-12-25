// Draws the public envelope as transparent boxes. A model appears only where it is passed in.
// +X right, +Y rear, Z up, seen from the front right. Input in millimetres.
function drawEnvelope(c,{boxes=[],bay=null,hits=[],points=[],faces=[],rejected=[],outside=[],plan=false,hero=false,names=!hero,art=null}){
 const g=c.getContext('2d'),r=Math.min(devicePixelRatio||1,2.5),W=c.clientWidth,H=c.clientHeight
 if(!W||!H||!boxes.length)return
 c.width=W*r;c.height=H*r;g.scale(r,r)
 const m=p=>p.map(v=>v/1000),rooms=boxes.map(b=>({a:m(b.min),b:m(b.max)})),v=points.map(m)
 const project=([x,y,z])=>plan?[x,-y,z]:[.844*x+.63*y,.31*x-.42*y-.91*z,x*.63-y*.844+z*.57]
 const rect=(x,y,X,Y,z=0)=>[[x,y,z],[X,y,z],[X,Y,z],[x,Y,z]]
 const corners=[...rooms.flatMap(({a,b})=>[a,b,[a[0],b[1],a[2]],[b[0],a[1],a[2]],[a[0],a[1],b[2]],[b[0],a[1],b[2]],[a[0],b[1],b[2]],[b[0],b[1],a[2]]]),...v]
 const range=k=>corners.reduce(([a,b],p)=>[Math.min(a,p[k]),Math.max(b,p[k])],[Infinity,-Infinity])
 const [x0,x1]=range(0),[y0,y1]=range(1),pad=.14*Math.max(x1-x0,y1-y0),ground=bay?0:Math.min(0,range(2)[0])
 const w=bay&&bay.width/2000,l=bay&&bay.depth/2000,h=bay&&bay.height/1000
 const floor=bay?rect(-w,-l,w,l):rect(x0-pad,y0-pad,x1+pad,y1+pad,ground)
 const walls=bay&&!plan?[[[-w,l,0],[w,l,0],[w,l,h],[-w,l,h]],[[-w,-l,0],[-w,l,0],[-w,l,h],[-w,-l,h]]]:[]
 let left=Infinity,right=-Infinity,high=Infinity,low=-Infinity
 for(const p of [...floor,...walls.flat(),...corners]){const [x,y]=project(p);left=Math.min(left,x);right=Math.max(right,x);high=Math.min(high,y);low=Math.max(low,y)}
 const scale=Math.min(W/(right-left)*(hero?.84:.88),H/(low-high)*.86),pt=p=>{const [x,y]=project(p);return [W/2+scale*(x-(left+right)/2),H/2+scale*(y-(high+low)/2)]}
 function path(list,fill,col,size=.7,dash=[]){
  g.beginPath();for(const p of list)g.lineTo(...pt(p));if(list.length>2)g.closePath()
  if(fill){g.fillStyle=fill;g.fill()}
  if(col){g.lineWidth=size;g.strokeStyle=col;g.setLineDash(dash);g.stroke();g.setLineDash([])}
 }
 function label(p,words,col,dy=0){
  const [x,y]=pt(p);g.font='bold '+(W<460?10:12)+'px monospace'
  const d=g.measureText(words).width/2+8,a=Math.max(d+2,Math.min(W-d-2,x)),t=Math.max(13,Math.min(H-13,y+dy))
  g.fillStyle=col;g.fillRect(a-d,t-11,2*d,22);g.fillStyle='white';g.textAlign='center';g.textBaseline='middle';g.fillText(words,a,t+1)
 }
 const blue='#1965ef',red='#d84a18',amber='#b87514'
 path(floor,'#fff','#657d97')
 if(bay){
  if(walls.length){path(walls[0],'#eef3f8','#b4c4d4');path(walls[1],'#e3ebf3','#b4c4d4')}
  if(w<=15&&l<=15){
   for(let x=-w+.6;x<w-1e-6;x+=.6)path([[x,-l,0],[x,l,0]],null,'#d5dfe9',.6)
   for(let y=-l+.6;y<l-1e-6;y+=.6)path([[-w,y,0],[w,y,0]],null,'#d5dfe9',.6)
  }
  const L=-w+bay.left/1000,R=w-bay.right/1000,T=-l+bay.front/1000,B=l-bay.rear/1000
  const zones=[['Front',rect(-w,-l,w,T),bay.front],['Rear',rect(-w,B,w,l),bay.rear],['Left',rect(-w,T,L,B),bay.left],['Right',rect(R,T,w,B),bay.right]].filter(z=>z[2]>0)
  for(const [name,poly] of zones){
   const hit=hits.includes(name)
   path(poly,hit?'#ffddcb':'#fdf1d8',hit?red:'#d9a441',.8)
   g.save();g.beginPath();for(const p of poly)g.lineTo(...pt(p));g.closePath();g.clip()
   for(let x=-w-2*l;x<w;x+=(w+l)/26)path([[x,-l,0],[x+2*l,l,0]],null,hit?'#d84a1866':'#d9a44159',1)
   g.restore()
  }
 }
 // Far faces, then the model, then near faces, so the model shows through the envelope.
 const sides=({a:[x,y,z],b:[X,Y,Z]})=>({
  far:[rect(x,y,X,Y,z),[[x,Y,z],[X,Y,z],[X,Y,Z],[x,Y,Z]],[[x,y,z],[x,Y,z],[x,Y,Z],[x,y,Z]]],
  near:[[[x,y,z],[X,y,z],[X,y,Z],[x,y,Z]],[[X,y,z],[X,Y,z],[X,Y,Z],[X,y,Z]],rect(x,y,X,Y,Z)]})
 const solid=!v.length&&!art
 for(const b of rooms)for(const f of sides(b).far)path(f,'#3478e514','#1965ef66',.8,[4,3])
 if(art)art({path,rect,plan,v})
 else if(v.length){
  const wrong=new Set(rejected),list=[],stride=Math.max(1,Math.ceil(faces.length/20000))
  for(let i=0;i<faces.length;i+=stride)if(!wrong.has(i)){const t=faces[i].map(j=>v[j]);list.push([t.reduce((s,p)=>s+project(p)[2],0),t])}
  for(const [,t] of list.sort((a,b)=>a[0]-b[0]))path(t,'#adbfce','#667f95',.5)
 }
 for(const b of rooms)for(const f of sides(b).near)path(f,solid?'#3478e52b':'#3478e512',blue,1.2)
 // Rejected triangles are drawn last so that nothing hides them.
 for(let i=0;i<rejected.length;i+=Math.max(1,Math.ceil(rejected.length/4000)))path(faces[rejected[i]].map(j=>v[j]),'#d84a1844',red,1)
 for(let i=0;i<outside.length;i+=Math.max(1,Math.ceil(outside.length/1500))){const [x,y]=pt(v[outside[i]]);g.fillStyle=red;g.fillRect(x-2.5,y-2.5,5,5)}
 if(names)rooms.forEach(({a,b},i)=>label(plan?[(a[0]+b[0])/2,(a[1]+b[1])/2,b[2]]:[a[0]+.2*(b[0]-a[0]),a[1],(a[2]+b[2])/2],'BOX '+(i+1),blue))
 if(bay&&(!hero||W>460))for(const [name,p] of [['Front',[0,-l,0]],['Right',[w,0,0]]])label(p,name.toUpperCase(),hits.includes(name)?red:amber,plan?0:8)
}
