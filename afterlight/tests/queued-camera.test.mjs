import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {MotorCamera} from '../src/render/motor-camera.ts'
import {createVehicle} from '../src/actors/vehicle.ts'

// Use every skinned body, glass and lamp vertex to bound the real saloon
// ahead of the roof in side projection, independently of the camera hull.
function profile(){
 const car=createVehicle('car'),points=[]
 try{
  car.pose({distance:0,steer:0})
  car.root.updateMatrixWorld(true)
  for(const part of car.root.children)if(part.isSkinnedMesh)
   for(let i=0;i<part.geometry.attributes.position.count;i++)points.push(part.getVertexPosition(i,new Vector3()))
 }finally{car.dispose()}
 const hull=[]
 for(const p of points.sort((a,b)=>b.z-a.z))
  if(!hull.length||p.y>hull.at(-1).y)hull.push(p)
 assert.ok(hull.length>10)
 return hull
}

test('a saloon in the same queue clears the lamps without pitching the horizon at each pedal change',t=>{
 const hull=profile(),empty=[]
 for(const hz of [30,60,120]){
  const cam=new PerspectiveCamera(59,951/585,.055,6200),focus=new Vector3(),ray=new Vector3()
  const lens=new MotorCamera()
  const car={x:0,y:0,z:0,yaw:0,speed:0,width:1.794,length:4.72,kind:'car'}
  const next={x:.21,y:0,z:-6.3,yaw:0,speed:2.55,kind:'car'}
  let hi=-Infinity,lo=Infinity,clear=Infinity
  for(let i=0;i<4*hz;i++){
   car.speed=2.55+.78*Math.sin(2*Math.PI*i/(.47*hz))
   car.z+=car.speed/hz;next.z+=next.speed/hz
   lens.follow(cam,focus,car,empty,empty,1/hz,[next])
   cam.getWorldDirection(ray)
   assert.ok(lens.safe&&Math.abs(Math.atan2(ray.x,ray.z))<1e-6)
   const tilt=Math.asin(-ray.y)
   hi=Math.max(hi,tilt);lo=Math.min(lo,tilt)
   const tail=car.z-car.length/2
   for(const p of hull){
    const rise=(cam.position.y-.5)*(tail-next.z-p.z)/(tail-cam.position.z)
    clear=Math.min(clear,.5+rise-p.y)
   }
  }
  t.diagnostic(JSON.stringify({hz,pitchRange:hi-lo,clear}))
  assert.ok(clear>.025,'the traffic mesh must stay below the tail lamp sightline')
  assert.ok(hi-lo<.01&&hi<.28,'a following saloon must not force a crane shot')
 }
})

test('the outer lamp remains visible past a saloon tucked diagonally behind',()=>{
 const model=createVehicle('car')
 try{
  model.pose({distance:0,steer:0});model.root.updateMatrixWorld(true)
  for(const sign of [-1,1]){
   const lens=new MotorCamera(),cam=new PerspectiveCamera(59,951/585,.055,6200),focus=new Vector3()
   const player={x:0,y:0,z:0,yaw:0,speed:2.55,width:1.794,length:4.72,kind:'car'}
   const other={...player,x:sign,z:-4.95,yaw:.175*sign}
   for(let i=0;i<120;i++)lens.follow(cam,focus,player,[],[],1/60,[other])
   const tail=-player.length/2
   let nearest=Infinity
   for(const part of model.root.children)if(part.isSkinnedMesh){
    for(let i=0;i<part.geometry.attributes.position.count;i++){
     const v=part.getVertexPosition(i,new Vector3()).applyAxisAngle(new Vector3(0,1,0),other.yaw)
     const x=v.x+other.x,z=v.z+other.z
     const t=(z-cam.position.z)/(tail-cam.position.z)
     if(t<=0||t>=1||Math.abs(x)>player.width*t/2)continue
     nearest=Math.min(nearest,cam.position.y*(1-t)+.5*t-v.y)
    }
   }
   assert.ok(lens.safe&&Number.isFinite(nearest)&&nearest>.025,'tail light clearance '+nearest)
  }
 }finally{model.dispose()}
})

test('a scooter rolling up behind the Roma crossing does not tip a steady forward view',async t=>{
 const {createPerson}=await import('../src/actors/person.ts')
 const bike=createVehicle('bike'),hull=[]
 try{
  // Keep the frontmost and highest skin/helmet vertices of every rider.
  const points=[]
  for(let variant=0;variant<8;variant++){
   const rider=createPerson({variant,lod:'high'})
   bike.seat.add(rider.root)
   try{
    for(const steer of [-.44,0,.44]){
     bike.pose({distance:0,steer})
     rider.pose({action:'drive',vehicle:'bike',steer,time:3,speed:2})
     bike.root.updateMatrixWorld(true)
     bike.root.traverse(part=>{
      if(!part.isMesh||!part.visible)return
      for(let i=0;i<part.geometry.attributes.position.count;i++){
       const p=part.getVertexPosition(i,new Vector3()).applyMatrix4(part.matrixWorld)
       if(p.y>.5)points.push(p)
      }
     })
    }
   }finally{rider.dispose()}
  }
  points.sort((a,b)=>b.z-a.z)
  for(const p of points)if(!hull.length||p.y>hull.at(-1).y)hull.push(p)
 }finally{bike.dispose()}
 assert.ok(hull.some(p=>p.y>1.8)&&hull.some(p=>p.z>.7))
 for(const hz of [30,60,120]){
  const rig=new MotorCamera(),cam=new PerspectiveCamera(59,951/585,.055,6200),aim=new Vector3()
  const car={x:0,y:0,z:0,yaw:0,speed:2.56,length:4.72,width:1.794,kind:'car'}
  const other={kind:'bike',x:.25,y:0,z:-6.6,yaw:0,speed:3.24}
  const empty=[],traffic=[other],ray=new Vector3()
  let low=Infinity,high=-Infinity,clear=Infinity
  for(let i=0;i<hz*5;i++){
   const seconds=i/hz
   other.speed=seconds<2?3.24:2.56
   car.z+=car.speed/hz;other.z+=other.speed/hz
   rig.follow(cam,aim,car,empty,empty,1/hz,traffic)
   cam.getWorldDirection(ray)
   assert.ok(rig.safe&&Math.abs(ray.x)<1e-6&&ray.z>0)
   const angle=Math.asin(-ray.y)
   high=Math.max(high,angle);low=Math.min(low,angle)
   const tail=car.z-car.length/2
   for(const p of hull){
    const above=.5+(cam.position.y-.5)*(tail-other.z-p.z)/(tail-cam.position.z)
    clear=Math.min(clear,above-p.y)
   }
  }
  t.diagnostic(JSON.stringify({hz,rangeDegrees:(high-low)*180/Math.PI,clear}))
  assert.ok(clear>.025)
  assert.ok(high-low<.012,'tailing bike changed the horizon')
 }
})
