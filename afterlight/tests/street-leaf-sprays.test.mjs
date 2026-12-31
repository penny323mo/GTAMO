import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {sprayMap,sprays} from '../src/city/leaf-sprays.ts'
import {streetTree} from '../src/city/street-trees.ts'
const tree=(close,variant)=>{const boughs=[];const plain=streetTree(close,variant,boughs).leaves;return {boughs,plain,g:sprays(boughs,close,5113+variant*977)}}
test('street crowns are made of separate sprays that face outwards and keep to the old outline',()=>{
 for(const close of [true,false])for(const variant of [0,1]){
  const {boughs,plain,g}=tree(close,variant),ix=g.index.array,p=g.attributes.position,n=g.attributes.normal,v=k=>new Vector3().fromBufferAttribute(p,k)
  assert.ok(boughs.length>=(close?18:6));assert.ok(ix.length/3<(close?2600:450),'triangles '+ix.length/3)
  for(let k=0;k<ix.length;k+=3){
   const a=v(ix[k]),face=v(ix[k+1]).sub(a).cross(v(ix[k+2]).sub(a))
   assert.ok(face.dot(new Vector3().fromBufferAttribute(n,ix[k]))>0,'a spray lit from behind')
  }
  plain.computeBoundingBox();const a=plain.boundingBox,b=g.boundingBox
  for(const k of ['x','y','z']){assert.ok(Math.abs(a.min[k]-b.min[k])<.95);assert.ok(Math.abs(a.max[k]-b.max[k])<.95)}
  assert.ok(b.min.y>2.2,'leaves hang into the footway: '+b.min.y)
 }
})
test('the leaf sheet keeps clear edges between sprays and a full middle',()=>{
 const {data,width:n}=sprayMap().image,t=n/2,a=(x,y)=>data[(x+y*n)*4+3]
 for(let i=0;i<n;i++)for(const e of [0,t-1,t,n-1]){assert.equal(a(e,i),0);assert.equal(a(i,e),0)}
 for(let q=0;q<4;q++){let full=0;for(let y=0;y<t;y++)for(let x=0;x<t;x++)if(a(q%2*t+x,(q>>1)*t+y))full++;assert.ok(full/t/t>.35&&full/t/t<.8,String(full/t/t))}
})
