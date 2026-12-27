import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {MotorCamera} from '../src/render/motor-camera.ts'
import {wrap} from '../src/sim/walk.ts'

for(const [kind,width,length,height] of [['car',1.82,4.48,1.57],['bike',.74,2.01,1.92],['bus',2.42,9.25,3.36]])
test(kind+' follows the chassis immediately through bends, steering reversals, a yaw wrap and portrait rotation',()=>{
  const v={x:0,y:.2,z:0,kind,width,length,speed:0,yaw:3.1}
  const rig=new MotorCamera(),focus=new Vector3(),camera=new PerspectiveCamera(59,1,.055,6200)
  for(const [w,h] of [[951,585],[382,580],[320,568],[594,368],[932,348]]){
    const a=w/h
    camera.aspect=a;camera.fov=a<.78?69:a>1.85?56:59;camera.updateProjectionMatrix()
    for(let i=0;i<160;i++){
      v.speed=i<20?0:i<100?12:-3.5
      v.yaw=wrap(v.yaw+(i%44<22?1:-1)*v.speed*.002)
      v.x+=Math.sin(v.yaw)*v.speed/60;v.z+=Math.cos(v.yaw)*v.speed/60
      rig.follow(camera,focus,v,[],[],1/60)
      assert.ok(rig.safe)
      const forward=Math.atan2(focus.x-camera.position.x,focus.z-camera.position.z)
      assert.ok(Math.abs(wrap(forward-v.yaw))<1e-6)
      for(const x of [-width/2,width/2])for(const z of [-length/2,length/2])for(const h of [0,height]){
        const c=Math.cos(v.yaw),s=Math.sin(v.yaw)
        const projected=new Vector3(v.x+c*x+s*z,v.y+h,v.z+c*z-s*x).project(camera)
        assert.ok(Math.max(Math.abs(projected.x),Math.abs(projected.y))<.98&&projected.z>0&&projected.z<1)
      }
    }
  }
})
