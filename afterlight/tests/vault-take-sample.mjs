import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {FootClearance} from '../src/actors/foot-clearance.ts'
import {baseLook,proportions} from '../src/actors/appearance.ts'
import {Walker} from '../src/sim/walk.ts'
import {vaultPlan} from '../src/sim/vault-arc.ts'
import {setup} from './hail-world.mjs'
import {figure} from './figure-ground-sample.mjs'

export const routes=[
 {name:'west',x:-2.684,z:-10.56,dir:-1,run:true,seconds:0},
 {name:'near',x:-6.689,z:-10.53,dir:1,run:false,seconds:0},
 {name:'sprint',x:1.1,z:-10.56,dir:-1,run:true,seconds:52/60},
 {name:'east',x:-9.2,z:-10.53,dir:1,run:true,seconds:30/60},
 {name:'brisk',x:-1,z:-10.56,dir:-1,run:false,seconds:50/60},
 {name:'right',x:-9.2,z:-10.53,dir:1,run:false,seconds:1.2},
 {name:'release',x:-2.684,z:-10.56,dir:-1,run:false,seconds:0,release:true}
]
export function stage(){
 const scene=setup()
 const island=scene.zone.obstacles.find(o=>o.vault&&Math.abs(o.x+5.053)<.01&&Math.abs(o.z+8.75)<.01)
 assert.ok(island&&island.width===2.61&&island.height===.76)
 return {...scene,island}
}
const up=new Vector3(0,1,0)
const phaseLock=(r,s)=>r&&r['lock'+s]
export function sample(stage,body,hz,route,mode,trace=false,show){
 const {physics,island}=stage,{x,z,dir,run,seconds,release}=route
 const {hero,root,mesh}=body,w=new Walker(physics,x,z),yaw=dir*Math.PI/2,dt=1/hz
 const size=proportions({...baseLook,height:Math.round(root.scale.y*178.5669)})
 physics.sizePerson(size.height,size.radius)
 const room=new FootClearance(physics)
 const cos=Math.cos(island.yaw),sin=Math.sin(island.yaw),pre=Math.round(seconds*hz)
 const top=(island.base??0)+island.height
 const deck=p=>Math.abs((p.x-island.x)*cos-(p.z-island.z)*sin)<=island.width/2&&
  Math.abs((p.z-island.z)*cos+(p.x-island.x)*sin)<=island.depth/2
 const p=mesh.geometry.attributes.position,shoe=[]
 for(let i=0;i<p.count;i++)if(p.getY(i)<.14)shoe.push(i)
 const v=new Vector3(),here=k=>hero.joints[k].getWorldPosition(new Vector3())
 const rows=[],path=[],clips=new Set()
 const last=Array.from({length:shoe.length},()=>new Vector3())
 let held=0,drift=0,nearSlip=0,slipAt=0,high=0,lockedLow=Infinity
 const skin=hero.finish==='tee'?mesh:root.getObjectByName('BodySkin')
 const elbowIDs=[]
 const {position,skinIndex,skinWeight}=skin.geometry.attributes
 const ids=new Set(skin.skeleton.bones.flatMap((b,i)=>/^(Left|Right)ForeArm$/.test(b.name)?[i]:[]))
 for(let i=0;i<position.count;i++){
  let w=0
  for(let k=0;k<4;k++)if(ids.has(skinIndex.getComponent(i,k)))w+=skinWeight.getComponent(i,k)
  if(w>.2)elbowIDs.push(i)
 }
 assert.ok(elbowIDs.length>10)
 let plan,prev,touch,hit,approach=0
 root.position.set(x,0,z);root.rotation.y=w.yaw=yaw
 hero.reset();hero.setLocomotion('K')
 const ground=stage.zone.street.footGround
 for(let i=-pre-Math.ceil(.35*hz);i<hz*2.4;i++){
  if(i===0){
   hit=physics.railAhead(w,yaw,w.speed);approach=w.speed
   assert.ok(hit?.arc,JSON.stringify({name:route.name,hz,x:w.x,speed:w.speed}))
   plan=vaultPlan(hit,w.speed)
  }
  w.step({yaw,forward:i< -pre||release&&i>0?0:1,run,groundResponse:'capture',jump:i===0},dt)
  const vault=w.action==='vault'
  if(i===0)assert.ok(vault)
  root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
  const state={time:(i+pre)/hz+1,speed:w.speed,action:w.action,groundTravel:w.travel,ground,clearance:vault?undefined:room.at(w),
   phase:vault||w.action==='jump'?w.phase:undefined}
  if(mode!=='off')state.vaultSeconds=w.vaultLanding?.seconds
  if(mode==='step'&&w.vaultLanding){
   state.vaultSupport=w.vaultSupport
   assert.equal(state.vaultSupport.top,top)
   assert.ok(state.vaultSupport.rise<state.vaultSupport.descend)
  }
  hero.pose(state)
  root.updateMatrixWorld(true)
  if(hero.vaultTake?.())clips.add(hero.vaultTake())
  if(i< -1)continue
  show?.({i,w,hero,root,state,route,mode})
  if(vault&&w.phase===1)touch=i
  const pos={},local={}
  for(const k of ['pelvis','head','chest','thigh.L','knee.L','foot.L','hand.L','elbow.L','thigh.R','knee.R','foot.R','hand.R','elbow.R']){
   pos[k]=here(k)
   local[k]=pos[k].clone().sub(root.position).applyAxisAngle(up,-w.yaw)
  }
  const row={i,t:i*dt,action:w.action,phase:w.phase,x:w.x,y:w.y,speed:w.speed,hip:local.pelvis.y,
   lean:local.chest.z-local.pelvis.z,gap:Infinity,shoe:Infinity,crown:Infinity,elbow:Infinity,
   head:0,ankle:0,hand:0,knee:0,body:0,lead:0,relative:0,L:Infinity,R:Infinity}
  row.lockL=vault&&hero.motion.L.locked
  row.lockR=vault&&hero.motion.R.locked
  row.transfer=hero.capture.clip
  row.clock=hero.motion.phase
  row.elbowSkin=Infinity
  for(const id of elbowIDs){
   skin.getVertexPosition(id,v).applyMatrix4(skin.matrixWorld)
   if(deck(v))row.elbowSkin=Math.min(row.elbowSkin,v.y-top)
  }
  let dL=Infinity,dR=Infinity
  for(const [index,id]of shoe.entries()){
   mesh.getVertexPosition(id,v).applyMatrix4(mesh.matrixWorld)
   const over=deck(v)
   row.gap=Math.min(row.gap,v.y-(over?top:0))
   row.shoe=Math.min(row.shoe,v.y)
   if(over)row.crown=Math.min(row.crown,v.y-top)
   const s=p.getX(id)>0?'L':'R'
   row[s]=Math.min(row[s],v.y-(over?top:0))
   const prior=last[index],previous=rows.at(-1)
   if(phaseLock(row,s)&&phaseLock(previous,s)&&p.getY(id)<.045)drift=Math.max(drift,prior.distanceTo(v))
   if(vault&&over&&v.y-top<.003&&previous?.[s]<.003&&prior.y-top<.003){
    const dist=prior.distanceTo(v)
    if(s==='L')dL=Math.min(dL,dist)
    else dR=Math.min(dR,dist)
   }
   prior.copy(v)
  }
  for(const d of [dL,dR])if(Number.isFinite(d)&&d>nearSlip){nearSlip=d;slipAt=i}
  for(const s of ['L','R']){
   if(phaseLock(row,s)){
    held++;lockedLow=Math.min(lockedLow,row[s]);high=Math.max(high,row[s])
   }
   const a=pos['elbow.'+s]
   if(deck(a))row.elbow=Math.min(row.elbow,a.y-top)
   const femur=pos['knee.'+s].clone().sub(pos['thigh.'+s])
   const calf=pos['foot.'+s].clone().sub(pos['knee.'+s])
   row[s+'bend']=femur.angleTo(calf)*180/Math.PI
   if(prev){
    for(const [name,k]of [['ankle','foot.'+s],['knee','knee.'+s],['hand','hand.'+s],['head','head'],['body','pelvis']]){
     row[name]=Math.max(row[name],local[k].distanceTo(prev.local[k])*hz)
    }
   }
  }
  row.lead=local['knee.L'].z-local['knee.R'].z
  row.relative=local['hand.L'].z-local['hand.R'].z
  if(trace)row.pose=Object.fromEntries(Object.entries(local).map(([k,p])=>[k,p.toArray()]))
  rows.push(row);path.push([w.x,w.y,w.z,w.yaw,w.speed,w.action,w.phase])
  prev={local}
  if(touch&&i-touch>=hz*.45)break
 }
 assert.ok(touch)
 const at=rows.find(r=>r.i===touch)
 const phase=rows.filter(r=>r.action==='vault'),grounded=rows.filter(r=>r.i>touch)
 const load=grounded.filter(r=>r.i-touch<=.19*hz),enter=phase.filter(r=>r.t<.12)
 const peak=(key,list=rows)=>Math.max(...list.map(r=>r[key]))
 const low=(key,list=rows)=>Math.min(...list.map(r=>r[key]))
 const frame=(key,list=rows)=>list.find(r=>r[key]===peak(key,list)).i
 const over=phase.filter(r=>isFinite(r.crown))
 const result={name:route.name,hz,mode,approach,clips:[...clips],held,drift,nearSlip,slipAt,lockGap:high,lockLow:lockedLow,elbowSkin:low('elbowSkin'),elbowVertices:elbowIDs.length,seconds:plan.duration,shoeVertices:shoe.length,
  clearance:low('gap'),penetrating:rows.filter(r=>r.gap<-.003).length,crown:low('crown'),elbow:low('elbow'),
  onCrown:over.filter(r=>r.crown<.004&&r.crown>-.003).length,over:over.length,
  touch:at.shoe,touchHip:at.hip,load:at.hip-low('hip',load),leadRange:peak('lead',phase)-low('lead',phase),
  armRange:peak('relative',phase)-low('relative',phase),launchAnkle:peak('ankle',enter),launchHand:peak('hand',enter),
  ankle:peak('ankle'),ankleAt:frame('ankle'),knee:peak('knee'),kneeAt:frame('knee'),hand:peak('hand'),handAt:frame('hand'),
  head:peak('head'),headAt:frame('head'),body:peak('body'),bodyAt:frame('body'),hitFrame:touch,reach:peak('lean',phase),
  hipRange:peak('hip',phase)-low('hip',phase),maxBend:Math.max(peak('Lbend',phase),peak('Rbend',phase))}
 return {rows,path,result}
}
if(import.meta.main){
 const lab=stage()
 try{
  for(const name of (process.env.FIGURES??'natural tee').split(' ')){
   const body=await figure(name,Number(process.env.HEIGHT??1.786))
   try{
    for(const hz of (process.env.HZ??'30 60 120').split(' ').map(Number))for(const route of routes){
     if(process.env.ROUTES&&!process.env.ROUTES.split(' ').includes(route.name))continue
     for(const mode of (process.env.MODES??'off air step').split(' ')){
      const {rows,result}=sample(lab,body,hz,route,mode,!!process.env.TRACE)
      console.log(JSON.stringify({name,route:route.name,...result,figure:name,rows:process.env.TRACE?rows:undefined},
       (_,v)=>typeof v==='number'?Math.round(v*1e6)/1e6:v))
     }
    }
   }finally{body.hero.dispose()}
  }
 }finally{lab.close()}
}
