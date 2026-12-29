import assert from 'node:assert/strict'
import test from 'node:test'
import {Group,PerspectiveCamera,Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {createParked} from '../src/roma/parked.ts'
import {Physics} from '../src/sim/physics.ts'
import {Walker} from '../src/sim/walk.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {indexSolids,intersects} from '../src/render/chase.ts'
import {StreetFleet} from '../src/life/player-fleet.ts'
import {DoorBoard} from '../src/actors/door-board.ts'
import {DoorExit} from '../src/actors/door-exit.ts'

await Physics.init()
const at=o=>o.getWorldPosition(new Vector3())
function bay(t,height=baseHeight){
 const world=new Physics(),scene=new Group(),{rig}=actor(height)
 const parked=createParked([{kind:'car',seed:6601,x:0,z:0,yaw:0}])
 const player=new Walker(world,-1.667,-1.122),cars=[]
 player.yaw=-.332
 scene.add(rig.root,parked)
 const sync=()=>world.replace(parked.colliders)
 sync()
 const fleet=new StreetFleet(world,player,rig.root,scene,cars,parked,sync)
 fleet.animateBays=true
 t.after(()=>{rig.dispose();parked.dispose();world.dispose()})
 const camera=new PerspectiveCamera(63,1.63,.05,200),focus=new Vector3(player.x,1.13,player.z)
 camera.position.set(-.29,1.91,-4.99);camera.lookAt(focus)
 rig.root.position.set(player.x,player.y,player.z);rig.root.rotation.y=player.yaw
 rig.pose({time:0,speed:0,action:'idle'})
 const door=fleet.nearest()
 assert.equal(door.target.seed,6601)
 const sample=()=>['pelvis','head','foot.L','foot.R','hand.L','hand.R'].map(k=>at(rig.joints[k]))
 return {world,scene,parked,player,fleet,rig,camera,focus,door,sample}
}
for(const h of [1.55,baseHeight,1.98])test('B1 street bay keeps the actual outgoing skin, opens, sits and relinquishes the same car after closing, '+h,t=>{
 const {parked,player,fleet,rig,camera,focus,door,sample,scene}=bay(t,h)
 const first=sample(),m=fleet.board(door),model=fleet.curb.model
 assert.ok(fleet.entryArea,'reserved the arc of the driver door')
 const beginEye=camera.position.clone()
 const board=new DoorBoard(m,true)
 assert.ok(board.begin(m,rig,player,camera,focus))
 rig.reset()
 let prev=first,maxHip=0,maxHead=0,maxDoor=0,peak=0,release=0
 for(let i=0;i<=160;i++){
   if(i)board.tick(1/60,player)
   rig.pose({time:i/60,speed:0,action:'drive',vehicle:'car'})
   board.pose()
   model.sync(m)
   model.doorAngle(m.door)
   camera.position.set(-.2,6.15,-6.31);focus.set(0,1.06,.56)
   board.camera(camera,focus,[])
   const skin=sample()
   if(!i){
     assert.ok(camera.position.distanceTo(beginEye)<1e-5)
     assert.ok(first.every((p,j)=>p.distanceTo(skin[j])<.002),'street bone pose must survive reparenting')
     assert.equal(m.door,0)
   }
   maxHip=Math.max(maxHip,prev[0].distanceTo(skin[0]))
   maxHead=Math.max(maxHead,prev[1].distanceTo(skin[1]))
   if(m.door>maxDoor){maxDoor=m.door;peak=i}
   if(!board.locked&&!release)release=i
   prev=skin
 }
 t.diagnostic(JSON.stringify({maxHip,maxHead,maxDoor,peak,release}))
 assert.ok(maxHip<.09&&maxHead<.125)
 assert.ok(maxDoor>.99&&peak>15&&release>peak+24&&release<=151)
 assert.equal(board.progress,1)
 assert.equal(m.door,0)
 assert.equal(model.root.getObjectByName('curb-door').visible,false)
 const seated=sample()
 fleet.entryArea=undefined
 assert.ok(fleet.exit(m))
 assert.equal(rig.root.parent,scene)
 assert.equal(fleet.curb?.model,model,'curb body persists as a visible door until it closes')
 assert.ok(fleet.exitArea)
 assert.equal(parked.colliders[0].height,0)
 const out=DoorExit.begin(m,player,rig,camera,focus,model.root)
 assert.ok(out)
 rig.reset()
 let open=false
 for(let i=0;i<96;i++){
   if(i&&!out.tick(1/60))break
   rig.root.position.set(player.x,player.y,player.z);rig.root.rotation.y=player.yaw
   rig.pose({time:3+i/60,speed:0,action:'idle'})
   out.pose();model.sync(m);model.doorAngle(out.door)
   if(!i)assert.ok(seated.every((p,j)=>p.distanceTo(sample()[j])<.002),'actual seat runners kept')
   if(out.door>.99)open=true
 }
 assert.ok(open)
 fleet.finishBayExit()
 assert.ok(parked.colliders[0].height>0)
 assert.equal(fleet.curb,undefined)
 assert.equal(fleet.exitArea,undefined)
 fleet.finishBayExit()
 assert.equal(fleet.nearest().target.seed,6601)
})
test('a blocked opening never starts a door or loses the parked footprint',t=>{
 const {fleet,door,parked,scene,rig}=bay(t)
 fleet.exitFloor=(_v,_p,sweep)=>sweep?undefined:0
 assert.equal(fleet.board(door),undefined)
 assert.equal(rig.root.parent,scene)
 assert.equal(fleet.curb,undefined)
 assert.ok(parked.colliders[0].height>0)
 assert.equal(parked.active,undefined)
 assert.equal(fleet.entryArea,undefined)
})

test('a recovered B1 can be reentered but not through an adjoining parked car',t=>{
 const {scene,fleet,door}=bay(t)
 const life=new StreetLife(scene,[])
 t.after(()=>life.dispose())
 fleet.exitFloor=(v,p,sweep,seed)=>life.doorFree(p.x,0,p.z,v,sweep,seed)?0:undefined
 fleet.onParking=(seed,motor)=>life.parkCurb(seed,motor)
 const motor=fleet.board(door)
 assert.ok(motor)
 assert.ok(fleet.exit(motor))
 fleet.finishBayExit()
 life.parkCurb(7777,{...motor,x:-2.45})
 assert.equal(fleet.board(fleet.nearest()),undefined)
 life.parkCurb(7777)
 const ready=fleet.board(fleet.nearest())
 assert.ok(ready?.seated,'reclaim only the exact traffic footprint being transferred')
})

test('a sliver of the Roma street fixture in the padded focus ray must not cause a 4 metre camera cut',t=>{
 const {fleet,rig,camera,focus,player,door}=bay(t)
 const m=fleet.board(door)
 m.x=35.2954539;m.z=-6.098746;m.yaw=.331943346
 Object.assign(player,{x:33.3541,y:0,z:-6.6159,yaw:0})
 camera.position.set(32.831899,1.905126,-10.432868)
 focus.set(33.255446,1.264867,-6.62333)
 const board=new DoorBoard(m,true)
 assert.ok(board.begin(m,rig,player,camera,focus))
 const obstacles=[{x:32.73,z:-9.1402,width:.21,depth:.18,base:.105,height:1.431,yaw:0}]
 const [pole]=indexSolids(obstacles)
 const eye=camera.position.clone()
 let maximum=0
 for(let i=0;i<130;i++){
    board.tick(1/60,player)
    camera.position.set(33.612817,6.149671,-10.980232)
    focus.set(m.x,1.5289,m.z)
    board.camera(camera,focus,obstacles)
    maximum=Math.max(maximum,eye.distanceTo(camera.position))
    assert.ok(!intersects(pole,camera.position,focus,focus.y-.1,focus.y+.1,.145))
    eye.copy(camera.position)
 }
 assert.ok(maximum<.12,'actual max '+maximum)
})
