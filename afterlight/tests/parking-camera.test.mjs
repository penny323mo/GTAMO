import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {MotorCamera} from '../src/render/motor-camera.ts'
import {duo} from '../tools/hero/duo-sizes.mjs'
import {wrap} from '../src/sim/walk.ts'
for(const [kind,width,length] of [['car',1.79,4.72],['bike',.72,2.01],['bus',2.42,9.25]])
 test(kind+' reverse adds space behind the rear bumper without flipping the bearing or resetting manual orbit',()=>{
  const obstacles=[]
  for(const {width:w,height:h,id} of duo){
    const cam=new PerspectiveCamera(w/h<.78?69:w/h>1.85?56:59,w/h,.055,6200)
    const boom=new MotorCamera(),f=new Vector3(),p=new Vector3()
    const car={x:0,y:0,z:0,yaw:0,width,length,kind,speed:0}
    const look={yaw:0,pitch:.16}
    function frame(){
      boom.update(cam,f,car,look,obstacles,obstacles,1/60)
      assert.ok(boom.safe)
      return {behind:p.set(0,0,-length*.5-1).project(cam).y,angle:Math.atan2(-cam.position.x,-cam.position.z),eye:cam.position.clone()}
    }
    const start=frame()
    let old=start,maxJump=0
    for(let i=0;i<120;i++){
      car.speed=-Math.min(i*.06,4)
      const cur=frame()
      assert.ok(Math.abs(wrap(cur.angle))<.001)
      maxJump=Math.max(maxJump,cur.eye.distanceTo(old.eye));old=cur
    }
    assert.ok(old.behind>start.behind+.055,JSON.stringify([id,start.behind,old.behind]))
    assert.ok(old.behind>-.96&&old.behind<0)
    assert.ok(maxJump<.40,JSON.stringify([id,maxJump]))
    look.yaw=1.2
    for(let i=0;i<32;i++)old=frame()
    assert.ok(Math.abs(wrap(old.angle-look.yaw))<.001)
    look.yaw=0;car.speed=0
    for(let i=0;i<120;i++)old=frame()
    assert.ok(old.eye.distanceTo(start.eye)<.01,'neutral framing did not return '+id)
  }
})
