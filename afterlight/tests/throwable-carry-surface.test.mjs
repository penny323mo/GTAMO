import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Box3,Triangle,Matrix4} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {Physics} from '../src/sim/physics.ts'
import {createThrowables} from '../src/life/throwable-street.ts'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {createThrowableAction} from '../src/life/throwable-action.ts'
import {assistedThrow} from '../src/life/throwable-aim.ts'

await Physics.init()
const heights=[1.55,baseHeight,1.98]
const kinds=['can','crate','bin']

// Run the existing input -> fixed physics -> overlay -> skinned bones order.
// Check the actual rigid body's coordinate system, not the facing of the player.
// Query the skinned surface, independently of the rig's grip bone.
// A 30 mm spatial hash contains triangles with 11 mm overlap so every
// vertex within 10 mm of the actual mesh has a candidate triangle.
const grids={},hash=(x,y,z)=>x*1e6+y*1e3+z,bin=x=>Math.floor(x/.03)
const point=()=>new Vector3(),v=point(),out=point()
function mesh(item,root,sides){
 const skin=root.getObjectByName('BodySkin')
 const {skinIndex:id,skinWeight:w,position:p}=skin.geometry.attributes
 const fingers=sides.map(side=>{
   const ids=[]
   for(let i=0;i<p.count;i++){
     let score=0
     for(let j=0;j<4;j++)if(skin.skeleton.bones[id.getComponent(i,j)].name.startsWith(side+'Hand'))score+=w.getComponent(i,j)
     if(score>.5)ids.push(i)
   }
   return ids
 })
 const grid=grids[item.kind]??new Map()
 if(!grids[item.kind]){
   const g=item.mesh.geometry,at=i=>point().fromBufferAttribute(g.attributes.position,g.index.getX(i))
   for(let i=0;i<g.index.count;i+=3){
     const triangle=new Triangle(at(i),at(i+1),at(i+2))
     if(triangle.getArea()<1e-12)continue
     const {min,max}=new Box3().setFromPoints([triangle.a,triangle.b,triangle.c]).expandByScalar(.011)
     for(let x=bin(min.x);x<=bin(max.x);x++)for(let y=bin(min.y);y<=bin(max.y);y++)for(let z=bin(min.z);z<=bin(max.z);z++){
       const id=hash(x,y,z)
       if(!grid.has(id))grid.set(id,[])
       grid.get(id).push(triangle)
     }
   }
   grids[item.kind]=grid
 }
 const matrix=new Matrix4(),record={samples:0,vertices:fingers[0].length,max:0,worst:0,missing:0,deepest:0}
 function check(k){
   matrix.copy(item.mesh.matrixWorld).invert().multiply(skin.matrixWorld)
   for(const indices of fingers){
     record.samples++
     let gap=Infinity
     for(const index of indices){
       skin.getVertexPosition(index,v).applyMatrix4(matrix)
       // Check a conservative solid core, away from the lip and rim.
       if(item.kind==='bin')record.deepest=Math.max(record.deepest,Math.min(.235-Math.abs(v.x),.20-Math.abs(v.z),.31-v.y,v.y-.155))
       if(item.kind==='can')record.deepest=Math.max(record.deepest,Math.min(.034-Math.hypot(v.x,v.z),.065-Math.abs(v.y)))
       if(gap<.00015)continue
       const triangles=grid.get(hash(bin(v.x),bin(v.y),bin(v.z)))
       if(triangles)for(const triangle of triangles){triangle.closestPointToPoint(v,out);gap=Math.min(gap,out.distanceTo(v))}
     }
     if(gap>.01)record.missing++
     if(gap>record.max){record.max=gap;record.worst=k}
   }
 }
 return {record,check}
}

function track(kind,height,{angle=0,d=.88,fast=false,hz=60,id}={}){
 const physics=new Physics(),hits=[]
 const props=createThrowables({physics,ground:()=>.105,onHit:h=>hits.push(h)})
 const {rig,root}=actor(height),overlay=createEncounterPose(rig),action=createThrowableAction(props,overlay)
 const item=props.items.find(q=>id?q.id===id:q.kind===kind&&q.position.z<0)
 const home=item.position.clone(),sides=kind==='can'?['Right']:['Left','Right']
 const p={x:home.x-d*Math.sin(angle),z:home.z-d*Math.cos(angle),y:.105,speed:0,yaw:angle}
 if(kind==='can'&&angle===0)Object.assign(p,{x:24,z:-10.56,yaw:Math.PI/2})
 const n={x:p.x+2.26*Math.sin(p.yaw),y:p.y,z:p.z+2.26*Math.cos(p.yaw),id:23,visible:true,onCamera:true}
 const dt=1/hz,start=fast?1:hz,previous={},before=item.position.clone(),initial=item.mesh.quaternion.clone()
 let first,release,receiptGap=Infinity,gap=0,worst=0,peak=0,swing=0,rotation=0,last=initial.clone()
 const signs={},surface=mesh(item,root,sides),prev={};let arm=0,feet=0,body=0
 try{
  assert.ok(action.pickup(p));assert.equal(item,props.held)
  for(let k=1;k<=start+Math.ceil(1.2*hz);k++){
    if(k===start+1){
      const aim=assistedThrow(p,item,[n],physics,p.yaw,-.085)
      assert.equal(aim?.id,n.id)
      assert.ok(action.throw(p,aim.yaw,aim.pitch))
    }
    const fired=action.advance(dt,p,[n])
    root.position.set(p.x,p.y,p.z);root.rotation.y=action.yaw??p.yaw
    rig.pose({time:k*dt,speed:0,action:'idle'})
    const grip=overlay.apply(dt,undefined,action.carry)
    root.updateMatrixWorld(true);props.updateMatrixWorld(true)
    for(const name of ['elbow.R','elbow.L','hand.L','hand.R','pelvis','foot.R','foot.L']){
      const point=rig.joints[name].getWorldPosition(new Vector3())
      if(prev[name]){
       const delta=point.distanceTo(prev[name])
       if(name.startsWith('foot'))feet=Math.max(feet,delta)
       else if(name==='pelvis')body=Math.max(body,delta)
       else arm=Math.max(arm,delta)
      }
      prev[name]=point
    }
    if(fired){
      assert.equal(release,undefined)
      release=k-start;receiptGap=grip.distanceTo(item.position)
    }
    if(item.reserved){
      assert.ok(home.distanceTo(item.position)<1e-6)
      assert.ok(initial.angleTo(item.mesh.quaternion)<1e-6)
    }else first??=k
    if(!release||fired){
      peak=Math.max(peak,item.position.distanceTo(before)*hz/60)
      rotation=Math.max(rotation,item.mesh.quaternion.angleTo(last)*hz/60)
    }
    before.copy(item.position);last.copy(item.mesh.quaternion)
    if(first&&(!release||fired))surface.check(k)
    for(const side of sides){
      const hand=root.getObjectByName(side+'HandMiddle1').getWorldPosition(new Vector3())
      if(previous[side]&&(!release||fired))swing=Math.max(swing,hand.distanceTo(previous[side])*hz/60)
      previous[side]=hand
      if(!first||release&&!fired)continue
      const local=hand.clone().sub(item.position).applyQuaternion(item.mesh.quaternion.clone().invert()).divideScalar(item.size)
      signs[side]??=Math.sign(local.x)
      const offset=kind==='can'?Math.hypot(Math.hypot(local.z,local.x)-.039,local.y):
        local.distanceTo(new Vector3(signs[side]*.303,kind==='bin'?.286:.102,kind==='bin'?.02:0))
      if(offset>gap){gap=offset;worst=k}
    }
  }
  if(kind!=='can')assert.equal(signs.Left,-signs.Right)
  assert.equal(release,Math.ceil(.4*hz))
  assert.equal(hits.length,1,JSON.stringify({kind,height,angle,d,fast,hz,hits}))
  assert.equal(hits[0].id,n.id)
  return {kind,height,angle,d,fast,id,first,release,gap,peak,swing,rotation,arm,body,feet,...surface.record}
 }finally{action.cancel();props.dispose();rig.dispose();physics.dispose()}
}

test('Gripped fingers touch the actual triangle mesh without crossing its core or snapping the free elbow',()=>{
 const rows=[]
 for(const h of heights)for(const [kind,angle,d,id] of [
  ['can',0,.88],['bin',-1.1,1.51],['crate',.87,1.35],
  ['bin',Math.PI,.77,'S-bin-18.22'],['bin',Math.PI,.77,'S-bin-18.89']]){
   for(const fast of [false,true])rows.push(track(kind,h,{angle,d,fast,id}))
 }
 console.log('skin contact',JSON.stringify(rows))
 for(const row of rows){
   assert.ok(row.samples>0&&row.vertices>0)
   assert.ok(row.max<.01&&row.missing===0,JSON.stringify(row))
   assert.ok(row.deepest<.012,JSON.stringify(row))
   assert.ok(row.arm<.28&&row.body<.20&&row.feet<.20,JSON.stringify(row))
 }
})
