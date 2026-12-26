import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3,Raycaster} from 'three'
import {setup} from './hail-world.mjs'
import {romaParking} from '../src/roma/parked-layout.ts'
import {romaCurb} from '../src/roma/furnish-layout.ts'
import {MotorCamera} from '../src/render/motor-camera.ts'

test('all 53 occupied bays have a visible centre and keep the near plane out of the Roma masonry',t=>{
 const {zone,waterfront,physics,close}=setup()
 t.after(close)
 const parked=waterfront.roma.parked,boom=new MotorCamera()
 const focus=new Vector3(),cam=new PerspectiveCamera(69,669/867,.055,6200)
 const ray=new Raycaster(),blocked=[]
 for(const p of romaParking(romaCurb)){
   const model=parked.take(p.seed),v={...model.target,kind:model.target.motorKind,speed:0}
   const {x,y,z,yaw}=v
   physics.replace(zone.obstacles)
   boom.reset()
   boom.update(cam,focus,v,{yaw,pitch:.18},zone.obstacles,zone.roma.cameraBounds,0)
   assert.ok(cam.position.distanceTo(focus)>v.length/2+1)
   zone.update(cam.position,0,0);zone.updateMatrixWorld(true)
   const visible=[]
   zone.roma.traverseVisible(o=>{if(o.isMesh&&!o.name.includes('foliage:'))visible.push(o)})
   const hits=(dx,dy)=>{
     ray.setFromCamera({x:dx,y:dy},cam)
     ray.near=cam.near;ray.far=cam.position.distanceTo(focus)-.13
     return ray.intersectObjects(visible,false)
   }
   const obstruction=hits(0,0).find(h=>!h.object.name.startsWith('curb.'))
   if(obstruction)blocked.push([p.seed,obstruction.object.name,+obstruction.distance.toFixed(3)])
   if(p.seed===6601)for(const u of [-.5,0,.5])for(const w of [-.6,0,.6]){
     const hit=hits(u,w).at(0)
     if(hit&&hit.distance<.95)blocked.push(['B1',u,w,hit.object.name])
   }
   const point=new Vector3(0,0,0)
   for(const i of [-1,1])for(const j of [-1,1])for(const h of [0,v.kind==='bike'?1.87:p.kind==='van'?1.91:1.49]){
     const side=i*v.width/2,fwd=j*v.length/2
     const ndc=point.set(x+Math.cos(yaw)*side+Math.sin(yaw)*fwd,y+h,z-Math.sin(yaw)*side+Math.cos(yaw)*fwd).project(cam)
     if(Math.abs(ndc.x)>1||Math.abs(ndc.y)>1||ndc.z<=0||ndc.z>=1)blocked.push([p.seed,'clipped',ndc.x,ndc.y])
   }
   assert.ok(parked.park(v))
 }
 assert.deepEqual(blocked,[],JSON.stringify(blocked))
})
