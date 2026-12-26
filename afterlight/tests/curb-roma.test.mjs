import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Vector3} from 'three'
import {Physics} from '../src/sim/physics.ts'
import {Walker} from '../src/sim/walk.ts'
import {Motor} from '../src/sim/motor.ts'
import {createRomaSection} from '../src/roma/section.ts'
import {groundHeight} from '../src/roma/road.ts'
import {romaParking} from '../src/roma/parked-layout.ts'
import {romaCurb} from '../src/roma/furnish.ts'
import {identifier} from '../src/roma/parked-plates.ts'

const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const vehicles=romaParking(romaCurb)
function approach(p,physics,fleet,walker){
 const bike=p.kind==='scooter',yaw=p.yaw+(p.reversed?Math.PI:0)
 for(const side of [-1,1])for(const step of [0,.21,-.21,.42,-.42]){
  const u=bike?step:side*1.37,v=bike?side*1.434:.27+step
  const x=p.x+Math.cos(yaw)*u+Math.sin(yaw)*v,z=p.z-Math.sin(yaw)*u+Math.cos(yaw)*v
  const y=groundHeight(x,z)??0
  if(!physics.isClear(x,y,z))continue
  walker.place(x,z,y)
  const t=fleet.nearest(walker,physics)
  if(t?.seed===p.seed)return t
 }
}
test('all 53 Rua de Roma vehicles transfer their real Rapier footprint, drive out, park, board again and return',async()=>{
 await Physics.init()
 const surface={color:null,normal:null,arm:null},street=createRomaSection(city.buildings,{road:surface,slab:surface})
 const physics=new Physics(),fleet=street.parked,eye=new Vector3(),walker=new Walker(physics,0,0)
 const solids=[...street.colliders]
 const live=()=>fleet.colliders.filter(o=>o.height>0).length
 let moves=0
 try{
  assert.equal(vehicles.length,53)
  physics.replace(solids)
  for(const p of vehicles){
   const t=approach(p,physics,fleet,walker)
   assert.ok(t,'no accessible door '+p.seed)
   fleet.update(eye.set(walker.x,walker.y+1.66,walker.z),.14,.27)
   assert.equal(t.plate,identifier(p.seed))
   assert.equal(t.motorKind,p.kind==='scooter'?'bike':'car')
   assert.equal(live(),53)
   assert.ok(!physics.isClear(t.x,t.y,t.z))
   const drive=fleet.take(t.seed)
   assert.equal(live(),52)
   physics.replace(solids)
   assert.ok(physics.isClear(t.x,t.y,t.z))
   const motor=new Motor(physics,t.motorKind,t.x,t.z,t.yaw)
   motor.y=t.y
   assert.ok(motor.enter(walker),'blocked after transfer '+p.seed)
   const forward=-Math.sign(p.z*Math.cos(t.yaw))*.182
   const goal=p.kind==='scooter'?1.85:3.58
   for(let i=0;i<240&&Math.abs(motor.distance)<goal;i++){
    motor.step({forward},1/60)
    drive.sync(motor)
   }
   for(let i=0;i<45;i++)motor.step({brake:true},1/60)
   assert.ok(Math.abs(motor.distance)>=goal,'movement '+p.seed)
   assert.equal(motor.damage,0,'unexpected hit '+p.seed)
   assert.ok(motor.exit(walker))
   assert.ok(fleet.park(motor))
   physics.replace(solids)
   assert.equal(live(),53)
   assert.ok(physics.isClear(t.x,t.y,t.z),'phantom car '+p.seed)
   assert.ok(!physics.isClear(motor.x,motor.y,motor.z),'parked car lost '+p.seed)
   assert.ok(physics.isClear(walker.x,walker.y,walker.z))
   const next=fleet.nearest(walker,physics)
   assert.equal(next?.seed,t.seed)
   assert.equal(next.plate,t.plate)
   assert.equal(next.style,t.style)
   assert.equal(next.color,t.color)
   assert.equal(next.yaw,motor.yaw)
   assert.ok(fleet.take(next.seed))
   assert.ok(fleet.park(t))
   physics.replace(solids)
   moves++
  }
  assert.equal(moves,53)
 }finally{physics.dispose();street.dispose()}
})
