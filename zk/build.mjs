// Compiles the circuits and writes every file the site needs to ../fast. Run `npm run build`.
import fs from 'node:fs/promises'
import path from 'node:path'
import {gzipSync,gunzipSync} from 'node:zlib'
import {createRequire} from 'node:module'
import {build} from 'esbuild'
import {Barretenberg} from '@aztec-foundation/bb.js'
import {compile} from './compile.mjs'
import {entry,envelope,sizes} from './circuits.mjs'
import {setupPoints,sha256} from './setup.mjs'
import {settings,sizes as shipped} from './src/statement.js'
const root=import.meta.dirname,out=path.join(root,'..','fast'),modules=path.join(root,'node_modules')
if(String(sizes)!==String(shipped))throw Error('Circuit sizes differ.')
await fs.rm(out,{recursive:true,force:true});await fs.mkdir(out)
const files={},put=async(name,data)=>{data=Buffer.from(data);files[name]={bytes:data.length,sha256:sha256(data)};await fs.writeFile(path.join(out,name),data)}
const pack=data=>gzipSync(data,{level:9})
// WebAssembly from the pinned packages, unchanged apart from compression.
const embedded=await fs.readFile(path.join(modules,'@aztec-foundation/bb.js/dest/browser/barretenberg_wasm/fetch_code/browser/barretenberg.js'),'utf8')
const wasm={
 'barretenberg.wasm.gz':gunzipSync(Buffer.from(embedded.match(/base64,([A-Za-z0-9+/=]+)/)[1],'base64')),
 'acvm.wasm.gz':await fs.readFile(path.join(modules,'@noir-lang/acvm_js/web/acvm_js_bg.wasm')),
 'noirc_abi.wasm.gz':await fs.readFile(path.join(modules,'@noir-lang/noirc_abi/web/noirc_abi_wasm_bg.wasm'))
}
for(const [name,data] of Object.entries(wasm))await put(name,pack(data))
// Circuits and verification keys.
const api=await Barretenberg.new({backend:'Wasm',threads:1,skipSrsInit:true}),abi={},circuits={}
await api.srsInitSrs(await setupPoints(65536))
for(const [kind,source] of [['box',entry],['envelope',envelope]])for(const slots of sizes){
 const program=await compile(source(slots)),gz=Buffer.from(program.bytecode,'base64'),name=kind+'-'+slots
 const bytecode=gunzipSync(gz),stats=await api.circuitStats({circuit:{name,bytecode,verificationKey:new Uint8Array()},includeGatesPerOpcode:false,settings})
 const {bytes}=await api.circuitComputeVk({circuit:{name,bytecode},settings})
 await put(name+'.bin',pack(bytecode));await put(name+'.vk',bytes)
 files[name+'.vk'].data=Buffer.from(bytes).toString('base64')
 abi[name]={abi:program.abi,rows:stats.numGatesDyadic}
 circuits[name]={slots,gates:stats.numGates,rows:stats.numGatesDyadic,noir:program.noir_version,bytecode_sha256:sha256(bytecode),vk_sha256:sha256(bytes)}
}
await api.destroy()
// Setup data, split so that a small circuit loads only its own part.
const edges=[...new Set(Object.values(abi).map(x=>x.rows))].sort((a,b)=>a-b),{pointsBuf,g2Point}=await setupPoints(edges.at(-1)),parts=[]
let from=0
for(const to of edges){const name='setup-'+to+'.dat';await put(name,pointsBuf.subarray(from*64,to*64));parts.push({name,from});from=to}
const setup={first:pointsBuf.subarray(0,64).toString('base64'),g2:Buffer.from(g2Point).toString('base64'),parts}
const stub=path.join(root,'src','wasm-url.js'),web=x=>path.join(modules,x)
const result=await build({
 entryPoints:[path.join(root,'src','worker.js')],bundle:true,minify:true,format:'iife',target:'es2022',platform:'browser',write:false,legalComments:'none',
 define:{FILES:JSON.stringify(files),ABI:JSON.stringify(abi),SETUP:JSON.stringify(setup),'import.meta.url':'self.location.href'},
 plugins:[{name:'self-hosted',setup(b){
  b.onResolve({filter:/barretenberg(-threads)?\.js$/},()=>({path:stub}))
  b.onResolve({filter:/^@aztec-foundation\/bb\.js$/},()=>({path:web('@aztec-foundation/bb.js/dest/browser/index.js')}))
  b.onResolve({filter:/^@noir-lang\/acvm_js$/},()=>({path:web('@noir-lang/acvm_js/web/acvm_js.js')}))
  b.onResolve({filter:/^@noir-lang\/noirc_abi$/},()=>({path:web('@noir-lang/noirc_abi/web/noirc_abi_wasm.js')}))
 }}]
})
await put('worker.js',result.outputFiles[0].contents)
await put('LICENSES.txt',await fs.readFile(path.join(root,'LICENSES.txt')))
for(const x of Object.values(files))delete x.data
const lock=JSON.parse(await fs.readFile(path.join(root,'package-lock.json'))),used=['@aztec-foundation/bb.js','@noir-lang/noir_js','@noir-lang/acvm_js','@noir-lang/noirc_abi','@noir-lang/noir_wasm','esbuild']
await fs.writeFile(path.join(out,'manifest.json'),JSON.stringify({
 format:'ProofBIM/fast/v1',
 proof_system:'Barretenberg UltraHonk, zero-knowledge flavor, Poseidon2 transcript',
 packages:Object.fromEntries(used.map(n=>[n,{version:lock.packages['node_modules/'+n].version,integrity:lock.packages['node_modules/'+n].integrity}])),
 libraries:{'noir-lang/poseidon':'v0.4.0 (e105cdd5c79c222860d53c5dfdb8fa8012b291c0)'},
 setup:'First '+edges.at(-1)+' points of the Aztec BN254 setup, checked against the hashes pinned in Barretenberg v6.0.0',
 circuits,files
},null,1)+'\n')
for(const [n,x] of Object.entries(files))console.log(String(x.bytes).padStart(9),n)
process.exit() // bb.js keeps a handle open.
