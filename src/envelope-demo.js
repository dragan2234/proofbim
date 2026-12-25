// Fictional cooling unit CU-07 for the envelope demo, in metres. The fan deck stands on the cabinet
// and shares four vertices with it. Rev A has the pipe connection on the right side, outside the
// envelope. Rev B moves it to the roof. Rev B has 32 vertices, or 40 after copying shared ones.
function envelopeDemo(ok){
 const ring=([x,X,y,Y],z)=>[[x,y,z],[X,y,z],[X,Y,z],[x,Y,z]],band=(a,b)=>[0,1,2,3].flatMap(i=>{const j=(i+1)%4;return [[a+i,a+j,b+j],[a+i,b+j,b+i]]})
 const under=a=>[[a,a+2,a+1],[a,a+3,a+2]],over=a=>[[a,a+1,a+2],[a,a+2,a+3]],solid=a=>[...under(a),...band(a,a+4),...over(a+4)]
 const cabinet=[-1.6,1.2,-.4,.8],deck=[-1.4,.4,-.25,.65],panel=[-.6,.18,-.44,-.4],[pipe,low,high]=ok?[[.5,1.15,-.1,.5],2.1,2.7]:[[1.2,1.85,-.1,.5],.7,1.3]
 return [[...ring(cabinet,0),...ring(cabinet,2.1),...ring(deck,2.1),...ring(deck,2.4),...ring(pipe,low),...ring(pipe,high),...ring(panel,1.42),...ring(panel,1.8)],
  [...under(0),...band(0,4),...band(4,8),...band(8,12),...over(12),...solid(16),...solid(24)]]
}
const demoEnvelope=()=>({format:'ProofBIM/envelope/v1',unit:'mm',ref:'Data hall 2 / Bay 07',request:'c001cafe0123456789abcdef01234567',boxes:[
 {min:[-1650,-450,0],max:[1250,850,2150]},{min:[-1450,-300,2050],max:[450,700,2450]},{min:[450,-150,2050],max:[1200,550,2750]}]})
const exampleBay={width:4800,depth:3600,height:2800,left:600,right:900,front:1200,rear:800}
