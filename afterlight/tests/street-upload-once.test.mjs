import test from 'node:test'
import assert from 'node:assert/strict'
import {readdirSync,readFileSync,statSync} from 'node:fs'
import {BoxGeometry,InstancedMesh,Matrix4,MeshBasicMaterial} from 'three'
import {chunksOf} from '../src/render/draw-ranges.ts'

const files=d=>readdirSync(d).flatMap(n=>{const p=d+'/'+n;return statSync(p).isDirectory()?files(p):/\.ts$/.test(n)?[p]:[]})
test('no buffer is marked for upload in every picture',()=>{
 // The renderer sends such a buffer whole, sixty times a second, changed or not. Two megabytes went that way.
 assert.deepEqual(files('src').filter(f=>/DynamicDrawUsage|StreamDrawUsage/.test(readFileSync(f,'utf8'))),[])
})
test('only the instances on show are sorted for drawing, and the lasting ones once',()=>{
 const m=new InstancedMesh(new BoxGeometry(),new MeshBasicMaterial(),20000),at=new Matrix4()
 for(let i=0;i<20000;i++)m.setMatrixAt(i,at.makeTranslation(i,0,0))
 m.count=3000;m.userData.fixedRows=2000
 const a=chunksOf(m);assert.equal(a.rows,3000);assert.ok(a.n*a.size<3000+a.size)
 // A new set of passing detail: the first rows keep their boxes, the rest are read again.
 for(let i=2000;i<3000;i++)m.setMatrixAt(i,at.makeTranslation(-i,0,0))
 m.instanceMatrix.needsUpdate=true
 const b=chunksOf(m,a),c=chunksOf(m)
 assert.deepEqual([...b.box],[...c.box]);assert.notDeepEqual([...a.box],[...b.box]);assert.deepEqual([...b.long],[...c.long])
})
