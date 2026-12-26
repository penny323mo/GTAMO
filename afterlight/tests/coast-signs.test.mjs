import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createCoastDistrict} from '../src/roma/coast-district.ts'

test('the shared wayfinding sheet retains every visible tram and market sign and hides the others',()=>{
 const c=createCoastDistrict([])
 try{
   const signs=c.getObjectByName('coast:direction-boards')
   assert.ok(signs&&signs.children.length===1)
   const mesh=signs.children[0],g=mesh.geometry,ref=g.index
   for(const [x,z] of [[62,311],[40,237],[265,385],[-50,110],[190,263],[63,310]]){
     c.update(new Vector3(x,1.73,z),.5,.4)
     const tram=c.getObjectByName('coast:tram').visible
     const market=c.getObjectByName('coast:star').visible
     assert.equal(g.index,ref)
     const n=(tram?24:0)+(market?6:0)
     assert.equal(g.drawRange.count,n)
     assert.equal(mesh.visible,n>0)
     for(let i=0;i<n;i++){
       const east=g.attributes.position.getX(ref.getX(i))>170
       assert.ok(east?market:tram)
     }
   }
 }finally{c.dispose()}
})
