import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {Walker} from '../src/sim/walk.ts'

const ground=()=>0
// Measure skin, not a synthetic camera target or the head joint. The
// reference is the same retargeted author pose before ground correction.
for(const run of [false,true])for(const angle of [0,90,-90,180,-180])
 test('F keeps the visible forehead continuous '+[run?'run':'walk',angle].join(' '),t=>{
  const {rig,root}=actor(baseHeight)
  const w=new Walker({move:(_,d)=>d},0,0),cut=84
  const pos=k=>rig.joints[k].getWorldPosition(new Vector3())
  const origin=pos('pelvis').y
  let length=0
  for(const s of ['L','R']){
   const knee=pos('knee.'+s)
   length+=pos('thigh.'+s).distanceTo(knee)+knee.distanceTo(pos('foot.'+s))
  }
  const skin=root.getObjectByName('Skin'),p=skin.geometry.getAttribute('position'),marks=[]
  for(let i=0;i<p.count;i++)if(Math.abs(p.getX(i))<=.022&&p.getY(i)>1.681&&p.getY(i)<1.714&&p.getZ(i)>.1)marks.push(i)
  assert.ok(marks.length>=5)
  const out={low:2,high:0,drop:0,step:0,peakHipStep:0}
  let last
  w.yaw=0;rig.setLocomotion('F')
  try{
   for(let i=-15;i<(angle?cut+54:240);i++){
    w.step({forward:i<0?0:1,run,yaw:i<cut?0:angle*Math.PI/180,groundResponse:'capture'},1/60)
    root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
    rig.pose({time:(i+15)/60,speed:w.speed,action:w.action,ground,groundTravel:w.travel})
    if(i<(angle?cut-1:59))continue
    root.updateMatrixWorld(true)
    const y=marks.reduce((sum,j)=>sum+skin.getVertexPosition(j,new Vector3()).applyMatrix4(skin.matrixWorld).y,0)/marks.length
    const hip=pos('pelvis').y,source=origin+rig.capture.position.y*length/(2*.818)
    if(last){
     out.step=Math.max(out.step,Math.abs(y-last.y))
     out.peakHipStep=Math.max(out.peakHipStep,Math.abs(hip-last.hip))
     out.low=Math.min(out.low,y);out.high=Math.max(out.high,y)
     out.drop=Math.max(out.drop,source-hip)
    }
    last={y,hip}
   }
  }finally{rig.dispose()}
  const info=JSON.stringify(out)
  t.diagnostic(info)
  assert.ok(out.drop<(angle?.10:.07),info)
  assert.ok(out.step<(angle?.04:run?.035:.025),info)
 })
