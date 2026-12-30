import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname,resolve,sep} from 'node:path'
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json',
 '.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webp':'image/webp','.mp3':'audio/mpeg','.gz':'application/gzip','.webmanifest':'application/manifest+json',
 '.wasm':'application/wasm','.txt':'text/plain; charset=utf-8','.ktx2':'image/ktx2','.glb':'model/gltf-binary','.bin':'application/octet-stream'}
export async function host(directory,scope='/GTAMO/',beforeServe){
 let root=resolve(directory)
 const requests=[]
 const server=createServer(async(req,res)=>{
  try{
   const u=new URL(req.url,'http://127.0.0.1')
   const pathname=decodeURIComponent(u.pathname)
   if(!pathname.startsWith(scope))throw Error('scope')
   const name=pathname.slice(scope.length)||'index.html'
   if(!/^[A-Za-z0-9_./-]+$/.test(name) || name.split('/').some(n=>n.startsWith('.')))throw Error('name')
   const file=resolve(root,name)
   if(!file.startsWith(root+sep))throw Error('outside')
   const data=await readFile(file)
   requests.push(name)
   res.setHeader('Content-Type',mime[extname(name)]||'application/octet-stream')
   res.setHeader('Cache-Control','no-store')
   if(beforeServe)await beforeServe(name)
   res.end(data)
  }catch{res.writeHead(404);res.end('Not found')}
 })
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)})
 return {requests,url:'http://127.0.0.1:'+server.address().port+scope,
   use:path=>{root=resolve(path)},
   close:()=>new Promise(ok=>{server.close(ok);server.closeAllConnections()})}
}
