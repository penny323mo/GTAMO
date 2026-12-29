import {test} from 'node:test'
import assert from 'node:assert/strict'
import {baseLook,proportions} from '../src/actors/appearance.ts'
import {Assembly,Face} from '../src/roma/hang-kei-kit.ts'
import {retail} from '../src/roma/hang-kei-retail.ts'
import {podiumFront} from '../src/roma/hang-kei-thresholds.ts'
import {groundHeight} from '../src/roma/road-profile.ts'
import {Physics} from '../src/sim/physics.ts'
import {Walker} from '../src/sim/walk.ts'

test('a running jump against the florist pier slides off the pot onto the pavement',async t=>{
 await Physics.init()
 const kit=new Assembly(),world=new Physics()
 t.after(()=>{world.dispose();kit.dispose()})
 retail(new Face(kit,podiumFront[0],podiumFront[1]),true)
 const {height,radius}=proportions(baseLook)
 world.sizePerson(height,radius)
 world.replace(kit.colliders)
 // Rua de Roma cast recording, stopped at frame 671. Hold west through
 // first contact with the pier and the flower pot. No steering correction.
 const x=25.309095181130587,z=-12.856134319116391
 const p=new Walker(world,x,z)
 p.place(x,z,groundHeight(x,z));p.yaw=Math.PI
 let landing=0,peak=0,overlap=0,maxDrop=0
 for(let frame=672;frame<=783;frame++){
   const prior=p.y
   p.step({yaw:1.8522195289119894,forward:-39.9635009765625/44.16,right:-11.55328369140625/44.16,
     run:frame>=674,jump:frame===695,groundResponse:'capture'},1/60)
   p.followGround(groundHeight(p.x,p.z)??.105)
   if(frame===718)assert.ok(Math.abs(p.x-22.407)<.01&&Math.abs(p.z+12.855)<.01&&p.action==='jump')
   peak=Math.max(peak,p.y)
   maxDrop=Math.max(maxDrop,prior-p.y)
   if(!world.isClear(p.x,p.y,p.z,radius-.001))overlap++
   if(!landing&&frame>718&&p.action!=='jump'&&p.y<.2)landing=frame
 }
 t.diagnostic(JSON.stringify({peak,landing,overlap,maxDrop,x:p.x,y:p.y,z:p.z,action:p.action}))
 assert.ok(peak>1.1&&peak<1.2)
 assert.equal(overlap,0)
 assert.ok(maxDrop<.125,'no snap to the pavement')
 assert.ok(landing&&landing<=755,'still suspended at the florist')
 assert.ok(p.x<21.8&&p.z> -12.5&&p.y===.105&&p.action==='run','failed to clear the pier')
})

test('releasing the stick on the rounded edge still lets gravity clear the planter',async t=>{
 await Physics.init()
 const kit=new Assembly(),world=new Physics()
 t.after(()=>{world.dispose();kit.dispose()})
 retail(new Face(kit,podiumFront[0],podiumFront[1]),true)
 const {height,radius}=proportions(baseLook)
 world.sizePerson(height,radius)
 world.replace(kit.colliders)
 for(const hz of [30,60,120]){
   const p=new Walker(world,22.4,-12.65)
   p.place(22.4,-12.65,1.2);p.followGround(.105)
   const slide=world.motor.minSlopeSlideAngle()
   let landing=0,overlap=0,maxSpeed=0
   for(let frame=1;frame<=hz;frame++){
     const {x,y,z}=p
     p.step({groundResponse:'capture'},1/hz)
     p.followGround(.105)
     maxSpeed=Math.max(maxSpeed,Math.hypot(x-p.x,y-p.y,z-p.z)*hz)
     if(!world.isClear(p.x,p.y,p.z,radius-.001))overlap++
     if(!landing&&p.y===.105)landing=frame
   }
   t.diagnostic(JSON.stringify({hz,landing,overlap,maxSpeed,x:p.x,y:p.y,z:p.z,action:p.action}))
   assert.equal(world.motor.minSlopeSlideAngle(),slide,'vehicle and regular contacts retain their original slope response')
   assert.equal(overlap,0)
   assert.ok(maxSpeed<7,'no snap or extra impulse')
   assert.ok(landing&&landing<=hz*.75&&p.action==='idle','suspended after stick release at '+hz+' Hz')
   assert.ok(p.y===.105&&p.z> -12.4&&p.z< -12,'drop must stop on the pavement')
 }
})
