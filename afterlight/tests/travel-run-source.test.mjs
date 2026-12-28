import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Quaternion} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {travelPlayer} from '../src/actors/travel.ts'

function altered(source,channel){
 const work=source.rig.motion.travel
 const clips=work.actions.map(action=>{
  const clip=action.getClip().clone()
  if(!clip.name.startsWith('Run_'))return clip
  const curve=clip.tracks.find(track=>track.name==='.landmarks')
  const n=curve.getValueSize()
  // Keep arm, foot clock, action weights and all other capture columns.
  // A constant replaces exactly one column, including its two seam keys.
  const mean=curve.values.reduce((sum,v,i)=>i%n===channel?sum+v:sum,0)/curve.times.length
  for(let i=channel;i<curve.values.length;i+=n)curve.values[i]=mean
  return clip
 })
 return travelPlayer(work.legRatio,clips)
}
const channels=[
 ['pelvis',2,'pelvis',.026],
 ['left ankle height',16,'foot.L',.075],
 ['left ankle travel',15,'foot.L',.19],
 ['left knee bend',19,'knee.L',.035],
 ['left shoe roll',20,'foot.L',.40]
]
for(const speed of [3.25,5.4])for(const [what,k,joint,gate] of channels)
test('changing only the '+what+' recording affects the dressed runner at '+speed,t=>{
 const a=actor(baseHeight),b=actor(baseHeight)
 t.after(()=>{a.rig.dispose();b.rig.dispose()})
 a.rig.pose({time:0,action:'idle',speed:0})
 b.rig.motion.travel=altered(a,k)
 const point=(body,name)=>body.rig.joints[name].getWorldPosition(new Vector3())
 const orientation=body=>body.rig.joints[joint].getWorldQuaternion(new Quaternion())
 let peak=0,anchors=0,diff=0,n=0
 for(let i=0;i<144;i++){
  const input={action:'run',speed,phase:i/144,time:0}
  for(const body of [a,b]){
   body.rig.pose(input)
   body.root.updateMatrixWorld(true)
  }
  const foot=a.rig.motion.L
  assert.equal(foot.planted,b.rig.motion.L.planted)
  const u=(foot.phase-foot.stance)/(1-foot.stance)
  if(k===2||u>.2&&u<.8){
   const p=point(a,joint),q=point(b,joint)
   const delta=k===20?orientation(a).angleTo(orientation(b)):k===15?Math.abs(p.z-q.z):
    k===19?p.distanceTo(q):Math.abs(p.y-q.y)
   peak=Math.max(peak,delta);diff+=delta;n++
  }
  for(const side of ['L','R']){
   if(!a.rig.motion[side].planted)continue
   const ref=a.controls[side].contact()
   for(const [i,p]of b.controls[side].contact().entries())anchors=Math.max(anchors,p.distanceTo(ref[i]))
  }
 }
 t.diagnostic(JSON.stringify({speed,what,peak,mean:diff/n,anchors,n}))
 assert.ok(peak>gate&&diff/n>gate*.2,'source must materially affect final '+what)
 assert.ok(anchors<.001,'the support tread stays in place')
})

// Positive control. Move the right ankle's original keys by 8 cm, leaving
// the other channel values unchanged. Read the final skinned runner's ankle,
// with no changes to velocity, step timing, collision or the time source.
for(const speed of [3.25,4.25,5.4])
test('right swing follows the run recording without changing the stance at '+speed,t=>{
 const a=actor(baseHeight),b=actor(baseHeight)
 const at=(body,side)=>body.rig.joints['foot.'+side].getWorldPosition(new Vector3())
 t.after(()=>{a.rig.dispose();b.rig.dispose()})
 a.rig.pose({action:'idle',time:0,speed:0})
 const {legRatio,actions}=a.rig.motion.travel
 b.rig.motion.travel=travelPlayer(legRatio,actions.map(action=>{
  const clip=action.getClip().clone()
  if(clip.name.startsWith('Run_')){
   const track=clip.tracks.find(t=>t.name==='.landmarks')
   for(let j=27;j<track.values.length;j+=track.getValueSize())track.values[j]+=.08
  }
  return clip
 }))
 let min=Infinity,max=-Infinity,n=0,lock=0,other=0
 for(let i=0;i<144;i++){
  for(const {root,rig}of [a,b]){
   rig.pose({action:'run',time:0,phase:i/144,speed})
   root.updateMatrixWorld(true)
  }
  const foot=a.rig.motion.R,u=(foot.phase-foot.stance)/(1-foot.stance)
  const delta=at(b,'R').sub(at(a,'R'))
  if(foot.planted)lock=Math.max(lock,delta.length())
  if(u>.32&&u<.68){
   min=Math.min(min,delta.z);max=Math.max(max,delta.z);n++
  }
  other=Math.max(other,at(a,'L').distanceTo(at(b,'L')))
 }
 t.diagnostic(JSON.stringify({speed,n,min,max,lock,other}))
 assert.ok(n>=30&&min>.052&&max<.095&&max-min<1e-5)
 assert.ok(lock<1e-6&&other<1e-6)
})
