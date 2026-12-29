import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Mesh,PerspectiveCamera,Raycaster,Vector2,Vector3} from 'three'
import {setup} from './hail-world.mjs'
import {MotorCamera} from '../src/render/motor-camera.ts'
import {wrap} from '../src/sim/walk.ts'

// After a straight impact on Rua de Roma the camera was inside foliage
// for 13 frames. Replay the measured parking trajectory through the real
// static geometry. Use actual leaf triangles, not the camera's own proxies.
const samples=[
 [87.6094,-.273],[87.5309,-.7347],[87.3793,-1.2338],[87.1521,-1.7399],
 [86.849,-2.2452],[86.491,-2.4484],[86.1204,-2.4812],[85.7477,-2.4865],
 [85.3747,-2.4874],[85.0016,-2.4875],[84.6286,-2.4876],[84.299,-1.969],
 [84.1441,-.6103],[84.119,0]
]
test('B1 reverses out under the canopy after a straight impact without looking through the leaves',t=>{
 const {zone,waterfront,close}=setup()
 t.after(close)
 const {cameraBounds,furnish}=waterfront.roma
 const eye=new PerspectiveCamera(59,951/585,.055,6200),focus=new Vector3()
 const lens=new MotorCamera(),at=new Matrix4(),trees=[],ray=new Raycaster()
 const near=new Vector3(79,5,-2.4)
 furnish.update(near,0,0)
 for(const part of furnish.children.filter(o=>o.name.startsWith('roma:foliage:'))){
  for(let i=0;i<part.count;i++){
   part.getMatrixAt(i,at)
   if(new Vector3().setFromMatrixPosition(at).distanceTo(near)>15)continue
   const tree=new Mesh(part.geometry,part.material)
   tree.matrixWorld.copy(at);trees.push(tree)
  }
 }
 assert.ok(trees.length>6)
 const car={x:87.63,y:0,z:-2.46,yaw:1.5902,length:4.48,width:1.82,kind:'car',speed:0}
 const last=new Vector3()
 for(let i=0;i<30;i++)lens.follow(eye,focus,car,zone.obstacles,cameraBounds,1/60)
 last.copy(eye.position)
 let hit=0,move=0,yaw=0
 for(let i=1;i<samples.length;i++){
   const a=samples[i-1],b=samples[i]
   for(let j=1;j<=9;j++){
     car.x=a[0]+(b[0]-a[0])*j/9
     car.z=-2.4659+(car.x-87.6094)/Math.tan(car.yaw)
     car.speed=a[1]+(b[1]-a[1])*j/9
     lens.follow(eye,focus,car,zone.obstacles,cameraBounds,1/60)
     assert.equal(lens.safe,true)
     move=Math.max(move,eye.position.distanceTo(last))
     last.copy(eye.position)
     yaw=Math.max(yaw,Math.abs(wrap(Math.atan2(focus.x-last.x,focus.z-last.z)-car.yaw)))
     for(const u of [0,-.12,.12]){
       ray.setFromCamera(new Vector2(u,0),eye)
       ray.far=focus.distanceTo(last)-.3
       if(ray.intersectObjects(trees,false).length)hit++
     }
   }
 }
 t.diagnostic(JSON.stringify({hit,move,yaw}))
 assert.equal(hit,0)
 assert.ok(yaw<.001&&move<.145)
})

test('the follow camera does not bob to clear a crown outside the road as speed rises',t=>{
 const {zone,waterfront,close}=setup()
 t.after(close)
 const {cameraBounds}=waterfront.roma
 const camera=new PerspectiveCamera(59,951/585,.055,6200),focus=new Vector3()
 const lens=new MotorCamera()
 const car={x:61.341,y:0,z:-1.956,yaw:1.590208,length:4.48,width:1.82,kind:'car',speed:11.038}
 const approach=[
   [61.341,11.038],[62.875,11.881],[64.522,12.720],[66.280,13.557],[68.150,14.390],
   [70.131,15.220],[72.222,16.046],[74.422,16.868],[76.732,17.686],[79.151,18.500],
   [81.678,19.310],[84.313,20.115],[87.054,20.915]
 ]
 lens.follow(camera,focus,car,zone.obstacles,cameraBounds,1/60)
 const first=camera.position.y
 let last=first,jump=0,dip=0
 for(let i=1;i<approach.length;i++){
   const a=approach[i-1],b=approach[i]
   for(let j=1;j<=8;j++){
     car.x=a[0]+(b[0]-a[0])*j/8
     car.z=-1.956+(car.x-61.341)/Math.tan(car.yaw)
     car.speed=a[1]+(b[1]-a[1])*j/8
     lens.follow(camera,focus,car,zone.obstacles,cameraBounds,1/60)
     jump=Math.max(jump,Math.abs(camera.position.y-last))
     dip=Math.max(dip,first-camera.position.y)
     last=camera.position.y
     assert.ok(lens.safe)
   }
 }
 t.diagnostic(JSON.stringify({jump,dip}))
 assert.ok(jump<.06&&dip<.12)
})
