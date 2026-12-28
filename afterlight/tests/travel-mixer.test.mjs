import {test} from 'node:test'
import assert from 'node:assert/strict'
import {AnimationClip,AnimationMixer,QuaternionKeyframeTrack,Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {travelAt,travelPlayer} from '../src/actors/travel.ts'
import {travelKeys} from '../src/actors/travel-keys.ts'

test('the street rig plays retargeted Three.js actions at absolute gait phase',t=>{
 const {rig,root}=actor(baseHeight)
 t.after(()=>rig.dispose())
 const point=(id)=>rig.joints[id].getWorldPosition(new Vector3())
 const player=travelPlayer()
 t.after(()=>player.dispose())
 assert.ok(player.mixer instanceof AnimationMixer)
 const clips=player.actions.map(a=>a.getClip())
 assert.ok(clips.length>=4&&clips.every(c=>c instanceof AnimationClip))
 for(const clip of clips){
  assert.ok(clip.validate())
  const channels=clip.tracks.filter(tr=>tr instanceof QuaternionKeyframeTrack)
  assert.ok(channels.length>=6)
  assert.ok(channels.every(tr=>tr.times.length>=49))
 }
 const used=new Set()
 for(const [speed,run]of [[1.4,0],[2.2,0],[3.25,1],[4.25,1],[5.4,1]]){
  const action=run?'run':'walk'
  let peak=0,wrist=0
  for(let i=0;i<72;i++){
   const phase=i/72
   rig.pose({time:0,action,speed,phase})
   root.updateMatrixWorld(true)
   const live=rig.motion.travel
   assert.ok(live.mixer instanceof AnimationMixer)
   for(const a of live.actions)if(a.getEffectiveWeight()>.01)used.add(a.getClip().name)
   travelAt(player,phase,speed,run)
   for(const s of ['L','R']){
    const up=point('elbow.'+s).sub(point('shoulder.'+s)).normalize()
    const lower=point('hand.'+s).sub(point('elbow.'+s)).normalize()
    const sign=s==='L'?1:-1
    const raw=new Vector3(.046*sign,-.289,-.024).normalize().applyQuaternion(player.bones['upper'+s].quaternion)
    const fore=new Vector3(.011*sign,-.255,.074).normalize().applyQuaternion(player.bones['lower'+s].quaternion)
    peak=Math.max(peak,up.angleTo(raw),lower.angleTo(fore))
    const again=player.bones['upper'+s].quaternion.clone()
    travelAt(player,phase+.5,speed,run)
    wrist=Math.max(wrist,player.bones['upper'+s].quaternion.angleTo(again))
    travelAt(player,phase,speed,run)
    assert.ok(again.angleTo(player.bones['upper'+s].quaternion.clone().normalize())<.001)
   }
  }
  t.diagnostic(JSON.stringify({speed,peak,wrist}))
  assert.ok(peak<.006,'the mixer output owns both arm directions')
  assert.ok(wrist>.28)
 }
 assert.equal(used.size,clips.length)
 const mixer=rig.motion.travel.mixer
 rig.dispose()
 assert.equal(mixer.stats.actions.inUse,0)
})

// Negative control. A change to the source tracks must survive retargeting,
// while the mocap landmarks, support foot and gameplay clock remain identical.
test('moving only the action quaternion tracks shifts the dressed arms, never the feet',t=>{
 const original=actor(baseHeight),changed=actor(baseHeight)
 const player=travelPlayer()
 t.after(()=>{original.rig.dispose();changed.rig.dispose();player.dispose()})
 const clips=player.actions.map(action=>{
  const clip=action.getClip().clone()
  for(const track of clip.tracks){
   if(!(track instanceof QuaternionKeyframeTrack))continue
   const before=track.values.slice()
   const count=track.times.length-1
   for(let i=0;i<=count;i++){
    const key=(i+count/2)%count
    track.values.set(before.subarray(4*key,4*key+4),4*i)
   }
  }
  return clip
 })
 for(const {rig}of [original,changed])rig.pose({action:'idle',speed:0,time:0})
 const {legRatio}=changed.rig.motion.travel
 changed.rig.motion.travel.dispose()
 changed.rig.motion.travel=travelPlayer(legRatio,clips)
 const at=(actor,name)=>actor.rig.joints[name].getWorldPosition(new Vector3())
 for(const speed of [1.4,2.2,3.25,4.25,5.4]){
  const action=speed>3?'run':'walk'
  let response=0,error=0,plant=0
  for(let i=0;i<48;i++){
   const phase=i/48
   for(const body of [original,changed]){
    body.rig.pose({action,speed,time:0,phase})
    body.root.updateMatrixWorld(true)
   }
   assert.deepEqual(changed.rig.motion.travel.pose,original.rig.motion.travel.pose)
   travelAt(player,phase+.5,speed,Number(speed>3))
   for(const side of ['L','R']){
    const actual=at(changed,'elbow.'+side).sub(at(changed,'shoulder.'+side)).normalize()
    const ref=new Vector3(side==='L'?.046:-.046,-.289,-.024).normalize()
     .applyQuaternion(player.bones['upper'+side].quaternion)
    response=Math.max(response,at(changed,'hand.'+side).distanceTo(at(original,'hand.'+side)))
    error=Math.max(error,actual.angleTo(ref))
    for(const [j,p]of changed.controls[side].contact().entries()){
     plant=Math.max(plant,p.distanceTo(original.controls[side].contact()[j]))
    }
   }
  }
  t.diagnostic(JSON.stringify({speed,response,error,plant}))
  assert.ok(response>.2&&error<.001&&plant<1e-6)
 }
})

test('every landmark at authored keys comes from the declared source takes and weights',t=>{
 const player=travelPlayer()
 t.after(()=>player.dispose())
 let peak=0
 for(const [speed,run] of [[1.4,0],[2.2,0],[2.55,.5],[3.25,1],[4.25,1],[5.4,1]]){
  for(let i=0;i<48;i++){
   const pose=travelAt(player,i/48,speed,run)
   for(let k=0;k<33;k++){
    const source=player.weight.reduce((sum,w,j)=>sum+w*travelKeys[j][i*33+k]*.0001,0)
    peak=Math.max(peak,Math.abs(source-pose[k]))
   }
  }
 }
 t.diagnostic(JSON.stringify({peak}))
 assert.ok(peak<1e-6)
})
