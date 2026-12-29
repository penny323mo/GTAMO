import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera,Raycaster,Vector3,Matrix4,Mesh} from 'three'
import {setup} from './hail-world.mjs'
import {actor,baseHeight} from './height-fixture.mjs'
import {DoorBoard} from '../src/actors/door-board.ts'

// This is the recorded, resolved walker view after the fast thumb orbit.
// The view must still see the door when the bearing sweeps back behind B1.
// Test the triangles rendered by Three, independent of the coverage proxies.
test('B1 handover stays outside the actual Roma leaf sprays without cutting to the chase view',t=>{
 const {close,waterfront,zone}=setup()
 const {rig}=actor(baseHeight)
 t.after(()=>{rig.dispose();close()})
 const {furnish,parked,cameraBounds}=waterfront.roma
 const car={...parked.take(6601).target,kind:'car',seated:true,door:0,speed:0}
 const p={x:33.354086,y:0,z:-6.615923,yaw:0,ground:0}
 const runners=new Group()
 runners.position.set(-.394,-.017,.488);runners.add(rig.root)
 const eye=new PerspectiveCamera(59,951/585,.055,6200)
 const focus=new Vector3(33.744,1.263,-6.606),aim=new Vector3(car.x,1.5289,car.z)
 eye.position.set(33.649,1.905,-2.775)
 eye.lookAt(focus);eye.updateMatrixWorld()
 const board=new DoorBoard(car,true)
 assert.ok(board.begin(car,rig,p,eye,focus))
 const ray=new Raycaster(),foliage=[],at=new Matrix4()
 furnish.update(eye.position,0,0)
 for(const part of furnish.children.filter(o=>o.name.startsWith('roma:foliage:'))){
  for(let i=0;i<part.count;i++){
   part.getMatrixAt(i,at)
   if(new Vector3().setFromMatrixPosition(at).distanceTo(aim)>14)continue
   const m=new Mesh(part.geometry,part.material)
   m.matrixWorld.copy(at);m.name=part.name
   foliage.push(m)
  }
 }
 assert.ok(foliage.length>=3)
 let step=0,angle=0,pitch=0
 const prior=eye.position.clone(),rotation=eye.quaternion.clone(),hits=[]
 for(let i=0;i<126;i++){
   board.tick(1/60,p)
   eye.position.set(33.6128,6.1497,-10.9802)
   focus.copy(aim);eye.lookAt(focus);eye.updateMatrixWorld()
   board.camera(eye,focus,zone.obstacles,cameraBounds)
   step=Math.max(step,prior.distanceTo(eye.position))
   angle=Math.max(angle,rotation.angleTo(eye.quaternion)*180/Math.PI)
   pitch=Math.max(pitch,Math.abs(prior.y-eye.position.y))
   prior.copy(eye.position);rotation.copy(eye.quaternion)
   ray.near=eye.near
   for(const x of [0,-.23,.23]){
    ray.far=x===0?eye.position.distanceTo(focus)-.12:.7
    ray.setFromCamera({x,y:0},eye)
    const first=ray.intersectObjects(foliage,false)[0]
    if(first)hits.push([i,x,first.object.name,+first.distance.toFixed(3)])
   }
 }
 t.diagnostic(JSON.stringify({count:hits.length,examples:hits.slice(0,3),step,angle,pitch}))
 assert.equal(hits.length,0,'visible leaves between the lens and the driver')
 assert.ok(step<.32&&pitch<.15&&angle<4,'no side-to-side or sudden vertical cut')
 assert.ok(eye.position.distanceTo(new Vector3(33.6128,6.1497,-10.9802))<.001)
})
