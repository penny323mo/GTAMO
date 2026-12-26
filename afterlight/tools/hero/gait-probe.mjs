// Shared CPU / WebGL probe. The motion input is continuous, including the 1 s pre-roll.
import {Vector3,PerspectiveCamera} from 'three'
import {ChaseCamera} from '../../src/render/chase.ts'
const vec=()=>new Vector3()
const round=(v,k=1000)=>Math.round(v*k)/k
const deg=x=>x*180/Math.PI
const coords=p=>p.toArray().map(x=>round(x*1000))
const views={rear:0,oblique:Math.PI/6,front:Math.PI}
export const width=844,height=390,viewNames=Object.keys(views)
const obstacles=[]
function camera(yaw){
 const chase=new ChaseCamera(),camera=new PerspectiveCamera(56,width/height,.055,650)
 return {camera,update(rig,speed,dt){
  const {x,y,z}=rig.root.position
  chase.update(camera,vec(),{x,y,z,ground:y,speed,yaw:0},{yaw,pitch:.087},rig.root.scale.y,obstacles,dt)
  if(!chase.safe)throw Error('Unobstructed camera failed')
 },project(p){
   const a=p.clone().project(camera)
   return [round((1+a.x)*width*.5),round((1-a.y)*height*.5)]
 },sign:-Math.sign(Math.cos(yaw))}
}
function markers(rig){
 const shoes=rig.root.getObjectByName('Trainers'),pants=rig.root.getObjectByName('Trousers')
 const bind=m=>Array.from({length:m.geometry.attributes.position.count},(_,i)=>({i,...vec().fromBufferAttribute(m.geometry.attributes.position,i)}))
 const points=bind(shoes),cloth=bind(pants)
 function centre(list,mesh){
  const a=vec(),v=vec()
  for(const pt of list)a.add(mesh.getVertexPosition(pt.i,v).applyMatrix4(mesh.matrixWorld))
  return a.divideScalar(list.length)
 }
 return ['L','R'].map(side=>{
  const s=side==='L'?1:-1,verts=points.filter(p=>p.x*s>0)
  const min=Math.min(...verts.map(p=>p.z)),max=Math.max(...verts.map(p=>p.z))
  const shoeWidth=(Math.max(...verts.map(p=>p.x))-Math.min(...verts.map(p=>p.x)))*rig.root.scale.x*1000
  const toe=verts.filter(p=>p.z>max-.012),heel=verts.filter(p=>p.z<min+.012)
  const joint=k=>rig.joints[k+'.'+side].getWorldPosition(vec())
  const centreY=rig.root.worldToLocal(joint('knee')).y
  const knee=cloth.filter(p=>p.x*s>0&&Math.abs(p.y-centreY)<.025)
  if(Math.min(toe.length,heel.length,knee.length)<10)throw Error('Insufficient marker vertices')
  const femur=joint('thigh').distanceTo(joint('knee'))*1000
  const tibia=joint('foot').distanceTo(joint('knee'))*1000
  return {side,s,info:{side,shoeWidth:round(shoeWidth),femur:round(femur),tibia:round(tibia),markers:[toe.length,heel.length,knee.length]},
    measure(){return {hip:joint('thigh'),knee:joint('knee'),ankle:joint('foot'),toe:centre(toe,shoes),heel:centre(heel,shoes),cloth:centre(knee,pants)}}}
 })
}
export function prepare(rig){
 rig.root.position.set(0,0,0)
 rig.root.rotation.set(0,0,0)
 rig.reset()
 rig.root.updateMatrixWorld(true)
 const legs=markers(rig)
 return {info:legs.map(l=>l.info),sample(action,hz,onFrame,seconds=2){
   rig.reset()
   const viewsNow=Object.fromEntries(viewNames.map(key=>[key,camera(views[key])]))
   const speed=action==='walk'?2.2:5.4
   const {root}=rig
   const rows=[],anchor={}
   for(let i=0;i<hz*(seconds+1);i++){
    const time=i/hz
    root.position.set(0,0,speed*time)
    rig.pose({action,time,speed,ground:()=>0})
    root.updateMatrixWorld(true)
    for(const view of Object.values(viewsNow))view.update(rig,speed,1/hz)
    if(i<hz)continue
    const row={i,action,hz,time:round(time,1e6),phase:round(rig.motion.phase,1e6),speed,root:coords(root.position),sourcePelvisMm:round(rig.motion.pelvisHeight*1000),hipMm:coords(rig.joints.pelvis.getWorldPosition(vec()).sub(root.position))}
    for(const leg of legs){
      const {side,s}=leg,m=rig.motion[side],p=leg.measure()
      const {hip,knee,ankle,toe,heel,cloth}=p
      const yaw=deg(Math.atan2((toe.x-heel.x)*s,toe.z-heel.z))
      const flex=deg(hip.clone().sub(knee).angleTo(knee.clone().sub(ankle)))
      const slack=hip.distanceTo(knee)+knee.distanceTo(ankle)-hip.distanceTo(ankle)
      if(!m.planted)anchor[side]=null
      else anchor[side]??={toe,heel}
      const drift=m.planted?Math.max(toe.distanceTo(anchor[side].toe),heel.distanceTo(anchor[side].heel))*1000:null
      const projection={}
      for(const [key,v] of Object.entries(viewsNow)){
        const pts=Object.fromEntries(Object.entries(p).map(([k,v3])=>[k,v.project(v3)]))
        const matched=toe.clone();matched.x=cloth.x
        const inward=x=>round(v.sign*s*(x-pts.toe[0]))
        projection[key]={...pts,rawPx:inward(pts.cloth[0]),lateralPx:inward(v.project(matched)[0])}
      }
      row[side]={phase:round(m.phase,1e6),planted:m.planted,
        mm:Object.fromEntries(Object.entries(p).map(([key,v])=>[key,coords(v.clone().sub(root.position))])),
        toeInMm:round((cloth.x-toe.x)*s*1000),ankleInMm:round((knee.x-ankle.x)*s*1000),
        toeOutDeg:round(yaw),kneeFlexDeg:round(flex),reachSlackMm:round(slack*1000),
        driftMm:drift==null?null:round(drift),projection}
    }
    rows.push(row)
    onFrame?.(row,viewsNow)
   }
   return rows
 }}
}
