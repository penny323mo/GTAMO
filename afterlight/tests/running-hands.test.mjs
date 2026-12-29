import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Box3,Ray,Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'

// Test the dressed meshes after skinning, including each fingertip. Bone
// centres alone can clear the body while a hand disappears into the bag.
function clashes(root){
 const ray=new Ray(),hit=new Vector3()
 function cuts(p,q,a,b,c){
  ray.origin.copy(p)
  ray.direction.subVectors(q,p)
  const length=ray.direction.lengthSq()
  if(!length)return false
  ray.direction.normalize()
  return ray.intersectTriangle(a,b,c,false,hit)&&p.distanceToSquared(hit)<length
 }
 function part(name,prefix){
  const object=root.getObjectByName(name),g=object.geometry,idx=g.index.array
  const point=Array.from({length:g.attributes.position.count},()=>new Vector3())
  const faces=[],layers=new Set()
  for(let n=0;n<idx.length;n+=3){
   const ids=[idx[n],idx[n+1],idx[n+2]]
   if(prefix&&!ids.some(i=>object.skeleton.bones[g.attributes.skinIndex.getX(i)].name.startsWith(prefix)))continue
   faces.push({a:point[ids[0]],b:point[ids[1]],c:point[ids[2]],box:new Box3()})
   for(const k of ids)layers.add(k)
  }
  assert.ok(faces.length>1000)
  const bounds=new Box3()
  return {faces,name,bounds,update(){
   bounds.makeEmpty()
   for(const i of layers)bounds.expandByPoint(object.getVertexPosition(i,point[i]).applyMatrix4(object.matrixWorld))
   for(const {a,b,c,box} of faces)box.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c)
  }}
 }
 const hands=['Left','Right'].map(s=>part('BodySkin',s+'Hand'))
 const clothes=['Polo','Trousers','CourierCanvas'].map(s=>part(s))
 function crosses(hand,garment){
  for(const {a,b,c,box} of garment.faces){
   if(!box.intersectsBox(hand.bounds))continue
   for(const {a:p,b:q,c:r,box:f} of hand.faces){
    if(!f.intersectsBox(box))continue
    if(cuts(p,q,a,b,c)||cuts(q,r,a,b,c)||cuts(r,p,a,b,c)||
       cuts(a,b,p,q,r)||cuts(b,c,p,q,r)||cuts(c,a,p,q,r))return true
   }
  }
  return false
 }
 return ()=>{
  root.updateMatrixWorld(true)
  const hits=[]
  for(const mesh of hands)mesh.update()
  for(const mesh of clothes){
   mesh.update()
   for(const [i,h] of hands.entries())if(crosses(h,mesh))hits.push(mesh.name+(i?'R':'L'))
  }
  return hits
 }
}

for(const speed of [1.4,2.2,3.25,4.2,4.8,5,5.4])test('skinned fingers clear courier clothing at '+speed,t=>{
 const {root,rig}=actor(baseHeight),check=clashes(root)
 t.after(()=>rig.dispose())
 const crossings={}
 for(let frame=0;frame<48;frame++){
  rig.pose({time:0,speed,phase:frame/48,action:speed>3?'run':'walk'})
  for(const piece of check())(crossings[piece]??=[]).push(frame)
 }
 t.diagnostic(JSON.stringify({speed,crossings}))
 assert.deepEqual(crossings,{})
})

// Keep the original explicit-phase checks. The distance-driven path also
// needs real elapsed time to alternate the two takes at each speed.
for(const speed of [2.2,2.7,3.25,3.6,5.4])test('R clears shirt, trousers and bag across two full strides at '+speed,t=>{
 const {root,rig}=actor(baseHeight),check=clashes(root)
 t.after(()=>rig.dispose())
 rig.setLocomotion('R')
 const clips=new Set(),crossings=[],ground=()=>0
 for(let i=0;i<60+(speed===2.2?106:speed<4?108:72);i++){
  root.position.z=speed*i/60
  rig.pose({time:i/60,speed,action:speed>2.2?'run':'walk',ground})
  if(i<60)continue
  clips.add(rig.capture.clip)
  for(const garment of check())crossings.push([i,rig.capture.clip,garment])
 }
 assert.equal(clips.size,2)
 assert.deepEqual(crossings,[])
})
