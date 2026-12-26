import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'
import {createCoastDistrict} from '../src/roma/coast-district.ts'

test('overlapping petal shoulders shield the recessed drum at mid-height at bridge and shore distances',()=>{
 const c=createCoastDistrict([]),x=-185.1,z=348.9
 try{
  for(const d of [48,243]){
   c.update(new Vector3(x,1.7,z-d),.07,0);c.updateMatrixWorld(true)
   const m=[]
   c.traverseVisible(o=>{if(o.isMesh)m.push(o)})
   let exposed=0
   for(let i=0;i<64;i++){
     const a=i*Math.PI/32,dx=Math.sin(a),dz=Math.cos(a)
     const ray=new Raycaster(new Vector3(x+12*dx,7.05,z+12*dz),new Vector3(-dx,0,-dz))
     const hit=ray.intersectObjects(m,false)[0]
     if(!hit||hit.distance>5.9)exposed++
   }
   assert.ok(exposed<=4,d+' m exposed '+exposed+' / 64')
  }
 }finally{c.dispose()}
})
