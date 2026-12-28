import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Ray,Vector3} from 'three'
import {Physics} from '../src/sim/physics.ts'
import {createThrowables} from '../src/life/throwable-street.ts'
import {createEncounters} from '../src/life/encounters.ts'
import {createPerson} from '../src/actors/person.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'

import {walkFloor} from '../src/world/walks.ts'

await Physics.init()
const dt=1/60
// Independent two-way ray oracle. Cast from real world-space vertices at
// the other mesh's deformed faces, indexed only by world height.
function gap(a,b,direction){
 const ray=new Ray(),q=new Vector3()
 const points=m=>Array.from({length:m.geometry.attributes.position.count},(_,i)=>
   m.getVertexPosition(i,new Vector3()).applyMatrix4(m.matrixWorld))
 const u=points(a),v=points(b)
 function cast(vertices,faces,index,sign){
  const buckets=new Map(),row=y=>Math.floor(y*64)
  for(const p of vertices){
   const r=row(p.y)
   if(!buckets.has(r))buckets.set(r,[])
   buckets.get(r).push(p)
  }
  let min=Infinity
  ray.direction.copy(direction).multiplyScalar(sign)
  for(let j=0;j<index.length;j+=3){
   const x=faces[index[j]],y=faces[index[j+1]],z=faces[index[j+2]]
   const lo=Math.min(x.y,y.y,z.y),hi=Math.max(x.y,y.y,z.y)
   for(let i=row(lo);i<=row(hi);i++)for(const p of buckets.get(i)??[]){
    if(p.y<lo||p.y>hi)continue
    ray.origin.copy(p).addScaledVector(ray.direction,-2)
    if(ray.intersectTriangle(x,y,z,false,q))min=Math.min(min,q.sub(p).dot(ray.direction))
   }
  }
  return min
 }
 return Math.min(cast(u,v,b.geometry.index.array,1),cast(v,u,a.geometry.index.array,-1))
}

function trace(kind,mode='normal',distance=0,pitch=0){
 const physics=new Physics(),enc=createEncounters({physics}),person=createPerson({variant:0})
 const react=createNpcEncounterPose(person),scene=new Group(),skin=person.joints.pelvis.parent
 const n={id:33,x:kind==='bin'?30.1:37.8,y:.105,z:kind==='bin'?-8.8:-7.8,yaw:Math.PI,visible:true,variant:0}
 const people=[n],dir=new Vector3(),frames=[],shifts=[]
 let k=0,touch,hit,damage,range,lean,count=0,raised=false,follow=Infinity,step=0,last
 const props=createThrowables({physics,city:true,ground:distance?walkFloor:()=>raised?.305:.105,
   onHit:h=>{
    touch=k;count++
    dir.set(item.velocity.x,0,item.velocity.z).normalize()
    if(mode!=='rejected')enc.onHit(h)
   },
   impactSkin:id=>enc.impactFrame&&enc.hud.impact?.id===id&&enc.hud.impact.kind==='throw'&&enc.hud.impact.damage?skin:undefined})
 scene.add(person.root,props);person.root.position.copy(n)
 const item=props.items.find(i=>distance?i.id===(kind==='bin'?'walk-alameda-bin':'walk-xian-crate'):i.kind===kind&&i.position.z<0)
 const p={x:item.position.x-.51,y:.105,z:item.position.z-.14,yaw:Math.PI/2,speed:0}
 try{
  if(distance){
   p.x=item.position.x;p.z=item.position.z-.8;p.y=walkFloor(p.x,p.z)??0;p.yaw=0
   n.x=p.x;n.z=p.z+distance;n.y=walkFloor(n.x,n.z)??0
   person.root.position.copy(n);props.step(dt,p,people)
  }
  assert.ok(props.pickup(p));assert.equal(props.held,item)
  assert.ok(props.throw(p.yaw,pitch))
  for(k=1;k<160;k++){
   if(mode==='strafe'&&!touch)p.z-=.085
   enc.step(dt,p,people,{})
   props.step(dt,p,people)
   person.root.rotation.y=enc.turns.other(n)??n.yaw
   person.pose({time:k*dt,action:'idle',speed:0})
   const before=person.joints.pelvis.getWorldPosition(new Vector3())
   react.apply(dt,enc.npcPose(n.id))
   if(enc.impactFrame){
    hit=k;damage=enc.hud.impact.damage
    assert.equal(item.state,'rolling')
    if(mode==='wall')physics.replace([{x:item.position.x+.08,z:item.position.z,yaw:0,width:.01,depth:2,height:2}])
    if(mode==='rise')raised=true
   }
   if(mode==='late-rise'&&k===hit+1)raised=true
   const raw=()=>[...item.position.toArray(),...item.velocity.toArray(),...item.mesh.quaternion.toArray()]
   frames.push(raw())
   props.presentImpact();scene.updateMatrixWorld(true)
   assert.deepEqual(raw(),frames.at(-1))
   const pos=item.mesh.getWorldPosition(new Vector3()),shift=pos.clone().sub(item.position)
   assert.ok(shift.clone().cross(dir).length()<1e-6)
   assert.ok(Math.abs(shift.y)<1e-7)
   if(touch&&k>touch)shifts.push(shift.length())
   else assert.ok(shift.length()<1e-7)
   if(hit&&k>=hit&&k<hit+9){
    if(mode==='normal'||mode==='strafe'){
     if(k>hit)follow=Math.min(follow,gap(item.mesh,skin,dir))
     if(last)step=Math.max(step,pos.distanceTo(last))
    }
    // No cosmetic tilt into the pavement, including just after a bounce.
    const matrix=item.mesh.matrix.elements
    for(const idx of [1,5,9]){
     const basis=new Vector3().setComponent((idx-1)/4,1).applyQuaternion(item.mesh.quaternion)
     assert.ok(Math.abs(matrix[idx]-basis.y)<1e-6)
    }
   }
   last=pos
   if(hit===k){
    range=gap(item.mesh,skin,dir)
    props.presentImpact()
    assert.ok(pos.distanceTo(item.mesh.getWorldPosition(new Vector3()))<1e-8)
   }
   if(hit&&k===hit+6){
    const recoil=person.joints.pelvis.getWorldPosition(new Vector3()).sub(before)
    recoil.y=0;lean=recoil.normalize().dot(dir)
   }
   if(touch&&k>=touch+11)break
  }
  assert.equal(count,1)
  assert.equal(item.mesh.matrixAutoUpdate,true)
  return {kind,mode,touch,hit,damage,range,lean,follow,step,shifts,frames}
 }finally{props.dispose();person.dispose();physics.dispose()}
}
for(const kind of ['bin','crate']){
 test(kind+' rolling hit reaches the leg skin then settles back on the physics path',t=>{
  const {frames,...r}=trace(kind),raw=trace(kind,'rejected')
  t.diagnostic(JSON.stringify(r))
  assert.deepEqual(frames,raw.frames)
  assert.equal(raw.hit,undefined)
  assert.ok(raw.shifts.every(x=>x===0))
  assert.equal(r.hit,r.touch+1)
  assert.equal(r.damage,kind==='bin'?27:8)
  assert.ok(Math.abs(r.range)<.015)
  assert.ok(r.follow>=0,'mesh intersects resident after impact')
  assert.ok(r.step<(kind==='bin'?.17:.245))
  assert.ok(r.shifts[0]>.04)
  for(let i=1;i<r.shifts.length;i++)assert.ok(r.shifts[i]<=r.shifts[i-1])
  assert.equal(r.shifts[8],0)
 })
 test(kind+' recoil follows the impact even when the thrower runs sideways',t=>{
  const {frames,...r}=trace(kind,'strafe')
  t.diagnostic(JSON.stringify(r))
  assert.ok(r.lean>.999)
  assert.ok(Math.abs(r.range)<.015&&r.follow>=0)
 })
 test(kind+' rolling correction releases when a high step appears during recovery',()=>{
  const r=trace(kind,'late-rise')
  assert.ok(r.shifts[0]>.04)
  assert.ok(r.shifts.slice(1).every(x=>x===0))
 })
 for(const mode of ['wall','rise'])test(kind+' rolling contact stops at an obstruction: '+mode,()=>{
  const r=trace(kind,mode)
  assert.equal(r.damage,kind==='bin'?27:8)
  assert.ok(r.shifts.every(x=>x===0))
 })
}
test('rolling contacts across the transition from a furnished pad to the city datum',t=>{
 for(const [kind,pitch,distances] of [['bin',-.7,[2.2,2.3,2.4]],['bin',-.5,[3.6]],['crate',-.7,[3.5,3.6,3.7,3.8]]]){
  for(const distance of distances){
   const r=trace(kind,'normal',distance,pitch)
   t.diagnostic(JSON.stringify({kind,distance,range:r.range,follow:r.follow,step:r.step}))
   assert.ok(Math.abs(r.range)<.015)
   assert.ok(r.follow>-.015)
   assert.ok(r.step<(kind==='bin'?.17:.245))
  }
 }
})
