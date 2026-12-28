import assert from 'node:assert/strict'
import test from 'node:test'
import {actor,baseHeight} from './height-fixture.mjs'
import {Physics} from '../src/sim/physics.ts'
import {createThrowables} from '../src/life/throwable-street.ts'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {createThrowableAction} from '../src/life/throwable-action.ts'
import {assistedThrow} from '../src/life/throwable-aim.ts'
import {createPerson} from '../src/actors/person.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'
import {createEncounters} from '../src/life/encounters.ts'
import {Group} from 'three'
import {Ray,Vector3} from 'three'

// Independent test oracle. Project vertices from each mesh onto the other
// mesh's triangles, in both directions, using true three-dimensional rays.
function contactRange(item,b,dir){
 const dst=b.joints.pelvis.parent,src=item.mesh
 const lateral=new Vector3(dir.z,0,-dir.x),centre=item.position
 function points(mesh){
  const list=[],g=mesh.geometry
  for(let i=0;i<g.attributes.position.count;i++){
   const p=mesh.getVertexPosition(i,new Vector3()).applyMatrix4(mesh.matrixWorld).sub(centre)
   list.push(new Vector3(p.dot(lateral),p.y,p.dot(dir)))
  }
  return {list,ids:g.index.array}
 }
 const cell=.035,lo=x=>Math.floor(x/cell),key=(x,y)=>x*1024+y
 const thrower=points(src),victim=points(dst)
 const q=new Vector3(),ray=new Ray(new Vector3(),new Vector3(0,0,1))
 let d=Infinity
 function cast(from,to,sign){
  const grid=new Map()
  for(const p of from.list){
   const k=key(lo(p.x),lo(p.y))
   if(!grid.has(k))grid.set(k,[])
   grid.get(k).push(p)
  }
  const {list,ids}=to
  for(let j=0;j<ids.length;j+=3){
   const a=list[ids[j]],b=list[ids[j+1]],c=list[ids[j+2]]
   const xmin=lo(Math.min(a.x,b.x,c.x)),xmax=lo(Math.max(a.x,b.x,c.x))
   const ymin=lo(Math.min(a.y,b.y,c.y)),ymax=lo(Math.max(a.y,b.y,c.y))
   for(let x=xmin;x<=xmax;x++)for(let y=ymin;y<=ymax;y++){
    const bucket=grid.get(key(x,y))
    if(!bucket)continue
    for(const v of bucket){
     ray.origin.set(v.x,v.y,-3)
     if(ray.intersectTriangle(a,b,c,false,q))d=Math.min(d,sign*(q.z-v.z))
    }
   }
  }
 }
 cast(thrower,victim,1);cast(victim,thrower,-1)
 return d
}

await Physics.init()
const dt=1/60,ground=()=>.105

// Physics -> encounter queue -> advance item -> actual rig pose -> present -> draw.
function trace(kind,{height=baseHeight,facing=Math.PI,distance=2.26,variant=0,fast=false,skip=false,missing=false,reset=false,wall=false,side=false,rebound}={}){
 const physics=new Physics(),enc=createEncounters({physics}),hits=[],frames=[]
 const b=createPerson({variant}),react=createNpcEncounterPose(b),scene=new Group()
 const {root,rig}=actor(height),overlay=createEncounterPose(rig)
 let k,first,contact,reaction,receipt,inspections=0
 const shown=id=>{
  if(!enc.impactFrame||enc.hud.impact?.kind!=='throw'||enc.hud.impact?.id!==id)return
  inspections++
  return missing?undefined:b.joints.pelvis.parent
 }
 const props=createThrowables({physics,ground,impactSkin:shown,onHit:h=>{
  hits.push(h);contact=k;enc.onHit(h)
 }})
 scene.add(root,b.root,props)
 const toss=createThrowableAction(props,overlay)
 const item=props.items.find(i=>i.kind===kind&&i.position.z<0)
 const origin=item.position.clone()
 const p=kind==='can'?{x:24,y:.105,z:-10.56,speed:0,yaw:Math.PI/2}:
  {x:origin.x,y:.105,z:origin.z-.88,speed:0,yaw:0}
 const dir=new Vector3(Math.sin(p.yaw),0,Math.cos(p.yaw))
 const n={x:p.x+distance*dir.x,y:p.y,z:p.z+distance*dir.z,id:23,visible:true,onCamera:true,variant,yaw:p.yaw+facing}
 const people=[n]
 b.root.position.copy(n)
 const start=fast?1:60
 let prev,step=0,shift=0,gap=Infinity,initialGap=Infinity,damage,dirIn
 try{
  assert.ok(toss.pickup(p));assert.equal(item,props.held)
  for(k=1;k<=start+110;k++){
   if(k===start+1){
    const aim=assistedThrow(p,item,people,physics,p.yaw,-.085)
    assert.equal(aim?.id,n.id)
    assert.ok(toss.throw(p,aim.yaw+(side?.64:0),aim.pitch))
   }
   enc.step(dt,p,people,{})
   const fired=toss.advance(dt,p,people)
   if(!item.reserved)first??=k
   if(fired)dirIn=new Vector3(item.velocity.x,0,item.velocity.z).normalize()
   if(enc.impactFrame){
    reaction=k;damage=enc.hud.impact.damage
    assert.equal(enc.hud.impact.id,n.id)
   }
   const raw=[...item.position.toArray(),...item.velocity.toArray(),...item.mesh.quaternion.toArray()]
   frames.push(raw)
   if(skip&&contact===k)continue
   const pose=enc.npcPose(n.id)
   root.position.copy(p);root.rotation.y=toss.yaw??p.yaw
   b.root.rotation.y=enc.turns.other(n)??pose?.yaw??n.yaw
   const state={time:k*dt,speed:0,action:'idle'}
   rig.pose(state);b.pose(state)
   const hand=overlay.apply(dt,enc.playerPose,toss.carry)
   react.apply(dt,pose)
   if(fired)receipt=hand.distanceTo(item.position)
   if(wall&&k===reaction){
    const q=item.position.clone().addScaledVector(dirIn,item.half.z+.03)
    physics.replace([{x:q.x,z:q.z,yaw:p.yaw,width:6,depth:.012,height:3,base:0}])
   }
   if(k===reaction){
    scene.updateMatrixWorld(true)
    initialGap=contactRange(item,b,dirIn)
   }
   props.presentImpact?.()
   scene.updateMatrixWorld(true)
   const pos=item.mesh.getWorldPosition(new Vector3())
   const move=pos.clone().sub(item.position)
   assert.deepEqual([...item.position.toArray(),...item.velocity.toArray(),...item.mesh.quaternion.toArray()],raw)
   if(!reaction||k>=reaction+9)assert.ok(move.length()<1e-7)
   if(dirIn)assert.ok(move.clone().cross(dirIn).length()<1e-5)
   if(k===reaction){
    gap=contactRange(item,b,dirIn)
    props.presentImpact?.()
    scene.updateMatrixWorld(true)
    assert.ok(pos.distanceTo(item.mesh.getWorldPosition(new Vector3()))<1e-8)
    if(reset){
     props.reset();props.presentImpact?.();scene.updateMatrixWorld(true)
     assert.ok(item.position.distanceTo(origin)<1e-7)
     assert.ok(item.mesh.getWorldPosition(new Vector3()).distanceTo(origin)<1e-7)
     break
    }
   }
   if(rebound&&reaction&&k<=reaction+15){
    const hand=b.joints['hand.L'].getWorldPosition(new Vector3())
    const elbow=b.joints['elbow.L'].getWorldPosition(new Vector3())
    rebound.push({hand,elbow,d:contactRange(item,b,dirIn)})
   }
   if(prev&&reaction&&k<=reaction+9)step=Math.max(step,prev.pos.distanceTo(pos)/(k-prev.k))
   shift=Math.max(shift,move.length())
   prev={pos,k}
  }
  assert.ok(first&&receipt<1e-5)
  assert.equal(hits.length,side?0:1)
  if(!side)assert.equal(reaction,contact+1)
  return {kind,first,contact,reaction,receipt,shift,step,gap,initialGap,damage,inspections,frames}
 }finally{toss.cancel();props.dispose();rig.dispose();b.dispose();physics.dispose()}
}

for(const kind of ['can','crate','bin'])test(kind+' touches actual skinned resident on the rendered projectile hit',t=>{
 const rows=[]
 for(const options of [{},{distance:3.25,facing:Math.PI/2,variant:3,fast:true},{distance:4.1,facing:0,variant:5,skip:true},
   {height:1.55,facing:-Math.PI/2,variant:7},{height:1.98,variant:4}]){
  const {frames,...r}=trace(kind,options)
  const direct=trace(kind,{...options,missing:true})
  assert.deepEqual(frames,direct.frames)
  assert.deepEqual([r.damage,r.reaction,r.contact],[direct.damage,direct.reaction,direct.contact])
  assert.equal(direct.shift,0)
  rows.push(r)
 }
 t.diagnostic(JSON.stringify(rows))
 for(const row of rows){
  assert.ok(Math.abs(row.gap)<.015,JSON.stringify(row))
  assert.ok(row.step<({can:.30,crate:.245,bin:.17})[kind],JSON.stringify(row))
  assert.equal(row.inspections,1)
 }
})
test('no cosmetic hit through obstruction, after reset or on a miss',()=>{
 const wall=trace('crate',{wall:true}),miss=trace('can',{side:true})
 assert.equal(wall.shift,0);assert.equal(miss.shift,0)
 assert.equal(miss.inspections,0)
 const reset=trace('crate',{reset:true})
 assert.equal(reset.inspections,1)
})


test('a resident turns without putting a hand back through the rebounding bin or crate',t=>{
 const cases=[
  ['bin',{facing:0,variant:0}],
  ['bin',{facing:Math.PI/2,height:1.55,variant:0}],
  ['bin',{facing:-Math.PI/2,height:1.55,variant:2,distance:4.1}],
  ['bin',{facing:Math.PI/2,height:1.98,variant:0,distance:4.1}],
  ['bin',{facing:Math.PI/2,height:1.55,variant:6,distance:4.1}],
  ['crate',{facing:Math.PI/2,variant:4,distance:3.25,skip:true}],
  ['crate',{facing:0,variant:5,height:1.98,fast:true}]
 ]
 let worst=Infinity,travel=0
 for(const [kind,cfg] of cases){
  const rebound=[],r=trace(kind,{...cfg,rebound})
  assert.equal(rebound.length,16)
  assert.equal(r.inspections,1)
  assert.ok(Math.abs(r.gap)<.015)
  for(let i=0;i<rebound.length;i++){
   const row=rebound[i]
   worst=Math.min(worst,row.d)
   if(i)for(const key of ['hand','elbow'])travel=Math.max(travel,row[key].distanceTo(rebound[i-1][key]))
  }
  t.diagnostic(JSON.stringify({kind,cfg,step:r.step,worst,travel}))
  assert.ok(r.step<(kind==='bin'?.17:.245))
 }
 assert.ok(worst>-.015,'visible second penetration '+worst)
 assert.ok(travel<.155,'forearm snap '+travel)
})
