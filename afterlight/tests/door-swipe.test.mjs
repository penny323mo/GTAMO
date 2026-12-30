import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3,Group} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {DoorBoard} from '../src/actors/door-board.ts'
import {ChaseCamera,indexSolids,intersects} from '../src/render/chase.ts'
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const deg=180/Math.PI
const road={x:33.3541,y:0,z:-6.6159,yaw:0,ground:0}
const vehicle=()=>({kind:'car',x:35.29545,z:-6.09874,yaw:.33194,y:0,seated:true,door:0,speed:0})
for(const [start,canopy] of [[.8012,false],[2.3346,false],[3.1167,false],[.8012,true]])test('an already issued orbit survives boarding from '+start+' rad, tree '+canopy+', without whipping around the car',t=>{
 const {rig}=actor(baseHeight)
 t.after(()=>rig.dispose())
 const m=vehicle(),seat=new Group()
 seat.position.set(-.394,-.017,.488);seat.add(rig.root)
 const c=new PerspectiveCamera(59,951/585,.055,6200),focus=new Vector3()
 const cameraHeading=()=>Math.atan2(focus.x-c.position.x,focus.z-c.position.z)
 const chase=new ChaseCamera(),scene=[]
 const extra=canopy?[{x:27.75,z:-8.38,width:3.52,depth:3.52,yaw:0,base:1.82,height:3.57}]:[]
 const [tree]=indexSolids(extra)
 chase.update(c,focus,road,{yaw:start,pitch:.087},1,scene,1/60,true)
 assert.ok(Math.abs(wrap(start-cameraHeading()))<.001)
 const board=new DoorBoard(m,true)
 assert.ok(board.begin(m,rig,road,c,focus))
 const goal={yaw:3.1167,pitch:.087}
 board.continueSwipe(chase,c,focus,road,goal,1,scene)
 let error=Infinity,maxStep=0,peakEase=0,last=cameraHeading()
 for(let i=0;i<126;i++){
   board.tick(1/60,road)
   c.position.set(33.6128,6.1497,-10.9802);focus.set(m.x,1.5289,m.z)
   board.camera(c,focus,scene,extra)
   if(tree){
     assert.ok(!intersects(tree,c.position,c.position,c.position.y,c.position.y,.2))
     assert.ok(!intersects(tree,c.position,focus,focus.y-.1,focus.y+.1,.145))
   }
   const real=cameraHeading(),step=Math.abs(wrap(real-last))*deg
   last=real
   maxStep=Math.max(maxStep,step)
   if(i<24)error=Math.min(error,Math.abs(wrap(goal.yaw-real))*deg)
   else peakEase=Math.max(peakEase,step)
 }
 t.diagnostic(JSON.stringify({error,maxStep,peakEase,last}))
 assert.ok(error<1,'drag failed to reach screen before sitting')
 assert.ok(maxStep<9.1&&peakEase<4,'jump between consecutive views')
 assert.ok(Math.abs(wrap(last-m.yaw))<.002)
})

for(const sign of [-1,1])test('a full swipe just before boarding starts in the requested direction, only once '+sign,t=>{
 const {rig}=actor(baseHeight)
 t.after(()=>rig.dispose())
 const m=vehicle(),seat=new Group()
 seat.position.set(-.394,-.017,.488);seat.add(rig.root)
 const check=(complete)=>{
  const c=new PerspectiveCamera(59,951/585,.055,6200),focus=new Vector3(),chase=new ChaseCamera(),scene=[]
  const heading=()=>Math.atan2(focus.x-c.position.x,focus.z-c.position.z)
  chase.update(c,focus,road,{yaw:.8012,pitch:.087},1,scene,1/60,true)
  const look={yaw:heading()+sign*2*Math.PI,pitch:.087,dragOrigin:1,visibleYaw:heading()}
  if(complete)for(let i=0;i<60;i++){
   chase.update(c,focus,road,look,1,scene,1/60,true)
   look.visibleYaw=heading()
  }
  const board=new DoorBoard(m,true)
  assert.ok(board.begin(m,rig,road,c,focus))
  assert.equal(board.continueSwipe(chase,c,focus,road,look,1,scene),!complete)
  if(complete)return
  let last=heading(),turn=0,peak=0
  for(let i=0;i<126;i++){
   board.tick(1/60,road)
   c.position.set(33.6128,6.1497,-10.9802);focus.set(m.x,1.5289,m.z)
   board.camera(c,focus,scene,[])
   const step=wrap(heading()-last)*deg
   if(i<12)turn+=step
   peak=Math.max(peak,Math.abs(step))
   last=heading()
  }
  t.diagnostic(JSON.stringify({sign,turn,peak,last}))
  assert.ok(turn*sign>45&&peak<9.1)
  assert.ok(Math.abs(wrap(last-m.yaw))<.002)
 }
 check(false)
 check(true)
})
