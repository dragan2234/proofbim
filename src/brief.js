 // A review binds the project reference, random request ID and exact limits.
 const kind='ProofBIM/brief/v1'
 const fields=['width','depth','height','west','east','south','north']
 function brief(b){
  check(b&&b.format===kind&&typeof b.ref==='string'&&/^[a-zA-Z0-9][ a-zA-Z0-9_./-]{0,79}$/.test(b.ref))
  check(typeof b.request==='string'&&/^[a-f0-9]{32}$/.test(b.request))
  const clean={format:kind,ref:b.ref,request:b.request}
  for(const k of fields){
   const v=b[k]
   check(Number.isSafeInteger(v)&&v>=0&&v<=500000)
   clean[k]=v
  }
  check(Object.keys(clean).length===Object.keys(b).length)
  check(b.height>0&&b.width>0&&b.depth>0&&b.width%2===0&&b.depth%2===0)
  check(2*Math.max(b.west,b.east)<b.width&&2*Math.max(b.south,b.north)<b.depth)
  return clean
 }
 function envelope(b){
  const {height:h,width:w,depth:l,east:e,west:a,north:n,south:s}=brief(b)
  return [[2,1,h,20],[0,1,w/2-e,19],[0,-1,w/2-a,19],[1,1,l/2-n,19],[1,-1,l/2-s,19]]
 }
