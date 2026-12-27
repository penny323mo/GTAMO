import test from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {Physics} from '../src/sim/physics.ts'
import {Walker} from '../src/sim/walk.ts'
import {Motor} from '../src/sim/motor.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {StreetPlay} from '../src/life/street-play.ts'
import {StreetFleet} from '../src/life/player-fleet.ts'
import {createParked} from '../src/roma/parked.ts'
import {vehicleFootprint} from '../src/life/traffic.ts'

await Physics.init()
const n={id:7,x:-.785,y:.105,z:.8,yaw:Math.PI,variant:1,visible:true,speed:0,activity:'walk'}
function example(t,entry='pull'){
 const physics=new Physics(),scene=new Group(),life=new StreetLife(scene,[])
 const p=new Walker(physics,0,0),parked=createParked([])
 p.place(0,0,.105);p.yaw=Math.atan2(n.x,n.z)
 const {rig,root,controls}=actor(baseHeight)
 const play=new StreetPlay(physics,p,life,rig,scene,()=>false,()=>{})
 const cars=[]
 const fleet=play.fleet=new StreetFleet(physics,p,root,scene,cars,parked,()=>{})
 const motor=new Motor(physics,'car',-1.285,-1.8,0)
 const ride={motor,model:{root:new Group(),seat:new Group()}}
 if(entry==='pull')fleet.parkTransferred(ride)
 if(entry==='board'){assert.ok(motor.enter(p));assert.equal(fleet.accept(ride),motor);fleet.detach(motor)}
 const from={x:p.x,y:p.y+1.17,z:p.z},to={x:n.x,y:n.y+1.17,z:n.z}
 const ray=()=>play.sight.sight(from,to)
 const volumes=()=>{
   const seen=[]
   play.sight.visitSolids({x:0,y:.75,z:.25},{x:.5,y:.75,z:.5},b=>seen.push(b))
   return seen
 }
 t.after(()=>{play.dispose();life.dispose();parked.dispose();rig.dispose();physics.dispose()})
 return {physics,life,play,fleet,p,rig,root,controls,motor,cars,ride,ray,volumes}
}

for(const phase of ['pull','board'])test('transferred car stops strikes and the real shoe after '+phase,t=>{
 const {play,p,motor,controls,rig,root}=example(t,phase)
 const g=play.encounters,{side,half}=vehicleFootprint(motor)
 assert.ok(-motor.x-side>.34&&n.z-motor.z-half>.34)
 let penetrations=0,damage=0
 for(let tick=0;tick<44;tick++){
   g.step(1/60,p,[n],{kick:tick===0,yaw:p.yaw})
   root.position.set(p.x,p.y,p.z)
   rig.pose({time:tick/60,action:'idle',speed:0})
   play.pose(1/60,root);root.updateMatrixWorld(true)
   for(const v of controls.R.outsole())
     if(Math.abs(v.x-motor.x)<side&&Math.abs(v.z-motor.z)<half&&v.y>.13&&v.y<1.46)penetrations++
   if(g.impactFrame)damage+=g.hud.impact?.damage??0
 }
 assert.deepEqual({damage,penetrations},{damage:0,penetrations:0})
})

test('claim, rotate, change decks, drive away and return without a stale sight or blocked door',t=>{
 const {life,ray,volumes,ride,fleet,motor,p}=example(t,'wait')
 const clear=Math.hypot(n.x,n.z),near=()=>assert.ok(Math.abs(ray()-.49972618)<1e-5)
 const released=()=>{assert.equal(ray(),clear);assert.equal(volumes().length,0)}
 life.traffic={cars:[motor]};near();assert.equal(volumes().length,1)
 life.traffic.cars.pop();life.traffic=undefined;released()
 fleet.parkTransferred(ride)
 near();assert.equal(volumes().length,1)
 assert.ok(motor.canEnter(p))
 motor.yaw=Math.PI/2;released()
 motor.yaw=0;motor.y=5;released()
 motor.y=0;near()
 motor.x+=7;released();motor.x-=7;near()
 assert.equal(fleet.board(fleet.nearest()),motor)
 fleet.detach(motor);near();assert.equal(volumes().length,1)
})
