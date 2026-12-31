import test from 'node:test'
import assert from 'node:assert/strict'
import {AxleBody} from '../src/sim/axle-dynamics.ts'
import {TougeDrive,street} from '../src/sim/touge-drive.ts'
import {Physics} from '../src/sim/physics.ts'
import {Motor} from '../src/sim/motor.ts'
import {StreetDrive} from '../src/sim/street-drive.ts'
import {VehicleSupport} from '../src/sim/vehicle-support.ts'
import {SkidMarks,rubbing} from '../src/life/skid-marks.ts'
import {DriveLens} from '../src/render/drive-lens.ts'
await Physics.init()
const H=1/60
function free(u=0){const b=new AxleBody(),d=new TougeDrive();b.u=u;let yaw=0,x=0,z=0
 return {b,d,get yaw(){return yaw},get x(){return x},get z(){return z},run(cmd,t,each){for(let i=0;i<t/H;i++){d.step(b,yaw,cmd,H);const m=yaw+b.r*H/2;x+=(b.u*Math.sin(m)+b.v*Math.cos(m))*H;z+=(b.u*Math.cos(m)-b.v*Math.sin(m))*H;yaw+=b.r*H;each?.()}}}}
test('the car pulls away like the racing game and stops within its brakes',()=>{
 const c=free();let t=0,at
 c.run({forward:1},5,()=>{t+=H;if(!at&&c.b.u>=60/3.6)at=t})
 assert.ok(at>1.9&&at<2.8,`0-60 in ${at}`);assert.ok(c.b.u>24&&c.b.u<street.top)
 const from=c.b.u,z=c.z;c.run({brake:true},4);assert.equal(c.b.u,0);assert.ok(c.z-z<from*from/(2*10))
})
test('the nose turns first, the body lags it, and straight steering settles',()=>{
 const c=free(9);c.run({forward:.5,right:-.6},.5)
 assert.ok(c.yaw>0&&c.b.v<0,'left turn, sliding outward');assert.ok(c.d.slip>.03&&c.d.slip<.2,`${c.d.slip}`);assert.equal(c.d.phase,'grip')
 c.run({forward:.5},1);assert.ok(Math.abs(c.b.r)<.01&&Math.abs(c.d.slip)<.01)
 const m=free(9);m.run({forward:.5,right:.6},.5);assert.ok(Math.abs(m.yaw+free(9).yaw)>0&&m.x<0)
})
test('full lock at speed starts a slide that gathers itself up and never spins',()=>{
 const c=free(18);let most=0;c.run({forward:1,right:-1},1.2,()=>most=Math.max(most,Math.abs(c.d.slip)))
 assert.ok(c.d.sliding);assert.ok(most>.14&&most<.85,`${most}`)
 c.run({forward:1},1.2);assert.equal(c.d.phase,'grip');assert.ok(Math.abs(c.d.slip)<.02)
 const slow=free(8);slow.run({forward:0,right:-1},1);assert.equal(slow.d.phase,'grip')
})
function rig(objects,x,z,yaw,speed){
 const physics=new Physics();physics.replace(objects)
 const m=new Motor(physics,'car',x,z,yaw),drive=new StreetDrive(new VehicleSupport(),'touring');drive.touge=new TougeDrive();m.seated=true;m.speed=speed
 const view={district:{roads:[],water:[],blocks:[]},altitude:()=>0}
 return {physics,m,drive,run(cmd,t){for(let i=0;i<t/H;i++)m.step(cmd,H,view,undefined,drive)}}
}
test('a shallow wall is a scrape to run on from, a square one is a stop',()=>{
 const wall=[{x:4,z:30,width:.6,depth:120,height:3,yaw:0}]
 const a=rig(wall,2,0,.22,16);a.run({forward:1},1.6)
 assert.ok(a.m.speed>9,`kept ${a.m.speed}`);assert.ok(Math.abs(a.m.yaw)<.06,`nose ${a.m.yaw}`);assert.ok(a.m.x<3.7)
 const b=rig([{x:0,z:20,width:20,depth:1,height:3,yaw:0}],0,0,0,18);b.run({forward:1},.9)
 assert.ok(b.m.speed<4);assert.ok(b.m.z<17.4);assert.ok(b.m.damage>.05)
 a.physics.dispose();b.physics.dispose()
})
test('reversing still belongs to the parking solver',()=>{
 const a=rig([],0,0,0,0);a.run({forward:-1},1.2);assert.ok(a.m.speed<-1&&a.m.z<0);a.run({forward:1,brake:false},2.5);assert.ok(a.m.speed>4);a.physics.dispose()
})
test('a slide leaves rubber, ordinary driving does not',()=>{
 const m={kind:'car',speed:15,yaw:0,x:0,y:0,z:0,ride:new AxleBody()},marks=new SkidMarks();m.ride.u=15
 assert.equal(rubbing(m),0);m.ride.v=-6;assert.ok(rubbing(m)>.9)
 for(let i=0;i<30;i++){m.z+=.3;marks.lay(m,rubbing(m))}
 assert.ok(marks.count>=20&&marks.mesh.visible);marks.clear();assert.equal(marks.count,0);marks.dispose()
})
test('the camera turns after the car, widens with speed and shakes only on a blow',()=>{
 const l=new DriveLens(),car={yaw:0,speed:14,ride:{u:14,v:0,r:1}}
 for(let i=0;i<60;i++){car.yaw+=1/60;l.step(car,H)}
 assert.ok(l.lag<-.12&&l.lag>-.3,`${l.lag}`);assert.equal(l.trauma,0)
 for(let i=0;i<120;i++)l.step(car,H);assert.ok(Math.abs(l.lag)<.01)
 assert.ok(l.widen(0)===0&&l.widen(30)>12);car.speed=4;l.step(car,H);assert.ok(l.trauma>.5)
 l.step(undefined,H);assert.equal(l.lag,0)
})
test('a car held fast with its wheels turning builds up no speed, and drives off gently once free',()=>{
 const a=rig([],0,0,0,10),move=a.physics.move.bind(a.physics);a.drive.scrape=()=>0
 a.physics.move=(m,d,...r)=>({...move(m,{x:0,y:0,z:0},...r),x:0,y:0,z:0})
 let most=0;for(let i=0;i<240;i++){a.run({forward:1},H);if(i>15)most=Math.max(most,a.m.speed)}
 assert.ok(most<.5,'pinned at '+most)
 a.physics.move=move;a.run({forward:1},1);assert.ok(a.m.speed>3&&a.m.speed<11,'freed at '+a.m.speed)
})
test('a crash throws the view forward and it comes to rest again; braking does not',()=>{
 const l=new DriveLens(),car={yaw:0,speed:26,ride:{u:26,v:0,r:0}}
 for(let i=0;i<60;i++)l.step(car,H)
 for(let i=0;i<60;i++){car.speed-=11*H;l.step(car,H)}
 assert.equal(l.lurch,0,'brakes')
 car.speed=4;let most=0,least=0,tail=0;for(let i=0;i<30;i++){l.step(car,H);tail=Math.max(tail,l.buck);most=Math.max(most,l.lurch);least=Math.min(least,l.lurch)}
 assert.ok(most>.3&&most<=.85,'thrown '+most);assert.ok(tail>.12&&tail<.3,'tail '+tail);assert.ok(least>-.25)
 for(let i=0;i<120;i++)l.step(car,H);assert.ok(Math.abs(l.lurch)<.005&&l.trauma===0&&l.buck===0)
 const slow=new DriveLens(),b={yaw:0,speed:15,ride:{u:15,v:0,r:0}};slow.step(b,.05);b.speed=2;let far=0;for(let i=0;i<12;i++){slow.step(b,.05);far=Math.max(far,Math.abs(slow.lurch))}
 assert.ok(far>.1&&far<=.85,'at 20 frames a second '+far)
})
