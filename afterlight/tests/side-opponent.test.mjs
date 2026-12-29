import assert from 'node:assert/strict'
import {test} from 'node:test'
import {PerspectiveCamera,Group} from 'three'
import {Walker,wrap} from '../src/sim/walk.ts'
import {Physics} from '../src/sim/physics.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {strikeProbe} from '../src/actors/strike-probe.ts'
import {setup} from './hail-world.mjs'
import {actor,baseHeight} from './height-fixture.mjs'
import {StreetPlay} from '../src/life/street-play.ts'
import {walkFloor} from '../src/world/walks.ts'

test('a nearer bystander behind the camera heading cannot mask a reachable side kick on Rua de Roma',t=>{
 const q=setup(),{life,physics,scene,player:p}=q,{rig}=actor(baseHeight)
 const play=new StreetPlay(physics,p,life,rig,scene,()=>false,assert.fail)
 t.after(()=>{play.dispose();rig.dispose();q.close()})
 const cam=new PerspectiveCamera(60,1.63,.05,140)
 const dt=1/60,view=p.yaw,keys={yaw:view,forward:0,right:0,down:()=>false,take:k=>tap&&k==='KeyG'}
 let tap=false,tick=0
 function step(){
   play.input(keys)
   const {x,z}=p
   p.step({yaw:keys.yaw,forward:play.locked?0:keys.forward,right:0},dt)
   p.followGround(walkFloor(p.x,p.z)??p.ground)
   life.step(dt,p,undefined,{x,z})
   play.advance(dt)
   if(++tick<749)return
   rig.root.position.set(p.x,p.y,p.z);rig.root.rotation.y=p.yaw
   rig.pose({time:tick*dt,speed:p.speed,action:p.action})
   play.pose(dt,rig.root)
   cam.position.set(p.x-3*Math.sin(keys.yaw),p.y+1.55,p.z-3*Math.cos(keys.yaw))
   cam.lookAt(p.x,p.y+1,p.z);cam.updateMatrixWorld(true)
   life.draw(cam,tick*dt,0)
 }
 // Both residents reach their own shopping stops. Walk from the ordinary
 // start, let go of the pad, turn the view and tap kick without a stick.
 keys.yaw=view-.015;keys.forward=1
 for(let i=0;i<375;i++)step()
 keys.forward=0
 for(let i=0;i<350;i++)step()
 for(let i=1;i<=25;i++){keys.yaw=view-.015-i*.015;step()}
 const g=play.encounters,people=life.traffic.people
 const near=g.nearest(p,people),side=people.find(n=>n.id===1414925908)
 const distance=n=>Math.hypot(n.x-p.x,n.z-p.z)
 const angle=n=>wrap(Math.atan2(n.x-p.x,n.z-p.z)-keys.yaw)
 t.diagnostic(JSON.stringify({x:p.x,z:p.z,near:near?.id,side:side?.id,nearD:distance(near),sideD:distance(side),nearAngle:angle(near),sideAngle:angle(side)}))
 assert.equal(near.id,1181122989)
 assert.ok(distance(near)<distance(side)&&distance(side)<1.79&&Math.cos(angle(near))<0)
 assert.ok(Math.cos(angle(side))>.12&&Math.cos(angle(side))<.52&&side.visible)
 const camera=keys.yaw
 tap=true;step();tap=false
 for(let i=0;i<17;i++)step()
 assert.equal(g.hud.impact?.id,side.id)
 assert.equal(g.hud.impact.damage,22)
 assert.equal(g.holds(near.id),false)
 assert.equal(keys.yaw,camera)
 const b=life.residentModel(side.id)
 rig.root.updateMatrixWorld(true);b.root.updateMatrixWorld(true)
 const hit=strikeProbe(rig,b,g.playerPose,g.npcPose(side.id)).kick
 t.diagnostic(JSON.stringify({damage:g.hud.impact.damage,vertices:hit.vertices,gap:hit.gap}))
 assert.ok(hit.vertices>=180&&Number.isFinite(hit.gap)&&hit.gap<.045)
})

for(const example of ['neutral','between ticks','stick','hidden','wall','recycled','out of reach']){
test('side punch with a closer person behind the shoulder, '+example,t=>{
 const physics=new Physics(),scene=new Group(),life=new StreetLife(scene,[]),p=new Walker(physics,0,0)
 const {rig}=actor(baseHeight),play=new StreetPlay(physics,p,life,rig,scene,()=>false,assert.fail)
 t.after(()=>{play.dispose();life.dispose();rig.dispose();physics.dispose()})
 const person=(id,angle,gap)=>({id,x:gap*Math.sin(angle),z:gap*Math.cos(angle),y:0,variant:1,yaw:angle+Math.PI,visible:true,activity:'walk'})
 const behind=person(1,-1.82,.89),side=person(2,-1.15,1.2),people=[behind,side]
 const keys={yaw:0,forward:0,right:0,down:()=>false}
 if(example==='hidden')side.visible=false
 if(example==='out of reach'){side.x*=1.5;side.z*=1.5}
 for(let i=0;i<=12;i++){
   const half=(example==='between ticks'||example==='recycled')&&(i===1||i===2)
   const dt=half?1/120:1/60
   keys.forward=i===1&&example==='stick'?Math.cos(-1.82):0
   keys.right=i===1&&example==='stick'?-Math.sin(-1.82):0
   play.input({...keys,take:k=>i===1&&k==='KeyF'})
   if(i===1&&example==='recycled')people[1]={...side}
   if(i===3&&example==='wall')physics.replace([{x:-.55,z:.2,width:.07,depth:1,height:2,yaw:0}])
   p.step(play.locked?{yaw:0,forward:0,right:0}:keys,dt)
   play.advance(dt,undefined,people)
 }
 const expected=example==='stick'?behind.id:example==='neutral'||example==='between ticks'?side.id:undefined
 assert.equal(play.encounters.hud.impact?.id,expected)
 assert.equal(play.encounters.holds(behind.id),example==='stick')
})
}
