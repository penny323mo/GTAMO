import {test} from 'node:test'
import assert from 'node:assert/strict'
import {AxleBody} from '../src/sim/axle-dynamics.ts'
import {TougeDrive} from '../src/sim/touge-drive.ts'
import {DriveAssist,streetAhead} from '../src/sim/drive-assist.ts'
import {sidewaysThumb} from '../src/ui/pedals.ts'
import {stickGround} from '../src/ui/input.ts'
const dt=1/60,road=(points,width=9)=>({points,width,nodes:points.map((_,i)=>i),kind:'primary',lanes:2})
const straight=[road([[0,-50],[0,900]])]
const bend=[road([[0,-50],...Array.from({length:30},(_,i)=>{const a=i/29*Math.PI/2;return [90-90*Math.cos(a),60+90*Math.sin(a)]}),[400,150]])]
function drive({assist,roads,seconds=12,thumb=()=>0,speed=13,yaw=0,x=-2,forward=.5}){
  const b=new AxleBody(),t=new TougeDrive(),help=new DriveAssist(),car={x,z:0,yaw,speed};b.u=speed;const log=[]
  for(let i=0;i<seconds*60;i++){const u=thumb(i*dt);car.speed=b.u
    const cmd=assist?help.steer(car,u,forward,roads,b.base,dt,true):{right:u,forward}
    t.step(b,car.yaw,cmd,dt);car.yaw+=b.r*dt;car.x+=(Math.sin(car.yaw)*b.u+Math.cos(car.yaw)*b.v)*dt;car.z+=(Math.cos(car.yaw)*b.u-Math.sin(car.yaw)*b.v)*dt;log.push({...car,r:b.r,phase:t.phase})}
  return log
}
test('hands off, a car set a little askew runs true along the street and keeps to its side',()=>{
  const off=drive({assist:false,roads:straight,yaw:.12}),on=drive({assist:true,roads:straight,yaw:.12})
  assert.ok(Math.abs(off.at(-1).x)>10,'without help '+off.at(-1).x);assert.ok(on.every(p=>Math.abs(p.x)<3.8),'with help '+Math.max(...on.map(p=>Math.abs(p.x))));assert.ok(Math.abs(on.at(-1).yaw)<.01)
})
test('a thumb that is never quite still does not make the car weave',()=>{
  const shake=t=>.13*Math.sin(t*5)+.08*Math.sin(t*2.1),spread=l=>Math.max(...l.slice(120).map(p=>p.yaw))-Math.min(...l.slice(120).map(p=>p.yaw))
  const off=drive({assist:false,roads:straight,thumb:shake}),on=drive({assist:true,roads:straight,thumb:shake});assert.ok(spread(on)<spread(off)*.5&&spread(on)<.09,spread(on)+' against '+spread(off))
})
test('a gentle bend is followed without input',()=>{const l=drive({assist:true,roads:bend,seconds:14,speed:12,forward:.3});assert.ok(l.every(p=>{const q=streetAhead({...p,speed:0},bend);return q&&Math.abs(q.side)<4.4}))})
test('the throw of the stick is used: half asks for clearly less than full, and full never throws the tail',()=>{
  const rate=u=>{const l=drive({assist:true,roads:[],seconds:1.2,thumb:()=>u});return -l.at(-1).r},half=rate(.5),full=rate(1);assert.ok(half>.15&&half<full*.55,half+' of '+full);assert.ok(full>.5)
  for(const speed of [8,14,20,28])assert.ok(drive({assist:true,roads:straight,seconds:3,speed,thumb:()=>1}).every(p=>p.phase==='grip'),'slides at '+speed)
  assert.ok(drive({assist:false,roads:straight,seconds:3,speed:20,thumb:()=>1}).some(p=>p.phase!=='grip'))
})
test('the driver always wins: a push turns out of the street',()=>{const l=drive({assist:true,roads:straight,seconds:2.5,thumb:()=>.8});assert.ok(l.at(-1).yaw<-.8,String(l.at(-1).yaw))})
test('a thumb swung sideways is not the brake, and still asks to go',()=>{
  const pad=(right,forward)=>sidewaysThumb({right,forward,down:()=>false,take:()=>false})
  assert.equal(pad(.9,-.3).forward,0);assert.equal(pad(.1,-.8).forward,-.8);assert.equal(pad(.5,-.8).forward,-.8)
  const help=new DriveAssist(),car={x:0,z:0,yaw:0,speed:6};assert.ok(help.steer(car,.95,0,[],2.7,dt,true).forward>.5);assert.equal(help.steer(car,.95,0,[],2.7,dt,true,true).forward,0)
  assert.equal(help.steer({...car,speed:-2},.9,-1,[],2.7,dt,true).forward,-1)
})
test('the stick may be taken anywhere on the lower left, and the view turned on the right',()=>{
  assert.ok(stickGround(60,330,844,390)&&stickGround(330,180,844,390));assert.ok(!stickGround(500,200,844,390)&&!stickGround(100,60,844,390));assert.ok(stickGround(150,700,390,844)&&!stickGround(300,700,390,844))
})
test('at speed a thumb held hard over brakes into the bend, and no further than it must',()=>{
  const l=drive({assist:true,roads:straight,seconds:4,speed:30,thumb:()=>1}),v=l.map(p=>Math.hypot(p.speed));assert.ok(v.at(-1)<18&&v.at(-1)>12,String(v.at(-1)));assert.ok(l.every(p=>p.phase==='grip'))
})
test('the wheel is calm: half a push bends gently, a full one within reason, and a flick of the thumb is not a swerve',()=>{
  const rate=u=>-drive({assist:true,roads:[],seconds:1.2,thumb:()=>u}).at(-1).r,half=rate(.5),full=rate(1)
  assert.ok(half<.2&&full<.66,`half ${half.toFixed(2)} full ${full.toFixed(2)} rad/s`)
  const flick=-drive({assist:true,roads:[],seconds:.6,thumb:t=>t<.1?1:0}).at(-1).yaw
  assert.ok(flick<.045,'flick turned the car '+(flick*57.3).toFixed(1)+' degrees')
  const late=drive({assist:true,roads:[],seconds:.5,thumb:()=>1}).at(-1);assert.ok(-late.r>.38,'after half a second only '+(-late.r).toFixed(2))
})
