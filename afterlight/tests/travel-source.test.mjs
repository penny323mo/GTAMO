import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {travelAt,travelPlayer} from '../src/actors/travel.ts'
import {travelClips,travelKeys} from '../src/actors/travel-keys.ts'

test('walk, rush, jog and sprint keys loop in pose and velocity, including the two human takes',()=>{
 const player=travelPlayer(),used=new Set()
 assert.deepEqual(travelClips.map(c=>c[0]),['Walk_forwards.glb','Rushed_FW.bvh','Run_jog_forwards.glb','Run_sprint.glb','Rushed_FR.bvh'])
 travelKeys.forEach((key,i)=>{
  assert.equal(key.length,48*33)
  assert.match(travelClips[i][1],/^[0-9a-f]{64}$/)
 })
 for(const [speed,run] of [[1.4,0],[2.2,0],[2.55,.5],[3.25,1],[5.4,1]]){
  const at=t=>[...travelAt(player,t,speed,run)]
  const h=1e-6,a=at(1-h),b=at(0),c=at(h)
  assert.deepEqual(at(1),b)
  player.weight.forEach((weight,i)=>{if(weight>.01)used.add(i)})
  assert.ok(Math.abs(player.weight.reduce((s,x)=>s+x,0)-1)<1e-8)
  for(let n=0;n<33;n++)assert.ok(Math.abs(c[n]-2*b[n]+a[n])/h<.002,n+' loop velocity')
 }
 assert.equal(used.size,5)
})

function correlation(a,b){
 const centre=x=>{const m=x.reduce((s,n)=>s+n)/x.length;return x.map(n=>n-m)}
 const dot=(x,y)=>x.reduce((s,n,i)=>s+n*y[i],0)
 const x=centre(a),y=centre(b)
 return dot(x,y)/Math.sqrt(dot(x,x)*dot(y,y))
}

for(const speed of [1.4,2.2])test('walk inherits the performance through actual weight transfer and the free foot at '+speed,t=>{
 const {root,rig}=actor(baseHeight)
 t.after(()=>rig.dispose())
 const point=n=>rig.joints[n].getWorldPosition(new Vector3())
 const pairs={},pose=travelPlayer()
 const record=(k,x,y)=>{const [a,b]=pairs[k]??=[[],[]];a.push(x);b.push(y)}
 for(let i=0;i<144;i++){
  const phase=i/144,ref=travelAt(pose,phase,speed,0)
  rig.pose({time:0,action:'walk',speed,phase});root.updateMatrixWorld(true)
  const hip=point('pelvis')
  record('shift',hip.x,ref[3])
  record('rise',hip.y,ref[2])
  record('roll',rig.joints.pelvis.rotation.z,ref[1])
  assert.deepEqual(rig.motion.travel.weight,pose.weight)
  for(const [s,n] of [['L',9],['R',21]]){
   const foot=rig.motion[s],u=(foot.phase-foot.stance)/(1-foot.stance)
   if(u<.23||u>.76)continue
   const ankle=point('foot.'+s)
   record('pass'+s,ankle.z-hip.z,ref[n+6])
   record('pitch'+s,foot.pitch,ref[n+11])
  }
 }
 const range=v=>Math.max(...v)-Math.min(...v)
 const ratios=Object.fromEntries(['shift','rise'].map(k=>[k,range(pairs[k][0])/range(pairs[k][1])]))
 const tracking=Object.fromEntries(Object.entries(pairs).map(([k,[a,b]])=>[k,correlation(a,b)]))
 t.diagnostic(JSON.stringify({speed,ratios,tracking}))
 // Compare whole cycles on the dressed target, including the two contacts.
 // Allow for a shorter hip width, different leg lengths and the fixed footprint.
 assert.ok(ratios.shift>=.45&&ratios.shift<=1.18,'lateral load')
 assert.ok(ratios.rise>=.68&&ratios.rise<2.25,'pelvis bounce')
 assert.ok(tracking.shift>.90&&tracking.rise>.75&&tracking.roll>.80,'root transfer')
 for(const s of ['L','R']){
  assert.ok(tracking['pass'+s]>.96,'ankle passage '+s)
  assert.ok(tracking['pitch'+s]>.97,'shoe rotation '+s)
 }
})
