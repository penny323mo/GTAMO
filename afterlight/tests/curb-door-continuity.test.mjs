import assert from 'node:assert/strict'
import test from 'node:test'
import {PerspectiveCamera,Quaternion,Raycaster,Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {createParked} from '../src/roma/parked.ts'
import {DoorBoard} from '../src/actors/door-board.ts'
import {DoorExit} from '../src/actors/door-exit.ts'
import {ExitCamera} from '../src/render/exit-camera.ts'
import {indexSolids,intersects} from '../src/render/chase.ts'

const at=o=>o.getWorldPosition(new Vector3())
const empty=[]
// The journey's first and last resolved views, expressed in the car frame.
// Keep both clipped leaves, opaque pillars, seats and the actual steering rig.
function ride(t,side=-1,height=baseHeight){
 const {rig}=actor(height)
 const p={x:side*1.7343,y:0,z:-1.0184,yaw:side*.332}
 const fleet=createParked([{kind:'car',seed:6601,style:0,x:0,z:0,yaw:0}])
 t.after(()=>{rig.dispose();fleet.dispose()})
 assert.ok(fleet.nearest(p,{sight:()=>20}))
 const car=fleet.take(6601),m={...car.target,kind:'car',seated:true,door:0,steer:0}
 const c=new PerspectiveCamera(59,952/586,.055,6200)
 const aim=new Vector3(side*1.82464,1.26452,-1.0601)
 c.position.set(side*.91868,1.92141,-4.78119);c.lookAt(aim)
 rig.pose({time:0,speed:0,action:'idle'})
 car.seat.add(rig.root);car.sync(m)
 const board=new DoorBoard(m,true)
 assert.ok(board.begin(m,rig,p,c,aim))
 rig.reset()
 function drive(time,steer=0){
   m.steer=steer
   rig.pose({time,speed:0,action:'drive',vehicle:'car',steer})
   board.pose();car.sync(m);car.doorAngle(m.door);car.root.updateMatrixWorld(true)
 }
 return {rig,c,aim,car,m,board,p,drive}
}
function observer(car,rig,c,aim,side){
 const ray=new Raycaster(),last=c.position.clone(),turn=c.quaternion.clone()
 const counts={total:0,seen:0,readable:0,peak:0,spin:0,bend:0,glances:0,blocked:{}}
 const sample=()=>{
   c.lookAt(aim);c.updateMatrixWorld()
   counts.peak=Math.max(counts.peak,c.position.distanceTo(last))
   counts.spin=Math.max(counts.spin,c.quaternion.angleTo(turn))
   last.copy(c.position);turn.copy(c.quaternion)
   const hip=at(rig.joints.pelvis)
   // Previous coverage stopped at a hip height of 60.5 cm, before this crossing.
   if(side*hip.x<.38||side*hip.x>.90||hip.y>.66)return
   const leaf=car.root.getObjectByName('curb-door')
   if(!leaf?.visible||Math.abs(leaf.rotation.y)<1.01)return
   const panels=car.root.children.filter(o=>o.isMesh&&!o.isInstancedMesh).concat(leaf.children)
   const visible=v=>{
     ray.set(c.position,v.clone().sub(c.position).normalize())
     ray.far=c.position.distanceTo(v)-.04
     const hits=ray.intersectObjects(panels,false)
     const b=hits.find(h=>!h.object.material.transparent||h.object.material.opacity>.4)
     if(b){
       const key=b.object.name.split('.').at(-1)||'lining'
       counts.blocked[key]=(counts.blocked[key]??0)+1
     }
     return !b
   }
   const head=at(rig.joints.head),shoulder=at(rig.joints[side<0?'shoulder.R':'shoulder.L'])
   const h=head.clone().project(c),b=hip.clone().project(c)
   const size=Math.hypot((h.x-b.x)*c.aspect,h.y-b.y)/2
   counts.total++
   const hand=at(rig.joints[side<0?'hand.R':'hand.L'])
   const finger=at(rig.root.getObjectByName((side<0?'Right':'Left')+'HandMiddle1'))
   const elbow=at(rig.joints[side<0?'elbow.R':'elbow.L'])
   counts.bend=Math.max(counts.bend,finger.sub(hand).angleTo(hand.sub(elbow)))
   const gaze=new Vector3(0,0,1).applyQuaternion(rig.joints.head.getWorldQuaternion(new Quaternion()))
   if(gaze.x*side>.45)counts.glances++
   if(!visible(head)||!visible(shoulder))return
   counts.seen++
   if(size>.09&&Math.max(Math.abs(h.x),Math.abs(h.y),Math.abs(b.x),Math.abs(b.y))<.9)counts.readable++
 }
 return {counts,sample}
}
for(const side of [-1,1])test('near shoulder and head stay in view as hips cross the open sill, side '+side,t=>{
 const {rig,c,aim,car,m,board,p,drive}=ride(t,side)
 const view=observer(car,rig,c,aim,side)
 for(let k=1;board.locked&&k<181;k++){
   board.tick(1/60,p);drive(k/60)
   c.position.set(0,2.14188,-5.34054);aim.set(0,1.11465,0)
   board.camera(c,aim,empty);view.sample()
 }
 const a=view.counts
 t.diagnostic(JSON.stringify(a))
 assert.ok(!board.locked&&m.door===0&&c.position.distanceTo(new Vector3(0,2.14188,-5.34054))<.001)
 assert.ok(a.total>=15&&a.readable>=.65*a.total)
 assert.ok(a.peak<.12&&a.spin<.07&&a.bend<1.1)
})

test('leaving from the road boom shows the driver before the outside foot lands',t=>{
 const {rig,c,aim,car,m,board,p,drive}=ride(t)
 board.tick(3,p);drive(3)
 c.position.set(0,3.39877,-7.87947);aim.set(0,1.5289,0);c.lookAt(aim)
 m.seated=false;rig.root.removeFromParent()
 const out=DoorExit.begin(m,{x:-1.53,y:0,z:0,yaw:0},rig,c,aim,car.root)
 rig.reset()
 const view=observer(car,rig,c,aim,-1)
 for(let k=1;k<=93;k++){
   out.tick(1/60)
   rig.root.position.set(-1.53,0,0);rig.root.rotation.set(0,0,0)
   rig.pose({time:3+k/60,speed:0,action:'idle'})
   out.pose();car.sync(m);car.doorAngle(m.door);car.root.updateMatrixWorld(true)
   c.position.set(-1.92,2.25249,-3.75805);aim.set(-1.92,1.26306,0)
   out.camera(c,aim,empty);view.sample()
 }
 const a=view.counts
 t.diagnostic(JSON.stringify(a))
 assert.ok(a.total>=15&&a.readable>=.65*a.total)
 assert.ok(a.peak<.24&&a.spin<.08&&a.bend<1.1&&a.glances>12)
 assert.ok(c.position.distanceTo(new Vector3(-1.92,2.25249,-3.75805))<.01)
})

for(const side of [-1,1])test('both hands follow the moving curb wheel after the door closes, side '+side,t=>{
 let maxGap=0,maxStep=0,headDrift=0
 for(const h of [1.55,baseHeight,1.98]){
   const {rig,car,board,p,drive}=ride(t,side,h)
   const wheel=car.root.getObjectByName('driver-control')
   let k=0
   while(board.locked&&k<185){board.tick(1/60,p);drive(++k/60)}
   assert.ok(!board.locked)
   const head=at(rig.joints.head),last=new Map()
   for(let j=0;j<=90;j++){
     const steer=.67*Math.sin(j*Math.PI/45)
     board.tick(1/60,p);drive(++k/60,steer)
     headDrift=Math.max(headDrift,at(rig.joints.head).distanceTo(head))
     for(const sign of [-1,1]){
       const finger=at(rig.root.getObjectByName((sign<0?'Right':'Left')+'HandMiddle1'))
       const grip=wheel.localToWorld(new Vector3(.168*sign,0,0))
       maxGap=Math.max(maxGap,grip.distanceTo(finger))
       if(j)maxStep=Math.max(maxStep,finger.distanceTo(last.get(sign)))
       last.set(sign,finger)
     }
   }
 }
 t.diagnostic(JSON.stringify({maxGap,maxStep,headDrift}))
 assert.ok(maxGap<.012&&maxStep<.016&&headDrift<.002)
})

test('active saloon glass transmits the driver without changing the parked cars or depth test',t=>{
 const {car,m,drive,board,p}=ride(t)
 const fleet=car.root.parent,parked=fleet.children.find(o=>o.name.endsWith('.glass'))
 const glass=car.root.children.find(o=>o.name.endsWith('.glass')).material
 board.tick(.95,p);drive(.95)
 assert.equal(car.root.getObjectByName('curb-door').children.find(o=>o.name.endsWith('.glass')).material,glass)
 for(const night of [0,1]){
   fleet.update(new Vector3(0,1.55,-3),night,.8)
   assert.ok(parked.material.opacity>.55)
   assert.ok(glass.opacity>.15&&glass.opacity<=.4&&glass.transparent&&glass.depthTest&&!glass.depthWrite)
   assert.equal(glass.roughness,parked.material.roughness)
 }
 assert.ok(m.door>.95)
})

test('a wall outside the original B1 arc keeps the narrower door view',t=>{
 const {c,aim,board,p}=ride(t)
 const wall=[{x:-2.69,z:-3.39,width:.26,depth:.26,base:0,height:4,yaw:0}]
 const [box]=indexSolids(wall),last=c.position.clone()
 let peak=0
 for(let k=1;k<=123;k++){
   board.tick(1/60,p)
   c.position.set(0,2.14188,-5.34054);aim.set(0,1.11465,0)
   board.camera(c,aim,wall)
   assert.ok(!intersects(box,c.position,aim,aim.y-.1,aim.y+.1,.145))
   assert.ok(!intersects(box,c.position,last,last.y,last.y,.18))
   if(k===52)assert.ok(c.position.x< -2.85,'retain the safe handle shot')
   peak=Math.max(peak,last.distanceTo(c.position));last.copy(c.position)
 }
 assert.ok(peak<.12)
})

test('dragging away from an exit profile starts steering the lens before the first foot lands',()=>{
 const paths=[]
 for(const sign of [-1,1]){
   const c=new PerspectiveCamera(59,952/586,.055,6200),a=new Vector3(0,1.5289,0)
   c.position.set(0,3.39877,-7.87947)
   const exit=new ExitCamera(c,a,{x:0,y:0,z:0,yaw:0},true)
   const prev=c.position.clone(),path=[]
   for(let k=1;k<=94;k++){
     const drag=sign*Math.min(.95,Math.max(0,k-7)*.045)
     a.set(-1.92,1.263,0)
     c.position.set(a.x-3.758*Math.sin(drag),2.252,-3.758*Math.cos(drag))
     const goal=c.position.clone()
     exit.update(Math.min(1,k/93.6),c,a,empty)
     assert.ok(prev.distanceTo(c.position)<.34)
     if(k===94)assert.ok(c.position.distanceTo(goal)<.01)
     prev.copy(c.position);path.push(c.position.clone())
   }
   paths.push(path)
 }
 assert.ok(paths[0][32].distanceTo(paths[1][32])>1)
})

// Use the inner lever, lining and panel in the rotating leaf's coordinates.
// The cabin tests for the road saloon use a different hinge and seat height.
for(const [height,steer] of [[1.55,.67],[baseHeight,-.67],[1.98,0]])test('curb exit clears the lining throughout the lever release at '+height,t=>{
 const {rig,c,aim,car,m,board,p,drive}=ride(t,-1,height)
 board.tick(3,p);drive(3,steer)
 const keys=['elbow.R','elbow.L','hand.R','hand.L','head','pelvis','knee.R','knee.L','foot.R','foot.L']
 const pose=()=>keys.map(k=>at(rig.joints[k]))
 let last=pose(),peak=0,opening=0,hits=0,contact=0,vertices=0,low=Infinity
 const mesh=[],v=new Vector3()
 rig.root.traverseVisible(o=>{if(o.isSkinnedMesh)mesh.push(o)})
 m.seated=false;rig.root.removeFromParent()
 const out=DoorExit.begin(m,{x:-1.53,y:0,z:0,yaw:0},rig,c,aim,car.root)
 rig.reset()
 for(let k=1;k<=93;k++){
   out.tick(1/60)
   rig.root.position.set(-1.53,0,0);rig.root.rotation.set(0,0,0)
   rig.pose({time:3+k/60,speed:0,action:'idle'})
   out.pose();car.sync(m);car.doorAngle(m.door)
   car.root.updateMatrixWorld(true);rig.root.updateMatrixWorld(true)
   const next=pose()
   if(k<30)opening=Math.max(opening,next[0].distanceTo(last[0]))
   for(let i=0;i<keys.length;i++)peak=Math.max(peak,next[i].distanceTo(last[i]))
   last=next
   const leaf=car.root.getObjectByName('curb-door')
   if(!leaf?.visible)continue
   const inverse=leaf.matrixWorld.clone().invert()
   let touched=false
   for(const body of mesh)for(let i=0;i<body.geometry.attributes.position.count;i++){
     body.getVertexPosition(i,v).applyMatrix4(body.matrixWorld)
     vertices++;low=Math.min(low,v.y)
     const roof=Math.abs(v.x)<.687&&v.z>-.73&&v.z<.442&&v.y>1.38
     const sill=v.x<-.81&&v.x>-.9&&v.z>-.98&&v.z<1.04&&v.y>.17&&v.y<.272
     const rear=v.x<-.833&&v.x>-.9&&v.z<-.069&&v.z>-.99&&v.y>=.272&&v.y<.915
     v.applyMatrix4(inverse).add(leaf.position)
     const lining=v.y>.28&&v.y<.886&&v.x<-.7675&&v.x>-.8585&&v.z>-.065&&v.z<1.013
     const panel=v.y>.285&&v.y<.926&&v.x<-.8585&&v.x>-.91&&v.z>-.06&&v.z<1.04
     if(roof||sill||rear||lining||panel)hits++
     if(k<21&&body.name==='BodySkin'&&Math.hypot(v.x+.752,Math.max(0,Math.abs(v.y-.825)-.0195),
       Math.max(0,Math.abs(v.z-.714)-.0785))<.012)touched=true
   }
   if(touched)contact++
 }
 t.diagnostic(JSON.stringify({height,steer,peak,opening,hits,contact,vertices,low}))
 assert.ok(vertices>1000000&&hits===0&&contact>=4&&low>-.003)
 assert.ok(peak<.125&&opening<.08)
})
