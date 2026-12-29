// Assemble a fresh, external *static* tree. The mutable latest/ page is
// independent of game SW caches. Never put private source in this tree.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {join,resolve} from 'node:path'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {verifyRelease} from '../../.github/afterlight/release.mjs'
import {fileURLToPath} from 'node:url'
const game=fileURLToPath(new URL('../',import.meta.url))
const [id,destination,mode]=process.argv.slice(2)
assert.ok(mode===undefined||mode==='--pages-game')
assert.match(id,/^[a-f0-9]{20}$/)
assert.ok(destination)
const target=resolve(destination)
const landing=await readFile(new URL('./latest/index.html',import.meta.url))
assert.equal(createHash('sha256').update(landing).digest('hex'),'cec486d6e8bc531c8436c67f67f186f92973aefd5b7b4da5a2511a1c7b6473c4')
// The Pages gameplay channel has a separate bookmark, manifest and
// offline scope. Never stage a replacement for the existing site root.
const scoped=mode==='--pages-game'
if(scoped)await mkdir(target)
else assert.equal(await verifyRelease(game,id,target),id)
for(const path of [join(target,'play'),join(target,'play',id)]){
  assert.equal(await verifyRelease(game,id,path),id)
}
if(!scoped){
  await mkdir(join(target,'latest'))
  await writeFile(join(target,'.nojekyll'),'',{flag:'wx'})
}
await writeFile(join(scoped?target:join(target,'latest'),'index.html'),landing,{flag:'wx'})
console.log('Prepared stable entries and immutable game',id)
