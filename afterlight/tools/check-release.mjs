import {readFile,readdir,stat} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {resolve,relative,sep} from 'node:path'
import assert from 'node:assert/strict'
const base=resolve(process.argv[2]||'dist')
const raw=async name=>readFile(resolve(base,name))
const ver=JSON.parse(await raw('version.json'))
const html=String(await raw('index.html')), sw=String(await raw('sw.js'))
assert.match(ver.build,/^[a-f0-9]{20}$/)
assert.ok(sw.includes(ver.build))
assert.ok(!/\b(?:src|href)=["']\//.test(html),'Site must work from a subdirectory')
const manifest=JSON.parse(await raw('manifest.webmanifest'))
assert.equal(manifest.scope,'./')
assert.equal(manifest.start_url,'./')
assert.ok(manifest.icons.some(i=>i.sizes==='512x512'))
assert.ok(manifest.icons.some(i=>i.sizes==='192x192'))
for(const i of manifest.icons){
 const png=await raw(i.src)
 const size=Number(i.sizes.split('x')[0])
 assert.equal(png.readUInt32BE(16),size);assert.equal(png.readUInt32BE(20),size)
}
for(const key of ['index.html','macao.json.gz','GEODATA.txt','ribbon.wasm','mark.svg','manifest.webmanifest','touch.png']){
 assert.ok(ver.files[key],key)
}
for(const path of await readdir(base,{recursive:true})){
 if(!(await stat(resolve(base,path))).isFile())continue
 const name=relative(base,resolve(base,path)).split(sep).join('/')
 assert.ok(!/\.map$|secret|\.env|reference-only|\.log$|\.py$|\.pem$|\.sql$|\.zip$|(^|\/)\./i.test(name))
 if(['sw.js','version.json'].includes(name))continue
 assert.equal(createHash('sha256').update(await raw(name)).digest('hex'),ver.files[name],name)
 assert.ok(sw.includes(JSON.stringify(name)),name)
}
assert.ok(Object.keys(ver.files).some(n=>n.startsWith('assets/worker-')))
console.log('Verified build',ver.build,Object.keys(ver.files).length,'immutable payloads')
