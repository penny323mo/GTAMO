import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,writeFile,mkdir,readFile,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {releaseStamp} from '../tools/mark-release.mjs'

test('new game source and offline worker automatically advance the release time, rebuilding and running tests do not',async t=>{
 const path=await mkdtemp(join(tmpdir(),'gtamo-release-'))
 t.after(()=>rm(path,{recursive:true,force:true}))
 for(const d of ['public','src','tools','tests'])await mkdir(join(path,d))
 const update=(name,value)=>writeFile(join(path,name),value)
 for(const name of ['src/app.ts','public/mark.svg','index.html','package.json','package-lock.json','vite.config.ts','tools/service-worker.js','tools/rapier-asset.mjs','tools/seal.mjs'])await update(name,'1')
 const times=['2026-12-28T22:30:18Z','2026-12-29T12:35:13Z','2026-12-29T14:42:00Z']
 const stamp=async i=>releaseStamp(path,()=>new Date(times[i]))
 const a=await stamp(0)
 await update('tests/unrelated.mjs','2')
 assert.deepEqual(await stamp(1),a)
 await update('src/app.ts','2')
 await assert.rejects(releaseStamp(path,undefined,true),/stale/i)
 const b=await stamp(1)
 assert.notEqual(a.source,b.source);assert.equal(b.updatedAt,new Date(times[1]).toISOString())
 await update('tools/service-worker.js','fix')
 const c=await stamp(2)
 assert.notEqual(b.source,c.source);assert.equal(c.updatedAt,new Date(times[2]).toISOString())
 assert.deepEqual(c,JSON.parse(await readFile(join(path,'release-time.json'),'utf8')))
 assert.deepEqual(c,await releaseStamp(path,undefined,true))
})
