import fs from 'node:fs/promises'
import path from 'node:path'
import {createFileManager,compile_program} from '@noir-lang/noir_wasm'
const root=import.meta.dirname,target=path.join(root,'target')
// Writes the entry package next to the shared statement and compiles it. Give each parallel run its own name.
export async function compile({name,manifest,main},run=''){
 const base=path.join(target,name+run),dir=path.join(base,name)
 await fs.mkdir(path.join(dir,'src'),{recursive:true})
 for(const lib of ['statement','envelope','poseidon'])await fs.cp(path.join(root,'circuits',lib),path.join(base,lib),{recursive:true})
 await fs.writeFile(path.join(dir,'Nargo.toml'),manifest)
 await fs.writeFile(path.join(dir,'src','main.nr'),main)
 const log=[],{program,warnings}=await compile_program(createFileManager(base),dir,x=>log.push(x),()=>{})
 if(warnings?.length)console.log(name,'warnings',JSON.stringify(warnings).slice(0,600))
 return program
}
