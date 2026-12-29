// The release date travels with its inputs, independent of CDN time, the
// player's clock and a repeated build of the same source tree.
import {createHash} from 'node:crypto'
import {readFile,readdir,writeFile,rename} from 'node:fs/promises'
import {dirname,join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'

export async function releaseStamp(root,now=()=>new Date(),verify=false){
 const names=['index.html','package.json','package-lock.json','vite.config.ts',
   'tools/rapier-asset.mjs','tools/seal.mjs','tools/service-worker.js']
 for(const dir of ['src','public']){
  for(const e of await readdir(join(root,dir),{recursive:true,withFileTypes:true})){
   if(e.isSymbolicLink())throw Error('Unexpected link in release inputs')
   if(!e.isFile()||e.name==='.DS_Store')continue
   names.push(join(e.parentPath,e.name).slice(root.length+1))
  }
 }
 const hash=createHash('sha256')
 for(const path of names.sort()){
  const digest=createHash('sha256').update(await readFile(join(root,path))).digest()
  hash.update(path).update('\0').update(digest)
 }
 const source=hash.digest('hex')
 const file=join(root,'release-time.json')
 let previous
 try{previous=JSON.parse(await readFile(file,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e}
 if(previous?.source===source&&typeof previous.updatedAt==='string'&&
     new Date(previous.updatedAt).toISOString()===previous.updatedAt)return previous
 if(verify)throw Error('Stale game release time. Build the current sources before packaging.')
 const updated={source,updatedAt:now().toISOString()}
 const next=file+'.'+process.pid+'.tmp'
 await writeFile(next,JSON.stringify(updated,null,2)+'\n',{flag:'wx'})
 await rename(next,file)
 return updated
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const root=dirname(dirname(fileURLToPath(import.meta.url)))
 const verify=process.argv.includes('--check')||process.env.CI==='true'||process.env.VERCEL==='1'
 const stamp=await releaseStamp(root,undefined,verify)
 console.log('GTAmo',stamp.updatedAt,stamp.source.slice(0,12))
}
