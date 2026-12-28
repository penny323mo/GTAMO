import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Ray,Triangle,Vector3} from 'three'
import {actor} from './height-fixture.mjs'
import {baseLook} from '../src/actors/appearance.ts'
import {tailor} from '../src/actors/body.ts'
import {createPerson} from '../src/actors/person.ts'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'
import {createEncounters} from '../src/life/encounters.ts'
import {strikeProbe} from '../src/actors/strike-probe.ts'

// Test every triangle of both skinned receiver layers, including sleeve seams.
// A vertex gap alone can miss an edge crossing a triangle.
function testFist(mesh){
 const idx=mesh.geometry.index.array,ids=mesh.geometry.attributes.skinIndex
 const point=(m,i)=>m.getVertexPosition(i,new Vector3()).applyMatrix4(m.matrixWorld)
 const vertices=[],box=new Box3(),triangles=[]
 for(let i=0;i<ids.count;i++)if(/^(hand|grip)\.R$/.test(mesh.skeleton.bones[ids.getX(i)].name)){
  vertices[i]=point(mesh,i);box.expandByPoint(vertices[i])
 }
 for(let i=0;i<idx.length;i+=3){
  const a=vertices[idx[i]],b=vertices[idx[i+1]],c=vertices[idx[i+2]]
  if(a&&b&&c)triangles.push({bounds:new Box3().setFromPoints([a,b,c]),face:new Triangle(a,b,c)})
 }
 assert.ok(triangles.length>100)
 const ray=new Ray(),hit=new Vector3(),tip=new Vector3(),fist=vertices.filter(Boolean)
 const near=box.clone().expandByScalar(.12)
 function cuts(p,q,f){
  ray.origin.copy(p);ray.direction.subVectors(q,p)
  const length=ray.direction.lengthSq()
  if(length<1e-12)return false
  ray.direction.normalize()
  return ray.intersectTriangle(f.a,f.b,f.c,false,hit)&&p.distanceToSquared(hit)<=length
 }
 const crosses=(t,f)=>cuts(t.a,t.b,f)||cuts(t.b,t.c,f)||cuts(t.c,t.a,f)
 return receiver=>{
  const g=receiver.geometry,index=g.index.array,bound=new Box3(),surface=new Triangle()
  const points=Array.from({length:g.attributes.position.count},(_,i)=>point(receiver,i))
  let count=0,gap=Infinity
  for(let i=0;i<index.length;i+=3){
   const a=points[index[i]],b=points[index[i+1]],c=points[index[i+2]]
   if(!bound.setFromPoints([a,b,c]).intersectsBox(near))continue
   surface.set(a,b,c)
   for(const v of fist)if(bound.distanceToPoint(v)<gap)
    gap=Math.min(gap,v.distanceTo(surface.closestPointToPoint(v,tip)))
   if(!bound.intersectsBox(box))continue
   for(const {face,bounds} of triangles)
    if(bounds.intersectsBox(bound)&&(crosses(face,surface)||crosses(surface,face)))count++
  }
  return {count,gap}
 }
}

function replay(look,variant,hz){
 const {rig:a,root}=actor(look.height/100),b=createPerson({variant,lod:'high'})
 // Each replay gets unmodified bind vertices, even after resizing another actor.
 root.traverse(o=>{if(o.isSkinnedMesh)o.geometry=o.geometry.clone()})
 tailor(root).fit(look)
 const hero=createEncounterPose(a),npc=createNpcEncounterPose(b)
 const g=createEncounters({physics:{sight:()=>100},kickScale:()=>root.scale.y})
 const p={x:0,y:0,z:.88,yaw:0},n={x:0,y:0,z:2.32,yaw:Math.PI,id:1181122989,variant,visible:true}
 root.position.z=p.z;b.root.position.z=n.z
 const crossings=[],contacts=[],dt=1/hz
 let probes=0
 try{
  for(let k=0;k<Math.floor(186*hz/60);k++){
   const i=92+Math.floor((k+1)*60/hz)-1
   g.step(dt,p,[n],{kick:i>=103&&i<105,guard:i>=149&&i<184,dodge:i>=245&&i<247})
   const cmd=g.playerPose,reply=g.npcPose(n.id),time=(i+61)/60
   root.rotation.y=g.turns.hero??p.yaw;b.root.rotation.y=g.turns.other(n)??n.yaw
   a.pose({time,speed:0,action:'idle'});b.pose({time:time+n.id%223*.042,speed:0,action:'idle'})
   hero.apply(dt,cmd);npc.apply(dt,reply)
   if(cmd?.action!=='dodge'||reply?.action!=='strike')continue
   root.updateMatrixWorld(true);b.root.updateMatrixWorld(true)
   const check=testFist(b.joints.pelvis.parent),expected=[]
   for(const name of ['Polo','BodySkin']){
    const {count,gap}=check(root.getObjectByName(name))
    expected.push(gap)
    if(count)crossings.push([i,name,count])
   }
   if(reply.stage==='active'){
    const probe=strikeProbe(a,b,cmd,reply)
    const observed=[probe.reply.gap,probe.reply.skin?.gap]
    for(let j=0;j<2;j++)assert.ok(Math.abs(expected[j]-observed[j])<1e-7,'probe missed a receiver surface')
    contacts.push(observed)
   }
   probes++
  }
  assert.equal(g.hud.hp,100)
  assert.ok(probes>=6&&contacts.length>=3,'missing dodge or incoming punch')
  return {crossings,contacts}
 }finally{a.dispose();b.dispose()}
}
for(const [look,variant,hz] of [
 [baseLook,5,60],
 [{...baseLook,height:155,build:100,shoulders:100,muscle:100},4,120],
 [{...baseLook,height:198,build:-100,shoulders:-100,muscle:0},7,30]
])test(`kick, block and slip at ${hz} Hz: the fist clears the full sleeve and skin (${look.height} cm)`,()=>{
 const {crossings,contacts}=replay(look,variant,hz)
 assert.deepEqual(crossings,[])
 for(const pair of contacts)for(const gap of pair)assert.ok(Number.isFinite(gap)&&gap>.01,JSON.stringify(pair))
})
