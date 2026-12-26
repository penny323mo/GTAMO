import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {MotorCamera} from '../src/render/motor-camera.ts'
import {wrap} from '../src/sim/walk.ts'

const kinds=[['car',1.794,4.72,1.57],['van',1.768,4.81,1.96],['bike',.645,1.974,1.92],['bus',2.42,9.25,3.36]]
const sizes=[[382,580],[669,902],[594,368],[951,585],[320,568],[390,844],[844,390],[1365,768]]
const none=[]
for(const [kind,width,length,height] of kinds)test(kind+' driver sees the vehicle across portrait and wide screens, including a side orbit',()=>{
  const v={x:24,y:.11,z:-8,kind:kind==='van'?'car':kind,yaw:1.2,length,width,speed:0}
  const boom=new MotorCamera(),focus=new Vector3(),point=new Vector3()
  for(const [w,h] of sizes){
    const cam=new PerspectiveCamera(w/h<.78?69:w/h>1.85?56:59,w/h,.055,6200)
    boom.reset()
    let maxJump=0,last=new Vector3()
    for(let i=0;i<=240;i++){
      const yaw=v.yaw+i*Math.PI/120
      boom.update(cam,focus,v,{yaw,pitch:.16},none,none,1/60)
      assert.ok(boom.safe,kind+' '+w+' on '+i)
      const angle=Math.atan2(focus.x-cam.position.x,focus.z-cam.position.z)
      assert.ok(Math.abs(wrap(yaw-angle))<.001,'free orbit stalled at '+w+' on '+i)
      if(i)maxJump=Math.max(maxJump,cam.position.distanceTo(last))
      last.copy(cam.position)
      for(const sx of [-.5,.5])for(const sz of [-.5,.5])for(const dy of [0,height]){
        const x=sx*width,z=sz*length,s=Math.sin(v.yaw),c=Math.cos(v.yaw)
        point.set(v.x+c*x+s*z,v.y+dy,v.z+c*z-s*x).project(cam)
        assert.ok(Math.abs(point.x)<.98&&Math.abs(point.y)<.98&&point.z>0&&point.z<1,JSON.stringify([kind,w,i,point]))
      }
    }
    assert.ok(maxJump<.67,'jerk '+maxJump+' at '+w)
  }
})
test('drive away from a wall without crossing the stone, recover distance and gain speed smoothly',()=>{
 const camera=new PerspectiveCamera(59,1.63,.055,6200),focus=new Vector3(),boom=new MotorCamera()
 const wall=[{x:1,z:-4.98,width:22,depth:.55,height:8,base:0,yaw:0}]
 const v={x:0,y:0,z:0,yaw:0,width:1.82,length:4.48,kind:'car',speed:0}
 const look={yaw:0,pitch:.18}
 let last=0
 for(let i=0;i<120;i++){
   boom.update(camera,focus,v,look,wall,none,1/60)
   assert.ok(boom.safe)
   assert.ok(camera.position.z> -4.7)
   const d=camera.position.distanceTo(focus)
   if(i)assert.ok(Math.abs(d-last)<.058)
   last=d
   v.speed=Math.min(25,v.speed+.289)
   v.z+=v.speed/60
 }
 assert.ok(last>9)
})
