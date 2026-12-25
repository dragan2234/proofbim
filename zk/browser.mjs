// Drives an installed Google Chrome with a temporary profile. Serves the site like GitHub Pages:
// static files only, without cross-origin isolation headers. Set CHROME to use another browser.
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import http from 'node:http'
import {spawn} from 'node:child_process'
const root=path.join(import.meta.dirname,'..'),types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.txt':'text/plain'}
const wait=ms=>new Promise(r=>setTimeout(r,ms))
export async function open({headless=true}={}){
 const server=http.createServer(async(req,res)=>{
  const file=path.join(root,decodeURIComponent(new URL(req.url,'http://x').pathname))
  try{
   if(!file.startsWith(root+path.sep))throw Error()
   const data=await fs.readFile(file);res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Content-Length':data.length,'Cache-Control':'max-age=600'});res.end(data)
  }catch{res.writeHead(404);res.end()}
 })
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const site=`http://127.0.0.1:${server.address().port}/`,dir=await fs.mkdtemp(path.join(os.tmpdir(),'proofbim-chrome-')),downloads=path.join(dir,'downloads')
 await fs.mkdir(downloads)
 const chrome=spawn(process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',[...headless?['--headless=new']:[],'--remote-debugging-port=0','--user-data-dir='+dir,'--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-component-update','--disable-sync','--window-size=1280,900','about:blank'],{stdio:'ignore'})
 process.once('exit',()=>chrome.kill())
 let port;for(let i=0;i<100&&!port;i++){await wait(100);port=(await fs.readFile(path.join(dir,'DevToolsActivePort'),'utf8').catch(()=>'')).split('\n');if(port.length<2)port=null}
 if(!port)throw Error('Chrome did not start.')
 const socket=new WebSocket(`ws://127.0.0.1:${port[0]}${port[1]}`);await new Promise((r,e)=>{socket.onopen=r;socket.onerror=e})
 const calls=new Map(),requests=[],errors=[];let next=0
 const send=(method,params={},sessionId)=>new Promise((done,fail)=>{calls.set(++next,{done,fail,method});socket.send(JSON.stringify({id:next,method,params,sessionId}))})
 // Watches a page and every worker it starts.
 const watch=async id=>{
  await Promise.all([send('Network.enable',{},id),send('Runtime.enable',{},id),send('Target.setAutoAttach',{autoAttach:true,waitForDebuggerOnStart:true,flatten:true},id)])
  await send('Runtime.runIfWaitingForDebugger',{},id)
 }
 socket.onmessage=({data})=>{
  const m=JSON.parse(data),p=m.params
  if(m.id){const c=calls.get(m.id);calls.delete(m.id);return m.error?c.fail(Error(c.method+': '+m.error.message)):c.done(m.result)}
  if(m.method==='Target.attachedToTarget')watch(p.sessionId).catch(()=>{})
  if(m.method==='Network.requestWillBeSent')requests.push(p.request.url)
  if(m.method==='Runtime.exceptionThrown')errors.push(p.exceptionDetails.exception?.description||p.exceptionDetails.text)
  if(m.method==='Runtime.consoleAPICalled'&&['error','warning'].includes(p.type))errors.push(p.args.map(a=>a.value??a.description).join(' '))
 }
 const version=(await send('Browser.getVersion')).product
 await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:downloads,eventsEnabled:false})
 return {
  site,version,requests,errors,downloads,wait,
  async page(url){
   const {targetId}=await send('Target.createTarget',{url:'about:blank'}),{sessionId}=await send('Target.attachToTarget',{targetId,flatten:true})
   await watch(sessionId);await send('Page.enable',{},sessionId);await send('DOM.enable',{},sessionId)
   const run=async code=>{const r=await send('Runtime.evaluate',{expression:code,awaitPromise:true,returnByValue:true},sessionId);if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value}
   const until=async(code,ms=60000)=>{const end=Date.now()+ms;while(!await run(code)){if(Date.now()>end)throw Error('Timed out: '+code);await wait(50)}}
   const go=async to=>{await send('Page.navigate',{url:site+to},sessionId);await until("document.readyState==='complete'&&location.href!=='about:blank'")}
   await go(url)
   return {run,until,go,
    async files(selector,...files){const {root}=await send('DOM.getDocument',{},sessionId),{nodeId}=await send('DOM.querySelector',{nodeId:root.nodeId,selector},sessionId);await send('DOM.setFileInputFiles',{nodeId,files},sessionId)},
    size:(width,height)=>send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<500},sessionId),
    media:media=>send('Emulation.setEmulatedMedia',{media},sessionId),
    shot:async file=>fs.writeFile(file,Buffer.from((await send('Page.captureScreenshot',{captureBeyondViewport:true},sessionId)).data,'base64')),
    close:()=>send('Target.closeTarget',{targetId})}
  },
  async download(prefix){for(let i=0;i<100;i++){const name=(await fs.readdir(downloads)).filter(x=>x.startsWith(prefix)&&!x.endsWith('.crdownload')).at(-1);if(name)return path.join(downloads,name);await wait(50)}throw Error('No download: '+prefix)},
  async close(){await send('Browser.close').catch(()=>{});socket.close();server.close();await wait(500);await fs.rm(dir,{recursive:true,force:true,maxRetries:5})}
 }
}
