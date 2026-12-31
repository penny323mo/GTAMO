import {test} from 'node:test'
import assert from 'node:assert/strict'
import {BufferGeometry,Float32BufferAttribute,Matrix4,Vector3} from 'three'
import {Tufts,tufts} from '../src/render/tufts.ts'
import {pavedBy} from '../src/roma/public-walks.ts'
const slab=(y=.01)=>{const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute([0,y,0, 0,y,6, 3,y,6, 0,y,0, 3,y,6, 3,y,0],3));return g}
const flip=g=>{const p=g.attributes.position.array;for(let i=0;i<p.length;i+=9)for(let k=0;k<3;k++)[p[i+3+k],p[i+6+k]]=[p[i+6+k],p[i+3+k]];return g}
test('laid paving is known from its own triangles, whichever way they wind',()=>{
 for(const g of [slab(),flip(slab())]){
  const paved=pavedBy([g])
  assert.ok(paved(1,1)&&paved(2.9,5.9)&&paved(.1,3));assert.ok(!paved(-.3,1)&&!paved(3.4,2)&&!paved(1,6.4))
 }
 assert.ok(!pavedBy([slab(.9)])(1,1),'a rail or a bench is not paving')
})
test('blades grow round the viewer, never on a path, and stay put',()=>{
 const paved=pavedBy([slab()]),t=new Tufts((x,z)=>!paved(x,z)),m=new Matrix4(),v=new Vector3()
 const all=()=>Array.from({length:t.count},(_,i)=>{t.getMatrixAt(i,m);v.setFromMatrixPosition(m);return [v.x,v.z]})
 t.look(1,1);const first=all();assert.ok(first.length>800&&first.length<=tufts.most,'tufts '+first.length)
 for(const [x,z] of first){assert.ok(!(x>0&&x<3&&z>0&&z<6),'grass on the path at '+x+','+z);assert.ok(Math.hypot(x-1,z-1)<tufts.reach)}
 t.look(3,1);const next=new Set(all().map(p=>p.join()));assert.ok(first.filter(([x,z])=>Math.hypot(x-3,z-1)<9&&Math.hypot(x-1,z-1)<9).every(p=>next.has(p.join())),'blades jump as the viewer walks')
 t.look(200,200);t.dispose()
})
