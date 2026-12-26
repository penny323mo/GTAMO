import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createMotionRig} from '../src/actors/index.ts'

for(const hz of [30,60,120])for(const turn of [-3.82,3.82])test('heel, toe and centre stay fixed on a blind '+turn+' rad/s bend at '+hz+' Hz',()=>{
  const rig=createMotionRig(),anchors={},peak={},prior={}
  const ground=(x,z)=>-.085*z+.029*x
  const radius=2.2/turn
  let maxDrift=0,worstContact=0,supports=0,lifts=0,backslip=0
  for(let i=0;i<hz*4;i++){
    const time=i/hz,yaw=turn*time,x=radius*(1-Math.cos(yaw)),z=radius*Math.sin(yaw)
    rig.root.position.set(x,ground(x,z),z)
    rig.root.rotation.y=yaw
    rig.pose({time,speed:2.2,action:'walk',ground})
    for(const side of ['L','R']){
      const foot=rig.joints['foot.'+side]
      const markers=[-.073,0,.173].map(n=>foot.localToWorld(new Vector3(0,-.092,n)))
      const base=markers[1]
      const contact=rig.motion[side].planted
      if(contact){
        supports++
        anchors[side]??=markers.map(p=>p.clone())
        for(const [j,p] of markers.entries()){
          maxDrift=Math.max(maxDrift,p.distanceTo(anchors[side][j]))
          worstContact=Math.max(worstContact,Math.abs(p.y-ground(p.x,p.z)))
        }
      }else{
        anchors[side]=undefined
        peak[side]=Math.max(peak[side]??0,base.y-ground(base.x,base.z))
      }
      if(contact && prior[side] && !prior[side].contact){if(peak[side]>.045)lifts++;peak[side]=0}
      if(prior[side])backslip=Math.max(backslip,base.distanceTo(prior[side].base)*hz)
      prior[side]={base,contact}
    }
  }
  assert.ok(maxDrift<.006,'whole-shoe slide '+maxDrift)
  assert.ok(worstContact<.003,'incline contact '+worstContact)
  assert.ok(supports>hz*3.4 && lifts>=8,'insufficient true stance or swing '+[supports,lifts])
  assert.ok(backslip<11,'peak recovery velocity '+backslip)
})
