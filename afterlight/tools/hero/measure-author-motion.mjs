// node tools/hero/measure-author-motion.mjs grab.glb > report.json
// Compare at identical normalized stride phase, independently of controller
// rate. Grounded and original paths are measured separately and never merged.
import assert from 'node:assert/strict'
import {AnimationMixer,Quaternion,Vector3} from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {actor,baseHeight} from '../../tests/height-fixture.mjs'
import {bindHumanoid} from '../../src/actors/humanoid.ts'
import {captureJoints as names} from '../../src/actors/player-takes.ts'
import {authorSource} from './author-source.mjs'

const {scene,joints,bones,sha256,animations,parents}=await authorSource(process.argv[2],'grab')
const ground=()=>0,report={sha256,phases:240,footRate:60,actions:{}}
const sample=bones=>bones.map(b=>b.getWorldPosition(new Vector3()))
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length
const rms=a=>Math.sqrt(mean(a.map(x=>x*x)))
const high=a=>Math.max(...a)
const low=a=>Math.min(...a)
const stats=a=>({n:a.length,mean:mean(a),rms:rms(a),min:low(a),max:high(a)})
const angle=(a,b)=>a.angleTo(b)*180/Math.PI
const jointRows=rig=>names.map(k=>rig.joints[k])
const rotation=b=>b.getWorldQuaternion(new Quaternion()).normalize()
const points={L:[],R:[]}
scene.traverse(mesh=>{
 if(!mesh.isSkinnedMesh)return
 const p=new Vector3()
 for(let i=0;i<mesh.geometry.attributes.position.count;i++){
  mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld)
  if(p.y<.025)points[p.x>0?'L':'R'].push({mesh,i})
 }
})
assert.ok(points.L.length&&points.R.length)
const authoredSole=(side,z,markers=points)=>markers[side].map(({mesh,i})=>{
 const p=mesh.getVertexPosition(i,new Vector3()).applyMatrix4(mesh.matrixWorld)
 p.z+=z
 return p
})

function differences(native,other){
 return Object.fromEntries(names.map((name,j)=>{
  const d=native.map((row,i)=>other[i][j].clone().sub(row[j]).multiplyScalar(1000))
  const bias=new Vector3()
  for(const v of d)bias.add(v)
  bias.divideScalar(d.length)
  const y=data=>data.map(row=>row[j].y*1000)
  const h=y(native),g=y(other)
  const parent=parents[j]
  const axis=row=>row[j].clone().sub(row[parent])
  const direction=parent>=0?native.map((row,i)=>angle(axis(row),axis(other[i]))):[]
  return [name,{
   offsetMm:stats(d.map(v=>v.length())),meanBiasMm:bias.toArray(),
   centeredRmsMm:rms(d.map(v=>v.distanceTo(bias))),
   nativeHeightMm:{mean:mean(h),range:high(h)-low(h)},targetHeightMm:{mean:mean(g),range:high(g)-low(g)},
   segmentAngleDeg:parent<0?null:stats(direction)
  }]
 }))
}

function comparePath(action,speed,offset,mixer,clip){
 const root=clone(scene)
 const restored={root,rig:bindHumanoid(root,{bones})}
 const long=actor(baseHeight),street=actor(baseHeight)
 const body=clone(scene),grabStreet={root:body,rig:bindHumanoid(body,{bones})}
 const cases={restored,grabStreet,long,street}
 const rows={native:[],restored:[],grabStreet:[],long:[],street:[]},orientation=[]
 try{
  for(const a of Object.values(cases))a.rig.setLocomotion('D')
  for(let i=0;i<report.phases;i++){
   const phase=i/report.phases
   mixer.setTime(phase*clip.duration)
   scene.updateMatrixWorld(true)
   rows.native.push(sample(joints))
   for(const [id,a]of Object.entries(cases)){
    a.rig.pose({time:phase,action,speed,phase:(1+phase-offset)%1,ground:a===street||a===grabStreet?ground:undefined})
    a.root.updateMatrixWorld(true)
    const bound=jointRows(a.rig)
    rows[id].push(sample(bound))
    if(id==='restored')for(let j=0;j<bound.length;j++)orientation.push(angle(rotation(bound[j]),rotation(joints[j])))
   }
  }
  const stats=Object.fromEntries(Object.keys(cases).map(id=>[id,differences(rows.native,rows[id])]))
  const maxDeg=high(orientation),maxMm=high(Object.values(stats.restored).map(v=>v.offsetMm.max))
  assert.ok(maxDeg<.05&&maxMm<1,JSON.stringify({action,maxDeg,maxMm}))
  return {maxRestoredMm:maxMm,maxRestoredDeg:maxDeg,...stats}
 }finally{for(const a of Object.values(cases))a.rig.dispose()}
}

// Sample identical controller travel for all four bodies. Project the native
// and uncorrected shoes through the street rig's contact intervals. Their
// height statistics distinguish a projected lock from real ground contact.
function compareSupport(action,speed,mixer,clip){
 const street=actor(baseHeight),long=actor(baseHeight)
 const body=clone(scene),grabStreet={root:body,rig:bindHumanoid(body,{bones})}
 const markers=Object.fromEntries(Object.entries(points).map(([side,ids])=>[side,
  ids.map(({mesh,i})=>({mesh:body.getObjectByName(mesh.name),i}))]))
 const data=Object.fromEntries(['native','grabStreet','long','street'].map(id=>[id,{heights:[],low:[],step:[],prior:{}}]))
 try{
  for(const a of [street,long,grabStreet])a.rig.setLocomotion('D')
  const n=report.footRate
  for(let i=0;i<3*n;i++){
   const z=i*speed/n
   for(const a of [street,long,grabStreet]){
    a.root.position.z=z
    a.rig.pose({time:i/n,action,speed,ground:a===long?undefined:ground})
    a.root.updateMatrixWorld(true)
   }
   if(i<n)continue
   mixer.setTime(street.rig.capture.progress*clip.duration)
   scene.updateMatrixWorld(true)
   for(const side of ['L','R']){
    const f=street.rig.motion[side],loaded=f.locked&&f.planted
    const groups={native:authoredSole(side,z),grabStreet:authoredSole(side,0,markers),
     long:long.controls[side].outsole(),street:street.controls[side].outsole()}
    for(const [id,pts]of Object.entries(groups)){
     const r=data[id],before=r.prior[side]
     const bottom=low(pts.map(p=>p.y*1000))
     r.low.push(bottom)
     if(loaded){
      r.heights.push(bottom)
      if(before?.loaded)r.step.push(high(pts.map((p,j)=>{
       const q=before.pts[j]
       return Math.hypot(p.x-q.x,p.z-q.z)*1000
      })))
     }
     r.prior[side]={pts,loaded}
    }
   }
  }
  const results=Object.fromEntries(Object.entries(data).map(([k,v])=>[k,{
   lowestMm:low(v.low),lockedBottomMm:stats(v.heights),maxSoleDriftPerTickMm:stats(v.step)
  }]))
  const r=results.street
  assert.ok(r.lowestMm>-3&&r.maxSoleDriftPerTickMm.n>10&&r.maxSoleDriftPerTickMm.max<1,action)
  return results
 }finally{street.rig.dispose();long.rig.dispose();grabStreet.rig.dispose()}
}

for(const [name,speed,offset]of [['walk',2.2,7/24],['run',5.4,4/15]]){
 const clip=animations.find(v=>v.name===name),mixer=new AnimationMixer(scene)
 mixer.clipAction(clip).play()
 try{
  const pose=comparePath(name,speed,offset,mixer,clip)
  mixer.stopAllAction();scene.updateMatrixWorld(true)
  mixer.clipAction(clip).play()
  report.actions[name]={speed,offset,duration:clip.duration,pose,support:compareSupport(name,speed,mixer,clip)}
 }finally{mixer.stopAllAction();mixer.uncacheRoot(scene);scene.updateMatrixWorld(true)}
}
console.log(JSON.stringify(report,(_k,v)=>typeof v==='number'?Math.round(v*1e6)/1e6:v,2))
