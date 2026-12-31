import test from 'node:test'
import assert from 'node:assert/strict'
import {finishCrown} from '../src/city/street-instances.ts'
import {streetTree} from '../src/city/street-trees.ts'
test('finished street crowns carry smaller leaves and are lit more as one mass',()=>{
 for(const close of [true,false])for(const variant of [0,1]){
  const g=streetTree(close,variant).leaves,p=g.getAttribute('position'),n=g.getAttribute('normal'),uv=g.getAttribute('uv')
  g.computeBoundingBox();const c=g.boundingBox.getCenter(p.constructor===Object?undefined:g.boundingBox.min.clone())
  const outward=()=>{let s=0;for(let i=0;i<p.count;i++){const a=p.getX(i)-c.x,b=p.getY(i)-c.y,d=p.getZ(i)-c.z;s+=(a*n.getX(i)+b*n.getY(i)+d*n.getZ(i))/(Math.hypot(a,b,d)||1)}return s/p.count}
  const before=outward(),u=uv.getX(5);finishCrown(g)
  assert.ok(outward()>before+.05,before+' '+outward());assert.ok(Math.abs(uv.getX(5)-u*1.5)<1e-5)
  for(let i=0;i<n.count;i+=7)assert.ok(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<.02)
 }
})
