import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Walker} from '../src/sim/walk.ts'
import {KerbSteps} from '../src/render/kerb-step.ts'
import {actor,baseHeight} from './height-fixture.mjs'

const flat={move:(_w,d)=>d},ground=new KerbSteps().ground
for(const run of [false,true])test('Roma kerb level change spreads across the pelvis travel, run='+run,t=>{
  let worst=0,at,edges=0
  const point=new Vector3()
  for(const height of [1.55,baseHeight,1.98]){
    const {root,rig}=actor(height)
    t.after(()=>rig.dispose())
    for(const angle of [0,.47,-.47,1,-1])for(const down of [false,true]){
      const w=new Walker(flat,45.411,down?-10.56:-6.41)
      w.yaw=(down?0:Math.PI)+angle
      w.followGround(ground(w.x,w.z))
      let prior
      rig.reset()
      for(let i=-20;i<(run?43:92);i++){
        w.step({forward:i>=0?1:0,yaw:w.yaw,run},1/60)
        const y=w.y
        w.followGround(ground(w.x,w.z))
        if(Math.abs(y-w.y)>.07)edges++
        root.position.set(w.x,w.y,w.z)
        root.rotation.y=w.yaw
        rig.pose({time:(i+20)/60,speed:w.speed,action:w.action,ground})
        const next=rig.joints.pelvis.getWorldPosition(point).y
        const travel=Math.abs(next-(prior??next))
        if(travel>worst){worst=travel;at={height,angle,down,i}}
        prior=next
      }
    }
  }
  t.diagnostic(JSON.stringify({worst,at,edges}))
  assert.ok(edges>=18&&worst<.055)
})
