// Assemble a fresh, external *static* tree. The mutable latest/ page is
// independent of game SW caches. Never put private source in this tree.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {join,resolve} from 'node:path'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {verifyRelease} from '../../.github/afterlight/release.mjs'
import {fileURLToPath} from 'node:url'
const game=fileURLToPath(new URL('../',import.meta.url))
const [id,destination]=process.argv.slice(2)
assert.match(id,/^[a-f0-9]{20}$/)
assert.ok(destination)
const target=resolve(destination)
const landing=await readFile(new URL('./latest/index.html',import.meta.url))
assert.equal(createHash('sha256').update(landing).digest('hex'),'16fb7b5e650ea6819a4811636b2c378ee0eea0c8c0e6342b63cc42ed38dab69b')
// verifyRelease requires an empty destination which it creates itself.
for(const path of [target,join(target,'play'),join(target,'play',id)]){
  assert.equal(await verifyRelease(game,id,path),id)
}
await mkdir(join(target,'latest'))
await writeFile(join(target,'latest','index.html'),landing,{flag:'wx'})
await writeFile(join(target,'.nojekyll'),'',{flag:'wx'})
console.log('Prepared stable entries and immutable game',id)
