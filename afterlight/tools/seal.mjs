import {readFile,writeFile,readdir,stat} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {resolve,sep} from 'node:path'
const digest=value=>createHash('sha256').update(value).digest('hex')
const dir=resolve('dist')
const files={}
for(const path of (await readdir(dir,{recursive:true})).sort()){
  const file=resolve(dir,path),name=path.split(sep).join('/')
  if(!(await stat(file)).isFile() || name==='sw.js' || name==='version.json')continue
  if(!/^(?:assets\/[\w.-]+\.(?:js|css|wasm|ktx2|glb|ogg|webp|woff2)|index\.html|manifest\.webmanifest|mark\.svg|lantern-(?:192|512|mask)\.png|touch\.png|ribbon\.wasm|macao\.json\.gz|GEODATA\.txt|THIRD-PARTY\.txt)$/.test(name))
    throw Error('Unreviewed public asset '+name)
  files[name]=digest(await readFile(file))
}
const worker=await readFile('tools/service-worker.js','utf8')
const release={game:'Macao Afterlight',version:JSON.parse(await readFile('package.json','utf8')).version,files}
const build=digest(JSON.stringify(release)+worker).slice(0,20)
const version=JSON.stringify({...release,build})+'\n'
await writeFile(resolve(dir,'version.json'),version)
const expected={...files,'version.json':digest(version)}
await writeFile(resolve(dir,'sw.js'),'const BUILD='+JSON.stringify(build)+',FILES='+JSON.stringify(expected)+';\n'+worker)
console.log('Sealed',build,'with',Object.keys(files).length,'assets')
