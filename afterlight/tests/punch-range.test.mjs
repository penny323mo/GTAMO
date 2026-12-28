import {test} from 'node:test'
import assert from 'node:assert/strict'
import {actor,baseHeight} from './height-fixture.mjs'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {createEncounters} from '../src/life/encounters.ts'
import {Walker} from '../src/sim/walk.ts'
import {Vector3} from 'three'

// Reproduce the in-game order. First step the walker, even if it still has
// some momentum. Pose locomotion, turn to the resident, add the attack.
const dt=1/60,pt=o=>o.getWorldPosition(new Vector3())
const mm=n=>Math.round(n*1000)
function exchange(height,gap,motion,heading=0){
  const {rig:a,controls}=actor(height),layer=createEncounterPose(a)
  const scene={sight:()=>Infinity,move:(_,d)=>d}
  const g=createEncounters({physics:scene,kickScale:()=>a.root.scale.y})
  const p=new Walker(scene,0,0),yaw=2.931
  p.yaw=yaw
  const n={x:0,y:0,z:0,yaw:yaw+Math.PI,id:13,visible:true}
  let previous,angle,peak=0,collapse=2,float=0,when,tuck,foot,rotation=0,travel=0
  const hits=[],hands=['L','R'].map((s,i)=>({
    arm:a.joints['shoulder.'+s],elbow:a.joints['elbow.'+s],wrist:a.joints['hand.'+s],
    knuckle:a.root.getObjectByName((i?'Right':'Left')+'HandMiddle1'),side:s
  }))
  let core=Infinity,where
  try{
    for(let k=-24;k<157;k++){
      p.step({yaw,forward:k<=0&&motion?1:0,run:motion==='run'},dt)
      if(k===0){
        n.x=p.x+Math.sin(yaw+heading)*gap;n.z=p.z+Math.cos(yaw+heading)*gap
      }
      if(k>=0)g.step(dt,p,[n],{yaw:Math.atan2(n.x-p.x,n.z-p.z),punch:k===0||k%30===19})
      a.root.position.set(p.x,p.y,p.z);a.root.rotation.y=p.yaw
      a.pose({speed:p.speed,action:p.action,time:(k+24)*dt,ground:()=>0})
      const view=g.turns.hero??p.yaw
      a.root.rotation.y=view
      layer.apply(dt,g.playerPose);a.root.updateMatrixWorld(true)
      const elbows=hands.map(h=>pt(h.elbow))
      if(k>=0){
        const turn=Math.abs(Math.atan2(Math.sin(view-angle),Math.cos(view-angle)))
        rotation=Math.max(rotation,turn);travel+=turn
        if(g.hud.impact?.chain>hits.length)hits.push(k)
        const floor=Math.min(...controls.L.outsole().map(p=>p.y),...controls.R.outsole().map(p=>p.y))
        if(k>=(motion?18:0)&&Math.abs(floor)>float){float=Math.abs(floor);foot=k}
        for(const [i,h] of hands.entries()){
          const d=previous[i].distanceTo(elbows[i])
          if(d>peak){peak=d;when=[k,h.side]}
          const r=pt(h.arm).distanceTo(pt(h.wrist))
          if(r<collapse){collapse=r;tuck=[k,h.side]}
          for(const bone of [h.wrist,h.knuckle]){
            const q=a.joints.chest.worldToLocal(pt(bone))
            // The sternum occupies this inner ellipsoid in the real GLB.
            const m=Math.hypot(q.x/.135,(q.y-.004)/.145,(q.z-.041)/.082)
            if(m<core){core=m;where=[k,h.side,bone.name]}
          }
        }
      }
      previous=elbows;angle=view
    }
    return {height,gap,motion,hits,when,peak:mm(peak),collapse:mm(collapse),tuck,
      float:mm(float),foot,core:+core.toFixed(3),where,rotation,travel}
  }finally{a.dispose()}
}
const heights=[1.55,baseHeight,1.98]
for(const height of heights)for(const [gap,motion,angle] of [
  [.68,'',0],[1.10,'',0],[1.37,'',0],[1.22,'walk',.84],[1.27,'run',-.69]
]){
  test('continuous right/left elbows and clear chest '+[height,gap,motion,angle].join('/'),t=>{
    const r=exchange(height,gap,motion,angle)
    t.diagnostic(JSON.stringify(r))
    assert.deepEqual(r.hits,[10,40,70,100,130])
    assert.ok(r.rotation<.182&&r.travel>=Math.abs(angle),'turn lost or snapped')
    assert.ok(r.peak<235,'elbow changed side between rendered frames')
    assert.ok(r.collapse>110,'wrist folded into shoulder')
    assert.ok(r.core>1,'hand entered the rib cage')
    assert.ok(r.float<9,'no grounded outsole')
  })
}
