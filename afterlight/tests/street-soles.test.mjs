import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Object3D} from 'three'
import {ContactPools} from '../src/render/ground-light.ts'
const place=(p,i)=>{const m=new Matrix4();p.contact.getMatrixAt(i,m);return m.elements}
test('a passer-by darkens the ground under each shoe, and not between the feet',()=>{
 const p=new ContactPools(new Object3D(),true);p.begin(0,0)
 p.resident(10,0,20,Math.PI/2,undefined,[.1,.02,.3,0,-.1,.02,-.25,0])
 assert.equal(p.contact.count,2)
 // Facing east: ahead is +x, the person's left is north.
 let e=place(p,0);assert.ok(Math.abs(e[12]-10.3)<1e-5&&Math.abs(e[14]-19.9)<1e-5)
 e=place(p,1);assert.ok(Math.abs(e[12]-9.75)<1e-5&&Math.abs(e[14]-20.1)<1e-5)
 p.begin(0,0);p.resident(0,0,0,0,undefined,[.1,.02,.3,0,-.1,.4,-.25,0]);assert.equal(p.contact.count,1,'a raised foot leaves no mark')
 p.begin(0,0);p.resident(0,0,0,0);assert.equal(p.contact.count,1,'far figures keep one soft patch');p.dispose()
})
