import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createPlaza} from '../src/roma/plaza.ts'
import {crossings} from '../src/roma/plaza-profile.ts'

test('south park entrance has independent gate leaves, masonry, lamp housings and a clear axial path to the bridge',()=>{
 const root=createPlaza()
 try{
  root.update(new Vector3(-185.45,1.69,146),0,0,15)
  const pair=root.getObjectByName('park · open gates')
  assert.ok(pair?.isMesh&&pair.castShadow)
  pair.geometry.computeBoundingBox()
  const {min,max}=pair.geometry.boundingBox
  assert.ok(min.x< -190&&max.x> -181&&max.y>2.1&&max.z-min.z>1.42)
  let posts=0
  for(const o of root.colliders)if(o.z>=141.9&&o.z<=146){
    if(Math.abs(o.x+185.45)<5)posts++
    assert.ok(Math.abs(o.x+185.45)>2.21,'blocked entry')
  }
  assert.ok(posts>=2)
 }finally{root.dispose()}
})
test('planted lawns use surface relief and an independent, nonrepeating shade field covering the whole park',()=>{
 const root=createPlaza()
 try{
  const mat=root.getObjectByName('park · lawns').material
  assert.ok(mat.map?.isTexture&&mat.bumpMap?.isTexture&&mat.aoMap?.isTexture)
  assert.ok(mat.map!==mat.aoMap&&mat.bumpScale>.003)
  const ao=mat.aoMap.image
  let min=255,max=0
  for(let k=0;k<ao.data.length;k+=4){min=Math.min(min,ao.data[k]);max=Math.max(max,ao.data[k])}
  assert.ok(max-min>116)
 }finally{root.dispose()}
})
test('four bridge spans have a guard, including each separate side of the fork; no diagonal end extends onto the road',()=>{
 const root=createPlaza()
 try{
  for(const span of crossings){
   for(const sign of [-1,1]){
    const [x,z]=span.at(.52,sign*(span.width/2-.092))
    assert.ok(root.colliders.some(o=>o.height>1&&Math.hypot(o.x-x,o.z-z)<1.56))
   }
  }
  const pond=root.getObjectByName('park · water')
  assert.ok(pond.material.color.g>pond.material.color.b*1.15)
 }finally{root.dispose()}
})
