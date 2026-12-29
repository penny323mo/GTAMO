import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Matrix4,PerspectiveCamera,Raycaster,Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {Physics} from '../src/sim/physics.ts'
import {Walker} from '../src/sim/walk.ts'
import {createParked} from '../src/roma/parked.ts'
import {StreetFleet} from '../src/life/player-fleet.ts'
import {DoorBoard} from '../src/actors/door-board.ts'

await Physics.init()
function bay(t,{style=0,yaw=.62,height=baseHeight,kind='car',obstacles=[],side=1,back=-.88}={}){
 const x=11,z=-7,c=Math.cos(yaw),s=Math.sin(yaw)
 const point=(u,v)=>({x:x+c*u+s*v,z:z-s*u+c*v})
 const solid=(u,v,w=.18,d=.18)=>({...point(u,v),yaw,width:w,depth:d,height:1.95})
 const placement={kind,seed:6601,x,z,yaw,style}
 const parked=createParked([placement]),scene=new Group(),world=new Physics()
 const {rig}=actor(height),start=point(side*1.62,back)
 const p=new Walker(world,start.x,start.z)
 p.yaw=yaw-.35*side
 scene.add(parked,rig.root)
 const sync=()=>world.replace([...parked.colliders,...obstacles.map(a=>solid(...a))])
 sync()
 const fleet=new StreetFleet(world,p,rig.root,scene,[],parked,sync)
 fleet.animateBays=true
 t.after(()=>{rig.dispose();parked.dispose();world.dispose()})
 rig.root.position.set(p.x,p.y,p.z);rig.root.rotation.y=p.yaw
 rig.pose({time:0,speed:0,action:'idle'})
 const door=fleet.nearest()
 assert.equal(door?.target.seed,6601)
 return {fleet,door,rig,p,point,parked,scene}
}
// Probe the actual dressed skin in the moving door frame. Both the latch
// and the inner armrest travel with the clipped glass and paint.
function skinProbe(rig,root,side){
 const meshes=[],local=new Matrix4(),leafSpace=new Matrix4(),v=new Vector3()
 rig.root.traverseVisible(m=>{if(m.isSkinnedMesh)meshes.push(m)})
 let contacts=0,low=Infinity,hits=0
 function check(leaf){
   local.copy(root.matrixWorld).invert()
   leafSpace.copy(leaf.matrixWorld).invert().multiply(root.matrixWorld)
   let atHandle=false
   for(const mesh of meshes)for(let i=0;i<mesh.geometry.attributes.position.count;i+=3){
     mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld).applyMatrix4(local)
     const {y,z}=v,x=side*v.x
     low=Math.min(low,y)
     const roof=Math.abs(x)<.687&&z>-.73&&z<.442&&y>1.38
     const sill=x>.81&&x<.9&&z>-.98&&z<1.04&&y>.17&&y<.272
     const rear=x>.833&&x<.9&&z<-.069&&z>-.99&&y>=.272&&y<.915
     v.applyMatrix4(leafSpace).add(leaf.position)
     v.x*=side
     const lining=v.y>.28&&v.y<.886&&v.x>.7675&&v.x<.8585&&v.z>-.065&&v.z<1.013
     const panel=v.y>.285&&v.y<.926&&v.x>.8585&&v.x<.91&&v.z>-.06&&v.z<1.04
     if(roof||sill||rear||lining||panel)hits++
     if(mesh.name==='BodySkin'&&Math.hypot(v.x-.935,v.y-.848,Math.max(0,Math.abs(v.z-.149)-.075))<.017)atHandle=true
   }
   if(atHandle)contacts++
 }
 return {check,assertClear(){
   assert.equal(hits,0,'through the moving leaf, jamb, roof or sill')
   assert.ok(contacts>=3,'fingers must meet the moving handle')
   assert.ok(low>-.006,'shoe below ground '+low)
 }}
}
for(const side of [1,-1])for(const [height,style,yaw] of [[1.55,0,0],[baseHeight,1,.62],[1.98,0,-1.34]]){
 test('near leaf to the real right-hand seat, side '+side+' at '+height,t=>{
   const {fleet,door,rig,p,point,parked}=bay(t,{height,style,yaw,side})
   const start=point(side*1.55,-4.6),eye=new PerspectiveCamera(59,1.63,.055,200)
   const aim=new Vector3(p.x,1.12,p.z)
   eye.position.set(start.x,1.93,start.z);eye.lookAt(aim)
   const sample=()=>['pelvis','head','foot.L','foot.R','hand.L','hand.R'].map(k=>rig.joints[k].getWorldPosition(new Vector3()))
   const standing=sample(),m=fleet.board(door)
   assert.ok(m?.seated&&fleet.entryArea,'reserve the selected side, never silently sit')
   assert.ok(fleet.entryArea.person({...point(side*1.56,.4),y:0}))
   assert.ok(!fleet.entryArea.person({...point(-side*1.56,.4),y:0}))
   const model=fleet.curb.model,root=model.root
   const local=v=>root.worldToLocal(v.clone())
   const skin=root.children.find(o=>o.name.endsWith('.coat')),original=skin.geometry
   const board=new DoorBoard(m,true)
   assert.ok(board.begin(m,rig,p,eye,aim))
   rig.reset()
   let open=0,peak=0,headStep=0,inside=false,crossed=false,shut=false,prev=standing
   const probe=skinProbe(rig,root,side)
   for(let k=0;k<205;k++){
     if(k)board.tick(1/60,p)
     rig.pose({time:k/60,speed:0,action:'drive',vehicle:'car'})
     board.pose();model.sync(m);model.doorAngle(m.door)
     root.updateMatrixWorld(true)
     const current=sample(),[hip,head,L,R]=current.map(local)
     if(!k)assert.ok(current.every((v,i)=>v.distanceTo(standing[i])<.002))
     peak=Math.max(peak,current[0].distanceTo(prev[0]));headStep=Math.max(headStep,current[1].distanceTo(prev[1]))
     prev=current
     const leaf=root.getObjectByName('curb-door')
     if(leaf?.visible)probe.check(leaf)
     if(m.door>.96){
       assert.ok(leaf?.visible&&side*leaf.position.x>.8&&side*leaf.rotation.y<-.95)
       if(!open){
         const ray=(x,y,z,dx,dy,dz,far)=>{
           const start=root.localToWorld(new Vector3(x,y,z))
           const axis=new Vector3(dx,dy,dz).transformDirection(root.matrixWorld)
           return new Raycaster(start,axis,0,far)
         }
         assert.equal(ray(1.68*side,.61,.175,-side,0,0,1).intersectObject(skin,false).length,0,'near side actually cut')
         assert.ok(ray(-1.68*side,.61,.175,side,0,0,1).intersectObject(skin,false).length>0,'opposite door stays intact')
         const shell=root.children.filter(o=>o.isMesh&&!o.isInstancedMesh)
         assert.equal(ray(.39,1.06,.54,0,-1,0,.58).intersectObjects(shell,false).length,0,'no solid cover over passenger seat')
       }
       open++
       if(side*hip.x>.18&&side*hip.x<.64&&hip.y<.66)inside=true
     }
     if(side===1&&hip.x<.15){
       assert.ok(inside&&Math.abs(L.x)<.73&&Math.abs(R.x)<.73,'both shoes clear before crossing cabin')
       assert.ok(hip.y<.65&&head.y<1.38)
       crossed=true
     }
     if(open&&m.door<.85){
       assert.ok(Math.abs(L.x)<.75&&Math.abs(R.x)<.75,'no door closing across the outside leg')
       shut=true
     }
     if(!board.locked)break
   }
   probe.assertClear()
   t.diagnostic(JSON.stringify({open,peak,headStep}))
   assert.ok(open>28&&inside&&(side<0||crossed)&&shut&&peak<.09&&headStep<.125)
   assert.equal(board.progress,1);assert.equal(m.door,0)
   assert.equal(rig.root.parent,model.seat)
   assert.equal(skin.geometry,original)
   assert.ok(Math.abs(local(prev[0]).x+.394)<.05)
   rig.pose({time:4,speed:0,action:'drive',vehicle:'car'})
   board.pose()
   assert.ok(sample().every((v,i)=>v.distanceTo(prev[i])<.002),'no seat correction on the next frame')
   fleet.entryArea=undefined
   assert.ok(fleet.exit(m))
   model.doorAngle(.82)
   const next=root.getObjectByName('curb-door')
   assert.ok(next?.visible&&next.position.x<-.8&&next.rotation.y>.8,'driver exits from their own side')
   fleet.finishBayExit()
   assert.ok(parked.colliders[0].height>0&&!parked.active)
 })
}
for(const check of ['post','moving car','pedestrian','unsupported height'])test('refuse passenger boarding and restore the footprint for '+check,t=>{
 const {fleet,door,p,point,parked,scene,rig}=bay(t,{obstacles:check==='post'?[[1.64,.64]]:[]})
 if(check==='unsupported height')p.y=.26
 if(check==='moving car'||check==='pedestrian')fleet.exitFloor=(motor,walker,sweep)=>{
   assert.ok(sweep)
   const other={...point(2.49,.3),kind:'car',y:0,width:1.81,length:4.48,yaw:motor.yaw}
   const blocked=check==='moving car'?sweep.vehicle(other):sweep.person({...point(1.6,.48),y:0})
   return blocked?undefined:0
 }
 assert.equal(fleet.board(door),undefined)
 assert.equal(parked.active,undefined)
 assert.ok(parked.colliders[0].height>0)
 assert.equal(fleet.entryArea,undefined)
 assert.equal(rig.root.parent,scene)
})

test('an interrupted passenger opening releases the leaf and the reserved street space',t=>{
 const {fleet,door,rig,p,parked,scene}=bay(t)
 const m=fleet.board(door),model=fleet.curb.model,board=new DoorBoard(m,true)
 assert.ok(board.begin(m,rig,p,new PerspectiveCamera(),new Vector3()))
 board.tick(.89,p);model.doorAngle(m.door)
 const hinge=model.root.getObjectByName('curb-door')
 assert.ok(hinge.visible&&hinge.position.x>0)
 fleet.detach(m)
 assert.equal(board.tick(1/60,p),false)
 assert.equal(fleet.entryArea,undefined)
 assert.equal(parked.active,undefined)
 assert.ok(!hinge.parent&&parked.colliders[0].height>0)
 assert.equal(rig.root.parent,scene)
})

for(const side of [-1,1])test('the walk from a rear handle to the front door checks the full gap, side '+side,t=>{
 const {fleet,door,rig,parked,scene}=bay(t,{side,back:-1.72,obstacles:[[side*1.67,-.99]]})
 assert.equal(fleet.board(door),undefined)
 assert.equal(parked.active,undefined)
 assert.ok(parked.colliders[0].height>0&&rig.root.parent===scene)
})
