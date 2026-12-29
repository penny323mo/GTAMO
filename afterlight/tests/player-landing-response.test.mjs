import test from 'node:test'
import assert from 'node:assert/strict'
import {Quaternion,Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {Physics} from '../src/sim/physics.ts'
import {FootClearance} from '../src/actors/foot-clearance.ts'
import {romaCurb} from '../src/roma/furnish-layout.ts'
import {romaParking} from '../src/roma/parked-layout.ts'
import {dimensions} from '../src/roma/curb-access.ts'
await Physics.init()
const bay=romaParking(romaCurb).find(v=>v.seed===6601)
const [width,depth,height]=dimensions[bay.kind]
const car={x:bay.x,z:bay.z,yaw:bay.yaw,base:bay.y,width,depth,height}
const c=Math.cos(car.yaw),s=Math.sin(car.yaw),flat=()=>0
function distance(p){
 const x=p.x-car.x,z=p.z-car.z
 return Math.max(Math.abs(c*x-s*z)-width/2,Math.abs(s*x+c*z)-depth/2,p.y-height)
}
function leap(mode,h,hz,side=0){
 const scene=new Physics(),room=new FootClearance(scene)
 const {rig,root,controls}=actor(h)
 scene.replace(side?[car]:[])
 rig.setLocomotion(mode)
 const pos=new Vector3(),angle=k=>rig.joints[k].getWorldPosition(new Vector3())
 const rows=[],pants=root.getObjectByName('Trousers'),band=[]
 root.updateMatrixWorld(true)
 if(side)for(let i=0;i<pants.geometry.attributes.position.count;i++){
  if(pants.getVertexPosition(i,pos).applyMatrix4(pants.matrixWorld).y<h*.365)band.push(i)
 }
 let y=0,vy=5.7,contact=-1
 try{
  for(let i=-Math.round(.52*hz);i<hz*1.42;i++){
   if(i>=0&&contact<0){
    vy-=15.8/hz;y+=vy/hz
    if(y<.01){contact=i;y=0}
   }
   const t=contact<0?-1:(i-contact)/hz
   const speed=side?t>=.16?0:1.734:2.2
   const along=-.20+1.734*(contact<0?i/hz:contact/hz+Math.min(.16,t))
   const off=side*(width/2+.3235*h/baseHeight)
   root.position.set(side?car.x+c*off+s*along:0,y,side?car.z-s*off+c*along:i*speed/hz)
   root.rotation.y=side?car.yaw-side*1.23885:0
   const action=y>0?'jump':speed?'walk':'idle',saved=root.position.clone()
   rig.pose({action,time:1+i/hz,speed,phase:y>0?(5.7-vy)/11.4:undefined,ground:flat,clearance:room.at(root.position)})
   root.updateMatrixWorld(true)
   assert.ok(saved.equals(root.position))
   if(i<0)continue
   const bend=['L','R'].map(k=>{
    const knee=angle('knee.'+k)
    return (Math.PI-angle('thigh.'+k).sub(knee).angleTo(angle('foot.'+k).sub(knee)))*180/Math.PI
   })
   let shoe=Infinity,shin=Infinity,sole=Infinity
   for(const k of ['L','R'])for(const p of controls[k].outsole()){
    if(side)shoe=Math.min(shoe,distance(p))
    sole=Math.min(sole,p.y)
   }
   for(const j of band)shin=Math.min(shin,distance(pants.getVertexPosition(j,pos).applyMatrix4(pants.matrixWorld)))
   rows.push({t,hip:(angle('pelvis').y-y)/root.scale.y,knee:(bend[0]+bend[1])/2,shoe,shin,sole})
  }
 }finally{scene.dispose();rig.dispose()}
 return rows
}
for(const hz of [30,60,120])for(const mode of ['A','C'])test(mode+' walking landing visibly loads both knees at '+hz+' Hz',()=>{
 const rows=leap(mode,baseHeight,hz)
 const load=rows.filter(r=>r.t>=0&&r.t<.32)
 const descent=load.map(r=>load[0].hip-r.hip)
 const result={drop:Math.max(...descent),duration:descent.filter(x=>x>.095).length/hz,
  bend:Math.max(...load.map(r=>r.knee)),sole:Math.min(...rows.map(r=>r.sole))}
 assert.ok(result.drop>.11&&result.duration>=.08&&result.bend>88&&result.sole>-.003,JSON.stringify(result))
})
for(const h of [1.55,baseHeight,1.98])for(const side of [-1,1])test('sliding along a rotated saloon retains airborne and landing shoe and shin clearance '+h+' m, side '+side,()=>{
 const rows=leap(side===1?'A':'C',h,60,side)
 const min=(key,a)=>Math.min(...a.map(r=>r[key]))
 const result={shoe:min('shoe',rows),shin:min('shin',rows),sole:min('sole',rows),ground:min('shoe',rows.filter(r=>r.t>=0))}
 assert.ok(result.shoe>=0&&result.shin>=0&&result.sole>-.003,JSON.stringify(result))
})


test('the free phase transfers the mirrored B18 thigh, shin and foot through both bind chains',()=>{
 const {rig,root}=actor(baseHeight)
 rig.setLocomotion('C')
 try{
  const keys=['L','R'].flatMap(s=>['thigh','knee','foot'].map(k=>k+'.'+s))
  const bind=keys.map(k=>rig.joints[k].getWorldQuaternion(new Quaternion()))
  root.position.y=.92
  rig.pose({time:1,ground:flat,speed:2.2,action:'jump',phase:.62})
  root.updateMatrixWorld(true)
  const take=rig.capture
  assert.equal(take.clip,'B18')
  assert.equal(take.influence,1)
  for(const [i,k] of keys.entries()){
   const expected=take.target[k].clone().multiply(bind[i])
   assert.ok(rig.joints[k].getWorldQuaternion(new Quaternion()).angleTo(expected)<.00005,k)
  }
 }finally{rig.dispose()}
})
