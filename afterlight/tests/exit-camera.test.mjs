import assert from 'node:assert/strict'
import test from 'node:test'
import {Vector3,PerspectiveCamera} from 'three'
import {ExitCamera} from '../src/render/exit-camera.ts'
import {MotorCamera} from '../src/render/motor-camera.ts'
import {ChaseCamera,indexSolids,intersects} from '../src/render/chase.ts'

const dt=1/60,duration=1.56
const cases=[
  ['open street',[]],
  ['post outside the short boom',[[-.83,-5.8,3]]],
  ['post across the two sight lines',[[-.96,-3.2,2.2]]],
  ['post in the cross fade',[[-1.07,-5,3.2]]],
  ['post behind the car',[[.08,-4.6,2.3]]],
  ['post beside the landing',[[-.9,-4.5,3.4]]],
  ['beam above the crossing',[[-1.01,-5.68,2.2,.42,.43,2.66]]],
  ['left around the car',[],1],
  ['right around the car',[],-1],
  ['reverse a manual orbit',[],2]
]
for(const [title,posts,drag=0] of cases)for(const heading of [0,Math.PI]){
  test('exit camera · '+title+' · '+(heading?'south':'north'),t=>{
    const c=Math.cos(heading),s=Math.sin(heading),x=37.4,z=-12
    const items=posts.map(([u,v,height,width=.18,depth=.18,base=0])=>({
      x:x+c*u+s*v,z:z-s*u+c*v,width,depth,base,height,yaw:heading
    }))
    const car={x,z,y:0,speed:0,width:1.82,length:4.48,yaw:heading,kind:'car'}
    const p={x:x-1.53*c,z:z+1.53*s,y:0,ground:0,speed:0,yaw:heading}
    const camera=new PerspectiveCamera(63,669/867,.05,200),focus=new Vector3()
    const vCam=new MotorCamera(),chase=new ChaseCamera(),solids=indexSolids(items)
    vCam.follow(camera,focus,car,items,[],dt)
    assert.ok(vCam.safe)
    const transition=new ExitCamera(camera,focus,car)
    const last=camera.position.clone(),lastAim=focus.clone(),again=new Vector3(),aim2=new Vector3()
    let peak=0,aimPeak=0,step=0,blocked=0,arrival=0,maxTurn=0
    const prevLook=new Vector3().subVectors(focus,last).normalize()
    for(let k=1;k<=98;k++){
      const u=Math.min(1,k*dt/duration),a=Math.max(0,Math.min(1,(u-.07)/.8))
      const swing=drag===2?1.32*Math.sin(2*Math.PI*a):drag*2.71*a
      const look={yaw:heading+swing,pitch:.18+(drag?.19*Math.sin(a*Math.PI):0)}
      chase.update(camera,focus,p,look,1,items,dt)
      assert.ok(chase.safe)
      const to=camera.position.clone(),target=focus.clone()
      if(u<1){
        transition.update(u,camera,focus,items)
        again.copy(camera.position);aim2.copy(focus)
        transition.update(u,camera,focus,items)
        assert.ok(again.distanceTo(camera.position)<1e-10&&aim2.distanceTo(focus)<1e-10,'duplicate draw drift')
      }
      const eye=camera.position,delta=eye.distanceTo(last)
      if(k===1)assert.ok(delta<.25,'jump at the door handle '+delta)
      if(delta>peak){step=k;peak=delta}
      aimPeak=Math.max(aimPeak,focus.distanceTo(lastAim))
      const direction=new Vector3().subVectors(focus,eye)
      assert.ok(direction.length()>1.9,'camera crossed the subject')
      maxTurn=Math.max(maxTurn,direction.angleTo(prevLook))
      prevLook.copy(direction)
      if(solids.some(b=>intersects(b,eye,last,last.y,last.y,.13)||
        intersects(b,eye,focus,focus.y-.1,focus.y+.1,.125)))blocked++
      if(k===93)arrival=Math.max(eye.distanceTo(to),focus.distanceTo(target))
      last.copy(eye);lastAim.copy(focus)
    }
    t.diagnostic(JSON.stringify({peak,step,aimPeak,arrival,blocked,maxTurn}))
    assert.equal(blocked,0)
    assert.ok(peak<.39&&aimPeak<.18&&arrival<.2&&maxTurn<.15)
  })
}
