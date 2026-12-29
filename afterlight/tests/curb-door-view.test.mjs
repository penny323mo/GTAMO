import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3,Raycaster} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {setup} from './hail-world.mjs'
import {DoorBoard} from '../src/actors/door-board.ts'
import {nearSolids,intersects} from '../src/render/chase.ts'

// Resolved walker and motor cameras at B1. Use the street, real clipped
// shell, moving skeleton and actual lens to measure what a player can see.
for(const [name,x,z,eyeX,eyeZ,aimX,aimZ] of [
 ['fixed rear',33.324882,-6.490193,32.871148,-10.315879,33.226391,-6.499366],
 ['full journey',33.314368,-6.496506,32.871688,-10.323487,33.215903,-6.505963],
 ['transfer',33.354086,-6.615923,32.831899,-10.432868,33.255446,-6.623330],
])test('B1 shows the handle, crouch and doorway before the rear camera rises, '+name,t=>{
 const {waterfront,zone,close}=setup(),{rig}=actor(baseHeight)
 t.after(()=>{rig.dispose();close()})
 const {parked,cameraBounds}=waterfront.roma,model=parked.take(6601)
 const m={...model.target,kind:'car',seated:true,door:0}
 const p={x,y:0,z,yaw:0}
 const c=new PerspectiveCamera(59,951/585,.055,6200)
 const focus=new Vector3(aimX,1.264867,aimZ)
 c.position.set(eyeX,1.905126,eyeZ);c.lookAt(focus)
 const rear=new Vector3(33.612817,6.149671,-10.980232)
 const aim=new Vector3(m.x,1.5289,m.z)
 const last=c.position.clone(),q=c.quaternion.clone()
 const boxes=nearSolids(zone.obstacles,cameraBounds,m,12)
 const ray=new Raycaster(),head=new Vector3(),hip=new Vector3(),door=new Vector3()
 const panels=model.root.children.filter(o=>o.isMesh&&!o.isInstancedMesh)
 const visible=v=>{
   ray.set(c.position,v.clone().sub(c.position).normalize())
   ray.far=v.distanceTo(c.position)-.04
   return !ray.intersectObjects(panels,false).length
 }
 rig.pose({time:0,action:'idle',speed:0})
 model.seat.add(rig.root);model.sync(m)
 const board=new DoorBoard(m,true)
 assert.ok(board.begin(m,rig,p,c,focus))
 rig.reset()
 let peak=0,spin=0,uncovered=0,large=0,bent=0,steps=0,seen=0,handle=0
 while(board.locked&&steps++<170){
   board.tick(1/60,p)
   rig.pose({time:steps/60,speed:0,action:'drive',vehicle:'car'})
   board.pose();model.sync(m);model.doorAngle(m.door)
   model.root.updateMatrixWorld(true)
   c.position.copy(rear);focus.copy(aim);c.lookAt(focus)
   board.camera(c,focus,zone.obstacles,cameraBounds)
   c.updateMatrixWorld()
   peak=Math.max(peak,c.position.distanceTo(last))
   spin=Math.max(spin,c.quaternion.angleTo(q)*180/Math.PI)
   assert.ok(!boxes.some(b=>intersects(b,c.position,c.position,c.position.y,c.position.y,.2)||
     intersects(b,c.position,focus,focus.y-.1,focus.y+.1,.145)),'street obstruction at '+steps)
   last.copy(c.position);q.copy(c.quaternion)
   if(m.door<.12)continue
   const hinge=model.root.getObjectByName('curb-door')
   door.set(-.91,.845,.149).sub(hinge.position).applyMatrix4(hinge.matrixWorld)
   rig.joints.head.getWorldPosition(head);rig.joints.pelvis.getWorldPosition(hip)
   if(hip.y<.605)continue
   seen++
   if(visible(head)&&visible(hip))uncovered++
   const h=head.clone().project(c),b=hip.clone().project(c),l=door.clone().project(c)
   const size=Math.hypot((h.x-b.x)*c.aspect,h.y-b.y)/2
   if(Math.max(Math.abs(h.x),Math.abs(h.y),Math.abs(b.x),Math.abs(b.y))<.87&&size>.145)large++
   if(hip.y<.86&&visible(head)&&c.position.y<3.65&&size>.118)bent++
   if(Math.abs(l.x)<.78&&Math.abs(l.y)<.78&&visible(door)&&c.position.distanceTo(door)<3.8)handle++
 }
 t.diagnostic(JSON.stringify({steps,peak,spin,seen,uncovered,large,bent,handle}))
 assert.ok(seen>=32&&uncovered>=.9*seen)
 assert.ok(large>=.75*seen,'torso should read above the car rather than shrink behind its roof')
 assert.ok(bent>=8&&handle>=20,'see the handle and the crouch from beside the open leaf')
 assert.ok(peak<.12&&spin<4)
 assert.ok(c.position.distanceTo(rear)<.001&&focus.distanceTo(aim)<.001)
})
