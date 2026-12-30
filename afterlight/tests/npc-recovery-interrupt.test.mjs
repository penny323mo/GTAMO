import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createPerson} from '../src/actors/person.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'
import {markRebound} from '../src/actors/throw-response.ts'
import {createEncounters} from '../src/life/encounters.ts'
import {residentTread} from './resident-tread.mjs'

function replay(action,at,hz,variant=6,follow=''){
  const talking=action==='talk'
  const hero={x:0,y:0,z:0,yaw:0}
  const n={id:7,x:0,y:0,z:1.12,yaw:Math.PI,variant,activity:'browse',browseRemaining:2}
  const actor=createPerson({variant,lod:variant===3?'low':'high'})
  const overlay=createNpcEncounterPose(actor,{floorTake:true,floorRise:'extended',response:'brace'})
  const game=createEncounters({physics:{sight:()=>100},extendedRise:true})
  const tread=residentTread(actor),mesh=actor.joints.pelvis.parent,standing=mesh.boundingSphere
  const point=new Vector3(),report={hz,action,at,variant,hip:0,head:0,sole:0,slip:0,step:0}
  actor.root.rotation.y=n.yaw
  const positions=()=>mesh.skeleton.bones.map(b=>b.getWorldPosition(new Vector3()))
  let last,drawn
  try{
    for(let tick=-103;tick<=at+16;tick++){
      if(tick===at&&!talking){
        game.onHit({id:n.id,item:action,kind:action,x:0,y:1,z:n.z,impulse:14,speed:4})
        markRebound(mesh,action,n.yaw)
      }
      const talk=talking&&(tick===at||follow==='end'&&[at+2,at+4].includes(tick))
      game.step(1/60,hero,[n],{kick:[-103,-60,-17].includes(tick),talk,punch:follow==='punch'&&tick===at+1})
      const view=game.npcDrawPose(n),active=game.npcPose(n.id)
      if(tick===at){
        assert.equal(view.action,talking?'talk':'hit')
        assert.equal(active.action,view.action)
        assert.equal(active.riseTick,undefined)
        assert.equal(game.hud.targetHp,30+Math.max(0,Math.floor((at-180)/6))-(talking?0:11))
      }
      if(follow==='punch'&&tick===at+11)assert.equal(game.hud.impact?.kind,'strike')
      if(tick>=at+12)assert.strictEqual(view,active)
      if(tick<0||hz===30&&tick%2)continue
      actor.pose({action:'idle',time:tick/60,speed:0,reacting:!!view,impact:view?.action==='hit'})
      overlay.apply(1/Math.min(60,hz),view)
      if(tick<at-3)continue
      const points=positions(),shoes=tread(0)
      if(last&&tick<=at+(follow==='punch'?11:12)){
        const span=tick-drawn
        for(const [i,p] of points.entries()){
          const name=mesh.skeleton.bones[i].name,delta=p.distanceTo(last[i])/span
          if(name==='head')report.head=Math.max(report.head,delta)
          if(name==='pelvis')report.hip=Math.max(report.hip,delta)
          report.step=Math.max(report.step,delta)
        }
        assert.ok(shoes.some(s=>!s.air),'lost both soles at '+tick)
        report.slip=Math.max(report.slip,Math.min(...shoes.map(s=>s.slip))/span)
        report.sole=Math.max(report.sole,...shoes.map(s=>s.travel/span))
        let low=Infinity
        for(let i=0;i<mesh.geometry.attributes.position.count;i++){
          mesh.getVertexPosition(i,point)
          assert.ok(point.distanceTo(mesh.boundingSphere.center)<=mesh.boundingSphere.radius+.0001)
          low=Math.min(low,point.applyMatrix4(mesh.matrixWorld).y)
        }
        assert.ok(low>=-1e-6&&low<.002,'ground clearance '+low)
      }
      if(hz===120){
        overlay.apply(0,view)
        for(const [i,p] of positions().entries())assert.ok(p.distanceTo(points[i])<1e-6,'repeat '+tick+' '+mesh.skeleton.bones[i].name)
      }
      last=points;drawn=tick
    }
    assert.equal(mesh.boundingSphere,standing)
    return report
  }finally{overlay.dispose();actor.dispose()}
}

for(const hz of [30,60,120])test('the loaded step yields to an instant conversation or projectile at '+hz+' Hz',t=>{
  for(const action of ['talk','can','crate','bin'])for(const [at,variant] of [[170,6],[179,3]]){
    const r=replay(action,at,hz,variant)
    t.diagnostic(JSON.stringify(r))
    assert.ok(r.hip<.045&&r.head<.08&&r.sole<.021&&r.slip<.002&&r.step<.14)
  }
})

test('ending a conversation or punching on the next tick still lands the same step',()=>{
  for(const follow of ['end','punch']){
    const r=replay('talk',170,60,6,follow)
    assert.ok(r.hip<.045&&r.head<.08&&r.sole<.022&&r.slip<.002&&r.step<.14,JSON.stringify(r))
  }
})

test('later interruptions finish by the original endpoint without accelerating a near-standing flinch',()=>{
  for(const action of ['talk','can'])for(const at of [181,186,190,195,199]){
    const r=replay(action,at,60)
    // A can striking a fully upright resident already moves the head 113 mm.
    assert.ok(r.hip<.045&&r.head<(action==='talk'?.04:.12)&&r.sole<.015&&r.slip<.002&&r.step<.14,JSON.stringify(r))
  }
})
