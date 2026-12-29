import assert from 'node:assert/strict'
import test from 'node:test'
import {figure,route} from './figure-ground-sample.mjs'

for(const name of ['tee','casual'])for(const height of [1.55,1.786,1.98]){
 test(name+' visible shoe in a 90 degree turn and a stop at '+height+' m',async()=>{
  const body=await figure(name,height)
  try{
   assert.ok(body.mesh.visible)
   assert.ok(body.ids.L.length>100&&body.ids.R.length>100)
   for(const grade of ['flat','up','down'])for(const pace of ['walk','run']){
    const {stages}=route(body,height,grade,true,pace)
    for(const [stage,r]of Object.entries(stages)){
     const id=JSON.stringify({name,height,grade,pace,stage,r})
     assert.ok(r.low> -3&&r.maxGap<4,id)
     assert.ok(r.locked>=2&&r.drift<1,id)
     assert.ok(r.knee<200,id)
    }
   }
  }finally{body.hero.dispose()}
 })
}
