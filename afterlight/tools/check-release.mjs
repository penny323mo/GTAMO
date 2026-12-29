import {readFile,readdir,stat} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {resolve,relative,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import {releaseStamp} from './mark-release.mjs'
import assert from 'node:assert/strict'
const base=resolve(process.argv[2]||'dist')
const raw=async name=>readFile(resolve(base,name))
const ver=JSON.parse(await raw('version.json'))
const html=String(await raw('index.html')), sw=String(await raw('sw.js'))
assert.match(ver.build,/^[a-f0-9]{20}$/)
assert.ok(sw.includes(ver.build))
assert.ok(!/\b(?:src|href)=["']\//.test(html),'Site must work from a subdirectory')
const manifest=JSON.parse(await raw('manifest.webmanifest'))
assert.equal(ver.game,'GTAmo')
assert.equal(manifest.name,ver.game)
assert.equal(manifest.short_name,ver.game)
assert.equal(manifest.id,'./')
assert.ok(html.includes('<title>GTAmo</title>'))
assert.match(ver.version,/^\d+\.\d+\.\d+$/)
for(const id of ['titleVersion','pauseVersion']){
  assert.equal(html.split('<small class="menuVersion" id="'+id+'">v'+ver.version+'</small>').length,2,
    'Missing or stale menu version: '+id)
}
const time=html.match(/<time id="titleUpdated" datetime="([^"]+)"[^>]*>更新 ([^<]+)<\/time>/)
assert.ok(time,'Missing release time')
const {updatedAt:updated}=await releaseStamp(resolve(fileURLToPath(new URL('../',import.meta.url))),undefined,true)
assert.equal(time[1],updated)
assert.equal(time[2],new Date(Date.parse(updated)+8*3600000).toISOString().slice(0,16).replaceAll('-','/').replace('T',' '))
assert.ok(html.includes('name="apple-mobile-web-app-title" content="GTAmo"'))
assert.ok(html.includes('rel="apple-touch-icon" sizes="180x180" href="./touch.png"'))
assert.ok(html.includes('src="./assets/macao-dusk.webp"'))
assert.equal((await raw('assets/macao-dusk.webp')).toString('ascii',8,12),'WEBP')
assert.equal(manifest.scope,'./')
const brand='assets/gtamo-skyline.webp'
assert.ok(ver.files[brand])
assert.ok(ver.files['assets/gtamo-tc.woff2'])
assert.equal((await raw('assets/gtamo-tc.woff2')).toString('ascii',0,4),'wOF2')
assert.ok((await raw('THIRD-PARTY.txt')).toString().includes('GTAmo UI TC'))
assert.equal(html.split('src="./'+brand+'"').length,3)
assert.equal((await raw(brand)).toString('ascii',8,16),'WEBPVP8X')
assert.equal(manifest.start_url,'./')
assert.ok(manifest.icons.some(i=>i.sizes==='512x512'))
assert.ok(manifest.icons.some(i=>i.sizes==='192x192'))
for(const i of [...manifest.icons,{src:'touch.png',sizes:'180x180'}]){
 const png=await raw(i.src)
 const size=Number(i.sizes.split('x')[0])
 assert.equal(png.readUInt32BE(16),size);assert.equal(png.readUInt32BE(20),size)
 assert.equal(png[25],2,'expected RGB PNG without an alpha channel')
 assert.equal(png.indexOf(Buffer.from('tRNS')),-1,'expected fully opaque PNG')
}
for(const key of ['index.html','macao.json.gz','GEODATA.txt','ribbon.wasm','mark.svg','manifest.webmanifest','touch.png','assets/macao-dusk.webp']){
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
