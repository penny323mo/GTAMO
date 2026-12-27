import test from 'node:test'
import assert from 'node:assert/strict'
import {actor,baseHeight} from './height-fixture.mjs'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {createEncounters} from '../src/life/encounters.ts'
import {Physics} from '../src/sim/physics.ts'
import {withTrafficSight} from '../src/life/throwable-aim.ts'

await Physics.init()
const bollard={x:0,z:1,width:.15,depth:.15,base:0,height:.82,yaw:0}
const post={x:-.15,z:1,width:.1,depth:.12,base:.67,height:.55,yaw:0}

function replay(obstacle,{height=baseHeight,appear=0,leave=100,angle=0,hz=60,combo=false,wrapped=false}={}){
  const physics=new Physics(),{rig,root,controls}=actor(height),overlay=createEncounterPose(rig)
  const world=wrapped?withTrafficSight(physics,()=>[]):physics
  const g=createEncounters({physics:world,kickScale:()=>root.scale.y})
  const p={x:17.28,y:.105,z:-22.11,yaw:angle},c=Math.cos(angle),s=Math.sin(angle)
  const n={id:7,x:p.x+1.75*s,z:p.z+1.75*c,y:p.y,yaw:angle+Math.PI,variant:1,visible:true}
  const wall={...obstacle,x:p.x+obstacle.x*c+obstacle.z*s,z:p.z+obstacle.z*c-obstacle.x*s,yaw:obstacle.yaw+angle}
  const x=Math.cos(wall.yaw),z=Math.sin(wall.yaw)
  let enabled=false
  const damage=[],intrusions=[],aimed=[]
  try{
    for(let k=0;k<Math.ceil((combo?92:48)*hz/60);k++){
      const tick=Math.floor(k*60/hz),live=tick>=appear&&tick<leave
      if(live!==enabled){physics.replace(live?[wall]:[]);enabled=live}
      g.step(1/hz,p,[n],{kick:k===0||combo&&tick>=34&&tick<=35,yaw:angle})
      const pose=g.playerPose
      root.position.set(p.x,p.y,p.z);root.rotation.y=g.turns.hero??p.yaw
      rig.pose({time:k/hz,action:'idle',speed:0})
      overlay.apply(1/hz,pose)
      root.updateMatrixWorld(true)
      if(g.hud.impact?.kind==='kick'&&g.hud.impact.chain>damage.length)damage.push([tick,g.hud.impact.damage])
      if(pose?.contact)aimed.push(tick)
      if(live)for(const side of ['L','R']){
        const vertices=controls[side].outsole()
        assert.equal(vertices.length,188)
        const count=vertices.filter(q=>{
          const dx=q.x-wall.x,dz=q.z-wall.z
          return Math.abs(dx*x-dz*z)<wall.width/2&&Math.abs(dx*z+dz*x)<wall.depth/2&&
            q.y>wall.base&&q.y<wall.base+wall.height
        }).length
        if(count)intrusions.push([tick,side,count])
      }
    }
    return {damage,intrusions,aimed}
  }finally{rig.dispose();physics.dispose()}
}

test('The complete shoe path, including the return arc, sees a low bollard and a narrow post outside the sight rays',()=>{
  for(const obstacle of [bollard,post,{...bollard,x:-.23}]){
    const row=replay(obstacle)
    assert.deepEqual(row.intrusions,[],JSON.stringify({obstacle,...row}))
    assert.deepEqual(row.damage,[])
  }
})

test('The same sweep follows actor heading, shoe scale, rotated obstacles, variable draw rate and production traffic wrapper',()=>{
  for(const [i,height] of [1.55,baseHeight,1.98].entries())for(const hz of [30,60,120]){
    const row=replay({...bollard,yaw:.47,height:.89},{height,hz,angle:[1.38,-.985,2.94][i],wrapped:true})
    assert.deepEqual(row.intrusions,[],JSON.stringify({height,hz,...row}))
    assert.deepEqual(row.damage,[],JSON.stringify({height,hz,...row}))
  }
})

test('A transient block interrupts the whole strike even if removed just before contact',()=>{
  for(const [appear,leave] of [[6,11],[11,15],[16,17],[16,100]]){
    const row=replay(post,{appear,leave})
    assert.ok(row.aimed.includes(appear-1))
    assert.deepEqual(row.intrusions,[],JSON.stringify({appear,leave,...row}))
    assert.deepEqual(row.damage,[],JSON.stringify({appear,leave,...row}))
    assert.ok(row.aimed.every(t=>t<appear))
  }
})

test('A low curb beneath the swing, an overhead beam, and an object on the other side leave the original kick available',()=>{
  for(const wall of [{...bollard,height:.21},{...post,base:1.51},{...post,x:.34}]){
    const row=replay(wall)
    assert.deepEqual(row.intrusions,[],JSON.stringify({wall,...row}))
    assert.deepEqual(row.damage,[[17,22]],JSON.stringify({wall,...row}))
  }
})

test('A post on the opposite side stops only the left-foot follow-up',()=>{
  const row=replay({...post,x:.15},{combo:true})
  assert.deepEqual(row.intrusions,[],JSON.stringify(row))
  assert.deepEqual(row.damage,[[17,22]],JSON.stringify(row))
})
