// The BN254 setup data (SRS) from the public Aztec ceremony, as published for Barretenberg.
// Each 4 MiB block must match the SHA-256 pinned in the Barretenberg v6.0.0 sources
// (bn254_g1_chunk_hashes.hpp and bn254_crs_data.hpp). Used at build time only.
import fs from 'node:fs/promises'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {Barretenberg} from '@aztec-foundation/bb.js'
const source='https://crs.aztec-cdn.foundation/',dir=path.join(import.meta.dirname,'target','setup')
const blocks=['fad8203ae1fd103658d4bb33b2b4cf126a28352b5de4684737cff23cc15fb94b','652de4632b48f5856eaa29ab88dc11a0c35fdb738f02fb87b7e9355cc0717436']
const second='01797bfc4de5a96f0e516a9ea4537d18786dc30cb991aca4274c95822b69c32f',size=4194304
export const sha256=data=>createHash('sha256').update(data).digest('hex')
async function cached(name,url,range,expected){
 const file=path.join(dir,name)
 let data=await fs.readFile(file).catch(()=>null)
 if(!data){
  const res=await fetch(url,{headers:range?{Range:range}:{}})
  if(!res.ok)throw Error('Setup download failed: '+res.status)
  data=Buffer.from(await res.arrayBuffer());await fs.mkdir(dir,{recursive:true});await fs.writeFile(file,data)
 }
 if(sha256(data)!==expected)throw Error('Setup data does not match the pinned hash: '+name)
 return data
}
let points
// Returns the first `count` points, uncompressed, plus the G2 point.
export async function setupPoints(count){
 points??=(async()=>{
  const g1=Buffer.concat(await Promise.all(blocks.map((h,i)=>cached('g1-'+i+'.dat',source+'g1_compressed.dat',`bytes=${i*size}-${(i+1)*size-1}`,h))))
  const g2=await cached('g2.dat',source+'g2.dat',null,second)
  const api=await Barretenberg.new({backend:'Wasm',threads:1,skipSrsInit:true})
  // Barretenberg checks the pinned hashes again and expands the points.
  const raw=(await api.srsInitSrs({pointsBuf:g1,numPoints:g1.length/32,g2Point:g2})).pointsBuf
  await api.destroy()
  return {raw:Buffer.from(raw),g2}
 })()
 const {raw,g2}=await points
 if(count*64>raw.length)throw Error('Not enough setup points.')
 return {pointsBuf:raw.subarray(0,count*64),numPoints:count,g2Point:g2}
}
