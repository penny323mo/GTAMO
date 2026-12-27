import {test} from 'node:test'
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

test('a changed model with an unchanged JS entry must get a distinct document identity',t=>{
 const cwd=mkdtempSync(join(tmpdir(),'afterlight-seal-'))
 t.after(()=>rmSync(cwd,{recursive:true,force:true}))
 const put=(name,body)=>writeFileSync(join(cwd,name),body)
 mkdirSync(join(cwd,'tools'))
 mkdirSync(join(cwd,'dist/assets'),{recursive:true})
 put('tools/service-worker.js',readFileSync('tools/service-worker.js'))
 put('package.json',JSON.stringify({version:'0.1.0'}))
 put('dist/assets/index-stable.js','export {}')
 put('dist/index.html','<!doctype html><html><head></head><body></body></html>')
 function release(model){
   put('dist/assets/long.glb',model)
   execFileSync(process.execPath,[resolve('tools/seal.mjs')],{cwd})
   const html=readFileSync(join(cwd,'dist/index.html'),'utf8')
   const version=JSON.parse(readFileSync(join(cwd,'dist/version.json')))
   assert.equal(createHash('sha256').update(html).digest('hex'),version.files['index.html'])
   return {html,version}
 }
 const first=release('A'),second=release('B')
 assert.notEqual(first.version.build,second.version.build)
 assert.equal(first.version.files['assets/index-stable.js'],second.version.files['assets/index-stable.js'])
 assert.notEqual(first.html,second.html,'an old document must be distinguishable before asking for control')
 assert.deepEqual(release('B'),second,'re-sealing the same release must be deterministic')
 assert.equal(second.html.match(/<meta name="afterlight-release" content="[a-f0-9]{64}">/g)?.length,1)
})
